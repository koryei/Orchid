import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";
import { createMcpTools } from "./schemas";
import { exceedsBudget, sanitizeInput, scrub } from "./security";

export { redactSecrets } from "./redact";
export { createMcpTools, TOOL_ROWS } from "./schemas";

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

/** A tool entry as advertised through `tools/list`. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Twilio Verify API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-twilio.com-twilio_verify_v2-1.55.0-openapi";
const SERVER_VERSION = "1.55.0";

function textResult(data: unknown): McpToolResult {
  const payload = typeof data === "string" ? data : JSON.stringify(data ?? { ok: true });
  return { content: [{ type: "text", text: payload }] };
}

/** Error envelope; every credential-shaped substring is scrubbed first. */
function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = scrub(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/**
 * Validate and execute one tool call.
 *
 * The input is budget-checked (size, depth, width, control characters,
 * prototype-pollution keys) before Zod runs, so a hostile payload is refused
 * in linear time, then sanitised so no `__proto__` key can reach a handler.
 */
async function runTool<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): Promise<McpToolResult> {
  if (exceedsBudget(input)) {
    return errorResult(new Error("Input exceeds the accepted size or shape budget"));
  }
  const parsed = schema.safeParse(sanitizeInput(input));
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Register one tool: name, verb, path, operationId, schema and SDK call. */
export function defineTool<Schema extends z.ZodTypeAny>(
  name: string,
  method: string,
  path: string,
  operationId: string,
  inputSchema: Schema,
  call: (client: OrchidClient, input: z.infer<Schema>) => Promise<unknown>
): (client: OrchidClient) => McpTool<Schema> {
  return (client) => ({
    name,
    description: `${operationId} (${method} ${path})`,
    method,
    path,
    operationId,
    inputSchema,
    handler: (input: unknown) => runTool(inputSchema, input, (parsed) => call(client, parsed)),
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const entry = tools.find((candidate) => candidate.name === name);
      if (!entry) {
        return {
          content: [{ type: "text", text: `Unknown tool: ${scrub(name)}` }],
          isError: true,
        };
      }
      return entry.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
