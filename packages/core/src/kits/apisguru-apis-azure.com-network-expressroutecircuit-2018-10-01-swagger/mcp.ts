/**
 * Semantic MCP server over the ExpressRoute circuit SDK.
 *
 * Every tool is generated from one row of the operation table: its Zod input
 * schema comes from the row's path parameters and its handler calls the SDK
 * method installed for that row with the parsed positional arguments.
 */
import type { z } from "zod";
import { ApiError, ExpressRouteCircuitClient } from "./client";
import { EXPRESS_ROUTE_ROWS, pathParamNames, rowHasBody } from "./endpoints";
import { rowSchema } from "./schemas";
import type { ExpressRouteRow } from "./types";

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

/** Semantic MCP server exposing every operation of the ExpressRoute circuit API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Name advertised by the MCP server. */
export const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecircuit-2018-10-01-swagger";

/** Version advertised by the MCP server. */
export const SERVER_VERSION = "0.0.1";

/** SDK surface the tools call into. */
type Callable = Record<string, (...args: unknown[]) => Promise<unknown>>;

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

/** Positional arguments of a row, in the order the SDK method expects them. */
function positional(row: ExpressRouteRow, parsed: Record<string, unknown>): readonly unknown[] {
  const args: unknown[] = pathParamNames(row[1]).map((name) => parsed[name]);
  if (rowHasBody(row)) {
    args.push(parsed["body"]);
  }
  return args;
}

/** Builds one MCP tool from a table row and an SDK client. */
function buildTool(row: ExpressRouteRow, client: Callable): McpTool {
  const schema = rowSchema(row);
  return {
    name: row[4],
    description: row[5],
    method: row[0],
    path: row[1],
    operationId: row[2],
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const values = parsed.data as Record<string, unknown>;
      const method = client[row[3]];
      if (method === undefined) {
        return errorResult(new Error(`Unknown SDK method: ${row[3]}`));
      }
      try {
        const data = await method(...positional(row, values));
        return textResult(row[0] === "DELETE" ? null : data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ExpressRouteCircuitClient): readonly McpTool[] {
  const callable = client as unknown as Callable;
  return EXPRESS_ROUTE_ROWS.map((row) => buildTool(row, callable));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ExpressRouteCircuitClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ExpressRouteCircuitClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ExpressRouteCircuitClient());
