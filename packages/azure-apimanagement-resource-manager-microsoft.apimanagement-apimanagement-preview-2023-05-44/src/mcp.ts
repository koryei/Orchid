/**
 * Semantic MCP server for the Azure API Management quota surface.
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

const PATH_PARAM_NAMES = [
  "subscriptionId",
  "resourceGroupName",
  "serviceName",
  "quotaCounterKey",
  "quotaPeriodKey",
] as const;

const BODY_OPERATION_IDS = new Set<string>([
  "QuotaByCounterKeys_Update",
  "QuotaByPeriodKeys_Update",
]);

const templateParamNames = (template: string): string[] =>
  Array.from(template.matchAll(/\{([^}]+)\}/g), (match) => match[1] ?? "").filter(Boolean);

const snake = (operationId: string): string =>
  operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();

const describeTool = (operationId: string, method: string, path: string): string =>
  `Semantic MCP tool for ${operationId}: performs ${method} ${path} against the Azure API Management quota service.`;

const buildSchema = (template: string, hasBody: boolean): z.ZodTypeAny => {
  const pathNames = new Set(templateParamNames(template));
  const pathShape: z.ZodRawShape = {};
  for (const name of PATH_PARAM_NAMES) {
    if (!pathNames.has(name)) continue;
    pathShape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  const shape: z.ZodRawShape = {
    path: z.object(pathShape).strict().describe("Path parameters for the operation."),
    query: z
      .object({
        apiVersion: z
          .string()
          .optional()
          .describe("Version of the API to be used with the client request."),
      })
      .strict()
      .optional()
      .describe("Optional query parameters."),
    headers: z
      .object({
        "If-Match": z
          .string()
          .optional()
          .describe("ETag of the entity used for conditional requests."),
      })
      .strict()
      .optional()
      .describe("Optional header parameters."),
  };
  if (hasBody) {
    shape.body = z
      .object({
        properties: z
          .object({
            callsCount: z.number().optional().describe("Number of calls made."),
            kbTransferred: z.number().optional().describe("Kilobytes transferred."),
          })
          .strict()
          .optional()
          .describe("Quota counter value properties."),
      })
      .strict()
      .describe("Quota counter value update payload.");
  }
  return z.object(shape).strict();
};

const toQuery = (query: Record<string, unknown> | undefined): QueryParams => {
  const out: QueryParams = {};
  if (!query) return out;
  const apiVersion = query.apiVersion;
  if (apiVersion !== undefined && apiVersion !== null) out["api-version"] = String(apiVersion);
  return out;
};

export function createMcpTools(client: Client): ToolDefinition[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema = buildSchema(endpoint.path, BODY_OPERATION_IDS.has(endpoint.operationId));
    return {
      name: `apimanagement_${snake(endpoint.operationId)}`,
      description: describeTool(endpoint.operationId, endpoint.method, endpoint.path),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<SdkResponse> => {
        const parsed = schema.parse(input) as {
          path: Record<string, string>;
          query?: Record<string, unknown>;
          headers?: Record<string, string | undefined>;
          body?: unknown;
        };
        return client.call(endpoint.operationId as OperationId, {
          path: parsed.path,
          query: toQuery(parsed.query),
          headers: parsed.headers,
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
