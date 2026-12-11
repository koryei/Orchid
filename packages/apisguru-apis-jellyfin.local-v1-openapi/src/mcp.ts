/**
 * Semantic MCP (Model Context Protocol) server surface for the Jellyfin API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` derived from the path template and an executable
 * `handler` wired to {@link OrchidClient}.
 */
import { z } from "zod";
import { OrchidClient, SDK_ENDPOINTS, type SdkEndpoint } from "./client";
import { pathParamNames } from "./endpoints/rows";

/** A text content block returned by an MCP tool. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by every MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
  readonly structuredContent?: unknown;
}

/** A single MCP tool exposing one Jellyfin operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client?: OrchidClient) => Promise<McpToolResult>;
}

/** Minimal MCP server surface: a tool registry plus a dispatcher. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpTool[];
  callTool(name: string, args: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "jellyfin-mcp";
const SERVER_VERSION = "1.0.0";

/** Stable snake_case tool name derived from an operation id. */
export function toolName(operationId: string): string {
  const snake = operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
  return snake.length > 0 ? snake : "operation";
}

/**
 * Builds a strict input schema for one endpoint: every path placeholder
 * becomes a required string field, plus optional `query` and `body` slots.
 */
export function buildInputSchema(path: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  shape.query = z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
    .optional()
    .describe("Optional query string parameters");
  shape.body = z.unknown().optional().describe("Optional JSON request body");
  return z.object(shape).strict();
}

function textResult(value: unknown): McpToolResult {
  const text = typeof value === "string" ? value : JSON.stringify(value ?? null);
  return { content: [{ type: "text", text: text.slice(0, 8000) }], structuredContent: value };
}

function errorResult(message: string): McpToolResult {
  return { content: [{ type: "text", text: message }], isError: true };
}

function describeEndpoint(endpoint: SdkEndpoint): string {
  return `${endpoint.method} ${endpoint.path} (operationId ${endpoint.operationId})`;
}

function makeTool(endpoint: SdkEndpoint, name: string, defaultClient: OrchidClient): McpTool {
  const inputSchema = buildInputSchema(endpoint.path);
  const paramNames = pathParamNames(endpoint.path);
  return {
    name,
    description: `Jellyfin operation ${describeEndpoint(endpoint)}.`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (args: unknown, client: OrchidClient = defaultClient): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(args ?? {});
      if (!parsed.success) {
        const issues = parsed.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
        return errorResult(`Invalid arguments for ${name}: ${issues.join("; ")}`);
      }
      const data = parsed.data as Record<string, unknown>;
      const pathParams: Record<string, string> = {};
      for (const param of paramNames) {
        pathParams[param] = String(data[param]);
      }
      const query = data.query as Record<string, string | number | boolean> | undefined;
      try {
        const result = await client.request<unknown>(endpoint.method, endpoint.path, {
          pathParams,
          query,
          body: data.body,
        });
        return textResult(result);
      } catch (error) {
        return errorResult(error instanceof Error ? error.message : String(error));
      }
    },
  };
}

function uniqueNames(endpoints: readonly SdkEndpoint[]): string[] {
  const used = new Map<string, number>();
  return endpoints.map((endpoint) => {
    const base = toolName(endpoint.operationId);
    const count = used.get(base) ?? 0;
    used.set(base, count + 1);
    return count === 0 ? base : `${base}_${count + 1}`;
  });
}

/** Builds the full MCP tool list bound to a client. */
export function createMcpTools(client: OrchidClient = new OrchidClient()): readonly McpTool[] {
  const names = uniqueNames(SDK_ENDPOINTS);
  return SDK_ENDPOINTS.map((endpoint, index) => makeTool(endpoint, names[index] ?? toolName(endpoint.operationId), client));
}

/** Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair. */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools();

/** Convenience index of tools by name. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/** Creates an {@link McpServer} dispatching to every tool. */
export function createMcpServer(client: OrchidClient = new OrchidClient()): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () => tools,
    callTool: async (name: string, args: unknown): Promise<McpToolResult> => {
      const tool = byName.get(name);
      if (!tool) {
        return errorResult(`Unknown MCP tool: ${name}`);
      }
      return tool.handler(args, client);
    },
  };
}

/** The default MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer();
