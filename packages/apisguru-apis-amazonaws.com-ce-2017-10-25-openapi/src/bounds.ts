import { UnsafeInputError } from "./security";

/** Maximum accepted nesting depth of a structured payload. */
export const MAX_PAYLOAD_DEPTH = 32;

/** Maximum accepted number of nodes in a structured payload. */
export const MAX_PAYLOAD_NODES = 20_000;

/** Maximum accepted length of any single string in a structured payload. */
export const MAX_STRING_LENGTH = 65_536;

/** Keys that must never be copied from untrusted input. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Returns true when `key` could be used for prototype pollution. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/**
 * Rejects payloads that are too deep, too large, too long or cyclic.
 *
 * Iterative on purpose: a recursive walk would itself overflow the stack on the
 * hostile input it is meant to reject.
 *
 * @throws UnsafeInputError when a limit is exceeded or a cycle is found.
 */
export function assertBoundedPayload(value: unknown): void {
  const ancestors = new Set<object>();
  const stack: Array<{ node: unknown; depth: number; leaving: boolean }> = [
    { node: value, depth: 0, leaving: false },
  ];
  let nodes = 0;
  while (stack.length > 0) {
    const frame = stack.pop();
    if (frame === undefined) {
      break;
    }
    const node = frame.node;
    if (frame.leaving) {
      if (node !== null && typeof node === "object") {
        ancestors.delete(node);
      }
      continue;
    }
    if (frame.depth > MAX_PAYLOAD_DEPTH) {
      throw new UnsafeInputError(`Payload nesting exceeds ${MAX_PAYLOAD_DEPTH} levels`);
    }
    nodes += 1;
    if (nodes > MAX_PAYLOAD_NODES) {
      throw new UnsafeInputError(`Payload exceeds ${MAX_PAYLOAD_NODES} nodes`);
    }
    if (typeof node === "string") {
      if (node.length > MAX_STRING_LENGTH) {
        throw new UnsafeInputError(`Payload contains a string longer than ${MAX_STRING_LENGTH}`);
      }
      continue;
    }
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (ancestors.has(node)) {
      throw new UnsafeInputError("Payload contains a cyclic reference");
    }
    ancestors.add(node);
    stack.push({ node, depth: frame.depth, leaving: true });
    const children: unknown[] = Array.isArray(node)
      ? node
      : Object.values(node as Record<string, unknown>);
    for (const child of children) {
      stack.push({ node: child, depth: frame.depth + 1, leaving: false });
    }
  }
}
