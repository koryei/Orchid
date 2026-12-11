import { z } from "zod";
import { isDangerousKey } from "./guards";

/** Bounds that keep every schema linear-time and reject oversized payloads. */
export const MAX_ID_LENGTH = 256;
export const MAX_QUERY_TEXT = 2048;
export const MAX_BODY_DEPTH = 8;
export const MAX_BODY_NODES = 2000;
export const MAX_JSON_STRING = 65_536;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Path ids and short enum-like values: bounded, no control characters. */
export function boundedId(description: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(MAX_ID_LENGTH)
    .refine((value) => !CONTROL_CHARS.test(value), "control characters are not allowed")
    .describe(description);
}

/** Free-text query parameters: bounded and free of control characters. */
export function boundedText(description: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(MAX_QUERY_TEXT)
    .refine((value) => !CONTROL_CHARS.test(value), "control characters are not allowed")
    .describe(description);
}

/** JSON value with explicit (finite) bounds on every level. */
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/** Minimal issue sink so the walker can report a custom validation issue. */
interface Issue {
  addIssue(issue: { code: typeof z.ZodIssueCode.custom; message: string }): void;
}

/**
 * Linear-time walk over an untrusted JSON body: bounded depth, bounded node
 * count, bounded strings, plain objects only and no prototype-polluting keys.
 * The original value is inspected (not a rebuilt copy) so an own `__proto__`
 * key produced by `JSON.parse` is still visible and rejected.
 */
function inspect(root: unknown, ctx: Issue): void {
  const stack: { node: unknown; depth: number }[] = [{ node: root, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      return;
    }
    nodes += 1;
    if (nodes > MAX_BODY_NODES) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "request body is too large" });
      return;
    }
    if (entry.depth > MAX_BODY_DEPTH) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "request body is nested too deeply" });
      return;
    }
    const node = entry.node;
    if (typeof node === "string") {
      if (node.length > MAX_JSON_STRING) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "request body string is too long" });
        return;
      }
      continue;
    }
    if (typeof node === "number") {
      if (!Number.isFinite(node)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "request body number is not finite" });
        return;
      }
      continue;
    }
    if (node === null || typeof node === "boolean") {
      continue;
    }
    if (typeof node !== "object") {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "request body contains a non-JSON value" });
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: entry.depth + 1 });
      }
      continue;
    }
    const proto = Object.getPrototypeOf(node) as unknown;
    if (proto !== Object.prototype && proto !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "request body contains a non-plain object" });
      return;
    }
    for (const key of Object.keys(node)) {
      if (isDangerousKey(key)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "prototype pollution key rejected" });
        return;
      }
      if (key.length > MAX_ID_LENGTH || CONTROL_CHARS.test(key)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "request body key rejected" });
        return;
      }
      stack.push({ node: (node as Record<string, unknown>)[key], depth: entry.depth + 1 });
    }
  }
}

/** Bounded JSON request body schema for MCP tool inputs. */
export const bodySchema: z.ZodType<Record<string, Json>> = z
  .custom<Record<string, Json>>(
    (value) => value !== null && typeof value === "object" && !Array.isArray(value),
    "request body must be a JSON object"
  )
  .superRefine((value, ctx) => {
    inspect(value, ctx);
  })
  .describe("JSON request body");
