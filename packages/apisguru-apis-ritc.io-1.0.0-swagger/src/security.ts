/**
 * Defensive primitives shared by the Ritc SDK client and its semantic MCP server.
 *
 * Every helper is pure, allocation-light and relies only on ECMAScript/Web
 * Standards so the SDK keeps its zero-runtime-dependency and sub-15 KB
 * gzipped guarantees.
 */

import { OPAQUE_SECRET_PATTERNS } from "./secret-patterns";

/** Longest path parameter value accepted (characters). */
export const MAX_PATH_PARAM_LENGTH = 512;

/** Largest number of `/`-separated segments a path parameter may expand to. */
export const MAX_PATH_SEGMENTS = 64;

/** Largest inbound JSON payload the MCP layer will inspect (approximate bytes). */
export const MAX_PAYLOAD_BYTES = 524_288;

/** Deepest inbound JSON nesting the MCP layer will inspect. */
export const MAX_PAYLOAD_DEPTH = 32;

/** Largest inbound JSON node count the MCP layer will inspect. */
export const MAX_PAYLOAD_NODES = 50_000;

/** Object keys that could reach a JavaScript object prototype. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const CONTROL_CHARS = /[\r\n\0]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const AUTH_SCHEME_PATTERNS: readonly RegExp[] = [
  /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi,
  /\bBasic\s+[A-Za-z0-9+/=]+/gi,
];
const SECRET_KEY_PATTERN = /\b(?:authorization|password|passwd|secret|token|api[_-]?key)\b\s*[:=]\s*[^\s,;"']+/gi;

/** Error raised when an input fails a defensive check. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

/**
 * Reject path parameter values that could escape the endpoint template.
 *
 * Values are decoded twice (catching double-encoded payloads) and inspected
 * for `..`/`.` segments, encoded separators and control characters. The
 * original value is returned so the caller still percent-encodes it.
 */
export function assertSafePathParam(name: string, value: string | number): string {
  const text = String(value);
  if (text.length === 0) {
    throw new SecurityError(`Empty path parameter: ${name}`);
  }
  if (text.length > MAX_PATH_PARAM_LENGTH) {
    throw new SecurityError(`Path parameter too long: ${name}`);
  }
  if (CONTROL_CHARS.test(text)) {
    throw new SecurityError(`Control character in path parameter: ${name}`);
  }
  let decoded = text;
  for (let round = 0; round < 2; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      throw new SecurityError(`Malformed percent-encoding in path parameter: ${name}`);
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  const segments = decoded.replace(/\\/g, "/").split("/");
  if (segments.length > MAX_PATH_SEGMENTS) {
    throw new SecurityError(`Too many segments in path parameter: ${name}`);
  }
  for (const segment of segments) {
    if (segment === "." || segment === "..") {
      throw new SecurityError(`Path traversal segment in path parameter: ${name}`);
    }
  }
  return text;
}

/** Reject query keys that are control characters or prototype accessors. */
export function assertSafeQueryKey(key: string): string {
  if (CONTROL_CHARS.test(key)) {
    throw new SecurityError(`Control character in query key: ${key}`);
  }
  if (FORBIDDEN_KEYS.has(key)) {
    throw new SecurityError(`Forbidden query key: ${key}`);
  }
  return key;
}

/** Reject query values carrying header/line separators. */
export function assertSafeQueryValue(key: string, value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new SecurityError(`Control character in query value: ${key}`);
  }
  return value;
}

/** Reject header names/values that would allow request splitting. */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new SecurityError(`Invalid header name: ${name}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new SecurityError(`Invalid CRLF sequence in header value: ${name}`);
  }
}

/** Mask known secrets and common credential shapes inside a log/error string. */
export function redactSecret(input: string, secrets: readonly string[] = []): string {
  let out = input;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  for (const pattern of AUTH_SCHEME_PATTERNS) {
    out = out.replace(pattern, "[redacted]");
  }
  for (const pattern of OPAQUE_SECRET_PATTERNS) {
    out = out.replace(pattern, "[redacted]");
  }
  return out.replace(SECRET_KEY_PATTERN, "[redacted]");
}

/**
 * Reject prototype-pollution keys, oversized payloads, deep nesting and
 * pathological node counts before any of them reach a Zod schema.
 */
export function assertSafeJson(value: unknown): void {
  if (value === undefined || value === null) {
    return;
  }
  const stack: Array<{ readonly value: unknown; readonly depth: number }> = [{ value, depth: 0 }];
  let nodes = 0;
  let bytes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      continue;
    }
    nodes += 1;
    if (nodes > MAX_PAYLOAD_NODES) {
      throw new SecurityError("Payload has too many nodes");
    }
    if (entry.depth > MAX_PAYLOAD_DEPTH) {
      throw new SecurityError("Payload nesting too deep");
    }
    const current = entry.value;
    if (typeof current === "string") {
      bytes += current.length;
    } else if (typeof current === "number" || typeof current === "boolean") {
      bytes += 8;
    } else if (Array.isArray(current)) {
      for (const item of current) {
        stack.push({ value: item, depth: entry.depth + 1 });
      }
    } else if (typeof current === "object" && current !== null) {
      for (const key of Object.keys(current)) {
        if (FORBIDDEN_KEYS.has(key)) {
          throw new SecurityError(`Prototype pollution key: ${key}`);
        }
        bytes += key.length;
        stack.push({ value: (current as Record<string, unknown>)[key], depth: entry.depth + 1 });
      }
    }
    if (bytes > MAX_PAYLOAD_BYTES) {
      throw new SecurityError("Payload too large");
    }
  }
}

/**
 * Collapse concurrent async work into a single in-flight operation.
 *
 * Used for credential refresh so a burst of 401 responses cannot start
 * overlapping refresh requests that race each other and leak stale tokens.
 */
export class SingleFlight<T> {
  private pending: Promise<T> | undefined;

  run(task: () => Promise<T>): Promise<T> {
    const existing = this.pending;
    if (existing !== undefined) {
      return existing;
    }
    const started = (async () => task())().finally(() => {
      this.pending = undefined;
    });
    this.pending = started;
    return started;
  }
}
