/**
 * Semantic MCP server for the Azure API Management developer portal content
 * surface (api-version 2023-05-01-preview).
 *
 * Every tool carries a strict Zod input schema plus an executable handler that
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

const PATH_PARAM_SHAPE: Record<string, z.ZodTypeAny> = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier."),
  resourceGroupName: z.string().min(1).describe("Resource group name."),
  serviceName: z.string().min(1).describe("API Management service instance name."),
  contentTypeId: z.string().min(1).describe("Developer portal content type identifier."),
  contentItemId: z.string().min(1).describe("Developer portal content item identifier."),
};

const BODY_OPERATION_IDS: ReadonlySet<string> = new Set<string>([
  "ContentType_CreateOrUpdate",
  "ContentItem_CreateOrUpdate",
]);

const templateParamNames = (template: string): string[] =>
  Array.from(template.matchAll(/\{([^}]+)\}/g), (match) => match[1] ?? "").filter(Boolean);

const snake = (operationId: string): string =>
  operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();

export const toolNameFor = (operationId: string): string =>
  `apimanagement_content_${snake(operationId)}`;

export const buildInputSchema = (template: string, hasBody: boolean): z.ZodTypeAny => {
  const pathShape: z.ZodRawShape = {};
  for (const name of templateParamNames(template)) {
    const field = PATH_PARAM_SHAPE[name];
    pathShape[name] = field ?? z.string().min(1).describe(`Path parameter ${name}.`);
  }
  const queryShape: z.ZodRawShape = {
    apiVersion: z
      .string()
      .optional()
      .describe("Version of the API to be used with the client request."),
  };
  const headerShape: z.ZodRawShape = {
    "If-Match": z
      .string()
      .optional()
      .describe("ETag of the entity, used for optimistic concurrency."),
  };
  const shape: z.ZodRawShape = {
    path: z.object(pathShape).strict().describe("Path parameters for the operation."),
    query: z.object(queryShape).strict().optional().describe("Optional query parameters."),
    headers: z.object(headerShape).strict().optional().describe("Optional header parameters."),
  };
  if (hasBody) {
    shape.body = z
      .record(z.string(), z.unknown())
      .describe("JSON request payload for the create or update operation.");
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
    const hasBody = BODY_OPERATION_IDS.has(endpoint.operationId);
    const schema = buildInputSchema(endpoint.path, hasBody);
    return {
      name: toolNameFor(endpoint.operationId),
      description:
        `Semantic MCP tool for ${endpoint.operationId}: performs ` +
        `${endpoint.method} ${endpoint.path} against Azure API Management.`,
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
