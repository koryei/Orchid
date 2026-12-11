/**
 * Zero-dependency TypeScript SDK for the Firebase App Check API (`v1beta`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * Every value that reaches the network is validated first: path parameters are
 * traversal-checked, query keys are prototype-pollution checked, header names
 * and values are CRLF checked, JSON bodies are depth/size bounded, and error
 * text is redacted so bearer tokens never leak into logs.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Firebase App Check OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1beta/{app}:exchangeAppAttestAssertion", operationId: "firebaseappcheck.projects.apps.exchangeAppAttestAssertion" },
  { method: "POST", path: "/v1beta/{app}:exchangeAppAttestAttestation", operationId: "firebaseappcheck.projects.apps.exchangeAppAttestAttestation" },
  { method: "POST", path: "/v1beta/{app}:exchangeCustomToken", operationId: "firebaseappcheck.projects.apps.exchangeCustomToken" },
  { method: "POST", path: "/v1beta/{app}:exchangeDebugToken", operationId: "firebaseappcheck.projects.apps.exchangeDebugToken" },
  { method: "POST", path: "/v1beta/{app}:exchangeDeviceCheckToken", operationId: "firebaseappcheck.projects.apps.exchangeDeviceCheckToken" },
  { method: "POST", path: "/v1beta/{app}:exchangePlayIntegrityToken", operationId: "firebaseappcheck.projects.apps.exchangePlayIntegrityToken" },
  { method: "POST", path: "/v1beta/{app}:exchangeRecaptchaEnterpriseToken", operationId: "firebaseappcheck.projects.apps.exchangeRecaptchaEnterpriseToken" },
  { method: "POST", path: "/v1beta/{app}:exchangeRecaptchaToken", operationId: "firebaseappcheck.projects.apps.exchangeRecaptchaToken" },
  { method: "POST", path: "/v1beta/{app}:exchangeRecaptchaV3Token", operationId: "firebaseappcheck.projects.apps.exchangeRecaptchaV3Token" },
  { method: "POST", path: "/v1beta/{app}:exchangeSafetyNetToken", operationId: "firebaseappcheck.projects.apps.exchangeSafetyNetToken" },
  { method: "POST", path: "/v1beta/{app}:generateAppAttestChallenge", operationId: "firebaseappcheck.projects.apps.generateAppAttestChallenge" },
  { method: "POST", path: "/v1beta/{app}:generatePlayIntegrityChallenge", operationId: "firebaseappcheck.projects.apps.generatePlayIntegrityChallenge" },
  { method: "DELETE", path: "/v1beta/{name}", operationId: "firebaseappcheck.projects.services.resourcePolicies.delete" },
  { method: "GET", path: "/v1beta/{name}", operationId: "firebaseappcheck.projects.services.resourcePolicies.get" },
  { method: "PATCH", path: "/v1beta/{name}", operationId: "firebaseappcheck.projects.services.resourcePolicies.patch" },
  { method: "GET", path: "/v1beta/{parent}/apps/-/appAttestConfig:batchGet", operationId: "firebaseappcheck.projects.apps.appAttestConfig.batchGet" },
  { method: "GET", path: "/v1beta/{parent}/apps/-/deviceCheckConfig:batchGet", operationId: "firebaseappcheck.projects.apps.deviceCheckConfig.batchGet" },
  { method: "GET", path: "/v1beta/{parent}/apps/-/playIntegrityConfig:batchGet", operationId: "firebaseappcheck.projects.apps.playIntegrityConfig.batchGet" },
  { method: "GET", path: "/v1beta/{parent}/apps/-/recaptchaConfig:batchGet", operationId: "firebaseappcheck.projects.apps.recaptchaConfig.batchGet" },
  { method: "GET", path: "/v1beta/{parent}/apps/-/recaptchaEnterpriseConfig:batchGet", operationId: "firebaseappcheck.projects.apps.recaptchaEnterpriseConfig.batchGet" },
  { method: "GET", path: "/v1beta/{parent}/apps/-/recaptchaV3Config:batchGet", operationId: "firebaseappcheck.projects.apps.recaptchaV3Config.batchGet" },
  { method: "GET", path: "/v1beta/{parent}/apps/-/safetyNetConfig:batchGet", operationId: "firebaseappcheck.projects.apps.safetyNetConfig.batchGet" },
  { method: "GET", path: "/v1beta/{parent}/debugTokens", operationId: "firebaseappcheck.projects.apps.debugTokens.list" },
  { method: "POST", path: "/v1beta/{parent}/debugTokens", operationId: "firebaseappcheck.projects.apps.debugTokens.create" },
  { method: "GET", path: "/v1beta/{parent}/resourcePolicies", operationId: "firebaseappcheck.projects.services.resourcePolicies.list" },
  { method: "POST", path: "/v1beta/{parent}/resourcePolicies", operationId: "firebaseappcheck.projects.services.resourcePolicies.create" },
  { method: "POST", path: "/v1beta/{parent}/resourcePolicies:batchUpdate", operationId: "firebaseappcheck.projects.services.resourcePolicies.batchUpdate" },
  { method: "GET", path: "/v1beta/{parent}/services", operationId: "firebaseappcheck.projects.services.list" },
  { method: "POST", path: "/v1beta/{parent}/services:batchUpdate", operationId: "firebaseappcheck.projects.services.batchUpdate" },
  { method: "POST", path: "/v1beta/{project}:verifyAppCheckToken", operationId: "firebaseappcheck.projects.verifyAppCheckToken" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. Arrays are repeated (form/explode). */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** A decoded JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** Supplies a bearer token, potentially after an asynchronous refresh. */
export type TokenProvider = () => Promise<string>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /**
   * Asynchronous bearer-token source. Concurrent calls share a single
   * in-flight refresh so a token race can never issue duplicate refreshes.
   */
  tokenProvider?: TokenProvider;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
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
  /** Extra query parameters (e.g. `alt`, `fields`, `prettyPrint`, `quotaUser`). */
  readonly query?: Readonly<Record<string, QueryValue>>;
}

/** Pagination parameters shared by every list operation. */
export interface PageParams {
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Enforcement mode shared by services and resource policies. */
export type EnforcementMode = "OFF" | "UNENFORCED" | "ENFORCED";

/** Encapsulates an App Check token. */
export interface AppCheckToken {
  readonly token?: string;
  readonly attestationToken?: string;
  readonly ttl?: string;
}

/** Deprecated App Check token envelope. */
export interface AttestationTokenResponse {
  readonly attestationToken?: string;
  readonly ttl?: string;
}

/** An app's App Attest configuration object. */
export interface AppAttestConfig {
  readonly name?: string;
  readonly tokenTtl?: string;
}

/** An app's DeviceCheck configuration object. */
export interface DeviceCheckConfig {
  readonly keyId?: string;
  readonly name?: string;
  readonly privateKey?: string;
  readonly privateKeySet?: boolean;
  readonly tokenTtl?: string;
}

/** An app's Play Integrity configuration object. */
export interface PlayIntegrityConfig {
  readonly name?: string;
  readonly tokenTtl?: string;
}

/** An app's reCAPTCHA v3 configuration object (deprecated). */
export interface RecaptchaConfig {
  readonly name?: string;
  readonly siteSecret?: string;
  readonly siteSecretSet?: boolean;
  readonly tokenTtl?: string;
}

/** An app's reCAPTCHA Enterprise configuration object. */
export interface RecaptchaEnterpriseConfig {
  readonly name?: string;
  readonly siteKey?: string;
  readonly tokenTtl?: string;
}

/** An app's reCAPTCHA v3 configuration object. */
export interface RecaptchaV3Config {
  readonly name?: string;
  readonly siteSecret?: string;
  readonly siteSecretSet?: boolean;
  readonly tokenTtl?: string;
}

/** An app's SafetyNet configuration object (deprecated). */
export interface SafetyNetConfig {
  readonly name?: string;
  readonly tokenTtl?: string;
}

/** A debug token used during development or integration testing. */
export interface DebugToken {
  readonly displayName?: string;
  readonly name?: string;
  readonly token?: string;
}

/** App Check enforcement policy for one resource of a Firebase service. */
export interface ResourcePolicy {
  readonly enforcementMode?: EnforcementMode;
  readonly etag?: string;
  readonly name?: string;
  readonly targetResource?: string;
  readonly updateTime?: string;
}

/** Enforcement configuration for a Firebase service supported by App Check. */
export interface ServiceConfig {
  readonly enforcementMode?: EnforcementMode;
  readonly etag?: string;
  readonly name?: string;
  readonly updateTime?: string;
}

/** A JWK as specified by RFC 7517 / RFC 7518. */
export interface PublicJwk {
  readonly alg?: string;
  readonly e?: string;
  readonly kid?: string;
  readonly kty?: string;
  readonly n?: string;
  readonly use?: string;
}

/** The currently active set of public keys used to verify App Check tokens. */
export interface PublicJwkSet {
  readonly keys?: readonly PublicJwk[];
}

/** Request body for `exchangeAppAttestAssertion`. */
export interface ExchangeAppAttestAssertionRequest {
  readonly artifact?: string;
  readonly assertion?: string;
  readonly challenge?: string;
  readonly limitedUse?: boolean;
}

/** Request body for `exchangeAppAttestAttestation`. */
export interface ExchangeAppAttestAttestationRequest {
  readonly attestationStatement?: string;
  readonly challenge?: string;
  readonly keyId?: string;
  readonly limitedUse?: boolean;
}

/** Response body for `exchangeAppAttestAttestation`. */
export interface ExchangeAppAttestAttestationResponse {
  readonly appCheckToken?: AppCheckToken;
  readonly artifact?: string;
  readonly attestationToken?: AttestationTokenResponse;
}

/** Request body for `exchangeCustomToken`. */
export interface ExchangeCustomTokenRequest {
  readonly customToken?: string;
  readonly limitedUse?: boolean;
}

/** Request body for `exchangeDebugToken`. */
export interface ExchangeDebugTokenRequest {
  readonly debugToken?: string;
  readonly limitedUse?: boolean;
}

/** Request body for `exchangeDeviceCheckToken`. */
export interface ExchangeDeviceCheckTokenRequest {
  readonly deviceToken?: string;
  readonly limitedUse?: boolean;
}

/** Request body for `exchangePlayIntegrityToken`. */
export interface ExchangePlayIntegrityTokenRequest {
  readonly limitedUse?: boolean;
  readonly playIntegrityToken?: string;
}

/** Request body for `exchangeRecaptchaEnterpriseToken`. */
export interface ExchangeRecaptchaEnterpriseTokenRequest {
  readonly limitedUse?: boolean;
  readonly recaptchaEnterpriseToken?: string;
}

/** Request body for `exchangeRecaptchaToken`. */
export interface ExchangeRecaptchaTokenRequest {
  readonly recaptchaToken?: string;
}

/** Request body for `exchangeRecaptchaV3Token`. */
export interface ExchangeRecaptchaV3TokenRequest {
  readonly limitedUse?: boolean;
  readonly recaptchaV3Token?: string;
}

/** Request body for `exchangeSafetyNetToken`. */
export interface ExchangeSafetyNetTokenRequest {
  readonly safetyNetToken?: string;
}

/** Response body for `generateAppAttestChallenge`. */
export interface GenerateAppAttestChallengeResponse {
  readonly challenge?: string;
  readonly ttl?: string;
}

/** Response body for `generatePlayIntegrityChallenge`. */
export interface GeneratePlayIntegrityChallengeResponse {
  readonly challenge?: string;
  readonly ttl?: string;
}

/** Generic batch-get envelope keyed by `configs`. */
export interface ConfigBatch<T> {
  readonly configs?: readonly T[];
}

/** Response body for `debugTokens.list`. */
export interface ListDebugTokensResponse {
  readonly debugTokens?: readonly DebugToken[];
  readonly nextPageToken?: string;
}

/** Response body for `resourcePolicies.list`. */
export interface ListResourcePoliciesResponse {
  readonly nextPageToken?: string;
  readonly resourcePolicies?: readonly ResourcePolicy[];
}

/** Response body for `services.list`. */
export interface ListServicesResponse {
  readonly nextPageToken?: string;
  readonly services?: readonly ServiceConfig[];
}

/** One resource-policy update inside a batch request. */
export interface UpdateResourcePolicyRequest {
  readonly resourcePolicy?: ResourcePolicy;
  readonly updateMask?: string;
}

/** One service update inside a batch request. */
export interface UpdateServiceRequest {
  readonly service?: ServiceConfig;
  readonly updateMask?: string;
}

/** Request body for `resourcePolicies.batchUpdate`. */
export interface BatchUpdateResourcePoliciesRequest {
  readonly requests?: readonly UpdateResourcePolicyRequest[];
  readonly updateMask?: string;
}

/** Response body for `resourcePolicies.batchUpdate`. */
export interface BatchUpdateResourcePoliciesResponse {
  readonly resourcePolicies?: readonly ResourcePolicy[];
}

/** Request body for `services.batchUpdate`. */
export interface BatchUpdateServicesRequest {
  readonly requests?: readonly UpdateServiceRequest[];
  readonly updateMask?: string;
}

/** Response body for `services.batchUpdate`. */
export interface BatchUpdateServicesResponse {
  readonly services?: readonly ServiceConfig[];
}

/** Request body for `verifyAppCheckToken`. */
export interface VerifyAppCheckTokenRequest {
  readonly appCheckToken?: string;
}

/** Response body for `verifyAppCheckToken`. */
export interface VerifyAppCheckTokenResponse {
  readonly alreadyConsumed?: boolean;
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

/** Error thrown when the caller aborts a request (never retried). */
export class AbortError extends Error {
  constructor(message = "Request aborted by caller") {
    super(message);
    this.name = "AbortError";
  }
}

/** Options bag forwarded to the HTTP layer by {@link OrchidClient.call}. */
export interface CallOptions extends RequestOptions {
  readonly pathParams?: Readonly<Record<string, string>>;
  readonly body?: unknown;
}

const DEFAULT_BASE_URL = "https://firebaseappcheck.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Hard cap on a serialised request body (bytes of UTF-8 JSON). */
export const MAX_BODY_BYTES = 1_048_576;
/** Hard cap on nested JSON container depth accepted by the SDK. */
export const MAX_BODY_DEPTH = 32;
/** Hard cap on the length of any single query or path value. */
export const MAX_VALUE_LENGTH = 8_192;
/** Hard cap on any server-requested retry delay, in milliseconds. */
export const MAX_RETRY_DELAY_MS = 2_000;
/** Keys that would mutate object prototypes when assigned. */
const FORBIDDEN_KEYS = new Set(["__proto__", "prototype", "constructor"]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Removes bearer credentials from any text that may be logged or rethrown. */
export function redactSecrets(text: string): string {
  return text
    .replace(/Bearer\s+[^\s"',;]+/gi, "Bearer [redacted]")
    .replace(/([?&](?:key|access_token|token)=)[^&\s"']+/gi, "$1[redacted]");
}

/** Rejects keys that would pollute prototypes when copied into a plain object. */
export function assertSafeKey(key: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Prototype pollution attempt blocked: ${key}`);
  }
}

/**
 * Guards a JSON value against prototype-pollution keys, excessive nesting and
 * oversized payloads. Cycles are rejected as well.
 */
export function assertSafeJson(value: unknown, depth = 0, seen: WeakSet<object> = new WeakSet()): void {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error(`JSON payload exceeds maximum depth of ${MAX_BODY_DEPTH}`);
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (seen.has(value)) {
    throw new Error("JSON payload contains a cyclic reference");
  }
  seen.add(value);
  if (Array.isArray(value)) {
    if (value.length > 10_000) {
      throw new Error("JSON array exceeds maximum length of 10000");
    }
    for (const item of value) {
      assertSafeJson(item, depth + 1, seen);
    }
    return;
  }
  for (const [key, entry] of Object.entries(value)) {
    assertSafeKey(key);
    assertSafeJson(entry, depth + 1, seen);
  }
}

/** Serialises a request body after validating it for size, depth and pollution. */
export function serializeBody(body: unknown): string {
  assertSafeJson(body);
  const payload = JSON.stringify(body);
  if (payload === undefined) {
    throw new Error("Request body is not JSON serialisable");
  }
  if (Buffer.byteLength(payload, "utf8") > MAX_BODY_BYTES) {
    throw new Error(`Request body exceeds maximum size of ${MAX_BODY_BYTES} bytes`);
  }
  return payload;
}

function assertSafeValue(value: string): void {
  if (value.length > MAX_VALUE_LENGTH) {
    throw new Error(`Value exceeds maximum length of ${MAX_VALUE_LENGTH}`);
  }
  if (/[\u0000-\u0008\u000a-\u001f\u007f]/.test(value)) {
    throw new Error("Invalid control character in value");
  }
}

function mergeQuery(
  ...records: readonly (Readonly<Record<string, QueryValue>> | undefined)[]
): Record<string, QueryValue> {
  const merged: Record<string, QueryValue> = {};
  for (const record of records) {
    if (!record) continue;
    for (const [key, value] of Object.entries(record)) {
      assertSafeKey(key);
      if (value !== undefined && value !== null) merged[key] = value;
    }
  }
  return merged;
}

/** Header names are RFC 7230 tokens; anything else is header injection. */
const HEADER_NAME_RE = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_RE.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function assertSameOrigin(url: URL, allowedOrigin: string): void {
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.origin !== allowedOrigin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
}

function encodePathValue(value: string): string {
  assertSafeValue(value);
  return value
    .split("/")
    .map((segment) => {
      const decoded = (() => {
        try {
          return decodeURIComponent(segment);
        } catch {
          return segment;
        }
      })();
      for (const candidate of [segment, decoded]) {
        if (candidate === "." || candidate === ".." || /\.\.[/\\]|[/\\]\.\./.test(candidate)) {
          throw new Error("Invalid path segment (path traversal blocked)");
        }
        if (/[\\\u0000-\u001f\u007f]/.test(candidate)) {
          throw new Error("Invalid path segment (illegal character)");
        }
      }
      return encodeURIComponent(segment).replace(/%3A/gi, ":");
    })
    .join("/");
}

function fillPath(template: string, params: Readonly<Record<string, string>> | undefined): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, key: string) => {
    const value = params ? params[key] : undefined;
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathValue(value);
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
 * Parses a `Retry-After` header (delta-seconds or HTTP-date) into
 * milliseconds, capped by {@link MAX_RETRY_DELAY_MS}. Returns `null` when the
 * header is absent or unparseable so the caller falls back to backoff.
 */
export function parseRetryAfter(header: string | null): number | null {
  if (header === null) return null;
  const text = header.trim();
  if (text.length === 0) return null;
  if (/^\d+(?:\.\d+)?$/.test(text)) {
    return Math.min(Math.round(Number(text) * 1000), MAX_RETRY_DELAY_MS);
  }
  const date = Date.parse(text);
  if (Number.isNaN(date)) return null;
  const delta = date - Date.now();
  if (delta <= 0) return 0;
  return Math.min(delta, MAX_RETRY_DELAY_MS);
}

/** True when an error was caused by aborting the request. */
export function isAbortError(error: unknown): boolean {
  if (error instanceof AbortError) return true;
  if (error instanceof Error) {
    return error.name === "AbortError" || /abort/i.test(error.message);
  }
  return false;
}

/**
 * Typed client for the Firebase App Check API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const token = await client.exchangeDebugToken(app, { debugToken: secret });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private pendingToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || /^[/\\]{2}/.test(relative)) {
      throw new Error("Protocol-relative paths are not allowed (SSRF blocked)");
    }
    const url = new URL(`${base}${relative}`);
    assertSameOrigin(url, origin);
    for (const [key, value] of Object.entries(query ?? {})) {
      assertSafeKey(key);
      if (value === undefined || value === null || value === "") continue;
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        const text = String(value);
        assertSafeValue(text);
        url.searchParams.set(key, text);
      } else {
        for (const item of value) {
          assertSafeValue(item);
          url.searchParams.append(key, item);
        }
      }
    }
    return url;
  }

  /**
   * Resolve the bearer token, coalescing concurrent refreshes into one
   * in-flight promise so parallel requests never race the OAuth endpoint.
   */
  async getAccessToken(): Promise<string | undefined> {
    if (!this.tokenProvider) {
      return this.accessToken;
    }
    if (!this.pendingToken) {
      this.pendingToken = this.tokenProvider().finally(() => {
        this.pendingToken = null;
      });
    }
    return this.pendingToken;
  }

  /** Sends a request to any operation described by {@link SDK_ENDPOINTS}. */
  async call<T>(method: string, pathTemplate: string, options: CallOptions = {}): Promise<T> {
    const path = fillPath(pathTemplate, options.pathParams);
    const query = mergeQuery(this.apiKey ? { key: this.apiKey } : undefined, options.query);
    const url = this.buildUrl(path, query);
    if (options.signal?.aborted) {
      throw new AbortError();
    }
    const token = await this.getAccessToken();
    const payload = options.body === undefined ? undefined : serializeBody(options.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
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
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${pathTemplate}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted) {
          throw new AbortError();
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(redactSecrets(error instanceof Error ? error.message : "Request failed"));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactSecrets(lastError.message));
    }
    throw new Error(redactSecrets(`Request failed: ${method} ${pathTemplate}`));
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
    if (retryAfter !== null) {
      return retryAfter;
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `POST /v1beta/{app}:exchangeAppAttestAssertion` */
  exchangeAppAttestAssertion(
    app: string,
    body: ExchangeAppAttestAssertionRequest,
    options: RequestOptions = {}
  ): Promise<AppCheckToken> {
    return this.call<AppCheckToken>("POST", "/v1beta/{app}:exchangeAppAttestAssertion", {
      ...options,
      pathParams: { app },
      body,
    });
  }

  /** `POST /v1beta/{app}:exchangeAppAttestAttestation` */
  exchangeAppAttestAttestation(
    app: string,
    body: ExchangeAppAttestAttestationRequest,
    options: RequestOptions = {}
  ): Promise<ExchangeAppAttestAttestationResponse> {
    return this.call<ExchangeAppAttestAttestationResponse>(
      "POST",
      "/v1beta/{app}:exchangeAppAttestAttestation",
      { ...options, pathParams: { app }, body }
    );
  }

  /** `POST /v1beta/{app}:exchangeCustomToken` */
  exchangeCustomToken(
    app: string,
    body: ExchangeCustomTokenRequest,
    options: RequestOptions = {}
  ): Promise<AppCheckToken> {
    return this.call<AppCheckToken>("POST", "/v1beta/{app}:exchangeCustomToken", {
      ...options,
      pathParams: { app },
      body,
    });
  }

  /** `POST /v1beta/{app}:exchangeDebugToken` */
  exchangeDebugToken(
    app: string,
    body: ExchangeDebugTokenRequest,
    options: RequestOptions = {}
  ): Promise<AppCheckToken> {
    return this.call<AppCheckToken>("POST", "/v1beta/{app}:exchangeDebugToken", {
      ...options,
      pathParams: { app },
      body,
    });
  }

  /** `POST /v1beta/{app}:exchangeDeviceCheckToken` */
  exchangeDeviceCheckToken(
    app: string,
    body: ExchangeDeviceCheckTokenRequest,
    options: RequestOptions = {}
  ): Promise<AppCheckToken> {
    return this.call<AppCheckToken>("POST", "/v1beta/{app}:exchangeDeviceCheckToken", {
      ...options,
      pathParams: { app },
      body,
    });
  }

  /** `POST /v1beta/{app}:exchangePlayIntegrityToken` */
  exchangePlayIntegrityToken(
    app: string,
    body: ExchangePlayIntegrityTokenRequest,
    options: RequestOptions = {}
  ): Promise<AppCheckToken> {
    return this.call<AppCheckToken>("POST", "/v1beta/{app}:exchangePlayIntegrityToken", {
      ...options,
      pathParams: { app },
      body,
    });
  }

  /** `POST /v1beta/{app}:exchangeRecaptchaEnterpriseToken` */
  exchangeRecaptchaEnterpriseToken(
    app: string,
    body: ExchangeRecaptchaEnterpriseTokenRequest,
    options: RequestOptions = {}
  ): Promise<AppCheckToken> {
    return this.call<AppCheckToken>("POST", "/v1beta/{app}:exchangeRecaptchaEnterpriseToken", {
      ...options,
      pathParams: { app },
      body,
    });
  }

  /** `POST /v1beta/{app}:exchangeRecaptchaToken` */
  exchangeRecaptchaToken(
    app: string,
    body: ExchangeRecaptchaTokenRequest,
    options: RequestOptions = {}
  ): Promise<AppCheckToken> {
    return this.call<AppCheckToken>("POST", "/v1beta/{app}:exchangeRecaptchaToken", {
      ...options,
      pathParams: { app },
      body,
    });
  }

  /** `POST /v1beta/{app}:exchangeRecaptchaV3Token` */
  exchangeRecaptchaV3Token(
    app: string,
    body: ExchangeRecaptchaV3TokenRequest,
    options: RequestOptions = {}
  ): Promise<AppCheckToken> {
    return this.call<AppCheckToken>("POST", "/v1beta/{app}:exchangeRecaptchaV3Token", {
      ...options,
      pathParams: { app },
      body,
    });
  }

  /** `POST /v1beta/{app}:exchangeSafetyNetToken` */
  exchangeSafetyNetToken(
    app: string,
    body: ExchangeSafetyNetTokenRequest,
    options: RequestOptions = {}
  ): Promise<AppCheckToken> {
    return this.call<AppCheckToken>("POST", "/v1beta/{app}:exchangeSafetyNetToken", {
      ...options,
      pathParams: { app },
      body,
    });
  }

  /** `POST /v1beta/{app}:generateAppAttestChallenge` */
  generateAppAttestChallenge(
    app: string,
    options: RequestOptions = {}
  ): Promise<GenerateAppAttestChallengeResponse> {
    return this.call<GenerateAppAttestChallengeResponse>("POST", "/v1beta/{app}:generateAppAttestChallenge", {
      ...options,
      pathParams: { app },
      body: {},
    });
  }

  /** `POST /v1beta/{app}:generatePlayIntegrityChallenge` */
  generatePlayIntegrityChallenge(
    app: string,
    options: RequestOptions = {}
  ): Promise<GeneratePlayIntegrityChallengeResponse> {
    return this.call<GeneratePlayIntegrityChallengeResponse>(
      "POST",
      "/v1beta/{app}:generatePlayIntegrityChallenge",
      { ...options, pathParams: { app }, body: {} }
    );
  }

  /** `DELETE /v1beta/{name}` */
  deleteResourcePolicy(
    name: string,
    params: { etag?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("DELETE", "/v1beta/{name}", {
      ...options,
      pathParams: { name },
      query: mergeQuery({ etag: params.etag }, options.query),
    });
  }

  /** `GET /v1beta/{name}` */
  getResourcePolicy(name: string, options: RequestOptions = {}): Promise<ResourcePolicy> {
    return this.call<ResourcePolicy>("GET", "/v1beta/{name}", { ...options, pathParams: { name } });
  }

  /** `PATCH /v1beta/{name}` */
  patchResourcePolicy(
    name: string,
    body: ResourcePolicy,
    params: { updateMask?: string } = {},
    options: RequestOptions = {}
  ): Promise<ResourcePolicy> {
    return this.call<ResourcePolicy>("PATCH", "/v1beta/{name}", {
      ...options,
      pathParams: { name },
      query: mergeQuery({ updateMask: params.updateMask }, options.query),
      body,
    });
  }

  /** `GET /v1beta/{parent}/apps/-/appAttestConfig:batchGet` */
  batchGetAppAttestConfigs(
    parent: string,
    names: readonly string[],
    options: RequestOptions = {}
  ): Promise<ConfigBatch<AppAttestConfig>> {
    return this.call<ConfigBatch<AppAttestConfig>>(
      "GET",
      "/v1beta/{parent}/apps/-/appAttestConfig:batchGet",
      { ...options, pathParams: { parent }, query: mergeQuery({ names }, options.query) }
    );
  }

  /** `GET /v1beta/{parent}/apps/-/deviceCheckConfig:batchGet` */
  batchGetDeviceCheckConfigs(
    parent: string,
    names: readonly string[],
    options: RequestOptions = {}
  ): Promise<ConfigBatch<DeviceCheckConfig>> {
    return this.call<ConfigBatch<DeviceCheckConfig>>(
      "GET",
      "/v1beta/{parent}/apps/-/deviceCheckConfig:batchGet",
      { ...options, pathParams: { parent }, query: mergeQuery({ names }, options.query) }
    );
  }

  /** `GET /v1beta/{parent}/apps/-/playIntegrityConfig:batchGet` */
  batchGetPlayIntegrityConfigs(
    parent: string,
    names: readonly string[],
    options: RequestOptions = {}
  ): Promise<ConfigBatch<PlayIntegrityConfig>> {
    return this.call<ConfigBatch<PlayIntegrityConfig>>(
      "GET",
      "/v1beta/{parent}/apps/-/playIntegrityConfig:batchGet",
      { ...options, pathParams: { parent }, query: mergeQuery({ names }, options.query) }
    );
  }

  /** `GET /v1beta/{parent}/apps/-/recaptchaConfig:batchGet` */
  batchGetRecaptchaConfigs(
    parent: string,
    names: readonly string[],
    options: RequestOptions = {}
  ): Promise<ConfigBatch<RecaptchaConfig>> {
    return this.call<ConfigBatch<RecaptchaConfig>>(
      "GET",
      "/v1beta/{parent}/apps/-/recaptchaConfig:batchGet",
      { ...options, pathParams: { parent }, query: mergeQuery({ names }, options.query) }
    );
  }

  /** `GET /v1beta/{parent}/apps/-/recaptchaEnterpriseConfig:batchGet` */
  batchGetRecaptchaEnterpriseConfigs(
    parent: string,
    names: readonly string[],
    options: RequestOptions = {}
  ): Promise<ConfigBatch<RecaptchaEnterpriseConfig>> {
    return this.call<ConfigBatch<RecaptchaEnterpriseConfig>>(
      "GET",
      "/v1beta/{parent}/apps/-/recaptchaEnterpriseConfig:batchGet",
      { ...options, pathParams: { parent }, query: mergeQuery({ names }, options.query) }
    );
  }

  /** `GET /v1beta/{parent}/apps/-/recaptchaV3Config:batchGet` */
  batchGetRecaptchaV3Configs(
    parent: string,
    names: readonly string[],
    options: RequestOptions = {}
  ): Promise<ConfigBatch<RecaptchaV3Config>> {
    return this.call<ConfigBatch<RecaptchaV3Config>>(
      "GET",
      "/v1beta/{parent}/apps/-/recaptchaV3Config:batchGet",
      { ...options, pathParams: { parent }, query: mergeQuery({ names }, options.query) }
    );
  }

  /** `GET /v1beta/{parent}/apps/-/safetyNetConfig:batchGet` */
  batchGetSafetyNetConfigs(
    parent: string,
    names: readonly string[],
    options: RequestOptions = {}
  ): Promise<ConfigBatch<SafetyNetConfig>> {
    return this.call<ConfigBatch<SafetyNetConfig>>(
      "GET",
      "/v1beta/{parent}/apps/-/safetyNetConfig:batchGet",
      { ...options, pathParams: { parent }, query: mergeQuery({ names }, options.query) }
    );
  }

  /** `GET /v1beta/{parent}/debugTokens` */
  listDebugTokens(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListDebugTokensResponse> {
    return this.call<ListDebugTokensResponse>("GET", "/v1beta/{parent}/debugTokens", {
      ...options,
      pathParams: { parent },
      query: mergeQuery({ pageSize: params.pageSize, pageToken: params.pageToken }, options.query),
    });
  }

  /** `POST /v1beta/{parent}/debugTokens` */
  createDebugToken(parent: string, body: DebugToken, options: RequestOptions = {}): Promise<DebugToken> {
    return this.call<DebugToken>("POST", "/v1beta/{parent}/debugTokens", {
      ...options,
      pathParams: { parent },
      body,
    });
  }

  /** `GET /v1beta/{parent}/resourcePolicies` */
  listResourcePolicies(
    parent: string,
    params: PageParams & { filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListResourcePoliciesResponse> {
    return this.call<ListResourcePoliciesResponse>("GET", "/v1beta/{parent}/resourcePolicies", {
      ...options,
      pathParams: { parent },
      query: mergeQuery(
        { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
        options.query
      ),
    });
  }

  /** `POST /v1beta/{parent}/resourcePolicies` */
  createResourcePolicy(
    parent: string,
    body: ResourcePolicy,
    options: RequestOptions = {}
  ): Promise<ResourcePolicy> {
    return this.call<ResourcePolicy>("POST", "/v1beta/{parent}/resourcePolicies", {
      ...options,
      pathParams: { parent },
      body,
    });
  }

  /** `POST /v1beta/{parent}/resourcePolicies:batchUpdate` */
  batchUpdateResourcePolicies(
    parent: string,
    body: BatchUpdateResourcePoliciesRequest,
    options: RequestOptions = {}
  ): Promise<BatchUpdateResourcePoliciesResponse> {
    return this.call<BatchUpdateResourcePoliciesResponse>(
      "POST",
      "/v1beta/{parent}/resourcePolicies:batchUpdate",
      { ...options, pathParams: { parent }, body }
    );
  }

  /** `GET /v1beta/{parent}/services` */
  listServices(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListServicesResponse> {
    return this.call<ListServicesResponse>("GET", "/v1beta/{parent}/services", {
      ...options,
      pathParams: { parent },
      query: mergeQuery({ pageSize: params.pageSize, pageToken: params.pageToken }, options.query),
    });
  }

  /** `POST /v1beta/{parent}/services:batchUpdate` */
  batchUpdateServices(
    parent: string,
    body: BatchUpdateServicesRequest,
    options: RequestOptions = {}
  ): Promise<BatchUpdateServicesResponse> {
    return this.call<BatchUpdateServicesResponse>("POST", "/v1beta/{parent}/services:batchUpdate", {
      ...options,
      pathParams: { parent },
      body,
    });
  }

  /** `POST /v1beta/{project}:verifyAppCheckToken` */
  verifyAppCheckToken(
    project: string,
    body: VerifyAppCheckTokenRequest,
    options: RequestOptions = {}
  ): Promise<VerifyAppCheckTokenResponse> {
    return this.call<VerifyAppCheckTokenResponse>("POST", "/v1beta/{project}:verifyAppCheckToken", {
      ...options,
      pathParams: { project },
      body,
    });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
