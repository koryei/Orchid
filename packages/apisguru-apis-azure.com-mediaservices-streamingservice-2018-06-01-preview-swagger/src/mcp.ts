/**
 * Semantic MCP server for the Azure Media Services streaming service surface.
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
  operationId: OperationId;
  inputSchema: z.ZodTypeAny;
  handler: (input: unknown) => Promise<SdkResponse>;
}

/** Path parameters declared across the spec, in template order. */
const PATH_PARAM_NAMES = [
  "subscriptionId",
  "resourceGroupName",
  "accountName",
  "liveEventName",
  "liveOutputName",
  "streamingEndpointName",
] as const;

/** Operations that accept the optional `autoStart` query flag. */
const AUTO_START_OPERATIONS = new Set<string>(["LiveEvents_Create", "StreamingEndpoints_Create"]);

/** Operations whose request body is required by the spec. */
const BODY_OPERATIONS = new Set<string>([
  "LiveEvents_Update",
  "LiveEvents_Create",
  "LiveOutputs_Create",
  "LiveEvents_Stop",
  "StreamingEndpoints_Update",
  "StreamingEndpoints_Create",
  "StreamingEndpoints_Scale",
]);

const PATH_PARAM_DESCRIPTIONS: Record<string, string> = {
  subscriptionId: "The unique identifier for a Microsoft Azure subscription.",
  resourceGroupName: "The name of the resource group within the Azure subscription.",
  accountName: "The Media Services account name.",
  liveEventName: "The name of the Live Event.",
  liveOutputName: "The name of the Live Output.",
  streamingEndpointName: "The name of the StreamingEndpoint.",
};

const templateParamNames = (template: string): string[] =>
  Array.from(template.matchAll(/\{([^}]+)\}/g), (match) => match[1] ?? "").filter(Boolean);

const snake = (operationId: string): string =>
  operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();

const describe = (operationId: string, method: string, path: string): string =>
  `Semantic MCP tool for ${operationId}: performs ${method} ${path} against Azure Media Services streaming resources.`;

const buildSchema = (template: string, operationId: string): z.ZodTypeAny => {
  const pathNames = new Set(templateParamNames(template));
  const pathShape: z.ZodRawShape = {};
  for (const name of PATH_PARAM_NAMES) {
    if (!pathNames.has(name)) continue;
    pathShape[name] = z
      .union([z.string(), z.number()])
      .describe(PATH_PARAM_DESCRIPTIONS[name] ?? `Path parameter ${name}`);
  }
  const queryShape: z.ZodRawShape = {
    apiVersion: z
      .string()
      .optional()
      .describe("The version of the API to be used with the client request."),
  };
  if (AUTO_START_OPERATIONS.has(operationId)) {
    queryShape.autoStart = z
      .boolean()
      .optional()
      .describe("The flag indicating whether to auto start the resource.");
  }
  const shape: z.ZodRawShape = {
    path: z.object(pathShape).strict().describe("Path parameters for the operation."),
    query: z.object(queryShape).strict().optional().describe("Optional query parameters."),
  };
  if (BODY_OPERATIONS.has(operationId)) {
    shape.body = z
      .unknown()
      .refine((value) => value !== undefined, { message: "body is required" })
      .describe("JSON request body for the operation.");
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
    } else {
      out[key] = String(value);
    }
  }
  return out;
};

interface ParsedToolInput {
  path: Record<string, string | number>;
  query?: Record<string, unknown>;
  body?: unknown;
}

export function createMcpTools(client: Client): ToolDefinition[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema = buildSchema(endpoint.path, endpoint.operationId);
    return {
      name: `mediaservices_${snake(endpoint.operationId)}`,
      description: describe(endpoint.operationId, endpoint.method, endpoint.path),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<SdkResponse> => {
        const parsed = schema.parse(input) as ParsedToolInput;
        const options: CallOptions = {
          path: parsed.path,
          query: toQuery(parsed.query),
        };
        if (parsed.body !== undefined) options.body = parsed.body;
        return client.dispatch(endpoint.operationId, options);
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
