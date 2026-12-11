import { z } from "zod";

/** Keys that can poison object prototypes when merged or serialised. */
const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum nesting depth accepted from an MCP caller. */
export const MAX_DEPTH = 12;

/** Maximum length of a scalar string accepted from an MCP caller. */
export const MAX_STRING = 512;

/** Maximum number of entries accepted in a free-form record. */
export const MAX_RECORD_KEYS = 64;

/** Maximum number of nodes inspected in one payload. */
const MAX_NODES = 20_000;

/** A credential-shaped run of characters, redacted from every error message. */
const TOKEN_PATTERN = /[A-Za-z0-9._~+/=-]{16,}/g;

/**
 * Reports whether a value is shallow enough and free of prototype-poisoning keys.
 * Traversal is iterative and node-bounded so a hostile cyclic or deeply nested
 * payload cannot exhaust the stack or the CPU.
 */
export function isSafeJson(value: unknown, maxDepth: number = MAX_DEPTH): boolean {
  const stack: Array<{ node: unknown; depth: number; exit: boolean }> = [
    { node: value, depth: 0, exit: false },
  ];
  const path = new Set<object>();
  let visited = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const { node, depth, exit } = entry;
    if (typeof node !== "object" || node === null) {
      if (typeof node === "string" && node.length > MAX_STRING) {
        return false;
      }
      continue;
    }
    if (exit) {
      path.delete(node);
      continue;
    }
    visited += 1;
    if (visited > MAX_NODES || depth > maxDepth || path.has(node)) {
      return false;
    }
    path.add(node);
    stack.push({ node, depth, exit: true });
    if (Array.isArray(node)) {
      if (node.length > 2048) {
        return false;
      }
      for (const item of node) {
        stack.push({ node: item, depth: depth + 1, exit: false });
      }
      continue;
    }
    const keys = Object.keys(node);
    if (keys.length > MAX_RECORD_KEYS) {
      return false;
    }
    const record = node as Record<string, unknown>;
    for (const key of keys) {
      if (DANGEROUS_KEYS.has(key)) {
        return false;
      }
      stack.push({ node: record[key], depth: depth + 1, exit: false });
    }
  }
  return true;
}

/** Removes credential-shaped substrings from text before it is logged or returned. */
export function redactTokens(text: string): string {
  return text.replace(TOKEN_PATTERN, "[redacted]");
}

/** A bounded Azure resource name that cannot smuggle traversal sequences. */
export function safeName(label: string): z.ZodEffects<z.ZodString> {
  return z
    .string()
    .min(1)
    .max(90)
    .regex(/^[-.\w()]+$/, `must be a valid Azure ${label}`)
    .refine((value) => !value.includes(".."), "must not contain path traversal sequences")
    .describe(`The name of the ${label}`);
}

/** A record schema that rejects prototype-poisoning keys and deep payloads. */
export function safeRecord<Value extends z.ZodTypeAny>(value: Value, label: string) {
  return z
    .record(value)
    .refine((record) => Object.keys(record).length <= MAX_RECORD_KEYS, "too many keys")
    .refine((record) => isSafeJson(record), "unsafe nested payload")
    .describe(label);
}

/** Adds a bounded-payload refinement to any schema. */
export function bounded<Schema extends z.ZodTypeAny>(schema: Schema): z.ZodEffects<Schema> {
  return schema.refine((value) => isSafeJson(value), "unsafe nested payload");
}
