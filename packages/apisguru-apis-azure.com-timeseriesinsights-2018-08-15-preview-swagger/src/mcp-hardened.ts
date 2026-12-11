/**
 * Hardened MCP surface.
 *
 * The semantic tool catalogue is generated from strict Zod schemas, but a
 * hostile caller still controls the raw JSON that reaches a handler. This
 * module wraps every tool so that:
 *
 * 1. the payload is deep-sanitised first (prototype-pollution gadgets, cycles,
 *    excessive depth and oversized payloads are refused before Zod runs);
 * 2. any error text returned to the caller is redacted of bearer tokens, SAS
 *    keys and management keys.
 */
import type { OrchidClient } from "./client";
import {
  MCP_TOOLS,
  createMcpServer,
  type McpServer,
  type McpTool,
  type McpToolResult,
} from "./mcp";
import { redactSecrets, sanitizeJsonValue } from "./security";

/** Redact secrets from every text block of an error result. */
export function redactToolResult(result: McpToolResult): McpToolResult {
  if (!result.isError) {
    return result;
  }
  return {
    content: result.content.map((block) => ({ type: "text", text: redactSecrets(block.text) })),
    isError: true,
  };
}

function refusal(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Invalid tool input";
  return { content: [{ type: "text", text: redactSecrets(message) }], isError: true };
}

/** Wrap one tool so its handler sanitises input and redacts error output. */
export function hardenTool(tool: McpTool): McpTool {
  return {
    ...tool,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let safeInput: unknown;
      try {
        safeInput = sanitizeJsonValue(input);
      } catch (error) {
        return refusal(error);
      }
      return redactToolResult(await tool.handler(safeInput));
    },
  };
}

/** Every tool of the default catalogue, hardened against hostile input. */
export const HARDENED_MCP_TOOLS: readonly McpTool[] = MCP_TOOLS.map(hardenTool);

/**
 * Build a semantic MCP server whose `callTool` refuses hostile payloads and
 * never echoes a secret in an error message.
 */
export function createHardenedMcpServer(client: OrchidClient): McpServer {
  const base = createMcpServer(client);
  return {
    name: base.name,
    version: base.version,
    tools: base.tools.map(hardenTool),
    listTools: () => base.listTools(),
    callTool: async (name: string, input: unknown): Promise<McpToolResult> => {
      let safeInput: unknown;
      try {
        safeInput = sanitizeJsonValue(input);
      } catch (error) {
        return refusal(error);
      }
      return redactToolResult(await base.callTool(name, safeInput));
    },
  };
}
