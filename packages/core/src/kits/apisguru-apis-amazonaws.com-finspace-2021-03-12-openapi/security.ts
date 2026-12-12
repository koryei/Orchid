/**
 * Defensive primitives shared by the FinSpace SDK transport and MCP server.
 *
 * Everything here treats its input as hostile: secrets are stripped from
 * diagnostics, JSON payloads are bounded in size and depth, and object keys
 * that could reach a prototype are never copied.
 */
import { isUnsafeKey, safeAssign } from "./paths";

/** Size and depth limits applied to untrusted JSON documents. */
export interface JsonLimits {
  /** Maximum number of characters accepted. */
  readonly maxBytes: number;
  /** Maximum nesting depth accepted. */
  readonly maxDepth: number;
}

/** Key that can rewire an object's prototype when assigned with brackets. */
const PROTOTYPE_KEY = "__proto__";

/** `Bearer <credential>` pairs, the most common leaked auth header shape. */
const BEARER_CREDENTIAL = /\b(bearer)\s+[A-Za-z0-9._~+/=-]{8,}/gi;

/** `authorization: ...`, `token=...`, `secret: ...` style key/value leaks. */
const KEYED_CREDENTIAL =
  /\b(authorization|access[-_]?token|refresh[-_]?token|id[-_]?token|token|secret|password|passwd|signature|api[-_]?key|credential)\b(\s*[:=]\s*)["']?([^\s"',;&]{4,})/gi;

/**
 * Removes credential material from a string before it is surfaced in an error
 * message, a log line or a receipt.
 */
export function redactSecrets(text: string): string {
  return text.replace(BEARER_CREDENTIAL, "$1 <redacted>").replace(KEYED_CREDENTIAL, "$1$2<redacted>");
}

/**
 * Walks a parsed JSON value iteratively and rejects documents deeper than
 * `maxDepth` or carrying a `__proto__` own key. The walk uses its own stack so
 * a hostile document can never exhaust the call stack.
 *
 * @throws Error when the document is too deep or prototype-polluting.
 */
export function assertJsonDepth(value: unknown, maxDepth: number): void {
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 1 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    if (entry.depth > maxDepth) {
      throw new Error(`JSON payload exceeds the maximum depth of ${maxDepth}`);
    }
    if (Array.isArray(entry.node)) {
      for (const item of entry.node) {
        stack.push({ node: item, depth: entry.depth + 1 });
      }
      continue;
    }
    if (entry.node !== null && typeof entry.node === "object") {
      for (const [key, item] of Object.entries(entry.node as Record<string, unknown>)) {
        if (key === PROTOTYPE_KEY) {
          throw new Error("JSON payload contains a prototype-polluting key");
        }
        stack.push({ node: item, depth: entry.depth + 1 });
      }
    }
  }
}

/**
 * Parses a response body under {@link JsonLimits}. Oversized bodies and
 * over-deep documents are rejected; malformed JSON is returned verbatim so the
 * caller keeps the raw text.
 *
 * @throws Error when the body exceeds the size or depth limits.
 */
export function parseJsonBounded(text: string, limits: JsonLimits): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (text.length > limits.maxBytes) {
    throw new Error(`Response body exceeds the maximum of ${limits.maxBytes} characters`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    return text;
  }
  assertJsonDepth(parsed, limits.maxDepth);
  return parsed;
}

/**
 * Serializes a request body after proving it is shallow enough to be safe.
 *
 * @throws Error when the body is too deep or cannot be serialized.
 */
export function safeJsonStringify(value: unknown, maxDepth: number): string {
  assertJsonDepth(value, maxDepth);
  try {
    return JSON.stringify(value) ?? "";
  } catch {
    throw new Error("Request body could not be serialized");
  }
}

/** Maximum nesting depth accepted from an MCP tool caller. */
export const MAX_INPUT_DEPTH = 32;

/**
 * Deep-copies untrusted MCP input while dropping prototype-mutating keys and
 * refusing documents nested deeper than {@link MAX_INPUT_DEPTH}. The recursion
 * is bounded by the depth limit, so hostile input cannot exhaust the stack.
 *
 * @throws Error when the input is nested too deeply.
 */
export function sanitizeInput(value: unknown, depth = 0): unknown {
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error(`MCP input exceeds the maximum depth of ${MAX_INPUT_DEPTH}`);
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeInput(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (isUnsafeKey(key)) {
        continue;
      }
      safeAssign(clean, key, sanitizeInput(entry, depth + 1));
    }
    return clean;
  }
  return value;
}
