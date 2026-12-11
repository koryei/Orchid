/**
 * Hostile-input hardening primitives shared by the SDK client and the MCP server.
 *
 * Every helper is pure, zero-dependency and fails closed: unsafe input raises a
 * generic error that never echoes the offending secret.
 */

/** Property names that can poison prototype chains when merged into objects. */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum accepted JSON/input nesting depth. */
export const MAX_JSON_DEPTH = 32;

/** Maximum accepted JSON/input node count. */
export const MAX_JSON_NODES = 10_000;

/** Maximum accepted string length (1 MiB). */
export const MAX_STRING_LENGTH = 1_048_576;

/** Maximum accepted path parameter length. */
export const MAX_PATH_PARAM_LENGTH = 512;

const CTRL = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const QUERY_KEY = /^[A-Za-z0-9_.-]+$/;

function fail(message: string): never {
  throw new Error(message);
}

/**
 * Validate an HTTP header name against the RFC 9110 token grammar.
 *
 * @param name - Header name supplied by the caller.
 * @returns The validated header name.
 */
export function sanitizeHeaderName(name: string): string {
  return HEADER_NAME.test(name) ? name : fail("Invalid header name");
}

/**
 * Reject CRLF and every other control character so header values cannot be split.
 *
 * @param value - Header value supplied by the caller.
 * @returns The validated header value.
 */
export function sanitizeHeaderValue(value: string): string {
  return CTRL.test(value) ? fail("Invalid control character in header value") : value;
}

/**
 * Decode a value up to three times so double/triple encoded traversal is visible.
 *
 * @param raw - Potentially percent-encoded value.
 * @returns The most decoded form that still parses.
 */
export function decodeRepeated(raw: string): string {
  let current = raw;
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

/**
 * Reject path traversal, encoded slashes, schemes, hosts and control characters
 * in a path parameter, then percent-encode it.
 *
 * @param value - Path parameter value.
 * @returns The encoded, single path segment.
 */
export function sanitizePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length > MAX_PATH_PARAM_LENGTH) {
    fail("Unsafe path parameter");
  }
  const decoded = decodeRepeated(raw);
  if (CTRL.test(decoded) || decoded.includes("..") || decoded.includes("://") || /[/\\?#@:]/.test(decoded)) {
    fail("Unsafe path parameter");
  }
  return encodeURIComponent(raw);
}

/**
 * Validate a query parameter name.
 *
 * @param key - Query parameter name.
 * @returns The validated name.
 */
export function sanitizeQueryKey(key: string): string {
  if (FORBIDDEN_KEYS.has(key)) {
    fail("Forbidden query parameter");
  }
  return QUERY_KEY.test(key) ? key : fail("Invalid query parameter name");
}

/**
 * Validate a query parameter value against CRLF injection and oversize payloads.
 *
 * @param value - Query parameter value.
 * @returns The validated value.
 */
export function sanitizeQueryValue(value: string): string {
  if (CTRL.test(value)) {
    fail("Invalid control character in query value");
  }
  return value.length > MAX_STRING_LENGTH ? fail("Query value too long") : value;
}

/** Shared traversal counters for one walk. */
interface Budget {
  nodes: number;
}

function guard(value: unknown, depth: number, budget: Budget): boolean {
  if (depth > MAX_JSON_DEPTH) {
    fail("nesting exceeds limit");
  }
  budget.nodes += 1;
  if (budget.nodes > MAX_JSON_NODES) {
    fail("node limit exceeded");
  }
  if (typeof value === "string" && value.length > MAX_STRING_LENGTH) {
    fail("string exceeds length limit");
  }
  return value !== null && typeof value === "object";
}

/**
 * Deep-copy a JSON payload while rejecting prototype-polluting keys, excessive
 * nesting, oversized strings and oversized node counts.
 *
 * @param value - Arbitrary JSON-compatible value.
 * @param depth - Current recursion depth (internal).
 * @param budget - Shared traversal counters (internal).
 * @returns A sanitized copy safe to serialize.
 */
export function sanitizeJsonValue(value: unknown, depth = 0, budget: Budget = { nodes: 0 }): unknown {
  if (!guard(value, depth, budget)) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJsonValue(item, depth + 1, budget));
  }
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key)) {
      fail("Forbidden JSON key");
    }
    out[key] = sanitizeJsonValue(item, depth + 1, budget);
  }
  return out;
}

/**
 * Validate untrusted MCP tool input before Zod sees it: bounded depth, bounded
 * node count, bounded strings, no cycles and no prototype-polluting keys.
 *
 * @param input - Untrusted tool input.
 */
export function assertSafeInput(input: unknown): void {
  const seen = new Set<object>();
  const budget: Budget = { nodes: 0 };
  const walk = (value: unknown, depth: number): void => {
    if (!guard(value, depth, budget)) {
      return;
    }
    const node = value as object;
    if (seen.has(node)) {
      fail("Cyclic input rejected");
    }
    seen.add(node);
    if (Array.isArray(value)) {
      for (const item of value) {
        walk(item, depth + 1);
      }
    } else {
      const record = value as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (FORBIDDEN_KEYS.has(key)) {
          fail("Forbidden JSON key");
        }
        walk(record[key], depth + 1);
      }
    }
    seen.delete(node);
  };
  walk(input, 0);
}

/**
 * Parse and validate a base URL, rejecting non-HTTP schemes and embedded credentials.
 *
 * @param raw - Configured base URL.
 * @returns The parsed URL.
 */
export function parseBaseUrl(raw: string): URL {
  const base = new URL(raw);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    fail(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username.length > 0 || base.password.length > 0) {
    fail("Base URL must not embed credentials");
  }
  return base;
}

/**
 * Reject path templates that could escape the configured origin or inject a query.
 *
 * @param template - Endpoint path template.
 * @returns The validated template.
 */
export function assertSafePathTemplate(template: string): string {
  if (
    template.length === 0 ||
    CTRL.test(template) ||
    template.includes("\\") ||
    template.includes("://") ||
    template.includes("//") ||
    /[?#@]/.test(template) ||
    template.split("/").some((segment) => segment === ".." || segment === ".")
  ) {
    fail("Unsafe path template");
  }
  return template;
}

/**
 * Scrub bearer tokens and credential-looking values from any text that may be
 * surfaced in an error message or log line.
 *
 * @param text - Untrusted text.
 * @returns The text with secrets replaced by `[redacted]`.
 */
export function redactSecrets(text: string): string {
  return text
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]")
    .replace(
      /((?:access|refresh|id)_token|client_secret|api[-_]?key|authorization)(["']?\s*[:=]\s*["']?)[^&\s"',}]+/gi,
      "$1$2[redacted]"
    );
}
