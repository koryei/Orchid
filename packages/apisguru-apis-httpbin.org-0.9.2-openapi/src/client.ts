/**
 * Zero-dependency TypeScript SDK for the httpbin.org HTTP testing service
 * (`apisguru-apis-httpbin.org-0.9.2-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every request path is hardened against SSRF, path traversal, prototype
 * pollution, header injection and credential leakage.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form query map, mirroring httpbin's `freeform` query parameters. */
export type Query = Record<string, QueryValue>;

/** Structured JSON value returned by httpbin. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** How a response body should be decoded. */
export type ResponseKind = "auto" | "json" | "text" | "blob" | "arrayBuffer";

/** Per-call options. */
export interface RequestOptions {
  /** Caller cancellation signal. */
  signal?: AbortSignal;
  /** Query-string parameters appended to the URL. */
  query?: Query;
  /** Request payload, JSON encoded unless it is already a string. */
  body?: unknown;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Redirect handling, defaults to `follow`. */
  redirect?: RequestRedirect;
  /** Response decoding strategy, defaults to content-type sniffing. */
  as?: ResponseKind;
}

/** Constructor options for {@link HttpbinClient}. */
export interface ClientOptions {
  /** API root, defaults to the httpbin.org production server. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for exponential backoff in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Upper bound for a server supplied `Retry-After` in milliseconds (default 2000). */
  maxRetryAfterMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Maximum accepted JSON payload size in bytes (default 1 MiB). */
  maxBodyBytes?: number;
  /** Maximum accepted JSON nesting depth (default 64). */
  maxDepth?: number;
}

/** Body of the `POST`/`PUT` `/redirect-to` operations. */
export interface RedirectToBody {
  url: string;
  status_code?: number;
}

/** Error thrown for non-2xx responses. */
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

/** Error thrown when a response body is malformed, oversized or too deeply nested. */
export class DecodeError extends Error {
  readonly status: number;

  constructor(message: string, status = 0) {
    super(message);
    this.name = "DecodeError";
    this.status = status;
  }
}

/** Error thrown when a request attempt exceeds its configured timeout. */
export class TimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

/** Error thrown when the caller aborted the request. */
export class AbortError extends Error {
  constructor() {
    super("Request aborted by caller");
    this.name = "AbortError";
  }
}

const DEFAULT_BASE_URL = "https://httpbin.org";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const DANGEROUS_KEYS = new Set(["__proto__", "prototype", "constructor"]);
const SECRET_ASSIGNMENT =
  /((?:^|[?&\s"'[,{])(?:token|api_key|apikey|password|passwd|secret|authorization|access_token|refresh_token)["']?\s*[:=]\s*["']?)[^&\s"',}]+/gi;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/absolute-redirect/{n}", operationId: "absoluteRedirect" },
  { method: "DELETE", path: "/anything", operationId: "deleteAnything" },
  { method: "GET", path: "/anything", operationId: "getAnything" },
  { method: "PATCH", path: "/anything", operationId: "patchAnything" },
  { method: "POST", path: "/anything", operationId: "postAnything" },
  { method: "PUT", path: "/anything", operationId: "putAnything" },
  { method: "TRACE", path: "/anything", operationId: "traceAnything" },
  { method: "DELETE", path: "/anything/{anything}", operationId: "deleteAnythingParam" },
  { method: "GET", path: "/anything/{anything}", operationId: "getAnythingParam" },
  { method: "PATCH", path: "/anything/{anything}", operationId: "patchAnythingParam" },
  { method: "POST", path: "/anything/{anything}", operationId: "postAnythingParam" },
  { method: "PUT", path: "/anything/{anything}", operationId: "putAnythingParam" },
  { method: "TRACE", path: "/anything/{anything}", operationId: "traceAnythingParam" },
  { method: "GET", path: "/base64/{value}", operationId: "base64" },
  { method: "GET", path: "/basic-auth/{user}/{passwd}", operationId: "basicAuth" },
  { method: "GET", path: "/bearer", operationId: "bearer" },
  { method: "GET", path: "/brotli", operationId: "brotli" },
  { method: "GET", path: "/bytes/{n}", operationId: "bytes" },
  { method: "GET", path: "/cache", operationId: "cache" },
  { method: "GET", path: "/cache/{value}", operationId: "cacheControl" },
  { method: "GET", path: "/cookies", operationId: "cookies" },
  { method: "GET", path: "/cookies/delete", operationId: "deleteCookies" },
  { method: "GET", path: "/cookies/set", operationId: "setCookies" },
  { method: "GET", path: "/cookies/set/{name}/{value}", operationId: "setNamedCookie" },
  { method: "GET", path: "/deflate", operationId: "deflate" },
  { method: "DELETE", path: "/delay/{delay}", operationId: "deleteDelay" },
  { method: "GET", path: "/delay/{delay}", operationId: "getDelay" },
  { method: "PATCH", path: "/delay/{delay}", operationId: "patchDelay" },
  { method: "POST", path: "/delay/{delay}", operationId: "postDelay" },
  { method: "PUT", path: "/delay/{delay}", operationId: "putDelay" },
  { method: "TRACE", path: "/delay/{delay}", operationId: "traceDelay" },
  { method: "DELETE", path: "/delete", operationId: "deleteRequest" },
  { method: "GET", path: "/deny", operationId: "deny" },
  { method: "GET", path: "/digest-auth/{qop}/{user}/{passwd}", operationId: "digestAuth" },
  { method: "GET", path: "/digest-auth/{qop}/{user}/{passwd}/{algorithm}", operationId: "digestAuthAlgorithm" },
  {
    method: "GET",
    path: "/digest-auth/{qop}/{user}/{passwd}/{algorithm}/{stale_after}",
    operationId: "digestAuthStaleAfter",
  },
  { method: "GET", path: "/drip", operationId: "drip" },
  { method: "GET", path: "/encoding/utf8", operationId: "encodingUtf8" },
  { method: "GET", path: "/etag/{etag}", operationId: "etag" },
  { method: "GET", path: "/get", operationId: "getRequest" },
  { method: "GET", path: "/gzip", operationId: "gzip" },
  { method: "GET", path: "/headers", operationId: "headers" },
  { method: "GET", path: "/hidden-basic-auth/{user}/{passwd}", operationId: "hiddenBasicAuth" },
  { method: "GET", path: "/html", operationId: "html" },
  { method: "GET", path: "/image", operationId: "image" },
  { method: "GET", path: "/image/jpeg", operationId: "imageJpeg" },
  { method: "GET", path: "/image/png", operationId: "imagePng" },
  { method: "GET", path: "/image/svg", operationId: "imageSvg" },
  { method: "GET", path: "/image/webp", operationId: "imageWebp" },
  { method: "GET", path: "/ip", operationId: "ip" },
  { method: "GET", path: "/json", operationId: "json" },
  { method: "GET", path: "/links/{n}/{offset}", operationId: "links" },
  { method: "PATCH", path: "/patch", operationId: "patchRequest" },
  { method: "POST", path: "/post", operationId: "postRequest" },
  { method: "PUT", path: "/put", operationId: "putRequest" },
  { method: "GET", path: "/range/{numbytes}", operationId: "range" },
  { method: "DELETE", path: "/redirect-to", operationId: "deleteRedirectTo" },
  { method: "GET", path: "/redirect-to", operationId: "getRedirectTo" },
  { method: "PATCH", path: "/redirect-to", operationId: "patchRedirectTo" },
  { method: "POST", path: "/redirect-to", operationId: "postRedirectTo" },
  { method: "PUT", path: "/redirect-to", operationId: "putRedirectTo" },
  { method: "TRACE", path: "/redirect-to", operationId: "traceRedirectTo" },
  { method: "GET", path: "/redirect/{n}", operationId: "redirect" },
  { method: "GET", path: "/relative-redirect/{n}", operationId: "relativeRedirect" },
  { method: "GET", path: "/response-headers", operationId: "getResponseHeaders" },
  { method: "POST", path: "/response-headers", operationId: "postResponseHeaders" },
  { method: "GET", path: "/robots.txt", operationId: "robotsTxt" },
  { method: "DELETE", path: "/status/{codes}", operationId: "deleteStatus" },
  { method: "GET", path: "/status/{codes}", operationId: "getStatus" },
  { method: "PATCH", path: "/status/{codes}", operationId: "patchStatus" },
  { method: "POST", path: "/status/{codes}", operationId: "postStatus" },
  { method: "PUT", path: "/status/{codes}", operationId: "putStatus" },
  { method: "TRACE", path: "/status/{codes}", operationId: "traceStatus" },
  { method: "GET", path: "/stream-bytes/{n}", operationId: "streamBytes" },
  { method: "GET", path: "/stream/{n}", operationId: "stream" },
  { method: "GET", path: "/user-agent", operationId: "userAgent" },
  { method: "GET", path: "/uuid", operationId: "uuid" },
  { method: "GET", path: "/xml", operationId: "xml" },
];

/** True when a decoded path contains a `.` or `..` segment. */
function hasTraversal(value: string): boolean {
  return value.split(/[\\/]/).some((segment) => segment === "." || segment === "..");
}

/** Fully decode (up to 3 layers) and reject any traversal segment. */
function assertNoTraversal(value: string, message = "Path traversal blocked"): void {
  let current = value;
  for (let round = 0; round < 3; round += 1) {
    if (hasTraversal(current)) {
      throw new Error(message);
    }
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return;
    }
    if (next === current) {
      return;
    }
    current = next;
  }
  if (hasTraversal(current)) {
    throw new Error(message);
  }
}

/** Validate one path parameter before it is encoded into the URL. */
export function assertSafeSegment(name: string, raw: string): string {
  const value = String(raw);
  if (/[\r\n\0]/.test(value)) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value)) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  assertNoTraversal(value, `Path traversal blocked: ${name}`);
  return value;
}

function fill(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(assertSafeSegment(key, String(value)));
  });
}

/** Reject CRLF / control characters in header names and values. */
export function assertSafeHeader(name: string, value: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  if (/[\r\n\0]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value for ${name}`);
  }
  return value;
}

/** True when a key could pollute an object prototype. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

/** Object.entries that skips prototype-polluting keys. */
export function safeEntries(record: Record<string, unknown> | undefined): [string, unknown][] {
  const source = record ?? {};
  const out: [string, unknown][] = [];
  for (const key of Object.keys(source)) {
    if (isDangerousKey(key)) continue;
    out.push([key, source[key]]);
  }
  return out;
}

/** Redact credentials from an arbitrary value so they never reach logs or errors. */
export function redact(value: unknown): string {
  let text: string;
  if (typeof value === "string") {
    text = value;
  } else {
    try {
      text = JSON.stringify(value) ?? String(value);
    } catch {
      text = String(value);
    }
  }
  return text
    .replace(/(Basic|Bearer|Digest|Token)\s+[A-Za-z0-9._~+/=-]+/gi, "$1 [REDACTED]")
    .replace(SECRET_ASSIGNMENT, "$1[REDACTED]");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Parse a `Retry-After` header into milliseconds.
 *
 * Accepts delta-seconds (`"2"`, `"0"`) and HTTP-dates only. Signed numbers,
 * negative values, empty strings and unparseable text are ignored, and the
 * result is capped so a hostile server cannot stall a request indefinitely.
 */
export function parseRetryAfter(value: string | null, capMs: number): number | null {
  if (value === null) return null;
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const deltaSeconds = /^(\d+(?:\.\d+)?)$/.exec(trimmed);
  if (deltaSeconds !== null) {
    const seconds = Number(deltaSeconds[1]);
    if (!Number.isFinite(seconds) || seconds < 0) return null;
    return Math.min(seconds * 1000, capMs);
  }
  if (/^[+-]?\d/.test(trimmed) || !/[A-Za-z]/.test(trimmed)) return null;
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) return null;
  const delta = date - Date.now();
  if (delta <= 0) return 0;
  return Math.min(delta, capMs);
}

/** Exponential backoff, doubled per attempt and capped at `maxDelayMs`. */
export function backoffDelay(baseDelayMs: number, attempt: number, maxDelayMs: number): number {
  const exponential = baseDelayMs * 2 ** attempt;
  return Math.min(Math.max(exponential, baseDelayMs), maxDelayMs);
}

/** Validate JSON text against size and nesting caps before parsing. */
export function assertBoundedJson(text: string, maxBytes: number, maxDepth: number): unknown {
  if (text.length > maxBytes) {
    throw new DecodeError(`Response payload exceeds ${maxBytes} bytes`);
  }
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (const char of text) {
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }
    if (char === '"') {
      inString = true;
    } else if (char === "{" || char === "[") {
      depth += 1;
      if (depth > maxDepth) {
        throw new DecodeError(`Response payload nesting exceeds ${maxDepth}`);
      }
    } else if (char === "}" || char === "]") {
      depth -= 1;
    }
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new DecodeError("Malformed JSON response body");
  }
}

/** True for statuses that carry no representation at all. */
function isNoContent(status: number): boolean {
  return status === 204 || status === 205 || status === 304;
}

/** Read a response body as text, tolerating an already consumed stream. */
async function readText(response: Response): Promise<string> {
  if (response.bodyUsed) return "";
  try {
    return await response.text();
  } catch {
    throw new DecodeError("Truncated or unreadable response body", response.status);
  }
}

/**
 * Decode a response body.
 *
 * `204`, `205` and `304` responses carry no representation: they decode to
 * `null` (or `""` when text was explicitly requested) instead of throwing, and
 * an empty body with a JSON content type decodes to `null` rather than a parse
 * error.
 */
export async function decodeBody(
  response: Response,
  as: ResponseKind,
  maxBytes: number,
  maxDepth: number
): Promise<unknown> {
  if (as === "blob" || as === "arrayBuffer") {
    if (response.bodyUsed) return as === "blob" ? new Blob([]) : new ArrayBuffer(0);
    return as === "blob" ? await response.blob() : await response.arrayBuffer();
  }
  const noContent = isNoContent(response.status);
  const text = noContent ? "" : await readText(response);
  if (as === "text") return text;
  if (noContent) return null;
  const contentType = response.headers.get("content-type") ?? "";
  const wantsJson = as === "json" || (as === "auto" && contentType.includes("json"));
  if (!wantsJson) return text;
  if (text.trim() === "") return null;
  return assertBoundedJson(text, maxBytes, maxDepth);
}

function formBody(body: RedirectToBody): string {
  const params = new URLSearchParams({ url: body.url });
  if (body.status_code !== undefined) {
    params.set("status_code", String(body.status_code));
  }
  return params.toString();
}

/**
 * Single-flight OAuth-style token refresher: concurrent callers share exactly
 * one in-flight refresh, and a failed refresh never leaks the token.
 */
export class TokenRefresher {
  private token: string | null = null;
  private pending: Promise<string> | null = null;
  private started = 0;
  private readonly refresh: () => Promise<string>;

  constructor(refresh: () => Promise<string>) {
    this.refresh = refresh;
  }

  /** Current token, if one has been obtained. */
  peek(): string | null {
    return this.token;
  }

  /** Number of refresh operations started so far. */
  get refreshes(): number {
    return this.started;
  }

  /** True while a refresh is in flight. */
  get pendingRefresh(): boolean {
    return this.pending !== null;
  }

  /** Get a token, joining any in-flight refresh instead of starting another. */
  async get(): Promise<string> {
    if (this.token !== null) return this.token;
    if (this.pending !== null) return this.pending;
    this.started += 1;
    const pending: Promise<string> = this.refresh().then(
      (token) => {
        if (typeof token !== "string" || token.length === 0 || !/^[A-Za-z0-9._~+/=-]+$/.test(token)) {
          this.pending = null;
          throw new Error("Invalid token format received from refresh endpoint");
        }
        this.token = token;
        this.pending = null;
        return token;
      },
      (error: unknown) => {
        this.pending = null;
        throw new Error(`Token refresh failed: ${redact(error instanceof Error ? error.message : error)}`);
      }
    );
    this.pending = pending;
    return pending;
  }

  /** Drop the cached token, forcing the next caller to refresh. */
  invalidate(): void {
    this.token = null;
  }
}

/** Typed client for the httpbin.org HTTP testing service. */
export class HttpbinClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly defaultHeaders: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly maxRetryAfterMs: number;
  private readonly fetchFn: FetchLike;
  private readonly maxBodyBytes: number;
  private readonly maxDepth: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    let origin = "";
    try {
      const parsed = new URL(this.baseUrl);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        origin = parsed.origin;
      }
    } catch {
      origin = "";
    }
    this.origin = origin;
    this.defaultHeaders = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.maxRetryAfterMs = options.maxRetryAfterMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxBodyBytes = options.maxBodyBytes ?? 1_048_576;
    this.maxDepth = options.maxDepth ?? 64;
  }

  /** Build a same-origin URL for a known endpoint path, blocking SSRF escapes. */
  buildUrl(path: string, query?: Query): URL {
    assertNoTraversal(path);
    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("Credentials in URL blocked");
    }
    if (this.origin === "" || url.origin !== this.origin || url.host !== new URL(base).host) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    assertNoTraversal(url.pathname);
    for (const [key, value] of safeEntries(query as Record<string, unknown> | undefined)) {
      if (value !== undefined && value !== null) {
        url.searchParams.append(key, String(value));
      }
    }
    return url;
  }

  /** Delay before retry `attempt` for a response, honouring a bounded `Retry-After`. */
  private retryDelay(response: Response | null, attempt: number): number {
    if (response !== null) {
      const retryAfter = parseRetryAfter(response.headers.get("Retry-After"), this.maxRetryAfterMs);
      if (retryAfter !== null) return retryAfter;
    }
    return backoffDelay(this.baseDelayMs, attempt, this.maxDelayMs);
  }

  /** One network attempt bounded by the per-attempt timeout and caller signal. */
  private async attempt(url: URL, init: RequestInit, signal: AbortSignal | undefined): Promise<Response> {
    if (signal?.aborted === true) throw new AbortError();
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.timeoutMs);
    const forwardAbort = (): void => controller.abort();
    if (signal !== undefined) {
      signal.addEventListener("abort", forwardAbort, { once: true });
    }
    try {
      return await this.fetchFn(url, { ...init, signal: controller.signal });
    } catch (error) {
      if (timedOut) throw new TimeoutError(this.timeoutMs);
      if (controller.signal.aborted) throw new AbortError();
      throw error;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", forwardAbort);
    }
  }

  /** Low-level request helper shared by every endpoint method. */
  async request<T = Json>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(path, options.query);
    const headers = new Headers();
    for (const [key, value] of safeEntries(this.defaultHeaders as Record<string, unknown>)) {
      headers.set(key, assertSafeHeader(key, String(value)));
    }
    for (const [key, value] of safeEntries(options.headers as Record<string, unknown> | undefined)) {
      headers.set(key, assertSafeHeader(key, String(value)));
    }
    let payload: string | undefined;
    if (options.body !== undefined) {
      if (typeof options.body === "string") {
        payload = options.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(options.body);
      }
    }
    const init: RequestInit = {
      method,
      headers,
      body: payload,
      redirect: options.redirect ?? "follow",
    };

    let lastError: Error | null = null;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      let response: Response;
      try {
        response = await this.attempt(url, init, options.signal);
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        const retryable = lastError instanceof TimeoutError || !(lastError instanceof AbortError);
        if (!retryable || attempt >= this.maxRetries) throw lastError;
        await sleep(this.retryDelay(null, attempt));
        continue;
      }

      if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
        if (response.body !== null) await response.body.cancel().catch(() => undefined);
        await sleep(this.retryDelay(response, attempt));
        continue;
      }

      const observedRedirect = options.redirect === "manual" && response.status >= 300 && response.status < 400;
      if (!response.ok && !observedRedirect) {
        const body = redact(await readText(response));
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, body);
      }

      return (await decodeBody(response, options.as ?? "auto", this.maxBodyBytes, this.maxDepth)) as T;
    }
    throw lastError ?? new Error(`Request failed for ${method} ${path}`);
  }

  /** `GET /absolute-redirect/{n}` — absolutely 302 Redirects n times. */
  absoluteRedirect(n: number, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", fill("/absolute-redirect/{n}", { n }), { ...options, redirect: "manual" });
  }

  /** `DELETE /anything` — returns anything passed in request data. */
  deleteAnything(options: RequestOptions = {}): Promise<Json> {
    return this.request("DELETE", "/anything", options);
  }

  /** `GET /anything` — returns anything passed in request data. */
  getAnything(options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/anything", options);
  }

  /** `PATCH /anything` — returns anything passed in request data. */
  patchAnything(options: RequestOptions = {}): Promise<Json> {
    return this.request("PATCH", "/anything", options);
  }

  /** `POST /anything` — returns anything passed in request data. */
  postAnything(options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", "/anything", options);
  }

  /** `PUT /anything` — returns anything passed in request data. */
  putAnything(options: RequestOptions = {}): Promise<Json> {
    return this.request("PUT", "/anything", options);
  }

  /** `TRACE /anything` — returns anything passed in request data. */
  traceAnything(options: RequestOptions = {}): Promise<Json> {
    return this.request("TRACE", "/anything", options);
  }

  /** `DELETE /anything/{anything}` — returns anything passed in request data. */
  deleteAnythingParam(anything: string, options: RequestOptions = {}): Promise<Json> {
    return this.request("DELETE", fill("/anything/{anything}", { anything }), options);
  }

  /** `GET /anything/{anything}` — returns anything passed in request data. */
  getAnythingParam(anything: string, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", fill("/anything/{anything}", { anything }), options);
  }

  /** `PATCH /anything/{anything}` — returns anything passed in request data. */
  patchAnythingParam(anything: string, options: RequestOptions = {}): Promise<Json> {
    return this.request("PATCH", fill("/anything/{anything}", { anything }), options);
  }

  /** `POST /anything/{anything}` — returns anything passed in request data. */
  postAnythingParam(anything: string, options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", fill("/anything/{anything}", { anything }), options);
  }

  /** `PUT /anything/{anything}` — returns anything passed in request data. */
  putAnythingParam(anything: string, options: RequestOptions = {}): Promise<Json> {
    return this.request("PUT", fill("/anything/{anything}", { anything }), options);
  }

  /** `TRACE /anything/{anything}` — returns anything passed in request data. */
  traceAnythingParam(anything: string, options: RequestOptions = {}): Promise<Json> {
    return this.request("TRACE", fill("/anything/{anything}", { anything }), options);
  }

  /** `GET /base64/{value}` — decodes base64url-encoded string. */
  base64(value: string, options: RequestOptions = {}): Promise<string> {
    return this.request("GET", fill("/base64/{value}", { value }), { ...options, as: "text" });
  }

  /** `GET /basic-auth/{user}/{passwd}` — HTTP Basic Auth challenge. */
  basicAuth(user: string, passwd: string, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", fill("/basic-auth/{user}/{passwd}", { user, passwd }), options);
  }

  /** `GET /bearer` — bearer token authentication. */
  bearer(options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/bearer", options);
  }

  /** `GET /brotli` — returns Brotli-encoded data. */
  brotli(options: RequestOptions = {}): Promise<ArrayBuffer> {
    return this.request("GET", "/brotli", { ...options, as: "arrayBuffer" });
  }

  /** `GET /bytes/{n}` — returns n random bytes. */
  bytes(n: number, options: RequestOptions = {}): Promise<ArrayBuffer> {
    return this.request("GET", fill("/bytes/{n}", { n }), { ...options, as: "arrayBuffer" });
  }

  /** `GET /cache` — returns a 304 when conditional headers are present. */
  cache(options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/cache", options);
  }

  /** `GET /cache/{value}` — sets a Cache-Control header for n seconds. */
  cacheControl(value: number, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", fill("/cache/{value}", { value }), options);
  }

  /** `GET /cookies` — returns cookie data. */
  cookies(options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/cookies", options);
  }

  /** `GET /cookies/delete` — deletes cookies provided by the query string. */
  deleteCookies(query: Query = {}, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/cookies/delete", { ...options, query, redirect: "manual" });
  }

  /** `GET /cookies/set` — sets cookies provided by the query string. */
  setCookies(query: Query = {}, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/cookies/set", { ...options, query, redirect: "manual" });
  }

  /** `GET /cookies/set/{name}/{value}` — sets one cookie and redirects. */
  setNamedCookie(name: string, value: string, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", fill("/cookies/set/{name}/{value}", { name, value }), {
      ...options,
      redirect: "manual",
    });
  }

  /** `GET /deflate` — returns Deflate-encoded data. */
  deflate(options: RequestOptions = {}): Promise<ArrayBuffer> {
    return this.request("GET", "/deflate", { ...options, as: "arrayBuffer" });
  }

  /** `DELETE /delay/{delay}` — delayed response (max 10 seconds). */
  deleteDelay(delay: number, options: RequestOptions = {}): Promise<Json> {
    return this.request("DELETE", fill("/delay/{delay}", { delay }), options);
  }

  /** `GET /delay/{delay}` — delayed response (max 10 seconds). */
  getDelay(delay: number, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", fill("/delay/{delay}", { delay }), options);
  }

  /** `PATCH /delay/{delay}` — delayed response (max 10 seconds). */
  patchDelay(delay: number, options: RequestOptions = {}): Promise<Json> {
    return this.request("PATCH", fill("/delay/{delay}", { delay }), options);
  }

  /** `POST /delay/{delay}` — delayed response (max 10 seconds). */
  postDelay(delay: number, options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", fill("/delay/{delay}", { delay }), options);
  }

  /** `PUT /delay/{delay}` — delayed response (max 10 seconds). */
  putDelay(delay: number, options: RequestOptions = {}): Promise<Json> {
    return this.request("PUT", fill("/delay/{delay}", { delay }), options);
  }

  /** `TRACE /delay/{delay}` — delayed response (max 10 seconds). */
  traceDelay(delay: number, options: RequestOptions = {}): Promise<Json> {
    return this.request("TRACE", fill("/delay/{delay}", { delay }), options);
  }

  /** `DELETE /delete` — the request's DELETE parameters. */
  deleteRequest(options: RequestOptions = {}): Promise<Json> {
    return this.request("DELETE", "/delete", options);
  }

  /** `GET /deny` — returns a page denied by robots.txt rules. */
  deny(options: RequestOptions = {}): Promise<string> {
    return this.request("GET", "/deny", { ...options, as: "text" });
  }

  /** `GET /digest-auth/{qop}/{user}/{passwd}` — Digest Auth challenge. */
  digestAuth(qop: string, user: string, passwd: string, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", fill("/digest-auth/{qop}/{user}/{passwd}", { qop, user, passwd }), options);
  }

  /** `GET /digest-auth/{qop}/{user}/{passwd}/{algorithm}` — Digest Auth with algorithm. */
  digestAuthAlgorithm(
    qop: string,
    user: string,
    passwd: string,
    algorithm: string,
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.request(
      "GET",
      fill("/digest-auth/{qop}/{user}/{passwd}/{algorithm}", { qop, user, passwd, algorithm }),
      options
    );
  }

  /** `GET /digest-auth/{qop}/{user}/{passwd}/{algorithm}/{stale_after}` — Digest Auth with stale_after. */
  digestAuthStaleAfter(
    qop: string,
    user: string,
    passwd: string,
    algorithm: string,
    staleAfter: string,
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.request(
      "GET",
      fill("/digest-auth/{qop}/{user}/{passwd}/{algorithm}/{stale_after}", {
        qop,
        user,
        passwd,
        algorithm,
        stale_after: staleAfter,
      }),
      options
    );
  }

  /** `GET /drip` — drips data over a duration after an optional initial delay. */
  drip(
    params: { duration?: number; numbytes?: number; code?: number; delay?: number } = {},
    options: RequestOptions = {}
  ): Promise<ArrayBuffer> {
    return this.request("GET", "/drip", {
      ...options,
      query: { ...params, ...options.query },
      as: "arrayBuffer",
    });
  }

  /** `GET /encoding/utf8` — returns a UTF-8 encoded body. */
  encodingUtf8(options: RequestOptions = {}): Promise<string> {
    return this.request("GET", "/encoding/utf8", { ...options, as: "text" });
  }

  /** `GET /etag/{etag}` — conditional ETag handling. */
  etag(etag: string, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", fill("/etag/{etag}", { etag }), options);
  }

  /** `GET /get` — the request's query parameters. */
  getRequest(options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/get", options);
  }

  /** `GET /gzip` — returns GZip-encoded data. */
  gzip(options: RequestOptions = {}): Promise<ArrayBuffer> {
    return this.request("GET", "/gzip", { ...options, as: "arrayBuffer" });
  }

  /** `GET /headers` — the incoming request's HTTP headers. */
  headers(options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/headers", options);
  }

  /** `GET /hidden-basic-auth/{user}/{passwd}` — HTTP Basic Auth without a challenge. */
  hiddenBasicAuth(user: string, passwd: string, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", fill("/hidden-basic-auth/{user}/{passwd}", { user, passwd }), options);
  }

  /** `GET /html` — a simple HTML document. */
  html(options: RequestOptions = {}): Promise<string> {
    return this.request("GET", "/html", { ...options, as: "text" });
  }

  /** `GET /image` — a simple image of the type suggested by Accept. */
  image(options: RequestOptions = {}): Promise<ArrayBuffer> {
    return this.request("GET", "/image", { ...options, as: "arrayBuffer" });
  }

  /** `GET /image/jpeg` — a simple JPEG image. */
  imageJpeg(options: RequestOptions = {}): Promise<ArrayBuffer> {
    return this.request("GET", "/image/jpeg", { ...options, as: "arrayBuffer" });
  }

  /** `GET /image/png` — a simple PNG image. */
  imagePng(options: RequestOptions = {}): Promise<ArrayBuffer> {
    return this.request("GET", "/image/png", { ...options, as: "arrayBuffer" });
  }

  /** `GET /image/svg` — a simple SVG image. */
  imageSvg(options: RequestOptions = {}): Promise<string> {
    return this.request("GET", "/image/svg", { ...options, as: "text" });
  }

  /** `GET /image/webp` — a simple WEBP image. */
  imageWebp(options: RequestOptions = {}): Promise<ArrayBuffer> {
    return this.request("GET", "/image/webp", { ...options, as: "arrayBuffer" });
  }

  /** `GET /ip` — the requester's IP address. */
  ip(options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/ip", options);
  }

  /** `GET /json` — a simple JSON document. */
  json(options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/json", options);
  }

  /** `GET /links/{n}/{offset}` — a page containing n links to other pages. */
  links(n: number, offset: number, options: RequestOptions = {}): Promise<string> {
    return this.request("GET", fill("/links/{n}/{offset}", { n, offset }), { ...options, as: "text" });
  }

  /** `PATCH /patch` — the request's PATCH parameters. */
  patchRequest(options: RequestOptions = {}): Promise<Json> {
    return this.request("PATCH", "/patch", options);
  }

  /** `POST /post` — the request's POST parameters. */
  postRequest(options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", "/post", options);
  }

  /** `PUT /put` — the request's PUT parameters. */
  putRequest(options: RequestOptions = {}): Promise<Json> {
    return this.request("PUT", "/put", options);
  }

  /** `GET /range/{numbytes}` — streams n random bytes with chunked encoding. */
  range(numbytes: number, options: RequestOptions = {}): Promise<ArrayBuffer> {
    return this.request("GET", fill("/range/{numbytes}", { numbytes }), { ...options, as: "arrayBuffer" });
  }

  /** `DELETE /redirect-to` — 302/3XX redirect to the given URL. */
  deleteRedirectTo(options: RequestOptions = {}): Promise<Json> {
    return this.request("DELETE", "/redirect-to", { ...options, redirect: "manual" });
  }

  /** `GET /redirect-to` — 302/3XX redirect to the given URL. */
  getRedirectTo(url: string, statusCode?: number, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/redirect-to", {
      ...options,
      query: { url, status_code: statusCode, ...options.query },
      redirect: "manual",
    });
  }

  /** `PATCH /redirect-to` — 302/3XX redirect to the given URL. */
  patchRedirectTo(options: RequestOptions = {}): Promise<Json> {
    return this.request("PATCH", "/redirect-to", { ...options, redirect: "manual" });
  }

  /** `POST /redirect-to` — 302/3XX redirect to the given URL (form body). */
  postRedirectTo(body: RedirectToBody, options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", "/redirect-to", {
      ...options,
      headers: { "Content-Type": "application/x-www-form-urlencoded", ...options.headers },
      body: formBody(body),
      redirect: "manual",
    });
  }

  /** `PUT /redirect-to` — 302/3XX redirect to the given URL (form body). */
  putRedirectTo(body: RedirectToBody, options: RequestOptions = {}): Promise<Json> {
    return this.request("PUT", "/redirect-to", {
      ...options,
      headers: { "Content-Type": "application/x-www-form-urlencoded", ...options.headers },
      body: formBody(body),
      redirect: "manual",
    });
  }

  /** `TRACE /redirect-to` — 302/3XX redirect to the given URL. */
  traceRedirectTo(options: RequestOptions = {}): Promise<Json> {
    return this.request("TRACE", "/redirect-to", { ...options, redirect: "manual" });
  }

  /** `GET /redirect/{n}` — 302 redirects n times. */
  redirect(n: number, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", fill("/redirect/{n}", { n }), { ...options, redirect: "manual" });
  }

  /** `GET /relative-redirect/{n}` — relatively 302 redirects n times. */
  relativeRedirect(n: number, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", fill("/relative-redirect/{n}", { n }), { ...options, redirect: "manual" });
  }

  /** `GET /response-headers` — returns response headers from the query string. */
  getResponseHeaders(query: Query = {}, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/response-headers", { ...options, query });
  }

  /** `POST /response-headers` — returns response headers from the query string. */
  postResponseHeaders(query: Query = {}, options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", "/response-headers", { ...options, query });
  }

  /** `GET /robots.txt` — some robots.txt rules. */
  robotsTxt(options: RequestOptions = {}): Promise<string> {
    return this.request("GET", "/robots.txt", { ...options, as: "text" });
  }

  /** `DELETE /status/{codes}` — return the given status code. */
  deleteStatus(codes: string, options: RequestOptions = {}): Promise<Json> {
    return this.request("DELETE", fill("/status/{codes}", { codes }), options);
  }

  /** `GET /status/{codes}` — return the given status code. */
  getStatus(codes: string, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", fill("/status/{codes}", { codes }), options);
  }

  /** `PATCH /status/{codes}` — return the given status code. */
  patchStatus(codes: string, options: RequestOptions = {}): Promise<Json> {
    return this.request("PATCH", fill("/status/{codes}", { codes }), options);
  }

  /** `POST /status/{codes}` — return the given status code. */
  postStatus(codes: string, options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", fill("/status/{codes}", { codes }), options);
  }

  /** `PUT /status/{codes}` — return the given status code. */
  putStatus(codes: string, options: RequestOptions = {}): Promise<Json> {
    return this.request("PUT", fill("/status/{codes}", { codes }), options);
  }

  /** `TRACE /status/{codes}` — return the given status code. */
  traceStatus(codes: string, options: RequestOptions = {}): Promise<Json> {
    return this.request("TRACE", fill("/status/{codes}", { codes }), options);
  }

  /** `GET /stream-bytes/{n}` — streams n random bytes. */
  streamBytes(n: number, options: RequestOptions = {}): Promise<ArrayBuffer> {
    return this.request("GET", fill("/stream-bytes/{n}", { n }), { ...options, as: "arrayBuffer" });
  }

  /** `GET /stream/{n}` — stream n JSON responses. */
  stream(n: number, options: RequestOptions = {}): Promise<string> {
    return this.request("GET", fill("/stream/{n}", { n }), { ...options, as: "text" });
  }

  /** `GET /user-agent` — the incoming request's User-Agent header. */
  userAgent(options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/user-agent", options);
  }

  /** `GET /uuid` — a UUID4. */
  uuid(options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/uuid", options);
  }

  /** `GET /xml` — a simple XML document. */
  xml(options: RequestOptions = {}): Promise<string> {
    return this.request("GET", "/xml", { ...options, as: "text" });
  }
}

/** Convenience factory mirroring `new HttpbinClient(options)`. */
export function createClient(options: ClientOptions = {}): HttpbinClient {
  return new HttpbinClient(options);
}
