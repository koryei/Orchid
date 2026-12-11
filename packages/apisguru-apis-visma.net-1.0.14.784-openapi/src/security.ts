/**
 * Defensive helpers shared by the SDK client and the MCP server.
 *
 * Every helper either returns a neutralised value or throws an error whose
 * message names the offending field but never echoes a credential.
 */

/** Object keys that could mutate a prototype when merged into plain objects. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Control characters (including CR and LF) are never valid in a header or path. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Limits applied to request payloads before they are serialised. */
export interface PayloadLimits {
  readonly maxDepth: number;
  readonly maxNodes: number;
  readonly maxKeys: number;
  readonly maxStringLength: number;
}

/** Conservative defaults that keep a request small and shallow. */
export const DEFAULT_PAYLOAD_LIMITS: PayloadLimits = {
  maxDepth: 20,
  maxNodes: 20_000,
  maxKeys: 1_000,
  maxStringLength: 65_536,
};

/** Throw when a key could pollute an object prototype. */
export function assertSafeKey(key: string): string {
  if (UNSAFE_KEYS.has(key)) {
    throw new Error(`Unsafe object key: ${key}`);
  }
  if (CONTROL_CHARS.test(key)) {
    throw new Error("Unsafe object key: control character");
  }
  return key;
}

/** Throw when a header value could inject a second header (CRLF injection). */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Decode a percent-encoded fragment, falling back to the raw text. */
function decodeFragment(fragment: string): string {
  try {
    return decodeURIComponent(fragment);
  } catch {
    return fragment;
  }
}

/** Throw when a path parameter could escape its segment (path traversal). */
export function assertPathSegment(name: string, value: string | number): string {
  const text = String(value);
  if (text.length === 0) {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  if (CONTROL_CHARS.test(text)) {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  for (const segment of text.split(/[/\\]/)) {
    const decoded = decodeFragment(segment).toLowerCase();
    if (decoded === "." || decoded === ".." || /(^|[/\\])\.\.([/\\]|$)/.test(decoded)) {
      throw new Error(`Path traversal blocked in parameter: ${name}`);
    }
  }
  return text;
}

/** Throw when a payload is too deep, too large or carries unsafe keys. */
export function assertBounded(value: unknown, limits: PayloadLimits = DEFAULT_PAYLOAD_LIMITS): void {
  const stack: { readonly value: unknown; readonly depth: number }[] = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > limits.maxNodes) {
      throw new Error(`Payload rejected: more than ${limits.maxNodes} values`);
    }
    if (entry.depth > limits.maxDepth) {
      throw new Error(`Payload rejected: nesting deeper than ${limits.maxDepth}`);
    }
    if (typeof entry.value === "string") {
      if (entry.value.length > limits.maxStringLength) {
        throw new Error(`Payload rejected: string longer than ${limits.maxStringLength} characters`);
      }
      continue;
    }
    if (entry.value === null || typeof entry.value !== "object") {
      continue;
    }
    const prototype = Object.getPrototypeOf(entry.value);
    if (prototype !== Object.prototype && prototype !== Array.prototype && prototype !== null) {
      throw new Error("Payload rejected: non plain object");
    }
    const entries = Object.entries(entry.value);
    if (entries.length > limits.maxKeys) {
      throw new Error(`Payload rejected: object with more than ${limits.maxKeys} keys`);
    }
    for (const [key, nested] of entries) {
      assertSafeKey(key);
      stack.push({ value: nested, depth: entry.depth + 1 });
    }
  }
}

/** Strip control characters and truncate a message before it is returned to a caller. */
export function sanitizeMessage(text: string, limit = 300): string {
  const cleaned = text.replace(/[\u0000-\u001f\u007f]+/g, " ").trim();
  return cleaned.length > limit ? `${cleaned.slice(0, limit)}[truncated]` : cleaned;
}
