import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, pathParamNames, type ClientOptions, type EndpointSpec } from "./client";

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

/** Semantic MCP server exposing every operation of the JIRA REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-jira.local-1.0.0-swagger";
const SERVER_VERSION = "0.0.1";

const querySchema = z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional();

function slugify(value: string): string {
  return value
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

/** Tool name for one endpoint: method plus path, so every tool is unique. */
export function toolName(ep: EndpointSpec): string {
  return `${ep.method.toLowerCase()}_${slugify(ep.path)}`;
}

/** Build the strict Zod input schema for one endpoint from its path template. */
export function schemaFor(ep: EndpointSpec): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(ep.path)) {
    shape[name] = z
      .union([z.string(), z.number()])
      .describe(`Path parameter ${name} of ${ep.path}`);
  }
  shape.query = querySchema.describe("Query-string parameters");
  shape.body = z.unknown().optional().describe("JSON request body");
  shape.headers = z.record(z.string(), z.string()).optional().describe("Extra request headers");
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

interface ParsedArgs {
  readonly pathParams: Record<string, string | number>;
  readonly query?: Record<string, string | number | boolean>;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
}

function toArgs(ep: EndpointSpec, parsed: Record<string, unknown>): ParsedArgs {
  const pathParams: Record<string, string | number> = {};
  for (const name of pathParamNames(ep.path)) {
    const value = parsed[name];
    if (typeof value === "string" || typeof value === "number") {
      pathParams[name] = value;
    }
  }
  const query = parsed["query"] as Record<string, string | number | boolean> | undefined;
  const headers = parsed["headers"] as Record<string, string> | undefined;
  return { pathParams, query, body: parsed["body"], headers };
}

/**
 * Build the MCP tool catalogue for one endpoint of the API, bound to a client.
 */
export function createTool(client: OrchidClient, ep: EndpointSpec): McpTool {
  const schema = schemaFor(ep);
  return {
    name: toolName(ep),
    description: `${ep.operationId}: ${ep.method} ${ep.path}`,
    method: ep.method,
    path: ep.path,
    operationId: ep.operationId,
    inputSchema: schema,
    handler: async (input) => {
      const parsed = schema.safeParse(input ?? {});
      if (!parsed.success) {
        return errorResult(new Error(`Invalid input: ${parsed.error.message}`));
      }
      try {
        const args = toArgs(ep, parsed.data);
        return textResult(await client.request(ep.method, ep.path, args));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue covering 100% of the API operations. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((ep) => createTool(client, ep));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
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
      const tool = byName.get(name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
