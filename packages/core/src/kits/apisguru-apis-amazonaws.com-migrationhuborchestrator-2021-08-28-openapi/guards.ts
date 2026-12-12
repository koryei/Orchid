/**
 * Hostile-input guards for the AWS Migration Hub Orchestrator kit.
 *
 * Origin locking, header validation, bounded JSON parsing, prototype-safe
 * copies, path-segment encoding and secret redaction live here so every
 * package surface (SDK, MCP server, tests) shares one hardened implementation.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** A path segment that the URL parser would treat as a dot segment. */
const DOT_SEGMENT = /^(?:\.|%2e){1,2}$/i;
/** Control characters that could split a header or a request line. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
/** RFC 7230 token characters allowed in a header name. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
/** Control characters forbidden in a header value (horizontal tab allowed). */
const HEADER_VALUE = /[\u0000-\u0008\u000a-\u001f\u007f]/;
/** Keys that can mutate an object prototype when merged into plain objects. */
const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum accepted response body size, in characters. */
export const MAX_RESPONSE_CHARS = 4_194_304;

/** Rejects control characters that could split a header or a request line. */
export function assertNoControlChars(value: string, label: string): void {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`${label} contains control characters`);
  }
}

/**
 * Validates a configured base URL: only plain `http(s)` origins with no
 * embedded credentials, query, fragment or path are accepted.
 *
 * @throws Error when the base URL could route requests somewhere unexpected.
 */
export function assertSafeOrigin(baseUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported base URL protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  if (parsed.search !== "" || parsed.hash !== "") {
    throw new Error("Base URL must not contain a query or fragment");
  }
  return parsed;
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * backslash-smuggled, control-character or dot-segment paths that would
 * escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = assertSafeOrigin(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  assertNoControlChars(relative, "Request path");
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (relative.split("/").some((part) => DOT_SEGMENT.test(part))) {
    throw new Error("Refusing to send a request with a dot-segment path");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/** Query parameter values accepted by {@link appendQuery}. */
export type QueryValue = string | number | readonly string[] | undefined;

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped; array values are repeated per item.
 */
export function appendQuery<T extends object>(path: string, params: T): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params) as Array<[string, QueryValue]>) {
    if (value === undefined || value === "") continue;
    if (typeof value === "object") {
      for (const item of value) search.append(key, item);
    } else {
      search.append(key, String(value));
    }
  }
  const qs = search.toString();
  if (qs.length === 0) return path;
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  return `${head}${head.includes("?") ? "&" : "?"}${qs}${tail}`;
}

/** Drops any `#fragment` marker from a templated spec path. */
export function stripFragment(path: string): string {
  const hashAt = path.indexOf("#");
  return hashAt < 0 ? path : path.slice(0, hashAt);
}

/** Validates a header name. @throws Error when it is not a legal token. */
export function assertSafeHeaderName(name: string): void {
  if (name.length === 0 || name.length > 128 || !HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
}

/**
 * Validates a header value: no CR, LF, NUL or other control characters
 * (except horizontal tab), and a bounded length.
 *
 * @throws Error when the value could inject a second header or request line.
 */
export function assertSafeHeaderValue(value: string): void {
  if (value.length > 8192) throw new Error("Header value is too long");
  if (HEADER_VALUE.test(value)) throw new Error("Header value contains control characters");
}

/** Validates one header pair. */
export function assertSafeHeader(name: string, value: string): void {
  assertSafeHeaderName(name);
  assertSafeHeaderValue(value);
}

/** Returns true when `key` is a prototype-pollution vector. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

/** Default maximum nesting depth of an inbound payload. */
export const DEFAULT_MAX_DEPTH = 32;
/** Default maximum number of values in an inbound payload. */
export const DEFAULT_MAX_NODES = 20_000;
/** Default maximum serialized size of an inbound payload, in bytes. */
export const DEFAULT_MAX_BYTES = 1_048_576;
/** Default maximum length of a single string value. */
export const DEFAULT_MAX_STRING = 65_536;

/** Optional overrides for {@link assertBoundedPayload}. */
export interface PayloadLimits {
  readonly maxDepth?: number;
  readonly maxNodes?: number;
  readonly maxBytes?: number;
  readonly maxString?: number;
}

/**
 * Rejects oversized, over-nested or oversized-string payloads before they
 * reach a parser, a Zod schema or `JSON.stringify` (denial-of-service guard).
 *
 * The traversal is iterative, so a hostile payload can never exhaust the
 * JavaScript call stack.
 */
export function assertBoundedPayload(
  value: unknown,
  { maxDepth = 32, maxNodes = 20_000, maxBytes = 1_048_576, maxString = 65_536 }: PayloadLimits = {}
): void {
  let serialized: string | undefined;
  try {
    serialized = JSON.stringify(value);
  } catch {
    throw new Error("Payload must be JSON-serializable");
  }
  if (serialized !== undefined && serialized.length > maxBytes) {
    throw new Error("Payload exceeds the maximum serialized size");
  }
  const stack: Array<[unknown, number]> = [[value, 0]];
  let nodes = 0;
  while (stack.length > 0) {
    const [item, depth] = stack.pop() as [unknown, number];
    if ((nodes += 1) > maxNodes) {
      throw new Error("Payload exceeds the maximum node budget");
    }
    if (depth > maxDepth) {
      throw new Error("Payload exceeds the maximum nesting depth");
    }
    if (typeof item === "string") {
      if (item.length > maxString) {
        throw new Error("Payload contains an oversized string value");
      }
    } else if (Array.isArray(item)) {
      for (const child of item) stack.push([child, depth + 1]);
    } else if (item !== null && typeof item === "object") {
      for (const child of Object.values(item)) stack.push([child, depth + 1]);
    }
  }
}

/**
 * Deep-copies a JSON-ish value while dropping `__proto__`, `constructor` and
 * `prototype` keys, so a hostile body can never pollute a prototype.
 */
export function sanitizeJsonValue(value: unknown, depth = 0): unknown {
  if (depth > DEFAULT_MAX_DEPTH) {
    throw new Error("Payload exceeds the maximum nesting depth");
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJsonValue(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (!isDangerousKey(key)) out[key] = sanitizeJsonValue(item, depth + 1);
    }
    return out;
  }
  return value;
}

/**
 * Parses a JSON document defensively.
 *
 * @returns the sanitized value, or the raw text when it is not valid JSON.
 */
export function parseJsonSafely(text: string): unknown {
  if (text.length === 0) return undefined;
  if (text.length > MAX_RESPONSE_CHARS) {
    throw new Error("Response body exceeds the maximum accepted size");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    return text;
  }
  assertBoundedPayload(parsed);
  return sanitizeJsonValue(parsed);
}

/** Replacement marker for every redacted secret. */
export const REDACTED = "[REDACTED]";

/** Longest message kept before truncation. */
const MAX_MESSAGE_LENGTH = 512;

const AUTH_SCHEME = /\b(bearer|basic)\s+[A-Za-z0-9._~+/=-]+/gi;

const NAMED_SECRET =
  /((?:authorization|credential|password|secret|signature|token|key)["'\s:=]+)[^"'\s&,;}]+/gi;

const QUERY_SECRET =
  /([?&](?:sig|signature|token|access_token|refresh_token|id_token|api_key|key|password|secret)=)[^&\s#]+/gi;

/** Masks every known secret shape in `message` and truncates it. */
export function redactMessage(message: string): string {
  const redacted = message
    .replace(AUTH_SCHEME, (_m, scheme: string) => `${scheme} ${REDACTED}`)
    .replace(NAMED_SECRET, (_m, prefix: string) => `${prefix}${REDACTED}`)
    .replace(QUERY_SECRET, (_m, prefix: string) => `${prefix}${REDACTED}`);
  return redacted.length <= MAX_MESSAGE_LENGTH
    ? redacted
    : `${redacted.slice(0, MAX_MESSAGE_LENGTH)}[truncated]`;
}

/** Wraps any thrown value into an `Error` carrying only a redacted message. */
export function toRedactedError(error: unknown): Error {
  const message = error instanceof Error ? error.message : String(error);
  return new Error(redactMessage(message));
}

const UNSAFE_CHARS = /[!'()*]/g;

/**
 * Encodes a single path segment so it can never escape its slot: `..`, `/`,
 * `\`, `%2e%2e`, `%2f` and control characters all become inert text.
 */
export function segment(value: string): string {
  return encodeURIComponent(value).replace(
    UNSAFE_CHARS,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

/** Fills `{name}` placeholders of a templated path with encoded values. */
export function fillTemplate(path: string, params: Record<string, string>): string {
  return stripFragment(path).replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return segment(value);
  });
}

/** Fills path placeholders and appends query parameters. */
export function pq<T extends object>(
  path: string,
  params: Record<string, string>,
  query: T
): string {
  return appendQuery(fillTemplate(path, params), query);
}
