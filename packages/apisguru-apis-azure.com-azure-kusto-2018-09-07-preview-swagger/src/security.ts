/**
 * Hostile-input hardening shared by the SDK and the MCP server: path and URL
 * validation, header sanitising, payload inspection and secret redaction.
 */

/** Keys that can poison an object prototype when copied into a payload. */
const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum number of nesting levels accepted in a request payload. */
export const MAX_PAYLOAD_DEPTH = 32;

/** Maximum number of characters accepted in an MCP tool input payload. */
export const MAX_INPUT_CHARS = 128 * 1024;

/** Characters that never belong in a single path segment. */
const UNSAFE_SEGMENT = /[\\/\u0000-\u001f\u007f]/;
/** Characters that never belong in a request path (slashes are allowed). */
const UNSAFE_PATH = /[\\\u0000-\u001f\u007f]/;
const TRAVERSAL = /(^|[\\/])\.\.?([\\/]|$)/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/**
 * Decode percent escapes repeatedly (bounded) so that double encoding cannot
 * hide a traversal or separator from the checks below.
 */
export function decodeFully(value: string): string {
  let current = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/** Validate one path parameter value and return its encoded form. */
export function encodePathSegment(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  const decoded = decodeFully(value);
  if (
    UNSAFE_SEGMENT.test(value) ||
    UNSAFE_SEGMENT.test(decoded) ||
    TRAVERSAL.test(decoded) ||
    decoded === "." ||
    decoded === ".."
  ) {
    throw new Error("Path traversal segment rejected");
  }
  return encodeURIComponent(value);
}

/** Reject protocol-relative, backslash, control-character and dot-dot paths. */
export function assertSafeUrlPath(path: string): void {
  if (path.startsWith("//")) {
    throw new Error("Protocol-relative path rejected");
  }
  const decoded = decodeFully(path);
  if (UNSAFE_PATH.test(path) || UNSAFE_PATH.test(decoded)) {
    throw new Error("Unsafe path characters rejected");
  }
  if (TRAVERSAL.test(decoded)) {
    throw new Error("Path traversal segment rejected");
  }
}

/** Validate a header name before it reaches the `Headers` collection. */
export function assertHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 40)}`);
  }
  return name;
}

/** Reject CRLF, NUL and other control characters in a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Deep-copy a JSON payload while rejecting prototype-pollution keys and
 * excessive nesting.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error(`Prototype pollution key rejected: ${key}`);
      }
      clean[key] = sanitizeJson(entry, depth + 1);
    }
    return clean;
  }
  return value;
}

/**
 * Inspect an untrusted tool input without recursion: returns a short reason
 * when the payload is too deep, too large or carries a pollution key.
 */
export function inspectInput(value: unknown): string | undefined {
  let chars = 0;
  const stack: { item: unknown; depth: number }[] = [{ item: value, depth: 0 }];
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) {
      break;
    }
    const { item, depth } = current;
    if (depth > MAX_PAYLOAD_DEPTH) {
      return "Input nesting too deep";
    }
    if (typeof item === "string") {
      chars += item.length;
      if (chars > MAX_INPUT_CHARS) {
        return "Input payload too large";
      }
      continue;
    }
    if (item === null || typeof item !== "object") {
      continue;
    }
    for (const [key, entry] of Object.entries(item)) {
      if (DANGEROUS_KEYS.has(key)) {
        return `Prototype pollution key rejected: ${key}`;
      }
      stack.push({ item: entry, depth: depth + 1 });
    }
  }
  return undefined;
}

/** Remove every known secret from a message. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
}

/** Return an `Error` whose message never contains one of the known secrets. */
export function redactError(error: unknown, secrets: readonly (string | undefined)[]): Error {
  if (!(error instanceof Error)) {
    return new Error("Request failed");
  }
  const message = redactSecrets(error.message, secrets);
  if (message === error.message) {
    return error;
  }
  const wrapped = new Error(message);
  wrapped.name = error.name;
  return wrapped;
}
