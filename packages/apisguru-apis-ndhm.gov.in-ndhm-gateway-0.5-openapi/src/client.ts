/**
 * Zero-dependency TypeScript SDK for the NDHM Gateway API
 * (`apisguru-apis-ndhm.gov.in-ndhm-gateway-0.5-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The 48 OpenAPI operations are described by one compact route table
 * (`GET /heartbeat getHeartbeat`), and every typed method is generated from it
 * by a single generic dispatcher, which keeps the bundle tiny while the
 * declared API surface stays fully typed. Hostile input is funnelled through
 * the hardening helpers in `./security`.
 */

import {
  SecurityError,
  SingleFlight,
  redactSecrets,
  resolveSameOrigin,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
  sanitizePathParam,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PREFIX = "/v0.5";
const DEFAULT_BASE_URL = "https://dev.ndhm.gov.in/gateway";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 2_000;

/** `method path-suffix operationId`, one line per OpenAPI operation. */
const ROUTES = `GET /.well-known/openid-configuration getOpenIdConfiguration
POST /care-contexts/discover discoverCareContexts
POST /care-contexts/on-discover onCareContextsDiscovered
GET /certs getCerts
POST /consent-requests/init initConsentRequest
POST /consent-requests/on-init onConsentRequestInit
POST /consent-requests/on-status onConsentRequestStatus
POST /consent-requests/status getConsentRequestStatus
POST /consents/fetch fetchConsent
POST /consents/hip/notify notifyHipConsent
POST /consents/hip/on-notify onHipConsentNotify
POST /consents/hiu/notify notifyHiuConsent
POST /consents/hiu/on-notify onHiuConsentNotify
POST /consents/on-fetch onConsentFetch
POST /health-information/cm/on-request onHealthInformationCmRequest
POST /health-information/cm/request requestHealthInformationFromCm
POST /health-information/hip/on-request onHealthInformationHipRequest
POST /health-information/hip/request requestHealthInformationFromHip
POST /health-information/notify notifyHealthInformation
GET /heartbeat getHeartbeat
GET /hi-services/{service-id} getServiceProfile
POST /links/link/add-contexts addLinkContexts
POST /links/link/confirm confirmLink
POST /links/link/init initLink
POST /links/link/on-add-contexts onAddLinkContexts
POST /links/link/on-confirm onLinkConfirm
POST /links/link/on-init onLinkInit
POST /patients/find findPatient
POST /patients/on-find onFindPatient
POST /patients/profile/on-share onShareProfile
POST /patients/profile/share shareProfile
POST /patients/sms/notify notifyPatientSms
POST /patients/sms/on-notify onPatientSmsNotify
POST /sessions createSession
POST /subscription-requests/cm/init initSubscriptionRequest
POST /subscription-requests/cm/on-init onSubscriptionRequestInit
POST /subscription-requests/hiu/notify notifyHiuSubscriptionRequest
POST /subscription-requests/hiu/on-notify onHiuSubscriptionRequestNotify
POST /subscriptions/hiu/notify notifyHiuSubscription
POST /subscriptions/hiu/on-notify onHiuSubscriptionNotify
POST /users/auth/confirm confirmAuth
POST /users/auth/fetch-modes fetchAuthModes
POST /users/auth/init initAuth
POST /users/auth/notify notifyAuth
POST /users/auth/on-confirm onAuthConfirm
POST /users/auth/on-fetch-modes onFetchAuthModes
POST /users/auth/on-init onAuthInit
POST /users/auth/on-notify onAuthNotify`.split("\n");

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((row) => {
  const [method = "", suffix = "", operationId = ""] = row.split(" ");
  return { method, path: PREFIX + suffix, operationId };
});

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Generic JSON object used where the gateway accepts free-form payloads. */
export type JsonObject = Record<string, unknown>;

/** Envelope shared by every gateway request body. */
export interface RequestEnvelope extends JsonObject {
  requestId?: string;
  timestamp?: string;
}

/** Consent lifecycle payloads (`/consent-requests/*`, `/consents/*`). */
export interface ConsentPayload extends RequestEnvelope {
  consent?: JsonObject;
  consentId?: string;
  consentRequestId?: string;
  notification?: JsonObject;
}

/** Health information exchange payloads (`/health-information/*`). */
export interface HealthInformationPayload extends RequestEnvelope {
  hiRequest?: JsonObject;
  notification?: JsonObject;
  transactionId?: string;
}

/** Care-context linking payloads (`/links/*`). */
export interface LinkPayload extends RequestEnvelope {
  link?: JsonObject;
  confirmation?: JsonObject;
  patient?: JsonObject;
  transactionId?: string;
}

/** Patient discovery, identification, profile and SMS payloads. */
export interface PatientPayload extends RequestEnvelope {
  query?: JsonObject;
  patient?: JsonObject;
  notification?: JsonObject;
  transactionId?: string;
}

/** User authentication payloads (`/users/auth/*`). */
export interface AuthPayload extends RequestEnvelope {
  query?: JsonObject;
  credential?: JsonObject;
  auth?: JsonObject;
  transactionId?: string;
}

/** Subscription payloads (`/subscription-requests/*`, `/subscriptions/*`). */
export interface SubscriptionPayload extends RequestEnvelope {
  subscription?: JsonObject;
  notification?: JsonObject;
}

/** OpenID discovery document returned by `GET /.well-known/openid-configuration`. */
export interface OpenIdConfiguration {
  jwks_uri?: string;
}

/** A single verification key returned by `GET /certs`. */
export interface CertificateOrKey {
  alg?: string;
  e?: string;
  kid?: string;
  kty?: string;
  n?: string;
  use?: string;
  x5c?: string[];
  x5t?: string;
  "x5t#S256"?: string;
}

/** Key set returned by `GET /certs`. */
export interface Certs {
  keys?: CertificateOrKey[];
}

/** Gateway error body. */
export interface ErrorBody {
  code?: number;
  message?: string;
}

/** Error envelope returned on 4xx/5xx responses. */
export interface ErrorResponse {
  error?: ErrorBody;
}

/** Health probe returned by `GET /heartbeat`. */
export interface HeartbeatResponse {
  error?: ErrorBody;
  status?: "UP" | "DOWN";
  timestamp?: string;
}

/** Role of a bridge service. */
export type ServiceRole = "HIP" | "HIU" | "HIP_AND_HIU" | "HEALTH_LOCKER";

/** Endpoint advertised by a bridge service profile. */
export interface Endpoint {
  address?: string;
  connectionType?: string;
  use?: string;
}

/** Bridge service profile returned by `GET /hi-services/{service-id}`. */
export interface ServiceProfileResponse {
  active?: boolean;
  endpoints?: Endpoint[];
  id?: string;
  name?: string;
  type?: ServiceRole;
}

/** Body of `POST /sessions`. */
export interface SessionRequest {
  clientId: string;
  clientSecret: string;
  grantType: "client_credentials" | "refresh_token";
  refreshToken?: string;
}

/** Access token returned by `POST /sessions`. */
export interface SessionResponse {
  accessToken?: string;
  expiresIn?: number;
  refreshExpiresIn?: number;
  refreshToken?: string;
  tokenType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

/** Per-call options plus the gateway's routing/auth headers. */
export interface GatewayRequestOptions extends RequestOptions {
  /** `Authorization: Bearer ...` access token. */
  authorization?: string;
  /** `X-CM-ID` consent manager suffix. */
  cmId?: string;
  /** `X-HIP-ID` health information provider id. */
  hipId?: string;
  /** `X-HIU-ID` health information user id. */
  hiuId?: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Error thrown when the caller (not the per-attempt timeout) aborted the request. */
export class AbortedError extends Error {
  constructor(reason: unknown) {
    super(redactSecrets(reason instanceof Error ? reason.message : "The request was aborted by the caller"));
    this.name = "AbortedError";
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (!text) {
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

function retryAfterMs(header: string | null): number | null {
  if (!header) {
    return null;
  }
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
  }
  const date = Date.parse(header);
  return Number.isFinite(date) ? Math.min(Math.max(date - Date.now(), 0), MAX_RETRY_AFTER_MS) : null;
}

/** Arguments accepted by a generated method: path parameters, body, then options. */
type OperationArgs = unknown[];

/** Untyped view of an operation, used by the generated methods and `call`. */
type Operation = (this: OrchidClient, ...args: OperationArgs) => Promise<unknown>;

/** Runtime implementations of every declared method, keyed by operation id. */
const OPERATIONS: Record<string, Operation> = {};

/**
 * Typed client for the NDHM Gateway API.
 *
 * @example
 * const client = new OrchidClient({ headers: { "X-CM-ID": "sbx" } });
 * const heartbeat = await client.getHeartbeat();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly tokenFlight = new SingleFlight<string, SessionResponse>();

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string): URL {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /**
   * Refresh the access token once for concurrent callers: every concurrent
   * refresh for the same refresh token shares one network round-trip, so a
   * token can never be spent twice or leak between callers.
   */
  refreshSession(refreshToken: string, clientId: string, clientSecret: string): Promise<SessionResponse> {
    const key = `${clientId}:${refreshToken}`;
    return this.tokenFlight.run(key, () =>
      this.createSession({ clientId, clientSecret, grantType: "refresh_token", refreshToken })
    );
  }

  /** Invoke one operation by its operation id with the arguments of the typed method. */
  call(operationId: string, ...args: OperationArgs): Promise<unknown> {
    const operation = OPERATIONS[operationId];
    return operation === undefined
      ? Promise.reject(new Error(`Unknown operation: ${operationId}`))
      : operation.apply(this, args);
  }

  /** Send one request (`method`, full `path`, optional JSON `body`, per-call options). */
  async request(method: string, path: string, body: unknown, options: GatewayRequestOptions): Promise<unknown> {
    const url = this.buildUrl(path);
    const safeBody = body === undefined ? undefined : sanitizeJson(body);
    const callerSignal = options.signal;
    if (callerSignal?.aborted) {
      throw new AbortedError(callerSignal.reason);
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders(options);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (safeBody !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(safeBody);
        }
        const response = await this.fetchFn(url, init);
        if (callerSignal?.aborted) {
          throw new AbortedError(callerSignal.reason);
        }
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryAfterMs(response.headers.get("Retry-After")) ?? this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || error instanceof SecurityError || error instanceof AbortedError) {
          throw error;
        }
        if (callerSignal?.aborted) {
          throw new AbortedError(callerSignal.reason);
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(redactSecrets(`Request failed: ${method} ${path}`));
  }

  private buildHeaders(options: GatewayRequestOptions): Headers {
    const headers = new Headers({ Accept: "application/json" });
    const set = (name: string, value: string): void => {
      headers.set(sanitizeHeaderName(name), sanitizeHeaderValue(value));
    };
    for (const [key, value] of Object.entries(this.headers)) {
      set(key, value);
    }
    if (options.authorization) {
      set("Authorization", options.authorization);
    }
    if (options.cmId) {
      set("X-CM-ID", options.cmId);
    }
    if (options.hipId) {
      set("X-HIP-ID", options.hipId);
    }
    if (options.hiuId) {
      set("X-HIU-ID", options.hiuId);
    }
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      set(key, value);
    }
    return headers;
  }
}

/**
 * Declared method surface of {@link OrchidClient}, one entry per OpenAPI
 * operation. These declarations are erased at compile time; the runtime
 * implementations are generated at the bottom of this module from the route
 * table, so the typed API and the bundle stay in sync.
 */
export interface OrchidClient {
  /** `GET /.well-known/openid-configuration` — OpenID provider metadata. */
  getOpenIdConfiguration(options?: GatewayRequestOptions): Promise<OpenIdConfiguration>;
  /** `POST /care-contexts/discover` — HIP care-context discovery for a patient. */
  discoverCareContexts(body: PatientPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /care-contexts/on-discover` — HIP callback with discovery results. */
  onCareContextsDiscovered(body: PatientPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `GET /certs` — JWKS used to verify gateway JWTs. */
  getCerts(options?: GatewayRequestOptions): Promise<Certs>;
  /** `POST /consent-requests/init` — HIU creates a consent request. */
  initConsentRequest(body: ConsentPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /consent-requests/on-init` — CM returns the consent request id or an error. */
  onConsentRequestInit(body: ConsentPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /consent-requests/on-status` — CM pushes a consent request status change. */
  onConsentRequestStatus(body: ConsentPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /consent-requests/status` — HIU polls the status of a consent request. */
  getConsentRequestStatus(body: ConsentPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /consents/fetch` — HIU fetches a consent artefact by id. */
  fetchConsent(body: ConsentPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /consents/hip/notify` — CM notifies a HIP about a consent event. */
  notifyHipConsent(body: ConsentPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /consents/hip/on-notify` — HIP acknowledges a consent notification. */
  onHipConsentNotify(body: ConsentPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /consents/hiu/notify` — CM notifies a HIU about a consent event. */
  notifyHiuConsent(body: ConsentPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /consents/hiu/on-notify` — HIU acknowledges a consent notification. */
  onHiuConsentNotify(body: ConsentPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /consents/on-fetch` — CM returns the fetched consent artefact. */
  onConsentFetch(body: ConsentPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /health-information/cm/on-request` — CM acknowledges a health information request. */
  onHealthInformationCmRequest(body: HealthInformationPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /health-information/cm/request` — HIU requests health information from the CM. */
  requestHealthInformationFromCm(body: HealthInformationPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /health-information/hip/on-request` — HIP acknowledges a data request. */
  onHealthInformationHipRequest(body: HealthInformationPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /health-information/hip/request` — CM forwards a data request to a HIP. */
  requestHealthInformationFromHip(body: HealthInformationPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /health-information/notify` — HIU/HIP data transfer notifications. */
  notifyHealthInformation(body: HealthInformationPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `GET /heartbeat` — gateway liveness probe. */
  getHeartbeat(options?: GatewayRequestOptions): Promise<HeartbeatResponse>;
  /** `GET /hi-services/{service-id}` — bridge service profile. */
  getServiceProfile(serviceId: string, options?: GatewayRequestOptions): Promise<ServiceProfileResponse>;
  /** `POST /links/link/add-contexts` — HIP initiated care-context linking. */
  addLinkContexts(body: LinkPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /links/link/confirm` — CM submits the linking token to the HIP. */
  confirmLink(body: LinkPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /links/link/init` — CM asks the HIP to link care contexts. */
  initLink(body: LinkPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /links/link/on-add-contexts` — CM callback for `/link/add-contexts`. */
  onAddLinkContexts(body: LinkPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /links/link/on-confirm` — HIP returns the linked care contexts. */
  onLinkConfirm(body: LinkPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /links/link/on-init` — HIP returns the link reference number. */
  onLinkInit(body: LinkPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /patients/find` — identify a patient by consent-manager user id. */
  findPatient(body: PatientPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /patients/on-find` — CM returns the identification result. */
  onFindPatient(body: PatientPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /patients/profile/on-share` — HIP returns the shared profile result. */
  onShareProfile(body: PatientPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /patients/profile/share` — CM requests a patient profile from the HIP. */
  shareProfile(body: PatientPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /patients/sms/notify` — HIP sends an SMS notification to a patient. */
  notifyPatientSms(body: PatientPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /patients/sms/on-notify` — CM acknowledges the SMS notification. */
  onPatientSmsNotify(body: PatientPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /sessions` — exchange client credentials for an access token. */
  createSession(body: SessionRequest, options?: GatewayRequestOptions): Promise<SessionResponse>;
  /** `POST /subscription-requests/cm/init` — HIU requests a subscription. */
  initSubscriptionRequest(body: SubscriptionPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /subscription-requests/cm/on-init` — CM acknowledges a subscription request. */
  onSubscriptionRequestInit(body: SubscriptionPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /subscription-requests/hiu/notify` — CM notifies a HIU about a subscription request. */
  notifyHiuSubscriptionRequest(body: SubscriptionPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /subscription-requests/hiu/on-notify` — HIU acknowledges the notification. */
  onHiuSubscriptionRequestNotify(body: SubscriptionPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /subscriptions/hiu/notify` — CM notifies a HIU of a subscription event. */
  notifyHiuSubscription(body: SubscriptionPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /subscriptions/hiu/on-notify` — HIU acknowledges the subscription event. */
  onHiuSubscriptionNotify(body: SubscriptionPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /users/auth/confirm` — HIP/HIU confirms user authentication. */
  confirmAuth(body: AuthPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /users/auth/fetch-modes` — supported authentication modes for a patient. */
  fetchAuthModes(body: AuthPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /users/auth/init` — HIP/HIU initiates user authentication. */
  initAuth(body: AuthPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /users/auth/notify` — CM notifies the requester in DIRECT auth mode. */
  notifyAuth(body: AuthPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /users/auth/on-confirm` — CM returns the result of `/auth/confirm`. */
  onAuthConfirm(body: AuthPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /users/auth/on-fetch-modes` — CM returns the supported auth modes. */
  onFetchAuthModes(body: AuthPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /users/auth/on-init` — CM returns the auth session for `/auth/init`. */
  onAuthInit(body: AuthPayload, options?: GatewayRequestOptions): Promise<void>;
  /** `POST /users/auth/on-notify` — HIU/HIP acknowledges an auth notification. */
  onAuthNotify(body: AuthPayload, options?: GatewayRequestOptions): Promise<void>;
}

{
  const proto = OrchidClient.prototype as unknown as Record<string, Operation>;
  for (const { method, path, operationId } of SDK_ENDPOINTS) {
    const suffix = path.slice(PREFIX.length);
    const names = (suffix.match(/\{([^}]+)\}/g) ?? []).map((token) => token.slice(1, -1));
    const takesBody = method !== "GET";
    const operation = async function (this: OrchidClient, ...args: OperationArgs): Promise<unknown> {
      let target = suffix;
      let next = 0;
      for (const name of names) {
        const value = args[next];
        next += 1;
        target = target.replace(`{${name}}`, encodeURIComponent(sanitizePathParam(name, String(value))));
      }
      const body = takesBody ? args[next] : undefined;
      return this.request(method, PREFIX + target, body, (args[takesBody ? next + 1 : next] ?? {}) as GatewayRequestOptions);
    };
    OPERATIONS[operationId] = operation;
    proto[operationId] = operation;
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
