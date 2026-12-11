/**
 * Hardening primitives shared by the URL builder, the SDK transport and the
 * MCP server.
 *
 * Every helper is pure and dependency-free so it stays inside the
 * zero-dependency bundle budget. Together they cover origin escaping, path
 * traversal, prototype pollution, header injection, unbounded payloads and
 * credential leakage in diagnostics.
 */

/** Maximum nesting depth accepted from untrusted JSON input. */
export const MAX_INPUT_DEPTH = 32;

/** Maximum serialized size accepted from untrusted JSON input. */
export const MAX_INPUT_BYTES = 1_000_000;

/** Header names a caller may never set, because they re-target the request. */
const RESTRICTED_HEADERS = new Set([
  "host",
  "content-length",
  "connection",
  "transfer-encoding",
  "upgrade",
  "te",
  "trailer",
]);

/** Keys that can rewrite the prototype chain when merged into plain objects. */
const POLLUTION_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const CONTROL = /[\u0000-\u001f\u007f]/;
const TOO_DEEP = "Input nesting exceeds the maximum depth";

/** Returns true when `key` is a prototype-polluting property name. */
export function isPollutionKey(key: string): boolean {
  return POLLUTION_KEYS.has(key);
}

/**
 * Validates a service base URL and strips trailing slashes.
 *
 * Only `http`/`https` origins without embedded credentials are accepted, so a
 * hostile configuration cannot smuggle a `javascript:` or `file:` target into
 * the transport.
 */
export function assertSafeBaseUrl(baseUrl: string): string {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new Error(`Invalid URL: ${baseUrl}`);
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported base URL protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  return baseUrl.replace(/\/+$/, "");
}

/**
 * Rejects header names/values that would allow request splitting or origin
 * override (CRLF injection, restricted hop-by-hop headers).
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  if (RESTRICTED_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Refusing to set restricted header: ${name}`);
  }
  if (CONTROL.test(value)) {
    throw new Error(`Header ${name} contains control characters`);
  }
}

/**
 * Repeatedly percent-decodes `raw` (up to `rounds` times) so double-encoded
 * traversal payloads such as `%252e%252e%252f` are visible to validators.
 *
 * @throws Error when the value contains malformed percent-encoding.
 */
export function decodeForInspection(raw: string, rounds = 3): string {
  let current = raw;
  for (let round = 0; round < rounds; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      throw new Error(`Malformed percent-encoding in value: ${raw}`);
    }
    if (next === current) {
      return next;
    }
    current = next;
  }
  return current;
}

/**
 * Deep-copies untrusted JSON, dropping `__proto__`, `constructor` and
 * `prototype` keys at every level and refusing over-deep structures.
 *
 * @throws Error when the value nests deeper than {@link MAX_INPUT_DEPTH}.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error(TOO_DEEP);
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJson(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (!isPollutionKey(key)) {
        clean[key] = sanitizeJson(item, depth + 1);
      }
    }
    return clean;
  }
  return value;
}

/**
 * Iteratively measures nesting depth. Iterative on purpose: a recursive walk
 * would blow the stack on a hostile payload before the depth limit is seen.
 */
export function measureDepth(value: unknown): number {
  let max = 0;
  const stack: Array<[unknown, number]> = [[value, 0]];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const [node, depth] = entry;
    if (depth > max) {
      max = depth;
      if (max > MAX_INPUT_DEPTH) {
        return max;
      }
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push([item, depth + 1]);
      }
    } else if (node !== null && typeof node === "object") {
      for (const item of Object.values(node)) {
        stack.push([item, depth + 1]);
      }
    }
  }
  return max;
}

/**
 * Rejects denial-of-service payloads before they reach a Zod schema: excessive
 * nesting depth or an oversized serialized body.
 */
export function assertSafeInput(value: unknown): void {
  if (measureDepth(value) > MAX_INPUT_DEPTH) {
    throw new Error(TOO_DEEP);
  }
  if ((JSON.stringify(value) ?? "").length > MAX_INPUT_BYTES) {
    throw new Error("Input payload exceeds the maximum size");
  }
}

/** Patterns matched when scrubbing credentials out of diagnostics. */
const SECRET_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]"],
  [/eyJ[A-Za-z0-9_-]{8,}(\.[A-Za-z0-9_-]{8,}){2}/g, "[REDACTED]"],
  [/\bAKIA[0-9A-Z]{16}\b/g, "[REDACTED]"],
  [/((?:authorization|x-amz-security-token|x-amz-credential|aws_secret_access_key|x-api-key)["'\s:=]+)[^"',\s}]+/gi, "$1[REDACTED]"],
];

/**
 * Scrubs credential material from text destined for an error message or log
 * line, and collapses control characters so a hostile response body cannot
 * forge additional log entries.
 */
export function redactSecrets(text: string): string {
  let out = text.replace(/[\r\n\t]+/g, " ");
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}
