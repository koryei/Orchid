import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type ListQuery,
  type QueryValue,
  type RequestOptions,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Batch Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-batch-batchmanagement-2019-04-01-swagger";
const SERVER_VERSION = "2019-04-01";

/** Zod schema for each path parameter name used by the OpenAPI document. */
const PATH_PARAMS: Record<string, z.ZodString> = {
  subscriptionId: z.string().min(1).describe("The Azure subscription ID (GUID-formatted string)."),
  resourceGroupName: z.string().min(1).describe("The name of the resource group that contains the Batch account."),
  accountName: z
    .string()
    .min(3)
    .max(24)
    .regex(/^[-\w._]+$/)
    .describe("The Batch account name, unique within its region (3-24 letters and digits)."),
  applicationName: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-zA-Z0-9_-]+$/)
    .describe("The application name, unique within the account."),
  versionName: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/)
    .describe("The application package version."),
  certificateName: z
    .string()
    .min(5)
    .max(45)
    .regex(/^[\w]+-[\w]+$/)
    .describe("Certificate identifier: algorithm and thumbprint separated by a dash, e.g. SHA1-a3d1c5."),
  poolName: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-zA-Z0-9_-]+$/)
    .describe("The pool name, unique within the account."),
  locationName: z.string().min(1).describe("The Azure region, e.g. japaneast."),
};

const ifMatch = z
  .string()
  .min(1)
  .optional()
  .describe('Entity state (ETag) of the resource; "*" applies the operation unconditionally.');
const ifNoneMatch = z
  .string()
  .min(1)
  .optional()
  .describe('Set to "*" to allow creation only when the resource does not already exist.');

const listFields = {
  maxresults: z.number().int().positive().optional().describe("The maximum number of items to return in the response."),
  select: z
    .string()
    .min(1)
    .optional()
    .describe('Comma separated list of properties to return, e.g. "properties/provisioningState".'),
  filter: z.string().min(1).optional().describe("OData filter expression."),
};

/** `Operations_List` -> `operations_list`, the MCP tool name of an operation. */
function snake(id: string): string {
  return id
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/_+/g, "_")
    .toLowerCase();
}

function pathParamNames(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter(Boolean);
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Build one MCP tool for an OpenAPI operation row. */
function buildTool(
  client: OrchidClient,
  method: string,
  path: string,
  operationId: string,
  payload: "b" | "q" | undefined
): McpTool {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = PATH_PARAMS[name] ?? z.string().min(1);
  }
  if (path.includes("{accountName}")) {
    shape.ifMatch = ifMatch;
    shape.ifNoneMatch = ifNoneMatch;
  }
  if (payload === "q") {
    Object.assign(shape, listFields);
  }
  if (payload === "b") {
    shape.body = z.record(z.unknown()).describe("The JSON request body of the operation.");
  }
  const schema = z.object(shape).strict();

  return {
    name: snake(operationId),
    description: `${method} ${path} (${operationId}).`,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: async (input) => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const values = parsed.data as Record<string, unknown>;
      const params: Record<string, string> = {};
      for (const name of pathParamNames(path)) {
        params[name] = String(values[name]);
      }
      const options: RequestOptions = {
        ifMatch: values.ifMatch as string | undefined,
        ifNoneMatch: values.ifNoneMatch as string | undefined,
      };
      let query: Record<string, QueryValue> | undefined;
      if (payload === "q") {
        const list = values as ListQuery;
        query = { maxresults: list.maxresults, $select: list.select, $filter: list.filter };
      }
      try {
        return textResult(await client.call(method, path, params, { body: values.body, query, options }));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

const PAYLOAD: Readonly<Record<string, "b" | "q">> = {
  Location_CheckNameAvailability: "b",
  BatchAccount_Update: "b",
  BatchAccount_Create: "b",
  BatchAccount_RegenerateKey: "b",
  Application_List: "q",
  Application_Update: "b",
  Application_Create: "b",
  ApplicationPackage_List: "q",
  ApplicationPackage_Create: "b",
  ApplicationPackage_Activate: "b",
  Certificate_ListByBatchAccount: "q",
  Certificate_Update: "b",
  Certificate_Create: "b",
  Pool_ListByBatchAccount: "q",
  Pool_Update: "b",
  Pool_Create: "b",
};

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) =>
    buildTool(client, endpoint.method, endpoint.path, endpoint.operationId, PAYLOAD[endpoint.operationId])
  );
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

export type { ClientOptions };
