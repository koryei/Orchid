/**
 * Hardening helpers shared by the SDK client and the MCP server.
 *
 * Every helper is pure, dependency-free and fails closed: hostile input is
 * refused with a short error message that never echoes a credential.
 */

const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL = /[\u0000-\u001f\u007f]/;

/** Maximum accepted JSON nesting depth for request bodies. */
export const MAX_JSON_DEPTH = 24;

/** Maximum accepted JSON node count for request bodies. */
export const MAX_JSON_NODES = 20000;

/** Reject CRLF (and NUL) sequences in a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject header names outside the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Neutralise a single path parameter: percent-encoding is normalised, control
 * characters and URL delimiters are refused, and dot segments are rejected.
 */
export function sanitizePathValue(raw: string): string {
  let decoded = raw;
  for (let pass = 0; pass < 3; pass += 1) {
    try {
      decoded = decodeURIComponent(decoded);
    } catch {
      throw new Error("Invalid percent-encoding in path parameter");
    }
  }
  if (CONTROL.test(decoded)) {
    throw new Error("Control character in path parameter");
  }
  if (/[\\?#@]/.test(decoded) || decoded.includes("://")) {
    throw new Error("Illegal character in path parameter");
  }
  for (const segment of decoded.split("/")) {
    if (segment === "" || segment === "." || segment === "..") {
      throw new Error("Path traversal rejected in path parameter");
    }
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/** Parse and validate a caller supplied API root. */
export function parseBaseUrl(baseUrl: string): URL {
  const parsed = new URL(baseUrl);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL must not contain credentials");
  }
  return parsed;
}

/** Refuse keys that would mutate an object prototype. */
export function assertSafeKey(key: string): void {
  if (DANGEROUS_KEYS.has(key)) {
    throw new Error(`Prototype pollution key rejected: ${key}`);
  }
}

/**
 * Deep-copy a JSON payload while rejecting prototype-pollution keys and
 * unbounded nesting or breadth.
 */
export function sanitizeJson(
  value: unknown,
  depth = 0,
  budget: { nodes: number } = { nodes: 0 }
): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  budget.nodes += 1;
  if (budget.nodes > MAX_JSON_NODES) {
    throw new Error("Payload too large");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1, budget));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      assertSafeKey(key);
      out[key] = sanitizeJson(source[key], depth + 1, budget);
    }
    return out;
  }
  return value;
}

/**
 * Bounded structural check for untrusted MCP tool input: shallow enough, small
 * enough, and free of prototype-pollution keys.
 */
export function isBoundedInput(value: unknown, maxDepth = 12, maxNodes = 2000): boolean {
  const budget = { nodes: 0 };
  const walk = (entry: unknown, depth: number): boolean => {
    if (depth > maxDepth) {
      return false;
    }
    budget.nodes += 1;
    if (budget.nodes > maxNodes) {
      return false;
    }
    if (typeof entry === "string") {
      return entry.length <= 4096;
    }
    if (Array.isArray(entry)) {
      return entry.every((item) => walk(item, depth + 1));
    }
    if (entry !== null && typeof entry === "object") {
      const source = entry as Record<string, unknown>;
      for (const key of Object.keys(source)) {
        if (DANGEROUS_KEYS.has(key) || key.length > 128) {
          return false;
        }
        if (!walk(source[key], depth + 1)) {
          return false;
        }
      }
    }
    return true;
  };
  return walk(value, 0);
}

/** Replace every occurrence of a known secret in a message. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (typeof secret === "string" && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}

/** Redact credentials from an error while keeping its message readable. */
export function sanitizeError(error: unknown, secrets: readonly (string | undefined)[]): Error {
  const message = error instanceof Error ? error.message : String(error);
  const safe = redactSecrets(message, secrets);
  if (error instanceof Error && safe === message) {
    return error;
  }
  const wrapped = new Error(safe);
  if (error instanceof Error && error.name !== "") {
    wrapped.name = error.name;
  }
  return wrapped;
}
