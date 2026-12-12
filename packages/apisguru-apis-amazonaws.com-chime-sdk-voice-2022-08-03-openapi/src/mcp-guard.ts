import { utf8Length } from "./client-head";
import type { ChimeVoiceClient } from "./client";
import { createMcpServer, type McpServer, type McpToolResult } from "./mcp";
import { MAX_BODY_BYTES, assertSafePayload, redactText } from "./security";

/**
 * Validate one raw MCP tool input before it reaches a Zod schema.
 *
 * Returns an error message when the input is hostile (prototype-polluting
 * keys, excessive nesting, oversized text) and `undefined` when it is safe.
 * The guard runs first so deeply nested values never reach a recursive schema.
 */
export function guardToolInput(input: unknown): string | undefined {
  try {
    assertSafePayload(input);
    const serialized = JSON.stringify(input ?? null) ?? "null";
    if (utf8Length(serialized) > MAX_BODY_BYTES) {
      return "Input exceeds maximum size";
    }
  } catch (error) {
    return error instanceof Error ? error.message : "Invalid input";
  }
  return undefined;
}

function errorResult(message: string): McpToolResult {
  return { content: [{ type: "text", text: redactText(message) }], isError: true };
}

/**
 * Wrap a semantic MCP server with the hostile-input guard and redacted output.
 *
 * Tool names, schemas and handlers are the ones from {@link createMcpServer};
 * only `callTool` is hardened, so the tool catalogue stays at 100% parity.
 */
export function createHardenedMcpServer(client: ChimeVoiceClient): McpServer {
  const inner = createMcpServer(client);
  return {
    name: inner.name,
    version: inner.version,
    tools: inner.tools,
    listTools: () => inner.listTools(),
    callTool: async (name, input) => {
      const problem = guardToolInput(input);
      if (problem !== undefined) {
        return errorResult(problem);
      }
      const result = await inner.callTool(name, input);
      return {
        ...result,
        content: result.content.map((block) => ({ type: "text" as const, text: redactText(block.text) })),
      };
    },
  };
}
