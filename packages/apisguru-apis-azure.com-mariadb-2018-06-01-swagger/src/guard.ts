/**
 * Hardening helpers shared by the SDK client and the semantic MCP server:
 * path-segment validation, header validation, prototype-pollution-safe body
 * sanitising, bounded JSON inspection and secret redaction.
 */

/** Object keys that can pollute a prototype when copied verbatim. */
export const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** A path segment that the URL parser collapses as `.` or `..`. */
const DOT_SEGMENT = /^(?:\.|%2e){1,2}$/i;

const MAX_SEGMENT = 1024;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

const MAX_BODY_DEPTH = 32;
const MAX_BODY_KEYS = 1024;
const MAX_BODY_CHARS = 65536;

/** True when a path segment would be normalised away as a dot segment. */
export function isDotSegment(segment: string): boolean {
  return DOT_SEGMENT.test(segment);
}

/** Encode one path parameter and refuse values that could escape the template. */
export function pathSegment(raw: string, key: string): string {
  if (raw.length > MAX_SEGMENT) {
    throw new Error(`Path parameter too long: ${key}`);
  }
  const encoded = encodeURIComponent(raw);
  if (DOT_SEGMENT.test(raw) || DOT_SEGMENT.test(encoded)) {
    throw new Error(`Path traversal rejected in parameter: ${key}`);
  }
  return encoded;
}

/** Read an own property only, never a value inherited through the prototype chain. */
export function own(values: object, key: string): unknown {
  return Object.prototype.hasOwnProperty.call(values, key)
    ? (values as Record<string, unknown>)[key]
    : undefined;
}

/** Validate a header name/value pair before it reaches `Headers`. */
export function headerPair(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  if (/[\r\n\0]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
}

/** Deep copy of a request body that drops prototype-polluting keys. */
export function sanitizeBody(value: unknown, depth = 0): unknown {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Request body nested too deeply");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeBody(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (!UNSAFE_KEYS.has(key)) {
        out[key] = sanitizeBody(entry, depth + 1);
      }
    }
    return out;
  }
  return value;
}

/** Remove bearer tokens, token-ish query values and a known secret from a message. */
export function redactSecrets(message: string, secret?: string): string {
  let out = message.replace(/Bearer\s+[A-Za-z0-9._~+/-]+/gi, "Bearer [redacted]");
  out = out.replace(/((?:access_token|refresh_token|id_token|token|sig|key|secret)=)[^&\s"']+/gi, "$1[redacted]");
  if (secret !== undefined && secret.length >= 4) {
    out = out.split(secret).join("[redacted]");
  }
  return out;
}

/**
 * First problem found in a candidate JSON body, or `null` when it is
 * acceptable: unsafe keys, excessive depth, key count or payload size.
 */
export function bodyProblem(
  value: unknown,
  depth = 0,
  budget: { keys: number; chars: number } = { keys: 0, chars: 0 }
): string | null {
  if (depth > MAX_BODY_DEPTH) {
    return "body nested too deeply";
  }
  if (typeof value === "string") {
    budget.chars += value.length;
    return budget.chars > MAX_BODY_CHARS ? "body payload too large" : null;
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      const problem = bodyProblem(entry, depth + 1, budget);
      if (problem !== null) {
        return problem;
      }
    }
    return null;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (UNSAFE_KEYS.has(key)) {
        return `prototype-polluting key rejected: ${key}`;
      }
      budget.keys += 1;
      if (budget.keys > MAX_BODY_KEYS) {
        return "body has too many keys";
      }
      const problem = bodyProblem(entry, depth + 1, budget);
      if (problem !== null) {
        return problem;
      }
    }
  }
  return null;
}
