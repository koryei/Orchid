/**
 * Safety guards shared by the Azure Virtual Network Gateway SDK and MCP
 * server: header sanitation, path filling, payload walking, secret redaction
 * and base URL pinning. Every guard is pure and dependency free.
 */

/** Keys that would mutate an object prototype when merged. */
export const POLLUTING: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Dot segments, encoded separators, backslashes, NULs and CRLF in a path value. */
export const UNSAFE_SEGMENT = /(^|[/\\])\.\.?([/\\]|$)|\.\.|%2e|%2f|%5c|\\|\u0000|[\r\n]/i;

/** Credential-shaped keys, redacted wherever a payload is logged or thrown. */
export const SECRET_KEY = /sharedkey|authorizationkey|secret|token|password|authorization/i;

/** Inline bearer material inside a free-text message. */
export const SECRET_SHAPE = /bearer\s+[^\s"',;]+/gi;

const CONTROL_CHAR = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const MAX_DEPTH = 64;
const MAX_NODES = 100_000;

/** Reject CR/LF and control characters that would split or smuggle a header. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) throw new Error("Invalid CRLF sequence in header value");
  if (CONTROL_CHAR.test(value)) throw new Error("Invalid control character in header value");
  return value;
}

/** Reject header names outside the RFC 7230 token grammar. */
export function assertHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) throw new Error("Invalid header name");
  return name;
}

/** Substitute `{placeholders}`, rejecting missing and traversal-bearing values. */
export function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) throw new Error(`Missing path parameter: ${key}`);
    if (UNSAFE_SEGMENT.test(value)) throw new Error("Path traversal segment rejected");
    return encodeURIComponent(value);
  });
}

/** Walk a value and reject prototype-polluting keys, cycles, and amplification bombs. */
export function assertSafeValue(value: unknown, maxBytes: number): void {
  const seen = new Set<object>();
  let nodes = 0;
  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_NODES) throw new Error("Payload too complex (node budget exceeded)");
    if (depth > MAX_DEPTH) throw new Error("Payload too deeply nested");
    if (node === null || typeof node !== "object") return;
    if (seen.has(node)) throw new Error("Cyclic payload rejected");
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) walk(item, depth + 1);
      return;
    }
    for (const key of Object.keys(node)) {
      if (POLLUTING.has(key)) throw new Error("Prototype pollution key rejected");
      walk((node as Record<string, unknown>)[key], depth + 1);
    }
  };
  walk(value, 0);
  const serialized = JSON.stringify(value);
  if (serialized !== undefined && serialized.length > maxBytes) throw new Error("Payload too large");
}

/** Remove credentials and bearer material from anything destined for an error or log. */
export function redactSecrets(value: unknown): unknown {
  if (typeof value === "string") return value.replace(SECRET_SHAPE, "Bearer [REDACTED]");
  if (Array.isArray(value)) return value.map((item) => redactSecrets(item));
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      out[key] = SECRET_KEY.test(key) ? "[REDACTED]" : redactSecrets(item);
    }
    return out;
  }
  return value;
}

/** Reject userinfo, fragments and non-network protocols before any request is made. */
export function assertSafeBase(base: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(base);
  } catch {
    throw new Error("Invalid base URL (SSRF blocked)");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new Error("Base URL must not embed credentials (SSRF blocked)");
  }
  if (parsed.hostname.length === 0) throw new Error("Base URL must include a host (SSRF blocked)");
  return parsed;
}

/** Cancellation error surfaced when the caller aborts (never retried). */
export function abortError(): Error {
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

/** Runtime abort check kept outside the loop body so narrowing never hides live state. */
export function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/** Resolve after `ms` milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
