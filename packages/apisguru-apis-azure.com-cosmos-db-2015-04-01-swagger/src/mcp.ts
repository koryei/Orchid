import { z } from "zod";
import { ApiError, CosmosDbClient, type ApiResponse } from "./client";
import { ENDPOINT_TABLE, type EndpointRow } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the Cosmos DB API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cosmos-db-2015-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const PATH_PARAM_RE = /\{([^}]+)\}/g;

/** Human readable description of one path parameter. */
function describeParam(name: string): string {
  switch (name) {
    case "subscriptionId":
      return "Azure subscription ID.";
    case "resourceGroupName":
      return "Name of an Azure resource group.";
    case "accountName":
      return "Cosmos DB database account name.";
    case "databaseName":
      return "Cosmos DB database name.";
    case "collectionName":
      return "Cosmos DB collection name.";
    case "containerName":
      return "Cosmos DB container name.";
    case "keyspaceName":
      return "Cosmos DB keyspace name.";
    case "tableName":
      return "Cosmos DB table name.";
    case "graphName":
      return "Cosmos DB graph name.";
    case "databaseRid":
      return "Cosmos DB database rid.";
    case "collectionRid":
      return "Cosmos DB collection rid.";
    case "partitionKeyRangeId":
      return "Partition key range id for which to get data.";
    case "region":
      return "Cosmos DB region, with spaces between words and each word capitalized.";
    case "sourceRegion":
      return "Source region from which data is written.";
    case "targetRegion":
      return "Target region to which data is written.";
    default:
      return `Path parameter ${name}.`;
  }
}

/** Extract the ordered `{placeholder}` names of a path template. */
export function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(PATH_PARAM_RE)) {
    const name = (match[1] ?? "").trim();
    if (name.length > 0 && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/**
 * Build the Zod input schema of one operation from its path template.
 * Path parameters become required strings; write operations additionally accept
 * an optional free-form JSON body.
 */
export function buildInputSchema(row: EndpointRow): z.ZodObject<z.ZodRawShape, "strict"> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(row[1])) {
    shape[name] = z.string().min(1).describe(describeParam(name));
  }
  if (row[0] !== "GET" && row[0] !== "HEAD" && row[0] !== "DELETE") {
    shape.body = z
      .record(z.unknown())
      .optional()
      .describe("Optional JSON request body forwarded to the operation.");
  }
  return z.object(shape).strict();
}

/** Convert an operationId into a stable snake_case MCP tool name. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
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

function summarize(response: ApiResponse): Record<string, unknown> {
  return { status: response.status, data: response.data };
}

/** Build one MCP tool from a table row, bound to a specific SDK client. */
export function createTool(row: EndpointRow, client: CosmosDbClient): McpTool {
  const [method, path, operationId] = row;
  const inputSchema = buildInputSchema(row);
  return {
    name: toolName(operationId),
    description: `Azure Cosmos DB \`${operationId}\`: ${method} ${path}.`,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const values = parsed.data as Record<string, unknown>;
      const pathParams: Record<string, string> = {};
      for (const name of pathParamNames(path)) {
        pathParams[name] = String(values[name]);
      }
      try {
        const response = await client.request(method, path, {
          pathParams,
          ...(values.body === undefined ? {} : { body: values.body }),
        });
        return textResult(summarize(response));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue (100% of OpenAPI operations) for a client. */
export function createMcpTools(client: CosmosDbClient): readonly McpTool[] {
  return ENDPOINT_TABLE.map((row) => createTool(row, client));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CosmosDbClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CosmosDbClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CosmosDbClient());
