import { z } from "zod";
import { ApiError, ProductClient, methodName } from "./client";
import { OPERATIONS, SDK_ENDPOINTS } from "./rows";
import { redactSecrets } from "./security";
import type { AnyParams, AnyResult, ClientOptions } from "./params";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Products API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimproducts-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";
const MAX_INPUT_DEPTH = 12;
const MAX_INPUT_NODES = 5_000;

const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group, e.g. rg1");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .describe("The name of the API Management service, e.g. apimService1");
const apiVersion = z
  .string()
  .min(1)
  .max(32)
  .optional()
  .describe("Version of the API to be used with the client request");

const PATH_FIELDS: Readonly<Record<string, z.ZodTypeAny>> = {
  productId: z
    .string()
    .min(1)
    .max(256)
    .describe("Product identifier, unique in the API Management service instance"),
  apiId: z
    .string()
    .min(1)
    .max(256)
    .describe("API revision identifier, unique in the API Management service instance"),
  groupId: z
    .string()
    .min(1)
    .max(256)
    .describe("Group identifier, unique in the API Management service instance"),
  policyId: z.string().min(1).max(64).describe("The identifier of the policy (policy)"),
  tagId: z
    .string()
    .min(1)
    .max(80)
    .describe("Tag identifier, unique in the API Management service instance"),
};

const EXTRA_FIELDS = {
  apiVersion,
  ifMatch: z
    .string()
    .min(1)
    .max(128)
    .optional()
    .describe("ETag of the entity, or * for an unconditional operation"),
  filter: z.string().min(1).max(1_024).optional().describe("OData filter expression"),
  top: z.number().int().min(1).max(1_000_000).optional().describe("Number of records to return"),
  skip: z.number().int().min(0).max(1_000_000).optional().describe("Number of records to skip"),
  expandGroups: z
    .boolean()
    .optional()
    .describe("Include the groups that have visibility to the product"),
  tags: z.string().max(256).optional().describe("Products which are part of a specific tag"),
  deleteSubscriptions: z
    .boolean()
    .optional()
    .describe("Delete existing subscriptions associated with the product"),
  body: z
    .record(z.string(), z.unknown())
    .optional()
    .describe("JSON request body for create, update or policy operations"),
};

const PATH_PARAM = /\{([A-Za-z0-9_]+)\}/g;
const PATH_PARAM_GLOBAL = /\{[A-Za-z0-9_]+\}/g;

/** Path template of every operation, keyed by operation id. */
const PATH_BY_OPERATION: ReadonlyMap<string, string> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint.path])
);

/** Path parameter names of every operation, keyed by operation id. */
const PARAMS_BY_OPERATION: ReadonlyMap<string, readonly string[]> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [
    endpoint.operationId,
    [...endpoint.path.matchAll(PATH_PARAM)].map((match) => match[1] ?? ""),
  ])
);

/** Schema shape of every operation, keyed by operation id. */
const SHAPE_BY_OPERATION: ReadonlyMap<string, Record<string, z.ZodTypeAny>> = new Map(
  [...PARAMS_BY_OPERATION].map(([operationId, names]) => {
    const shape: Record<string, z.ZodTypeAny> = { resourceGroupName, serviceName };
    for (const name of names) {
      const field = PATH_FIELDS[name];
      if (field !== undefined) {
        shape[name] = field;
      }
    }
    return [operationId, { ...shape, ...EXTRA_FIELDS }];
  })
);

/** `Product_ListByService` -> `product_list_by_service`. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/_+/g, "_")
    .toLowerCase();
}

/** Bound untrusted MCP input by depth and node count before schema parsing. */
function assertBoundedInput(input: unknown): void {
  const stack: { node: unknown; depth: number }[] = [{ node: input, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      throw new Error(`Input exceeds the maximum of ${MAX_INPUT_NODES} values`);
    }
    if (current.depth > MAX_INPUT_DEPTH) {
      throw new Error(`Input nesting exceeds the maximum depth of ${MAX_INPUT_DEPTH}`);
    }
    const { node } = current;
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: current.depth + 1 });
      }
    } else {
      const record = node as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        stack.push({ node: record[key], depth: current.depth + 1 });
      }
    }
  }
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

type Caller = (params: AnyParams) => Promise<AnyResult>;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ProductClient): readonly McpTool[] {
  const calls = client as unknown as Record<string, Caller | undefined>;
  return OPERATIONS.map(([method, path, operationId]) => {
    const inputSchema = z
      .object(SHAPE_BY_OPERATION.get(operationId) ?? {})
      .strict() as unknown as z.ZodType<AnyParams>;
    const call = calls[methodName(operationId)];
    return {
      name: toolName(operationId),
      description: `${operationId}: ${method} ${path.replace(PATH_PARAM_GLOBAL, ":param")} against the Azure API Management Products API.`,
      method,
      path,
      operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        let parsed: AnyParams;
        try {
          assertBoundedInput(input);
          parsed = input as AnyParams;
        } catch (error) {
          return errorResult(error);
        }
        if (call === undefined) {
          return errorResult(new Error(`Unsupported operation ${operationId}`));
        }
        try {
          return textResult(await call.call(client, parsed));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ProductClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = byName.get(name);
      if (tool === undefined) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ProductClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ProductClient());

export type { ClientOptions };
