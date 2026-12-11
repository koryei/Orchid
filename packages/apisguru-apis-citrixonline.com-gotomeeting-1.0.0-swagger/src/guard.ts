/**
 * Input-hardening helpers used by the SDK client (and, through it, the MCP
 * server). Every helper fails closed: hostile input throws instead of being
 * silently forwarded to the network layer.
 */

const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const MAX_PAYLOAD_DEPTH = 32;
const MAX_QUERY_VALUE_LENGTH = 2048;

/** True for keys that can rewrite an object prototype. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

/** Validate a header name and value, refusing CRLF / control-character injection. */
export function sanitizeHeader(name: string, value: string): readonly [string, string] {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return [name, value];
}

/** Validate a path parameter, refusing traversal sequences (raw or percent-encoded). */
export function sanitizePathValue(key: string, raw: string): string {
  if (CONTROL_CHARS.test(raw) || /[\\/]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  if (CONTROL_CHARS.test(decoded) || /[\\/]/.test(decoded) || decoded.includes("..") || decoded.startsWith(".")) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
  return encodeURIComponent(raw);
}

/** Validate a query value, refusing oversized payloads. */
export function sanitizeQueryValue(key: string, value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Unsafe query parameter: ${key}`);
  }
  if (value.length > MAX_QUERY_VALUE_LENGTH) {
    throw new Error(`Query parameter too long: ${key}`);
  }
  return value;
}

/** Deep-copy a JSON payload while dropping prototype-polluting keys and bounding depth. */
export function sanitizePayload(value: unknown, depth = 0): unknown {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload exceeds the maximum nesting depth");
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizePayload(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (DANGEROUS_KEYS.has(key)) {
        continue;
      }
      clean[key] = sanitizePayload(item, depth + 1);
    }
    return clean;
  }
  return value;
}

/** Replace every occurrence of a secret in a message. */
export function maskSecret(text: string, secret: string | undefined): string {
  if (secret === undefined || secret.length === 0) {
    return text;
  }
  return text.split(secret).join("[redacted]");
}

/** Return an error whose message cannot leak the given secret. */
export function maskError(error: unknown, secret: string | undefined): unknown {
  if (secret === undefined || !(error instanceof Error) || !error.message.includes(secret)) {
    return error;
  }
  return new Error(maskSecret(error.message, secret));
}
