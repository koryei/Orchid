/**
 * Defence-in-depth wrappers around the MCP tool catalogue.
 *
 * The raw catalogue in `./mcp` trusts its callers. These wrappers treat every
 * tool argument as hostile:
 *
 * - input is bounded (size, depth, node count, string length) *before* the Zod
 *   schema runs, so oversized or deeply nested payloads cannot be used as a
 *   denial-of-service against the recursive validator;
 * - prototype-polluting keys (`__proto__`, `constructor`, `prototype`) are
 *   stripped before the handler sees them;
 * - tool output is redacted so credentials echoed by an upstream error can
 *   never reach a log or a client transcript.
 */

import { z } from "zod";
import type { OrchidClient } from "./client";
import {
  createMcpServer,
  createMcpTools,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "./mcp";
import { assertBoundedInput, redactText, safeJson, sanitizePayload } from "./security";

/** Schema usable from an untrusted transport (unknown input, validated output). */
export type BoundedSchema<Output> = z.ZodType<Output, z.ZodTypeDef, unknown>;

/**
 * Wrap a schema so hostile input is rejected before deep validation starts.
 *
 * The bounds check runs first and reports a single readable issue; the
 * original schema still decides whether the (bounded) value is acceptable.
 */
export function boundedSchema<Schema extends z.ZodTypeAny>(schema: Schema): BoundedSchema<z.infer<Schema>> {
  const guard = z.unknown().superRefine((value, ctx) => {
    try {
      assertBoundedInput(value);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "Invalid input payload",
      });
    }
  });
  return guard.pipe(schema);
}

function textResult(text: string): McpToolResult {
  const content: McpTextContent = { type: "text", text };
  return { content: [content] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  return { content: [{ type: "text", text: redactText(message) }], isError: true };
}

/** Redact every text block of a tool result. */
export function redactResult(result: McpToolResult): McpToolResult {
  const content: McpTextContent[] = result.content.map((block) => ({ type: "text", text: redactText(block.text) }));
  return result.isError === true ? { content, isError: true } : { content };
}

/**
 * Harden one tool: bounded schema, sanitized input and redacted output.
 */
export function hardenTool(tool: McpTool): McpTool {
  return {
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
    operationId: tool.operationId,
    inputSchema: boundedSchema(tool.inputSchema),
    handler: async (input: unknown): Promise<McpToolResult> => {
      let bounded: unknown;
      try {
        assertBoundedInput(input);
        bounded = sanitizePayload(input);
      } catch (error) {
        return errorResult(error);
      }
      return redactResult(await tool.handler(bounded));
    },
  };
}

/** Hardened tool catalogue bound to a client. */
export function createHardenedMcpTools(client: OrchidClient): readonly McpTool[] {
  return createMcpTools(client).map((tool) => hardenTool(tool));
}

/** Hardened MCP server: same catalogue, hostile-input safe. */
export function createHardenedMcpServer(client: OrchidClient): McpServer {
  const tools = createHardenedMcpTools(client);
  const server = createMcpServer(client);
  return {
    name: server.name,
    version: server.version,
    tools,
    listTools: () =>
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${redactText(name)}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Serialise arbitrary tool payloads without prototype keys. */
export function safeToolText(data: unknown): string {
  return data === undefined ? "null" : typeof data === "string" ? redactText(data) : safeJson(data);
}
