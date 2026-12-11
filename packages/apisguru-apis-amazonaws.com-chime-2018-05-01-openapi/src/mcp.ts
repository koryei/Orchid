import { z } from "zod";
import {
  ChimeClient,
  DEFAULT_CHIME_BASE_URL,
  SDK_ENDPOINTS,
  endpointPathParams,
  type CallOptions,
  type EndpointSpec,
} from "./client";

/** Strict Zod object schema accepted by an MCP tool. */
export type ToolInput = z.ZodObject<z.ZodRawShape>;

/** Arguments handed to a tool handler after validation. */
export type ToolArgs = Record<string, unknown>;

/** MCP tool descriptor: strict Zod schema plus an executable handler. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: ToolInput;
  readonly handler: (args: ToolArgs) => Promise<unknown>;
}

const BODY_METHODS: ReadonlySet<string> = new Set(["POST", "PUT", "PATCH"]);

const QUERY_SCHEMA = z
  .record(z.union([z.string(), z.number(), z.boolean()]))
  .optional()
  .describe("Query string parameters");

const HEADERS_SCHEMA = z
  .record(z.string())
  .optional()
  .describe("Extra request headers, e.g. x-amz-chime-bearer");

const BODY_SCHEMA = z.unknown().optional().describe("JSON request body");

/** `GetAccount` becomes `get_account`, the MCP tool naming convention. */
export function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** Human readable tool description derived from the operation. */
export function toolDescription(endpoint: EndpointSpec): string {
  const spaced = endpoint.operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
  return `${spaced.charAt(0).toUpperCase()}${spaced.slice(1)} (${endpoint.method} ${endpoint.path}).`;
}

/** Builds the strict input schema for an endpoint. */
export function buildInputSchema(endpoint: EndpointSpec): ToolInput {
  const shape: z.ZodRawShape = {};
  for (const param of endpointPathParams(endpoint)) {
    shape[param] = z.string().min(1).describe(`Path parameter ${param}`);
  }
  shape.query = QUERY_SCHEMA;
  shape.headers = HEADERS_SCHEMA;
  if (BODY_METHODS.has(endpoint.method)) {
    shape.body = BODY_SCHEMA;
  }
  return z.object(shape).strict();
}

/** Splits validated tool arguments into path, query, header and body parts. */
export function toCallOptions(endpoint: EndpointSpec, args: ToolArgs): CallOptions {
  const options: CallOptions = { path: {} };
  const path: Record<string, string | number> = {};
  for (const param of endpointPathParams(endpoint)) {
    const value = args[param];
    if (typeof value === "string" || typeof value === "number") {
      path[param] = value;
    }
  }
  options.path = path;

  const query = args.query;
  if (query && typeof query === "object" && !Array.isArray(query)) {
    const entries: Record<string, string | number | boolean | undefined> = {};
    for (const [key, value] of Object.entries(query as Record<string, unknown>)) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        entries[key] = value;
      }
    }
    options.query = entries;
  }

  const headers = args.headers;
  if (headers && typeof headers === "object" && !Array.isArray(headers)) {
    const entries: Record<string, string> = {};
    for (const [key, value] of Object.entries(headers as Record<string, unknown>)) {
      if (typeof value === "string") {
        entries[key] = value;
      }
    }
    options.headers = entries;
  }

  if (args.body !== undefined) {
    options.body = args.body;
  }
  return options;
}

/** Creates the MCP tool for one endpoint bound to a client. */
export function createTool(endpoint: EndpointSpec, client: ChimeClient): McpTool {
  const inputSchema = buildInputSchema(endpoint);
  return {
    name: toolName(endpoint.operationId),
    description: toolDescription(endpoint),
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (args: ToolArgs): Promise<unknown> => {
      const parsed = inputSchema.parse(args);
      return client.request(endpoint.method, endpoint.path, toCallOptions(endpoint, parsed));
    },
  };
}

/** Every MCP tool, one per OpenAPI operation. */
export function createMcpTools(client: ChimeClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => createTool(endpoint, client));
}

/** MCP tools bound to a default client; build your own for real credentials. */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(
  new ChimeClient({ baseUrl: DEFAULT_CHIME_BASE_URL })
);

/** Looks up a tool by name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
