/**
 * Input-hardening primitives shared by the SDK client and the MCP server.
 *
 * Every value that can travel from an untrusted caller into a URL, a header or
 * a parsed payload passes through one of these guards first. They are pure,
 * allocation-light and dependency-free so they tree-shake cleanly.
 */

/** Hard caps applied to untrusted input. */
export const LIMITS = {
  /** Longest accepted path parameter. */
  pathParam: 512,
  /** Longest accepted header name. */
  headerName: 128,
  /** Longest accepted header value. */
  headerValue: 4096,
  /** Longest accepted query/form parameter name. */
  keyLength: 128,
  /** Longest accepted serialized query string. */
  queryLength: 8192,
  /** Longest accepted scalar string value. */
  stringValue: 65_536,
  /** Most query parameters or form fields accepted per request. */
  fields: 256,
  /** Deepest accepted object nesting in a structured payload. */
  depth: 8,
  /** Most nodes visited while walking a structured payload. */
  nodes: 4096,
} as const;

const BLOCKED_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const BLOCKED_HEADERS: ReadonlySet<string> = new Set([
  "connection",
  "content-length",
  "expect",
  "host",
  "transfer-encoding",
  "upgrade",
]);

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/**
 * Reject prototype-polluting parameter names and malformed keys.
 * @param key untrusted parameter name
 * @returns the same key when it is safe
 */
export function assertSafeKey(key: string): string {
  if (BLOCKED_KEYS.has(key)) {
    throw new Error(`Unsafe parameter name: ${key}`);
  }
  if (key.length === 0 || key.length > LIMITS.keyLength) {
    throw new Error("Invalid parameter name length");
  }
  if (CONTROL_CHARS.test(key)) {
    throw new Error("Invalid control character in parameter name");
  }
  return key;
}

/**
 * Reject prototype-polluting keys anywhere inside a structured payload.
 * @param input untrusted argument object
 */
export function assertSafeInput(input: unknown): void {
  const stack: Array<{ value: unknown; depth: number }> = [{ value: input, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const frame = stack.pop();
    if (frame === undefined) break;
    nodes += 1;
    if (nodes > LIMITS.nodes) {
      throw new Error("Input payload too large");
    }
    if (frame.depth > LIMITS.depth) {
      throw new Error("Input nesting too deep");
    }
    const value = frame.value;
    if (typeof value === "string") {
      if (value.length > LIMITS.stringValue) {
        throw new Error("Input value exceeds maximum length");
      }
    } else if (Array.isArray(value)) {
      if (value.length > LIMITS.nodes) {
        throw new Error("Input array too large");
      }
      for (const item of value) {
        stack.push({ value: item, depth: frame.depth + 1 });
      }
    } else if (value !== null && typeof value === "object") {
      const record = value as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        assertSafeKey(key);
        stack.push({ value: record[key], depth: frame.depth + 1 });
      }
    }
  }
}

/**
 * Assign an own enumerable property without ever touching the prototype chain.
 * @param target destination record
 * @param key validated parameter name
 * @param value value to store
 */
export function safeSet(target: Record<string, unknown>, key: string, value: unknown): void {
  Object.defineProperty(target, key, { value, enumerable: true, writable: true, configurable: true });
}

/**
 * Fully percent-decode a value (bounded number of passes) so encoded traversal
 * sequences such as `%2e%2e%2f` cannot slip past a plain-text check.
 * @param value raw text
 * @param passes maximum decoding rounds
 */
export function decodePercent(value: string, passes = 4): string {
  let current = value;
  for (let i = 0; i < passes; i += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) return current;
    current = next;
  }
  return current;
}

/**
 * Validate one path parameter against traversal, separators and control bytes.
 * @param raw untrusted path value
 * @returns the raw value when it is safe to encode
 */
export function assertSafePathValue(raw: string): string {
  if (raw.length > LIMITS.pathParam) {
    throw new Error("Path parameter too long");
  }
  if (CONTROL_CHARS.test(raw)) {
    throw new Error("Unsafe path parameter");
  }
  const decoded = decodePercent(raw);
  if (decoded.includes("..") || decoded.includes("/") || decoded.includes("\\")) {
    throw new Error("Unsafe path parameter");
  }
  if (decoded.includes("\u0000")) {
    throw new Error("Unsafe path parameter");
  }
  return raw;
}

/**
 * Validate a header name: RFC 7230 token characters only, no framing headers.
 * @param name untrusted header name
 */
export function sanitizeHeaderName(name: string): string {
  if (name.length === 0 || name.length > LIMITS.headerName) {
    throw new Error("Invalid header name");
  }
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  if (BLOCKED_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Forbidden header name: ${name.toLowerCase()}`);
  }
  return name;
}

/**
 * Validate a header value: no CR, LF or NUL, bounded length.
 * @param value untrusted header value
 */
export function sanitizeHeaderValue(value: string): string {
  if (value.length > LIMITS.headerValue) {
    throw new Error("Header value too long");
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Remove a secret from text before it reaches an error message or a log.
 * @param text message that may embed a credential
 * @param secret credential to scrub
 */
export function redactSecret(text: string, secret: string | undefined): string {
  if (secret === undefined || secret.length < 4) return text;
  return text.split(secret).join("[REDACTED]");
}
