/**
 * Zod schema builders for the MCP surface of an Azure resource provider.
 *
 * Package code only names the limits and the human description; the walk that
 * proves a body is bounded and prototype-free, and the refinements that keep a
 * path segment inside its own segment, live here.
 */
import { z } from "zod";

/** Keys that would rewrite an object prototype if they were merged. */
const POLLUTION_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;
const SEGMENT_SEPARATORS = /[/\\?#]/;

/** Deepest nesting of `value`, or `Infinity` once a bound is already exceeded. */
function depthOf(value: unknown, maxDepth: number, maxNodes: number): number {
  const pending: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let deepest = 0;
  let visited = 0;
  while (pending.length > 0) {
    const current = pending.pop();
    if (current === undefined) {
      break;
    }
    visited += 1;
    if (visited > maxNodes) {
      return Number.POSITIVE_INFINITY;
    }
    deepest = Math.max(deepest, current.depth);
    if (current.depth > maxDepth) {
      return current.depth;
    }
    const node = current.node;
    if (Array.isArray(node)) {
      for (const item of node) {
        pending.push({ node: item, depth: current.depth + 1 });
      }
    } else if (node !== null && typeof node === "object") {
      const record = node as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        pending.push({ node: record[key], depth: current.depth + 1 });
      }
    }
  }
  return deepest;
}

/** True when any object of the graph carries a prototype-rewriting key. */
function hasPollutionKey(value: unknown): boolean {
  const pending: unknown[] = [value];
  while (pending.length > 0) {
    const node = pending.pop();
    if (Array.isArray(node)) {
      pending.push(...node);
    } else if (node !== null && typeof node === "object") {
      const record = node as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (POLLUTION_KEYS.has(key)) {
          return true;
        }
        pending.push(record[key]);
      }
    }
  }
  return false;
}

/**
 * JSON body schema: bounded in depth and size, free of prototype-pollution
 * keys, and narrowed to a JSON object.
 */
export function boundedJsonBodySchema(maxDepth: number, maxNodes: number, description: string): z.ZodTypeAny {
  return z
    .unknown()
    .superRefine((value, ctx) => {
      if (hasPollutionKey(value)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "body must not contain prototype keys" });
      }
      if (depthOf(value, maxDepth, maxNodes) > maxDepth) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `body must not nest deeper than ${maxDepth}`,
        });
      }
    })
    .pipe(z.record(z.unknown()))
    .describe(description);
}

/**
 * Path parameter schema: non-empty, bounded, single line, free of path
 * separators, and never a traversal hop.
 */
export function pathSegmentSchema(maxLength: number, description: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(maxLength)
    .refine((value) => !CONTROL_CHARS.test(value), "control characters are not allowed")
    .refine((value) => !SEGMENT_SEPARATORS.test(value), "path separators are not allowed")
    .refine((value) => value !== "." && value !== "..", "path traversal is not allowed")
    .describe(description);
}
