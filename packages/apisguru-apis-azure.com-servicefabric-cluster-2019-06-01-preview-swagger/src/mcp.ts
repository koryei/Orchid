import { z } from "zod";
import { OrchidClient, ApiError } from "./client";
import { ROWS, methodName } from "./endpoints";
import {
  MAX_API_VERSION_LENGTH,
  MAX_JSON_DEPTH,
  MAX_PATH_PARAM_LENGTH,
  assertSafeEndpointPath,
  assertSafeJson,
  isSafeJson,
  isSafePathParam,
} from "./security";
import type { ClientOptions, OperationParams } from "./types";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Service Fabric RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-servicefabric-cluster-2019-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";
const API_VERSION = "2019-06-01-preview";

const apiVersionSchema = z
  .string()
  .min(1)
  .max(MAX_API_VERSION_LENGTH)
  .optional()
  .describe(`The version of the Service Fabric resource provider API, defaults to ${API_VERSION}`);

const bodySchema = z
  .record(z.unknown())
  .refine(isSafeJson, {
    message: `Body must be plain JSON without prototype keys and at most ${MAX_JSON_DEPTH} levels deep`,
  })
  .describe("The JSON request body of the operation");

const ENVIRONMENT = z.enum(["Windows", "Linux"]);

const PATH_DESCRIPTIONS: Record<string, string> = {
  subscriptionId: "The customer subscription identifier",
  resourceGroupName: "The name of the resource group",
  clusterName: "The name of the cluster resource",
  location: "The location for the cluster code versions, which differs from the cluster location",
  clusterVersion: "The Service Fabric runtime code version, e.g. 6.1.480.9494",
};

/** Zod schema for one path parameter, keyed by its OpenAPI name. */
function pathParamSchema(name: string): z.ZodTypeAny {
  if (name === "environment") {
    return ENVIRONMENT.describe("The operating system of the cluster; the default means all");
  }
  return z
    .string()
    .min(1)
    .max(MAX_PATH_PARAM_LENGTH)
    .refine(isSafePathParam, { message: "Unsafe path parameter (traversal or control characters)" })
    .describe(PATH_DESCRIPTIONS[name] ?? name);
}

/** Path parameter names of a route template, in order of appearance. */
function pathParams(template: string): string[] {
  return [...template.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "");
}

/** `Clusters_Get` -> `clusters_get`; `ClusterVersions_GetByEnvironment` -> `cluster_versions_get_by_environment`. */
function snake(operationId: string): string {
  return operationId
    .split("_")
    .map((part) => part.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase())
    .join("_");
}

/** Build the strict Zod input schema of one operation from its route row. */
function schemaFor(method: string, path: string): z.ZodTypeAny {
  const shape: z.ZodRawShape = { apiVersion: apiVersionSchema };
  for (const name of pathParams(path)) {
    shape[name] = pathParamSchema(name);
  }
  if (method === "PUT" || method === "PATCH" || method === "POST") {
    shape.body = bodySchema;
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(client: OrchidClient, error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = client.describeError(error);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Validate the input, execute the SDK call, and wrap the outcome as MCP content. */
async function run(
  client: OrchidClient,
  schema: z.ZodTypeAny,
  method: string,
  path: string,
  input: unknown
): Promise<McpToolResult> {
  let params: OperationParams;
  try {
    params = schema.parse(input) as OperationParams;
  } catch (error) {
    return errorResult(client, error);
  }
  try {
    return textResult(await client.request(method, path, params, {}));
  } catch (error) {
    return errorResult(client, error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ROWS.map(([method, path, operationId]) => {
    const schema = schemaFor(method, path);
    return {
      name: snake(operationId),
      description: `${operationId} from ${method} ${assertSafeEndpointPath(path)}.`,
      method,
      path,
      operationId,
      inputSchema: schema,
      handler: (input: unknown): Promise<McpToolResult> => run(client, schema, method, path, input),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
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
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

/** Operation method name of each tool, e.g. `clusters_get` -> `clustersGet`. */
export const TOOL_METHODS: Readonly<Record<string, string>> = Object.fromEntries(
  ROWS.map(([, , operationId]) => [snake(operationId), methodName(operationId)])
);

export type { ClientOptions };
