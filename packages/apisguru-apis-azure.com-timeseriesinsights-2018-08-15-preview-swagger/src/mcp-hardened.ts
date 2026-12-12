/**
 * Hardened MCP surface.
 *
 * The semantic tool catalogue is generated from strict Zod schemas, but a
 * hostile caller still controls the raw JSON that reaches a handler. This
 * module wraps every tool so that the payload is deep-sanitised first
 * (prototype-pollution gadgets, cycles, excessive depth and oversized payloads
 * are refused before Zod runs) and any error text returned to the caller is
 * redacted of bearer tokens, SAS keys and management keys.
 */
import type { OrchidClient } from "@factory/core/kits/apisguru-apis-azure.com-timeseriesinsights-2018-08-15-preview-swagger/client";
import {
  harden,
  hardenedServer,
  type McpServer,
  type McpTool,
  type McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-timeseriesinsights-2018-08-15-preview-swagger/mcp";
import {
  redactSecrets,
  sanitizeJsonValue,
} from "@factory/core/kits/apisguru-apis-azure.com-timeseriesinsights-2018-08-15-preview-swagger/security";
import { MCP_TOOLS, createMcpServer } from "./mcp";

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

/** Wrap one tool so its handler sanitises input and redacts error output. */
export function hardenTool(tool: McpTool): McpTool {
  return harden(tool, sanitizeJsonValue, redactSecrets);
}

/** Every tool of the default catalogue, hardened against hostile input. */
export const HARDENED_MCP_TOOLS: readonly McpTool[] = MCP_TOOLS.map(hardenTool);

/** Build a semantic MCP server whose `callTool` refuses hostile payloads and never echoes a secret. */
export function createHardenedMcpServer(client: OrchidClient): McpServer {
  return hardenedServer(createMcpServer(client), sanitizeJsonValue, redactSecrets);
}
