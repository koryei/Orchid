/**
 * Zero-dependency TypeScript SDK for the NDHM Health Data Consent Manager API
 * (`apisguru-apis-ndhm.gov.in-ndhm-cm-0.5-openapi`).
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
  { method: "POST", path: "/v0.5/care-contexts/on-discover", operationId: "careContextsOnDiscover" },
  { method: "POST", path: "/v0.5/consent-requests/init", operationId: "consentRequestsInit" },
  { method: "POST", path: "/v0.5/consent-requests/status", operationId: "consentRequestsStatus" },
  { method: "POST", path: "/v0.5/consents/fetch", operationId: "consentsFetch" },
  { method: "POST", path: "/v0.5/consents/hip/on-notify", operationId: "consentsHipOnNotify" },
  { method: "POST", path: "/v0.5/consents/hiu/on-notify", operationId: "consentsHiuOnNotify" },
  { method: "POST", path: "/v0.5/health-information/notify", operationId: "healthInformationNotify" },
  { method: "POST", path: "/v0.5/health-information/on-request", operationId: "healthInformationOnRequest" },
  { method: "POST", path: "/v0.5/health-information/request", operationId: "healthInformationRequest" },
  { method: "GET", path: "/v0.5/heartbeat", operationId: "heartbeat" },
  { method: "POST", path: "/v0.5/links/link/add-contexts", operationId: "linksLinkAddContexts" },
  { method: "POST", path: "/v0.5/links/link/on-confirm", operationId: "linksLinkOnConfirm" },
  { method: "POST", path: "/v0.5/links/link/on-init", operationId: "linksLinkOnInit" },
  { method: "POST", path: "/v0.5/patients/find", operationId: "patientsFind" },
  { method: "POST", path: "/v0.5/patients/profile/on-share", operationId: "patientsProfileOnShare" },
  { method: "POST", path: "/v0.5/subscription-requests/cm/init", operationId: "subscriptionRequestsCmInit" },
  {
    method: "POST",
    path: "/v0.5/subscription-requests/hiu/on-notify",
    operationId: "subscriptionRequestsHiuOnNotify",
  },
  { method: "POST", path: "/v0.5/subscriptions/hiu/on-notify", operationId: "subscriptionsHiuOnNotify" },
  { method: "POST", path: "/v0.5/users/auth/confirm", operationId: "usersAuthConfirm" },
  { method: "POST", path: "/v0.5/users/auth/fetch-modes", operationId: "usersAuthFetchModes" },
  { method: "POST", path: "/v0.5/users/auth/init", operationId: "usersAuthInit" },
  { method: "POST", path: "/v0.5/users/auth/on-notify", operationId: "usersAuthOnNotify" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A JSON object as exchanged by the consent manager. */
export type JsonObject = Record<string, unknown>;

/** Request payload accepted by every POST operation. */
export type RequestBody = JsonObject;

/** Error detail envelope defined by the specification. */
export interface ErrorDetail {
  readonly code?: number;
  readonly message?: string;
}

/** Error response returned for 4xx/5xx replies. */
export interface ErrorResponse {
  readonly error?: ErrorDetail;
}

/** Reference to the request a callback responds to. */
export interface RequestReference {
  readonly requestId?: string;
}

/** Response of `GET /v0.5/heartbeat`. */
export interface HeartbeatResponse {
  readonly status?: "UP" | "DOWN";
  readonly error?: ErrorDetail;
  readonly timestamp?: string;
}

/** Acknowledgement envelope shared by several callback operations. */
export interface AcknowledgementResponse {
  readonly requestId?: string;
  readonly timestamp?: string;
  readonly resp?: RequestReference;
  readonly error?: ErrorDetail;
  readonly acknowledgement?: JsonObject | readonly JsonObject[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Access token issued after login with the gateway auth server. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://dev.ndhm.gov.in/cm";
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

/**
 * Typed client for the Health Data Consent Manager API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * await client.usersAuthInit({ requestId, timestamp, query });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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
    return url;
  }

  /** `GET /v0.5/heartbeat` — service liveness probe. */
  async heartbeat(options: RequestOptions = {}): Promise<HeartbeatResponse> {
    return this.request<HeartbeatResponse>("GET", "/v0.5/heartbeat", undefined, options);
  }

  /** `POST /v0.5/care-contexts/on-discover` — discovery result from a HIP. */
  async careContextsOnDiscover(body: RequestBody, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/v0.5/care-contexts/on-discover", body, options);
  }

  /** `POST /v0.5/consent-requests/init` — create a consent request. */
  async consentRequestsInit(body: RequestBody, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/v0.5/consent-requests/init", body, options);
  }

  /** `POST /v0.5/consent-requests/status` — status of a consent request. */
  async consentRequestsStatus(body: RequestBody, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/v0.5/consent-requests/status", body, options);
  }

  /** `POST /v0.5/consents/fetch` — fetch a consent artefact. */
  async consentsFetch(body: RequestBody, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/v0.5/consents/fetch", body, options);
  }

  /** `POST /v0.5/consents/hip/on-notify` — HIP consent notification ack. */
  async consentsHipOnNotify(body: RequestBody, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/v0.5/consents/hip/on-notify", body, options);
  }

  /** `POST /v0.5/consents/hiu/on-notify` — HIU consent notification ack. */
  async consentsHiuOnNotify(body: RequestBody, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/v0.5/consents/hiu/on-notify", body, options);
  }

  /** `POST /v0.5/health-information/notify` — data-flow status notification. */
  async healthInformationNotify(body: RequestBody, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/v0.5/health-information/notify", body, options);
  }

  /** `POST /v0.5/health-information/on-request` — HIP ack of a data request. */
  async healthInformationOnRequest(body: RequestBody, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/v0.5/health-information/on-request", body, options);
  }

  /** `POST /v0.5/health-information/request` — HIU health information request. */
  async healthInformationRequest(body: RequestBody, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/v0.5/health-information/request", body, options);
  }

  /** `POST /v0.5/links/link/add-contexts` — HIP initiated care-context linking. */
  async linksLinkAddContexts(body: RequestBody, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/v0.5/links/link/add-contexts", body, options);
  }

  /** `POST /v0.5/links/link/on-confirm` — link confirmation result. */
  async linksLinkOnConfirm(body: RequestBody, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/v0.5/links/link/on-confirm", body, options);
  }

  /** `POST /v0.5/links/link/on-init` — link request result from a HIP. */
  async linksLinkOnInit(body: RequestBody, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/v0.5/links/link/on-init", body, options);
  }

  /** `POST /v0.5/patients/find` — identify a patient by CM user id. */
  async patientsFind(body: RequestBody, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/v0.5/patients/find", body, options);
  }

  /** `POST /v0.5/patients/profile/on-share` — share profile result from a HIP. */
  async patientsProfileOnShare(body: RequestBody, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/v0.5/patients/profile/on-share", body, options);
  }

  /** `POST /v0.5/subscription-requests/cm/init` — request a subscription. */
  async subscriptionRequestsCmInit(body: RequestBody, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/v0.5/subscription-requests/cm/init", body, options);
  }

  /** `POST /v0.5/subscription-requests/hiu/on-notify` — HIU subscription ack. */
  async subscriptionRequestsHiuOnNotify(body: RequestBody, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/v0.5/subscription-requests/hiu/on-notify", body, options);
  }

  /** `POST /v0.5/subscriptions/hiu/on-notify` — HIU subscription notification ack. */
  async subscriptionsHiuOnNotify(body: RequestBody, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/v0.5/subscriptions/hiu/on-notify", body, options);
  }

  /** `POST /v0.5/users/auth/confirm` — confirm a user authentication. */
  async usersAuthConfirm(body: RequestBody, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/v0.5/users/auth/confirm", body, options);
  }

  /** `POST /v0.5/users/auth/fetch-modes` — supported auth modes for a purpose. */
  async usersAuthFetchModes(body: RequestBody, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/v0.5/users/auth/fetch-modes", body, options);
  }

  /** `POST /v0.5/users/auth/init` — initialize user authentication. */
  async usersAuthInit(body: RequestBody, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/v0.5/users/auth/init", body, options);
  }

  /** `POST /v0.5/users/auth/on-notify` — auth notification acknowledgement. */
  async usersAuthOnNotify(body: RequestBody, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/v0.5/users/auth/on-notify", body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    body: RequestBody | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.accessToken));
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
