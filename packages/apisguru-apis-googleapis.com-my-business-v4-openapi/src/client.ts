/**
 * Zero-dependency TypeScript SDK for the Google My Business API v4
 * (`apisguru-apis-googleapis.com-my-business-v4-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * Hardened against hostile inputs: origin-override/SSRF, path traversal,
 * prototype pollution, CRLF header injection, oversized/deeply nested
 * payloads, and concurrent OAuth refresh races with token redaction.
 */
import { decodeBody } from "./body";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v4/accounts", operationId: "mybusiness.accounts.list" },
  { method: "POST", path: "/v4/accounts", operationId: "mybusiness.accounts.create" },
  { method: "GET", path: "/v4/attributes", operationId: "mybusiness.attributes.list" },
  { method: "GET", path: "/v4/categories", operationId: "mybusiness.categories.list" },
  { method: "GET", path: "/v4/categories:batchGet", operationId: "mybusiness.categories.batchGet" },
  { method: "GET", path: "/v4/chains:search", operationId: "mybusiness.chains.search" },
  { method: "POST", path: "/v4/googleLocations:search", operationId: "mybusiness.googleLocations.search" },
  { method: "DELETE", path: "/v4/{name}", operationId: "mybusiness.accounts.locations.questions.delete" },
  { method: "GET", path: "/v4/{name}", operationId: "mybusiness.chains.get" },
  { method: "PATCH", path: "/v4/{name}", operationId: "mybusiness.accounts.locations.questions.patch" },
  { method: "PUT", path: "/v4/{name}", operationId: "mybusiness.accounts.updateNotifications" },
  {
    method: "POST",
    path: "/v4/{name}/localPosts:reportInsights",
    operationId: "mybusiness.accounts.locations.localPosts.reportInsights",
  },
  { method: "POST", path: "/v4/{name}/locations:batchGet", operationId: "mybusiness.accounts.locations.batchGet" },
  {
    method: "POST",
    path: "/v4/{name}/locations:batchGetReviews",
    operationId: "mybusiness.accounts.locations.batchGetReviews",
  },
  {
    method: "POST",
    path: "/v4/{name}/locations:reportInsights",
    operationId: "mybusiness.accounts.locations.reportInsights",
  },
  { method: "DELETE", path: "/v4/{name}/reply", operationId: "mybusiness.accounts.locations.reviews.deleteReply" },
  { method: "PUT", path: "/v4/{name}/reply", operationId: "mybusiness.accounts.locations.reviews.updateReply" },
  { method: "POST", path: "/v4/{name}:accept", operationId: "mybusiness.accounts.invitations.accept" },
  { method: "POST", path: "/v4/{name}:associate", operationId: "mybusiness.accounts.locations.associate" },
  { method: "POST", path: "/v4/{name}:clearAssociation", operationId: "mybusiness.accounts.locations.clearAssociation" },
  { method: "POST", path: "/v4/{name}:complete", operationId: "mybusiness.accounts.locations.verifications.complete" },
  { method: "POST", path: "/v4/{name}:decline", operationId: "mybusiness.accounts.invitations.decline" },
  {
    method: "POST",
    path: "/v4/{name}:fetchVerificationOptions",
    operationId: "mybusiness.accounts.locations.fetchVerificationOptions",
  },
  { method: "POST", path: "/v4/{name}:findMatches", operationId: "mybusiness.accounts.locations.findMatches" },
  {
    method: "POST",
    path: "/v4/{name}:generateAccountNumber",
    operationId: "mybusiness.accounts.generateAccountNumber",
  },
  {
    method: "GET",
    path: "/v4/{name}:getGoogleUpdated",
    operationId: "mybusiness.accounts.locations.lodging.getGoogleUpdated",
  },
  { method: "GET", path: "/v4/{name}:googleUpdated", operationId: "mybusiness.accounts.locations.getGoogleUpdated" },
  {
    method: "GET",
    path: "/v4/{name}:recommendGoogleLocations",
    operationId: "mybusiness.accounts.listRecommendGoogleLocations",
  },
  { method: "POST", path: "/v4/{name}:report", operationId: "mybusiness.googleLocations.report" },
  { method: "POST", path: "/v4/{name}:transfer", operationId: "mybusiness.accounts.locations.transfer" },
  { method: "POST", path: "/v4/{name}:verify", operationId: "mybusiness.accounts.locations.verify" },
  { method: "GET", path: "/v4/{parent}/admins", operationId: "mybusiness.accounts.locations.admins.list" },
  { method: "POST", path: "/v4/{parent}/admins", operationId: "mybusiness.accounts.locations.admins.create" },
  { method: "GET", path: "/v4/{parent}/answers", operationId: "mybusiness.accounts.locations.questions.answers.list" },
  {
    method: "DELETE",
    path: "/v4/{parent}/answers:delete",
    operationId: "mybusiness.accounts.locations.questions.answers.delete",
  },
  {
    method: "POST",
    path: "/v4/{parent}/answers:upsert",
    operationId: "mybusiness.accounts.locations.questions.answers.upsert",
  },
  {
    method: "GET",
    path: "/v4/{parent}/insuranceNetworks",
    operationId: "mybusiness.accounts.locations.insuranceNetworks.list",
  },
  { method: "GET", path: "/v4/{parent}/invitations", operationId: "mybusiness.accounts.invitations.list" },
  { method: "GET", path: "/v4/{parent}/localPosts", operationId: "mybusiness.accounts.locations.localPosts.list" },
  { method: "POST", path: "/v4/{parent}/localPosts", operationId: "mybusiness.accounts.locations.localPosts.create" },
  { method: "GET", path: "/v4/{parent}/locations", operationId: "mybusiness.accounts.locations.list" },
  { method: "POST", path: "/v4/{parent}/locations", operationId: "mybusiness.accounts.locations.create" },
  { method: "GET", path: "/v4/{parent}/media", operationId: "mybusiness.accounts.locations.media.list" },
  { method: "POST", path: "/v4/{parent}/media", operationId: "mybusiness.accounts.locations.media.create" },
  {
    method: "GET",
    path: "/v4/{parent}/media/customers",
    operationId: "mybusiness.accounts.locations.media.customers.list",
  },
  {
    method: "POST",
    path: "/v4/{parent}/media:startUpload",
    operationId: "mybusiness.accounts.locations.media.startUpload",
  },
  { method: "GET", path: "/v4/{parent}/questions", operationId: "mybusiness.accounts.locations.questions.list" },
  { method: "POST", path: "/v4/{parent}/questions", operationId: "mybusiness.accounts.locations.questions.create" },
  { method: "GET", path: "/v4/{parent}/reviews", operationId: "mybusiness.accounts.locations.reviews.list" },
  {
    method: "GET",
    path: "/v4/{parent}/verifications",
    operationId: "mybusiness.accounts.locations.verifications.list",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A free-form JSON request or response payload. */
export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

/** Path parameters substituted into an operation template. */
export interface PathParams {
  /** Resource name, substituted for `{name}`. */
  name?: string;
  /** Parent resource name, substituted for `{parent}`. */
  parent?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth 2.0 access token sent as a `Bearer` header. */
  accessToken?: string;
  /**
   * Optional OAuth 2.0 refresh callback. Concurrent 401s are de-duplicated so
   * only one refresh is ever in flight (refresh-mutex race protection).
   */
  refreshToken?: () => Promise<string> | string;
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
  /** Maximum accepted response body size in bytes (default 8388608). */
  maxResponseBytes?: number;
  /** Maximum accepted request body size in bytes (default 1048576). */
  maxRequestBytes?: number;
  /** Maximum accepted JSON nesting depth for request bodies (default 64). */
  maxJsonDepth?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://mybusiness.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const DEFAULT_MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
const DEFAULT_MAX_REQUEST_BYTES = 1024 * 1024;
const DEFAULT_MAX_JSON_DEPTH = 64;

const FORBIDDEN_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);

/** Token-shaped substrings that must never reach an error message or log. */
const SECRET_PATTERNS: readonly { pattern: RegExp; replacement: string }[] = [
  { pattern: /\bBearer\s+[A-Za-z0-9._~+/=-]{4,}/gi, replacement: "Bearer [REDACTED]" },
  { pattern: /\bya29\.[A-Za-z0-9._-]+/g, replacement: "[REDACTED]" },
  { pattern: /\baccess[_-]?token["'\s:=]+[A-Za-z0-9._~+/=-]{4,}/gi, replacement: "access_token=[REDACTED]" },
  { pattern: /\brefresh[_-]?token["'\s:=]+[A-Za-z0-9._~+/=-]{4,}/gi, replacement: "refresh_token=[REDACTED]" },
  { pattern: /\bapi[_-]?key["'\s:=]+[A-Za-z0-9._~+/=-]{4,}/gi, replacement: "api_key=[REDACTED]" },
];

/**
 * Strip credential material from arbitrary text before it is surfaced in an
 * error message, an MCP tool result, or a log line.
 */
export function redactSecrets(text: string): string {
  let out = text;
  for (const rule of SECRET_PATTERNS) {
    out = out.replace(rule.pattern, rule.replacement);
  }
  return out;
}

/**
 * Reject header names/values that could smuggle a second header or response
 * (`\r`, `\n`, NUL and other control characters).
 */
export function sanitizeHeaderValue(value: string, name = "header"): string {
  if (/[\r\n\0]/.test(value) || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
    throw new Error(`Invalid control character in ${name} value`);
  }
  return value;
}

/** Reject header names that are not RFC 7230 tokens. */
export function sanitizeHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new Error(`Invalid header name: ${redactSecrets(name).slice(0, 64)}`);
  }
  return name;
}

/**
 * Reject path parameters that try to escape their segment: `..`, `.`, encoded
 * dots or slashes (`%2e`, `%2f`, `%5c`), backslashes, CRLF and NUL.
 */
export function sanitizePathSegment(value: string): string {
  if (/[\r\n\0]/.test(value)) {
    throw new Error("Invalid path parameter: control character");
  }
  if (/[\\]/.test(value)) {
    throw new Error("Invalid path parameter: backslash");
  }
  if (value.includes("..") || value === ".") {
    throw new Error("Invalid path parameter: traversal");
  }
  if (/%2e|%2f|%5c|%00|%0d|%0a/i.test(value)) {
    throw new Error("Invalid path parameter: encoded traversal");
  }
  return value;
}

/**
 * Validate that a base URL is an absolute http(s) origin with no embedded
 * credentials, query string or fragment, so a caller cannot smuggle an
 * origin override into it.
 */
export function assertSafeBaseUrl(baseUrl: string): URL {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Base URL must not embed credentials");
  }
  if (url.search.length > 0 || url.hash.length > 0) {
    throw new Error("Base URL must not carry a query or fragment");
  }
  return url;
}

/**
 * Reject operation paths that are not plain root-relative paths: absolute
 * URLs, protocol-relative paths, backslashes, traversal and encoded
 * separators are all origin-override vectors.
 */
export function assertSafePath(path: string): string {
  if (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.startsWith("//") || path.includes("\\")) {
    throw new Error("Path must be root-relative (origin override blocked)");
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.includes("..") || /%2e|%2f|%5c/i.test(relative)) {
    throw new Error("Path must not contain traversal sequences");
  }
  return relative;
}

function assertNoForbiddenKey(value: unknown, depth: number, maxDepth: number): void {
  if (depth > maxDepth) {
    throw new Error(`JSON payload exceeds maximum nesting depth of ${maxDepth}`);
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      assertNoForbiddenKey(entry, depth + 1, maxDepth);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const key of Object.keys(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Forbidden key in payload: ${key}`);
      }
      assertNoForbiddenKey((value as Record<string, unknown>)[key], depth + 1, maxDepth);
    }
  }
}

/**
 * Deep-scan a value for prototype-pollution keys and excessive nesting before
 * it is serialized or merged into a query string.
 */
export function assertSafePayload(value: unknown, maxDepth = DEFAULT_MAX_JSON_DEPTH): void {
  assertNoForbiddenKey(value, 0, maxDepth);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Decode a response body, rejecting an unparseable 2xx payload.
 *
 * Empty bodies (e.g. `204 No Content`) decode to `null` so a successful result
 * is always valid JSON when it is forwarded through an MCP tool result.
 */
function parseBody(text: string, ok: boolean): unknown {
  const decoded = decodeBody(text);
  if (decoded.ok) {
    return decoded.value;
  }
  if (ok) {
    throw new ApiError("Malformed JSON response", 200, redactSecrets(decoded.text.slice(0, 512)));
  }
  return redactSecrets(decoded.text.slice(0, 512));
}

/** The error a rejected fetch produces once its signal was aborted. */
function abortReason(signal: AbortSignal): Error {
  const reason: unknown = signal.reason;
  if (reason instanceof Error) {
    return reason;
  }
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

function compact(query: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the Google My Business API v4.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const accounts = await client.mybusinessAccountsList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private accessToken: string | undefined;
  private readonly refreshToken: (() => Promise<string> | string) | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxResponseBytes: number;
  private readonly maxRequestBytes: number;
  private readonly maxJsonDepth: number;
  private readonly fetchFn: FetchLike;
  private refreshInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    const base = assertSafeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.baseUrl = base.toString().endsWith("/") ? base.toString().slice(0, -1) : base.toString();
    this.accessToken = options.accessToken;
    this.refreshToken = options.refreshToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxResponseBytes = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
    this.maxRequestBytes = options.maxRequestBytes ?? DEFAULT_MAX_REQUEST_BYTES;
    this.maxJsonDepth = options.maxJsonDepth ?? DEFAULT_MAX_JSON_DEPTH;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand a templated operation path with `{name}` / `{parent}` parameters. */
  expandPath(template: string, params: PathParams = {}): string {
    if (!template.startsWith("/")) {
      throw new Error("Operation template must be root-relative");
    }
    const values: Record<string, string | undefined> = { name: params.name, parent: params.parent };
    const expanded = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = values[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return sanitizePathSegment(value);
    });
    return assertSafePath(expanded);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const relative = assertSafePath(path);
    let url: URL;
    try {
      url = new URL(`${this.baseUrl}${relative}`);
    } catch {
      throw new Error("Malformed request URL");
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Forbidden query parameter: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        const rendered = String(value);
        sanitizeHeaderValue(rendered, `query parameter ${key}`);
        url.searchParams.set(key, rendered);
      }
    }
    return url;
  }

  /**
   * Coalesce concurrent refreshes: every caller awaiting a refresh shares the
   * single in-flight promise, and the promise is cleared in `finally` so a
   * failed refresh cannot wedge the client.
   */
  private async refreshAccessToken(): Promise<string> {
    const refresh = this.refreshToken;
    if (refresh === undefined) {
      throw new Error("Unauthorized: no refresh callback configured");
    }
    if (this.refreshInFlight !== null) {
      return this.refreshInFlight;
    }
    const pending = (async (): Promise<string> => {
      let next: string;
      try {
        next = await refresh();
      } catch (error) {
        const reason = error instanceof Error ? error.message : "unknown error";
        throw new Error(redactSecrets(`Unauthorized: token refresh failed (${reason})`));
      }
      if (typeof next !== "string" || next.length === 0) {
        throw new Error("Unauthorized: refresh callback returned no token");
      }
      this.accessToken = next;
      return next;
    })();
    this.refreshInFlight = pending;
    try {
      return await pending;
    } finally {
      this.refreshInFlight = null;
    }
  }

  private buildHeaders(): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value, `header ${key}`));
    }
    if (this.accessToken !== undefined) {
      headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`, "Authorization"));
    }
    headers.set("Accept", "application/json");
    return headers;
  }

  private serializeBody(body: unknown): string {
    assertSafePayload(body, this.maxJsonDepth);
    let payload: string;
    try {
      payload = JSON.stringify(body) ?? "";
    } catch {
      throw new Error("Request body is not JSON-serializable");
    }
    if (Buffer.byteLength(payload, "utf8") > this.maxRequestBytes) {
      throw new Error(`Request body exceeds maximum size of ${this.maxRequestBytes} bytes`);
    }
    return payload;
  }

  private async readResponseText(response: Response): Promise<string> {
    const declared = Number(response.headers.get("Content-Length") ?? "0");
    if (Number.isFinite(declared) && declared > this.maxResponseBytes) {
      throw new ApiError(
        `Response exceeds maximum size of ${this.maxResponseBytes} bytes`,
        response.status,
        undefined
      );
    }
    const text = await response.text();
    if (Buffer.byteLength(text, "utf8") > this.maxResponseBytes) {
      throw new ApiError(
        `Response exceeds maximum size of ${this.maxResponseBytes} bytes`,
        response.status,
        undefined
      );
    }
    return text;
  }

  /** Perform one raw request against the API and return decoded JSON. */
  async request<T = JsonValue>(
    method: string,
    template: string,
    options: {
      path?: PathParams;
      query?: Record<string, QueryValue>;
      body?: unknown;
      signal?: AbortSignal;
    } = {}
  ): Promise<T> {
    const path = this.expandPath(template, options.path);
    const query = compact({ key: this.apiKey, ...(options.query ?? {}) });
    const url = this.buildUrl(path, query);
    const payload = options.body === undefined ? undefined : this.serializeBody(options.body);
    const callerSignal = options.signal;
    let lastError: unknown = null;
    let refreshed = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      // A caller abort is terminal: never start another attempt.
      if (callerSignal !== undefined && callerSignal.aborted) {
        throw abortReason(callerSignal);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders();
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await this.readResponseText(response);
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && !refreshed && this.refreshToken !== undefined) {
          refreshed = true;
          await this.refreshAccessToken();
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (callerSignal !== undefined && callerSignal.aborted) {
          throw abortReason(callerSignal);
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(redactSecrets(`Request failed: ${method} ${path}`));
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `GET /v4/accounts` — lists all accounts for the authenticated user. */
  mybusinessAccountsList(
    params: { filter?: string; name?: string; pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/accounts", { query: { ...params }, signal: options.signal });
  }

  /** `POST /v4/accounts` — creates an account under the given parent. */
  mybusinessAccountsCreate(
    params: { primaryOwner?: string } = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/accounts", { query: { ...params }, body, signal: options.signal });
  }

  /** `GET /v4/attributes` — lists attributes available for a category/country. */
  mybusinessAttributesList(
    params: {
      categoryId?: string;
      country?: string;
      languageCode?: string;
      name?: string;
      pageSize?: number;
      pageToken?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/attributes", { query: { ...params }, signal: options.signal });
  }

  /** `GET /v4/categories` — lists business categories. */
  mybusinessCategoriesList(
    params: {
      languageCode?: string;
      pageSize?: number;
      pageToken?: string;
      regionCode?: string;
      searchTerm?: string;
      view?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/categories", { query: { ...params }, signal: options.signal });
  }

  /** `GET /v4/categories:batchGet` — resolves categories for GConcept ids. */
  mybusinessCategoriesBatchGet(
    params: { categoryIds?: readonly string[]; languageCode?: string; regionCode?: string; view?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/categories:batchGet", {
      query: {
        categoryIds: params.categoryIds?.join(","),
        languageCode: params.languageCode,
        regionCode: params.regionCode,
        view: params.view,
      },
      signal: options.signal,
    });
  }

  /** `GET /v4/chains:search` — searches chains by display name. */
  mybusinessChainsSearch(
    params: { chainDisplayName?: string; resultCount?: number } = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/chains:search", { query: { ...params }, signal: options.signal });
  }

  /** `POST /v4/googleLocations:search` — searches Google locations matching a request. */
  mybusinessGoogleLocationsSearch(body?: unknown, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", "/v4/googleLocations:search", { body, signal: options.signal });
  }

  /** `DELETE /v4/{name}` — deletes a question written by the current user. */
  mybusinessAccountsLocationsQuestionsDelete(
    params: { name: string; updateMask?: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("DELETE", "/v4/{name}", {
      path: { name: params.name },
      query: { updateMask: params.updateMask },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v4/{name}` — gets the specified chain. */
  mybusinessChainsGet(params: { name: string }, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/v4/{name}", { path: { name: params.name }, signal: options.signal });
  }

  /** `PATCH /v4/{name}` — updates a question written by the current user. */
  mybusinessAccountsLocationsQuestionsPatch(
    params: { name: string; updateMask?: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("PATCH", "/v4/{name}", {
      path: { name: params.name },
      query: { updateMask: params.updateMask },
      body,
      signal: options.signal,
    });
  }

  /** `PUT /v4/{name}` — sets the pubsub notification settings for an account. */
  mybusinessAccountsUpdateNotifications(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("PUT", "/v4/{name}", { path: { name: params.name }, body, signal: options.signal });
  }

  /** `POST /v4/{name}/localPosts:reportInsights` — insights for a set of local posts. */
  mybusinessAccountsLocationsLocalPostsReportInsights(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}/localPosts:reportInsights", {
      path: { name: params.name },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v4/{name}/locations:batchGet` — gets all specified locations. */
  mybusinessAccountsLocationsBatchGet(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}/locations:batchGet", {
      path: { name: params.name },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v4/{name}/locations:batchGetReviews` — reviews for all specified locations. */
  mybusinessAccountsLocationsBatchGetReviews(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}/locations:batchGetReviews", {
      path: { name: params.name },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v4/{name}/locations:reportInsights` — insights on metrics by location. */
  mybusinessAccountsLocationsReportInsights(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}/locations:reportInsights", {
      path: { name: params.name },
      body,
      signal: options.signal,
    });
  }

  /** `DELETE /v4/{name}/reply` — deletes the reply to a review. */
  mybusinessAccountsLocationsReviewsDeleteReply(
    params: { name: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("DELETE", "/v4/{name}/reply", { path: { name: params.name }, signal: options.signal });
  }

  /** `PUT /v4/{name}/reply` — updates (or creates) the reply to a review. */
  mybusinessAccountsLocationsReviewsUpdateReply(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("PUT", "/v4/{name}/reply", { path: { name: params.name }, body, signal: options.signal });
  }

  /** `POST /v4/{name}:accept` — accepts the specified invitation. */
  mybusinessAccountsInvitationsAccept(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}:accept", { path: { name: params.name }, body, signal: options.signal });
  }

  /** `POST /v4/{name}:associate` — associates a location to a place ID. */
  mybusinessAccountsLocationsAssociate(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}:associate", { path: { name: params.name }, body, signal: options.signal });
  }

  /** `POST /v4/{name}:clearAssociation` — clears a location/place association. */
  mybusinessAccountsLocationsClearAssociation(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}:clearAssociation", {
      path: { name: params.name },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v4/{name}:complete` — completes a pending verification. */
  mybusinessAccountsLocationsVerificationsComplete(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}:complete", { path: { name: params.name }, body, signal: options.signal });
  }

  /** `POST /v4/{name}:decline` — declines the specified invitation. */
  mybusinessAccountsInvitationsDecline(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}:decline", { path: { name: params.name }, body, signal: options.signal });
  }

  /** `POST /v4/{name}:fetchVerificationOptions` — eligible verification options. */
  mybusinessAccountsLocationsFetchVerificationOptions(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}:fetchVerificationOptions", {
      path: { name: params.name },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v4/{name}:findMatches` — possible matches for a location. */
  mybusinessAccountsLocationsFindMatches(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}:findMatches", {
      path: { name: params.name },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v4/{name}:generateAccountNumber` — provisions an account number. */
  mybusinessAccountsGenerateAccountNumber(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}:generateAccountNumber", {
      path: { name: params.name },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v4/{name}:getGoogleUpdated` — Google updated Lodging of a location. */
  mybusinessAccountsLocationsLodgingGetGoogleUpdated(
    params: { name: string; readMask?: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/{name}:getGoogleUpdated", {
      path: { name: params.name },
      query: { readMask: params.readMask },
      signal: options.signal,
    });
  }

  /** `GET /v4/{name}:googleUpdated` — Google updated version of a location. */
  mybusinessAccountsLocationsGetGoogleUpdated(
    params: { name: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/{name}:googleUpdated", { path: { name: params.name }, signal: options.signal });
  }

  /** `GET /v4/{name}:recommendGoogleLocations` — recommended Google locations. */
  mybusinessAccountsListRecommendGoogleLocations(
    params: { name: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/{name}:recommendGoogleLocations", {
      path: { name: params.name },
      query: { pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `POST /v4/{name}:report` — reports a Google location. */
  mybusinessGoogleLocationsReport(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}:report", { path: { name: params.name }, body, signal: options.signal });
  }

  /** `POST /v4/{name}:transfer` — moves a location between accounts. */
  mybusinessAccountsLocationsTransfer(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}:transfer", { path: { name: params.name }, body, signal: options.signal });
  }

  /** `POST /v4/{name}:verify` — starts the verification process for a location. */
  mybusinessAccountsLocationsVerify(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}:verify", { path: { name: params.name }, body, signal: options.signal });
  }

  /** `GET /v4/{parent}/admins` — lists admins of a location. */
  mybusinessAccountsLocationsAdminsList(params: { parent: string }, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/v4/{parent}/admins", { path: { parent: params.parent }, signal: options.signal });
  }

  /** `POST /v4/{parent}/admins` — invites an admin for a location. */
  mybusinessAccountsLocationsAdminsCreate(
    params: { parent: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{parent}/admins", {
      path: { parent: params.parent },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v4/{parent}/answers` — answers for a question. */
  mybusinessAccountsLocationsQuestionsAnswersList(
    params: { parent: string; orderBy?: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/{parent}/answers", {
      path: { parent: params.parent },
      query: { orderBy: params.orderBy, pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `DELETE /v4/{parent}/answers:delete` — deletes the user's answer. */
  mybusinessAccountsLocationsQuestionsAnswersDelete(
    params: { parent: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("DELETE", "/v4/{parent}/answers:delete", {
      path: { parent: params.parent },
      signal: options.signal,
    });
  }

  /** `POST /v4/{parent}/answers:upsert` — creates or updates the user's answer. */
  mybusinessAccountsLocationsQuestionsAnswersUpsert(
    params: { parent: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{parent}/answers:upsert", {
      path: { parent: params.parent },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v4/{parent}/insuranceNetworks` — supported insurance networks. */
  mybusinessAccountsLocationsInsuranceNetworksList(
    params: { parent: string; languageCode?: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/{parent}/insuranceNetworks", {
      path: { parent: params.parent },
      query: { languageCode: params.languageCode, pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `GET /v4/{parent}/invitations` — pending invitations for an account. */
  mybusinessAccountsInvitationsList(
    params: { parent: string; targetType?: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/{parent}/invitations", {
      path: { parent: params.parent },
      query: { targetType: params.targetType },
      signal: options.signal,
    });
  }

  /** `GET /v4/{parent}/localPosts` — local posts for a location. */
  mybusinessAccountsLocationsLocalPostsList(
    params: { parent: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/{parent}/localPosts", {
      path: { parent: params.parent },
      query: { pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `POST /v4/{parent}/localPosts` — creates a local post. */
  mybusinessAccountsLocationsLocalPostsCreate(
    params: { parent: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{parent}/localPosts", {
      path: { parent: params.parent },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v4/{parent}/locations` — lists locations of an account. */
  mybusinessAccountsLocationsList(
    params: {
      parent: string;
      filter?: string;
      languageCode?: string;
      orderBy?: string;
      pageSize?: number;
      pageToken?: string;
    },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/{parent}/locations", {
      path: { parent: params.parent },
      query: {
        filter: params.filter,
        languageCode: params.languageCode,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      signal: options.signal,
    });
  }

  /** `POST /v4/{parent}/locations` — creates a location in an account. */
  mybusinessAccountsLocationsCreate(
    params: { parent: string; requestId?: string; validateOnly?: boolean },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{parent}/locations", {
      path: { parent: params.parent },
      query: { requestId: params.requestId, validateOnly: params.validateOnly },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v4/{parent}/media` — media items of a location. */
  mybusinessAccountsLocationsMediaList(
    params: { parent: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/{parent}/media", {
      path: { parent: params.parent },
      query: { pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `POST /v4/{parent}/media` — creates a media item. */
  mybusinessAccountsLocationsMediaCreate(
    params: { parent: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{parent}/media", {
      path: { parent: params.parent },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v4/{parent}/media/customers` — customer contributed media items. */
  mybusinessAccountsLocationsMediaCustomersList(
    params: { parent: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/{parent}/media/customers", {
      path: { parent: params.parent },
      query: { pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `POST /v4/{parent}/media:startUpload` — generates a media data reference. */
  mybusinessAccountsLocationsMediaStartUpload(
    params: { parent: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{parent}/media:startUpload", {
      path: { parent: params.parent },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v4/{parent}/questions` — questions for a location. */
  mybusinessAccountsLocationsQuestionsList(
    params: {
      parent: string;
      answersPerQuestion?: number;
      filter?: string;
      orderBy?: string;
      pageSize?: number;
      pageToken?: string;
    },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/{parent}/questions", {
      path: { parent: params.parent },
      query: {
        answersPerQuestion: params.answersPerQuestion,
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      signal: options.signal,
    });
  }

  /** `POST /v4/{parent}/questions` — adds a question to a location. */
  mybusinessAccountsLocationsQuestionsCreate(
    params: { parent: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{parent}/questions", {
      path: { parent: params.parent },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v4/{parent}/reviews` — reviews for a location. */
  mybusinessAccountsLocationsReviewsList(
    params: { parent: string; orderBy?: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/{parent}/reviews", {
      path: { parent: params.parent },
      query: { orderBy: params.orderBy, pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `GET /v4/{parent}/verifications` — verifications of a location. */
  mybusinessAccountsLocationsVerificationsList(
    params: { parent: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/{parent}/verifications", {
      path: { parent: params.parent },
      query: { pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
