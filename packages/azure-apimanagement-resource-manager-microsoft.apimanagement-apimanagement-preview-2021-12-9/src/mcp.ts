/**
 * Semantic MCP server for the Azure API Management "apisByTags" surface.
 *
 * Every tool carries a strict Zod input schema and an executable handler that
 * is wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  createClient,
  SDK_ENDPOINTS,
  type CallOptions,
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
] as const;

const snake = (operationId: string): string =>
  operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();

const templateParamNames = (template: string): string[] =>
  Array.from(template.matchAll(/\{([^}]+)\}/g), (match) => match[1] ?? "").filter(Boolean);

const pathShapeFor = (template: string): z.ZodRawShape => {
  const names = new Set(templateParamNames(template));
  const shape: z.ZodRawShape = {};
  for (const name of PATH_PARAM_NAMES) {
    if (!names.has(name)) continue;
    shape[name] = z
      .union([z.string().min(1), z.number()])
      .describe(`Path parameter ${name}.`);
  }
  return shape;
};

const queryShape: z.ZodRawShape = {
  filter: z
    .string()
    .optional()
    .describe(
      "OData $filter expression. Supported fields: name, displayName, apiRevision, path, description, serviceUrl, isCurrent."
    ),
  top: z.number().int().min(1).optional().describe("Number of records to return ($top)."),
  skip: z.number().int().min(0).optional().describe("Number of records to skip ($skip)."),
  includeNotTaggedApis: z
    .boolean()
    .optional()
    .describe("Include APIs that are not tagged."),
  apiVersion: z
    .string()
    .optional()
    .describe("Version of the API to be used with the client request."),
};

export const ApiListByTagsInputSchema = z
  .object({
    path: z
      .object(pathShapeFor(`${SDK_ENDPOINTS[0]?.path ?? ""}`))
      .strict()
      .describe("Path parameters for the operation."),
    query: z
      .object(queryShape)
      .strict()
      .optional()
      .describe("Optional query parameters."),
  })
  .strict();

const toQuery = (query: Record<string, unknown> | undefined): QueryParams => {
  const out: QueryParams = {};
  if (!query) return out;
  for (const key of Object.keys(query)) {
    const value = query[key];
    if (value === undefined || value === null) continue;
    if (key === "apiVersion") out["api-version"] = String(value);
    else if (key === "filter") out["$filter"] = String(value);
    else if (key === "top") out["$top"] = Number(value);
    else if (key === "skip") out["$skip"] = Number(value);
    else if (typeof value === "boolean" || typeof value === "number") out[key] = value;
    else out[key] = String(value);
  }
  return out;
};

interface ParsedInput {
  path: Record<string, string | number>;
  query?: Record<string, unknown>;
  body?: unknown;
}

export function createMcpTools(client: Client): ToolDefinition[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema = ApiListByTagsInputSchema;
    return {
      name: `apimanagement_${snake(endpoint.operationId)}`,
      description:
        `Semantic MCP tool for ${endpoint.operationId}: lists the APIs associated with tags ` +
        `in an Azure API Management service via ${endpoint.method} ${endpoint.path}.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<SdkResponse> => {
        const parsed = schema.parse(input) as ParsedInput;
        const options: CallOptions = {
          path: parsed.path,
          query: toQuery(parsed.query),
        };
        return client.call(endpoint.operationId as OperationId, options);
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
