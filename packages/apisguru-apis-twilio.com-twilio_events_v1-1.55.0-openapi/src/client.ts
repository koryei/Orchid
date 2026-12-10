/**
 * Zero-dependency TypeScript SDK for the Twilio Events API (v1).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Twilio Events OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/Schemas/{Id}", operationId: "FetchSchema" },
  { method: "GET", path: "/v1/Schemas/{Id}/Versions", operationId: "ListSchemaVersion" },
  { method: "GET", path: "/v1/Schemas/{Id}/Versions/{SchemaVersion}", operationId: "FetchSchemaVersion" },
  { method: "GET", path: "/v1/Sinks", operationId: "ListSink" },
  { method: "POST", path: "/v1/Sinks", operationId: "CreateSink" },
  { method: "DELETE", path: "/v1/Sinks/{Sid}", operationId: "DeleteSink" },
  { method: "GET", path: "/v1/Sinks/{Sid}", operationId: "FetchSink" },
  { method: "POST", path: "/v1/Sinks/{Sid}", operationId: "UpdateSink" },
  { method: "POST", path: "/v1/Sinks/{Sid}/Test", operationId: "CreateSinkTest" },
  { method: "POST", path: "/v1/Sinks/{Sid}/Validate", operationId: "CreateSinkValidate" },
  { method: "GET", path: "/v1/Subscriptions", operationId: "ListSubscription" },
  { method: "POST", path: "/v1/Subscriptions", operationId: "CreateSubscription" },
  { method: "DELETE", path: "/v1/Subscriptions/{Sid}", operationId: "DeleteSubscription" },
  { method: "GET", path: "/v1/Subscriptions/{Sid}", operationId: "FetchSubscription" },
  { method: "POST", path: "/v1/Subscriptions/{Sid}", operationId: "UpdateSubscription" },
  {
    method: "GET",
    path: "/v1/Subscriptions/{SubscriptionSid}/SubscribedEvents",
    operationId: "ListSubscribedEvent",
  },
  {
    method: "POST",
    path: "/v1/Subscriptions/{SubscriptionSid}/SubscribedEvents",
    operationId: "CreateSubscribedEvent",
  },
  {
    method: "DELETE",
    path: "/v1/Subscriptions/{SubscriptionSid}/SubscribedEvents/{Type}",
    operationId: "DeleteSubscribedEvent",
  },
  {
    method: "GET",
    path: "/v1/Subscriptions/{SubscriptionSid}/SubscribedEvents/{Type}",
    operationId: "FetchSubscribedEvent",
  },
  {
    method: "POST",
    path: "/v1/Subscriptions/{SubscriptionSid}/SubscribedEvents/{Type}",
    operationId: "UpdateSubscribedEvent",
  },
  { method: "GET", path: "/v1/Types", operationId: "ListEventType" },
  { method: "GET", path: "/v1/Types/{Type}", operationId: "FetchEventType" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Field bag serialized into a query string or urlencoded form body. */
export type FieldBag = object;

/** Pagination metadata returned by Twilio list endpoints. */
export interface Meta {
  readonly first_page_url?: string;
  readonly key?: string;
  readonly next_page_url?: string | null;
  readonly page?: number;
  readonly page_size?: number;
  readonly previous_page_url?: string | null;
  readonly url?: string;
}

/** A Twilio list response with metadata plus a named resource collection. */
export type Page<Key extends string, Item> = { readonly meta?: Meta } & {
  readonly [K in Key]?: Item[];
};

/** Sink transport kinds. */
export type SinkType = "kinesis" | "webhook" | "segment";

/** Sink lifecycle states. */
export type SinkStatus = "initialized" | "validating" | "active" | "failed";

/** Sink destination to send events to. */
export interface Sink {
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly description?: string | null;
  readonly links?: Record<string, unknown> | null;
  readonly sid?: string | null;
  readonly sink_configuration?: unknown;
  readonly sink_type?: SinkType | null;
  readonly status?: SinkStatus | null;
  readonly url?: string | null;
}

/** Result of a Sink test event. */
export interface SinkTest {
  readonly result?: string | null;
}

/** Result of a Sink validation. */
export interface SinkValidate {
  readonly result?: string | null;
}

/** Versioned Schema definition for event types. */
export interface Schema {
  readonly id?: string | null;
  readonly latest_version?: number | null;
  readonly latest_version_date_created?: string | null;
  readonly links?: Record<string, unknown> | null;
  readonly url?: string | null;
}

/** One version of a Schema. */
export interface SchemaVersion {
  readonly date_created?: string | null;
  readonly id?: string | null;
  readonly raw?: string | null;
  readonly schema_version?: number | null;
  readonly url?: string | null;
}

/** Event type available in the Events API. */
export interface EventType {
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly description?: string | null;
  readonly links?: Record<string, unknown> | null;
  readonly schema_id?: string | null;
  readonly type?: string | null;
  readonly url?: string | null;
}

/** Subscription sending selected event types to a Sink. */
export interface Subscription {
  readonly account_sid?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly description?: string | null;
  readonly links?: Record<string, unknown> | null;
  readonly sid?: string | null;
  readonly sink_sid?: string | null;
  readonly url?: string | null;
}

/** Event type subscribed to in the parent Subscription. */
export interface SubscribedEvent {
  readonly account_sid?: string | null;
  readonly schema_version?: number | null;
  readonly subscription_sid?: string | null;
  readonly type?: string | null;
  readonly url?: string | null;
}

/** Constructor options for {@link EventsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Twilio Account SID used for HTTP Basic authentication. */
  accountSid?: string;
  /** Twilio Auth Token used for HTTP Basic authentication. */
  authToken?: string;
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

/** Pagination parameters shared by every list endpoint. */
export interface PageParams {
  readonly PageSize?: number;
  readonly Page?: number;
  readonly PageToken?: string;
}

/** Filters accepted by `GET /v1/Sinks`. */
export interface ListSinkParams extends PageParams {
  readonly InUse?: boolean;
  readonly Status?: string;
}

/** Filters accepted by `GET /v1/Subscriptions`. */
export interface ListSubscriptionParams extends PageParams {
  readonly SinkSid?: string;
}

/** Filters accepted by `GET /v1/Types`. */
export interface ListEventTypeParams extends PageParams {
  readonly SchemaId?: string;
}

/** Body accepted by `POST /v1/Sinks`. */
export interface CreateSinkParams {
  readonly Description: string;
  readonly SinkConfiguration: unknown;
  readonly SinkType: SinkType;
}

/** Body accepted by `POST /v1/Sinks/{Sid}`. */
export interface UpdateSinkParams {
  readonly Description: string;
}

/** Body accepted by `POST /v1/Sinks/{Sid}/Validate`. */
export interface CreateSinkValidateParams {
  readonly TestId: string;
}

/** Body accepted by `POST /v1/Subscriptions`. */
export interface CreateSubscriptionParams {
  readonly Description: string;
  readonly SinkSid: string;
  readonly Types: readonly unknown[];
}

/** Body accepted by `POST /v1/Subscriptions/{Sid}`. */
export interface UpdateSubscriptionParams {
  readonly Description?: string;
  readonly SinkSid?: string;
}

/** Body accepted by `POST /v1/Subscriptions/{SubscriptionSid}/SubscribedEvents`. */
export interface CreateSubscribedEventParams {
  readonly Type: string;
  readonly SchemaVersion?: number;
}

/** Body accepted by `POST /v1/Subscriptions/{SubscriptionSid}/SubscribedEvents/{Type}`. */
export interface UpdateSubscribedEventParams {
  readonly SchemaVersion?: number;
}

/** Internal per-request description. */
interface CallOptions {
  path?: FieldBag;
  query?: FieldBag;
  form?: FieldBag;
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

const DEFAULT_BASE_URL = "https://events.twilio.com";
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

function appendForm(form: URLSearchParams, key: string, value: unknown): void {
  if (value === undefined || value === null) {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      appendForm(form, key, item);
    }
    return;
  }
  form.append(key, typeof value === "object" ? JSON.stringify(value) : String(value));
}

/**
 * Typed client for the Twilio Events API.
 *
 * @example
 * const client = new EventsClient({ accountSid, authToken });
 * const sinks = await client.listSinks({ PageSize: 10 });
 */
export class EventsClient {
  readonly baseUrl: string;
  private readonly accountSid: string | undefined;
  private readonly authToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accountSid = options.accountSid;
    this.authToken = options.authToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: FieldBag = {}, query: FieldBag = {}): URL {
    const params = pathParams as Readonly<Record<string, unknown>>;
    const resolved = path.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query as Readonly<Record<string, unknown>>)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Send an arbitrary documented operation. */
  async request<T>(method: string, path: string, options: CallOptions = {}): Promise<T> {
    const url = this.buildUrl(path, options.path, options.query);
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
        headers.set("Accept", "application/json");
        let body: string | undefined;
        if (options.form) {
          const form = new URLSearchParams();
          for (const [key, value] of Object.entries(options.form as Readonly<Record<string, unknown>>)) {
            appendForm(form, key, value);
          }
          body = form.toString();
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }
        if (this.accountSid !== undefined && this.authToken !== undefined) {
          headers.set("Authorization", `Basic ${btoa(`${this.accountSid}:${this.authToken}`)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `GET /v1/Schemas/{Id}` — fetch a schema with its nested versions. */
  fetchSchema(id: string, options: RequestOptions = {}): Promise<Schema> {
    return this.request<Schema>("GET", "/v1/Schemas/{Id}", { path: { Id: id }, signal: options.signal });
  }

  /** `GET /v1/Schemas/{Id}/Versions` — list versions of a schema. */
  listSchemaVersions(
    id: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<Page<"schema_versions", SchemaVersion>> {
    return this.request<Page<"schema_versions", SchemaVersion>>("GET", "/v1/Schemas/{Id}/Versions", {
      path: { Id: id },
      query: params,
      signal: options.signal,
    });
  }

  /** `GET /v1/Schemas/{Id}/Versions/{SchemaVersion}` — fetch one schema version. */
  fetchSchemaVersion(
    id: string,
    schemaVersion: number,
    options: RequestOptions = {}
  ): Promise<SchemaVersion> {
    return this.request<SchemaVersion>("GET", "/v1/Schemas/{Id}/Versions/{SchemaVersion}", {
      path: { Id: id, SchemaVersion: schemaVersion },
      signal: options.signal,
    });
  }

  /** `GET /v1/Sinks` — list sinks of the account. */
  listSinks(params: ListSinkParams = {}, options: RequestOptions = {}): Promise<Page<"sinks", Sink>> {
    return this.request<Page<"sinks", Sink>>("GET", "/v1/Sinks", {
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /v1/Sinks` — create a sink. */
  createSink(params: CreateSinkParams, options: RequestOptions = {}): Promise<Sink> {
    return this.request<Sink>("POST", "/v1/Sinks", { form: params, signal: options.signal });
  }

  /** `DELETE /v1/Sinks/{Sid}` — delete a sink. */
  deleteSink(sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/v1/Sinks/{Sid}", {
      path: { Sid: sid },
      signal: options.signal,
    });
  }

  /** `GET /v1/Sinks/{Sid}` — fetch a sink. */
  fetchSink(sid: string, options: RequestOptions = {}): Promise<Sink> {
    return this.request<Sink>("GET", "/v1/Sinks/{Sid}", { path: { Sid: sid }, signal: options.signal });
  }

  /** `POST /v1/Sinks/{Sid}` — update a sink. */
  updateSink(sid: string, params: UpdateSinkParams, options: RequestOptions = {}): Promise<Sink> {
    return this.request<Sink>("POST", "/v1/Sinks/{Sid}", {
      path: { Sid: sid },
      form: params,
      signal: options.signal,
    });
  }

  /** `POST /v1/Sinks/{Sid}/Test` — emit a test event for a sink. */
  createSinkTest(sid: string, options: RequestOptions = {}): Promise<SinkTest> {
    return this.request<SinkTest>("POST", "/v1/Sinks/{Sid}/Test", {
      path: { Sid: sid },
      signal: options.signal,
    });
  }

  /** `POST /v1/Sinks/{Sid}/Validate` — validate a sink test event. */
  createSinkValidate(
    sid: string,
    params: CreateSinkValidateParams,
    options: RequestOptions = {}
  ): Promise<SinkValidate> {
    return this.request<SinkValidate>("POST", "/v1/Sinks/{Sid}/Validate", {
      path: { Sid: sid },
      form: params,
      signal: options.signal,
    });
  }

  /** `GET /v1/Subscriptions` — list subscriptions of the account. */
  listSubscriptions(
    params: ListSubscriptionParams = {},
    options: RequestOptions = {}
  ): Promise<Page<"subscriptions", Subscription>> {
    return this.request<Page<"subscriptions", Subscription>>("GET", "/v1/Subscriptions", {
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /v1/Subscriptions` — create a subscription. */
  createSubscription(
    params: CreateSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<Subscription> {
    return this.request<Subscription>("POST", "/v1/Subscriptions", {
      form: params,
      signal: options.signal,
    });
  }

  /** `DELETE /v1/Subscriptions/{Sid}` — delete a subscription. */
  deleteSubscription(sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/v1/Subscriptions/{Sid}", {
      path: { Sid: sid },
      signal: options.signal,
    });
  }

  /** `GET /v1/Subscriptions/{Sid}` — fetch a subscription. */
  fetchSubscription(sid: string, options: RequestOptions = {}): Promise<Subscription> {
    return this.request<Subscription>("GET", "/v1/Subscriptions/{Sid}", {
      path: { Sid: sid },
      signal: options.signal,
    });
  }

  /** `POST /v1/Subscriptions/{Sid}` — update a subscription. */
  updateSubscription(
    sid: string,
    params: UpdateSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<Subscription> {
    return this.request<Subscription>("POST", "/v1/Subscriptions/{Sid}", {
      path: { Sid: sid },
      form: params,
      signal: options.signal,
    });
  }

  /** `GET /v1/Subscriptions/{SubscriptionSid}/SubscribedEvents` — list subscribed events. */
  listSubscribedEvents(
    subscriptionSid: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<Page<"types", SubscribedEvent>> {
    return this.request<Page<"types", SubscribedEvent>>(
      "GET",
      "/v1/Subscriptions/{SubscriptionSid}/SubscribedEvents",
      { path: { SubscriptionSid: subscriptionSid }, query: params, signal: options.signal }
    );
  }

  /** `POST /v1/Subscriptions/{SubscriptionSid}/SubscribedEvents` — subscribe an event type. */
  createSubscribedEvent(
    subscriptionSid: string,
    params: CreateSubscribedEventParams,
    options: RequestOptions = {}
  ): Promise<SubscribedEvent> {
    return this.request<SubscribedEvent>(
      "POST",
      "/v1/Subscriptions/{SubscriptionSid}/SubscribedEvents",
      { path: { SubscriptionSid: subscriptionSid }, form: params, signal: options.signal }
    );
  }

  /** `DELETE /v1/Subscriptions/{SubscriptionSid}/SubscribedEvents/{Type}` — unsubscribe. */
  deleteSubscribedEvent(
    subscriptionSid: string,
    type: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/v1/Subscriptions/{SubscriptionSid}/SubscribedEvents/{Type}",
      { path: { SubscriptionSid: subscriptionSid, Type: type }, signal: options.signal }
    );
  }

  /** `GET /v1/Subscriptions/{SubscriptionSid}/SubscribedEvents/{Type}` — read an event. */
  fetchSubscribedEvent(
    subscriptionSid: string,
    type: string,
    options: RequestOptions = {}
  ): Promise<SubscribedEvent> {
    return this.request<SubscribedEvent>(
      "GET",
      "/v1/Subscriptions/{SubscriptionSid}/SubscribedEvents/{Type}",
      { path: { SubscriptionSid: subscriptionSid, Type: type }, signal: options.signal }
    );
  }

  /** `POST /v1/Subscriptions/{SubscriptionSid}/SubscribedEvents/{Type}` — update an event. */
  updateSubscribedEvent(
    subscriptionSid: string,
    type: string,
    params: UpdateSubscribedEventParams,
    options: RequestOptions = {}
  ): Promise<SubscribedEvent> {
    return this.request<SubscribedEvent>(
      "POST",
      "/v1/Subscriptions/{SubscriptionSid}/SubscribedEvents/{Type}",
      { path: { SubscriptionSid: subscriptionSid, Type: type }, form: params, signal: options.signal }
    );
  }

  /** `GET /v1/Types` — list available event types. */
  listEventTypes(
    params: ListEventTypeParams = {},
    options: RequestOptions = {}
  ): Promise<Page<"types", EventType>> {
    return this.request<Page<"types", EventType>>("GET", "/v1/Types", {
      query: params,
      signal: options.signal,
    });
  }

  /** `GET /v1/Types/{Type}` — fetch a specific event type. */
  fetchEventType(type: string, options: RequestOptions = {}): Promise<EventType> {
    return this.request<EventType>("GET", "/v1/Types/{Type}", {
      path: { Type: type },
      signal: options.signal,
    });
  }
}

/** Convenience factory mirroring `new EventsClient(options)`. */
export function createClient(options: ClientOptions = {}): EventsClient {
  return new EventsClient(options);
}
