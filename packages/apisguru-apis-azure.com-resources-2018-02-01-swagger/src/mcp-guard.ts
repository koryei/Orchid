import { z } from "zod";
import { assertSafePayload } from "./client.js";
import { MCP_TOOLS, type McpTool } from "./mcp.js";

/** Largest MCP tool input accepted, in characters of serialized JSON. */
export const MAX_INPUT_CHARS = 1_000_000;

/**
 * Rejects oversized, deeply nested or prototype-polluting MCP input before the
 * tool's Zod schema ever walks it, so a hostile payload cannot burn CPU.
 */
export function assertSafeToolInput(input: unknown): void {
  assertSafePayload(input);
  const serialized = JSON.stringify(input ?? null);
  if (serialized.length > MAX_INPUT_CHARS) {
    throw new Error(`Tool input exceeds ${MAX_INPUT_CHARS} characters`);
  }
}

function guardedSchema(schema: z.ZodTypeAny): z.ZodTypeAny {
  return schema.superRefine((value: unknown, ctx) => {
    try {
      assertSafeToolInput(value);
    } catch (error) {
      ctx.addIssue({
        code: "custom",
        message: error instanceof Error ? error.message : "Unsafe tool input",
      });
    }
  });
}

/** Wraps one MCP tool so both its schema and its handler are guarded. */
export function guardTool(tool: McpTool): McpTool {
  return {
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
    operationId: tool.operationId,
    inputSchema: guardedSchema(tool.inputSchema),
    handler: async (input: unknown): Promise<unknown> => {
      assertSafeToolInput(input);
      return tool.handler(input);
    },
  };
}

/** The hardened MCP surface: every tool validated for size, depth and polluted keys. */
export const HARDENED_MCP_TOOLS: readonly McpTool[] = MCP_TOOLS.map(guardTool);

export function findHardenedTool(name: string): McpTool | undefined {
  return HARDENED_MCP_TOOLS.find((entry) => entry.name === name);
}
