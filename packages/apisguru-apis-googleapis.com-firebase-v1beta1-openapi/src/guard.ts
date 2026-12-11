/**
 * Hostile-input hardening helpers shared by the SDK client, the MCP server and
 * the red-team regression suite.
 *
 * Every helper either returns a neutralised value or throws a short, generic
 * `Error` that never echoes the rejected input (so credentials can never leak
 * through an error message or a log line).
 */

/** Upper bound for any single path parameter value. */
export const MAX_PATH_PARAM_LENGTH = 2048;
/** Upper bound for any JSON request body (serialised characters). */
export const MAX_BODY_LENGTH = 1_048_576;
/** Maximum nesting depth accepted in a JSON request body. */
export const MAX_BODY_DEPTH = 32;

/** Property names used by prototype-pollution payloads. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set<string>(["__proto__", "constructor", "prototype"]);

/** Characters that enable header / request smuggling when left in a URL segment. */
const UNSAFE_PATH_CHARS = /[:\\?#\u0000-\u001f\u007f]/;

/**
 * Encode one path parameter, refusing traversal, smuggling and control
 * characters. Slashes separate resource-name segments (`projects/demo`), every
 * other reserved character is percent-encoded.
 */
export function encodePathValue(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error("Path parameter exceeds the maximum length");
  }
  if (UNSAFE_PATH_CHARS.test(value)) {
    throw new Error("Unsafe character in path parameter");
  }
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Unsafe path parameter segment");
      }
      let decoded = segment;
      try {
        decoded = decodeURIComponent(segment);
      } catch {
        decoded = segment;
      }
      if (decoded === "." || decoded === "..") {
        throw new Error("Unsafe path parameter segment");
      }
      if (decoded.includes("/") || decoded.includes("\\")) {
        throw new Error("Encoded path separator in path parameter");
      }
      if (UNSAFE_PATH_CHARS.test(decoded) || /[\u0000-\u001f\u007f]/.test(decoded)) {
        throw new Error("Unsafe decoded character in path parameter");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/**
 * Reject header values that could split the header block (CRLF, NUL) or that
 * carry a non-printable control character.
 */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value) || /[\u0001-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Require an absolute http(s) URL; rejects `javascript:`, `file:`, `data:` and friends. */
export function assertHttpUrl(value: string, label: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`Invalid ${label}`);
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol for ${label}`);
  }
  return url;
}

/** True when a plain object already carries an own key the payload should not touch. */
function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/**
 * Deep-copy a JSON-ish value while dropping `__proto__`, `constructor` and
 * `prototype` keys and bounding depth / node count. Returns `undefined` for
 * non-container primitives that carry no structure to sanitise.
 */
export function sanitizeJsonValue(value: unknown, depth = 0): unknown {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("JSON payload is nested too deeply");
  }
  if (Array.isArray(value)) {
    if (value.length > 10_000) {
      throw new Error("JSON array is too large");
    }
    return value.map((entry) => sanitizeJsonValue(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    let keys = 0;
    for (const key of Object.keys(source)) {
      keys += 1;
      if (keys > 10_000) {
        throw new Error("JSON object has too many keys");
      }
      if (isForbiddenKey(key)) {
        continue;
      }
      out[key] = sanitizeJsonValue(source[key], depth + 1);
    }
    return out;
  }
  if (typeof value === "function" || typeof value === "symbol") {
    return undefined;
  }
  return value;
}

/**
 * Serialise a request body defensively: prototype-pollution keys are stripped,
 * depth and size are bounded, and cycles are rejected.
 */
export function serializeBody(body: unknown): string {
  const sanitized = sanitizeJsonValue(body);
  let text: string;
  try {
    text = JSON.stringify(sanitized) ?? "null";
  } catch {
    throw new Error("Request body is not serialisable");
  }
  if (text.length > MAX_BODY_LENGTH) {
    throw new Error("Request body exceeds the maximum length");
  }
  return text;
}

/** Count the nesting depth of a raw JSON string (bounded scan, no recursion). */
export function jsonDepth(text: string): number {
  let depth = 0;
  let max = 0;
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }
    if (char === '"') {
      inString = true;
    } else if (char === "{" || char === "[") {
      depth += 1;
      if (depth > max) {
        max = depth;
      }
      if (max > MAX_BODY_DEPTH) {
        return max;
      }
    } else if (char === "}" || char === "]") {
      depth -= 1;
    }
  }
  return max;
}

/**
 * Parse a JSON document from the wire with size and depth limits, so a hostile
 * or misbehaving server cannot exhaust the stack of the caller.
 */
export function parseJsonLimited(text: string, maxLength = MAX_BODY_LENGTH): unknown {
  if (text.length > maxLength) {
    throw new Error("JSON document exceeds the maximum length");
  }
  if (jsonDepth(text) > MAX_BODY_DEPTH) {
    throw new Error("JSON document is nested too deeply");
  }
  return JSON.parse(text);
}

/** Join schema issue messages into one bounded, input-free line. */
export function summarizeIssues(messages: readonly string[]): string {
  const joined = messages.filter((message) => message.length > 0).join("; ");
  return joined.length > 300 ? `${joined.slice(0, 300)} (truncated)` : joined;
}
