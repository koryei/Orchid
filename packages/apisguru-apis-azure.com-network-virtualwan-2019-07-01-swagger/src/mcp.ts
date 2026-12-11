import { z } from "zod";
import { ApiError, OrchidClient, type CallOptions, type ClientOptions } from "./client";
import { ROUTES, type Route } from "./routes";
import { buildSchema, describe, placeholders } from "./schemas";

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

/** Semantic MCP server exposing every operation of the Azure VirtualWAN API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualwan-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Bearer credentials and signed query parameters, anywhere in a message. */
const SECRET_PATTERN = /(bearer\s+)[^\s"',;]+|((?:sig|token|access_token|code|secret|key)=)[^&\s"',;]+/gi;

/** Strip credentials from any text that leaves the server. */
const scrub = (text: string): string =>
  text.replace(SECRET_PATTERN, (_match: string, bearer?: string, key?: string) =>
    bearer ? `${bearer}[REDACTED]` : `${key ?? ""}[REDACTED]`
  );

/** `camelCase` method name -> `snake_case` MCP tool name. */
const toolName = (name: string): string => name.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? { ok: true });
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = scrub(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

type Call = (...args: unknown[]) => Promise<unknown>;

/** Build one MCP tool from a route row, bound to an SDK client. */
function buildTool(client: OrchidClient, row: Route): McpTool {
  const [name, method, path, count, hasBody, op] = row;
  const inputSchema = buildSchema(row);
  return {
    name: toolName(name),
    description: describe(op, method, path),
    method,
    path,
    operationId: op,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) return errorResult(parsed.error);
      const data = parsed.data as Record<string, unknown>;
      const args: unknown[] = placeholders(path)
        .slice(1, count + 1)
        .map((key) => data[key]);
      if (hasBody) args.push(data.body);
      args.push({ subscriptionId: data.subscriptionId } as CallOptions);
      const call = (client as unknown as Record<string, Call | undefined>)[name];
      if (typeof call !== "function") return errorResult(new Error(`Unknown SDK method: ${name}`));
      try {
        return textResult((await call.apply(client, args)) ?? { ok: true });
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ROUTES.map((row) => buildTool(client, row));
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = byName.get(name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${scrub(name)}` }], isError: true };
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
