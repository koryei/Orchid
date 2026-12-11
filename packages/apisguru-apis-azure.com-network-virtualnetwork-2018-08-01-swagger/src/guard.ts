/**
 * Pre-schema payload guard: rejects oversized, deeply nested or
 * prototype-polluting inputs before a strict Zod schema ever sees them.
 */
import { MAX_BODY_DEPTH, MAX_BODY_LENGTH, UnsafeInputError, measureDepth } from "./security.js";

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export function guardPayload(label: string, input: unknown): void {
  const serialized = typeof input === "string" ? input : JSON.stringify(input ?? null) ?? "";
  if (serialized.length > MAX_BODY_LENGTH) {
    throw new UnsafeInputError(`${label} payload exceeds ${MAX_BODY_LENGTH} characters`);
  }
  if (measureDepth(input) > MAX_BODY_DEPTH) {
    throw new UnsafeInputError(`${label} payload nests deeper than ${MAX_BODY_DEPTH} levels`);
  }
  const stack: unknown[] = [input];
  while (stack.length > 0) {
    const node = stack.pop();
    if (Array.isArray(node)) {
      for (const child of node) stack.push(child);
    } else if (node && typeof node === "object") {
      for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
        if (FORBIDDEN_KEYS.has(key)) {
          throw new UnsafeInputError(`${label} payload contains forbidden key: ${key}`);
        }
        stack.push(child);
      }
    }
  }
}
