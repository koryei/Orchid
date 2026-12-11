/**
 * Hardening primitives shared by the SDK client and the MCP server.
 *
 * Every check here is linear-time (no backtracking regular expressions, no
 * unbounded recursion) so hostile input can never turn a validation into a
 * denial-of-service.
 */

/** Maximum object/array nesting accepted from callers. */
export const MAX_INPUT_DEPTH = 16;
/** Maximum number of values accepted inside one input payload. */
export const MAX_INPUT_NODES = 4096;
/** Maximum number of elements accepted in an input array. */
export const MAX_ARRAY_LENGTH = 1024;
/** Maximum length of a single path parameter or tool argument name. */
export const MAX_PATH_SEGMENT_LENGTH = 256;
/** Maximum length of a string field. */
export const MAX_STRING_LENGTH = 1024;
/** Maximum response body accepted from the upstream API (bytes). */
export const MAX_RESPONSE_BYTES = 4 * 1024 * 1024;

const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME_RE = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/;

function hasControlChar(value: string): boolean {
  return CONTROL_CHAR_RE.test(value);
}

/** Validate an HTTP header field name (RFC 7230 `token`). */
export function assertSafeHeaderName(name: string): string {
  if (!HEADER_NAME_RE.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  return name;
}

/** Reject CRLF and other control characters in a header value. */
export function assertSafeHeaderValue(name: string, value: string): string {
  if (hasControlChar(value)) {
    throw new Error(`Invalid control character in header value: ${name}`);
  }
  return value;
}

/** Reject control characters in credentials before they are encoded. */
export function assertSafeCredential(label: string, value: string): string {
  if (hasControlChar(value)) {
    throw new Error(`Invalid control character in ${label}`);
  }
  return value;
}

/**
 * Validate a single path parameter: no traversal segments, no encoded
 * separators, no control characters and a bounded length.
 */
export function assertSafePathSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (value.length > MAX_PATH_SEGMENT_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (hasControlChar(value)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  const lower = value.toLowerCase();
  if (lower.includes("%2e") || lower.includes("%2f") || lower.includes("%5c") || lower.includes("%00")) {
    throw new Error(`Encoded path traversal sequence in path parameter: ${name}`);
  }
  for (const segment of value.split(/[/\\]/)) {
    if (segment === "." || segment === "..") {
      throw new Error(`Path traversal sequence in path parameter: ${name}`);
    }
  }
  return value;
}

/** Reject query parameter names that could poison an object prototype. */
export function assertSafeQueryKey(key: string): string {
  if (DANGEROUS_KEYS.has(key)) {
    throw new Error(`Unsafe query parameter name: ${key}`);
  }
  if (hasControlChar(key)) {
    throw new Error("Invalid control character in query parameter name");
  }
  return key;
}

/**
 * Ensure a built URL is same-origin with the configured base, carries no
 * embedded credentials and never escapes the configured base path.
 */
export function assertSameOrigin(url: URL, base: URL): void {
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("URL credentials are not allowed");
  }
  const basePath = base.pathname.endsWith("/") ? base.pathname : `${base.pathname}/`;
  if (url.pathname !== base.pathname && !url.pathname.startsWith(basePath)) {
    throw new Error("URL path escaped the configured base path (path traversal blocked)");
  }
}

/**
 * Iteratively reject payloads nested deeper than `maxDepth` or holding more
 * than `maxNodes` values. Iterative (explicit stack) so hostile nesting can
 * never overflow the call stack.
 */
export function assertSafeDepth(
  value: unknown,
  maxDepth: number = MAX_INPUT_DEPTH,
  maxNodes: number = MAX_INPUT_NODES
): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > maxNodes) {
      throw new Error("Input exceeds the maximum number of values");
    }
    if (entry.depth > maxDepth) {
      throw new Error("Input exceeds the maximum nesting depth");
    }
    const node = entry.node;
    if (Array.isArray(node)) {
      for (const child of node) {
        stack.push({ node: child, depth: entry.depth + 1 });
      }
    } else if (node !== null && typeof node === "object") {
      const record = node as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        stack.push({ node: record[key], depth: entry.depth + 1 });
      }
    }
  }
}

/**
 * Deep-copy a parsed JSON payload while dropping `__proto__`, `constructor`
 * and `prototype` keys so hostile documents can never poison prototypes.
 */
export function sanitizeJson(value: unknown): unknown {
  return sanitizeNode(value, 0);
}

function sanitizeNode(value: unknown, depth: number): unknown {
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error("JSON payload exceeds the maximum nesting depth");
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_ARRAY_LENGTH) {
      throw new Error("JSON payload exceeds the maximum array length");
    }
    return value.map((entry) => sanitizeNode(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (DANGEROUS_KEYS.has(key)) {
        continue;
      }
      out[key] = sanitizeNode(source[key], depth + 1);
    }
    return out;
  }
  return value;
}

/** Remove secrets (and any `Basic` credential) from an error message. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[] = []): string {
  let out = message;
  for (const secret of secrets) {
    if (secret === undefined || secret.length < 3) {
      continue;
    }
    out = out.split(secret).join("[redacted]");
  }
  return out.replace(/Basic\s+[A-Za-z0-9+/]+=*/gi, "Basic [redacted]");
}
