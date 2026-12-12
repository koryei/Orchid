import { z } from "zod";
import { MCP_TOOLS, type McpTool, type McpToolResult } from "./mcp";
import {
  MAX_BODY_DEPTH,
  MAX_PATH_PARAM_LENGTH,
  assertSafeBody,
  assertSafeKey,
  assertSafePathParam,
  assertSafeQuery,
} from "./security";

/** Flatten arbitrary input into `path`, `query` and `body` buckets. */
function buckets(input: unknown): { path: Record<string, unknown>; query: Record<string, unknown>; body: unknown } {
  const record = input !== null && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const path = record.path !== null && typeof record.path === "object" ? (record.path as Record<string, unknown>) : {};
  const query =
    record.query !== null && typeof record.query === "object" ? (record.query as Record<string, unknown>) : {};
  return { path, query, body: record.body };
}

/**
 * Validate every hostile-input class an MCP caller can send:
 * traversal in path params, polluted query keys, oversized or deeply
 * nested bodies. Throws the first violation.
 */
export function assertSafeToolInput(input: unknown): void {
  const { path, query, body } = buckets(input);
  for (const [key, value] of Object.entries(path)) {
    assertSafeKey(key, "path");
    assertSafePathParam(key, String(value));
  }
  for (const [key, value] of Object.entries(query)) {
    assertSafeQuery(key, String(value));
  }
  if (body !== undefined) {
    assertSafeBody(body);
  }
}

/**
 * Wrap a tool schema so hostile input is refused before parsing.
 *
 * The guard runs on the raw value (a `ZodUnknown` stage) because parsers
 * normalise objects and can silently drop a `__proto__` key, which would
 * hide the attack from a check on the parsed output.
 */
function hardenSchema(schema: z.ZodTypeAny): z.ZodTypeAny {
  const guard = z.unknown().superRefine((value, ctx) => {
    try {
      assertSafeToolInput(value);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "Unsafe tool input",
      });
    }
  });
  return guard.pipe(schema);
}

function errorResult(message: string): McpToolResult {
  return { content: [{ type: "text", text: `Invalid input: ${message}` }], isError: true };
}

/** Build one hardened tool from an existing catalogue entry. */
export function hardenTool(tool: McpTool): McpTool {
  const inputSchema = hardenSchema(tool.inputSchema);
  return {
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
    operationId: tool.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      try {
        assertSafeToolInput(input);
      } catch (error) {
        return errorResult(error instanceof Error ? error.message : "Unsafe tool input");
      }
      return tool.handler(input);
    },
  };
}

/** Hardened catalogue with the same operations as `MCP_TOOLS`. */
export const HARDENED_MCP_TOOLS: readonly McpTool[] = MCP_TOOLS.map((tool) => hardenTool(tool));

/** Bounds published alongside the hardened schemas. */
export const TOOL_BOUNDS = {
  maxBodyDepth: MAX_BODY_DEPTH,
  maxPathParamLength: MAX_PATH_PARAM_LENGTH,
} as const;
