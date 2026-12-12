/**
 * Semantic MCP server of the Google Calendar API v3: one tool per OpenAPI
 * operation, each with a strict Zod input schema and a handler bound to the
 * SDK client.
 */
import type { z } from "zod";
import { CalendarClient } from "./engine";
import { ApiError } from "./helpers";
import { exceedsDepth, redactSecrets } from "./security";
import { createCalendarTools } from "./mcp-tools";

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

/** Semantic MCP server exposing every operation of the Calendar API v3. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Hard limit on the serialized size of one tool invocation. */
export const MAX_TOOL_INPUT_BYTES = 1_048_576;

const SERVER_NAME = "apisguru-apis-googleapis.com-calendar-v3-openapi";
const SERVER_VERSION = "3.0.0";

/** Wrap one handler payload as a redacted text result. */
export function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
  return { content: [{ type: "text", text: redactSecrets(text) }] };
}

/** Wrap one failure as a redacted error result. */
export function errorResult(error: unknown): McpToolResult {
  if (error instanceof ApiError) {
    return { content: [{ type: "text", text: redactSecrets(`${error.status}: ${error.message}`) }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  return { content: [{ type: "text", text: redactSecrets(message) }], isError: true };
}

/** Configuration of one semantic tool, parameterised by its Zod schema. */
export interface ToolConfig<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly run: (input: z.infer<Schema>, client: CalendarClient) => Promise<unknown>;
}

function serializedSize(input: unknown): number {
  try {
    return JSON.stringify(input)?.length ?? 0;
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

/** Bind one tool configuration to a client, with depth, size and schema guards. */
export function defineTool<Schema extends z.ZodTypeAny>(
  client: CalendarClient,
  config: ToolConfig<Schema>
): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      if (exceedsDepth(input)) {
        return { content: [{ type: "text", text: "Invalid input: payload nesting too deep" }], isError: true };
      }
      if (serializedSize(input) > MAX_TOOL_INPUT_BYTES) {
        return { content: [{ type: "text", text: "Invalid input: payload exceeds size limit" }], isError: true };
      }
      const parsed = config.inputSchema.safeParse(input);
      if (!parsed.success) {
        const issues = parsed.error.issues.map((issue) => issue.message).join("; ");
        return { content: [{ type: "text", text: `Invalid input: ${issues}` }], isError: true };
      }
      try {
        return textResult(await config.run(parsed.data, client));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client (100% of operations). */
export function createMcpTools(client: CalendarClient): readonly McpTool[] {
  return createCalendarTools(client);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CalendarClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CalendarClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CalendarClient());
