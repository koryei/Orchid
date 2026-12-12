/**
 * Defensive helpers shared by the Super SIM SDK client and MCP server.
 *
 * Every helper is pure and dependency-free so the zero-dependency client,
 * the semantic MCP layer and the red-team suite can all reuse them.
 */

/** Keys that could mutate an object prototype when assigned. */
const UNSAFE: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** C0/C1 control characters, rejected in headers, paths and MCP strings. */
export const CONTROL = /[\u0000-\u001f\u007f]/;

/** RFC 7230 token grammar for HTTP header names. */
export const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** Marker substituted for a leaked secret. */
export const MARK = "[REDACTED]";

const MAX_DEPTH = 12;
const MAX_WAIT = 2_000;

/** Reject keys that could mutate object prototypes. */
export function assertSafeKey(key: string): void {
  if (UNSAFE.has(key)) {
    throw new Error(`Prototype pollution blocked: ${key}`);
  }
}

/** Copy safe entries of a record into a prototype-free container. */
export function safeRecord<T>(source: Record<string, T>): Record<string, T> {
  const out = Object.create(null) as Record<string, T>;
  for (const [key, value] of Object.entries(source)) {
    if (!UNSAFE.has(key)) {
      out[key] = value;
    }
  }
  return out;
}

/** Replace any known secret with a fixed marker before it reaches a message. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 3) {
      out = out.split(secret).join(MARK);
    }
  }
  return out;
}

/** Recursively redact secrets from an arbitrary parsed response body. */
export function redactValue(
  value: unknown,
  secrets: readonly (string | undefined)[],
  depth = 0
): unknown {
  if (typeof value === "string") {
    return redactSecrets(value, secrets);
  }
  if (value === null || typeof value !== "object" || depth > MAX_DEPTH) {
    return value;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    record[key] = redactValue(record[key], secrets, depth + 1);
  }
  return value;
}

/** Reject header values carrying CRLF or other control characters. */
export function headerValue(value: string): string {
  if (CONTROL.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Base64-encode a UTF-8 string without Node-only globals. */
export function base64(input: string): string {
  return btoa(String.fromCharCode(...new TextEncoder().encode(input)));
}

/** Milliseconds requested by a `Retry-After` header, or 0 when absent/invalid. */
export function retryAfterMs(response: Response): number {
  const header = response.headers.get("Retry-After");
  if (header === null) {
    return 0;
  }
  if (/^\d+(?:\.\d+)?$/.test(header.trim())) {
    return Math.min(Number(header) * 1000, MAX_WAIT);
  }
  const date = Date.parse(header);
  if (Number.isNaN(date)) {
    return 0;
  }
  return Math.min(Math.max(date - Date.now(), 0), MAX_WAIT);
}
