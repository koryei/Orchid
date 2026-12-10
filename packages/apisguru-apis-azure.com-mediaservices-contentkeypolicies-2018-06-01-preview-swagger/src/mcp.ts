/**
 * Semantic MCP server for the Azure Media Services Content Key Policies
 * surface.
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

const PATH_PARAM_DESCRIPTIONS: Record<string, string> = {
  subscriptionId: "The unique identifier for a Microsoft Azure subscription.",
  resourceGroupName: "The name of the resource group within the Azure subscription.",
  accountName: "The Media Services account name.",
  contentKeyPolicyName: "The Content Key Policy name.",
};

/** Query parameters (other than api-version) supported per operation. */
const OPERATION_QUERY_PARAMS: Record<string, readonly string[]> = {
  ContentKeyPolicies_List: ["$filter", "$top", "$orderby"],
};

const templateParamNames = (template: string): string[] =>
  Array.from(template.matchAll(/\{([^}]+)\}/g), (match) => match[1] ?? "").filter(Boolean);

const describe = (operationId: string, method: string, path: string): string =>
  `Semantic MCP tool for ${operationId}: performs ${method} ${path} against Azure Media Services Content Key Policies.`;

const snake = (operationId: string): string =>
  operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();

const QUERY_SCHEMAS: Record<string, z.ZodTypeAny> = {
  "$filter": z
    .string()
    .optional()
    .describe("Restricts the set of items returned (maps to $filter)."),
  "$top": z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Limits the number of items returned from a collection (maps to $top)."),
  "$orderby": z
    .string()
    .optional()
    .describe(
      "Specifies the key by which the result collection should be ordered (maps to $orderby)."
    ),
};

const API_VERSION_SCHEMA = z
  .string()
  .optional()
  .describe("The version of the API to be used with the client request (maps to api-version).");

const contentKeyPolicyOptionSchema = z
  .object({
    name: z.string().optional().describe("The Policy Option description."),
    configuration: z
      .record(z.unknown())
      .describe(
        "The key delivery configuration, discriminated by @odata.type (ClearKey, PlayReady, Widevine, FairPlay)."
      ),
    restriction: z
      .record(z.unknown())
      .describe(
        "The key delivery restriction, discriminated by @odata.type (Open, Token, Unknown)."
      ),
  })
  .strict();

const contentKeyPolicyBodySchema = z
  .object({
    properties: z
      .object({
        description: z.string().optional().describe("A description for the Policy."),
        options: z
          .array(contentKeyPolicyOptionSchema)
          .describe("The Key Policy options."),
      })
      .strict()
      .describe("The properties of the Content Key Policy."),
  })
  .strict()
  .describe("A Content Key Policy resource.");

const BODY_SCHEMAS: Record<string, z.ZodTypeAny> = {
  ContentKeyPolicies_CreateOrUpdate: contentKeyPolicyBodySchema.optional(),
  ContentKeyPolicies_Update: contentKeyPolicyBodySchema.optional(),
};

const buildSchema = (operationId: string, template: string): z.ZodTypeAny => {
  const pathNames = new Set(templateParamNames(template));
  const pathShape: z.ZodRawShape = {};
  for (const name of Object.keys(PATH_PARAM_DESCRIPTIONS)) {
    if (!pathNames.has(name)) continue;
    pathShape[name] = z
      .union([z.string().min(1), z.number()])
      .describe(PATH_PARAM_DESCRIPTIONS[name] ?? `Path parameter ${name}`);
  }
  const queryShape: z.ZodRawShape = { apiVersion: API_VERSION_SCHEMA };
  for (const name of OPERATION_QUERY_PARAMS[operationId] ?? []) {
    const querySchema = QUERY_SCHEMAS[name];
    if (!querySchema) continue;
    queryShape[name === "$filter" ? "filter" : name === "$top" ? "top" : "orderby"] = querySchema;
  }
  const shape: z.ZodRawShape = {
    path: z.object(pathShape).strict().describe("Path parameters for the operation."),
    query: z.object(queryShape).strict().optional().describe("Optional query parameters."),
  };
  const bodySchema = BODY_SCHEMAS[operationId];
  if (bodySchema) shape.body = bodySchema.describe("Optional JSON request body.");
  return z.object(shape).strict();
};

const QUERY_ALIASES: Record<string, string> = {
  filter: "$filter",
  top: "$top",
  orderby: "$orderby",
  apiVersion: "api-version",
};

const toQuery = (query: Record<string, unknown> | undefined): QueryParams => {
  const out: QueryParams = {};
  if (!query) return out;
  for (const alias of Object.keys(QUERY_ALIASES)) {
    const value = query[alias];
    const name = QUERY_ALIASES[alias];
    if (value === undefined || value === null || !name) continue;
    out[name] = typeof value === "number" || typeof value === "boolean" ? value : String(value);
  }
  return out;
};

export function createMcpTools(client: Client): ToolDefinition[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const operationId = endpoint.operationId as string;
    const schema = buildSchema(operationId, endpoint.path);
    return {
      name: `mediaservices_${snake(operationId)}`,
      description: describe(operationId, endpoint.method, endpoint.path),
      method: endpoint.method,
      path: endpoint.path,
      operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<SdkResponse> => {
        const parsed = schema.parse(input) as {
          path: Record<string, string | number>;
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
