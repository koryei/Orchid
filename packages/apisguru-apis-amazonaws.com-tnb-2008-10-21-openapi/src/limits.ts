/**
 * Denial-of-service guards for the MCP layer.
 *
 * The MCP server receives untrusted JSON from an AI assistant, so it bounds
 * the size, the nesting depth and the key count of that input before a Zod
 * schema ever walks it. Zod's own recursive record validators are the ReDoS
 * surface: a payload that is huge, or nested thousands of levels deep, makes
 * them recurse until the process dies. These guards run first, are iterative
 * (no recursion), and refuse the payload in linear time.
 */
import { assertSafeJson, hasControlChars } from "./safety";

/** Maximum serialized size of one MCP tool input, in characters. */
export const MAX_MCP_INPUT_CHARS = 4_000_000;
/** Maximum number of keys accepted across one input. */
export const MAX_MCP_KEYS = 2_000;
/** A key longer than this is refused before any schema sees it. */
export const MAX_KEY_LENGTH = 128;

/**
 * Counts the keys of `value` iteratively, refusing the payload as soon as the
 * budget is exhausted so a hostile input costs only linear time.
 *
 * @throws Error when the payload holds more than {@link MAX_MCP_KEYS} keys.
 */
function assertKeyBudget(value: unknown, label: string): void {
  const stack: unknown[] = [value];
  let keys = 0;
  while (stack.length > 0) {
    const node = stack.pop();
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push(item);
      }
      continue;
    }
    const record = node as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      keys += 1;
      if (keys > MAX_MCP_KEYS) {
        throw new Error(`${label} exceeds ${MAX_MCP_KEYS} keys`);
      }
      if (key.length > MAX_KEY_LENGTH) {
        throw new Error(`${label} contains an oversized key`);
      }
      stack.push(record[key]);
    }
  }
}

/**
 * Validates one raw MCP tool input before schema validation.
 *
 * Refuses oversized payloads, deep nesting, excessive key counts, prototype
 * polluting keys and control characters in keys. The input is returned as is:
 * this guard is a gate, not a transform.
 *
 * @throws Error describing the first limit that was exceeded.
 */
export function assertSafeMcpInput(input: unknown, label = "input"): unknown {
  let serialized: string | undefined;
  try {
    serialized = JSON.stringify(input);
  } catch {
    throw new Error(`${label} is not serializable JSON`);
  }
  if (serialized !== undefined && serialized.length > MAX_MCP_INPUT_CHARS) {
    throw new Error(`${label} exceeds ${MAX_MCP_INPUT_CHARS} characters`);
  }
  assertSafeJson(input, label);
  assertKeyBudget(input, label);
  if (input !== null && typeof input === "object" && !Array.isArray(input)) {
    for (const key of Object.keys(input as Record<string, unknown>)) {
      if (hasControlChars(key)) {
        throw new Error(`${label} contains a control character in a key`);
      }
    }
  }
  return input;
}
