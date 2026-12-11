/**
 * Zero-dependency TypeScript SDK for the Apideck Vault API
 * (`apisguru-apis-apideck.com-vault-10.0.0-openapi`).
 *
 * One generic request function drives every operation described by the
 * `ROWS` table in `./endpoints`; each operation becomes a thin prototype
 * method so the surface stays complete without hand-written boilerplate.
 * Only Web Standards are used: `fetch`, `URL`, `Headers`, `AbortController`.
 */
import { ROWS, snake, type OperationId } from "./endpoints";
import {
  assertSafeBaseUrl,
  assertSafeHeaderName,
  assertSafeKey,
  encodePathValue,
  sanitizeHeaderValue,
  sanitizeJsonValue,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Scalar value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query object: scalars, `spaceDelimited` arrays and `deepObject` maps. */
export type QueryParams = Readonly<
  Record<string, QueryValue | readonly QueryValue[] | Readonly<Record<string, QueryValue>>>
>;

/** Path template values keyed by the OpenAPI template name. */
export type PathParams = Readonly<Record<string, string | number>>;

/** JSON object shape shared by the loosely typed OpenAPI payloads. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Standard Apideck response envelope. */
export interface ApideckResponse<T> extends JsonObject {
  readonly status_code?: number;
  readonly status?: string;
  readonly data?: T;
  readonly meta?: JsonObject;
  readonly links?: JsonObject;
}

/** A Vault connection for a consumer and connector. */
export interface Connection extends JsonObject {
  readonly id?: string;
  readonly service_id?: string;
  readonly unified_api?: string;
  readonly name?: string;
  readonly enabled?: boolean;
  readonly state?: string;
  readonly auth_type?: string;
  readonly settings?: JsonObject;
}

/** A Vault consumer (user or account). */
export interface Consumer extends JsonObject {
  readonly consumer_id?: string;
  readonly application_id?: string;
  readonly aggregated_request_count?: number;
  readonly metadata?: JsonObject;
}

/** A custom mapping between a connector field and a Unified API field. */
export interface CustomMapping extends JsonObject {
  readonly id?: string;
  readonly key?: string;
  readonly label?: string;
  readonly description?: string | null;
  readonly value?: string;
  readonly required?: boolean;
}

/** A custom field finder returned for a connection resource. */
export interface CustomFieldFinder extends JsonObject {
  readonly id?: string;
  readonly name?: string | null;
  readonly description?: string | null;
  readonly finder?: string;
  readonly value?: unknown;
}

/** A request log entry. */
export interface Log extends JsonObject {
  readonly id?: string;
  readonly http_method?: string;
  readonly path?: string;
  readonly status_code?: number;
  readonly success?: boolean;
  readonly unified_api?: string;
}

/** Session payload accepted by `POST /vault/sessions`. */
export interface Session extends JsonObject {
  readonly consumer_metadata?: JsonObject;
  readonly redirect_uri?: string;
  readonly settings?: JsonObject;
  readonly theme?: JsonObject;
  readonly custom_consumer_settings?: JsonObject;
}

/** Session payload returned by `POST /vault/sessions`. */
export interface SessionResult extends JsonObject {
  readonly session_uri?: string;
  readonly session_token?: string;
}

/** `deepObject` filter accepted by `GET /vault/logs`. */
export type LogsFilter = Readonly<Record<string, QueryValue>>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://unify.apideck.com`. */
  baseUrl?: string;
  /** Apideck application id sent as `x-apideck-app-id`. */
  appId?: string;
  /** Apideck API key sent as a bearer `Authorization` header. */
  apiKey?: string;
  /** Consumer id sent as `x-apideck-consumer-id`. */
  consumerId?: string;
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

/** Parameters for the OAuth authorize redirect. */
export interface AuthorizeParams {
  readonly serviceId: string;
  readonly applicationId: string;
  readonly state: string;
  readonly redirectUri: string;
  readonly scope?: readonly string[];
}

/** Parameters for the OAuth callback. */
export interface CallbackParams {
  readonly state: string;
  readonly code: string;
}

/** Parameters for the OAuth revoke redirect. */
export interface RevokeParams {
  readonly serviceId: string;
  readonly applicationId: string;
  readonly state: string;
  readonly redirectUri: string;
}

/** Parameters for `GET /vault/connections`. */
export interface ConnectionsAllParams {
  readonly api?: string;
  readonly configured?: boolean;
}

/** Identifies one connection. */
export interface ConnectionKeyParams {
  readonly unifiedApi: string;
  readonly serviceId: string;
}

/** Identifies one connection resource. */
export interface ResourceParams extends ConnectionKeyParams {
  readonly resource: string;
}

/** Parameters for `GET /vault/consumers`. */
export interface ConsumersAllParams {
  readonly cursor?: string | null;
  readonly limit?: number;
}

/** Identifies one consumer. */
export interface ConsumerIdParams {
  readonly consumerId: string;
}

/** Parameters for `GET /vault/consumers/{consumer_id}/stats`. */
export interface RequestCountsParams extends ConsumerIdParams {
  readonly startDatetime: string;
  readonly endDatetime: string;
}

/** Identifies one custom mapping. */
export interface CustomMappingParams extends ConnectionKeyParams {
  readonly targetFieldId: string;
}

/** Parameters for `GET /vault/logs`. */
export interface LogsAllParams {
  readonly filter?: LogsFilter;
  readonly cursor?: string | null;
  readonly limit?: number;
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

const BASE_URL = "https://unify.apideck.com";
const RETRYABLE = new Set([429, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 2_000;
const MAX_QUERY_VALUE = 2_048;
const MAX_QUERY_ENTRIES = 64;

interface CallParams {
  readonly path?: PathParams;
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function fillPath(template: string, params: PathParams | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params?.[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathValue(key, value);
  });
}

function queryScalar(key: string, value: QueryValue): string | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  const text = String(value);
  if (/[\r\n\u0000]/.test(text)) {
    throw new Error(`Control character in query parameter: ${key}`);
  }
  if (text.length > MAX_QUERY_VALUE) {
    throw new Error(`Query parameter too long: ${key}`);
  }
  return text;
}

function appendQuery(url: URL, query: QueryParams | undefined): void {
  const entries = Object.entries(query ?? {});
  if (entries.length > MAX_QUERY_ENTRIES) {
    throw new Error("Too many query parameters");
  }
  for (const [rawKey, value] of entries) {
    const key = assertSafeKey(rawKey, "query");
    if (Array.isArray(value)) {
      const parts: string[] = [];
      for (const item of value as readonly QueryValue[]) {
        const text = queryScalar(key, item);
        if (text !== null) {
          parts.push(text);
        }
      }
      if (parts.length > 0) {
        url.searchParams.set(key, parts.join(" "));
      }
      continue;
    }
    if (value === undefined || value === null) {
      continue;
    }
    if (typeof value === "object") {
      for (const [subKey, subValue] of Object.entries(value as Record<string, QueryValue>)) {
        assertSafeKey(subKey, "query filter");
        const text = queryScalar(`${key}[${subKey}]`, subValue);
        if (text !== null) {
          url.searchParams.set(`${key}[${subKey}]`, text);
        }
      }
      continue;
    }
    const text = queryScalar(key, value as QueryValue);
    if (text !== null) {
      url.searchParams.set(key, text);
    }
  }
}

/** Call signature shared by every generated operation method. */
export type Operation = (
  params?: object,
  options?: RequestOptions
) => Promise<ApideckResponse<unknown>>;

/** Operation methods keyed by operation id (one per `ROWS` entry). */
export type Operations = { readonly [K in OperationId]: Operation };

/**
 * Typed client for the Apideck Vault API.
 *
 * Every operation of the OpenAPI document is available as a method named
 * after its `operationId`; each one funnels into {@link OrchidClient.request}.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.APIDECK_KEY, appId: "app" });
 * const connections = await client.connectionsAll({ configured: true });
 */
export interface OrchidClient extends Operations {}

export class OrchidClient {
  readonly baseUrl: string;
  private readonly appId: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly consumerId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly secrets: readonly string[];
  private readonly inFlight = new Map<string, Promise<unknown>>();

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.appId = options.appId;
    this.apiKey = options.apiKey;
    this.consumerId = options.consumerId;
    this.headers = options.headers ?? {};
    this.timeoutMs = bounded(options.timeoutMs, 15_000, 1, 600_000);
    this.maxRetries = bounded(options.maxRetries, 2, 0, 5);
    this.baseDelayMs = bounded(options.baseDelayMs, 50, 0, 5_000);
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.secrets = [options.apiKey, options.appId, options.consumerId].filter(
      (value): value is string => typeof value === "string" && value.length >= 4
    );
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams?: PathParams, query?: QueryParams): URL {
    const base = assertSafeBaseUrl(this.baseUrl);
    const root = base.href.endsWith("/") ? base.href.slice(0, -1) : base.href;
    const filled = fillPath(path.startsWith("/") ? path : `/${path}`, pathParams);
    const url = new URL(`${root}${filled}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("URL credentials are rejected");
    }
    appendQuery(url, query);
    return url;
  }

  /**
   * Run one operation. Camel-cased call parameters are mapped onto the
   * OpenAPI snake_case names, split between path template slots and the
   * query string, and `body` is sent as the JSON payload.
   *
   * `POST .../token` is single-flight: concurrent refreshes for one
   * connection share a single HTTP request, so an OAuth refresh race cannot
   * fire several token exchanges at once.
   */
  request(
    method: string,
    path: string,
    params?: object,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<unknown>> {
    const flat: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(params ?? {})) {
      flat[snake(key)] = value;
    }
    const body = flat.body;
    delete flat.body;
    const slots = new Set(Array.from(path.matchAll(/\{([^}]+)\}/g), (match) => match[1] ?? ""));
    const pathParams: Record<string, string | number> = {};
    const query: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(flat)) {
      if (slots.has(key)) {
        pathParams[key] = value as string | number;
      } else {
        query[key] = value;
      }
    }
    const call: CallParams = {
      path: pathParams,
      query: query as QueryParams,
      body,
      signal: options.signal,
    };
    if (!path.endsWith("/token")) {
      return this.requestJson(method, path, call);
    }
    const key = `${path}:${JSON.stringify(pathParams)}`;
    const pending = this.inFlight.get(key);
    if (pending !== undefined) {
      return pending as Promise<ApideckResponse<unknown>>;
    }
    const request = this.requestJson<ApideckResponse<unknown>>(method, path, call);
    this.inFlight.set(key, request);
    const clear = (): void => {
      this.inFlight.delete(key);
    };
    return request.then(
      (result) => {
        clear();
        return result;
      },
      (error: unknown) => {
        clear();
        throw error;
      }
    );
  }

  /** Redact every configured secret from text bound for an error or log. */
  private redact(text: string): string {
    let out = text;
    for (const secret of this.secrets) {
      out = out.split(secret).join("[REDACTED]");
    }
    return out
      .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]")
      .replace(/(api[_-]?key|token|secret|password)=[^&\s]+/gi, "$1=[REDACTED]");
  }

  private buildHeaders(hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [name, value] of Object.entries(this.headers)) {
      headers.set(assertSafeHeaderName(name), sanitizeHeaderValue(value));
    }
    if (this.appId !== undefined) {
      headers.set("x-apideck-app-id", sanitizeHeaderValue(this.appId));
    }
    if (this.consumerId !== undefined) {
      headers.set("x-apideck-consumer-id", sanitizeHeaderValue(this.consumerId));
    }
    if (this.apiKey !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.apiKey)}`);
    }
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    headers.set("Accept", "application/json");
    return headers;
  }

  private async requestJson<T>(method: string, path: string, params: CallParams): Promise<T> {
    const url = this.buildUrl(path, params.path, params.query);
    const text = await this.send(method, url, params.signal, params.body);
    if (text.length === 0) {
      return undefined as T;
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", 200, null);
    }
  }

  private async send(
    method: string,
    url: URL,
    signal: AbortSignal | undefined,
    body: unknown
  ): Promise<string> {
    const payload = body === undefined ? undefined : JSON.stringify(sanitizeJsonValue(body));
    const where = `${method} ${url.pathname}`;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (signal?.aborted === true) {
        throw new Error(this.redact(`Request aborted: ${where}`));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const init: RequestInit = {
          method,
          headers: this.buildHeaders(payload !== undefined),
          signal: controller.signal,
        };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (response.ok) {
          return text;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          this.redact(`HTTP ${response.status} for ${where}`),
          response.status,
          parseBody(text)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? error.message : "network failure";
        throw new Error(this.redact(`Request failed: ${where}: ${message}`));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(this.redact(`Request failed: ${where}`));
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = (response.headers.get("Retry-After") ?? "").trim();
    const retryAfter = /^\d+$/.test(header) ? Number(header) : 0;
    if (retryAfter > 0) {
      return Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

const proto = OrchidClient.prototype as unknown as Record<string, Operation>;

for (const [method, path, operationId] of ROWS) {
  proto[operationId] = function (this: OrchidClient, params?: object, options?: RequestOptions) {
    return this.request(method, path, params, options);
  };
}

function bounded(value: number | undefined, fallback: number, min: number, max: number): number {
  if (value === undefined || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(Math.max(value, min), max);
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Look up one operation method, refusing an unknown operation id. */
export function operationOf(client: OrchidClient, operationId: string): Operation {
  const run = (client as unknown as Record<string, Operation | undefined>)[operationId];
  if (run === undefined) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return run;
}
