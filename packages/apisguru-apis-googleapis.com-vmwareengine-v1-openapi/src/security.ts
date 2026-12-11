/**
 * Hardening primitives shared by the SDK transport and the MCP tool surface.
 *
 * Every untrusted value that can reach a request (path parameters, query
 * values, header names/values, JSON bodies) or a Zod schema is funnelled
 * through these guards, so origin override (SSRF), path traversal,
 * prototype pollution, CRLF injection and unbounded-payload denial of
 * service are rejected before any I/O happens.
 */

/** Object keys that can mutate a prototype chain when merged or parsed. */
export const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Query parameters whose values must never appear in logs or error messages. */
export const SENSITIVE_QUERY_PARAMS: ReadonlySet<string> = new Set([
  "access_token",
  "oauth_token",
  "key",
  "api_key",
  "id_token",
  "refresh_token",
  "client_secret",
  "password",
]);

/** Maximum nesting depth accepted from untrusted input. */
export const MAX_INPUT_DEPTH = 32;
/** Maximum number of nodes accepted from untrusted input. */
export const MAX_INPUT_NODES = 5000;
/** Maximum length of a single untrusted string. */
export const MAX_INPUT_STRING = 8192;
/** Maximum length of a path parameter (resource names are far shorter). */
export const MAX_PATH_PARAM = 4096;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const URL_DELIMITERS = ["?", "#", "\\"];

/** Rejects header values containing CR, LF, NUL or other control characters. */
export function guardHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Refusing to send a header value containing control characters");
  }
  if (value.length > MAX_INPUT_STRING) {
    throw new Error("Refusing to send an oversized header value");
  }
  return value;
}

/** Rejects header names that are not RFC 7230 tokens. */
export function guardHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  return name;
}

/**
 * Removes credentials and masks sensitive query parameters before a URL is
 * embedded in an error message.
 */
export function redactUrl(raw: string): string {
  try {
    const url = new URL(raw);
    for (const name of [...url.searchParams.keys()]) {
      if (SENSITIVE_QUERY_PARAMS.has(name.toLowerCase())) {
        url.searchParams.set(name, "REDACTED");
      }
    }
    url.username = "";
    url.password = "";
    return `${url.origin}${url.pathname}${url.search}`;
  } catch {
    return "<invalid-url>";
  }
}

/**
 * Walks an untrusted value rejecting prototype-polluting keys, excessive
 * nesting, huge strings and oversized collections.
 */
export function assertSafeInput(
  value: unknown,
  path = "$",
  depth = 0,
  budget: { nodes: number } = { nodes: 0 }
): void {
  budget.nodes += 1;
  if (budget.nodes > MAX_INPUT_NODES) {
    throw new Error(`Input exceeds the ${MAX_INPUT_NODES} node budget`);
  }
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error(`Input nesting exceeds depth ${MAX_INPUT_DEPTH} at ${path}`);
  }
  if (typeof value === "string") {
    if (value.length > MAX_INPUT_STRING) {
      throw new Error(`Input string exceeds ${MAX_INPUT_STRING} characters at ${path}`);
    }
    return;
  }
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index += 1) {
      assertSafeInput(value[index], `${path}[${index}]`, depth + 1, budget);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (UNSAFE_KEYS.has(key)) {
        throw new Error(`Unsafe object key "${key}" at ${path}`);
      }
      assertSafeInput(record[key], `${path}.${key}`, depth + 1, budget);
    }
  }
}

/** Decodes one path segment, rejecting malformed percent-encoding. */
export function decodePathSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    throw new Error("Path parameter contains malformed percent-encoding");
  }
}

/**
 * Encodes one path parameter. Resource names legitimately contain `/`
 * separators, so each segment is validated and encoded individually, which
 * keeps traversal (`.`, `..`), encoded slashes, backslashes, URL delimiters
 * and control characters out.
 */
export function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (raw.length > MAX_PATH_PARAM) {
    throw new Error("Path parameter is too long");
  }
  if (CONTROL_CHARS.test(raw)) {
    throw new Error("Path parameter must not contain control characters");
  }
  const encoded: string[] = [];
  for (const segment of raw.split("/")) {
    if (segment === "" || segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter segment: ${raw.slice(0, 64)}`);
    }
    const decoded = decodePathSegment(segment);
    if (decoded === "." || decoded === ".." || decoded.includes("/") || CONTROL_CHARS.test(decoded)) {
      throw new Error(`Unsafe path parameter: ${raw.slice(0, 64)}`);
    }
    if (URL_DELIMITERS.some((delimiter) => decoded.includes(delimiter))) {
      throw new Error(`Unsafe path parameter delimiter: ${raw.slice(0, 64)}`);
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
}

/** Parses and validates the API root, rejecting embedded credentials. */
export function resolveBaseUrl(baseUrl: string): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username !== "" || base.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  if (base.search !== "" || base.hash !== "") {
    throw new Error("Base URL must not include a query or fragment");
  }
  return base;
}
