/**
 * The semantic MCP server: every OpenAPI operation of the Tag service is one
 * tool with a strict Zod input schema and a handler bound to the SDK client.
 * The catalogue itself lives in the data table of `tools.ts`.
 */
import type { z } from "zod";
import { ApiError, OrchidClient } from "./client";
import { redactText } from "./security";
import { TOOL_ROWS, type ToolRow } from "./tools";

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

/** Semantic MCP server exposing every operation of the Tag service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimtags-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";
/** Deepest object/array nesting any MCP body accepts. */
const MAX_DEPTH = 8;
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Reject prototype-polluting payloads before a schema even looks at them: a
 * key named `__proto__`, `constructor` or `prototype` anywhere in the tree is
 * an injection attempt, and absurdly deep nesting is a denial-of-service one.
 */
function assertSafeInput(input: unknown, depth = 0): void {
  if (depth > MAX_DEPTH) {
    throw new Error("Input nesting too deep");
  }
  if (input === null || typeof input !== "object") {
    return;
  }
  if (Array.isArray(input)) {
    for (const item of input) {
      assertSafeInput(item, depth + 1);
    }
    return;
  }
  for (const key of Object.getOwnPropertyNames(input)) {
    if (UNSAFE_KEYS.has(key)) {
      throw new Error(`Unsafe object key in tool input: ${key}`);
    }
    const descriptor = Object.getOwnPropertyDescriptor(input, key);
    if (descriptor && "value" in descriptor) {
      assertSafeInput(descriptor.value, depth + 1);
    }
  }
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown, secret?: string): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const message = redactText(raw, secret);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run(row: ToolRow, client: OrchidClient, input: unknown): Promise<McpToolResult> {
  let parsed: unknown;
  try {
    assertSafeInput(input);
    parsed = row.schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await row.run(client, parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function toTool(row: ToolRow, client: OrchidClient): McpTool {
  return {
    name: row.name,
    description: row.description,
    method: row.method,
    path: row.path,
    operationId: row.operationId,
    inputSchema: row.schema,
    handler: (input) => run(row, client, input),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tools: McpTool[] = [];
  for (const row of TOOL_ROWS) {
    tools.push(toTool(row, client));
  }
  return tools;
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map<string, McpTool>();
  for (const tool of tools) {
    byName.set(tool.name, tool);
  }
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
