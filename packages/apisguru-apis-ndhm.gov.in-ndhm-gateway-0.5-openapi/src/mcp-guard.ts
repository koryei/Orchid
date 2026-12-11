/**
 * Hardened MCP surface: every tool schema from `./mcp` is wrapped with bounds
 * that refuse oversized / deeply nested payloads and prototype-polluting keys
 * before a handler ever runs, and every tool error message is redacted.
 */

import { z } from "zod";
import { MCP_TOOLS, type McpTool, type McpToolResult } from "./mcp";
import { DEFAULT_JSON_LIMITS, jsonWithinLimits, redactSecrets, type JsonLimits } from "./security";

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Collect prototype-polluting keys reachable from a value (bounded walk). */
export function forbiddenKeysIn(value: unknown, maxNodes: number = DEFAULT_JSON_LIMITS.maxNodes): string[] {
  const found: string[] = [];
  const stack: unknown[] = [value];
  let seen = 0;
  while (stack.length > 0) {
    if (found.length > 0 || seen > maxNodes) {
      break;
    }
    const current = stack.pop();
    seen += 1;
    if (current === null || typeof current !== "object") {
      continue;
    }
    for (const [key, item] of Object.entries(current as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) {
        found.push(key);
      }
      stack.push(item);
    }
  }
  return found;
}

/** Add bounded-size and forbidden-key checks to any Zod schema. */
export function boundedInput<T extends z.ZodTypeAny>(schema: T, limits: JsonLimits = DEFAULT_JSON_LIMITS): T {
  const refined = schema.superRefine((value, ctx) => {
    if (!jsonWithinLimits(value, limits)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Input exceeds size or nesting limits" });
      return;
    }
    const keys = forbiddenKeysIn(value, limits.maxNodes);
    if (keys.length > 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Forbidden key refused: ${keys[0]}` });
    }
  });
  return refined as unknown as T;
}

function errorText(error: unknown): string {
  if (error instanceof z.ZodError) {
    return redactSecrets(
      `Invalid input: ${error.issues.map((issue) => `${issue.path.join(".")} ${issue.message}`).join("; ")}`
    );
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  return redactSecrets(message);
}

/** Wrap one MCP tool with bounded schema validation and redacted errors. */
export function hardenTool(tool: McpTool, limits: JsonLimits = DEFAULT_JSON_LIMITS): McpTool {
  const inputSchema = boundedInput(tool.inputSchema, limits);
  return {
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
    operationId: tool.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return { content: [{ type: "text", text: errorText(parsed.error) }], isError: true };
      }
      try {
        return await tool.handler(input);
      } catch (error) {
        return { content: [{ type: "text", text: errorText(error) }], isError: true };
      }
    },
  };
}

/** Every MCP tool with bounded schemas and redacted error messages. */
export const HARDENED_MCP_TOOLS: readonly McpTool[] = MCP_TOOLS.map((tool) => hardenTool(tool));
