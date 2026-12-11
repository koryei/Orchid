/**
 * Hardened MCP boundary: every tool input is copied through the pollution
 * sanitiser with depth/node/string budgets before it reaches a Zod schema, and
 * every error text is redacted so tokens can never leak back to the caller.
 */
import type { OrchidClient } from "./client";
import { redact, sanitizeJson } from "./guard";
import { createMcpTools, type McpServer, type McpTool, type McpToolResult } from "./mcp";

/** Longest string accepted from a tool caller. */
export const MAX_TOOL_STRING_LENGTH = 4096;
/** Deepest nesting accepted from a tool caller. */
export const MAX_TOOL_DEPTH = 12;
/** Most values accepted from a tool caller. */
export const MAX_TOOL_NODES = 2_000;

function assertBoundedStrings(value: unknown): void {
  if (typeof value === "string") {
    if (value.length > MAX_TOOL_STRING_LENGTH) {
      throw new Error(`Payload rejected: string longer than ${MAX_TOOL_STRING_LENGTH} characters`);
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertBoundedStrings(item);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const entry of Object.values(value as Record<string, unknown>)) {
      assertBoundedStrings(entry);
    }
  }
}

/** Copy an untrusted tool input into a bounded, pollution-free value. */
export function auditToolInput(input: unknown): unknown {
  const clean = sanitizeJson(input, MAX_TOOL_DEPTH, MAX_TOOL_NODES);
  assertBoundedStrings(clean);
  return clean;
}

function rejection(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Invalid input";
  return { content: [{ type: "text", text: redact(`Invalid input: ${message}`) }], isError: true };
}

function redactResult(result: McpToolResult): McpToolResult {
  if (!result.isError) {
    return result;
  }
  return {
    ...result,
    content: result.content.map((block) => ({ type: "text" as const, text: redact(block.text) })),
  };
}

/** Tool catalogue whose handlers audit input and redact failures. */
export function createSecureMcpTools(client: OrchidClient): readonly McpTool[] {
  return createMcpTools(client).map(
    (tool): McpTool => ({
      ...tool,
      handler: async (input: unknown): Promise<McpToolResult> => {
        let audited: unknown;
        try {
          audited = auditToolInput(input);
        } catch (error) {
          return rejection(error);
        }
        return redactResult(await tool.handler(audited));
      },
    })
  );
}

/** Hardened MCP server exposing the same tool names and schemas. */
export function createSecureMcpServer(client: OrchidClient, name: string, version: string): McpServer {
  const tools = createSecureMcpTools(client);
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
