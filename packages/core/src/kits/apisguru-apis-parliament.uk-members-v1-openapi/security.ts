/**
 * Hardening primitives of the UK Parliament Members SDK: secret redaction,
 * header sanitising, prototype-pollution stripping and path/query encoding.
 */

const REDACTED = "[REDACTED]";
const MAX_PATH_LENGTH = 512;
const FORBIDDEN = ["__proto__", "prototype", "constructor"];
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const SECRET_KEY = /(?:authorization|api[-_]?key|access[-_]?token|refresh[-_]?token|token|secret|password|cookie)/i;
const BEARER = /\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{4,}/gi;
const CONTROL = /[\u0000-\u001f\u007f]/;

/** True for keys that would pollute an object prototype. */
export function forbiddenKey(key: string): boolean {
  return FORBIDDEN.includes(key.toLowerCase());
}

/** True when `value` carries a control character (CRLF, NUL and so on). */
export function hasControl(value: string): boolean {
  return CONTROL.test(value);
}

/** Replace every known secret (and any bearer credential) inside `text`. */
export function redactSecrets(text: string, secrets: readonly string[] = []): string {
  let output = text;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      output = output.split(secret).join(REDACTED);
    }
  }
  return output.replace(BEARER, (match) => `${match.split(/\s/)[0] ?? "Bearer"} ${REDACTED}`);
}

/** Redact secrets from a parsed JSON value, key by key. */
export function redactValue(value: unknown, secrets: readonly string[], depth = 0): unknown {
  if (depth > 8) {
    return REDACTED;
  }
  if (typeof value === "string") {
    return redactSecrets(value, secrets);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => redactValue(entry, secrets, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (!forbiddenKey(key)) {
        output[key] = SECRET_KEY.test(key) ? REDACTED : redactValue(entry, secrets, depth + 1);
      }
    }
    return output;
  }
  return value;
}

/** Drop `__proto__`, `constructor` and `prototype` keys from parsed JSON. */
export function stripDangerousKeys(value: unknown, depth = 0): unknown {
  if (depth > 32) {
    return undefined;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => stripDangerousKeys(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (!forbiddenKey(key)) {
        output[key] = stripDangerousKeys(entry, depth + 1);
      }
    }
    return output;
  }
  return value;
}

/** Validate a header name and value, rejecting CRLF and control characters. */
export function sanitizeHeader(name: string, value: string): [string, string] {
  if (!HEADER_NAME.test(name) || forbiddenKey(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (hasControl(value)) {
    throw new Error(`Invalid control character in header ${name}`);
  }
  return [name, value];
}

/** Serialise a path or query value (dates become ISO-8601 strings). */
export function text(value: unknown): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

/** Decode percent-encoding up to three layers to inspect the real payload. */
function decodeLayers(input: string): string {
  let current = input;
  for (let layer = 0; layer < 3; layer += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/** Encode a path parameter, rejecting traversal and control characters. */
export function pathParam(value: unknown): string {
  const raw = text(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.length > MAX_PATH_LENGTH) {
    throw new Error("Path parameter too long");
  }
  const decoded = decodeLayers(raw);
  if (/[/\\]/.test(decoded) || hasControl(decoded) || decoded.includes("..")) {
    throw new Error("Invalid path parameter");
  }
  return encodeURIComponent(raw);
}

/** Substitute `{placeholder}` segments of a path template with encoded values. */
export function fillPath(template: string, values: Record<string, unknown>): string {
  return template.replace(/\{([^}]*)\}/g, (_match, name: string) => {
    const value = values[name];
    if (value === undefined) {
      throw new Error("Missing path parameter");
    }
    return pathParam(value);
  });
}

/** Validate a query key so it cannot pollute a prototype or inject headers. */
export function queryKey(key: string): string {
  if (key.length === 0 || key.length > 128) {
    throw new Error("Invalid query parameter name");
  }
  if (forbiddenKey(key) || hasControl(key) || /[&=#?]/.test(key)) {
    throw new Error(`Forbidden query parameter name: ${key.slice(0, 32)}`);
  }
  return key;
}

/** Serialise a scalar query value, rejecting control characters. */
export function scalar(value: unknown): string {
  const raw = text(value);
  if (hasControl(raw)) {
    throw new Error("Invalid control character in query value");
  }
  return raw;
}

/** Names of the parameters that carry a credential, used for redaction. */
export const SECRET_HEADER_KEY = SECRET_KEY;
