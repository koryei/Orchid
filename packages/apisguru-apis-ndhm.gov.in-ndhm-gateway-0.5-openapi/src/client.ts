/**
 * Zero-dependency TypeScript SDK for the NDHM Gateway API
 * (`apisguru-apis-ndhm.gov.in-ndhm-gateway-0.5-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * All hostile input (URLs, path parameters, headers, JSON bodies) is funnelled
 * through the hardening helpers in `./security`.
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

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v0.5/.well-known/openid-configuration", operationId: "getOpenIdConfiguration" },
  { method: "POST", path: "/v0.5/care-contexts/discover", operationId: "discoverCareContexts" },
  { method: "POST", path: "/v0.5/care-contexts/on-discover", operationId: "onCareContextsDiscovered" },
  { method: "GET", path: "/v0.5/certs", operationId: "getCerts" },
  { method: "POST", path: "/v0.5/consent-requests/init", operationId: "initConsentRequest" },
  { method: "POST", path: "/v0.5/consent-requests/on-init", operationId: "onConsentRequestInit" },
  { method: "POST", path: "/v0.5/consent-requests/on-status", operationId: "onConsentRequestStatus" },
  { method: "POST", path: "/v0.5/consent-requests/status", operationId: "getConsentRequestStatus" },
  { method: "POST", path: "/v0.5/consents/fetch", operationId: "fetchConsent" },
  { method: "POST", path: "/v0.5/consents/hip/notify", operationId: "notifyHipConsent" },
  { method: "POST", path: "/v0.5/consents/hip/on-notify", operationId: "onHipConsentNotify" },
  { method: "POST", path: "/v0.5/consents/hiu/notify", operationId: "notifyHiuConsent" },
  { method: "POST", path: "/v0.5/consents/hiu/on-notify", operationId: "onHiuConsentNotify" },
  { method: "POST", path: "/v0.5/consents/on-fetch", operationId: "onConsentFetch" },
  { method: "POST", path: "/v0.5/health-information/cm/on-request", operationId: "onHealthInformationCmRequest" },
  { method: "POST", path: "/v0.5/health-information/cm/request", operationId: "requestHealthInformationFromCm" },
  { method: "POST", path: "/v0.5/health-information/hip/on-request", operationId: "onHealthInformationHipRequest" },
  { method: "POST", path: "/v0.5/health-information/hip/request", operationId: "requestHealthInformationFromHip" },
  { method: "POST", path: "/v0.5/health-information/notify", operationId: "notifyHealthInformation" },
  { method: "GET", path: "/v0.5/heartbeat", operationId: "getHeartbeat" },
  { method: "GET", path: "/v0.5/hi-services/{service-id}", operationId: "getServiceProfile" },
  { method: "POST", path: "/v0.5/links/link/add-contexts", operationId: "addLinkContexts" },
  { method: "POST", path: "/v0.5/links/link/confirm", operationId: "confirmLink" },
  { method: "POST", path: "/v0.5/links/link/init", operationId: "initLink" },
  { method: "POST", path: "/v0.5/links/link/on-add-contexts", operationId: "onAddLinkContexts" },
  { method: "POST", path: "/v0.5/links/link/on-confirm", operationId: "onLinkConfirm" },
  { method: "POST", path: "/v0.5/links/link/on-init", operationId: "onLinkInit" },
  { method: "POST", path: "/v0.5/patients/find", operationId: "findPatient" },
  { method: "POST", path: "/v0.5/patients/on-find", operationId: "onFindPatient" },
  { method: "POST", path: "/v0.5/patients/profile/on-share", operationId: "onShareProfile" },
  { method: "POST", path: "/v0.5/patients/profile/share", operationId: "shareProfile" },
  { method: "POST", path: "/v0.5/patients/sms/notify", operationId: "notifyPatientSms" },
  { method: "POST", path: "/v0.5/patients/sms/on-notify", operationId: "onPatientSmsNotify" },
  { method: "POST", path: "/v0.5/sessions", operationId: "createSession" },
  { method: "POST", path: "/v0.5/subscription-requests/cm/init", operationId: "initSubscriptionRequest" },
  { method: "POST", path: "/v0.5/subscription-requests/cm/on-init", operationId: "onSubscriptionRequestInit" },
  { method: "POST", path: "/v0.5/subscription-requests/hiu/notify", operationId: "notifyHiuSubscriptionRequest" },
  { method: "POST", path: "/v0.5/subscription-requests/hiu/on-notify", operationId: "onHiuSubscriptionRequestNotify" },
  { method: "POST", path: "/v0.5/subscriptions/hiu/notify", operationId: "notifyHiuSubscription" },
  { method: "POST", path: "/v0.5/subscriptions/hiu/on-notify", operationId: "onHiuSubscriptionNotify" },
  { method: "POST", path: "/v0.5/users/auth/confirm", operationId: "confirmAuth" },
  { method: "POST", path: "/v0.5/users/auth/fetch-modes", operationId: "fetchAuthModes" },
  { method: "POST", path: "/v0.5/users/auth/init", operationId: "initAuth" },
  { method: "POST", path: "/v0.5/users/auth/notify", operationId: "notifyAuth" },
  { method: "POST", path: "/v0.5/users/auth/on-confirm", operationId: "onAuthConfirm" },
  { method: "POST", path: "/v0.5/users/auth/on-fetch-modes", operationId: "onFetchAuthModes" },
  { method: "POST", path: "/v0.5/users/auth/on-init", operationId: "onAuthInit" },
  { method: "POST", path: "/v0.5/users/auth/on-notify", operationId: "onAuthNotify" },
];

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

const DEFAULT_BASE_URL = "https://dev.ndhm.gov.in/gateway";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 2_000;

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

function retryAfterMs(header: string | null): number | null {
  if (header === null || header.length === 0) {
    return null;
  }
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
  }
  const date = Date.parse(header);
  if (Number.isFinite(date)) {
    return Math.min(Math.max(date - Date.now(), 0), MAX_RETRY_AFTER_MS);
  }
  return null;
}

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

  /** `GET /.well-known/openid-configuration` — OpenID provider metadata. */
  async getOpenIdConfiguration(options: GatewayRequestOptions = {}): Promise<OpenIdConfiguration> {
    return this.send<OpenIdConfiguration>("GET", "/v0.5/.well-known/openid-configuration", undefined, options);
  }

  /** `POST /care-contexts/discover` — HIP care-context discovery for a patient. */
  async discoverCareContexts(body: PatientPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/care-contexts/discover", body, options);
  }

  /** `POST /care-contexts/on-discover` — HIP callback with discovery results. */
  async onCareContextsDiscovered(body: PatientPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/care-contexts/on-discover", body, options);
  }

  /** `GET /certs` — JWKS used to verify gateway JWTs. */
  async getCerts(options: GatewayRequestOptions = {}): Promise<Certs> {
    return this.send<Certs>("GET", "/v0.5/certs", undefined, options);
  }

  /** `POST /consent-requests/init` — HIU creates a consent request. */
  async initConsentRequest(body: ConsentPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/consent-requests/init", body, options);
  }

  /** `POST /consent-requests/on-init` — CM returns the consent request id or an error. */
  async onConsentRequestInit(body: ConsentPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/consent-requests/on-init", body, options);
  }

  /** `POST /consent-requests/on-status` — CM pushes a consent request status change. */
  async onConsentRequestStatus(body: ConsentPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/consent-requests/on-status", body, options);
  }

  /** `POST /consent-requests/status` — HIU polls the status of a consent request. */
  async getConsentRequestStatus(body: ConsentPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/consent-requests/status", body, options);
  }

  /** `POST /consents/fetch` — HIU fetches a consent artefact by id. */
  async fetchConsent(body: ConsentPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/consents/fetch", body, options);
  }

  /** `POST /consents/hip/notify` — CM notifies a HIP about a consent event. */
  async notifyHipConsent(body: ConsentPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/consents/hip/notify", body, options);
  }

  /** `POST /consents/hip/on-notify` — HIP acknowledges a consent notification. */
  async onHipConsentNotify(body: ConsentPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/consents/hip/on-notify", body, options);
  }

  /** `POST /consents/hiu/notify` — CM notifies a HIU about a consent event. */
  async notifyHiuConsent(body: ConsentPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/consents/hiu/notify", body, options);
  }

  /** `POST /consents/hiu/on-notify` — HIU acknowledges a consent notification. */
  async onHiuConsentNotify(body: ConsentPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/consents/hiu/on-notify", body, options);
  }

  /** `POST /consents/on-fetch` — CM returns the fetched consent artefact. */
  async onConsentFetch(body: ConsentPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/consents/on-fetch", body, options);
  }

  /** `POST /health-information/cm/on-request` — CM acknowledges a health information request. */
  async onHealthInformationCmRequest(
    body: HealthInformationPayload,
    options: GatewayRequestOptions = {}
  ): Promise<void> {
    return this.send<void>("POST", "/v0.5/health-information/cm/on-request", body, options);
  }

  /** `POST /health-information/cm/request` — HIU requests health information from the CM. */
  async requestHealthInformationFromCm(
    body: HealthInformationPayload,
    options: GatewayRequestOptions = {}
  ): Promise<void> {
    return this.send<void>("POST", "/v0.5/health-information/cm/request", body, options);
  }

  /** `POST /health-information/hip/on-request` — HIP acknowledges a data request. */
  async onHealthInformationHipRequest(
    body: HealthInformationPayload,
    options: GatewayRequestOptions = {}
  ): Promise<void> {
    return this.send<void>("POST", "/v0.5/health-information/hip/on-request", body, options);
  }

  /** `POST /health-information/hip/request` — CM forwards a data request to a HIP. */
  async requestHealthInformationFromHip(
    body: HealthInformationPayload,
    options: GatewayRequestOptions = {}
  ): Promise<void> {
    return this.send<void>("POST", "/v0.5/health-information/hip/request", body, options);
  }

  /** `POST /health-information/notify` — HIU/HIP data transfer notifications. */
  async notifyHealthInformation(
    body: HealthInformationPayload,
    options: GatewayRequestOptions = {}
  ): Promise<void> {
    return this.send<void>("POST", "/v0.5/health-information/notify", body, options);
  }

  /** `GET /heartbeat` — gateway liveness probe. */
  async getHeartbeat(options: GatewayRequestOptions = {}): Promise<HeartbeatResponse> {
    return this.send<HeartbeatResponse>("GET", "/v0.5/heartbeat", undefined, options);
  }

  /** `GET /hi-services/{service-id}` — bridge service profile. */
  async getServiceProfile(serviceId: string, options: GatewayRequestOptions = {}): Promise<ServiceProfileResponse> {
    const id = sanitizePathParam("service-id", serviceId);
    return this.send<ServiceProfileResponse>(
      "GET",
      `/v0.5/hi-services/${encodeURIComponent(id)}`,
      undefined,
      options
    );
  }

  /** `POST /links/link/add-contexts` — HIP initiated care-context linking. */
  async addLinkContexts(body: LinkPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/links/link/add-contexts", body, options);
  }

  /** `POST /links/link/confirm` — CM submits the linking token to the HIP. */
  async confirmLink(body: LinkPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/links/link/confirm", body, options);
  }

  /** `POST /links/link/init` — CM asks the HIP to link care contexts. */
  async initLink(body: LinkPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/links/link/init", body, options);
  }

  /** `POST /links/link/on-add-contexts` — CM callback for `/link/add-contexts`. */
  async onAddLinkContexts(body: LinkPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/links/link/on-add-contexts", body, options);
  }

  /** `POST /links/link/on-confirm` — HIP returns the linked care contexts. */
  async onLinkConfirm(body: LinkPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/links/link/on-confirm", body, options);
  }

  /** `POST /links/link/on-init` — HIP returns the link reference number. */
  async onLinkInit(body: LinkPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/links/link/on-init", body, options);
  }

  /** `POST /patients/find` — identify a patient by consent-manager user id. */
  async findPatient(body: PatientPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/patients/find", body, options);
  }

  /** `POST /patients/on-find` — CM returns the identification result. */
  async onFindPatient(body: PatientPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/patients/on-find", body, options);
  }

  /** `POST /patients/profile/on-share` — HIP returns the shared profile result. */
  async onShareProfile(body: PatientPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/patients/profile/on-share", body, options);
  }

  /** `POST /patients/profile/share` — CM requests a patient profile from the HIP. */
  async shareProfile(body: PatientPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/patients/profile/share", body, options);
  }

  /** `POST /patients/sms/notify` — HIP sends an SMS notification to a patient. */
  async notifyPatientSms(body: PatientPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/patients/sms/notify", body, options);
  }

  /** `POST /patients/sms/on-notify` — CM acknowledges the SMS notification. */
  async onPatientSmsNotify(body: PatientPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/patients/sms/on-notify", body, options);
  }

  /** `POST /sessions` — exchange client credentials for an access token. */
  async createSession(body: SessionRequest, options: GatewayRequestOptions = {}): Promise<SessionResponse> {
    return this.send<SessionResponse>("POST", "/v0.5/sessions", body, options);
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

  /** `POST /subscription-requests/cm/init` — HIU requests a subscription. */
  async initSubscriptionRequest(body: SubscriptionPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/subscription-requests/cm/init", body, options);
  }

  /** `POST /subscription-requests/cm/on-init` — CM acknowledges a subscription request. */
  async onSubscriptionRequestInit(body: SubscriptionPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/subscription-requests/cm/on-init", body, options);
  }

  /** `POST /subscription-requests/hiu/notify` — CM notifies a HIU about a subscription request. */
  async notifyHiuSubscriptionRequest(
    body: SubscriptionPayload,
    options: GatewayRequestOptions = {}
  ): Promise<void> {
    return this.send<void>("POST", "/v0.5/subscription-requests/hiu/notify", body, options);
  }

  /** `POST /subscription-requests/hiu/on-notify` — HIU acknowledges the notification. */
  async onHiuSubscriptionRequestNotify(
    body: SubscriptionPayload,
    options: GatewayRequestOptions = {}
  ): Promise<void> {
    return this.send<void>("POST", "/v0.5/subscription-requests/hiu/on-notify", body, options);
  }

  /** `POST /subscriptions/hiu/notify` — CM notifies a HIU of a subscription event. */
  async notifyHiuSubscription(body: SubscriptionPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/subscriptions/hiu/notify", body, options);
  }

  /** `POST /subscriptions/hiu/on-notify` — HIU acknowledges the subscription event. */
  async onHiuSubscriptionNotify(body: SubscriptionPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/subscriptions/hiu/on-notify", body, options);
  }

  /** `POST /users/auth/confirm` — HIP/HIU confirms user authentication. */
  async confirmAuth(body: AuthPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/users/auth/confirm", body, options);
  }

  /** `POST /users/auth/fetch-modes` — supported authentication modes for a patient. */
  async fetchAuthModes(body: AuthPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/users/auth/fetch-modes", body, options);
  }

  /** `POST /users/auth/init` — HIP/HIU initiates user authentication. */
  async initAuth(body: AuthPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/users/auth/init", body, options);
  }

  /** `POST /users/auth/notify` — CM notifies the requester in DIRECT auth mode. */
  async notifyAuth(body: AuthPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/users/auth/notify", body, options);
  }

  /** `POST /users/auth/on-confirm` — CM returns the result of `/auth/confirm`. */
  async onAuthConfirm(body: AuthPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/users/auth/on-confirm", body, options);
  }

  /** `POST /users/auth/on-fetch-modes` — CM returns the supported auth modes. */
  async onFetchAuthModes(body: AuthPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/users/auth/on-fetch-modes", body, options);
  }

  /** `POST /users/auth/on-init` — CM returns the auth session for `/auth/init`. */
  async onAuthInit(body: AuthPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/users/auth/on-init", body, options);
  }

  /** `POST /users/auth/on-notify` — HIU/HIP acknowledges an auth notification. */
  async onAuthNotify(body: AuthPayload, options: GatewayRequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v0.5/users/auth/on-notify", body, options);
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

  private retryDelay(response: Response, attempt: number): number {
    const fromHeader = retryAfterMs(response.headers.get("Retry-After"));
    if (fromHeader !== null) {
      return fromHeader;
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async send<T>(
    method: string,
    path: string,
    body: unknown,
    options: GatewayRequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const safeBody = body === undefined ? undefined : sanitizeJson(body);
    const callerSignal = options.signal;
    if (callerSignal?.aborted) {
      throw new AbortedError(callerSignal.reason);
    }
    let lastError: unknown = null;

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
        if (error instanceof ApiError || error instanceof SecurityError || error instanceof AbortedError) {
          throw error;
        }
        if (callerSignal?.aborted) {
          throw new AbortedError(callerSignal.reason);
        }
        if (controller.signal.aborted && !(callerSignal?.aborted ?? false)) {
          lastError = error;
          if (attempt < this.maxRetries) {
            await sleep(this.baseDelayMs * (attempt + 1));
            continue;
          }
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
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(redactSecrets(`Request failed: ${method} ${path}`));
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
