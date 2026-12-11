/**
 * Zero-dependency TypeScript SDK for the Apideck Vault API
 * (`apisguru-apis-apideck.com-vault-10.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every request is hardened: same-origin only, path parameters are validated
 * against traversal, headers against CRLF injection, and payloads are bounded
 * and stripped of prototype-polluting keys.
 */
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
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/vault/authorize/{service_id}/{application_id}",
    operationId: "connectionsAuthorize",
  },
  { method: "GET", path: "/vault/callback", operationId: "connectionsCallback" },
  { method: "GET", path: "/vault/connections", operationId: "connectionsAll" },
  {
    method: "DELETE",
    path: "/vault/connections/{unified_api}/{service_id}",
    operationId: "connectionsDelete",
  },
  {
    method: "GET",
    path: "/vault/connections/{unified_api}/{service_id}",
    operationId: "connectionsOne",
  },
  {
    method: "PATCH",
    path: "/vault/connections/{unified_api}/{service_id}",
    operationId: "connectionsUpdate",
  },
  {
    method: "POST",
    path: "/vault/connections/{unified_api}/{service_id}",
    operationId: "connectionsAdd",
  },
  {
    method: "POST",
    path: "/vault/connections/{unified_api}/{service_id}/import",
    operationId: "connectionsImport",
  },
  {
    method: "POST",
    path: "/vault/connections/{unified_api}/{service_id}/token",
    operationId: "connectionsToken",
  },
  {
    method: "GET",
    path: "/vault/connections/{unified_api}/{service_id}/{resource}/config",
    operationId: "connectionSettingsAll",
  },
  {
    method: "PATCH",
    path: "/vault/connections/{unified_api}/{service_id}/{resource}/config",
    operationId: "connectionSettingsUpdate",
  },
  {
    method: "GET",
    path: "/vault/connections/{unified_api}/{service_id}/{resource}/custom-fields",
    operationId: "customFieldsAll",
  },
  {
    method: "GET",
    path: "/vault/connections/{unified_api}/{service_id}/{resource}/example",
    operationId: "connectionsExample",
  },
  {
    method: "GET",
    path: "/vault/connections/{unified_api}/{service_id}/{resource}/schema",
    operationId: "connectionsSchema",
  },
  { method: "GET", path: "/vault/consumers", operationId: "consumersAll" },
  { method: "POST", path: "/vault/consumers", operationId: "consumersAdd" },
  { method: "DELETE", path: "/vault/consumers/{consumer_id}", operationId: "consumersDelete" },
  { method: "GET", path: "/vault/consumers/{consumer_id}", operationId: "consumersOne" },
  { method: "PATCH", path: "/vault/consumers/{consumer_id}", operationId: "consumersUpdate" },
  {
    method: "GET",
    path: "/vault/consumers/{consumer_id}/stats",
    operationId: "consumerRequestCountsAll",
  },
  {
    method: "DELETE",
    path: "/vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}",
    operationId: "customMappingsDelete",
  },
  {
    method: "GET",
    path: "/vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}",
    operationId: "customMappingsOne",
  },
  {
    method: "PATCH",
    path: "/vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}",
    operationId: "customMappingsUpdate",
  },
  {
    method: "POST",
    path: "/vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}",
    operationId: "customMappingsAdd",
  },
  { method: "GET", path: "/vault/logs", operationId: "logsAll" },
  {
    method: "GET",
    path: "/vault/revoke/{service_id}/{application_id}",
    operationId: "connectionsRevoke",
  },
  { method: "POST", path: "/vault/sessions", operationId: "sessionsCreate" },
];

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

const DEFAULT_BASE_URL = "https://unify.apideck.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 2_000;
const MAX_QUERY_VALUE = 2_048;
const MAX_QUERY_ENTRIES = 64;

interface CallParams {
  readonly path?: PathParams;
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

interface RawResponse {
  readonly text: string;
  readonly contentType: string;
}

function isArrayValue(value: unknown): value is readonly QueryValue[] {
  return Array.isArray(value);
}

function isPresent(value: QueryValue): boolean {
  return value !== undefined && value !== null && value !== "";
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
  if (!isPresent(value)) {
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
    if (isArrayValue(value)) {
      const parts: string[] = [];
      for (const item of value) {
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
      for (const [subKey, subValue] of Object.entries(value)) {
        assertSafeKey(subKey, "query filter");
        const text = queryScalar(`${key}[${subKey}]`, subValue);
        if (text !== null) {
          url.searchParams.set(`${key}[${subKey}]`, text);
        }
      }
      continue;
    }
    const text = queryScalar(key, value);
    if (text !== null) {
      url.searchParams.set(key, text);
    }
  }
}

function assertSameOrigin(target: URL, base: URL): void {
  if (target.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
}

/**
 * Typed client for the Apideck Vault API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.APIDECK_KEY, appId: "app" });
 * const connections = await client.connectionsAll({ configured: true });
 */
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
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
    assertSameOrigin(url, base);
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("URL credentials are rejected");
    }
    appendQuery(url, query);
    return url;
  }

  /** `GET /vault/authorize/{service_id}/{application_id}` — OAuth authorize redirect. */
  async connectionsAuthorize(
    params: AuthorizeParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<JsonObject> | undefined> {
    return this.requestJson<ApideckResponse<JsonObject> | undefined>(
      "GET",
      "/vault/authorize/{service_id}/{application_id}",
      {
        path: { service_id: params.serviceId, application_id: params.applicationId },
        query: { state: params.state, redirect_uri: params.redirectUri, scope: params.scope },
        signal: options.signal,
      }
    );
  }

  /** `GET /vault/callback` — OAuth callback redirect. */
  async connectionsCallback(
    params: CallbackParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<JsonObject> | undefined> {
    return this.requestJson<ApideckResponse<JsonObject> | undefined>("GET", "/vault/callback", {
      query: { state: params.state, code: params.code },
      signal: options.signal,
    });
  }

  /** `GET /vault/connections` — list every configured connection. */
  async connectionsAll(
    params: ConnectionsAllParams = {},
    options: RequestOptions = {}
  ): Promise<ApideckResponse<readonly Connection[]>> {
    return this.requestJson("GET", "/vault/connections", {
      query: { api: params.api, configured: params.configured },
      signal: options.signal,
    });
  }

  /** `DELETE /vault/connections/{unified_api}/{service_id}` — delete a connection. */
  async connectionsDelete(
    params: ConnectionKeyParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<JsonObject> | undefined> {
    return this.requestJson<ApideckResponse<JsonObject> | undefined>(
      "DELETE",
      "/vault/connections/{unified_api}/{service_id}",
      { path: this.connectionPath(params), signal: options.signal }
    );
  }

  /** `GET /vault/connections/{unified_api}/{service_id}` — get a connection. */
  async connectionsOne(
    params: ConnectionKeyParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<Connection>> {
    return this.requestJson("GET", "/vault/connections/{unified_api}/{service_id}", {
      path: this.connectionPath(params),
      signal: options.signal,
    });
  }

  /** `PATCH /vault/connections/{unified_api}/{service_id}` — update a connection. */
  async connectionsUpdate(
    params: ConnectionKeyParams & { readonly body: Connection },
    options: RequestOptions = {}
  ): Promise<ApideckResponse<Connection>> {
    return this.requestJson("PATCH", "/vault/connections/{unified_api}/{service_id}", {
      path: this.connectionPath(params),
      body: params.body,
      signal: options.signal,
    });
  }

  /** `POST /vault/connections/{unified_api}/{service_id}` — create a connection. */
  async connectionsAdd(
    params: ConnectionKeyParams & { readonly body: Connection },
    options: RequestOptions = {}
  ): Promise<ApideckResponse<Connection>> {
    return this.requestJson("POST", "/vault/connections/{unified_api}/{service_id}", {
      path: this.connectionPath(params),
      body: params.body,
      signal: options.signal,
    });
  }

  /** `POST /vault/connections/{unified_api}/{service_id}/import` — import credentials. */
  async connectionsImport(
    params: ConnectionKeyParams & { readonly body: JsonObject },
    options: RequestOptions = {}
  ): Promise<ApideckResponse<Connection>> {
    return this.requestJson("POST", "/vault/connections/{unified_api}/{service_id}/import", {
      path: this.connectionPath(params),
      body: params.body,
      signal: options.signal,
    });
  }

  /**
   * `POST /vault/connections/{unified_api}/{service_id}/token` — store an access token.
   *
   * Single-flight: concurrent calls for the same connection share one request,
   * so an OAuth refresh race cannot fire several token exchanges at once.
   */
  async connectionsToken(
    params: ConnectionKeyParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<Connection>> {
    const path = this.connectionPath(params);
    const key = `token:${String(path.unified_api)}:${String(path.service_id)}`;
    const pending = this.inFlight.get(key);
    if (pending !== undefined) {
      return pending as Promise<ApideckResponse<Connection>>;
    }
    const request = this.requestJson<ApideckResponse<Connection>>(
      "POST",
      "/vault/connections/{unified_api}/{service_id}/token",
      { path, signal: options.signal }
    );
    this.inFlight.set(key, request);
    try {
      const result = await request;
      this.inFlight.delete(key);
      return result;
    } catch (error) {
      this.inFlight.delete(key);
      throw error;
    }
  }

  /** `GET /vault/connections/{unified_api}/{service_id}/{resource}/config` — resource settings. */
  async connectionSettingsAll(
    params: ResourceParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<Connection>> {
    return this.requestJson(
      "GET",
      "/vault/connections/{unified_api}/{service_id}/{resource}/config",
      { path: this.resourcePath(params), signal: options.signal }
    );
  }

  /** `PATCH /vault/connections/{unified_api}/{service_id}/{resource}/config` — update settings. */
  async connectionSettingsUpdate(
    params: ResourceParams & { readonly body: Connection },
    options: RequestOptions = {}
  ): Promise<ApideckResponse<Connection>> {
    return this.requestJson(
      "PATCH",
      "/vault/connections/{unified_api}/{service_id}/{resource}/config",
      { path: this.resourcePath(params), body: params.body, signal: options.signal }
    );
  }

  /** `GET /vault/connections/{unified_api}/{service_id}/{resource}/custom-fields`. */
  async customFieldsAll(
    params: ResourceParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<readonly CustomFieldFinder[]>> {
    return this.requestJson(
      "GET",
      "/vault/connections/{unified_api}/{service_id}/{resource}/custom-fields",
      { path: this.resourcePath(params), signal: options.signal }
    );
  }

  /** `GET /vault/connections/{unified_api}/{service_id}/{resource}/example`. */
  async connectionsExample(
    params: ResourceParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<JsonObject>> {
    return this.requestJson(
      "GET",
      "/vault/connections/{unified_api}/{service_id}/{resource}/example",
      { path: this.resourcePath(params), signal: options.signal }
    );
  }

  /** `GET /vault/connections/{unified_api}/{service_id}/{resource}/schema`. */
  async connectionsSchema(
    params: ResourceParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<JsonObject>> {
    return this.requestJson(
      "GET",
      "/vault/connections/{unified_api}/{service_id}/{resource}/schema",
      { path: this.resourcePath(params), signal: options.signal }
    );
  }

  /** `GET /vault/consumers` — list consumers. */
  async consumersAll(
    params: ConsumersAllParams = {},
    options: RequestOptions = {}
  ): Promise<ApideckResponse<readonly Consumer[]>> {
    return this.requestJson("GET", "/vault/consumers", {
      query: { cursor: params.cursor, limit: params.limit },
      signal: options.signal,
    });
  }

  /** `POST /vault/consumers` — create a consumer. */
  async consumersAdd(
    params: { readonly body: Consumer } = { body: {} },
    options: RequestOptions = {}
  ): Promise<ApideckResponse<Consumer>> {
    return this.requestJson("POST", "/vault/consumers", {
      body: params.body,
      signal: options.signal,
    });
  }

  /** `DELETE /vault/consumers/{consumer_id}` — delete a consumer and its connections. */
  async consumersDelete(
    params: ConsumerIdParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<JsonObject>> {
    return this.requestJson("DELETE", "/vault/consumers/{consumer_id}", {
      path: { consumer_id: params.consumerId },
      signal: options.signal,
    });
  }

  /** `GET /vault/consumers/{consumer_id}` — get a consumer. */
  async consumersOne(
    params: ConsumerIdParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<Consumer>> {
    return this.requestJson("GET", "/vault/consumers/{consumer_id}", {
      path: { consumer_id: params.consumerId },
      signal: options.signal,
    });
  }

  /** `PATCH /vault/consumers/{consumer_id}` — update consumer metadata. */
  async consumersUpdate(
    params: ConsumerIdParams & { readonly body: JsonObject },
    options: RequestOptions = {}
  ): Promise<ApideckResponse<Consumer>> {
    return this.requestJson("PATCH", "/vault/consumers/{consumer_id}", {
      path: { consumer_id: params.consumerId },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET /vault/consumers/{consumer_id}/stats` — request counts in a date range. */
  async consumerRequestCountsAll(
    params: RequestCountsParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<JsonObject>> {
    return this.requestJson("GET", "/vault/consumers/{consumer_id}/stats", {
      path: { consumer_id: params.consumerId },
      query: { start_datetime: params.startDatetime, end_datetime: params.endDatetime },
      signal: options.signal,
    });
  }

  /** `DELETE .../{target_field_id}` — delete a custom mapping. */
  async customMappingsDelete(
    params: CustomMappingParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<JsonObject> | undefined> {
    return this.requestJson<ApideckResponse<JsonObject> | undefined>(
      "DELETE",
      "/vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}",
      { path: this.customMappingPath(params), signal: options.signal }
    );
  }

  /** `GET .../{target_field_id}` — get a custom mapping. */
  async customMappingsOne(
    params: CustomMappingParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<CustomMapping>> {
    return this.requestJson(
      "GET",
      "/vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}",
      { path: this.customMappingPath(params), signal: options.signal }
    );
  }

  /** `PATCH .../{target_field_id}` — update a custom mapping. */
  async customMappingsUpdate(
    params: CustomMappingParams & { readonly body: JsonObject },
    options: RequestOptions = {}
  ): Promise<ApideckResponse<CustomMapping>> {
    return this.requestJson(
      "PATCH",
      "/vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}",
      { path: this.customMappingPath(params), body: params.body, signal: options.signal }
    );
  }

  /** `POST .../{target_field_id}` — create a custom mapping. */
  async customMappingsAdd(
    params: CustomMappingParams & { readonly body: JsonObject },
    options: RequestOptions = {}
  ): Promise<ApideckResponse<CustomMapping>> {
    return this.requestJson(
      "POST",
      "/vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}",
      { path: this.customMappingPath(params), body: params.body, signal: options.signal }
    );
  }

  /** `GET /vault/logs` — list consumer request logs. */
  async logsAll(
    params: LogsAllParams = {},
    options: RequestOptions = {}
  ): Promise<ApideckResponse<readonly Log[]>> {
    return this.requestJson("GET", "/vault/logs", {
      query: { filter: params.filter, cursor: params.cursor, limit: params.limit },
      signal: options.signal,
    });
  }

  /** `GET /vault/revoke/{service_id}/{application_id}` — OAuth revoke redirect. */
  async connectionsRevoke(
    params: RevokeParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<JsonObject> | undefined> {
    return this.requestJson<ApideckResponse<JsonObject> | undefined>(
      "GET",
      "/vault/revoke/{service_id}/{application_id}",
      {
        path: { service_id: params.serviceId, application_id: params.applicationId },
        query: { state: params.state, redirect_uri: params.redirectUri },
        signal: options.signal,
      }
    );
  }

  /** `POST /vault/sessions` — create a Hosted Vault session. */
  async sessionsCreate(
    params: { readonly body?: Session } = {},
    options: RequestOptions = {}
  ): Promise<ApideckResponse<SessionResult>> {
    return this.requestJson("POST", "/vault/sessions", {
      body: params.body,
      signal: options.signal,
    });
  }

  private connectionPath(params: ConnectionKeyParams): PathParams {
    return { unified_api: params.unifiedApi, service_id: params.serviceId };
  }

  private resourcePath(params: ResourceParams): PathParams {
    return {
      unified_api: params.unifiedApi,
      service_id: params.serviceId,
      resource: params.resource,
    };
  }

  private customMappingPath(params: CustomMappingParams): PathParams {
    return {
      unified_api: params.unifiedApi,
      service_id: params.serviceId,
      target_field_id: params.targetFieldId,
    };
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

  private buildHeaders(accept: string, hasBody: boolean): Headers {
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
    headers.set("Accept", accept);
    return headers;
  }

  private async requestJson<T>(method: string, path: string, params: CallParams): Promise<T> {
    const url = this.buildUrl(path, params.path, params.query);
    const response = await this.send(method, url, params.signal, params.body);
    let parsed: unknown;
    if (response.text.length === 0) {
      parsed = undefined;
    } else {
      try {
        parsed = JSON.parse(response.text);
      } catch {
        throw new ApiError("Malformed JSON response", 200, null);
      }
    }
    return parsed as T;
  }

  private async send(
    method: string,
    url: URL,
    signal: AbortSignal | undefined,
    body: unknown
  ): Promise<RawResponse> {
    let lastError: unknown = null;
    const payload = body === undefined ? undefined : JSON.stringify(sanitizeJsonValue(body));

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (signal?.aborted === true) {
        throw new Error(this.redact(`Request aborted: ${method} ${url.pathname}`));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const init: RequestInit = {
          method,
          headers: this.buildHeaders("application/json", payload !== undefined),
          signal: controller.signal,
        };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (response.ok) {
          return { text, contentType: response.headers.get("Content-Type") ?? "" };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          this.redact(`HTTP ${response.status} for ${method} ${url.pathname}`),
          response.status,
          parseBody(text)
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
        const message = error instanceof Error ? error.message : "network failure";
        throw new Error(this.redact(`Request failed: ${method} ${url.pathname}: ${message}`));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(this.redact(lastError.message));
    }
    throw new Error(this.redact(`Request failed: ${method} ${url.pathname}`));
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After") ?? "";
    const retryAfter = /^\d+$/.test(header.trim()) ? Number(header.trim()) : 0;
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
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
