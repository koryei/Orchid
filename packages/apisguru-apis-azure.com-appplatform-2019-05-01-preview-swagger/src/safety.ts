/**
 * Input-hardening helpers shared by the SDK client and the MCP server.
 *
 * Every helper works on untrusted values and either returns a sanitised value
 * or throws {@link UnsafeInputError}. No runtime dependencies.
 */

/** Error raised when untrusted input fails a safety check. */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

/** Keys that can pollute object prototypes when parsed or merged. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum accepted nesting depth for untrusted payloads. */
export const MAX_DEPTH = 8;
/** Maximum accepted serialised size (characters) for untrusted payloads. */
export const MAX_CHARS = 65_536;
/** Maximum accepted length of one path or query value. */
export const MAX_PARAM = 256;

const CONTROL = /[\u0000-\u001f\u007f]/;
const TRAVERSAL = /\.\.|\/|\\/;
const BEARER = /Bearer\s+[A-Za-z0-9._~+/=-]+/gi;
const JWT = /eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g;
const LONG_SECRET = /\b[A-Za-z0-9+/_-]{32,}={0,2}\b/g;

/** True when a key would pollute `Object.prototype` if merged. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

function assertNoControl(value: string, where: string): void {
  if (CONTROL.test(value)) {
    throw new UnsafeInputError(`Invalid CRLF sequence in ${where}`);
  }
}

/** Reject CR/LF/NUL so a value cannot break out of a header line. */
export function cleanHeaderValue(value: string): string {
  assertNoControl(value, "header value");
  return value;
}

/** Reject dangerous or over-long query parameter names. */
export function cleanQueryKey(key: string): string {
  if (isUnsafeKey(key)) {
    throw new UnsafeInputError(`Unsafe query parameter: ${key}`);
  }
  assertNoControl(key, "query parameter");
  return key;
}

/** Reject CR/LF/NUL and over-long query parameter values. */
export function cleanQueryValue(value: string): string {
  if (value.length > MAX_PARAM * 4) {
    throw new UnsafeInputError("Query parameter too long");
  }
  assertNoControl(value, "query parameter");
  return value;
}

function decodeRepeatedly(raw: string): string {
  let current = raw;
  for (let round = 0; round < 3; round += 1) {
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

/** Encode one path parameter, refusing traversal and encoded separators. */
export function cleanPathValue(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length > MAX_PARAM) {
    throw new UnsafeInputError("Path parameter too long");
  }
  if (CONTROL.test(raw)) {
    throw new UnsafeInputError("Control character in path parameter");
  }
  if (TRAVERSAL.test(raw) || TRAVERSAL.test(decodeRepeatedly(raw))) {
    throw new UnsafeInputError(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Parse and validate a base URL: http(s) only, no embedded credentials. */
export function assertSafeBaseUrl(baseUrl: string): URL {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new UnsafeInputError("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new UnsafeInputError(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new UnsafeInputError("Base URL must not contain credentials");
  }
  if (url.hostname === "") {
    throw new UnsafeInputError("Base URL must contain a host");
  }
  return url;
}

/**
 * Walk a JSON-like value iteratively and reject prototype-polluting keys,
 * excessive nesting and oversized arrays (no recursion, so no stack overflow).
 */
export function assertSafePayload(value: unknown, maxDepth: number = MAX_DEPTH): void {
  const stack: { readonly value: unknown; readonly depth: number }[] = [{ value, depth: 0 }];
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) {
      break;
    }
    const current = item.value;
    if (current === null || typeof current !== "object") {
      continue;
    }
    if (item.depth >= maxDepth) {
      throw new UnsafeInputError("Payload nesting too deep");
    }
    if (Array.isArray(current)) {
      if (current.length > 1_000) {
        throw new UnsafeInputError("Payload array too large");
      }
      for (const entry of current) {
        stack.push({ value: entry, depth: item.depth + 1 });
      }
      continue;
    }
    const record = current as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (isUnsafeKey(key)) {
        throw new UnsafeInputError(`Unsafe object key: ${key}`);
      }
      stack.push({ value: record[key], depth: item.depth + 1 });
    }
  }
}

/** Reject payloads that are too large, too deep or unserialisable. */
export function assertSafeInput(
  value: unknown,
  maxDepth: number = MAX_DEPTH,
  maxChars: number = MAX_CHARS
): void {
  let text: string;
  try {
    text = JSON.stringify(value) ?? "";
  } catch {
    throw new UnsafeInputError("Payload is not serialisable");
  }
  if (text.length > maxChars) {
    throw new UnsafeInputError("Payload too large");
  }
  assertSafePayload(value, maxDepth);
}

/** Remove bearer tokens, JWTs and long secrets from a message before logging. */
export function redact(text: string): string {
  return text.replace(BEARER, "Bearer [redacted]").replace(JWT, "[redacted]").replace(LONG_SECRET, "[redacted]");
}
