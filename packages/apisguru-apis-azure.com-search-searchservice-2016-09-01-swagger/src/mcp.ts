import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type ParamValue } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Search Service API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-search-searchservice-2016-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const pathParamSchema = z.record(z.string().min(1)).optional();
const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);
const querySchema = z.record(queryValueSchema).optional();
const bodySchema = z.union([z.record(z.unknown()), z.array(z.unknown())]).optional();
const headersSchema = z.record(z.string()).optional();

/** Strict, shared input schema for every generated operation tool. */
export const TOOL_INPUT_SCHEMA = z
  .object({
    pathParams: pathParamSchema.describe("Values for {placeholder} segments of the operation path"),
    query: querySchema.describe("Query-string parameters such as api-version, $select or allowIndexDowntime"),
    body: bodySchema.describe("JSON request body for PUT and POST operations"),
    headers: headersSchema.describe("Extra HTTP headers for this call, such as If-Match"),
  })
  .strict();

/** Parsed input shared by every tool handler. */
export type ToolInput = z.infer<typeof TOOL_INPUT_SCHEMA>;

interface OperationDefinition {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly description: string;
}

const OPERATIONS: readonly OperationDefinition[] = [
  { method: "GET", path: "/datasources", operationId: "DataSources_List", description: "Lists all datasources available for an Azure Search service." },
  { method: "POST", path: "/datasources", operationId: "DataSources_Create", description: "Creates a new Azure Search datasource." },
  { method: "DELETE", path: "/datasources('{dataSourceName}')", operationId: "DataSources_Delete", description: "Deletes an Azure Search datasource." },
  { method: "GET", path: "/datasources('{dataSourceName}')", operationId: "DataSources_Get", description: "Retrieves a datasource definition from Azure Search." },
  { method: "PUT", path: "/datasources('{dataSourceName}')", operationId: "DataSources_CreateOrUpdate", description: "Creates a new Azure Search datasource or updates it if it already exists." },
  { method: "GET", path: "/indexers", operationId: "Indexers_List", description: "Lists all indexers available for an Azure Search service." },
  { method: "POST", path: "/indexers", operationId: "Indexers_Create", description: "Creates a new Azure Search indexer." },
  { method: "DELETE", path: "/indexers('{indexerName}')", operationId: "Indexers_Delete", description: "Deletes an Azure Search indexer." },
  { method: "GET", path: "/indexers('{indexerName}')", operationId: "Indexers_Get", description: "Retrieves an indexer definition from Azure Search." },
  { method: "PUT", path: "/indexers('{indexerName}')", operationId: "Indexers_CreateOrUpdate", description: "Creates a new Azure Search indexer or updates it if it already exists." },
  { method: "POST", path: "/indexers('{indexerName}')/search.reset", operationId: "Indexers_Reset", description: "Resets the change tracking state associated with an Azure Search indexer." },
  { method: "POST", path: "/indexers('{indexerName}')/search.run", operationId: "Indexers_Run", description: "Runs an Azure Search indexer on-demand." },
  { method: "GET", path: "/indexers('{indexerName}')/search.status", operationId: "Indexers_GetStatus", description: "Returns the current status and execution history of an indexer." },
  { method: "GET", path: "/indexes", operationId: "Indexes_List", description: "Lists all indexes available for an Azure Search service." },
  { method: "POST", path: "/indexes", operationId: "Indexes_Create", description: "Creates a new Azure Search index." },
  { method: "DELETE", path: "/indexes('{indexName}')", operationId: "Indexes_Delete", description: "Deletes an Azure Search index and all the documents it contains." },
  { method: "GET", path: "/indexes('{indexName}')", operationId: "Indexes_Get", description: "Retrieves an index definition from Azure Search." },
  { method: "PUT", path: "/indexes('{indexName}')", operationId: "Indexes_CreateOrUpdate", description: "Creates a new Azure Search index or updates it if it already exists." },
  { method: "POST", path: "/indexes('{indexName}')/search.analyze", operationId: "Indexes_Analyze", description: "Shows how an analyzer breaks text into tokens." },
  { method: "GET", path: "/indexes('{indexName}')/search.stats", operationId: "Indexes_GetStatistics", description: "Returns statistics for the given index, including a document count and storage usage." },
];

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

function sanitizeName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function toPathParams(input: ToolInput): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  for (const [key, value] of Object.entries(input.pathParams ?? {})) {
    out[key] = value;
  }
  return out;
}

function toQuery(input: ToolInput): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  for (const [key, value] of Object.entries(input.query ?? {})) {
    out[key] = value;
  }
  return out;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((operation) => ({
    name: sanitizeName(operation.operationId),
    description: `${operation.description} (${operation.method} ${operation.path})`,
    method: operation.method,
    path: operation.path,
    operationId: operation.operationId,
    inputSchema: TOOL_INPUT_SCHEMA,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = TOOL_INPUT_SCHEMA.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        const data = await client.call(operation.method, operation.path, toPathParams(parsed.data), {
          query: toQuery(parsed.data),
          body: parsed.data.body,
          headers: parsed.data.headers,
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  }));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
