/**
 * Bounded Zod schemas for the MCP server.
 *
 * Every tool schema is wrapped so that oversized or deeply nested payloads are
 * rejected before a parser walks them, which keeps the server safe from
 * stack-exhaustion and quadratic-scan denial of service.
 */
import { z } from "zod";
import { MAX_INPUT_DEPTH, MAX_INPUT_NODES, assertSafeInput } from "./safety";

/**
 * Adds a cheap depth/node budget check in front of `schema`.
 *
 * @param schema Underlying Zod schema.
 * @param maxDepth Maximum accepted nesting depth.
 * @param maxNodes Maximum accepted number of JSON nodes.
 */
export function bounded<T extends z.ZodTypeAny>(
  schema: T,
  maxDepth = MAX_INPUT_DEPTH,
  maxNodes = MAX_INPUT_NODES
): T {
  const guarded = schema.superRefine((value: unknown, ctx: z.RefinementCtx) => {
    try {
      assertSafeInput(value, maxDepth, maxNodes);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "Input rejected by the safety budget",
      });
    }
  });
  return guarded as unknown as T;
}
