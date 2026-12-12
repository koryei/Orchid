/**
 * Input guards shared by the DataShare SDK client and its MCP server.
 *
 * Every value that reaches the network (path segment, header value, JSON body
 * key) passes through one of these helpers first.
 */

/** Control characters (CR, LF, NUL, ...) are never valid in headers or paths. */
export const CONTROL = /\p{Cc}/u;

/** Object keys that would rewrite a prototype if they were merged. */
const UNSAFE = ["__proto__", "constructor", "prototype"];

/** Reject unsafe object keys so `__proto__` payloads cannot pollute prototypes. */
export function assertSafeKey(key: string): string {
  if (UNSAFE.includes(key)) {
    throw new Error(`Unsafe object key rejected: ${key}`);
  }
  return key;
}

/** Remove credentials from a message before it reaches logs or error surfaces. */
export function redactSecrets(text: string, secrets: readonly string[] = []): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out
    .replace(/Bearer\s+[^\s"',;]+/gi, "Bearer [REDACTED]")
    .replace(
      /((?:access_token|refresh_token|id_token|client_secret|password|sig|api[-_]?key)=)[^&\s"',;]+/gi,
      "$1[REDACTED]"
    );
}

/** Serialize a JSON body while rejecting prototype-polluting keys. */
export function safeJsonBody(value: unknown): string {
  const text = JSON.stringify(value, (key: string, entry: unknown): unknown => {
    assertSafeKey(key);
    return entry;
  });
  if (text === undefined) {
    throw new Error("Body is not JSON serializable");
  }
  return text;
}

/** Reject CRLF and other control characters in header values. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** True for strings carrying traversal segments or path separators. */
function unsafeText(value: string): boolean {
  return value.includes("..") || value.includes("/") || value.includes("\\") || value.includes("\0");
}

/** True when a value hides traversal segments behind percent-encoding. */
function hidesTraversal(value: string): boolean {
  let decoded = value;
  for (let pass = 0; pass < 3; pass += 1) {
    try {
      decoded = decodeURIComponent(decoded);
    } catch {
      return true;
    }
    if (unsafeText(decoded)) {
      return true;
    }
  }
  return false;
}

/** Encode one path parameter, rejecting empty, oversized and traversal values. */
export function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > 512) {
    throw new Error(`Path parameter too long: ${label}`);
  }
  if (unsafeText(value) || CONTROL.test(value) || hidesTraversal(value)) {
    throw new Error(`Unsafe path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}
