/**
 * Zero-dependency TypeScript SDK for the Azure API Management Logger REST API
 * (`azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimloggers`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const LOGGERS_PATH = "/loggers";

const LOGGER_PATH = "/loggers/{loggerid}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: LOGGERS_PATH, operationId: "Logger_List" },
  { method: "DELETE", path: LOGGER_PATH, operationId: "Logger_Delete" },
  { method: "GET", path: LOGGER_PATH, operationId: "Logger_Get" },
  { method: "PATCH", path: LOGGER_PATH, operationId: "Logger_Update" },
  { method: "PUT", path: LOGGER_PATH, operationId: "Logger_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Supported logger destination types. */
export type LoggerType = "azureEventHub";

/** Logger credentials: event hub name and SendRule connection string. */
export type LoggerCredentials = Readonly<Record<string, string>>;

/** Properties of a Logger entity. */
export interface LoggerContractProperties {
  readonly credentials: LoggerCredentials;
  readonly description?: string;
  readonly isBuffered?: boolean;
  readonly loggerType: LoggerType;
}

/** Logger details. */
export interface LoggerContract {
  readonly id?: string;
  readonly properties?: LoggerContractProperties;
}

/** Paged Logger list representation. */
export interface LoggerCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly LoggerContract[];
}

/** Parameters supplied to the Update Logger operation. */
export interface LoggerUpdateParameters {
  readonly credentials?: LoggerCredentials;
  readonly description?: string;
  readonly isBuffered?: boolean;
  readonly loggerType?: LoggerType;
}

/** Logger update contract. */
export interface LoggerUpdateContract {
  readonly properties?: LoggerUpdateParameters;
}

/** Property-level error contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorBody {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error response contract. */
export interface ErrorResponse {
  readonly error?: ErrorBody;
}

/** Path parameters of the operations bound to a single logger. */
export interface LoggerPathParams {
  loggerid: string;
}

/** Parameters of the logger list operation. */
export interface LoggerListParams {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Parameters of the operations requiring an `If-Match` entity state. */
export interface LoggerConditionalParams extends LoggerPathParams {
  ifMatch: string;
}

/** Parameters of the logger update operation. */
export interface LoggerUpdateParams extends LoggerConditionalParams {
  body: LoggerUpdateContract;
}

/** Parameters of the logger create-or-update operation. */
export interface LoggerCreateParams extends LoggerPathParams {
  body: LoggerContract;
  ifMatch?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root; the OpenAPI server is `{apimBaseUrl}` (e.g. https://svc.management.azure-api.net). */
  baseUrl?: string;
  /** API key sent as the `Authorization` header (`apim_key` security scheme). */
  apiKey?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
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

interface RawResponse {
  readonly status: number;
  readonly ok: boolean;
  readonly text: string;
}

/**
 * A path template compiled once into flat arrays so that expansion performs no
 * regular-expression work and no intermediate allocations per call.
 */
interface CompiledPath {
  readonly literals: readonly string[];
  readonly keys: readonly string[];
}

const pathCache = new Map<string, CompiledPath>();

/** Compile `{key}` templates once and memoize the result by template text. */
function compilePath(template: string): CompiledPath {
  const cached = pathCache.get(template);
  if (cached !== undefined) {
    return cached;
  }
  const literals: string[] = [];
  const keys: string[] = [];
  let last = 0;
  let open = template.indexOf("{");
  while (open >= 0) {
    const close = template.indexOf("}", open + 1);
    if (close < 0) {
      break;
    }
    if (close > open + 1) {
      literals.push(template.slice(last, open));
      keys.push(template.slice(open + 1, close));
      last = close + 1;
    }
    open = template.indexOf("{", open + 1);
  }
  literals.push(template.slice(last));
  const compiled: CompiledPath = { literals, keys };
  pathCache.set(template, compiled);
  return compiled;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-03-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SLASH = 47;
/** Maximum number of interned request URLs kept per client. */
const URL_CACHE_LIMIT = 512;
/** Separator used when serializing query parameters into a cache key. */
const KEY_SEPARATOR = "\u0000";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** True when `code` is a character `encodeURIComponent` leaves untouched. */
function isUnreserved(code: number): boolean {
  if ((code >= 48 && code <= 57) || (code >= 97 && code <= 122)) {
    return true;
  }
  if ((code >= 65 && code <= 90) || code === 45 || code === 46 || code === 95 || code === 126) {
    return true;
  }
  return code === 33 || code === 42 || code === 39 || code === 40 || code === 41;
}

/** Percent-encode a path segment, skipping the encoder for already-safe values. */
function encodePathValue(value: string): string {
  for (let index = 0; index < value.length; index += 1) {
    if (!isUnreserved(value.charCodeAt(index))) {
      return encodeURIComponent(value);
    }
  }
  return value;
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

/**
 * Typed client for the Azure API Management Logger REST API.
 *
 * @example
 * const client = new OrchidClient({ baseUrl: "https://svc.management.azure-api.net", apiKey: key });
 * const loggers = await client.loggersList({ top: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly base: string;
  private readonly origin: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  /**
   * Interned request URLs. Repeated calls for the same path and query reuse one
   * parsed `URL`, which removes the dominant per-call parsing cost. Returned
   * URLs are shared: treat them as read-only.
   */
  private readonly urlCache: Map<string, URL>;

  constructor(options: ClientOptions = {}) {
    const rawBase = options.baseUrl ?? DEFAULT_BASE_URL;
    this.baseUrl = rawBase;
    this.base = rawBase.endsWith("/") ? rawBase.slice(0, -1) : rawBase;
    let origin = "";
    try {
      origin = new URL(this.base).origin;
    } catch {
      origin = "";
    }
    this.origin = origin;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.urlCache = new Map<string, URL>();
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Results are interned per path/query combination, so the returned `URL` is
   * shared between equal requests and must not be mutated by callers.
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const relative = path.charCodeAt(0) === SLASH ? path : `/${path}`;
    let cacheKey = relative;
    if (query !== undefined) {
      for (const key in query) {
        if (!Object.hasOwn(query, key)) {
          continue;
        }
        const value = query[key];
        if (value !== undefined && value !== null && value !== "") {
          cacheKey += `${KEY_SEPARATOR}${key}${KEY_SEPARATOR}${value}`;
        }
      }
    }
    const cached = this.urlCache.get(cacheKey);
    if (cached !== undefined) {
      return cached;
    }
    const url = new URL(this.base + relative);
    const protocol = url.protocol;
    if (protocol !== "https:" && protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (query !== undefined) {
      const searchParams = url.searchParams;
      for (const key in query) {
        if (!Object.hasOwn(query, key)) {
          continue;
        }
        const value = query[key];
        if (value !== undefined && value !== null && value !== "") {
          searchParams.set(key, typeof value === "string" ? value : String(value));
        }
      }
    }
    if (this.urlCache.size >= URL_CACHE_LIMIT) {
      this.urlCache.clear();
    }
    this.urlCache.set(cacheKey, url);
    return url;
  }

  /** Expand `{param}` placeholders of an endpoint path. */
  expandPath(template: string, params: Record<string, string>): string {
    const compiled = compilePath(template);
    const keys = compiled.keys;
    const count = keys.length;
    if (count === 0) {
      return template;
    }
    const literals = compiled.literals;
    if (count === 1) {
      const key = keys[0] as string;
      const value = params[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return (literals[0] as string) + encodePathValue(value) + (literals[1] as string);
    }
    let out = literals[0] as string;
    for (let index = 0; index < count; index += 1) {
      const key = keys[index] as string;
      const value = params[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      out += encodePathValue(value) + (literals[index + 1] as string);
    }
    return out;
  }

  /** `GET /loggers` — lists a collection of loggers in the service instance. */
  async loggersList(
    params: LoggerListParams = {},
    options: RequestOptions = {}
  ): Promise<LoggerCollection> {
    return this.requestJson<LoggerCollection>(
      "GET",
      LOGGERS_PATH,
      {},
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      undefined,
      options
    );
  }

  /** `GET /loggers/{loggerid}` — gets the details of one logger. */
  async loggerGet(params: LoggerPathParams, options: RequestOptions = {}): Promise<LoggerContract> {
    return this.requestJson<LoggerContract>("GET", LOGGER_PATH, this.loggerPath(params), {}, undefined, options);
  }

  /** `DELETE /loggers/{loggerid}` — deletes the specified logger. */
  async loggerDelete(params: LoggerConditionalParams, options: RequestOptions = {}): Promise<void> {
    await this.send("DELETE", LOGGER_PATH, this.loggerPath(params), {}, undefined, options, {
      "If-Match": params.ifMatch,
    });
  }

  /** `PATCH /loggers/{loggerid}` — updates an existing logger. */
  async loggerUpdate(params: LoggerUpdateParams, options: RequestOptions = {}): Promise<void> {
    await this.send("PATCH", LOGGER_PATH, this.loggerPath(params), {}, params.body, options, {
      "If-Match": params.ifMatch,
    });
  }

  /** `PUT /loggers/{loggerid}` — creates or updates a logger. */
  async loggerCreateOrUpdate(
    params: LoggerCreateParams,
    options: RequestOptions = {}
  ): Promise<LoggerContract> {
    const headers: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      headers["If-Match"] = params.ifMatch;
    }
    return this.requestJson<LoggerContract>(
      "PUT",
      LOGGER_PATH,
      this.loggerPath(params),
      {},
      params.body,
      options,
      headers
    );
  }

  private loggerPath(params: LoggerPathParams): Record<string, string> {
    return { loggerid: params.loggerid };
  }

  private async requestJson<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const response = await this.send(method, template, pathParams, query, body, options, extraHeaders);
    return parseBody(response.text, true) as T;
  }

  private async send(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<RawResponse> {
    const path = this.expandPath(template, pathParams);
    const merged: Record<string, QueryValue> = { "api-version": this.apiVersion };
    for (const key in query) {
      if (Object.hasOwn(query, key)) {
        merged[key] = query[key];
      }
    }
    const url = this.buildUrl(path, merged);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        } else if (this.apiKey !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const snapshot: RawResponse = { status: response.status, ok: response.ok, text };
        if (snapshot.ok) {
          return snapshot;
        }
        if (RETRYABLE_STATUS.has(snapshot.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response.headers.get("Retry-After"), attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${snapshot.status} for ${method} ${path}`,
          snapshot.status,
          parseBody(text, false)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(retryAfter: string | null, attempt: number): number {
    const seconds = Number(retryAfter ?? "0");
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
