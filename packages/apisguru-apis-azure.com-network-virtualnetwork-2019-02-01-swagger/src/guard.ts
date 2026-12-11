/**
 * Input hardening shared by the MCP tool surface.
 *
 * Untrusted tool arguments are walked once, iteratively (no recursion, so a
 * hostile payload cannot blow the stack), and rejected when they carry
 * prototype-pollution keys, exceed a depth/node budget, contain circular
 * references or embed oversized strings.
 */

/** Maximum nesting depth accepted for any MCP tool argument. */
export const MAX_INPUT_DEPTH = 8;
/** Maximum number of values visited while validating one MCP tool argument. */
export const MAX_INPUT_NODES = 5000;
/** Maximum length of any single string inside an MCP tool argument. */
export const MAX_INPUT_STRING = 8192;
/** Maximum number of keys allowed on a single object inside an MCP tool argument. */
export const MAX_INPUT_KEYS = 512;

/** Keys that can mutate the prototype chain when merged into an object. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Thrown when an MCP tool argument fails structural hardening. */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

interface Frame {
  value: unknown;
  depth: number;
}

/**
 * Validates an untrusted argument tree.
 *
 * @throws {UnsafeInputError} on prototype-pollution keys, excessive depth or
 * node count, oversized strings/objects or circular references.
 */
export function assertSafeInput(root: unknown): void {
  const stack: Frame[] = [{ value: root, depth: 0 }];
  const seen = new Set<unknown>();
  let nodes = 0;
  while (stack.length > 0) {
    const frame = stack.pop() as Frame;
    const value = frame.value;
    if (value === null || typeof value !== "object") {
      if (typeof value === "string" && value.length > MAX_INPUT_STRING) {
        throw new UnsafeInputError(`Input string exceeds ${MAX_INPUT_STRING} characters`);
      }
      continue;
    }
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      throw new UnsafeInputError(`Input exceeds ${MAX_INPUT_NODES} values`);
    }
    if (frame.depth >= MAX_INPUT_DEPTH) {
      throw new UnsafeInputError(`Input nests deeper than ${MAX_INPUT_DEPTH} levels`);
    }
    if (seen.has(value)) {
      throw new UnsafeInputError("Input contains a circular reference");
    }
    seen.add(value);
    if (value instanceof Map || value instanceof Set) {
      throw new UnsafeInputError("Input must be plain JSON data");
    }
    const keys = Object.keys(value);
    if (keys.length > MAX_INPUT_KEYS) {
      throw new UnsafeInputError(`Input object has more than ${MAX_INPUT_KEYS} keys`);
    }
    for (const key of keys) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new UnsafeInputError(`Input contains a forbidden key: ${key}`);
      }
      if (key.length > MAX_INPUT_STRING) {
        throw new UnsafeInputError(`Input key exceeds ${MAX_INPUT_STRING} characters`);
      }
      stack.push({ value: (value as Record<string, unknown>)[key], depth: frame.depth + 1 });
    }
  }
}
