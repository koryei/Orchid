/**
 * Zero-dependency TypeScript SDK for the Vonage Application API v2.1.4
 * (`apisguru-apis-nexmo.com-application.v2-2.1.4-openapi`).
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
  { method: "GET", path: "/", operationId: "listApplication" },
  { method: "POST", path: "/", operationId: "createApplication" },
  { method: "DELETE", path: "/{id}", operationId: "deleteApplication" },
  { method: "GET", path: "/{id}", operationId: "getApplication" },
  { method: "PUT", path: "/{id}", operationId: "updateApplication" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON value produced by the API. */
export type JsonValue = string | number | boolean | null | JsonObject | JsonArray;

/** JSON object produced by the API. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** JSON array produced by the API. */
export type JsonArray = readonly JsonValue[];

/** Webhook target used by an application capability. */
export interface WebhookTarget {
  readonly address?: string;
  readonly http_method?: string;
  readonly connection_timeout?: number;
  readonly socket_timeout?: number;
}

/** Payments configuration of the voice capability. */
export interface VoicePayments {
  readonly gateways?: readonly {
    readonly credential?: string;
    readonly mode?: string;
    readonly type?: string;
  }[];
}

/** Voice capability configuration. */
export interface VoiceCapability {
  readonly conversation_ttl?: number;
  readonly payments?: VoicePayments;
  readonly signed_callbacks?: boolean;
  readonly webhooks?: {
    readonly answer_url?: WebhookTarget;
    readonly event_url?: WebhookTarget;
    readonly fallback_answer_url?: WebhookTarget;
  };
}

/** Messages capability configuration. */
export interface MessagesCapability {
  readonly version?: string;
  readonly webhooks?: {
    readonly inbound_url?: WebhookTarget;
    readonly status_url?: WebhookTarget;
  };
}

/** RTC capability configuration. */
export interface RtcCapability {
  readonly leg_persistence_time?: number;
  readonly signed_callbacks?: boolean;
  readonly webhooks?: { readonly event_url?: WebhookTarget };
}

/** Verify capability configuration. */
export interface VerifyCapability {
  readonly version?: string;
  readonly webhooks?: { readonly status_url?: WebhookTarget };
}

/** Meetings capability configuration. */
export interface MeetingsCapability {
  readonly webhooks?: {
    readonly recording_changed?: WebhookTarget;
    readonly room_changed?: WebhookTarget;
    readonly session_changed?: WebhookTarget;
  };
}

/** Every product capability an application can enable. */
export interface Capabilities {
  readonly meetings?: MeetingsCapability;
  readonly messages?: MessagesCapability;
  readonly rtc?: RtcCapability;
  readonly vbc?: JsonObject;
  readonly verify?: VerifyCapability;
  readonly voice?: VoiceCapability;
}

/** Privacy configuration of an application. */
export interface PrivacyConfig {
  readonly improve_ai?: boolean;
}

/** Public/private key pair of an application. */
export interface ApplicationKeys {
  readonly public_key?: string;
  readonly private_key?: string;
}

/** A Vonage application as returned by the API. */
export interface Application {
  readonly id?: string;
  readonly name?: string;
  readonly capabilities?: Capabilities;
  readonly privacy?: PrivacyConfig;
  readonly keys?: ApplicationKeys;
}

/** Paginated collection returned by `GET /`. */
export interface ApplicationResponseCollection {
  readonly _embedded?: { readonly applications?: readonly Application[] };
  readonly page?: number;
  readonly page_size?: number;
  readonly total_items?: number;
  readonly total_pages?: number;
}

/** Body accepted by `POST /` and `PUT /{id}`. */
export interface ApplicationPayload {
  readonly name: string;
  readonly capabilities?: Capabilities;
  readonly keys?: { readonly public_key?: string };
  readonly privacy?: PrivacyConfig;
}

/** Query parameters accepted by `GET /`. */
export interface ListApplicationsParams {
  readonly page_size?: number;
  readonly page?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Basic-auth user name (Vonage API key). */
  apiKey?: string;
  /** Basic-auth password (Vonage API secret). */
  apiSecret?: string;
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

const DEFAULT_BASE_URL = "https://api.nexmo.com/v2/applications";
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

function encodeBasic(user: string, secret: string): string {
  const raw = `${user}:${secret}`;
  if (typeof btoa === "function") {
    return `Basic ${btoa(raw)}`;
  }
  return `Basic ${Buffer.from(raw, "utf8").toString("base64")}`;
}

/**
 * Typed client for the Vonage Application API.
 *
 * @example
 * const client = new OrchidClient({ apiKey, apiSecret });
 * const page = await client.listApplications({ page_size: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly authorization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.authorization =
      options.apiKey !== undefined && options.apiSecret !== undefined
        ? encodeBasic(options.apiKey, options.apiSecret)
        : undefined;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /` (listApplication) — list available applications. */
  async listApplications(
    params: ListApplicationsParams = {},
    options: RequestOptions = {}
  ): Promise<ApplicationResponseCollection> {
    return this.request<ApplicationResponseCollection>(
      "GET",
      "/",
      { page_size: params.page_size, page: params.page },
      undefined,
      options
    );
  }

  /** `POST /` (createApplication) — create an application. */
  async createApplication(
    body: ApplicationPayload,
    options: RequestOptions = {}
  ): Promise<Application> {
    return this.request<Application>("POST", "/", {}, body, options);
  }

  /** `GET /{id}` (getApplication) — fetch a single application. */
  async getApplication(id: string, options: RequestOptions = {}): Promise<Application> {
    return this.request<Application>("GET", `/${encodeSegment(id)}`, {}, undefined, options);
  }

  /** `PUT /{id}` (updateApplication) — replace an application. */
  async updateApplication(
    id: string,
    body: ApplicationPayload,
    options: RequestOptions = {}
  ): Promise<Application> {
    return this.request<Application>("PUT", `/${encodeSegment(id)}`, {}, body, options);
  }

  /** `DELETE /{id}` (deleteApplication) — delete an application permanently. */
  async deleteApplication(id: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", `/${encodeSegment(id)}`, {}, undefined, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.authorization !== undefined) {
          headers.set("Authorization", this.authorization);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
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
}

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
