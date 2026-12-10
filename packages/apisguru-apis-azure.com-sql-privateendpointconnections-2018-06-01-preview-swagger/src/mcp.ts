/**
 * Semantic MCP server for the Azure SQL "PrivateEndpointConnections" surface.
 *
 * Every tool carries a strict Zod input schema and an executable handler that
 * is wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  createClient,
  SDK_ENDPOINTS,
  type Client,
  type ClientConfig,
  type OperationId,
  type QueryParams,
  type SdkResponse,
} from "./client";

export interface ToolDefinition {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodTypeAny;
  handler: (input: unknown) => Promise<SdkResponse>;
}

const subscriptionId = z.string().min(1).describe("The subscription ID that identifies an Azure subscription.");

const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");

const serverName = z.string().min(1).describe("The name of the server.");

const privateEndpointConnectionName = z
  .string()
  .min(1)
  .describe("The name of the private endpoint connection.");

const apiVersion = z
  .string()
  .optional()
  .describe("The API version to use for the request (defaults to 2018-06-01-preview).");

const privateLinkServiceConnectionState = z
  .object({
    status: z.string().describe("The private link service connection status."),
    description: z.string().describe("The private link service connection description."),
    actionsRequired: z
      .string()
      .optional()
      .describe("The actions required for private link service connection."),
  })
  .strict()
  .describe("The private link service connection state.");

const privateEndpointConnectionBody = z
  .object({
    properties: z
      .object({
        privateEndpoint: z
          .object({ id: z.string().describe("Resource id of the private endpoint.") })
          .strict()
          .optional(),
        privateLinkServiceConnectionState,
      })
      .strict()
      .describe("Properties of a private endpoint connection."),
  })
  .strict()
  .describe("A private endpoint connection resource.");

const serverPath = z
  .object({ subscriptionId, resourceGroupName, serverName })
  .strict()
  .describe("Path parameters identifying the Azure SQL server.");

const connectionPath = serverPath
  .extend({ privateEndpointConnectionName })
  .strict()
  .describe("Path parameters identifying a single private endpoint connection.");

const templateParamNames = (template: string): string[] =>
  Array.from(template.matchAll(/\{([^}]+)\}/g), (match) => match[1] ?? "").filter(Boolean);

const pathSchemaFor = (template: string): z.ZodTypeAny => {
  const names = new Set(templateParamNames(template));
  if (names.has("privateEndpointConnectionName")) return connectionPath;
  return serverPath;
};

const snake = (operationId: string): string =>
  operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();

const describe = (operationId: string, method: string, path: string): string =>
  `Semantic MCP tool for ${operationId}: performs ${method} ${path} against Azure SQL Database.`;

const BODY_OPERATION_IDS = new Set<string>(["PrivateEndpointConnections_CreateOrUpdate"]);

const buildSchema = (template: string, hasBody: boolean): z.ZodTypeAny => {
  const shape: z.ZodRawShape = {
    path: pathSchemaFor(template),
    query: z
      .object({ apiVersion })
      .strict()
      .optional()
      .describe("Optional query parameters."),
  };
  if (hasBody) {
    shape.body = privateEndpointConnectionBody.describe("JSON request body for the operation.");
  }
  return z.object(shape).strict();
};

const toQuery = (query: Record<string, unknown> | undefined): QueryParams => {
  const out: QueryParams = {};
  if (!query) return out;
  for (const key of Object.keys(query)) {
    const value = query[key];
    if (value === undefined || value === null) continue;
    out[key === "apiVersion" ? "api-version" : key] = String(value);
  }
  return out;
};

export function createMcpTools(client: Client): ToolDefinition[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema = buildSchema(endpoint.path, BODY_OPERATION_IDS.has(endpoint.operationId as string));
    return {
      name: `sql_private_endpoint_connections_${snake(endpoint.operationId.split("_").slice(1).join("_") || endpoint.operationId)}`,
      description: describe(endpoint.operationId, endpoint.method, endpoint.path),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<SdkResponse> => {
        const parsed = schema.parse(input) as {
          path: Record<string, string>;
          query?: Record<string, unknown>;
          body?: unknown;
        };
        return client.call(endpoint.operationId as OperationId, {
          path: parsed.path,
          query: toQuery(parsed.query),
          body: parsed.body,
        });
      },
    };
  });
}

export interface McpServer {
  tools: ToolDefinition[];
  client: Client;
  listTools: () => { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool: (name: string, input: unknown) => Promise<SdkResponse>;
}

export function createMcpServer(config: ClientConfig = {}): McpServer {
  const client = createClient(config);
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool] as const));
  return {
    tools,
    client,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name: string, input: unknown): Promise<SdkResponse> => {
      const tool = byName.get(name);
      if (!tool) throw new Error(`Unknown MCP tool "${name}"`);
      return tool.handler(input);
    },
  };
}

export const MCP_TOOLS: ToolDefinition[] = createMcpTools(createClient());
export const MCP_TOOL_NAMES: string[] = MCP_TOOLS.map((tool) => tool.name);
