/**
 * Zero-dependency TypeScript SDK for the Apideck Webhook API
 * (`apisguru-apis-apideck.com-webhook-10.0.0-openapi`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/webhook/logs", operationId: "eventLogsAll" },
  { method: "GET", path: "/webhook/w/{id}/{serviceId}", operationId: "webhookVerify" },
  { method: "POST", path: "/webhook/w/{id}/{serviceId}", operationId: "webhooksResolve" },
  { method: "GET", path: "/webhook/webhooks", operationId: "webhooksAll" },
  { method: "POST", path: "/webhook/webhooks", operationId: "webhooksAdd" },
  { method: "DELETE", path: "/webhook/webhooks/{id}", operationId: "webhooksDelete" },
  { method: "GET", path: "/webhook/webhooks/{id}", operationId: "webhooksOne" },
  { method: "PATCH", path: "/webhook/webhooks/{id}", operationId: "webhooksUpdate" },
  {
    method: "POST",
    path: "/webhook/webhooks/{id}/execute/{serviceId}",
    operationId: "webhooksExecute",
  },
  {
    method: "POST",
    path: "/webhook/webhooks/{id}/x/{serviceId}",
    operationId: "webhooksShortExecute",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Scalar value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query object supporting `deepObject` style nesting, e.g. `filter[status]=beta`. */
export interface QueryParams {
  readonly [key: string]: QueryValue | QueryParams;
}

/** Path template values keyed by the OpenAPI template name. */
export type PathParams = Readonly<Record<string, string | number>>;

/** JSON object shape shared by the loosely typed OpenAPI payloads. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Filter accepted by `GET /webhook/logs` (`filter` deepObject). */
export interface WebhookEventLogsFilter {
  readonly consumer_id?: string | null;
  readonly entity_type?: string | null;
  readonly event_type?: string | null;
  readonly exclude_apis?: string | null;
  readonly service?: { readonly id?: string | null } | null;
}

/** Status of a webhook subscription. */
export type WebhookStatus = "enabled" | "disabled";

/** Every Apideck Unified API name. */
export const UNIFIED_API_IDS = [
  "accounting",
  "ats",
  "calendar",
  "crm",
  "csp",
  "customer-support",
  "ecommerce",
  "email",
  "email-marketing",
  "expense-management",
  "file-storage",
  "form",
  "hris",
  "lead",
  "payroll",
  "pos",
  "procurement",
  "project-management",
  "script",
  "sms",
  "spreadsheet",
  "team-messaging",
  "issue-tracking",
  "time-registration",
  "transactional-email",
  "vault",
  "data-warehouse",
] as const;

/** Name of an Apideck Unified API. */
export type UnifiedApiId = (typeof UNIFIED_API_IDS)[number];

/** A webhook subscription. */
export interface Webhook extends JsonObject {
  readonly id?: string;
  readonly description?: string | null;
  readonly delivery_url?: string;
  readonly execute_base_url?: string;
  readonly events?: readonly string[];
  readonly status?: WebhookStatus;
  readonly unified_api?: UnifiedApiId;
  readonly disabled_reason?: "none" | "retry_limit" | "usage_limit";
  readonly created_at?: string | null;
  readonly updated_at?: string | null;
}

/** Attempt record of a webhook delivery. */
export interface WebhookEventLogAttempt {
  readonly execution_attempt?: number;
  readonly status_code?: number;
  readonly success?: boolean;
  readonly timestamp?: string;
}

/** One webhook event log entry. */
export interface WebhookEventLog extends JsonObject {
  readonly id?: string;
  readonly application_id?: string;
  readonly consumer_id?: string;
  readonly endpoint?: string;
  readonly entity_type?: string;
  readonly event_type?: string;
  readonly execution_attempt?: number;
  readonly http_method?: string;
  readonly request_body?: string;
  readonly response_body?: string;
  readonly retry_scheduled?: boolean;
  readonly service?: { readonly id: string; readonly name: string };
  readonly status_code?: number;
  readonly success?: boolean;
  readonly timestamp?: string;
  readonly unified_api?: UnifiedApiId;
  readonly attempts?: readonly WebhookEventLogAttempt[];
}

/** Cursor pagination links returned by list endpoints. */
export interface Links extends JsonObject {
  readonly current?: string;
  readonly next?: string | null;
  readonly previous?: string | null;
}

/** Response metadata. */
export interface Meta extends JsonObject {
  readonly items_on_page?: number;
  readonly cursors?: {
    readonly current?: string | null;
    readonly next?: string | null;
    readonly previous?: string | null;
  };
}

/** Standard Apideck response envelope. */
export interface ApideckResponse<T> extends JsonObject {
  readonly status_code?: number;
  readonly status?: string;
  readonly data?: T;
  readonly meta?: Meta;
  readonly links?: Links;
}

/** Request body accepted by `POST /webhook/webhooks`. */
export interface CreateWebhookRequest {
  readonly delivery_url: string;
  readonly status: WebhookStatus;
  readonly events: readonly string[];
  readonly unified_api: UnifiedApiId;
  readonly description?: string | null;
}

/** Request body accepted by `PATCH /webhook/webhooks/{id}`. */
export interface UpdateWebhookRequest {
  readonly delivery_url?: string;
  readonly status?: WebhookStatus;
  readonly events?: readonly string[];
  readonly description?: string | null;
}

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
  readonly signal?: AbortSignal;
}

/** Parameters carrying only a path id. */
export interface IdParams {
  readonly id: string;
}

/** Parameters for the connection webhook execution routes. */
export interface IdServiceParams extends IdParams {
  readonly serviceId: string;
}

/** Parameters for `GET /webhook/logs`. */
export interface EventLogsAllParams {
  readonly cursor?: string | null;
  readonly limit?: number;
  readonly filter?: WebhookEventLogsFilter;
}

/** Parameters for `GET /webhook/webhooks`. */
export interface WebhooksAllParams {
  readonly cursor?: string | null;
  readonly limit?: number;
}

/** Parameters for `GET /webhook/w/{id}/{serviceId}`. */
export interface WebhookVerifyParams extends IdServiceParams {
  /** Name of the downstream event when the connector supplies none. */
  readonly eventType?: string;
}

/** Parameters for `POST /webhook/w/{id}/{serviceId}`. */
export interface WebhooksResolveParams extends WebhookVerifyParams {
  readonly body: JsonObject | readonly JsonObject[];
}

/** Parameters for `POST /webhook/webhooks/{id}/execute/{serviceId}`. */
export interface WebhooksExecuteParams extends IdServiceParams {
  readonly body: JsonObject | readonly JsonObject[];
}

/** Parameters for `POST /webhook/webhooks/{id}/x/{serviceId}`. */
export interface WebhooksShortExecuteParams extends WebhooksExecuteParams {
  /** Unique identifier used to look up the consumer/connection. */
  readonly lookupId?: string;
  /** Name of the downstream event when the connector supplies none. */
  readonly eventType?: string;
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

interface CallParams {
  readonly path?: PathParams;
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

interface RawResponse {
  readonly text: string;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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
    return encodeURIComponent(String(value));
  });
}

function appendQuery(url: URL, query: QueryParams | undefined, prefix = ""): void {
  for (const [key, value] of Object.entries(query ?? {})) {
    const name = prefix.length > 0 ? `${prefix}[${key}]` : key;
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (typeof value === "object") {
      appendQuery(url, value, name);
      continue;
    }
    url.searchParams.set(name, String(value));
  }
}

function toFilterQuery(filter: WebhookEventLogsFilter | undefined): QueryParams | undefined {
  if (filter === undefined) {
    return undefined;
  }
  const out: Record<string, QueryValue | QueryParams> = {};
  if (filter.consumer_id != null) out.consumer_id = filter.consumer_id;
  if (filter.entity_type != null) out.entity_type = filter.entity_type;
  if (filter.event_type != null) out.event_type = filter.event_type;
  if (filter.exclude_apis != null) out.exclude_apis = filter.exclude_apis;
  const serviceId = filter.service?.id;
  if (serviceId != null) out.service = { id: serviceId };
  return out;
}

/**
 * Typed client for the Apideck Webhook API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.APIDECK_KEY, appId: "app" });
 * const webhooks = await client.webhooksAll({ limit: 10 });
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

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.appId = options.appId;
    this.apiKey = options.apiKey;
    this.consumerId = options.consumerId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams?: PathParams, query?: QueryParams): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = fillPath(path.startsWith("/") ? path : `/${path}`, pathParams);
    const url = new URL(`${base}${filled}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  /** `GET /webhook/logs` — list event logs. */
  async eventLogsAll(
    params: EventLogsAllParams = {},
    options: RequestOptions = {}
  ): Promise<ApideckResponse<readonly WebhookEventLog[]>> {
    return this.requestJson("GET", "/webhook/logs", {
      query: { cursor: params.cursor, limit: params.limit, filter: toFilterQuery(params.filter) },
      signal: options.signal,
    });
  }

  /** `GET /webhook/w/{id}/{serviceId}` — resolve and execute a connection webhook. */
  async webhookVerify(
    params: WebhookVerifyParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<JsonObject>> {
    return this.requestJson("GET", "/webhook/w/{id}/{serviceId}", {
      path: { id: params.id, serviceId: params.serviceId },
      query: { e: params.eventType },
      signal: options.signal,
    });
  }

  /** `POST /webhook/w/{id}/{serviceId}` — resolve and execute a connection webhook. */
  async webhooksResolve(
    params: WebhooksResolveParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<JsonObject>> {
    return this.requestJson("POST", "/webhook/w/{id}/{serviceId}", {
      path: { id: params.id, serviceId: params.serviceId },
      query: { e: params.eventType },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET /webhook/webhooks` — list webhook subscriptions. */
  async webhooksAll(
    params: WebhooksAllParams = {},
    options: RequestOptions = {}
  ): Promise<ApideckResponse<readonly Webhook[]>> {
    return this.requestJson("GET", "/webhook/webhooks", {
      query: { cursor: params.cursor, limit: params.limit },
      signal: options.signal,
    });
  }

  /** `POST /webhook/webhooks` — create a webhook subscription. */
  async webhooksAdd(
    body: CreateWebhookRequest,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<Webhook>> {
    return this.requestJson("POST", "/webhook/webhooks", {
      body,
      signal: options.signal,
    });
  }

  /** `DELETE /webhook/webhooks/{id}` — delete a webhook subscription. */
  async webhooksDelete(
    params: IdParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<Webhook>> {
    return this.requestJson("DELETE", "/webhook/webhooks/{id}", {
      path: { id: params.id },
      signal: options.signal,
    });
  }

  /** `GET /webhook/webhooks/{id}` — get a webhook subscription. */
  async webhooksOne(
    params: IdParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<Webhook>> {
    return this.requestJson("GET", "/webhook/webhooks/{id}", {
      path: { id: params.id },
      signal: options.signal,
    });
  }

  /** `PATCH /webhook/webhooks/{id}` — update a webhook subscription. */
  async webhooksUpdate(
    params: IdParams & { readonly body: UpdateWebhookRequest },
    options: RequestOptions = {}
  ): Promise<ApideckResponse<Webhook>> {
    return this.requestJson("PATCH", "/webhook/webhooks/{id}", {
      path: { id: params.id },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `POST /webhook/webhooks/{id}/execute/{serviceId}` — execute a webhook. */
  async webhooksExecute(
    params: WebhooksExecuteParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<JsonObject>> {
    return this.requestJson("POST", "/webhook/webhooks/{id}/execute/{serviceId}", {
      path: { id: params.id, serviceId: params.serviceId },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `POST /webhook/webhooks/{id}/x/{serviceId}` — execute a webhook (short route). */
  async webhooksShortExecute(
    params: WebhooksShortExecuteParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<JsonObject>> {
    return this.requestJson("POST", "/webhook/webhooks/{id}/x/{serviceId}", {
      path: { id: params.id, serviceId: params.serviceId },
      query: { l_id: params.lookupId, e: params.eventType },
      body: params.body,
      signal: options.signal,
    });
  }

  private buildHeaders(hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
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
    headers.set("Accept", "application/json");
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private async requestJson<T>(method: string, path: string, params: CallParams): Promise<T> {
    const url = this.buildUrl(path, params.path, params.query);
    const response = await this.send(method, url, params.body, params.signal);
    if (response.text.length === 0) {
      return {} as T;
    }
    try {
      return JSON.parse(response.text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", 200, response.text);
    }
  }

  private async send(
    method: string,
    url: URL,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<RawResponse> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const hasBody = body !== undefined;
        const init: RequestInit = {
          method,
          headers: this.buildHeaders(hasBody),
          signal: controller.signal,
        };
        if (hasBody) {
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (response.ok) {
          return { text };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${url.pathname}`,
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
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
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
