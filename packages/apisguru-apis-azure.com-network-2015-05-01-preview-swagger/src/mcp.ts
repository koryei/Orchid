import { z } from "zod";
import { ApiError, NetworkClient, type OperationInput, type QueryValue } from "./client";
import { ENDPOINT_ROWS, pathParamNames, type EndpointRow } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the Azure Network API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-2015-05-01-preview-swagger";
const SERVER_VERSION = "0.0.1";
const SUBSCRIPTION_ID = "subscriptionId";
const API_VERSION_HINT = "2015-05-01-preview";

/** Path parameters that address a whole Azure resource id rather than one segment. */
const RESOURCE_PATH_PARAMS: ReadonlySet<string> = new Set(["resourceUri"]);

/** Optional query parameters recognised per operation id suffix. */
const OPTIONAL_QUERY: Readonly<Record<string, readonly string[]>> = {
  CheckDnsNameAvailability: ["domainNameLabel"],
  PublicIpAddresses_ListAll: ["$filter", "$top", "$skipToken"],
  PublicIpAddresses_List: ["$filter", "$top", "$skipToken"],
};

function paramSchema(name: string): z.ZodString {
  const base = z.string().min(1);
  if (name === SUBSCRIPTION_ID) {
    return base.describe("The Azure subscription ID.");
  }
  if (RESOURCE_PATH_PARAMS.has(name)) {
    return base.describe("Fully qualified Azure Resource Manager identifier of the resource.");
  }
  if (name === "location") {
    return base.describe("The Azure region of the resource.");
  }
  if (name === "resourceGroupName") {
    return base.describe("The name of the resource group.");
  }
  return base.describe(`The ${name} path parameter.`);
}

/** Build a strict Zod schema for one operation from its path template and method. */
export function buildInputSchema(row: EndpointRow): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(row.path)) {
    shape[name] = paramSchema(name);
  }
  for (const name of OPTIONAL_QUERY[row.operationId] ?? []) {
    shape[name] = z.union([z.string(), z.number(), z.boolean()]).optional().describe(
      `Optional \`${name}\` query parameter.`
    );
  }
  if (row.method === "PUT" || row.method === "POST") {
    shape.body = z
      .record(z.unknown())
      .optional()
      .describe("JSON request body for the operation.");
  }
  return z.object(shape).strict();
}

/** Turn an operation id into a snake_case tool name. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function describe(row: EndpointRow): string {
  return `${row.method} ${row.path} (${row.operationId}) of the Azure Network resource provider API, api-version ${API_VERSION_HINT}.`;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

function toOperationInput(parsed: Record<string, unknown>, row: EndpointRow): OperationInput {
  const pathParams: Record<string, string> = {};
  const query: Record<string, QueryValue> = {};
  let body: unknown = undefined;

  for (const [key, value] of Object.entries(parsed)) {
    if (key === "body") {
      body = value;
    } else if (pathParamNames(row.path).includes(key)) {
      pathParams[key] = String(value);
    } else if (value !== undefined) {
      query[key] = value as QueryValue;
    }
  }

  return {
    pathParams,
    query,
    ...(body === undefined ? {} : { body }),
  };
}

/** Build one semantic MCP tool for an OpenAPI operation. */
export function buildTool(client: NetworkClient, row: EndpointRow): McpTool {
  const inputSchema = buildInputSchema(row);
  return {
    name: toolName(row.operationId),
    description: describe(row),
    method: row.method,
    path: row.path,
    operationId: row.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(
          new Error(parsed.error.issues.map((issue) => issue.message).join("; "))
        );
      }
      try {
        const data = await client.call(row.operationId, toOperationInput(parsed.data, row));
        return textResult(data === undefined ? null : data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: NetworkClient): readonly McpTool[] {
  return ENDPOINT_ROWS.map((row) => buildTool(client, row));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NetworkClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NetworkClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NetworkClient());
