/**
 * Zero-dependency TypeScript SDK for the Health Repository Provider (HIP)
 * specifications of the Ayushman Bharat Digital Mission
 * (`apisguru-apis-ndhm.gov.in-ndhm-hip-0.5-openapi`).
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
  { method: "GET", path: "/v0.5/.well-known/openid-configuration", operationId: "getOpenIdConfiguration" },
  { method: "POST", path: "/v0.5/care-contexts/discover", operationId: "discoverCareContexts" },
  { method: "POST", path: "/v0.5/care-contexts/on-discover", operationId: "onDiscoverCareContexts" },
  { method: "GET", path: "/v0.5/certs", operationId: "getCerts" },
  { method: "POST", path: "/v0.5/consents/hip/notify", operationId: "consentHipNotify" },
  { method: "POST", path: "/v0.5/consents/hip/on-notify", operationId: "consentHipOnNotify" },
  { method: "POST", path: "/v0.5/health-information/hip/on-request", operationId: "healthInformationHipOnRequest" },
  { method: "POST", path: "/v0.5/health-information/hip/request", operationId: "healthInformationHipRequest" },
  { method: "POST", path: "/v0.5/health-information/notify", operationId: "healthInformationNotify" },
  { method: "POST", path: "/v0.5/health-information/transfer", operationId: "healthInformationTransfer" },
  { method: "GET", path: "/v0.5/heartbeat", operationId: "getHeartbeat" },
  { method: "POST", path: "/v0.5/links/link/add-contexts", operationId: "linkAddContexts" },
  { method: "POST", path: "/v0.5/links/link/confirm", operationId: "linkConfirm" },
  { method: "POST", path: "/v0.5/links/link/init", operationId: "linkInit" },
  { method: "POST", path: "/v0.5/links/link/on-add-contexts", operationId: "linkOnAddContexts" },
  { method: "POST", path: "/v0.5/links/link/on-confirm", operationId: "linkOnConfirm" },
  { method: "POST", path: "/v0.5/links/link/on-init", operationId: "linkOnInit" },
  { method: "POST", path: "/v0.5/patients/profile/on-share", operationId: "onShareProfile" },
  { method: "POST", path: "/v0.5/patients/profile/share", operationId: "shareProfile" },
  { method: "POST", path: "/v0.5/patients/sms/notify", operationId: "notifyPatientSms" },
  { method: "POST", path: "/v0.5/patients/sms/on-notify", operationId: "onNotifyPatientSms" },
  { method: "POST", path: "/v0.5/sessions", operationId: "createSession" },
  { method: "POST", path: "/v0.5/users/auth/confirm", operationId: "confirmAuth" },
  { method: "POST", path: "/v0.5/users/auth/fetch-modes", operationId: "fetchAuthModes" },
  { method: "POST", path: "/v0.5/users/auth/init", operationId: "initAuth" },
  { method: "POST", path: "/v0.5/users/auth/notify", operationId: "notifyAuth" },
  { method: "POST", path: "/v0.5/users/auth/on-confirm", operationId: "onConfirmAuth" },
  { method: "POST", path: "/v0.5/users/auth/on-fetch-modes", operationId: "onFetchAuthModes" },
  { method: "POST", path: "/v0.5/users/auth/on-init", operationId: "onInitAuth" },
  { method: "POST", path: "/v0.5/users/auth/on-notify", operationId: "onNotifyAuth" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON value as returned by the NDHM APIs. */
export type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];

/** A JSON object payload. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** `Error` object shared by every error response of the specification. */
export interface ErrorBody {
  readonly code: number;
  readonly message: string;
}

/** Standard NDHM error envelope. */
export interface ErrorResponse {
  readonly error?: ErrorBody;
}

/** `GET /v0.5/.well-known/openid-configuration` response. */
export interface OpenIdConfiguration {
  readonly jwks_uri?: string;
}

/** A single key or certificate of `GET /v0.5/certs`. */
export interface CertificateOrKey {
  readonly alg?: string;
  readonly e?: string;
  readonly kid?: string;
  readonly kty?: string;
  readonly n?: string;
  readonly use?: string;
  readonly x5c?: readonly string[];
  readonly x5t?: string;
  readonly "x5t#S256"?: string;
}

/** `GET /v0.5/certs` response. */
export interface Certs {
  readonly keys?: readonly CertificateOrKey[];
}

/** `GET /v0.5/heartbeat` response. */
export interface HeartbeatResponse {
  readonly error?: ErrorBody;
  readonly status: "UP" | "DOWN";
  readonly timestamp: string;
}

/** Body of `POST /v0.5/sessions`. */
export interface SessionRequest {
  readonly clientId: string;
  readonly clientSecret: string;
}

/** `POST /v0.5/sessions` response. */
export interface SessionResponse {
  readonly accessToken?: string;
  readonly expiresIn?: number;
  readonly refreshExpiresIn?: number;
  readonly refreshToken?: string;
  readonly tokenType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Access token sent as the `Authorization` header on every request. */
  token?: string;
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

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string | undefined>;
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

const DEFAULT_BASE_URL = "https://dev.ndhm.gov.in/gateway";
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
 * Typed client for the NDHM HIP (Health Repository Provider) APIs.
 *
 * @example
 * const client = new OrchidClient({ token: accessToken });
 * const session = await client.createSession({ clientId, clientSecret });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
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

  /** Execute any operation of the specification. */
  async request<T>(method: string, path: string, options: RequestOptions & { body?: unknown } = {}): Promise<T> {
    const url = this.buildUrl(path, options.query);
    const hasBody = options.body !== undefined;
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
        if (this.token !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.token));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          if (value !== undefined) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        headers.set("Accept", "application/json");
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (hasBody) {
          init.body = JSON.stringify(options.body);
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

  /** `GET /v0.5/.well-known/openid-configuration` — Get openid configuration. */
  async getOpenIdConfiguration<T = OpenIdConfiguration>(options: RequestOptions = {}): Promise<T> {
    return this.request<T>("GET", "/v0.5/.well-known/openid-configuration", options);
  }

  /** `POST /v0.5/care-contexts/discover` — Discover patient's accounts. */
  async discoverCareContexts<T = JsonObject>(body: JsonObject, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/v0.5/care-contexts/discover", { ...options, body });
  }

  /** `POST /v0.5/care-contexts/on-discover` — Response to patient's account discovery request. */
  async onDiscoverCareContexts<T = JsonObject>(body: JsonObject, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/v0.5/care-contexts/on-discover", { ...options, body });
  }

  /** `GET /v0.5/certs` — Get certs for JWT verification. */
  async getCerts<T = Certs>(options: RequestOptions = {}): Promise<T> {
    return this.request<T>("GET", "/v0.5/certs", options);
  }

  /** `POST /v0.5/consents/hip/notify` — Consent notification. */
  async consentHipNotify<T = JsonObject>(body: JsonObject, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/v0.5/consents/hip/notify", { ...options, body });
  }

  /** `POST /v0.5/consents/hip/on-notify` — Consent notification acknowledgement. */
  async consentHipOnNotify<T = JsonObject>(body: JsonObject, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/v0.5/consents/hip/on-notify", { ...options, body });
  }

  /** `POST /v0.5/health-information/hip/on-request` — Health information data request. */
  async healthInformationHipOnRequest<T = JsonObject>(body: JsonObject, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/v0.5/health-information/hip/on-request", { ...options, body });
  }

  /** `POST /v0.5/health-information/hip/request` — Health information data request from CM. */
  async healthInformationHipRequest<T = JsonObject>(body: JsonObject, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/v0.5/health-information/hip/request", { ...options, body });
  }

  /** `POST /v0.5/health-information/notify` — Notification of data flow events. */
  async healthInformationNotify<T = JsonObject>(body: JsonObject, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/v0.5/health-information/notify", { ...options, body });
  }

  /** `POST /v0.5/health-information/transfer` — Health information transfer callback. */
  async healthInformationTransfer<T = JsonObject>(body: JsonObject, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/v0.5/health-information/transfer", { ...options, body });
  }

  /** `GET /v0.5/heartbeat` — Service heartbeat. */
  async getHeartbeat<T = HeartbeatResponse>(options: RequestOptions = {}): Promise<T> {
    return this.request<T>("GET", "/v0.5/heartbeat", options);
  }

  /** `POST /v0.5/links/link/add-contexts` — HIP initiated care-context linking. */
  async linkAddContexts<T = JsonObject>(body: JsonObject, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/v0.5/links/link/add-contexts", { ...options, body });
  }

  /** `POST /v0.5/links/link/confirm` — Token submission for link confirmation. */
  async linkConfirm<T = JsonObject>(body: JsonObject, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/v0.5/links/link/confirm", { ...options, body });
  }

  /** `POST /v0.5/links/link/init` — Link patient's care contexts. */
  async linkInit<T = JsonObject>(body: JsonObject, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/v0.5/links/link/init", { ...options, body });
  }

  /** `POST /v0.5/links/link/on-add-contexts` — Callback for HIP initiated linking. */
  async linkOnAddContexts<T = JsonObject>(body: JsonObject, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/v0.5/links/link/on-add-contexts", { ...options, body });
  }

  /** `POST /v0.5/links/link/on-confirm` — Token authenticated by HIP. */
  async linkOnConfirm<T = JsonObject>(body: JsonObject, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/v0.5/links/link/on-confirm", { ...options, body });
  }

  /** `POST /v0.5/links/link/on-init` — Response to patient's care context link request. */
  async linkOnInit<T = JsonObject>(body: JsonObject, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/v0.5/links/link/on-init", { ...options, body });
  }

  /** `POST /v0.5/patients/profile/on-share` — Response to patient's share profile request. */
  async onShareProfile<T = JsonObject>(body: JsonObject, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/v0.5/patients/profile/on-share", { ...options, body });
  }

  /** `POST /v0.5/patients/profile/share` — Share patient profile details. */
  async shareProfile<T = JsonObject>(body: JsonObject, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/v0.5/patients/profile/share", { ...options, body });
  }

  /** `POST /v0.5/patients/sms/notify` — Send SMS notifications to patients. */
  async notifyPatientSms<T = JsonObject>(body: JsonObject, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/v0.5/patients/sms/notify", { ...options, body });
  }

  /** `POST /v0.5/patients/sms/on-notify` — Acknowledgement of the SMS notification. */
  async onNotifyPatientSms<T = JsonObject>(body: JsonObject, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/v0.5/patients/sms/on-notify", { ...options, body });
  }

  /** `POST /v0.5/sessions` — Get access token. */
  async createSession<T = SessionResponse>(body: SessionRequest, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/v0.5/sessions", { ...options, body });
  }

  /** `POST /v0.5/users/auth/confirm` — Confirmation of user authentication. */
  async confirmAuth<T = JsonObject>(body: JsonObject, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/v0.5/users/auth/confirm", { ...options, body });
  }

  /** `POST /v0.5/users/auth/fetch-modes` — Supported authentication modes. */
  async fetchAuthModes<T = JsonObject>(body: JsonObject, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/v0.5/users/auth/fetch-modes", { ...options, body });
  }

  /** `POST /v0.5/users/auth/init` — Initialize authentication from HIP. */
  async initAuth<T = JsonObject>(body: JsonObject, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/v0.5/users/auth/init", { ...options, body });
  }

  /** `POST /v0.5/users/auth/notify` — Direct mode authentication notification. */
  async notifyAuth<T = JsonObject>(body: JsonObject, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/v0.5/users/auth/notify", { ...options, body });
  }

  /** `POST /v0.5/users/auth/on-confirm` — Callback for `/auth/confirm`. */
  async onConfirmAuth<T = JsonObject>(body: JsonObject, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/v0.5/users/auth/on-confirm", { ...options, body });
  }

  /** `POST /v0.5/users/auth/on-fetch-modes` — Identification result for a CM user-id. */
  async onFetchAuthModes<T = JsonObject>(body: JsonObject, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/v0.5/users/auth/on-fetch-modes", { ...options, body });
  }

  /** `POST /v0.5/users/auth/on-init` — Response to authentication initialization. */
  async onInitAuth<T = JsonObject>(body: JsonObject, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/v0.5/users/auth/on-init", { ...options, body });
  }

  /** `POST /v0.5/users/auth/on-notify` — Acknowledgement of auth notification. */
  async onNotifyAuth<T = JsonObject>(body: JsonObject, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", "/v0.5/users/auth/on-notify", { ...options, body });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
