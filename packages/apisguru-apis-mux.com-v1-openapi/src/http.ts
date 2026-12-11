/**
 * URL, header and body hardening for the Mux API v1 transport.
 *
 * Every function here treats its input as hostile: a caller (or an MCP client)
 * may pass traversal sequences, origin overrides, CRLF payloads, polluting keys
 * or pathologically nested documents. Each is refused with a message that never
 * echoes credentials.
 */
import { assertSafeBody, isPollutingKey } from "./guard";

/** Largest serialized request body accepted by the transport, in bytes. */
export const MAX_BODY_BYTES = 4 * 1024 * 1024;

/** Largest number of query parameters accepted by the transport. */
export const MAX_QUERY_PARAMS = 512;

/** Longest accepted path parameter, in characters. */
const MAX_PATH_PARAM_LENGTH = 1024;

/** C0/C1 control characters, including CR, LF and NUL. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/;

/** RFC 7230 token characters allowed in a header name. */
const TOKEN_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Rejects header values that could split the message (CRLF injection). */
export function guardHeader(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Refusing to send a header value containing CR, LF or control characters");
  }
  return value;
}

/** Rejects header names that are not valid HTTP tokens. */
export function guardHeaderName(name: string): string {
  if (!TOKEN_NAME.test(name)) {
    throw new Error("Refusing to send an invalid header name");
  }
  return name;
}

/**
 * Rejects any path parameter that could escape its segment: traversal
 * sequences (raw or percent-encoded), separators, NUL and control characters.
 */
export function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error("Path parameter is too long");
  }
  if (CONTROL_CHARS.test(raw)) {
    throw new Error("Path parameter must not contain CR, LF, NUL or control characters");
  }
  const lowered = raw.toLowerCase();
  if (/[/\\]/.test(raw) || raw.includes("..") || lowered.includes("%2e") || lowered.includes("%2f") || lowered.includes("%5c")) {
    throw new Error("Unsafe path parameter: traversal sequences and separators are refused");
  }
  return encodeURIComponent(raw);
}

/** Validates the configured API root: http(s) only, no embedded credentials. */
export function parseBase(baseUrl: string): URL {
  let base: URL;
  try {
    base = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username !== "" || base.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  if (base.search !== "" || base.hash !== "") {
    throw new Error("Base URL must not contain a query string or fragment");
  }
  return base;
}

type QueryValue = string | number | boolean | undefined | null | ReadonlyArray<string | number>;

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number>,
  query?: Record<string, QueryValue>
): string {
  const base = parseBase(baseUrl);
  if (CONTROL_CHARS.test(pathTemplate)) {
    throw new Error("Path template must not contain control characters");
  }
  let count = 0;
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    count += 1;
    return encodePathValue(String(value));
  });
  if (pathParams !== undefined && Object.keys(pathParams).length > count) {
    throw new Error("Unexpected path parameter supplied");
  }
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    const keys = Object.keys(query);
    if (keys.length > MAX_QUERY_PARAMS) {
      throw new Error(`Too many query parameters (limit ${MAX_QUERY_PARAMS})`);
    }
    for (const key of keys) {
      if (isPollutingKey(key)) {
        throw new Error("Refusing to send a query parameter with a prototype-polluting name");
      }
      if (CONTROL_CHARS.test(key)) {
        throw new Error("Query parameter names must not contain control characters");
      }
      const value = query[key];
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(key, String(item));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

/**
 * Serializes a JSON body after validating nesting depth, cycles, polluting keys
 * and the total payload size.
 */
export function serializeBody(body: unknown): string {
  assertSafeBody(body);
  const text = JSON.stringify(body) ?? "";
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) {
    throw new Error(`Request body exceeds the limit of ${MAX_BODY_BYTES} bytes`);
  }
  return text;
}
