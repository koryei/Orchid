/**
 * Hardening helpers shared by the SDK client and the MCP server.
 *
 * Every helper here is defensive: it either returns a value that is safe to
 * place in a request, or throws an error that never contains the offending
 * secret.
 */

const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CRLF_PATTERN = /[\r\n]/;
const CONTROL_PATTERN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
const PATH_CONTROL_PATTERN = /[\\\u0000-\u001F\u007F]/;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Validate an HTTP header name (RFC 7230 token). */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error("Invalid HTTP header name");
  }
  return name;
}

/** Validate an HTTP header value, rejecting CRLF and other control characters. */
export function sanitizeHeaderValue(value: string): string {
  if (CRLF_PATTERN.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_PATTERN.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/**
 * Encode one path parameter so it can never become a dot segment, a slash or
 * a backslash once the URL parser normalises the path.
 */
export function encodePathSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (PATH_CONTROL_PATTERN.test(value)) {
    throw new Error(`Invalid path parameter: ${label}`);
  }
  if (value === "." || value === "..") {
    throw new Error(`Invalid path parameter: ${label}`);
  }
  const encoded = encodeURIComponent(value);
  if (encoded === "." || encoded === "..") {
    throw new Error(`Invalid path parameter: ${label}`);
  }
  return encoded;
}

/**
 * Reject control characters, backslashes, dot segments and protocol-relative
 * prefixes in a request path.
 */
export function assertSafePath(path: string): void {
  if (PATH_CONTROL_PATTERN.test(path)) {
    throw new Error("Invalid characters in request path");
  }
  if (path.startsWith("//")) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const segment of path.split("/")) {
    if (segment === "." || segment === "..") {
      throw new Error("Path traversal blocked");
    }
  }
}

/** Reject query parameter names that could pollute an object prototype. */
export function assertSafeQueryKey(key: string): void {
  if (DANGEROUS_KEYS.has(key)) {
    throw new Error(`Unsafe query parameter name: ${key}`);
  }
}

/** Limits applied to untrusted structured input. */
export interface InputLimits {
  readonly maxDepth?: number;
  readonly maxNodes?: number;
  readonly maxStringLength?: number;
}

/**
 * Walk untrusted input iteratively (no recursion, so a hostile payload cannot
 * blow the stack) and reject excessive depth, size or prototype keys.
 */
export function assertSafeInput(input: unknown, limits: InputLimits = {}): void {
  const maxDepth = limits.maxDepth ?? 32;
  const maxNodes = limits.maxNodes ?? 20_000;
  const maxStringLength = limits.maxStringLength ?? 65_536;
  const stack: { value: unknown; depth: number }[] = [{ value: input, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const frame = stack.pop();
    if (frame === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > maxNodes) {
      throw new Error("input exceeds maximum node count");
    }
    if (frame.depth > maxDepth) {
      throw new Error("input exceeds maximum depth");
    }
    const value = frame.value;
    if (typeof value === "string") {
      if (value.length > maxStringLength) {
        throw new Error("input exceeds maximum string length");
      }
      continue;
    }
    if (value === null || typeof value !== "object") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        stack.push({ value: item, depth: frame.depth + 1 });
      }
      continue;
    }
    for (const key of Object.keys(value)) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error(`input contains forbidden key: ${key}`);
      }
      stack.push({ value: (value as Record<string, unknown>)[key], depth: frame.depth + 1 });
    }
  }
}

/**
 * Deep-copy a JSON-ish value, dropping prototype-polluting keys and refusing
 * values that cannot be represented as JSON.
 */
export function sanitizeJsonValue(value: unknown, maxDepth = 64): unknown {
  const clone = (input: unknown, depth: number): unknown => {
    if (depth > maxDepth) {
      throw new Error("Request body exceeds maximum depth");
    }
    if (input === null || input === undefined) {
      return null;
    }
    if (typeof input === "string" || typeof input === "number" || typeof input === "boolean") {
      return input;
    }
    if (Array.isArray(input)) {
      return input.map((item) => clone(item, depth + 1));
    }
    if (typeof input === "object") {
      const source = input as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const key of Object.keys(source)) {
        if (DANGEROUS_KEYS.has(key)) {
          continue;
        }
        out[key] = clone(source[key], depth + 1);
      }
      return out;
    }
    throw new Error("Unsupported value in request body");
  };
  return clone(value, 0);
}

/** Remove a set of known secrets from arbitrary text. */
export function redactSecrets(text: string, secrets: readonly (string | undefined)[]): string {
  let result = text;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length > 0) {
      result = result.split(secret).join("[REDACTED]");
    }
  }
  return result;
}

/** Remove bearer credentials from arbitrary text. */
export function redactBearerTokens(text: string): string {
  return text.replace(/(Bearer\s+)[^\s"',;]+/gi, "$1[REDACTED]");
}
