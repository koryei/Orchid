/**
 * Semantic MCP server for the Azure API Management tenant configuration surface.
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
  "accessName",
  "configurationName",
] as const;

const QUERY_PARAM_NAMES = ["api-version"] as const;

const HEADER_PARAM_NAMES = ["If-Match"] as const;

const BODY_OPERATION_IDS = new Set<string>([
  "TenantAccess_Update",
  "TenantConfiguration_Deploy",
  "TenantConfiguration_Save",
  "TenantConfiguration_Validate",
]);

const IF_MATCH_REQUIRED_OPERATION_IDS = new Set<string>(["TenantAccess_Update"]);

const templateParamNames = (template: string): string[] =>
  Array.from(template.matchAll(/\{([^}]+)\}/g), (match) => match[1] ?? "").filter(Boolean);

const describe = (operationId: string, method: string, path: string): string =>
  `Semantic MCP tool for ${operationId}: performs ${method} ${path} against Azure API Management.`;

const snake = (operationId: string): string =>
  operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();

const pathParamSchema = (name: string): z.ZodTypeAny =>
  name === "accessName"
    ? z
        .enum(["access", "git"])
        .describe("Tenant access identifier: 'access' for access information, 'git' for Git.")
    : z
        .union([z.string(), z.number()])
        .describe(`Path parameter ${name} of the Azure resource path.`);

const buildSchema = (template: string, operationId: string): z.ZodTypeAny => {
  const pathNames = new Set(templateParamNames(template));
  const pathShape: z.ZodRawShape = {};
  for (const name of PATH_PARAM_NAMES) {
    if (!pathNames.has(name)) continue;
    pathShape[name] = pathParamSchema(name);
  }
  const queryShape: z.ZodRawShape = {};
  for (const name of QUERY_PARAM_NAMES) {
    queryShape.apiVersion = z
      .string()
      .optional()
      .describe("Version of the API to be used with the client request.");
  }
  const ifMatch = z
    .string()
    .describe("ETag of the entity, used for conditional requests (Azure If-Match header).");
  const headerShape: z.ZodRawShape = {
    "If-Match": IF_MATCH_REQUIRED_OPERATION_IDS.has(operationId) ? ifMatch : ifMatch.optional(),
  };
  const shape: z.ZodRawShape = {
    path: z.object(pathShape).strict().describe("Path parameters for the operation."),
    query: z.object(queryShape).strict().optional().describe("Optional query parameters."),
    headers: z.object(headerShape).strict().optional().describe("Optional header parameters."),
  };
  if (BODY_OPERATION_IDS.has(operationId)) {
    shape.body = z.unknown().describe("JSON request body for the operation.");
  }
  return z.object(shape).strict();
};

const toQuery = (query: Record<string, unknown> | undefined): QueryParams => {
  const out: QueryParams = {};
  if (!query) return out;
  for (const key of Object.keys(query)) {
    const value = query[key];
    if (value === undefined || value === null) continue;
    if (key === "apiVersion") {
      out["api-version"] = String(value);
    } else if (typeof value === "boolean" || typeof value === "number") {
      out[key] = value;
    } else if (Array.isArray(value)) {
      out[key] = value.map((item) => String(item));
    } else {
      out[key] = String(value);
    }
  }
  return out;
};

interface ParsedToolInput {
  path: Record<string, string | number>;
  query?: Record<string, unknown>;
  headers?: Record<string, string | undefined>;
  body?: unknown;
}

export function createMcpTools(client: Client): ToolDefinition[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema = buildSchema(endpoint.path, endpoint.operationId);
    return {
      name: `apimanagement_${snake(endpoint.operationId)}`,
      description: describe(endpoint.operationId, endpoint.method, endpoint.path),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<SdkResponse> => {
        const parsed = schema.parse(input) as ParsedToolInput;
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
