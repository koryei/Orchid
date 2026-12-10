/**
 * Zero-dependency TypeScript SDK for the Nexmo Application API v1
 * (`apisguru-apis-nexmo.com-application-1.0.2-openapi`).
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
  { method: "GET", path: "/", operationId: "retrieveApplications" },
  { method: "POST", path: "/", operationId: "createApplication" },
  { method: "DELETE", path: "/{app_id}", operationId: "deleteApplication" },
  { method: "GET", path: "/{app_id}", operationId: "retrieveApplication" },
  { method: "PUT", path: "/{app_id}", operationId: "updateApplication" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Credentials every application call needs. */
export interface Credentials {
  /** Nexmo API key (`api_key` query parameter). */
  apiKey: string;
  /** Nexmo API secret (`api_secret` query parameter). */
  apiSecret: string;
}

/** Webhook HTTP verb accepted by the API. */
export type HttpMethod = "GET" | "POST";

/** Application product type. */
export type ApplicationType = "voice" | "messages";

/** One voice webhook entry. */
export interface VoiceWebhook {
  readonly endpoint_type: "answer_url" | "event_url";
  readonly endpoint: string;
  readonly http_method: HttpMethod;
}

/** One messages webhook entry. */
export interface MessagesWebhook {
  readonly endpoint_type: "inbound_url" | "status_url";
  readonly endpoint: string;
  readonly http_method: HttpMethod;
}

/** Product webhook grouping for a `voice` application. */
export interface VoiceConfiguration {
  readonly webhooks?: readonly VoiceWebhook[];
}

/** Product webhook grouping for a `messages` application. */
export interface MessagesConfiguration {
  readonly webhooks?: readonly MessagesWebhook[];
}

/** Public key material attached to an application. */
export interface ApplicationKeys {
  readonly public_key?: string;
}

/** Keys returned right after creation (includes the private key). */
export interface CreatedApplicationKeys extends ApplicationKeys {
  readonly private_key?: string;
}

/** HAL-style links block. */
export interface Links {
  readonly href?: string;
}

/** A single Nexmo application resource. */
export interface Application {
  readonly id?: string;
  readonly name: string;
  readonly keys?: ApplicationKeys;
  readonly messages: MessagesConfiguration;
  readonly voice: VoiceConfiguration;
  readonly _links?: Links;
}

/** A freshly created application (carries the private key once). */
export interface CreatedApplication extends Omit<Application, "keys"> {
  readonly keys?: CreatedApplicationKeys;
}

/** Paged list of applications. */
export interface ApplicationList {
  readonly count: number;
  readonly page_index: number;
  readonly page_size: number;
  readonly _embedded: { readonly applications?: readonly Application[] };
  readonly _links: Links;
}

/** Body accepted by {@link OrchidClient.createApplication}. */
export interface CreateApplicationBody extends Credentials {
  readonly name: string;
  readonly type: ApplicationType;
  readonly answer_url?: string;
  readonly answer_method?: string;
  readonly event_url?: string;
  readonly event_method?: string;
  readonly inbound_url?: string;
  readonly inbound_method?: string;
  readonly status_url?: string;
  readonly status_method?: string;
}

/** Body accepted by {@link OrchidClient.updateApplication}. */
export interface UpdateApplicationBody extends CreateApplicationBody {}

/** Pagination parameters for the list endpoint. */
export interface ListApplicationsParams extends Credentials {
  /** Records per page (default 10). */
  pageSize?: number;
  /** Offset from the first page (default 0). */
  pageIndex?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://api.nexmo.com/v1/applications";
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

/** Validate and percent-encode an application id for use as a path segment. */
function appPath(appId: string): string {
  const id = appId.trim();
  if (id.length === 0 || id.includes("/") || id === "." || id === "..") {
    throw new Error(`Invalid application id: ${appId}`);
  }
  return `/${encodeURIComponent(id)}`;
}

/**
 * Typed client for the Nexmo Application API.
 *
 * @example
 * const client = new OrchidClient();
 * const apps = await client.retrieveApplications({ apiKey: "k", apiSecret: "s" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** `GET /` — retrieve all applications. */
  async retrieveApplications(
    params: ListApplicationsParams,
    options: RequestOptions = {}
  ): Promise<ApplicationList> {
    return this.request<ApplicationList>(
      "GET",
      "/",
      {
        api_key: params.apiKey,
        api_secret: params.apiSecret,
        page_size: params.pageSize,
        page_index: params.pageIndex,
      },
      undefined,
      options
    );
  }

  /** `POST /` — create a new application. */
  async createApplication(
    body: CreateApplicationBody,
    options: RequestOptions = {}
  ): Promise<CreatedApplication> {
    return this.request<CreatedApplication>("POST", "/", {}, body, options);
  }

  /** `GET /{app_id}` — retrieve a single application. */
  async retrieveApplication(
    appId: string,
    credentials: Credentials,
    options: RequestOptions = {}
  ): Promise<Application> {
    return this.request<Application>(
      "GET",
      appPath(appId),
      { api_key: credentials.apiKey, api_secret: credentials.apiSecret },
      undefined,
      options
    );
  }

  /** `PUT /{app_id}` — update an existing application. */
  async updateApplication(
    appId: string,
    body: UpdateApplicationBody,
    options: RequestOptions = {}
  ): Promise<Application> {
    return this.request<Application>("PUT", appPath(appId), {}, body, options);
  }

  /** `DELETE /{app_id}` — destroy an application. */
  async deleteApplication(appId: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", appPath(appId), {}, undefined, options);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
