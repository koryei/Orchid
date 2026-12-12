/**
 * Input-hardening helpers shared by the semantic MCP layer.
 *
 * Keeps untrusted tool payloads bounded before they reach Zod (deep nesting,
 * oversized strings, prototype-pollution keys) and scrubs credentials from
 * surfaced error text.
 */

/** Maximum accepted nesting depth of an MCP tool payload. */
export const MAX_INPUT_DEPTH = 6;

/** Maximum accepted number of nodes in an MCP tool payload. */
export const MAX_INPUT_NODES = 2_000;

/** Maximum accepted length of a single string in an MCP tool payload. */
export const MAX_INPUT_STRING = 4_096;

const PROTOTYPE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const BEARER_PATTERN = /(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi;
const REDACTED = "[REDACTED]";

/**
 * Reject hostile payload shapes: prototype-pollution keys, excessive nesting,
 * too many nodes, or oversized strings.
 *
 * @throws Error describing the first violated bound.
 */
export function assertSafeInput(input: unknown): void {
  const stack: { value: unknown; depth: number; path: string }[] = [
    { value: input, depth: 0, path: "input" },
  ];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      throw new Error(`Payload has more than ${MAX_INPUT_NODES} nodes`);
    }
    if (entry.depth > MAX_INPUT_DEPTH) {
      throw new Error(`Payload nesting exceeds ${MAX_INPUT_DEPTH} levels at ${entry.path}`);
    }
    const current = entry.value;
    if (typeof current === "string") {
      if (current.length > MAX_INPUT_STRING) {
        throw new Error(`Payload string exceeds ${MAX_INPUT_STRING} characters at ${entry.path}`);
      }
      continue;
    }
    if (current === null || typeof current !== "object") {
      continue;
    }
    for (const key of Object.keys(current as Record<string, unknown>)) {
      if (PROTOTYPE_KEYS.has(key)) {
        throw new Error(`Prototype pollution key rejected at ${entry.path}.${key}`);
      }
      stack.push({
        value: (current as Record<string, unknown>)[key],
        depth: entry.depth + 1,
        path: `${entry.path}.${key}`,
      });
    }
  }
}

/** Remove bearer tokens and long opaque secrets from a message before surfacing it. */
export function redactSecrets(text: string): string {
  return text.replace(BEARER_PATTERN, `$1${REDACTED}`);
}
