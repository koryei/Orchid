/**
 * Defensive guards shared by the SDK client and the MCP server.
 *
 * Every helper refuses hostile input instead of quietly accepting it:
 * path traversal, SSRF origin escapes, CRLF/header injection, prototype
 * pollution, oversized or deeply nested payloads, and secret leakage into
 * error messages.
 */

const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Longest accepted path parameter value. */
export const MAX_PATH_VALUE_CHARS = 1024;
/** Longest accepted header value. */
export const MAX_HEADER_VALUE_CHARS = 8192;
/** Longest accepted request payload. */
export const MAX_PAYLOAD_CHARS = 1_000_000;
/** Deepest accepted JSON payload. */
export const MAX_PAYLOAD_DEPTH = 32;
/** Largest accepted JSON node count. */
export const MAX_PAYLOAD_NODES = 50_000;

/** Linear-time CloudFront resource ARN pattern (no nested quantifiers). */
export const CLOUDFRONT_ARN = /^arn:aws:cloudfront::\d{1,32}:[\w.:/-]{1,1024}$/;

/**
 * Validates one path parameter and returns it percent-encoded.
 *
 * Refuses dot segments (`..`, `%2e%2e`, double-encoded variants), backslashes,
 * control characters and oversized values so a parameter can never walk out of
 * the request path.
 *
 * @throws Error when the value is unsafe.
 */
export function assertSafePathValue(name: string, value: string): string {
  if (value.length === 0 || value.length > MAX_PATH_VALUE_CHARS) {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  let decoded = value;
  for (let pass = 0; pass < 4; pass += 1) {
    if (CONTROL_CHARS.test(decoded) || decoded.includes("\\")) {
      throw new Error(`Refusing unsafe path parameter: ${name}`);
    }
    for (const segment of decoded.split("/")) {
      if (segment === "." || segment === "..") {
        throw new Error(`Refusing unsafe path parameter: ${name}`);
      }
    }
    if (!decoded.includes("%")) {
      break;
    }
    try {
      decoded = decodeURIComponent(decoded);
    } catch {
      throw new Error(`Malformed path parameter: ${name}`);
    }
  }
  return encodeURIComponent(value);
}

/**
 * Validates a header name and value before it is handed to `Headers`.
 *
 * @throws Error on CRLF, NUL, other control characters or an invalid name.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (value.length > MAX_HEADER_VALUE_CHARS || CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid header value for ${name}`);
  }
}

/**
 * Validates a query parameter name.
 *
 * @throws Error when the name is a prototype-pollution key or would reshape
 * the query string.
 */
export function assertSafeQueryKey(key: string): void {
  if (UNSAFE_KEYS.has(key)) {
    throw new Error(`Refusing unsafe query parameter: ${key}`);
  }
  if (key.length === 0 || key.length > 256 || CONTROL_CHARS.test(key) || /[&=#?]/.test(key)) {
    throw new Error("Invalid query parameter name");
  }
}

/**
 * Walks a JSON payload refusing prototype-pollution keys, unbounded depth and
 * unbounded node counts (denial-of-service protection).
 *
 * @throws Error when the payload is hostile or too large.
 */
export function assertSafeJson(value: unknown): void {
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_PAYLOAD_NODES) {
      throw new Error("Refusing oversized request payload");
    }
    if (entry.depth > MAX_PAYLOAD_DEPTH) {
      throw new Error("Refusing deeply nested request payload");
    }
    const node = entry.node;
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: entry.depth + 1 });
      }
      continue;
    }
    if (node !== null && typeof node === "object") {
      for (const [key, child] of Object.entries(node)) {
        if (UNSAFE_KEYS.has(key) && child !== null && typeof child === "object") {
          throw new Error(`Refusing unsafe payload key: ${key}`);
        }
        stack.push({ node: child, depth: entry.depth + 1 });
      }
    }
  }
}

/**
 * Validates a serialized request payload size and control characters.
 *
 * @throws Error when the payload exceeds {@link MAX_PAYLOAD_CHARS}.
 */
export function assertSafePayload(text: string): void {
  if (text.length > MAX_PAYLOAD_CHARS || CONTROL_CHARS.test(text.replace(/[\t\n\r]/g, ""))) {
    throw new Error("Refusing oversized request payload");
  }
}

/**
 * Removes credentials from text that may end up in an error message or log.
 *
 * @param text - Text that might echo a credential.
 * @param secrets - Literal credential values to strip.
 */
export function redactSecrets(text: string, secrets: readonly string[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length < 4) {
      continue;
    }
    out = out.split(secret).join("[REDACTED]");
  }
  return out
    .replace(/(AWS4-HMAC-SHA256)[^\s"']*/g, "$1 [REDACTED]")
    .replace(/(Bearer)\s+[A-Za-z0-9._~+/-]+=*/gi, "$1 [REDACTED]")
    .replace(/(X-Amz-Security-Token=)[^&\s"']+/gi, "$1[REDACTED]");
}

/** Header names whose values are treated as credentials. */
export const SENSITIVE_HEADERS: readonly string[] = [
  "authorization",
  "proxy-authorization",
  "cookie",
  "x-amz-security-token",
  "x-api-key",
];

/**
 * Collects credential values (whole header value, its whitespace-separated
 * parts and every `key=value` fragment) so they can be redacted.
 */
export function collectSecrets(headers: Headers): string[] {
  const secrets: string[] = [];
  for (const name of SENSITIVE_HEADERS) {
    const value = headers.get(name);
    if (value === null || value.length === 0) {
      continue;
    }
    secrets.push(value);
    for (const part of value.split(/[\s,=]+/)) {
      if (part.length >= 4) {
        secrets.push(part);
      }
    }
  }
  return secrets;
}

/**
 * Collapses concurrent callers onto a single in-flight credential refresh, so
 * a burst of requests can never race two refreshes against each other.
 */
export class SingleFlight {
  private pending: Promise<string> | null = null;

  run(task: () => Promise<string>): Promise<string> {
    const current = this.pending;
    if (current !== null) {
      return current;
    }
    const started = task().finally(() => {
      this.pending = null;
    });
    this.pending = started;
    return started;
  }
}
