/**
 * Boundary guards for the Google Play EMM SDK: type vocabulary, hostile-input
 * rejection (SSRF, traversal, prototype pollution, CRLF injection, oversized
 * payloads) and credential redaction. Shared with @factory/core consumers.
 */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Loose JSON shape returned by the Google Play EMM API. */
export type JsonObject = Record<string, unknown>;

/** A request body accepted by an operation that defines one. */
export type RequestBody = JsonObject | undefined;

/** Path parameters substituted into an endpoint path template. */
export type PathParams = Record<string, string | number>;

/** Query parameters for a single call. */
export type QueryParams = Record<string, QueryValue>;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Arguments accepted by a generic endpoint call. */
export interface CallArgs {
  pathParams?: PathParams;
  query?: QueryParams;
  body?: RequestBody;
  options?: RequestOptions;
}

/** Constructor options shared by every generated client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth access token sent as a bearer credential. */
  accessToken?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Async credential source; concurrent requests share one refresh. */
  accessTokenProvider?: () => Promise<string>;
  /** Maximum accepted JSON body nesting depth (default 32). */
  maxBodyDepth?: number;
  /** Maximum accepted JSON body node count (default 20000). */
  maxBodyNodes?: number;
  /** Maximum accepted serialized body size in bytes (default 1048576). */
  maxBodyBytes?: number;
}

/** Error thrown for non-2xx responses or malformed payloads. */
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

/** Header values longer than this are refused. */
export const MAX_HEADER_VALUE = 8192;
/** Path parameter values longer than this are refused. */
export const MAX_PATH_PARAM = 1024;
/** Replacement text for redacted credentials. */
export const REDACTED = "[REDACTED]";

const FORBIDDEN_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const TRAVERSAL = /(?:^|[\\/])\.\.(?:[\\/]|$)|%2e|%2f|%5c|%00/i;
const DOT_SEGMENT = /(?:^|\/)\.\.(?:\/|$)/;

/** True when the text holds a control character that could split a header. */
export function hasControlChars(value: string): boolean {
  return CONTROL_CHARS.test(value);
}

/** True when the path contains a dot-dot segment. */
export function hasDotSegment(value: string): boolean {
  return DOT_SEGMENT.test(value);
}

/** Rejects CRLF sequences and over-long header values. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_HEADER_VALUE) {
    throw new Error("Header value exceeds maximum length");
  }
  return value;
}

/** Rejects header names outside the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Validates one path parameter value and returns its encoded form. */
export function sanitizePathValue(name: string, raw: string): string {
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (raw.length > MAX_PATH_PARAM) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (CONTROL_CHARS.test(raw)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  if (raw.includes("\\")) {
    throw new Error(`Path traversal blocked in path parameter: ${name}`);
  }
  if (TRAVERSAL.test(raw)) {
    throw new Error(`Path traversal blocked in path parameter: ${name}`);
  }
  return encodeURIComponent(raw);
}

/** Drops empty query values and rejects hostile names or values. */
export function safeQueryEntries(query: QueryParams | undefined): Array<[string, string]> {
  const entries: Array<[string, string]> = [];
  if (query === undefined) {
    return entries;
  }
  for (const key of Object.keys(query)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Forbidden query parameter name: ${key}`);
    }
    if (CONTROL_CHARS.test(key)) {
      throw new Error("Invalid control character in query parameter name");
    }
    const value = query[key];
    if (value === undefined || value === null || value === "") {
      continue;
    }
    entries.push([key, sanitizeHeaderValue(String(value))]);
  }
  return entries;
}

/** Walks a JSON value, rejecting cycles, forbidden keys and oversized trees. */
export function assertSafeJson(value: unknown, maxDepth: number, maxNodes: number): void {
  const seen = new Set<object>();
  let nodes = 0;
  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > maxNodes) {
      throw new Error("JSON body exceeds maximum node count");
    }
    if (depth > maxDepth) {
      throw new Error("JSON body exceeds maximum nesting depth");
    }
    if (node === null || typeof node !== "object") {
      return;
    }
    if (seen.has(node)) {
      throw new Error("JSON body contains a cyclic reference");
    }
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) {
        walk(item, depth + 1);
      }
    } else {
      const record = node as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (FORBIDDEN_KEYS.has(key)) {
          throw new Error(`Forbidden JSON key: ${key}`);
        }
        walk(record[key], depth + 1);
      }
    }
    seen.delete(node);
  };
  walk(value, 0);
}

/** Keeps only credential candidates long enough to matter. */
export function secretList(...candidates: Array<string | undefined>): string[] {
  const secrets: string[] = [];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.length >= 4) {
      secrets.push(candidate);
    }
  }
  return secrets;
}

/** Removes literal secrets plus bearer tokens and key query values. */
export function redactText(text: string, secrets: readonly string[]): string {
  let out = text;
  for (const secret of secrets) {
    out = out.split(secret).join(REDACTED);
  }
  return out
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, `$1${REDACTED}`)
    .replace(/([?&](?:key|access_token|token)=)[^&\s]+/gi, `$1${REDACTED}`);
}

/** Deep-redacts a parsed response body. */
export function redactValue(value: unknown, secrets: readonly string[], depth = 0): unknown {
  if (depth > 12) {
    return REDACTED;
  }
  if (typeof value === "string") {
    return redactText(value, secrets);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, secrets, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      out[key] = redactValue(item, secrets, depth + 1);
    }
    return out;
  }
  return value;
}

/** Redacts an error without losing its type or HTTP status. */
export function redactError(error: unknown, secrets: readonly string[]): unknown {
  if (error instanceof ApiError) {
    return new ApiError(redactText(error.message, secrets), error.status, redactValue(error.body, secrets));
  }
  if (error instanceof Error) {
    const safe = new Error(redactText(error.message, secrets));
    safe.name = error.name;
    return safe;
  }
  return error;
}

/** Parses a response body, surfacing malformed JSON on success. */
export function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Substitutes path parameters and rejects traversal or control characters. */
export function fillPath(template: string, params: PathParams | undefined): string {
  if (CONTROL_CHARS.test(template)) {
    throw new Error("Invalid control character in request path");
  }
  const placeholders = template.match(/\{[^{}]+\}/g) ?? [];
  let resolved = template;
  for (const placeholder of placeholders) {
    const name = placeholder.slice(1, -1);
    const value = params?.[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    resolved = resolved.replace(placeholder, sanitizePathValue(name, String(value)));
  }
  if (!resolved.startsWith("/")) {
    throw new Error("Request path must be absolute");
  }
  if (resolved.includes("//") || DOT_SEGMENT.test(resolved)) {
    throw new Error("Path traversal blocked in request path");
  }
  return resolved;
}

/** Promise-based delay used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
