/**
 * MCP server plumbing shared by every package of this shape: the tool
 * interfaces, the result envelopes, the guarded handler runner and the server
 * that dispatches by tool name.
 */
import type { z } from "zod";
import { ENDPOINTS_BY_ID, type EndpointSpec } from "./endpoints";
import { ApiError } from "./transport";
import type { OrchidClient } from "./client";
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

/** Semantic MCP server exposing every operation of one management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** The endpoint of an operation id. */
export function endpointOf(operationId: string): EndpointSpec {
  const endpoint = ENDPOINTS_BY_ID.get(operationId);
  if (endpoint === undefined) {
    throw new Error(`Unknown operation id: ${operationId}`);
  }
  return endpoint;
}

/** Wrap a successful value in a text result. */
export function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

/** Wrap a failure in an error result, prefixed with the HTTP status when known. */
export function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Run an operation and turn a failure into an error result. */
export async function runGuarded<Out>(execute: () => Promise<Out>): Promise<McpToolResult> {
  try {
    return textResult(await execute());
  } catch (error) {
    return errorResult(error);
  }
}

/** Build one MCP tool from a table row and a client. */
export function toolFromRow(row: ToolRow, client: OrchidClient): McpTool {
  const endpoint = endpointOf(row.operationId);
  return {
    name: row.name,
    description: row.description,
    method: endpoint.method,
    path: endpoint.path,
    operationId: row.operationId,
    inputSchema: row.schema,
    handler: (input) => runGuarded(() => row.run(client, input)),
  };
}

/** Build the whole tool catalogue for a client. */
export function toolsFor(client: OrchidClient): readonly McpTool[] {
  return TOOL_ROWS.map((row) => toolFromRow(row, client));
}

/** Build a semantic MCP server over a tool catalogue. */
export function serverFrom(name: string, version: string, tools: readonly McpTool[]): McpServer {
  return {
    name,
    version,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (toolName, input) => {
      const tool = tools.find((entry) => entry.name === toolName);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${toolName}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Sanitiser of raw tool input. */
export type InputSanitizer = (input: unknown) => unknown;

/** Redactor of error text. */
export type TextRedactor = (text: string) => string;

function redactResult(result: McpToolResult, redact: TextRedactor): McpToolResult {
  if (!result.isError) {
    return result;
  }
  return {
    content: result.content.map((block) => ({ type: "text", text: redact(block.text) })),
    isError: true,
  };
}

function refusal(error: unknown, redact: TextRedactor): McpToolResult {
  const message = error instanceof Error ? error.message : "Invalid tool input";
  return { content: [{ type: "text", text: redact(message) }], isError: true };
}

/**
 * Wrap one tool so a hostile payload is deep-sanitised before Zod runs and
 * error text is redacted of bearer tokens, SAS keys and management keys.
 */
export function harden(tool: McpTool, sanitize: InputSanitizer, redact: TextRedactor): McpTool {
  return {
    ...tool,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let safeInput: unknown;
      try {
        safeInput = sanitize(input);
      } catch (error) {
        return refusal(error, redact);
      }
      return redactResult(await tool.handler(safeInput), redact);
    },
  };
}

/** Build a server whose `callTool` refuses hostile payloads and never echoes a secret. */
export function hardenedServer(base: McpServer, sanitize: InputSanitizer, redact: TextRedactor): McpServer {
  return {
    name: base.name,
    version: base.version,
    tools: base.tools.map((tool) => harden(tool, sanitize, redact)),
    listTools: () => base.listTools(),
    callTool: async (name, input) => {
      let safeInput: unknown;
      try {
        safeInput = sanitize(input);
      } catch (error) {
        return refusal(error, redact);
      }
      return redactResult(await base.callTool(name, safeInput), redact);
    },
  };
}
