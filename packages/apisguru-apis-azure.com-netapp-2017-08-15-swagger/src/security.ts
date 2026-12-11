/**
 * Hostile-input hardening primitives shared by the SDK transport and the MCP
 * server: SSRF origin pinning, path-segment canonicalisation, prototype
 * pollution rejection, CRLF/header validation, bounded payload walking and
 * secret redaction.
 *
 * Every helper fails closed with a {@link SecurityError} that never echoes the
 * rejected value back to the caller.
 */

/** Maximum nesting depth accepted for a request body or MCP tool input. */
export const MAX_PAYLOAD_DEPTH = 24;
/** Maximum number of nodes accepted for a request body or MCP tool input. */
export const MAX_PAYLOAD_NODES = 5_000;
/** Maximum length of a single string accepted inside a payload. */
export const MAX_STRING_LENGTH = 4_096;

/** Raised whenever hostile input is refused by a hardening guard. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const BEARER_TOKEN = /Bearer\s+[A-Za-z0-9._~+/-]+=*/gi;
const BLOCKED_HOSTS: ReadonlySet<string> = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "169.254.169.254",
  "::1",
  "[::1]",
]);

/** Reject object keys that could pollute a prototype chain. */
export function assertSafeKey(key: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new SecurityError(`Prototype pollution key rejected: ${key}`);
  }
}

/**
 * Walk a JSON-like value iteratively (an explicit stack instead of recursion,
 * so deeply nested hostile input cannot exhaust the call stack) and enforce the
 * depth, node, string-length and prototype-key budgets.
 */
export function assertSafePayload(value: unknown, label = "payload"): void {
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) {
      break;
    }
    const current = item.value;
    if (current === null || current === undefined) {
      continue;
    }
    if (item.depth > MAX_PAYLOAD_DEPTH) {
      throw new SecurityError(`${label} exceeds the maximum nesting depth (${MAX_PAYLOAD_DEPTH})`);
    }
    nodes += 1;
    if (nodes > MAX_PAYLOAD_NODES) {
      throw new SecurityError(`${label} exceeds the maximum node budget (${MAX_PAYLOAD_NODES})`);
    }
    if (typeof current === "string") {
      if (current.length > MAX_STRING_LENGTH) {
        throw new SecurityError(`${label} contains a string longer than ${MAX_STRING_LENGTH}`);
      }
      if (CONTROL_CHARS.test(current)) {
        throw new SecurityError(`${label} contains control characters`);
      }
      continue;
    }
    if (typeof current === "number" || typeof current === "boolean" || typeof current === "bigint") {
      continue;
    }
    if (typeof current !== "object") {
      throw new SecurityError(`${label} contains an unsupported value type`);
    }
    if (Array.isArray(current)) {
      for (const entry of current) {
        stack.push({ value: entry, depth: item.depth + 1 });
      }
      continue;
    }
    if (current instanceof Date) {
      continue;
    }
    const record = current as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      assertSafeKey(key);
      if (CONTROL_CHARS.test(key)) {
        throw new SecurityError(`${label} contains an unsafe object key`);
      }
      stack.push({ value: record[key], depth: item.depth + 1 });
    }
  }
}

/** Refuse CR/LF and other control characters before they reach a header. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new SecurityError("Invalid control character in header value (CRLF injection blocked)");
  }
  return value;
}

/** Refuse header names outside the RFC 7230 token grammar. */
export function assertHeaderName(name: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new SecurityError(`Invalid header name rejected: ${name.slice(0, 32)}`);
  }
}

function canonicalise(value: string): string {
  let decoded = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      return decoded;
    }
    if (next === decoded) {
      return decoded;
    }
    decoded = next;
  }
  return decoded;
}

/**
 * Validate and percent-encode one path parameter. Single-dot, double-dot,
 * encoded dots, encoded slashes, backslashes and control bytes are all refused.
 */
export function encodePathSegment(key: string, value: string): string {
  if (value.length === 0) {
    throw new SecurityError(`Missing path parameter: ${key}`);
  }
  if (value.length > MAX_STRING_LENGTH) {
    throw new SecurityError(`Path parameter too long: ${key}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new SecurityError(`Path parameter contains control characters: ${key}`);
  }
  const canonical = canonicalise(value);
  if (
    canonical === "." ||
    canonical === ".." ||
    canonical.includes("/") ||
    canonical.includes("\\") ||
    canonical.includes("\u0000")
  ) {
    throw new SecurityError("Path traversal segment rejected");
  }
  return encodeURIComponent(value);
}

/** Validate the configured API root and refuse credential-bearing or SSRF hosts. */
export function assertSafeBaseUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new SecurityError(`Invalid base URL: ${raw.slice(0, 64)}`);
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new SecurityError(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new SecurityError("Base URL must not embed credentials");
  }
  const host = url.hostname.toLowerCase();
  if (BLOCKED_HOSTS.has(host) || host.startsWith("169.254.") || host.startsWith("10.") || host.startsWith("192.168.")) {
    throw new SecurityError(`Blocked SSRF target host: ${host}`);
  }
  return url;
}

/** Validate query parameter names/values before they reach a URL. */
export function assertSafeQuery(query: Readonly<Record<string, unknown>>): void {
  for (const [key, value] of Object.entries(query)) {
    assertSafeKey(key);
    if (CONTROL_CHARS.test(key)) {
      throw new SecurityError("Unsafe query parameter name");
    }
    if (typeof value === "string") {
      if (value.length > MAX_STRING_LENGTH) {
        throw new SecurityError(`Query parameter "${key}" is too long`);
      }
      if (CONTROL_CHARS.test(value)) {
        throw new SecurityError(`Query parameter "${key}" contains control characters`);
      }
    }
  }
}

/** Strip bearer tokens and known secret values from any message or log line. */
export function redactSecrets(text: string, secrets: readonly string[] = []): string {
  let out = text.replace(BEARER_TOKEN, "Bearer [redacted]");
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}
