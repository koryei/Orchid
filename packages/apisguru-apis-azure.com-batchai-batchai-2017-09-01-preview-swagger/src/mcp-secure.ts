/**
 * Hardened MCP front-end: bounds every tool input before Zod parses it
 * (oversized strings, deep nesting, wide containers, prototype-polluting
 * keys), refuses unknown tool names without echoing caller input, and
 * redacts credentials from every tool result.
 */
import type { OrchidClient } from "./client";
import { createMcpServer, type McpServer, type McpToolResult } from "./mcp";
import { assertSafePayload, redactSecrets } from "./security";

/** Longest accepted MCP tool name. */
export const MAX_TOOL_NAME_LENGTH = 128;

/** Bound and validate an untrusted MCP tool input. */
export function guardToolInput(input: unknown): unknown {
  return assertSafePayload(input);
}

const text = (value: string, isError = false): McpToolResult => ({
  content: [{ type: "text", text: value }],
  ...(isError ? { isError: true } : {}),
});

/**
 * Wrap a semantic MCP server with hostile-input guards. Behaviour for valid
 * calls is identical to {@link createMcpServer}.
 */
export function createSecureMcpServer(client: OrchidClient): McpServer {
  const inner = createMcpServer(client);
  return {
    name: inner.name,
    version: inner.version,
    tools: inner.tools,
    listTools: () => inner.listTools(),
    callTool: async (name, input) => {
      if (name.length > MAX_TOOL_NAME_LENGTH || !inner.tools.some((tool) => tool.name === name)) {
        return text("Unknown tool", true);
      }
      try {
        guardToolInput(input);
      } catch (error) {
        return text(redactSecrets(error instanceof Error ? error.message : "Invalid tool input"), true);
      }
      const result = await inner.callTool(name, input);
      return {
        content: result.content.map((entry) => ({ type: "text" as const, text: redactSecrets(entry.text) })),
        ...(result.isError ? { isError: true } : {}),
      };
    },
  };
}
