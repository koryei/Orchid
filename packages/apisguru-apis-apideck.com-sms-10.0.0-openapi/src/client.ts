/**
 * Zero-dependency TypeScript SDK for the Apideck SMS API
 * (`apisguru-apis-apideck.com-sms-10.0.0-openapi`).
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations declared in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/sms/messages", operationId: "messagesAll" },
  { method: "POST", path: "/sms/messages", operationId: "messagesAdd" },
  { method: "DELETE", path: "/sms/messages/{id}", operationId: "messagesDelete" },
  { method: "GET", path: "/sms/messages/{id}", operationId: "messagesOne" },
  { method: "PATCH", path: "/sms/messages/{id}", operationId: "messagesUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path template values keyed by the OpenAPI template name. */
export type PathParams = Readonly<Record<string, string | number>>;

/** Price breakdown attached to a message. */
export interface MessagePrice {
  readonly currency?: string | null;
  readonly per_unit?: string;
  readonly total_amount?: string;
}

/** Delivery error attached to a failed message. */
export interface MessageError {
  readonly code?: string;
  readonly message?: string;
}

/** The `Message` entity from the OpenAPI document. */
export interface Message {
  readonly id?: string;
  readonly from: string;
  readonly to: string;
  readonly body: string;
  readonly subject?: string;
  readonly type?: "sms" | "mms";
  readonly scheduled_at?: string;
  readonly webhook_url?: string;
  readonly reference?: string;
  readonly messaging_service_id?: string;
  readonly custom_mappings?: Readonly<Record<string, unknown>> | null;
  readonly status?: string;
  readonly direction?: string;
  readonly price?: MessagePrice;
  readonly error?: MessageError;
  readonly number_of_units?: number;
  readonly number_of_media_files?: number;
  readonly sent_at?: string;
  readonly created_at?: string | null;
  readonly updated_at?: string | null;
  readonly created_by?: string | null;
  readonly updated_by?: string | null;
}

/** Payload accepted when creating or updating a message. */
export interface MessageInput {
  readonly from: string;
  readonly to: string;
  readonly body: string;
  readonly subject?: string;
  readonly type?: "sms" | "mms";
  readonly scheduled_at?: string;
  readonly webhook_url?: string;
  readonly reference?: string;
  readonly messaging_service_id?: string;
  readonly custom_mappings?: Readonly<Record<string, unknown>> | null;
}

/** Pagination cursors returned in `meta.cursors`. */
export interface Cursors {
  readonly current?: string | null;
  readonly next?: string | null;
  readonly previous?: string | null;
}

/** Response metadata. */
export interface Meta {
  readonly items_on_page?: number;
  readonly cursors?: Cursors;
}

/** Links to neighbouring pages. */
export interface Links {
  readonly current?: string;
  readonly next?: string | null;
  readonly previous?: string | null;
}

/** Standard Apideck response envelope. */
export interface ApiEnvelope<T> {
  readonly status_code?: number;
  readonly status?: string;
  readonly service?: string;
  readonly resource?: string;
  readonly operation?: string;
  readonly data?: T;
  readonly meta?: Meta;
  readonly links?: Links;
}

/** Identifier-only payload returned by create/update/delete. */
export interface UnifiedId {
  readonly id: string;
}

/** Constructor options for {@link SmsClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://unify.apideck.com`. */
  baseUrl?: string;
  /** Apideck application id sent as `x-apideck-app-id`. */
  appId?: string;
  /** Apideck API key sent as a bearer `Authorization` header. */
  apiKey?: string;
  /** Consumer id sent as `x-apideck-consumer-id`. */
  consumerId?: string;
  /** Connector service id sent as `x-apideck-service-id`. */
  serviceId?: string;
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

/** Headers and debugging switches shared by every operation. */
export interface CommonParams {
  /** Include the raw upstream response (`raw` query flag). */
  readonly raw?: boolean;
  /** Override `x-apideck-consumer-id` for this call. */
  readonly consumerId?: string;
  /** Override `x-apideck-app-id` for this call. */
  readonly appId?: string;
  /** Override `x-apideck-service-id` for this call. */
  readonly serviceId?: string;
}

/** Parameters for `GET /sms/messages`. */
export interface MessagesAllParams extends CommonParams {
  readonly cursor?: string | null;
  readonly limit?: number;
  readonly fields?: string | null;
}

/** Parameters for `POST /sms/messages`. */
export interface MessagesAddParams extends CommonParams {
  readonly message: MessageInput;
}

/** Parameters for `GET /sms/messages/{id}`. */
export interface MessagesOneParams extends CommonParams {
  readonly id: string;
  readonly fields?: string | null;
}

/** Parameters for `PATCH /sms/messages/{id}`. */
export interface MessagesUpdateParams extends CommonParams {
  readonly id: string;
  readonly message: MessageInput;
}

/** Parameters for `DELETE /sms/messages/{id}`. */
export interface MessagesDeleteParams extends CommonParams {
  readonly id: string;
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
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly headers?: Readonly<Record<string, string | undefined>>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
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

function appendQuery(url: URL, query: Readonly<Record<string, QueryValue>> | undefined): void {
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

/**
 * Typed client for the Apideck SMS API.
 *
 * @example
 * const client = new SmsClient({ apiKey: "sk_live", appId: "app", consumerId: "user" });
 * const page = await client.messagesAll({ limit: 20 });
 */
export class SmsClient {
  readonly baseUrl: string;
  private readonly appId: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly consumerId: string | undefined;
  private readonly serviceId: string | undefined;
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
    this.serviceId = options.serviceId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a URL for a known endpoint path, blocking origin escapes. */
  buildUrl(path: string, pathParams?: PathParams, query?: Readonly<Record<string, QueryValue>>): URL {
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

  /** `GET /sms/messages` — list messages. */
  async messagesAll(
    params: MessagesAllParams = {},
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<readonly Message[]>> {
    return this.request<ApiEnvelope<readonly Message[]>>("GET", "/sms/messages", {
      query: {
        raw: params.raw,
        cursor: params.cursor,
        limit: params.limit,
        fields: params.fields,
      },
      headers: this.headerOverrides(params),
      signal: options.signal,
    });
  }

  /** `POST /sms/messages` — create a message. */
  async messagesAdd(
    params: MessagesAddParams,
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<UnifiedId>> {
    return this.request<ApiEnvelope<UnifiedId>>("POST", "/sms/messages", {
      query: { raw: params.raw },
      headers: this.headerOverrides(params),
      body: params.message,
      signal: options.signal,
    });
  }

  /** `GET /sms/messages/{id}` — get one message. */
  async messagesOne(
    params: MessagesOneParams,
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<Message>> {
    return this.request<ApiEnvelope<Message>>("GET", "/sms/messages/{id}", {
      path: { id: params.id },
      query: { raw: params.raw, fields: params.fields },
      headers: this.headerOverrides(params),
      signal: options.signal,
    });
  }

  /** `PATCH /sms/messages/{id}` — update a message. */
  async messagesUpdate(
    params: MessagesUpdateParams,
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<UnifiedId>> {
    return this.request<ApiEnvelope<UnifiedId>>("PATCH", "/sms/messages/{id}", {
      path: { id: params.id },
      query: { raw: params.raw },
      headers: this.headerOverrides(params),
      body: params.message,
      signal: options.signal,
    });
  }

  /** `DELETE /sms/messages/{id}` — delete a message. */
  async messagesDelete(
    params: MessagesDeleteParams,
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<UnifiedId>> {
    return this.request<ApiEnvelope<UnifiedId>>("DELETE", "/sms/messages/{id}", {
      path: { id: params.id },
      query: { raw: params.raw },
      headers: this.headerOverrides(params),
      signal: options.signal,
    });
  }

  private headerOverrides(params: CommonParams): Readonly<Record<string, string | undefined>> {
    return {
      "x-apideck-consumer-id": params.consumerId,
      "x-apideck-app-id": params.appId,
      "x-apideck-service-id": params.serviceId,
    };
  }

  private buildHeaders(call: CallParams): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    const consumerId = call.headers?.["x-apideck-consumer-id"] ?? this.consumerId;
    const appId = call.headers?.["x-apideck-app-id"] ?? this.appId;
    const serviceId = call.headers?.["x-apideck-service-id"] ?? this.serviceId;
    if (appId !== undefined) {
      headers.set("x-apideck-app-id", sanitizeHeaderValue(appId));
    }
    if (consumerId !== undefined) {
      headers.set("x-apideck-consumer-id", sanitizeHeaderValue(consumerId));
    }
    if (serviceId !== undefined) {
      headers.set("x-apideck-service-id", sanitizeHeaderValue(serviceId));
    }
    if (this.apiKey !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.apiKey)}`);
    }
    headers.set("Accept", "application/json");
    if (call.body !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private async request<T>(method: string, path: string, call: CallParams): Promise<T> {
    const url = this.buildUrl(path, call.path, call.query);
    const text = await this.send(method, url, call);
    if (text.length === 0) {
      return undefined as T;
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", 200, text);
    }
  }

  private async send(method: string, url: URL, call: CallParams): Promise<string> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      call.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders(call);
        const init: RequestInit = {
          method,
          headers,
          signal: controller.signal,
          body: call.body === undefined ? undefined : JSON.stringify(call.body),
        };
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (response.ok) {
          return text;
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
        call.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new SmsClient(options)`. */
export function createClient(options: ClientOptions = {}): SmsClient {
  return new SmsClient(options);
}
