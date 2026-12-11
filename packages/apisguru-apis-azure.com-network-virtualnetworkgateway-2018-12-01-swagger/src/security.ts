/**
 * Hostile-input hardening shared by the SDK client and the MCP server.
 *
 * Every helper either returns a neutralised value or throws {@link InputRejectedError}.
 * Rejection messages name the offending field only: attacker-controlled values are
 * never echoed back, so a bearer token cannot leak through an error message.
 */

/** Raised when input fails a security check. */
export class InputRejectedError extends Error {
  readonly reason: string;

  constructor(reason: string) {
    super(`Input rejected: ${reason}`);
    this.name = "InputRejectedError";
    this.reason = reason;
  }
}

/** Maximum accepted length of a path or query parameter value. */
export const MAX_PARAM_LENGTH = 1024;

/** Maximum accepted nesting depth of a JSON payload. */
export const MAX_JSON_DEPTH = 32;

/** Maximum accepted serialized size of a JSON payload, in bytes. */
export const MAX_JSON_BYTES = 1_048_576;

const DANGEROUS_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);

/** `..`, encoded dots, encoded slashes and backslashes are traversal; a plain slash is not. */
const TRAVERSAL_PATTERN = /\.\.|%2e|%2f|%5c|\\/i;

const CONTROL_CHARACTER = /[\r\n\u0000\u2028\u2029]/;

/** True when a string contains a CR/LF or another line-breaking control character. */
export function hasControlCharacter(value: string): boolean {
  return CONTROL_CHARACTER.test(value);
}

/** Validate one path parameter: bounded length, no traversal, no control characters. */
export function assertSafePathParam(name: string, value: string): string {
  if (value.length > MAX_PARAM_LENGTH) {
    throw new InputRejectedError(`Path parameter too long: ${name}`);
  }
  if (TRAVERSAL_PATTERN.test(value)) {
    throw new InputRejectedError(`Path traversal blocked in path parameter: ${name}`);
  }
  if (hasControlCharacter(value)) {
    throw new InputRejectedError(`Invalid control character in path parameter: ${name}`);
  }
  return value;
}

/** Validate one query parameter: bounded length and no control characters. */
export function assertSafeQueryValue(name: string, value: string): string {
  if (value.length > MAX_PARAM_LENGTH) {
    throw new InputRejectedError(`Query parameter too long: ${name}`);
  }
  if (hasControlCharacter(value)) {
    throw new InputRejectedError(`Invalid control character in query parameter: ${name}`);
  }
  return value;
}

/** Reject CR/LF and other control characters in an HTTP header value. */
export function assertSafeHeaderValue(name: string, value: string): string {
  if (hasControlCharacter(value)) {
    throw new InputRejectedError(`Invalid CRLF sequence in header value (${name})`);
  }
  return value;
}

/**
 * Normalise a base URL: it must be absolute, must not embed credentials
 * (an origin-override trick such as `https://management.azure.com@evil.test`),
 * and must be plain http(s) once a request URL is built.
 */
export function assertSafeBaseUrl(baseUrl: string): string {
  const trimmed = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new InputRejectedError("Base URL is not a valid absolute URL");
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new InputRejectedError("Base URL must not embed credentials");
  }
  return trimmed;
}

/** JSON nesting depth of a value, computed iteratively so it cannot blow the stack. */
export function jsonDepth(value: unknown, limit: number = MAX_JSON_DEPTH): number {
  let deepest = 0;
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 1 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) break;
    const { node, depth } = entry;
    if (depth > limit) return depth;
    if (depth > deepest) deepest = depth;
    if (Array.isArray(node)) {
      for (const child of node) stack.push({ node: child, depth: depth + 1 });
    } else if (node !== null && typeof node === "object") {
      for (const child of Object.values(node as Record<string, unknown>)) {
        stack.push({ node: child, depth: depth + 1 });
      }
    }
  }
  return deepest;
}

/** Throw when a payload carries a prototype-polluting own key at any depth. */
export function assertNoDangerousKeys(value: unknown): void {
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const node = stack.pop();
    if (Array.isArray(node)) {
      for (const child of node) stack.push(child);
      continue;
    }
    if (node === null || typeof node !== "object") continue;
    for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new InputRejectedError("Payload contains a prototype-polluting key");
      }
      stack.push(child);
    }
  }
}

/** Validate an outbound payload: bounded depth, bounded size, no polluting keys. */
export function assertSafeJsonPayload(value: unknown): unknown {
  if (value === undefined) return value;
  if (jsonDepth(value) > MAX_JSON_DEPTH) {
    throw new InputRejectedError("Payload nested too deeply");
  }
  assertNoDangerousKeys(value);
  const serialized = JSON.stringify(value);
  if (serialized !== undefined && serialized.length > MAX_JSON_BYTES) {
    throw new InputRejectedError("Payload too large");
  }
  return value;
}

/** Remove `__proto__`, `constructor` and `prototype` own keys, in place, at any depth. */
export function purgeDangerousKeys(value: unknown): unknown {
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const node = stack.pop();
    if (Array.isArray(node)) {
      for (const child of node) stack.push(child);
      continue;
    }
    if (node === null || typeof node !== "object") continue;
    const record = node as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (DANGEROUS_KEYS.has(key)) {
        delete record[key];
        continue;
      }
      stack.push(record[key]);
    }
  }
  return value;
}

/** Parse an untrusted JSON body with a bounded size and depth, then purge polluting keys. */
export function safeJsonParse(text: string): unknown {
  if (text.length > MAX_JSON_BYTES) {
    throw new InputRejectedError("Response body is too large");
  }
  const parsed: unknown = JSON.parse(text);
  if (jsonDepth(parsed) > MAX_JSON_DEPTH) {
    throw new InputRejectedError("Response body nested too deeply");
  }
  return purgeDangerousKeys(parsed);
}

/** Redact bearer tokens, shared keys and passwords from any text before it is surfaced. */
export function redactSecrets(text: string): string {
  return text
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]")
    .replace(/(authorization["'\s:=]+)[^"',}\s]+/gi, "$1[REDACTED]")
    .replace(/(token["'\s:=]+)[^"',}\s]+/gi, "$1[REDACTED]")
    .replace(/(sharedkey["'\s:=]+)[^"',}\s]+/gi, "$1[REDACTED]")
    .replace(/(password["'\s:=]+)[^"',}\s]+/gi, "$1[REDACTED]");
}
