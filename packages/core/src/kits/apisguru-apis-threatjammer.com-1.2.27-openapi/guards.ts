/**
 * Hardening primitives shared by the ThreatJammer SDK client and MCP server.
 *
 * Every helper is pure and dependency free so it can be tree-shaken into the
 * zero-dependency bundle: injection guards for paths, headers, query strings
 * and JSON payloads, bounded JSON inspection for Zod schemas, and secret
 * redaction for error surfaces.
 */

const FORBIDDEN_KEYS = new Set(["__proto__", "prototype", "constructor"]);

/** Maximum accepted nesting depth of a JSON payload. */
export const MAX_JSON_DEPTH = 12;
/** Maximum accepted number of JSON values in one payload. */
export const MAX_JSON_NODES = 5_000;
/** Maximum accepted length of a single JSON string. */
export const MAX_JSON_STRING = 10_000;

/** Reject keys that can rewrite an object prototype. */
export function assertSafeKey(key: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Unsafe object key: ${key}`);
  }
}

/**
 * Deep-copy a JSON payload while rejecting prototype-pollution keys,
 * pathological nesting and oversized strings/collections.
 */
export function sanitizeJson(value: unknown, depth = 0, state = { nodes: 0 }): unknown {
  state.nodes += 1;
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload nesting is too deep");
  }
  if (state.nodes > MAX_JSON_NODES) {
    throw new Error("JSON payload has too many nodes");
  }
  if (typeof value === "string") {
    if (value.length > MAX_JSON_STRING) {
      throw new Error("JSON payload string is too large");
    }
    return value;
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((entry: unknown): unknown => sanitizeJson(entry, depth + 1, state));
  }
  const copy: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    assertSafeKey(key);
    copy[key] = sanitizeJson(entry, depth + 1, state);
  }
  return copy;
}

const PATH_PARAM_BLOCKED = /\.\.|[\u0000-\u001f\u007f\\]|%(?:2e|2f|5c|00)/i;

/** Percent-encode one path parameter after rejecting traversal payloads. */
export function encodePathParam(key: string, value: string | number): string {
  const raw = String(value);
  if (PATH_PARAM_BLOCKED.test(raw)) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
  return encodeURIComponent(raw);
}

/** Reject absolute-URL smuggling, dot segments, backslashes and control bytes. */
export function assertSafePath(path: string): void {
  if (!path.startsWith("/") || path.includes("//") || path.includes("\\") || /[\u0000-\u001f\u007f]/.test(path)) {
    throw new Error(`Invalid request path: ${path}`);
  }
  for (const segment of path.split("/")) {
    if (segment === "." || segment === "..") {
      throw new Error(`Invalid path segment: ${segment}`);
    }
  }
}

const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** Validate a header name against the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  assertSafeKey(name);
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  return name;
}

/** Reject CRLF/NUL sequences so a value can never split a header. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Validate query parameter names and string values before URL serialisation. */
export function sanitizeQuery(query: Record<string, string | number | boolean | null | undefined>): void {
  for (const [key, value] of Object.entries(query)) {
    assertSafeKey(key);
    if (!/^[A-Za-z0-9_.-]+$/.test(key)) {
      throw new Error(`Invalid query parameter name: ${key}`);
    }
    if (typeof value === "string" && /[\u0000-\u001f\u007f]/.test(value)) {
      throw new Error(`Invalid control character in query parameter: ${key}`);
    }
  }
}

/** Remove bearer tokens and a known secret from any diagnostic string. */
export function redactToken(text: string, token?: string): string {
  let output = text.replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]");
  if (token !== undefined && token.length > 0) {
    const secrets = new Set([token, encodeURIComponent(token)]);
    for (const secret of secrets) {
      output = output.split(secret).join("[REDACTED]");
    }
  }
  return output;
}

/** Return a human readable problem description for unsafe JSON, or `null`. */
export function inspectJsonPayload(value: unknown, depth = 0, state = { nodes: 0 }): string | null {
  state.nodes += 1;
  if (state.nodes > MAX_JSON_NODES) {
    return "JSON payload has too many nodes";
  }
  if (depth > MAX_JSON_DEPTH) {
    return "JSON payload nesting is too deep";
  }
  if (typeof value === "string") {
    return value.length > MAX_JSON_STRING ? "JSON payload string is too large" : null;
  }
  if (value === null || typeof value !== "object") {
    return null;
  }
  for (const [key, entry] of Object.entries(value)) {
    if (FORBIDDEN_KEYS.has(key)) {
      return `Unsafe object key: ${key}`;
    }
    const problem = inspectJsonPayload(entry, depth + 1, state);
    if (problem !== null) {
      return problem;
    }
  }
  return null;
}
