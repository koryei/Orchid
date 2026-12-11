/**
 * Hostile-input guards shared by the SDK client and the MCP server.
 *
 * Everything here is pure and dependency-free so it tree-shakes into the
 * zero-dependency client bundle: prototype-pollution key screening, an
 * iterative (non-recursive) JSON depth check that cannot blow the stack, and
 * secret redaction for error messages.
 */

/** Keys that can mutate an object's prototype chain when assigned. */
const BLOCKED_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];

/** Maximum accepted nesting depth for a JSON request body. */
export const MAX_JSON_DEPTH = 64;

/** True for keys that must never be copied or iterated from untrusted input. */
export function isBlockedKey(key: string): boolean {
  return BLOCKED_KEYS.includes(key);
}

/**
 * Reject prototype-polluting keys and pathological nesting in an untrusted
 * JSON value. The traversal is iterative with an explicit stack, so a deeply
 * nested payload is refused before it can overflow the call stack.
 */
export function assertSafeJson(value: unknown, maxDepth: number = MAX_JSON_DEPTH): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  while (stack.length > 0) {
    const frame = stack.pop();
    if (frame === undefined) {
      break;
    }
    if (frame.depth > maxDepth) {
      throw new Error("Payload nesting too deep");
    }
    if (frame.node === null || typeof frame.node !== "object") {
      continue;
    }
    const record = frame.node as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (isBlockedKey(key)) {
        throw new Error(`Forbidden key: ${key}`);
      }
      stack.push({ node: record[key], depth: frame.depth + 1 });
    }
  }
}

/** Reject prototype-polluting query parameter names. */
export function assertSafeQueryKey(key: string): void {
  if (isBlockedKey(key)) {
    throw new Error(`Forbidden query parameter: ${key}`);
  }
}

/** Replace every occurrence of a secret in a message with `[redacted]`. */
export function redact(message: string, secrets: readonly (string | null | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret === null || secret === undefined || secret.length < 4) {
      continue;
    }
    out = out.split(secret).join("[redacted]");
  }
  return out;
}
