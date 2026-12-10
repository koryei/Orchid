import { z } from "zod";
import { DisplayVideoClient, type CallParams, type ClientOptions, type JsonObject } from "./client.js";
import { SDK_ENDPOINTS, type EndpointSpec } from "./endpoints.js";

/** Text content block returned by an MCP tool. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** Path parameters keyed by the `{placeholder}` name used in the endpoint path. */
export const PathParamsInput = z
  .record(z.string().min(1))
  .describe("Path parameters keyed by placeholder name, e.g. { advertiserId: \"123\" }.");

/** Query parameters forwarded verbatim to the API. */
export const QueryParamsInput = z
  .record(z.union([z.string(), z.number(), z.boolean()]))
  .describe("Query parameters forwarded to the API, e.g. { pageSize: 50 }.");

/** Input accepted by every generated MCP tool. */
export const ToolInput = z
  .object({
    path: PathParamsInput.optional(),
    query: QueryParamsInput.optional(),
    body: z.unknown().optional(),
  })
  .strict();

export type ToolInput = z.infer<typeof ToolInput>;

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<ToolInput>;
  readonly handler: (input: ToolInput) => Promise<McpToolResult>;
}

/** Shape of a served MCP server object. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Metadata describing this MCP server. */
export const MCP_SERVER = {
  name: "displayvideo-v3-mcp",
  version: "0.0.1",
  description:
    "Semantic MCP server for the Display & Video 360 API (v3) with strict Zod schemas over every OpenAPI operation.",
} as const;

/** Convert an operation id such as `displayvideo.advertisers.list` into a tool name. */
export function toolNameFor(operationId: string): string {
  return operationId.replace(/^displayvideo\./, "").replace(/[^A-Za-z0-9]+/g, "_");
}

function placeholderNames(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

function buildTool(endpoint: EndpointSpec, options: ClientOptions): McpTool {
  const required = placeholderNames(endpoint.path);
  const inputSchema = ToolInput.superRefine((value, ctx) => {
    for (const name of required) {
      const supplied = value.path?.[name];
      if (supplied === undefined || supplied === "") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["path", name],
          message: `Missing required path parameter: ${name}`,
        });
      }
    }
  });

  return {
    name: toolNameFor(endpoint.operationId),
    description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId}).`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: ToolInput): Promise<McpToolResult> => {
      const parsed = inputSchema.parse(input);
      const client = new DisplayVideoClient(options);
      const params: CallParams = {
        path: parsed.path ?? {},
        query: parsed.query ?? {},
        body: parsed.body,
      };
      const result: JsonObject = await client.call<JsonObject>(endpoint.operationId, params);
      return {
        content: [{ type: "text", text: JSON.stringify(result ?? {}) }],
      };
    },
  };
}

/** Build every MCP tool from the endpoint manifest. */
export function createMcpTools(options: ClientOptions = {}): McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => buildTool(endpoint, options));
}

/** Every MCP tool for this API, one per OpenAPI operation. */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools();

/** Find a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Create a callable MCP server facade over the tool set. */
export function createMcpServer(options: ClientOptions = {}): McpServer {
  const tools = createMcpTools(options);
  return {
    name: MCP_SERVER.name,
    version: MCP_SERVER.version,
    tools,
    async callTool(name: string, input: unknown): Promise<McpToolResult> {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`Unknown tool: ${name}`);
      }
      const parsed = tool.inputSchema.parse(input);
      return tool.handler(parsed);
    },
  };
}
