/**
 * Hostile-input guards shared by the SDK client and the MCP server.
 * Every guard refuses the attack by throwing `GuardError`; no guard ever
 * echoes a credential back into its message.
 */

export class GuardError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GuardError";
  }
}

export const MAX_PATH_PARAM_LENGTH = 512;
export const MAX_QUERY_KEY_LENGTH = 128;
export const MAX_QUERY_VALUE_LENGTH = 2048;
export const MAX_HEADER_VALUE_LENGTH = 1024;
export const MAX_TEXT_LENGTH = 8192;
export const MAX_DEPTH = 12;
export const MAX_NODES = 5000;
export const MAX_ARRAY_ITEMS = 256;

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set([
  "__proto__",
  "prototype",
  "constructor",
]);

const FORBIDDEN_HEADERS: ReadonlySet<string> = new Set([
  "host",
  "content-length",
  "transfer-encoding",
  "connection",
  "upgrade",
  "te",
  "trailer",
  "expect",
  "proxy-authorization",
  "proxy-connection",
]);

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME_PATTERN = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const DANGEROUS_PATH = /(?:\.\.|[\/\\]|[\u0000-\u001f\u007f])/;
const TOKEN_PATTERN = /(bearer\s+)[A-Za-z0-9._~+/=-]+/gi;

/** Repeatedly percent-decodes a value so double/triple encoding cannot hide an attack. */
export const fullyDecode = (value: string, passes = 3): string => {
  let current = value;
  for (let index = 0; index < passes; index += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) return current;
    current = next;
  }
  return current;
};

export const isUnsafePathValue = (value: string): boolean =>
  value.length === 0 ||
  value.length > MAX_PATH_PARAM_LENGTH ||
  DANGEROUS_PATH.test(fullyDecode(value));

/** Encodes one path parameter, refusing traversal, encoded slashes and control chars. */
export const encodePathParam = (key: string, value: string): string => {
  if (typeof value !== "string") {
    throw new GuardError(`Path parameter "${key}" must be a string`);
  }
  if (isUnsafePathValue(value)) {
    throw new GuardError(`Unsafe path parameter "${key}" rejected`);
  }
  return encodeURIComponent(value);
};

export const assertSafeKey = (key: string): string => {
  if (key.length === 0 || key.length > MAX_QUERY_KEY_LENGTH) {
    throw new GuardError("Parameter name rejected: invalid length");
  }
  if (FORBIDDEN_KEYS.has(key)) {
    throw new GuardError(`Parameter name "${key}" rejected: reserved property`);
  }
  if (CONTROL_CHARS.test(key)) {
    throw new GuardError("Parameter name rejected: control characters");
  }
  return key;
};

export const assertSafeQueryValue = (key: string, value: string): string => {
  assertSafeKey(key);
  if (value.length > MAX_QUERY_VALUE_LENGTH) {
    throw new GuardError(`Query value for "${key}" rejected: too long`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new GuardError(`Query value for "${key}" rejected: control characters`);
  }
  return value;
};

export const assertSafeHeaderName = (name: string): string => {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new GuardError(`Header name rejected: "${name.replace(CONTROL_CHARS, "?")}"`);
  }
  if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new GuardError(`Header name "${name}" rejected: reserved transport header`);
  }
  return name;
};

export const assertSafeHeaderValue = (name: string, value: string): string => {
  if (value.length > MAX_HEADER_VALUE_LENGTH) {
    throw new GuardError(`Header "${name}" rejected: value too long`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new GuardError(`Header "${name}" rejected: control characters`);
  }
  return value;
};

/** Validates and normalises a base URL so a caller cannot smuggle in another origin. */
export const assertSafeBaseUrl = (raw: string): string => {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new GuardError("Base URL rejected: not an absolute URL");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new GuardError(`Base URL rejected: unsupported protocol "${parsed.protocol}"`);
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new GuardError("Base URL rejected: embedded credentials");
  }
  if (parsed.hostname.length === 0 || CONTROL_CHARS.test(parsed.hostname)) {
    throw new GuardError("Base URL rejected: invalid host");
  }
  const path = parsed.pathname.replace(/\/+$/, "");
  return `${parsed.origin}${path}`;
};

/** Bounded structural walk that refuses prototype-pollution keys and denial-of-service shapes. */
export const assertSafePayload = (value: unknown): unknown => {
  let nodes = 0;
  const walk = (current: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_NODES) throw new GuardError("Payload rejected: too many nodes");
    if (depth > MAX_DEPTH) throw new GuardError("Payload rejected: nesting too deep");
    if (current === undefined || current === null) return;
    if (typeof current === "string") {
      if (current.length > MAX_TEXT_LENGTH) throw new GuardError("Payload rejected: string too long");
      return;
    }
    if (typeof current === "number" || typeof current === "boolean") return;
    if (typeof current !== "object") {
      throw new GuardError(`Payload rejected: unsupported value of type ${typeof current}`);
    }
    if (Array.isArray(current)) {
      if (current.length > MAX_ARRAY_ITEMS * MAX_ARRAY_ITEMS) {
        throw new GuardError("Payload rejected: array too large");
      }
      for (const item of current) walk(item, depth + 1);
      return;
    }
    const record = current as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      assertSafeKey(key);
      walk(record[key], depth + 1);
    }
  };
  walk(value, 0);
  return value;
};

/** Removes bearer credentials and any known secret from free-form error text. */
export const redactSecrets = (text: string, secret?: string): string => {
  let out = text.replace(TOKEN_PATTERN, "$1[redacted]");
  if (secret !== undefined && secret.length >= 4) {
    out = out.split(secret).join("[redacted]");
  }
  return out;
};
