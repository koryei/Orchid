/**
 * Zero-dependency TypeScript SDK for the NDHM Health Repository Provider API
 * for HIUs (`apisguru-apis-ndhm.gov.in-ndhm-hiu-0.5-openapi`, version 0.5).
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
  { method: "GET", path: "/v0.5/certs", operationId: "getCerts" },
  { method: "POST", path: "/v0.5/consent-requests/init", operationId: "initConsentRequest" },
  { method: "POST", path: "/v0.5/consent-requests/on-init", operationId: "onInitConsentRequest" },
  { method: "POST", path: "/v0.5/consent-requests/on-status", operationId: "onStatusConsentRequest" },
  { method: "POST", path: "/v0.5/consent-requests/status", operationId: "getConsentRequestStatus" },
  { method: "POST", path: "/v0.5/consents/fetch", operationId: "fetchConsentArtefact" },
  { method: "POST", path: "/v0.5/consents/hiu/notify", operationId: "notifyConsentHiu" },
  { method: "POST", path: "/v0.5/consents/hiu/on-notify", operationId: "onNotifyConsentHiu" },
  { method: "POST", path: "/v0.5/consents/on-fetch", operationId: "onFetchConsentArtefact" },
  { method: "POST", path: "/v0.5/health-information/cm/request", operationId: "requestHealthInformation" },
  { method: "POST", path: "/v0.5/health-information/hiu/on-request", operationId: "onRequestHealthInformation" },
  { method: "POST", path: "/v0.5/health-information/notify", operationId: "notifyHealthInformation" },
  { method: "POST", path: "/v0.5/health-information/transfer", operationId: "transferHealthInformation" },
  { method: "GET", path: "/v0.5/heartbeat", operationId: "getHeartbeat" },
  { method: "POST", path: "/v0.5/patients/find", operationId: "findPatient" },
  { method: "POST", path: "/v0.5/patients/on-find", operationId: "onFindPatient" },
  { method: "POST", path: "/v0.5/sessions", operationId: "createSession" },
  { method: "POST", path: "/v0.5/subscription-requests/cm/init", operationId: "initSubscriptionRequest" },
  { method: "POST", path: "/v0.5/subscription-requests/hiu/notify", operationId: "notifySubscriptionRequestHiu" },
  { method: "POST", path: "/v0.5/subscription-requests/hiu/on-init", operationId: "onInitSubscriptionRequestHiu" },
  { method: "POST", path: "/v0.5/subscription-requests/hiu/on-notify", operationId: "onNotifySubscriptionRequestHiu" },
  { method: "POST", path: "/v0.5/subscriptions/hiu/notify", operationId: "notifySubscriptionHiu" },
  { method: "POST", path: "/v0.5/subscriptions/hiu/on-notify", operationId: "onNotifySubscriptionHiu" },
  { method: "POST", path: "/v0.5/users/auth/confirm", operationId: "confirmUserAuth" },
  { method: "POST", path: "/v0.5/users/auth/fetch-modes", operationId: "fetchUserAuthModes" },
  { method: "POST", path: "/v0.5/users/auth/init", operationId: "initUserAuth" },
  { method: "POST", path: "/v0.5/users/auth/notify", operationId: "notifyUserAuth" },
  { method: "POST", path: "/v0.5/users/auth/on-confirm", operationId: "onConfirmUserAuth" },
  { method: "POST", path: "/v0.5/users/auth/on-fetch-modes", operationId: "onFetchUserAuthModes" },
  { method: "POST", path: "/v0.5/users/auth/on-init", operationId: "onInitUserAuth" },
  { method: "POST", path: "/v0.5/users/auth/on-notify", operationId: "onNotifyUserAuth" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A JSON-serialisable value. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object body sent to an operation. */
export type JsonBody = Record<string, unknown>;

/** Headers shared by every HIU operation. */
export interface HiuHeaders {
  /** Access token issued by the gateway auth server (`Authorization`). */
  authorization?: string;
  /** Suffix of the consent manager the request is intended for. */
  cmId?: string;
  /** Identifier of the health information provider. */
  hipId?: string;
  /** Identifier of the health information user. */
  hiuId?: string;
  /** Identifier of the originating provider user. */
  originId?: string;
}

/** Parameters accepted by every operation: headers, optional body, per-call options. */
export interface CallParams extends HiuHeaders {
  /** JSON body; required by the OpenAPI document for `POST` operations. */
  body?: JsonBody;
  /** Per-call abort signal. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Access token sent as the `Authorization` header on every request. */
  accessToken?: string;
  /** Consent manager suffix sent as `X-CM-ID`. */
  cmId?: string;
  /** Health information provider id sent as `X-HIP-ID`. */
  hipId?: string;
  /** Health information user id sent as `X-HIU-ID`. */
  hiuId?: string;
  /** Originating provider user id sent as `X-Origin-ID`. */
  originId?: string;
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
 * Typed client for the NDHM HIU Health Repository Provider API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token, cmId: "sbx" });
 * const session = await client.createSession({ body: { clientId: "id", clientSecret: "secret" } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly cmId: string | undefined;
  private readonly hipId: string | undefined;
  private readonly hiuId: string | undefined;
  private readonly originId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.cmId = options.cmId;
    this.hipId = options.hipId;
    this.hiuId = options.hiuId;
    this.originId = options.originId;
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

  /** `GET /v0.5/.well-known/openid-configuration` — Get openid configuration. */
  async getOpenIdConfiguration(params: Omit<CallParams, "body"> = {}): Promise<unknown> {
    return this.call("GET", "/v0.5/.well-known/openid-configuration", params);
  }

  /** `GET /v0.5/certs` — Get certs for JWT verification. */
  async getCerts(params: Omit<CallParams, "body"> = {}): Promise<unknown> {
    return this.call("GET", "/v0.5/certs", params);
  }

  /** `POST /v0.5/consent-requests/init` — Create consent request. */
  async initConsentRequest(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/consent-requests/init", params);
  }

  /** `POST /v0.5/consent-requests/on-init` — Response to consent request. */
  async onInitConsentRequest(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/consent-requests/on-init", params);
  }

  /** `POST /v0.5/consent-requests/on-status` — Result of consent request status. */
  async onStatusConsentRequest(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/consent-requests/on-status", params);
  }

  /** `POST /v0.5/consent-requests/status` — Get consent request status. */
  async getConsentRequestStatus(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/consent-requests/status", params);
  }

  /** `POST /v0.5/consents/fetch` — Get consent artefact. */
  async fetchConsentArtefact(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/consents/fetch", params);
  }

  /** `POST /v0.5/consents/hiu/notify` — Consent notification. */
  async notifyConsentHiu(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/consents/hiu/notify", params);
  }

  /** `POST /v0.5/consents/hiu/on-notify` — Consent notification acknowledgement. */
  async onNotifyConsentHiu(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/consents/hiu/on-notify", params);
  }

  /** `POST /v0.5/consents/on-fetch` — Result of fetch request for a consent artefact. */
  async onFetchConsentArtefact(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/consents/on-fetch", params);
  }

  /** `POST /v0.5/health-information/cm/request` — Health information data request. */
  async requestHealthInformation(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/health-information/cm/request", params);
  }

  /** `POST /v0.5/health-information/hiu/on-request` — Health information data request callback. */
  async onRequestHealthInformation(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/health-information/hiu/on-request", params);
  }

  /** `POST /v0.5/health-information/notify` — Notifications during data flow. */
  async notifyHealthInformation(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/health-information/notify", params);
  }

  /** `POST /v0.5/health-information/transfer` — Health information transfer API. */
  async transferHealthInformation(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/health-information/transfer", params);
  }

  /** `GET /v0.5/heartbeat` — Heartbeat of the HIU. */
  async getHeartbeat(params: Omit<CallParams, "body"> = {}): Promise<unknown> {
    return this.call("GET", "/v0.5/heartbeat", params);
  }

  /** `POST /v0.5/patients/find` — Identify a patient by consent-manager user-id. */
  async findPatient(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/patients/find", params);
  }

  /** `POST /v0.5/patients/on-find` — Identification result for a consent-manager user-id. */
  async onFindPatient(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/patients/on-find", params);
  }

  /** `POST /v0.5/sessions` — Get access token. */
  async createSession(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/sessions", params);
  }

  /** `POST /v0.5/subscription-requests/cm/init` — Request for subscription. */
  async initSubscriptionRequest(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/subscription-requests/cm/init", params);
  }

  /** `POST /v0.5/subscription-requests/hiu/notify` — Notification for subscription grant/deny/revoke. */
  async notifySubscriptionRequestHiu(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/subscription-requests/hiu/notify", params);
  }

  /** `POST /v0.5/subscription-requests/hiu/on-init` — Callback for /subscription-requests/cm/init. */
  async onInitSubscriptionRequestHiu(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/subscription-requests/hiu/on-init", params);
  }

  /** `POST /v0.5/subscription-requests/hiu/on-notify` — Callback for /subscription-requests/hiu/notify. */
  async onNotifySubscriptionRequestHiu(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/subscription-requests/hiu/on-notify", params);
  }

  /** `POST /v0.5/subscriptions/hiu/notify` — Notification to HIU on basis of a granted subscription. */
  async notifySubscriptionHiu(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/subscriptions/hiu/notify", params);
  }

  /** `POST /v0.5/subscriptions/hiu/on-notify` — Callback for /subscriptions/hiu/notify. */
  async onNotifySubscriptionHiu(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/subscriptions/hiu/on-notify", params);
  }

  /** `POST /v0.5/users/auth/confirm` — Confirmation of user authentication. */
  async confirmUserAuth(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/users/auth/confirm", params);
  }

  /** `POST /v0.5/users/auth/fetch-modes` — Supported authentication modes for a patient. */
  async fetchUserAuthModes(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/users/auth/fetch-modes", params);
  }

  /** `POST /v0.5/users/auth/init` — Initialize authentication from HIP/HIU. */
  async initUserAuth(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/users/auth/init", params);
  }

  /** `POST /v0.5/users/auth/notify` — Auth notification for DIRECT authentication mode. */
  async notifyUserAuth(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/users/auth/notify", params);
  }

  /** `POST /v0.5/users/auth/on-confirm` — Callback for /auth/confirm (MEDIATED auth). */
  async onConfirmUserAuth(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/users/auth/on-confirm", params);
  }

  /** `POST /v0.5/users/auth/on-fetch-modes` — Authentication modes identification result. */
  async onFetchUserAuthModes(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/users/auth/on-fetch-modes", params);
  }

  /** `POST /v0.5/users/auth/on-init` — Response to user authentication initialization. */
  async onInitUserAuth(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/users/auth/on-init", params);
  }

  /** `POST /v0.5/users/auth/on-notify` — Acknowledgement of auth notification. */
  async onNotifyUserAuth(params: CallParams & { body: JsonBody }): Promise<unknown> {
    return this.call("POST", "/v0.5/users/auth/on-notify", params);
  }

  /** Dispatch one HTTP operation against the HIU API with retries and timeouts. */
  async call(method: string, path: string, params: CallParams = {}): Promise<unknown> {
    const url = this.buildUrl(path);
    const payload = params.body === undefined ? undefined : JSON.stringify(params.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const optionalHeaders: Record<string, string | undefined> = {
          Authorization: params.authorization ?? this.accessToken,
          "X-CM-ID": params.cmId ?? this.cmId,
          "X-HIP-ID": params.hipId ?? this.hipId,
          "X-HIU-ID": params.hiuId ?? this.hiuId,
          "X-Origin-ID": params.originId ?? this.originId,
        };
        for (const [key, value] of Object.entries(optionalHeaders)) {
          if (value !== undefined) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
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
        params.signal?.removeEventListener("abort", forwardAbort);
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
