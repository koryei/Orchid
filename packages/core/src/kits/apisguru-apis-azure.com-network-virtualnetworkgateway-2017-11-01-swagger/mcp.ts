/**
 * Semantic MCP server over the Virtual Network Gateway SDK.
 *
 * Every tool is generated from one row of the operation table: its Zod input
 * schema comes from the row's path parameters and body, and its handler calls
 * the SDK method installed for that row with the parsed arguments.
 */
import type { z } from "zod";
import { ApiError, OrchidClient } from "./client";
import { ROWS, TPL, methodName, pathNames, toolName } from "./endpoints";
import { rowSchema } from "./schemas";
import type { Row } from "./types";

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

/** Semantic MCP server exposing every operation of the Virtual Network Gateway RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Name advertised by the MCP server. */
export const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2017-11-01-swagger";
/** Version advertised by the MCP server. */
export const SERVER_VERSION = "0.0.1";

/** Short verb of a row, used to phrase its tool description. */
const VERBS: ReadonlyMap<string, string> = new Map([
  ["GET", "reads"],
  ["POST", "posts to"],
  ["PUT", "writes"],
  ["PATCH", "updates"],
  ["DELETE", "deletes"],
]);

/** SDK surface the tools call into. */
type Callable = Record<string, (...args: unknown[]) => Promise<unknown>>;

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof Error && error.name === "ZodError") {
    return { content: [{ type: "text", text: `Invalid input: ${error.message}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

/** Positional arguments of a row, in the order the SDK method expects them. */
function positional(row: Row, parsed: Record<string, unknown>): readonly unknown[] {
  const args: unknown[] = [parsed];
  if (row[3] === 1) {
    args.push(parsed["body"]);
  }
  return args;
}

/** Builds one MCP tool from a table row and an SDK client. */
function buildTool(row: Row, client: Callable): McpTool {
  const schema = rowSchema(row);
  const sdkMethod = methodName(row[0]);
  const path = TPL + row[2];
  return {
    name: toolName(row[0]),
    description: `${row[0].split("_")[1] ?? ""} operation: ${VERBS.get(row[1]) ?? "calls"} ${path}.`,
    method: row[1],
    path,
    operationId: row[0],
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return {
          content: [
            {
              type: "text",
              text: `Invalid input: ${parsed.error.issues
                .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
                .join("; ")}`,
            },
          ],
          isError: true,
        };
      }
      const values = parsed.data as Record<string, unknown>;
      const method = client[sdkMethod];
      if (method === undefined) {
        return errorResult(new Error(`Unknown SDK method: ${sdkMethod}`));
      }
      try {
        return textResult(await method(...positional(row, values)));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const callable = client as unknown as Callable;
  return ROWS.map((row) => buildTool(row, callable));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

/** Path parameters of a tool name, exposed for callers building requests. */
export { pathNames };
