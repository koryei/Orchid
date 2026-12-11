/**
 * Shared HTTP plumbing of the Microcks SDK: request configuration, errors,
 * header/payload sanitizers, response decoding, retry parsing and the
 * single-flight token source.
 */
import type { QueryValue, RequestOptions, TokenProvider } from "./types";

/** Internal request description shared by every SDK method. */
export interface RequestConfig {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  formData?: FormData;
  options?: RequestOptions;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

/** Error thrown when a single attempt exceeds `timeoutMs`. */
export class TimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.timeoutMs = timeoutMs;
  }
}

export const DEFAULT_BASE_URL = "http://microcks.local/api";
export const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
export const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const HEADER_NAME_PATTERN = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const CRLF_PATTERN = /[\r\n\0]/;
const DOT_SEGMENTS: Record<string, string> = { ".": "%2E", "..": "%2E%2E" };

/** Maximum depth accepted while walking request payloads (prototype/DoS guard). */
const MAX_PAYLOAD_DEPTH = 100;
/** Maximum number of nodes accepted while walking request payloads (DoS guard). */
const MAX_PAYLOAD_NODES = 200_000;

/**
 * Reject header values containing CR/LF or NUL so no header injection is possible.
 * The offending value is never echoed back, preventing secret leakage.
 */
export function sanitizeHeaderValue(value: string): string {
  if (CRLF_PATTERN.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject malformed header names (request smuggling / header injection). */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Walk a payload iteratively (no recursion, so deep nesting cannot overflow the
 * stack) and reject prototype-pollution keys or oversized/deeply nested input.
 */
export function assertSafePayload(value: unknown): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_PAYLOAD_NODES) {
      throw new Error("Payload too large");
    }
    if (current.depth > MAX_PAYLOAD_DEPTH) {
      throw new Error("Payload nested too deeply");
    }
    const node = current.node;
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: current.depth + 1 });
      }
      continue;
    }
    if (node instanceof Blob || node instanceof FormData || node instanceof Date) {
      continue;
    }
    for (const key of Object.keys(node)) {
      if (UNSAFE_KEYS.has(key)) {
        throw new Error("Unsafe object key rejected");
      }
      stack.push({ node: (node as Record<string, unknown>)[key], depth: current.depth + 1 });
    }
  }
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Encode a single path parameter so it can never become a dot segment.
 *
 * `encodeURIComponent` keeps `..` intact, and the URL parser would then pop the
 * preceding segment; encoding bare dot segments keeps every value in one segment.
 */
export function encodePathSegment(value: string | number): string {
  const encoded = encodeURIComponent(String(value));
  return DOT_SEGMENTS[encoded] ?? encoded;
}

/** Interpolate and encode every `{param}` of a path template. */
export function fillPath(
  template: string,
  params: Record<string, string | number> | undefined
): string {
  if (!params) {
    return template;
  }
  return template.replace(/\{([^}]+)\}/g, (match, key: string) => {
    const value = params[key];
    return value === undefined ? match : encodePathSegment(value);
  });
}

/** Decode a response body: empty → undefined, JSON when advertised, else text. */
export async function parseResponse(response: globalThis.Response): Promise<unknown> {
  const text = await response.text();
  if (text.length === 0) {
    return undefined;
  }
  if ((response.headers.get("content-type") ?? "").includes("json")) {
    try {
      return JSON.parse(text);
    } catch {
      if (response.ok) {
        throw new ApiError("Malformed JSON response", response.status, text);
      }
      return text;
    }
  }
  return text;
}

/** Validate then serialize a request body. */
export function serializeBody(body: unknown): string {
  assertSafePayload(body);
  return typeof body === "string" ? body : JSON.stringify(body);
}

/** Wrap a file into the multipart form expected by the upload endpoints. */
export function toFormData(file: Blob, fileName: string): FormData {
  const form = new FormData();
  form.append("file", file, fileName);
  return form;
}

/** Parse a `Retry-After` header (delta-seconds or HTTP-date) into milliseconds. */
export function parseRetryAfter(value: string | null): number {
  const trimmed = (value ?? "").trim();
  if (!trimmed) {
    return 0;
  }
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed) * 1000;
  }
  const date = Date.parse(trimmed);
  return isNaN(date) ? 0 : Math.max(0, date - Date.now());
}

/**
 * Single-flight wrapper around a token provider.
 *
 * Concurrent callers share one in-flight refresh, so a burst of requests never
 * triggers a refresh stampede, and a failed refresh is not cached.
 */
export class SingleFlightTokenSource {
  private readonly provider: TokenProvider;
  private inflight: Promise<string> | null = null;
  private refreshes = 0;

  constructor(provider: TokenProvider) {
    this.provider = provider;
  }

  get headerName(): string {
    return sanitizeHeaderName(this.provider.headerName ?? "Authorization");
  }

  get prefix(): string {
    return this.provider.prefix ?? "Bearer ";
  }

  get refreshCount(): number {
    return this.refreshes;
  }

  resolve(): Promise<string> {
    const inflight = this.inflight;
    if (inflight) {
      return inflight;
    }
    this.refreshes += 1;
    return (this.inflight = this.provider.getToken().finally(() => {
      this.inflight = null;
    }));
  }
}
