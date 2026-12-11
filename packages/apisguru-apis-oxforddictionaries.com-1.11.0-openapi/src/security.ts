/**
 * Hardening primitives shared by the SDK client, the MCP server and the OAuth
 * helper: origin pinning, path/header/query sanitisation, secret redaction and
 * bounded-input walking for hostile payloads.
 */

/** Keys that would pollute a prototype if they were copied into a plain object. */
const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Refuse a parameter name that could rewrite an object prototype. */
export function assertSafeKey(key: string): void {
  if (DANGEROUS_KEYS.has(key)) {
    throw new Error(`Unsafe parameter name: ${key}`);
  }
}

/** C0/C1 control characters, including CR and LF. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Path separators or a parent-directory hop. */
const PATH_BREAKOUT = /[/\\]|\.\./;

/** Upper bound of a single path parameter. */
export const MAX_PATH_PARAM_LENGTH = 512;

/** Upper bound of a single query value. */
export const MAX_QUERY_VALUE_LENGTH = 2048;

/** How many times a path parameter is decoded while looking for escapes. */
const DECODE_ROUNDS = 4;

function decodeVariants(raw: string, rounds: number): readonly string[] {
  const variants: string[] = [raw];
  let current = raw;
  for (let index = 0; index < rounds; index += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return variants;
    }
    if (next === current) {
      return variants;
    }
    variants.push(next);
    current = next;
  }
  return variants;
}

/**
 * Encode one path parameter, refusing every traversal or encoding escape hatch
 * (`../`, `/`, `\`, `%2e%2e`, `%252e`, null bytes, ...) before it reaches a URL.
 */
export function encodePathValue(value: string | number): string {
  const raw = String(value).trim();
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error("Path parameter too long");
  }
  for (const variant of decodeVariants(raw, DECODE_ROUNDS)) {
    if (PATH_BREAKOUT.test(variant) || CONTROL_CHARS.test(variant)) {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
  }
  return encodeURIComponent(raw).replace(/%3B/gi, ";").replace(/%3D/gi, "=").replace(/%2C/gi, ",");
}

/** RFC 7230 token, the only shape a header name may take. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Reject header names that could smuggle a second header line. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject header values containing CR, LF or any other control character. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Append query parameters to a URL, refusing unsafe names and hostile values. */
export function appendQuery(url: URL, query: Readonly<Record<string, QueryValue>>): void {
  for (const [key, value] of Object.entries(query)) {
    assertSafeKey(key);
    if (value === undefined || value === null || value === "") {
      continue;
    }
    const text = String(value);
    if (text.length > MAX_QUERY_VALUE_LENGTH) {
      throw new Error("Query parameter value too long");
    }
    if (CONTROL_CHARS.test(text)) {
      throw new Error("Control character in query parameter value");
    }
    url.searchParams.set(key, text);
  }
}

/** Pin the base URL to a plain http(s) origin without embedded credentials. */
export function assertSafeBaseUrl(base: URL): void {
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username !== "" || base.password !== "") {
    throw new Error("baseUrl must not embed credentials");
  }
}

/** Replace every known secret in a message with a constant marker. */
export function redact(text: string, secrets: readonly (string | undefined)[]): string {
  let out = text;
  for (const secret of secrets) {
    if (typeof secret === "string" && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}

/** Redact secrets, strip control characters and cap the length of a log line. */
export function scrubMessage(text: string, secrets: readonly (string | undefined)[]): string {
  return redact(text, secrets)
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .slice(0, 400);
}

/** Maximum nesting depth accepted from an MCP caller. */
export const MAX_INPUT_DEPTH = 8;

/** Maximum number of values accepted from an MCP caller. */
export const MAX_INPUT_NODES = 2000;

/** Maximum length of a single MCP input string. */
export const MAX_INPUT_STRING = 1024;

/**
 * Walk an untrusted input iteratively (never recursively, so a deeply nested
 * payload cannot blow the stack) and refuse oversized, over-nested or
 * prototype-polluting structures before any schema sees them.
 */
export function assertBoundedInput(input: unknown): void {
  const stack: { value: unknown; depth: number }[] = [{ value: input, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) {
      return;
    }
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      throw new Error("Input exceeds the maximum number of values");
    }
    if (item.depth > MAX_INPUT_DEPTH) {
      throw new Error("Input exceeds the maximum nesting depth");
    }
    const value = item.value;
    if (typeof value === "string") {
      if (value.length > MAX_INPUT_STRING) {
        throw new Error("Input string exceeds the maximum length");
      }
    } else if (Array.isArray(value)) {
      for (const child of value) {
        stack.push({ value: child, depth: item.depth + 1 });
      }
    } else if (value !== null && typeof value === "object") {
      const record = value as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        assertSafeKey(key);
        stack.push({ value: record[key], depth: item.depth + 1 });
      }
    }
  }
}

/** Only printable ASCII may appear inside an Authorization header. */
const TOKEN_PATTERN = /^[\x21-\x7e]+$/;

/** Upper bound of a bearer token. */
export const MAX_TOKEN_LENGTH = 4096;

/** Refuse an empty, oversized or header-injecting access token. */
export function sanitizeAccessToken(token: string): string {
  if (token.length === 0 || token.length > MAX_TOKEN_LENGTH || !TOKEN_PATTERN.test(token)) {
    throw new Error("Malformed access token");
  }
  return token;
}
