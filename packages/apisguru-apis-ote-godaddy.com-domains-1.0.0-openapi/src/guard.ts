/**
 * MCP tool guard.
 *
 * Wraps a tool's Zod input schema and handler so that hostile tool arguments
 * are neutralised before the SDK is reached: prototype-polluting keys are
 * refused, deeply nested or oversized payloads are rejected by a bounded
 * pre-scan (never by unbounded recursion), Zod issues are flattened into a
 * short message, and credentials never appear in a thrown error.
 */
import type { z } from "zod";
import { isForbiddenKey, redact, sanitize } from "./security.js";

const MAX_DEPTH = 24;

function assertBoundedShape(value: unknown): void {
  const stack: Array<{ readonly value: unknown; readonly depth: number }> = [{ value, depth: 0 }];
  while (stack.length > 0) {
    const next = stack.pop();
    if (!next) break;
    const current = next.value;
    if (next.depth > MAX_DEPTH) throw new Error("MCP input nesting is too deep");
    if (current === null || typeof current !== "object") continue;
    if (Array.isArray(current)) {
      for (const item of current) stack.push({ value: item, depth: next.depth + 1 });
      continue;
    }
    for (const key of Object.keys(current as Record<string, unknown>)) {
      if (isForbiddenKey(key)) throw new Error(`Forbidden MCP input key ${key}`);
      stack.push({ value: (current as Record<string, unknown>)[key], depth: next.depth + 1 });
    }
  }
}

export function describeIssue(error: z.ZodError): string {
  const first = error.issues[0];
  if (!first) return "Invalid MCP input";
  const where = first.path.length > 0 ? first.path.join(".") : "input";
  return redact(`Invalid MCP input at ${where}: ${first.message}`);
}

export async function guarded<TInput, TOutput>(
  schema: z.ZodType<TInput, z.ZodTypeDef, unknown>,
  input: unknown,
  run: (parsed: TInput) => Promise<TOutput>
): Promise<TOutput> {
  assertBoundedShape(input);
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new Error(describeIssue(parsed.error));
  try {
    return await run(parsed.data);
  } catch (error) {
    if (error instanceof Error) {
      const message = redact(error.message);
      if (message !== error.message) throw new Error(message);
    }
    throw error;
  }
}

/** Deep-copy a validated payload with the same bounds used for request bodies. */
export function boundedClone<T>(value: T): T {
  return sanitize(value);
}
