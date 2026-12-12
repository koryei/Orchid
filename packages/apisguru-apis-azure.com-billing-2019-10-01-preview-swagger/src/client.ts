/**
 * Zero-dependency TypeScript SDK for the Azure Billing Management API
 * (`apisguru-apis-azure.com-billing-2019-10-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import { ENDPOINT_ROWS } from "./endpoints/index";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Any JSON value returned by the Billing API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object payload. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Resource envelope shared by most Billing resources. */
export interface BillingResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: JsonObject;
}

/** Error description returned by the Billing API. */
export interface ErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly target?: string;
    readonly details?: readonly ErrorResponse[];
  };
}

/** A page of results with an optional continuation link. */
export interface Page<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Maximum accepted response body size in characters (default 8 MiB). */
  maxResponseChars?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options accepted by {@link OrchidClient.invoke}. */
export interface InvokeOptions extends RequestOptions {
  /** Values interpolated into `{placeholder}` path segments. */
  pathParams?: Record<string, PathValue>;
  /** Query-string parameters merged with the default `api-version`. */
  query?: Record<string, QueryValue>;
  /** JSON request body for operations that accept one. */
  body?: unknown;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-10-01-preview";
const DEFAULT_MAX_RESPONSE_CHARS = 8 * 1024 * 1024;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const BODY_METHODS = new Set<string>(["POST", "PUT", "PATCH"]);
const UNSAFE_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);

const ENDPOINT_INDEX: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Reject CR/LF and NUL characters that enable header injection. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject values that would traverse outside their path slot, raw or percent-encoded. */
function assertSafeSegment(text: string, label: string): void {
  if (text.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(text);
  } catch {
    throw new Error(`Invalid path parameter (malformed encoding): ${label}`);
  }
  for (const candidate of [text, decoded]) {
    const segments = candidate.split(/[\\/]+/);
    if (segments.some((segment) => segment === "." || segment === "..")) {
      throw new Error(`Invalid path parameter (traversal blocked): ${label}`);
    }
    if (candidate.includes("\\")) {
      throw new Error(`Invalid path parameter (traversal blocked): ${label}`);
    }
  }
  if (/[\u0000-\u001f]/.test(decoded)) {
    throw new Error(`Invalid path parameter (control characters): ${label}`);
  }
}

function encodeSegment(value: PathValue, label: string): string {
  const text = String(value);
  assertSafeSegment(text, label);
  return encodeURIComponent(text);
}

/**
 * Deep clone `value`, refusing keys that can rewrite an object prototype.
 * Throws instead of silently dropping the payload.
 */
export function sanitizeJson(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJson(item));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const result: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (UNSAFE_KEYS.has(key)) {
        throw new Error(`Unsafe object key rejected: ${key}`);
      }
      result[key] = sanitizeJson(source[key]);
    }
    return result;
  }
  if (typeof value === "bigint" || typeof value === "function" || typeof value === "symbol") {
    throw new Error(`Unsupported JSON value type: ${typeof value}`);
  }
  return value;
}

/** Reject query parameter names that could pollute a prototype or inject headers. */
function sanitizeQueryKey(key: string): string {
  if (UNSAFE_KEYS.has(key)) {
    throw new Error(`Unsafe query parameter rejected: ${key}`);
  }
  if (/[\r\n\u0000]/.test(key)) {
    throw new Error("Invalid CRLF sequence in query parameter name");
  }
  return key;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Rewrite a message so that a known secret can never appear in it. */
function redact(message: string, secret: string | undefined): string {
  if (secret === undefined || secret.length === 0) {
    return message;
  }
  return message.split(secret).join("[REDACTED]");
}

/**
 * Typed client for the Azure Billing Management API.
 *
 * Every operation of the OpenAPI document is reachable through
 * {@link OrchidClient.invoke} using its `operationId`, and raw requests can be
 * issued through {@link OrchidClient.request}.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const accounts = await client.invoke("BillingAccounts_List", { query: { $expand: "address" } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxResponseChars: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxResponseChars = options.maxResponseChars ?? DEFAULT_MAX_RESPONSE_CHARS;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      sanitizeQueryKey(key);
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, sanitizeHeaderValue(String(value)));
      }
    }
    return url;
  }

  /** Replace every `{placeholder}` of a path template with an encoded value. */
  interpolate(template: string, params: Record<string, PathValue> = {}): string {
    return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      if (!Object.hasOwn(params, name)) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return encodeSegment(value, name);
    });
  }

  /** Look up an operation descriptor by `operationId`. */
  endpoint(operationId: string): EndpointSpec {
    const found = ENDPOINT_INDEX.get(operationId);
    if (!found) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return found;
  }

  /**
   * Execute any operation of the OpenAPI document by `operationId`.
   *
   * Path placeholders are filled from `pathParams`, `api-version` defaults to
   * the client version and a JSON body is sent for POST/PUT/PATCH operations.
   */
  async invoke<T = unknown>(operationId: string, options: InvokeOptions = {}): Promise<T> {
    const endpoint = this.endpoint(operationId);
    const path = this.interpolate(endpoint.path, options.pathParams);
    const query: Record<string, QueryValue> = {
      "api-version": this.apiVersion,
      ...(options.query ?? {}),
    };
    const hasBody = options.body !== undefined || BODY_METHODS.has(endpoint.method);
    return this.request<T>(endpoint.method, path, query, hasBody ? options.body : undefined, options);
  }

  /** Follow `nextLink` continuation pages of a list operation. */
  async invokeAll<T>(operationId: string, options: InvokeOptions = {}): Promise<readonly T[]> {
    const first = await this.invoke<Page<T>>(operationId, options);
    const items: T[] = [...(first.value ?? [])];
    let nextLink = first.nextLink;
    let guard = 0;
    while (nextLink !== undefined && guard < 100) {
      guard += 1;
      const next = await this.request<Page<T>>("GET", nextLink, {}, undefined, options);
      items.push(...(next.value ?? []));
      nextLink = next.nextLink;
    }
    return items;
  }

  /** Issue an arbitrary request against the Billing API. */
  async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const absolute = path.startsWith("http://") || path.startsWith("https://");
    const url = absolute ? new URL(path) : this.buildUrl(path, query);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const payload = body === undefined ? undefined : sanitizeJson(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(payload);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (text.length > this.maxResponseChars) {
          throw new ApiError("Response body exceeds the configured size limit", response.status, undefined);
        }
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? error.message : "Request failed";
        throw new Error(redact(message, this.accessToken));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redact(lastError.message, this.accessToken));
    }
    throw new Error(`Request failed: ${method} ${url.pathname}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
