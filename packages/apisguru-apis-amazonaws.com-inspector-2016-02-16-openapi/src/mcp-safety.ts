/**
 * Schema-level denial-of-service guards for the MCP server.
 *
 * Zod validates shapes, but a hostile caller can still hand the server a
 * megabyte of string, ten thousand array entries or a hundred thousand levels
 * of nesting before any field check runs. These helpers cap the cheap-to-send,
 * expensive-to-parse dimensions first: total serialised size, nesting depth
 * and container count.
 */
import { z } from "zod";
import { MAX_DEPTH, MAX_NODES, UnsafeInputError, jsonSafety } from "./guard";

/** Rejects a raw MCP input payload that is oversized, too deep or polluted. */
export function guardToolInput(input: unknown): void {
  const reason = jsonSafety(input);
  if (reason !== null) {
    throw new UnsafeInputError(`Unsafe MCP input rejected: ${reason}`);
  }
  let size = 0;
  try {
    size = JSON.stringify(input)?.length ?? 0;
  } catch {
    throw new UnsafeInputError("Unsafe MCP input rejected: payload is not serialisable");
  }
  if (size > MAX_NODES * 16) {
    throw new UnsafeInputError("Unsafe MCP input rejected: payload is too large");
  }
}

/** Deepest container nesting of `input`, counted iteratively. */
export function depthOf(input: unknown): number {
  let deepest = 0;
  const stack: Array<{ value: unknown; depth: number }> = [{ value: input, depth: 0 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) break;
    if (entry.value === null || typeof entry.value !== "object") continue;
    if (entry.depth > deepest) deepest = entry.depth;
    if (entry.depth > MAX_DEPTH) return entry.depth;
    const children: unknown[] = Array.isArray(entry.value)
      ? entry.value
      : Object.values(entry.value as Record<string, unknown>);
    for (const child of children) {
      stack.push({ value: child, depth: entry.depth + 1 });
    }
  }
  return deepest;
}

/** True when `input` nests deeper than the shared limit. */
export function exceedsDepth(input: unknown, limit: number = MAX_DEPTH): boolean {
  return depthOf(input) > limit;
}

const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;

/** A string schema that is bounded in length and free of control characters. */
export function safeText(max: number, description: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(max)
    .refine((value) => !CONTROL.test(value), { message: "Value contains control characters" })
    .describe(description);
}
