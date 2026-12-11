/**
 * Bounded, prototype-pollution-safe Zod building blocks for the MCP schemas.
 *
 * Every schema is composed from these helpers so a hostile JSON document can
 * never smuggle `__proto__`/`constructor.prototype` keys into a parsed
 * payload, nor exhaust the parser with a huge string or a deeply nested
 * structure (ReDoS / denial of service). All checks are linear scans.
 */
import { z } from "zod";
import { MAX_DEPTH, MAX_NODES, MAX_STRING_LENGTH } from "./security";

/** Keys that allow prototype pollution when assigned onto a plain object. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Walk the raw input iteratively (no recursion, so a deep payload cannot blow
 * the stack) collecting pollution keys and structural limit violations.
 */
function inspect(root: unknown): readonly string[] {
  const issues: string[] = [];
  const stack: { readonly value: unknown; readonly depth: number }[] = [{ value: root, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_NODES) {
      issues.push("Payload exceeds maximum node count");
      break;
    }
    if (current.depth > MAX_DEPTH) {
      issues.push("Payload exceeds maximum nesting depth");
      break;
    }
    const value = current.value;
    if (typeof value === "string") {
      if (value.length > MAX_STRING_LENGTH) {
        issues.push("Payload string exceeds maximum length");
      }
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        stack.push({ value: item, depth: current.depth + 1 });
      }
      continue;
    }
    if (value !== null && typeof value === "object") {
      for (const key of Object.keys(value)) {
        if (FORBIDDEN_KEYS.has(key)) {
          issues.push(`Forbidden object key: ${key}`);
        }
        stack.push({ value: (value as Record<string, unknown>)[key], depth: current.depth + 1 });
      }
    }
  }
  return issues;
}

/** Zod pre-check that runs on the raw input before any object is built. */
export const guarded: z.ZodType<unknown> = z.unknown().superRefine((value, ctx) => {
  for (const issue of inspect(value)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue });
  }
});

/** Wrap any schema with the bounded / pollution-free pre-check. */
export function hardenSchema<T extends z.ZodTypeAny>(inner: T): z.ZodType<z.infer<T>> {
  return guarded.pipe(inner) as z.ZodType<z.infer<T>>;
}

/** Bounded string: linear-time length check only, no catastrophic regex. */
export const boundedString = z.string().max(MAX_STRING_LENGTH);

/** Bounded string with a required non-empty value and no control characters. */
export const boundedName = boundedString
  .min(1)
  .refine((value) => !/[\r\n\u0000]/.test(value), { message: "Control characters are not allowed" });

/** Strict object schema guarded against polluting keys and oversized input. */
export function safeObject<S extends z.ZodRawShape>(shape: S): z.ZodType<z.infer<z.ZodObject<S, "strict">>> {
  return hardenSchema(z.object(shape).strict());
}

/** Free-form object that is still pollution and size checked. */
export const safeRecord: z.ZodType<Record<string, unknown>> = hardenSchema(z.record(z.unknown()));

/** Array of free-form objects that is still pollution and size checked. */
export const safeRecordArray: z.ZodType<Record<string, unknown>[]> = hardenSchema(
  z.array(z.record(z.unknown()))
);
