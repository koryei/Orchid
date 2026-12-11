/**
 * Runtime helpers shared by the SDK: errors, input hardening, URL building,
 * retry policy and the endpoint manifest.
 *
 * Every entry point validates untrusted input before it reaches the network:
 * base URLs must stay on an http(s) origin without credentials, path parameters
 * may not traverse or smuggle a scheme, query keys and JSON payloads may not
 * carry prototype-polluting keys, and header names/values may not carry CRLF.
 * Thrown messages name the offending field but never echo its value, so a token
 * can never leak through an error message.
 */
import { ENDPOINT_TABLE } from "./endpoints/index.js";
import type { EndpointSpec, PathParams, QueryParams } from "./types.js";

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export const BASE_URL = "https://api.pocketsmith.com/v2";
export const RETRYABLE: readonly number[] = [429, 502, 503, 504];
export const MAX_RETRY_AFTER_MS = 2_000;

/** Control characters that can never appear in a URL, header or path segment. */
export const UNSAFE = /[\r\n\0]/;
/** RFC 7230 token characters, the only ones allowed in a header name. */
export const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
/** Keys that can rewrite a JavaScript prototype when merged or assigned. */
export const FORBIDDEN_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];
/** Longest accepted path parameter, in characters. */
export const MAX_PATH_PARAM_LENGTH = 256;
/** Maximum nesting depth accepted in a JSON payload. */
export const MAX_JSON_DEPTH = 8;
/** Maximum number of values accepted in a JSON payload. */
export const MAX_JSON_NODES = 1_000;

const SCHEME = /^[a-z][a-z0-9+.-]*:/i;

/** Parses a response body, dropping prototype-polluting keys, falling back to raw text. */
export function parseBody(text: string): unknown {
  if (!text) return undefined;
  try {
    return JSON.parse(text, (key: string, item: unknown) =>
      FORBIDDEN_KEYS.includes(key) ? undefined : item
    ) as unknown;
  } catch {
    return text;
  }
}

export const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Validates a base URL: http(s) only, no embedded credentials, no query or fragment. */
export function assertSafeBaseUrl(baseUrl: string): URL {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported base URL protocol: ${url.protocol.replace(/[^a-z:]/gi, "")}`);
  }
  if (url.username || url.password) throw new Error("Base URL must not contain credentials");
  if (url.search || url.hash) throw new Error("Base URL must not contain a query or fragment");
  return url;
}

/** Rejects keys that would pollute a prototype if the object is later merged. */
export function assertSafeKey(key: string): void {
  if (FORBIDDEN_KEYS.includes(key)) throw new Error(`Forbidden object key: ${key}`);
}

function decodeRepeatedly(value: string): string {
  let current = value;
  for (let round = 0; round < 3; round += 1) {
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
}

/** Validates one path parameter against traversal, scheme and control-character smuggling. */
export function assertSafePathParam(name: string, value: unknown): string {
  const text = String(value);
  if (!text) throw new Error(`Empty path parameter: ${name}`);
  if (text.length > MAX_PATH_PARAM_LENGTH) throw new Error(`Path parameter too long: ${name}`);
  const decoded = decodeRepeatedly(text);
  if (
    UNSAFE.test(text) ||
    UNSAFE.test(decoded) ||
    /[/\\]/.test(decoded) ||
    decoded.includes("..") ||
    SCHEME.test(decoded) ||
    SCHEME.test(text)
  ) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  return text;
}

/**
 * Validates a header name and value; the thrown message never echoes the value.
 * The name is also screened for prototype-polluting keys, so a hostile headers
 * object can never rewrite a prototype when it is spread or assigned.
 */
export function assertSafeHeader(name: string, value: string): void {
  assertSafeKey(name);
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Unsafe header name: ${name.replace(/[^\w.-]/g, "_").slice(0, 64)}`);
  }
  if (UNSAFE.test(value)) throw new Error(`Unsafe characters in header ${name}`);
}

/** Builds a null-prototype copy of a JSON value, rejecting polluting keys. */
export function sanitizeJson(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => sanitizeJson(item));
  if (value !== null && typeof value === "object") {
    const out: { [key: string]: unknown } = Object.create(null) as { [key: string]: unknown };
    for (const [key, item] of Object.entries(value)) {
      assertSafeKey(key);
      out[key] = sanitizeJson(item);
    }
    return out;
  }
  return value;
}

/** Bounds a JSON value by depth and size, and rejects polluting keys. */
export function assertSafeJson(
  value: unknown,
  depth = 0,
  budget: { nodes: number } = { nodes: MAX_JSON_NODES }
): void {
  if (depth > MAX_JSON_DEPTH) throw new Error("JSON payload nested too deeply");
  budget.nodes -= 1;
  if (budget.nodes < 0) throw new Error("JSON payload is too large");
  if (Array.isArray(value)) {
    for (const item of value) assertSafeJson(item, depth + 1, budget);
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      assertSafeKey(key);
      assertSafeJson(item, depth + 1, budget);
    }
  }
}

/** Builds a request URL from a base URL, a path template, path params and a query. */
export function buildUrl(baseUrl: string, pathTemplate: string, pathParams?: PathParams, query?: QueryParams): URL {
  const base = assertSafeBaseUrl(baseUrl);
  if (!pathTemplate.startsWith("/")) throw new Error("Path template must start with a slash");
  if (UNSAFE.test(pathTemplate)) throw new Error("Unsafe characters in path template");
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodeURIComponent(assertSafePathParam(key, value)).replace(/%2C/gi, ",");
  });
  for (const segment of resolved.split("/")) {
    const decoded = decodeRepeatedly(segment);
    if (decoded === ".." || decoded === "." || decoded.includes("..")) {
      throw new Error("Path traversal is not allowed");
    }
  }
  const url = new URL(
    `${base.origin}${base.pathname.replace(/\/+$/, "")}${resolved.startsWith("/") ? resolved : `/${resolved}`}`
  );
  if (url.origin !== base.origin) throw new Error("Resolved URL escaped the configured origin");
  for (const [key, value] of Object.entries(query ?? {})) {
    assertSafeKey(key);
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
  }
  return url;
}

/** Every OpenAPI operation implemented by this SDK, built from the endpoint table. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_TABLE.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Parses a `Retry-After` header (seconds or HTTP date) into a bounded delay. */
export function parseRetryAfter(value: string | null): number {
  if (!value) return 0;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
  const date = Date.parse(value);
  if (Number.isFinite(date)) return Math.min(Math.max(date - Date.now(), 0), MAX_RETRY_AFTER_MS);
  return 0;
}
