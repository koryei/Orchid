/**
 * Hostile-input guards of the Content Moderator SDK transport: header values,
 * path segments, endpoint paths and JSON bodies are all treated as untrusted.
 */

const FORBIDDEN_KEYS = ["__proto__", "constructor", "prototype"];
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const CRLF = /[\r\n]/;

/** Rejects CRLF and control characters in a header value. */
export function headerValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(
      CRLF.test(value) ? "Invalid CRLF sequence in header value" : "Invalid control character in header value"
    );
  }
  return value;
}

/** Encodes one path parameter, rejecting separators and traversal sequences. */
export function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Missing required path parameter");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character");
  }
  if (/[/\\]/.test(value)) {
    throw new Error("Invalid path separator");
  }
  if (value.includes("..")) {
    throw new Error("Invalid path traversal sequence");
  }
  return encodeURIComponent(value).replace(/\./g, "%2E");
}

/** Rejects backslashes, control characters and dot segments in an endpoint path. */
export function assertSafePath(path: string): void {
  if (path.includes("\\")) {
    throw new Error("Invalid endpoint path: backslashes are not allowed");
  }
  if (CONTROL_CHARS.test(path)) {
    throw new Error("Invalid endpoint path: control characters are not allowed");
  }
  if (/(^|\/)\.\.?(\/|$)/.test(path.split("?")[0] ?? "")) {
    throw new Error("Invalid endpoint path: dot segments are not allowed");
  }
}

/** True for binary payloads accepted by the file based endpoints. */
export function isBinary(value: unknown): value is ArrayBuffer | ArrayBufferView | Blob {
  return value instanceof ArrayBuffer || ArrayBuffer.isView(value) || value instanceof Blob;
}

/** Rejects prototype-polluting keys, exotic prototypes and excessive nesting. */
export function assertSafeJson(value: unknown, depth = 0): void {
  if (depth > 64) {
    throw new Error("JSON body exceeds the maximum nesting depth");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeJson(item, depth + 1);
    }
    return;
  }
  if (value instanceof Date || isBinary(value)) {
    return;
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new Error("JSON body contains an unexpected prototype");
  }
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.includes(key)) {
      throw new Error(`Forbidden JSON key: ${key}`);
    }
    assertSafeJson(entry, depth + 1);
  }
}

/** Promise-based delay used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Decodes a response body, keeping non-JSON error payloads as raw text. */
export function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new Error("Malformed JSON response");
    }
    return text;
  }
}
