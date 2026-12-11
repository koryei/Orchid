/**
 * URL, header and payload helpers shared by every SDK method: path template
 * filling with strict parameter encoding, query string assembly, same-origin
 * resolution, header validation, credential redaction and payload shape
 * limits that keep hostile input from escalating into SSRF, path traversal,
 * prototype pollution, header injection or denial of service.
 */

/** Value accepted for one query parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | readonly (string | number | boolean)[]
  | undefined
  | null;

/** Map of query parameter name to one or more values. */
export type QueryParams = Record<string, QueryValue>;

/** Parameters substituted into a path template. */
export type PathParams = Record<string, string | number | boolean | undefined>;

/** Object keys that can rewrite a JavaScript prototype chain. */
const UNSAFE_OBJECT_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Header names whose values are credentials and must never be logged. */
const SECRET_HEADER_NAMES = new Set([
  "authorization",
  "cookie",
  "proxy-authorization",
  "set-cookie",
  "x-amz-security-token",
]);

/** RFC 7230 token characters allowed in a header name. */
const HEADER_NAME_PATTERN = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** Lowercase AWS region identifiers such as `us-east-1`. */
const REGION_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Maximum object nesting accepted in a request payload. */
export const MAX_PAYLOAD_DEPTH = 24;
/** Maximum number of values accepted in a request payload. */
export const MAX_PAYLOAD_NODES = 4096;
/** Maximum length of a single string accepted in a request payload. */
export const MAX_PAYLOAD_STRING = 200_000;

/** True when `key` could rewrite the prototype chain of a plain object. */
export function isUnsafeObjectKey(key: string): boolean {
  return UNSAFE_OBJECT_KEYS.has(key);
}

/**
 * Normalises any plain object (including typed request parameter interfaces)
 * into the loose query map used by {@link appendQuery}. Keys that could poison
 * a prototype are dropped instead of being copied.
 */
export function toQueryParams(input: object | undefined): QueryParams {
  const out: QueryParams = {};
  const entries = Object.entries(input ?? {}) as Array<[string, QueryValue]>;
  for (const [key, value] of entries) {
    if (isUnsafeObjectKey(key)) {
      continue;
    }
    out[key] = value;
  }
  return out;
}

/**
 * Encodes one path parameter, rejecting empty values, separators, traversal
 * sequences and control characters that could rewrite the request path.
 */
export function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (
    raw.includes("..") ||
    raw.includes("/") ||
    raw.includes("\\") ||
    /[\r\n\u0000-\u001f]/.test(raw) ||
    /%2e|%2f|%5c/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Substitutes `{name}` placeholders in a path template with encoded values. */
export function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === null) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
}

/**
 * Appends query parameters to a path. Array values expand into repeated keys;
 * `undefined` and `null` values are dropped, as are prototype-poisoning keys.
 */
export function appendQuery(path: string, query: QueryParams): string {
  const pairs: string[] = [];
  for (const [key, value] of Object.entries(query)) {
    if (isUnsafeObjectKey(key) || value === undefined || value === null) {
      continue;
    }
    const values: readonly (string | number | boolean)[] = Array.isArray(value) ? value : [value];
    for (const item of values) {
      pairs.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(item))}`);
    }
  }
  if (pairs.length === 0) {
    return path;
  }
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}${pairs.join("&")}`;
}

/**
 * Validates an AWS region identifier so it can never inject extra host or path
 * segments into the service endpoint.
 */
export function assertSafeRegion(region: string): string {
  if (!REGION_PATTERN.test(region)) {
    throw new Error("Invalid AWS region: expected lowercase alphanumeric segments");
  }
  return region;
}

/**
 * Validates a service endpoint: only http(s) without embedded credentials is
 * accepted, and trailing slashes are removed.
 */
export function assertSafeBaseUrl(baseUrl: string): string {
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
  return baseUrl.replace(/\/+$/, "");
}

/**
 * Resolves a relative request path against the configured base URL and refuses
 * anything that would escape to a foreign origin or a credential-bearing URL.
 */
export function resolveSameOrigin(baseUrl: string, relative: string): string {
  const base = new URL(assertSafeBaseUrl(baseUrl));
  const resolved = new URL(relative, base);
  if (resolved.origin !== base.origin) {
    throw new Error(redactSecrets(`Refusing to resolve foreign origin: ${relative}`));
  }
  return resolved.toString();
}

/** True when a header carries a credential that must be redacted from logs. */
export function isSecretHeader(name: string): boolean {
  return SECRET_HEADER_NAMES.has(name.toLowerCase());
}

/**
 * Validates one header pair, rejecting names with separators or whitespace and
 * values containing CR, LF or NUL that could split the request.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error("Invalid header name: expected an RFC 7230 token");
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header ${name}`);
  }
}

/** Validates every header pair of a header map. */
export function assertSafeHeaders(headers: Record<string, string>): void {
  for (const [name, value] of Object.entries(headers)) {
    assertSafeHeader(name, value);
  }
}

/**
 * Removes credential material from free-form text before it reaches an error
 * message or a log line.
 */
export function redactSecrets(text: string): string {
  return text
    .replace(/\b(Bearer|Basic)\s+[^\s"',;]+/gi, "$1 [REDACTED]")
    .replace(
      /((?:token|secret|password|signature|credential|api[_-]?key)=)[^&\s"',;]+/gi,
      "$1[REDACTED]"
    );
}

interface PayloadBudget {
  nodes: number;
}

/**
 * Rejects payloads that are too deep, too wide or carry prototype-poisoning
 * keys, so hostile input cannot exhaust the stack, the heap or the schema
 * engine.
 */
export function assertSafePayload(value: unknown): void {
  walkPayload(value, 0, { nodes: 0 });
}

function walkPayload(value: unknown, depth: number, budget: PayloadBudget): void {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload nesting exceeds the supported depth");
  }
  budget.nodes += 1;
  if (budget.nodes > MAX_PAYLOAD_NODES) {
    throw new Error("Payload exceeds the supported node count");
  }
  if (typeof value === "string") {
    if (value.length > MAX_PAYLOAD_STRING) {
      throw new Error("Payload string exceeds the supported length");
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      walkPayload(item, depth + 1, budget);
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  for (const key of Object.keys(value)) {
    if (isUnsafeObjectKey(key)) {
      throw new Error(`Unsafe object key rejected: ${key}`);
    }
    walkPayload((value as Record<string, unknown>)[key], depth + 1, budget);
  }
}
