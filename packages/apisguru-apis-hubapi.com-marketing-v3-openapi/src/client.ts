/**
 * Zero-dependency TypeScript SDK for the HubSpot Marketing Events API
 * (`apisguru-apis-hubapi.com-marketing-v3-openapi`, OpenAPI 3.0.1, version v3).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/marketing/v3/marketing-events/attendance/{externalEventId}/{subscriberState}/create",
    operationId: "post-/marketing/v3/marketing-events/attendance/{externalEventId}/{subscriberState}/create_create",
  },
  {
    method: "POST",
    path: "/marketing/v3/marketing-events/attendance/{externalEventId}/{subscriberState}/email-create",
    operationId:
      "post-/marketing/v3/marketing-events/attendance/{externalEventId}/{subscriberState}/email-create_createByEmail",
  },
  { method: "POST", path: "/marketing/v3/marketing-events/events", operationId: "post-/marketing/v3/marketing-events/events_create" },
  {
    method: "POST",
    path: "/marketing/v3/marketing-events/events/delete",
    operationId: "post-/marketing/v3/marketing-events/events/delete_archive",
  },
  {
    method: "GET",
    path: "/marketing/v3/marketing-events/events/search",
    operationId: "get-/marketing/v3/marketing-events/events/search_doSearch",
  },
  {
    method: "POST",
    path: "/marketing/v3/marketing-events/events/upsert",
    operationId: "post-/marketing/v3/marketing-events/events/upsert_doUpsert",
  },
  {
    method: "DELETE",
    path: "/marketing/v3/marketing-events/events/{externalEventId}",
    operationId: "delete-/marketing/v3/marketing-events/events/{externalEventId}_archive",
  },
  {
    method: "GET",
    path: "/marketing/v3/marketing-events/events/{externalEventId}",
    operationId: "get-/marketing/v3/marketing-events/events/{externalEventId}_getById",
  },
  {
    method: "PATCH",
    path: "/marketing/v3/marketing-events/events/{externalEventId}",
    operationId: "patch-/marketing/v3/marketing-events/events/{externalEventId}_update",
  },
  {
    method: "PUT",
    path: "/marketing/v3/marketing-events/events/{externalEventId}",
    operationId: "put-/marketing/v3/marketing-events/events/{externalEventId}_replace",
  },
  {
    method: "POST",
    path: "/marketing/v3/marketing-events/events/{externalEventId}/cancel",
    operationId: "post-/marketing/v3/marketing-events/events/{externalEventId}/cancel_doCancel",
  },
  {
    method: "POST",
    path: "/marketing/v3/marketing-events/events/{externalEventId}/complete",
    operationId: "post-/marketing/v3/marketing-events/events/{externalEventId}/complete_complete",
  },
  {
    method: "POST",
    path: "/marketing/v3/marketing-events/events/{externalEventId}/{subscriberState}/email-upsert",
    operationId:
      "post-/marketing/v3/marketing-events/events/{externalEventId}/{subscriberState}/email-upsert_doEmailUpsertById",
  },
  {
    method: "POST",
    path: "/marketing/v3/marketing-events/events/{externalEventId}/{subscriberState}/upsert",
    operationId: "post-/marketing/v3/marketing-events/events/{externalEventId}/{subscriberState}/upsert_doUpsertById",
  },
  {
    method: "GET",
    path: "/marketing/v3/marketing-events/{appId}/settings",
    operationId: "get-/marketing/v3/marketing-events/{appId}/settings_getAll",
  },
  {
    method: "POST",
    path: "/marketing/v3/marketing-events/{appId}/settings",
    operationId: "post-/marketing/v3/marketing-events/{appId}/settings_create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object payload accepted by HubSpot endpoints. */
export type JsonObject = Record<string, unknown>;

/** A HubSpot custom property value attached to a marketing event. */
export interface PropertyValue {
  readonly name: string;
  readonly value: string;
  readonly source?: string;
  readonly sourceId?: string;
  readonly sourceLabel?: string;
  readonly sourceMetadata?: string;
  readonly sourceVid?: readonly number[];
  readonly timestamp?: number;
  readonly persistenceTimestamp?: number;
  readonly requestId?: string;
  readonly selectedByUser?: boolean;
  readonly selectedByUserTimestamp?: number;
  readonly updatedByUserId?: number;
  readonly isLargeValue?: boolean;
  readonly useTimestampAsPersistenceTimestamp?: boolean;
  readonly [key: string]: unknown;
}

/** HubSpot error detail entry. */
export interface ErrorDetail {
  readonly message: string;
  readonly code?: string;
  readonly in?: string;
  readonly subCategory?: string;
  readonly context?: Record<string, readonly string[]>;
}

/** HubSpot error envelope returned by the default error response. */
export interface HubSpotError {
  readonly category: string;
  readonly correlationId: string;
  readonly message: string;
  readonly subCategory?: string;
  readonly context?: Record<string, readonly string[]>;
  readonly links?: Record<string, string>;
  readonly errors?: readonly ErrorDetail[];
}

/** Parameters accepted when creating a marketing event. */
export interface MarketingEventCreateRequestParams {
  readonly eventName: string;
  readonly eventOrganizer: string;
  readonly externalAccountId: string;
  readonly externalEventId: string;
  readonly eventDescription?: string;
  readonly eventType?: string;
  readonly eventUrl?: string;
  readonly eventCancelled?: boolean;
  readonly startDateTime?: string;
  readonly endDateTime?: string;
  readonly customProperties?: readonly PropertyValue[];
}

/** Parameters accepted when updating a marketing event. */
export interface MarketingEventUpdateRequestParams {
  readonly eventName?: string;
  readonly eventOrganizer?: string;
  readonly eventDescription?: string;
  readonly eventType?: string;
  readonly eventUrl?: string;
  readonly eventCancelled?: boolean;
  readonly startDateTime?: string;
  readonly endDateTime?: string;
  readonly customProperties?: readonly PropertyValue[];
}

/** Parameters accepted when completing a marketing event. */
export interface MarketingEventCompleteRequestParams {
  readonly startDateTime: string;
  readonly endDateTime: string;
}

/** Settings payload returned by the settings endpoints. */
export interface EventDetailSettings {
  readonly appId: number;
  readonly eventDetailsUrl: string;
}

/** Settings payload accepted by the settings endpoints. */
export interface EventDetailSettingsUrl {
  readonly eventDetailsUrl: string;
}

/** Marketing event subscriber identified by HubSpot contact id. */
export interface MarketingEventSubscriber {
  readonly interactionDateTime: number;
  readonly vid?: number;
  readonly properties?: Record<string, string>;
}

/** Marketing event subscriber identified by contact email. */
export interface MarketingEventEmailSubscriber {
  readonly email: string;
  readonly interactionDateTime: number;
  readonly contactProperties?: Record<string, string>;
  readonly properties?: Record<string, string>;
}

/** External unique identifier of a marketing event. */
export interface MarketingEventExternalUniqueIdentifier {
  readonly appId: number;
  readonly externalAccountId: string;
  readonly externalEventId: string;
}

/** Public marketing event representation returned by read endpoints. */
export interface MarketingEventPublicReadResponse {
  readonly id: string;
  readonly eventName: string;
  readonly eventOrganizer: string;
  readonly externalEventId: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly attendees: number;
  readonly cancellations: number;
  readonly noShows: number;
  readonly registrants: number;
  readonly eventDescription?: string;
  readonly eventType?: string;
  readonly eventUrl?: string;
  readonly eventCancelled?: boolean;
  readonly startDateTime?: string;
  readonly endDateTime?: string;
  readonly customProperties?: readonly PropertyValue[];
}

/** Subscriber state change record keyed by contact id. */
export interface SubscriberVidResponse {
  readonly vid: number;
}

/** Subscriber state change record keyed by contact email. */
export interface SubscriberEmailResponse {
  readonly email: string;
  readonly vid: number;
}

/** Batch response envelope for subscriber changes keyed by contact id. */
export interface BatchResponseSubscriberVidResponse {
  readonly status: string;
  readonly startedAt: string;
  readonly completedAt: string;
  readonly requestedAt?: string;
  readonly numErrors?: number;
  readonly results: readonly SubscriberVidResponse[];
  readonly errors?: readonly JsonObject[];
  readonly links?: Record<string, string>;
}

/** Batch response envelope for subscriber changes keyed by contact email. */
export interface BatchResponseSubscriberEmailResponse {
  readonly status: string;
  readonly startedAt: string;
  readonly completedAt: string;
  readonly requestedAt?: string;
  readonly numErrors?: number;
  readonly results: readonly SubscriberEmailResponse[];
  readonly errors?: readonly JsonObject[];
  readonly links?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth access token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Legacy developer API key sent as the `hapikey` query parameter. */
  apiKey?: string;
  /** Private app token sent as the `private-app-legacy` header. */
  privateAppToken?: string;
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

/** Path parameters accepted by a single operation. */
export interface EventPathParams {
  externalEventId: string;
}

/** Path parameters for subscriber state changes. */
export interface SubscriberPathParams extends EventPathParams {
  subscriberState: string;
}

/** Path parameters for the settings endpoints. */
export interface SettingsPathParams {
  appId: number;
}

/** Query parameters shared by the event endpoints. */
export interface AccountQuery {
  externalAccountId?: string;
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

const DEFAULT_BASE_URL = "https://api.hubapi.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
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

interface RawRequest {
  method: string;
  path: string;
  pathParams: Record<string, string | number>;
  query: Record<string, QueryValue>;
  body?: unknown;
  options: RequestOptions;
}

/**
 * Typed client for the HubSpot Marketing Events API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.HUBSPOT_TOKEN });
 * const event = await client.getEvent({ externalEventId: "evt-1", externalAccountId: "acc-1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly privateAppToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.privateAppToken = options.privateAppToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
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
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    if (this.apiKey !== undefined) {
      url.searchParams.set("hapikey", this.apiKey);
    }
    return url;
  }

  /** `POST /marketing/v3/marketing-events/attendance/{externalEventId}/{subscriberState}/create` */
  async recordAttendance(
    params: SubscriberPathParams & AccountQuery,
    body: { inputs: readonly MarketingEventSubscriber[] },
    options: RequestOptions = {}
  ): Promise<BatchResponseSubscriberVidResponse> {
    return this.request<BatchResponseSubscriberVidResponse>({
      method: "POST",
      path: "/marketing/v3/marketing-events/attendance/{externalEventId}/{subscriberState}/create",
      pathParams: { externalEventId: params.externalEventId, subscriberState: params.subscriberState },
      query: { externalAccountId: params.externalAccountId },
      body,
      options,
    });
  }

  /** `POST /marketing/v3/marketing-events/attendance/{externalEventId}/{subscriberState}/email-create` */
  async recordAttendanceByEmail(
    params: SubscriberPathParams & AccountQuery,
    body: { inputs: readonly MarketingEventEmailSubscriber[] },
    options: RequestOptions = {}
  ): Promise<BatchResponseSubscriberEmailResponse> {
    return this.request<BatchResponseSubscriberEmailResponse>({
      method: "POST",
      path: "/marketing/v3/marketing-events/attendance/{externalEventId}/{subscriberState}/email-create",
      pathParams: { externalEventId: params.externalEventId, subscriberState: params.subscriberState },
      query: { externalAccountId: params.externalAccountId },
      body,
      options,
    });
  }

  /** `POST /marketing/v3/marketing-events/events` */
  async createEvent(
    body: MarketingEventCreateRequestParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "POST",
      path: "/marketing/v3/marketing-events/events",
      pathParams: {},
      query: {},
      body,
      options,
    });
  }

  /** `POST /marketing/v3/marketing-events/events/delete` */
  async deleteEventsBatch(
    body: { inputs: readonly MarketingEventExternalUniqueIdentifier[] },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>({
      method: "POST",
      path: "/marketing/v3/marketing-events/events/delete",
      pathParams: {},
      query: {},
      body,
      options,
    });
  }

  /** `GET /marketing/v3/marketing-events/events/search` */
  async searchEvents(
    params: { q: string },
    options: RequestOptions = {}
  ): Promise<{ results: readonly MarketingEventExternalUniqueIdentifier[] }> {
    return this.request<{ results: readonly MarketingEventExternalUniqueIdentifier[] }>({
      method: "GET",
      path: "/marketing/v3/marketing-events/events/search",
      pathParams: {},
      query: { q: params.q },
      options,
    });
  }

  /** `POST /marketing/v3/marketing-events/events/upsert` */
  async upsertEvents(
    body: { inputs: readonly MarketingEventCreateRequestParams[] },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "POST",
      path: "/marketing/v3/marketing-events/events/upsert",
      pathParams: {},
      query: {},
      body,
      options,
    });
  }

  /** `DELETE /marketing/v3/marketing-events/events/{externalEventId}` */
  async deleteEvent(
    params: EventPathParams & { externalAccountId: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>({
      method: "DELETE",
      path: "/marketing/v3/marketing-events/events/{externalEventId}",
      pathParams: { externalEventId: params.externalEventId },
      query: { externalAccountId: params.externalAccountId },
      options,
    });
  }

  /** `GET /marketing/v3/marketing-events/events/{externalEventId}` */
  async getEvent(
    params: EventPathParams & { externalAccountId: string },
    options: RequestOptions = {}
  ): Promise<MarketingEventPublicReadResponse> {
    return this.request<MarketingEventPublicReadResponse>({
      method: "GET",
      path: "/marketing/v3/marketing-events/events/{externalEventId}",
      pathParams: { externalEventId: params.externalEventId },
      query: { externalAccountId: params.externalAccountId },
      options,
    });
  }

  /** `PATCH /marketing/v3/marketing-events/events/{externalEventId}` */
  async updateEvent(
    params: EventPathParams & { externalAccountId: string },
    body: MarketingEventUpdateRequestParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "PATCH",
      path: "/marketing/v3/marketing-events/events/{externalEventId}",
      pathParams: { externalEventId: params.externalEventId },
      query: { externalAccountId: params.externalAccountId },
      body,
      options,
    });
  }

  /** `PUT /marketing/v3/marketing-events/events/{externalEventId}` */
  async replaceEvent(
    params: EventPathParams,
    body: MarketingEventCreateRequestParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "PUT",
      path: "/marketing/v3/marketing-events/events/{externalEventId}",
      pathParams: { externalEventId: params.externalEventId },
      query: {},
      body,
      options,
    });
  }

  /** `POST /marketing/v3/marketing-events/events/{externalEventId}/cancel` */
  async cancelEvent(
    params: EventPathParams & { externalAccountId: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "POST",
      path: "/marketing/v3/marketing-events/events/{externalEventId}/cancel",
      pathParams: { externalEventId: params.externalEventId },
      query: { externalAccountId: params.externalAccountId },
      options,
    });
  }

  /** `POST /marketing/v3/marketing-events/events/{externalEventId}/complete` */
  async completeEvent(
    params: EventPathParams & { externalAccountId: string },
    body: MarketingEventCompleteRequestParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "POST",
      path: "/marketing/v3/marketing-events/events/{externalEventId}/complete",
      pathParams: { externalEventId: params.externalEventId },
      query: { externalAccountId: params.externalAccountId },
      body,
      options,
    });
  }

  /** `POST /marketing/v3/marketing-events/events/{externalEventId}/{subscriberState}/email-upsert` */
  async upsertEmailSubscriber(
    params: SubscriberPathParams & { externalAccountId: string },
    body: { inputs: readonly MarketingEventEmailSubscriber[] },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>({
      method: "POST",
      path: "/marketing/v3/marketing-events/events/{externalEventId}/{subscriberState}/email-upsert",
      pathParams: { externalEventId: params.externalEventId, subscriberState: params.subscriberState },
      query: { externalAccountId: params.externalAccountId },
      body,
      options,
    });
  }

  /** `POST /marketing/v3/marketing-events/events/{externalEventId}/{subscriberState}/upsert` */
  async upsertSubscriber(
    params: SubscriberPathParams & { externalAccountId: string },
    body: { inputs: readonly MarketingEventSubscriber[] },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>({
      method: "POST",
      path: "/marketing/v3/marketing-events/events/{externalEventId}/{subscriberState}/upsert",
      pathParams: { externalEventId: params.externalEventId, subscriberState: params.subscriberState },
      query: { externalAccountId: params.externalAccountId },
      body,
      options,
    });
  }

  /** `GET /marketing/v3/marketing-events/{appId}/settings` */
  async getSettings(params: SettingsPathParams, options: RequestOptions = {}): Promise<EventDetailSettings> {
    return this.request<EventDetailSettings>({
      method: "GET",
      path: "/marketing/v3/marketing-events/{appId}/settings",
      pathParams: { appId: params.appId },
      query: {},
      options,
    });
  }

  /** `POST /marketing/v3/marketing-events/{appId}/settings` */
  async updateSettings(
    params: SettingsPathParams,
    body: EventDetailSettingsUrl,
    options: RequestOptions = {}
  ): Promise<EventDetailSettings> {
    return this.request<EventDetailSettings>({
      method: "POST",
      path: "/marketing/v3/marketing-events/{appId}/settings",
      pathParams: { appId: params.appId },
      query: {},
      body,
      options,
    });
  }

  private async request<T>(raw: RawRequest): Promise<T> {
    const path = fillPath(raw.path, raw.pathParams);
    const url = this.buildUrl(path, raw.query);
    const method = raw.method;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      raw.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (this.privateAppToken !== undefined) {
          headers.set("private-app-legacy", sanitizeHeaderValue(this.privateAppToken));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (raw.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(raw.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${raw.path}`, response.status, parsed);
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
        raw.options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${raw.path}`);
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
