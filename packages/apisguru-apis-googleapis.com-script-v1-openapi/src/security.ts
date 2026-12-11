/**
 * Hardened validation primitives shared by the SDK client and the MCP server.
 *
 * Every helper throws a plain `Error` with a stable, secret-free message when an
 * input looks hostile, so callers can surface the refusal without leaking data.
 * The module has no imports, which keeps it safe to use from the leaf client.
 */

/** Longest accepted path parameter, in characters. */
export const MAX_SEGMENT_LENGTH = 512;
/** Maximum nesting depth accepted for JSON request bodies. */
export const MAX_JSON_DEPTH = 32;
/** Maximum node count accepted for JSON request bodies. */
export const MAX_JSON_NODES = 20_000;
/** Maximum length of a single string inside a JSON request body. */
export const MAX_JSON_STRING = 1_000_000;
/** Maximum nesting depth accepted for MCP tool input. */
export const MAX_INPUT_DEPTH = 16;
/** Maximum node count accepted for MCP tool input. */
export const MAX_INPUT_NODES = 5_000;
/** Maximum length of a single string inside MCP tool input. */
export const MAX_INPUT_STRING = 8_192;

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const TRAVERSAL = /(^|[/\\])\.\.?($|[/\\])/;
const ABSOLUTE_URL = /^[A-Za-z][A-Za-z0-9+.-]*:/;
const TOKEN_PATTERN = /\b(Bearer|token|access_token|refresh_token)[=:\s]+[A-Za-z0-9._~+/=-]{6,}/gi;

/** Reject CR/LF and other control characters in an HTTP header value. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Reject invalid HTTP header names before they reach `Headers`. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject CR/LF and other control characters in a query-string value. */
export function sanitizeQueryValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in query parameter");
  }
  return value;
}

function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Reject path traversal (`..`, `%2e%2e`, encoded slashes), backslashes and
 * control characters in a path parameter before it is encoded into the URL.
 */
export function assertSafePathSegment(name: string, value: string): void {
  if (value.length > MAX_SEGMENT_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (CONTROL_CHARS.test(value) || value.includes("\\")) {
    throw new Error(`Invalid character in path parameter: ${name}`);
  }
  const decoded = decodeOnce(value);
  if (
    value === "." ||
    value === ".." ||
    decoded === "." ||
    decoded === ".." ||
    TRAVERSAL.test(value) ||
    TRAVERSAL.test(decoded)
  ) {
    throw new Error(`Path traversal blocked in parameter: ${name}`);
  }
}

/** Reject protocol-relative, absolute-URL and backslash request paths (SSRF). */
export function assertSafeRequestPath(path: string): void {
  if (CONTROL_CHARS.test(path) || path.includes("\\")) {
    throw new Error("Invalid character in request path");
  }
  if (path.startsWith("//")) {
    throw new Error("Protocol-relative URL blocked");
  }
  if (ABSOLUTE_URL.test(path.replace(/^\/+/, ""))) {
    throw new Error("Absolute URL injection blocked");
  }
}

interface WalkLimits {
  readonly maxDepth: number;
  readonly maxNodes: number;
  readonly maxString: number;
}

function enforce(value: unknown, limits: WalkLimits): void {
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) {
      break;
    }
    if (item.depth > limits.maxDepth) {
      throw new Error("Input exceeds maximum nesting depth");
    }
    nodes += 1;
    if (nodes > limits.maxNodes) {
      throw new Error("Input exceeds maximum size");
    }
    const current = item.value;
    if (typeof current === "string") {
      if (current.length > limits.maxString) {
        throw new Error("Input string exceeds maximum length");
      }
      continue;
    }
    if (Array.isArray(current)) {
      for (const entry of current) {
        stack.push({ value: entry, depth: item.depth + 1 });
      }
      continue;
    }
    if (current !== null && typeof current === "object") {
      for (const [key, entry] of Object.entries(current as Record<string, unknown>)) {
        if (FORBIDDEN_KEYS.has(key)) {
          throw new Error(`Unsafe object key blocked: ${key}`);
        }
        stack.push({ value: entry, depth: item.depth + 1 });
      }
    }
  }
}

/** Reject prototype-pollution keys plus pathological depth and size in a JSON body. */
export function assertSafeJson(value: unknown): void {
  enforce(value, { maxDepth: MAX_JSON_DEPTH, maxNodes: MAX_JSON_NODES, maxString: MAX_JSON_STRING });
}

/** Reject oversized, deeply nested or polluting MCP tool input before Zod parses it. */
export function assertInputBudget(value: unknown): void {
  enforce(value, { maxDepth: MAX_INPUT_DEPTH, maxNodes: MAX_INPUT_NODES, maxString: MAX_INPUT_STRING });
}

/** Strip bearer tokens and known secrets from a message before it is logged or returned. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[] = []): string {
  let output = message.replace(TOKEN_PATTERN, (_match: string, label: string): string => `${label} [REDACTED]`);
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      output = output.split(secret).join("[REDACTED]");
    }
  }
  return output;
}
