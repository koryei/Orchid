/**
 * Zero-dependency TypeScript SDK for the Firebase App Check API
 * (`apisguru-apis-googleapis.com-firebaseappcheck-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Firebase App Check OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1/{app}:exchangeAppAttestAssertion", operationId: "firebaseappcheck.projects.apps.exchangeAppAttestAssertion" },
  { method: "POST", path: "/v1/{app}:exchangeAppAttestAttestation", operationId: "firebaseappcheck.projects.apps.exchangeAppAttestAttestation" },
  { method: "POST", path: "/v1/{app}:exchangeCustomToken", operationId: "firebaseappcheck.projects.apps.exchangeCustomToken" },
  { method: "POST", path: "/v1/{app}:exchangeDebugToken", operationId: "firebaseappcheck.projects.apps.exchangeDebugToken" },
  { method: "POST", path: "/v1/{app}:exchangeDeviceCheckToken", operationId: "firebaseappcheck.projects.apps.exchangeDeviceCheckToken" },
  { method: "POST", path: "/v1/{app}:exchangePlayIntegrityToken", operationId: "firebaseappcheck.projects.apps.exchangePlayIntegrityToken" },
  { method: "POST", path: "/v1/{app}:exchangeRecaptchaEnterpriseToken", operationId: "firebaseappcheck.projects.apps.exchangeRecaptchaEnterpriseToken" },
  { method: "POST", path: "/v1/{app}:exchangeRecaptchaV3Token", operationId: "firebaseappcheck.projects.apps.exchangeRecaptchaV3Token" },
  { method: "POST", path: "/v1/{app}:exchangeSafetyNetToken", operationId: "firebaseappcheck.projects.apps.exchangeSafetyNetToken" },
  { method: "POST", path: "/v1/{app}:generateAppAttestChallenge", operationId: "firebaseappcheck.projects.apps.generateAppAttestChallenge" },
  { method: "POST", path: "/v1/{app}:generatePlayIntegrityChallenge", operationId: "firebaseappcheck.projects.apps.generatePlayIntegrityChallenge" },
  { method: "DELETE", path: "/v1/{name}", operationId: "firebaseappcheck.projects.apps.debugTokens.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "firebaseappcheck.projects.services.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "firebaseappcheck.projects.services.patch" },
  { method: "GET", path: "/v1/{parent}/apps/-/appAttestConfig:batchGet", operationId: "firebaseappcheck.projects.apps.appAttestConfig.batchGet" },
  { method: "GET", path: "/v1/{parent}/apps/-/deviceCheckConfig:batchGet", operationId: "firebaseappcheck.projects.apps.deviceCheckConfig.batchGet" },
  { method: "GET", path: "/v1/{parent}/apps/-/playIntegrityConfig:batchGet", operationId: "firebaseappcheck.projects.apps.playIntegrityConfig.batchGet" },
  { method: "GET", path: "/v1/{parent}/apps/-/recaptchaEnterpriseConfig:batchGet", operationId: "firebaseappcheck.projects.apps.recaptchaEnterpriseConfig.batchGet" },
  { method: "GET", path: "/v1/{parent}/apps/-/recaptchaV3Config:batchGet", operationId: "firebaseappcheck.projects.apps.recaptchaV3Config.batchGet" },
  { method: "GET", path: "/v1/{parent}/apps/-/safetyNetConfig:batchGet", operationId: "firebaseappcheck.projects.apps.safetyNetConfig.batchGet" },
  { method: "GET", path: "/v1/{parent}/debugTokens", operationId: "firebaseappcheck.projects.apps.debugTokens.list" },
  { method: "POST", path: "/v1/{parent}/debugTokens", operationId: "firebaseappcheck.projects.apps.debugTokens.create" },
  { method: "GET", path: "/v1/{parent}/services", operationId: "firebaseappcheck.projects.services.list" },
  { method: "POST", path: "/v1/{parent}/services:batchUpdate", operationId: "firebaseappcheck.projects.services.batchUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter (arrays are repeated). */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string parameters, including Google system parameters. */
export type QueryParams = Record<string, QueryValue | readonly string[]>;

/** Encapsulates an App Check token used to access protected Firebase services. */
export interface AppCheckToken {
  token?: string;
  ttl?: string;
}

/** Enforcement configuration for a Firebase service supported by App Check. */
export interface Service {
  name?: string;
  enforcementMode?: "OFF" | "UNENFORCED" | "ENFORCED" | (string & {});
}

/** A debug token used during development or integration testing. */
export interface DebugToken {
  name?: string;
  displayName?: string;
  token?: string;
}

/** App Attest configuration for an iOS app. */
export interface AppAttestConfig {
  name?: string;
  tokenTtl?: string;
}

/** DeviceCheck configuration for an iOS app. */
export interface DeviceCheckConfig {
  name?: string;
  keyId?: string;
  privateKey?: string;
  privateKeySet?: boolean;
  tokenTtl?: string;
}

/** Play Integrity configuration for an Android app. */
export interface PlayIntegrityConfig {
  name?: string;
  tokenTtl?: string;
}

/** reCAPTCHA Enterprise configuration for a web app. */
export interface RecaptchaEnterpriseConfig {
  name?: string;
  siteKey?: string;
  tokenTtl?: string;
}

/** reCAPTCHA v3 configuration for a web app. */
export interface RecaptchaV3Config {
  name?: string;
  siteSecret?: string;
  siteSecretSet?: boolean;
  tokenTtl?: string;
}

/** SafetyNet configuration for an Android app. */
export interface SafetyNetConfig {
  name?: string;
  tokenTtl?: string;
}

/** A JSON Web Key as specified by RFC 7517. */
export interface PublicJwk {
  alg?: string;
  e?: string;
  kid?: string;
  kty?: string;
  n?: string;
  use?: string;
}

/** The active set of public keys used to verify App Check tokens. */
export interface PublicJwkSet {
  keys?: PublicJwk[];
}

/** An empty protobuf-style message. */
export type Empty = Record<string, never>;

export interface ExchangeAppAttestAssertionRequest {
  artifact?: string;
  assertion?: string;
  challenge?: string;
  limitedUse?: boolean;
}

export interface ExchangeAppAttestAttestationRequest {
  attestationStatement?: string;
  challenge?: string;
  keyId?: string;
  limitedUse?: boolean;
}

export interface ExchangeAppAttestAttestationResponse {
  appCheckToken?: AppCheckToken;
  artifact?: string;
}

export interface ExchangeCustomTokenRequest {
  customToken?: string;
  limitedUse?: boolean;
}

export interface ExchangeDebugTokenRequest {
  debugToken?: string;
  limitedUse?: boolean;
}

export interface ExchangeDeviceCheckTokenRequest {
  deviceToken?: string;
  limitedUse?: boolean;
}

export interface ExchangePlayIntegrityTokenRequest {
  limitedUse?: boolean;
  playIntegrityToken?: string;
}

export interface ExchangeRecaptchaEnterpriseTokenRequest {
  limitedUse?: boolean;
  recaptchaEnterpriseToken?: string;
}

export interface ExchangeRecaptchaV3TokenRequest {
  limitedUse?: boolean;
  recaptchaV3Token?: string;
}

export interface ExchangeSafetyNetTokenRequest {
  safetyNetToken?: string;
}

export type GenerateAppAttestChallengeRequest = Record<string, never>;

export interface GenerateAppAttestChallengeResponse {
  challenge?: string;
  ttl?: string;
}

export type GeneratePlayIntegrityChallengeRequest = Record<string, never>;

export interface GeneratePlayIntegrityChallengeResponse {
  challenge?: string;
  ttl?: string;
}

export interface BatchGetAppAttestConfigsResponse {
  configs?: AppAttestConfig[];
}

export interface BatchGetDeviceCheckConfigsResponse {
  configs?: DeviceCheckConfig[];
}

export interface BatchGetPlayIntegrityConfigsResponse {
  configs?: PlayIntegrityConfig[];
}

export interface BatchGetRecaptchaEnterpriseConfigsResponse {
  configs?: RecaptchaEnterpriseConfig[];
}

export interface BatchGetRecaptchaV3ConfigsResponse {
  configs?: RecaptchaV3Config[];
}

export interface BatchGetSafetyNetConfigsResponse {
  configs?: SafetyNetConfig[];
}

export interface ListDebugTokensResponse {
  debugTokens?: DebugToken[];
  nextPageToken?: string;
}

export interface ListServicesResponse {
  nextPageToken?: string;
  services?: Service[];
}

export interface UpdateServiceRequest {
  service?: Service;
  updateMask?: string;
}

export interface BatchUpdateServicesRequest {
  requests?: UpdateServiceRequest[];
  updateMask?: string;
}

export interface BatchUpdateServicesResponse {
  services?: Service[];
}

/** Constructor options for {@link AppCheckClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** OAuth 2.0 access token, or an async provider used to refresh it. */
  accessToken?: string | (() => string | Promise<string>);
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
  /** Caller abort signal, forwarded to the in-flight request. */
  signal?: AbortSignal;
  /** Extra query parameters (Google system parameters such as `alt`, `fields`, `prettyPrint`). */
  query?: QueryParams;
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

const DEFAULT_BASE_URL = "https://firebaseappcheck.googleapis.com";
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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function isStringArray(value: QueryValue | readonly string[]): value is readonly string[] {
  return Array.isArray(value);
}

function encodeResourceName(value: string): string {
  const trimmed = value.replace(/^\/+|\/+$/g, "");
  if (trimmed.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return trimmed
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Path traversal segment rejected");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeResourceName(value);
  });
}

/**
 * Typed client for the Firebase App Check API.
 *
 * @example
 * const client = new AppCheckClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const services = await client.listServices("projects/123");
 */
export class AppCheckClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | (() => string | Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint template. */
  buildUrl(
    template: string,
    pathParams: Readonly<Record<string, string>> = {},
    query: QueryParams = {}
  ): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(`${base}${fillPath(template, pathParams)}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const merged: QueryParams = { ...query };
    if (this.apiKey !== undefined && merged.key === undefined) {
      merged.key = this.apiKey;
    }
    for (const [key, value] of Object.entries(merged)) {
      if (value === undefined || value === null) continue;
      if (isStringArray(value)) {
        for (const item of value) url.searchParams.append(key, item);
        continue;
      }
      if (value === "") continue;
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** `POST /v1/{app}:exchangeAppAttestAssertion` */
  async exchangeAppAttestAssertion(
    app: string,
    requestBody: ExchangeAppAttestAssertionRequest = {},
    options: RequestOptions = {}
  ): Promise<AppCheckToken> {
    return this.request<AppCheckToken>("POST", "/v1/{app}:exchangeAppAttestAssertion", { app }, {}, requestBody, options);
  }

  /** `POST /v1/{app}:exchangeAppAttestAttestation` */
  async exchangeAppAttestAttestation(
    app: string,
    requestBody: ExchangeAppAttestAttestationRequest = {},
    options: RequestOptions = {}
  ): Promise<ExchangeAppAttestAttestationResponse> {
    return this.request<ExchangeAppAttestAttestationResponse>("POST", "/v1/{app}:exchangeAppAttestAttestation", { app }, {}, requestBody, options);
  }

  /** `POST /v1/{app}:exchangeCustomToken` */
  async exchangeCustomToken(
    app: string,
    requestBody: ExchangeCustomTokenRequest = {},
    options: RequestOptions = {}
  ): Promise<AppCheckToken> {
    return this.request<AppCheckToken>("POST", "/v1/{app}:exchangeCustomToken", { app }, {}, requestBody, options);
  }

  /** `POST /v1/{app}:exchangeDebugToken` */
  async exchangeDebugToken(
    app: string,
    requestBody: ExchangeDebugTokenRequest = {},
    options: RequestOptions = {}
  ): Promise<AppCheckToken> {
    return this.request<AppCheckToken>("POST", "/v1/{app}:exchangeDebugToken", { app }, {}, requestBody, options);
  }

  /** `POST /v1/{app}:exchangeDeviceCheckToken` */
  async exchangeDeviceCheckToken(
    app: string,
    requestBody: ExchangeDeviceCheckTokenRequest = {},
    options: RequestOptions = {}
  ): Promise<AppCheckToken> {
    return this.request<AppCheckToken>("POST", "/v1/{app}:exchangeDeviceCheckToken", { app }, {}, requestBody, options);
  }

  /** `POST /v1/{app}:exchangePlayIntegrityToken` */
  async exchangePlayIntegrityToken(
    app: string,
    requestBody: ExchangePlayIntegrityTokenRequest = {},
    options: RequestOptions = {}
  ): Promise<AppCheckToken> {
    return this.request<AppCheckToken>("POST", "/v1/{app}:exchangePlayIntegrityToken", { app }, {}, requestBody, options);
  }

  /** `POST /v1/{app}:exchangeRecaptchaEnterpriseToken` */
  async exchangeRecaptchaEnterpriseToken(
    app: string,
    requestBody: ExchangeRecaptchaEnterpriseTokenRequest = {},
    options: RequestOptions = {}
  ): Promise<AppCheckToken> {
    return this.request<AppCheckToken>("POST", "/v1/{app}:exchangeRecaptchaEnterpriseToken", { app }, {}, requestBody, options);
  }

  /** `POST /v1/{app}:exchangeRecaptchaV3Token` */
  async exchangeRecaptchaV3Token(
    app: string,
    requestBody: ExchangeRecaptchaV3TokenRequest = {},
    options: RequestOptions = {}
  ): Promise<AppCheckToken> {
    return this.request<AppCheckToken>("POST", "/v1/{app}:exchangeRecaptchaV3Token", { app }, {}, requestBody, options);
  }

  /** `POST /v1/{app}:exchangeSafetyNetToken` */
  async exchangeSafetyNetToken(
    app: string,
    requestBody: ExchangeSafetyNetTokenRequest = {},
    options: RequestOptions = {}
  ): Promise<AppCheckToken> {
    return this.request<AppCheckToken>("POST", "/v1/{app}:exchangeSafetyNetToken", { app }, {}, requestBody, options);
  }

  /** `POST /v1/{app}:generateAppAttestChallenge` */
  async generateAppAttestChallenge(
    app: string,
    requestBody: GenerateAppAttestChallengeRequest = {},
    options: RequestOptions = {}
  ): Promise<GenerateAppAttestChallengeResponse> {
    return this.request<GenerateAppAttestChallengeResponse>("POST", "/v1/{app}:generateAppAttestChallenge", { app }, {}, requestBody, options);
  }

  /** `POST /v1/{app}:generatePlayIntegrityChallenge` */
  async generatePlayIntegrityChallenge(
    app: string,
    requestBody: GeneratePlayIntegrityChallengeRequest = {},
    options: RequestOptions = {}
  ): Promise<GeneratePlayIntegrityChallengeResponse> {
    return this.request<GeneratePlayIntegrityChallengeResponse>("POST", "/v1/{app}:generatePlayIntegrityChallenge", { app }, {}, requestBody, options);
  }

  /** `DELETE /v1/{name}` */
  async deleteDebugToken(name: string, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1/{name}", { name }, {}, undefined, options);
  }

  /** `GET /v1/{name}` */
  async getService(name: string, options: RequestOptions = {}): Promise<Service> {
    return this.request<Service>("GET", "/v1/{name}", { name }, {}, undefined, options);
  }

  /** `PATCH /v1/{name}` */
  async updateService(
    name: string,
    service: Service,
    updateMask?: string,
    options: RequestOptions = {}
  ): Promise<Service> {
    return this.request<Service>("PATCH", "/v1/{name}", { name }, { updateMask }, service, options);
  }

  /** `GET /v1/{parent}/apps/-/appAttestConfig:batchGet` */
  async batchGetAppAttestConfigs(
    parent: string,
    names: readonly string[],
    options: RequestOptions = {}
  ): Promise<BatchGetAppAttestConfigsResponse> {
    return this.request<BatchGetAppAttestConfigsResponse>("GET", "/v1/{parent}/apps/-/appAttestConfig:batchGet", { parent }, { names }, undefined, options);
  }

  /** `GET /v1/{parent}/apps/-/deviceCheckConfig:batchGet` */
  async batchGetDeviceCheckConfigs(
    parent: string,
    names: readonly string[],
    options: RequestOptions = {}
  ): Promise<BatchGetDeviceCheckConfigsResponse> {
    return this.request<BatchGetDeviceCheckConfigsResponse>("GET", "/v1/{parent}/apps/-/deviceCheckConfig:batchGet", { parent }, { names }, undefined, options);
  }

  /** `GET /v1/{parent}/apps/-/playIntegrityConfig:batchGet` */
  async batchGetPlayIntegrityConfigs(
    parent: string,
    names: readonly string[],
    options: RequestOptions = {}
  ): Promise<BatchGetPlayIntegrityConfigsResponse> {
    return this.request<BatchGetPlayIntegrityConfigsResponse>("GET", "/v1/{parent}/apps/-/playIntegrityConfig:batchGet", { parent }, { names }, undefined, options);
  }

  /** `GET /v1/{parent}/apps/-/recaptchaEnterpriseConfig:batchGet` */
  async batchGetRecaptchaEnterpriseConfigs(
    parent: string,
    names: readonly string[],
    options: RequestOptions = {}
  ): Promise<BatchGetRecaptchaEnterpriseConfigsResponse> {
    return this.request<BatchGetRecaptchaEnterpriseConfigsResponse>("GET", "/v1/{parent}/apps/-/recaptchaEnterpriseConfig:batchGet", { parent }, { names }, undefined, options);
  }

  /** `GET /v1/{parent}/apps/-/recaptchaV3Config:batchGet` */
  async batchGetRecaptchaV3Configs(
    parent: string,
    names: readonly string[],
    options: RequestOptions = {}
  ): Promise<BatchGetRecaptchaV3ConfigsResponse> {
    return this.request<BatchGetRecaptchaV3ConfigsResponse>("GET", "/v1/{parent}/apps/-/recaptchaV3Config:batchGet", { parent }, { names }, undefined, options);
  }

  /** `GET /v1/{parent}/apps/-/safetyNetConfig:batchGet` */
  async batchGetSafetyNetConfigs(
    parent: string,
    names: readonly string[],
    options: RequestOptions = {}
  ): Promise<BatchGetSafetyNetConfigsResponse> {
    return this.request<BatchGetSafetyNetConfigsResponse>("GET", "/v1/{parent}/apps/-/safetyNetConfig:batchGet", { parent }, { names }, undefined, options);
  }

  /** `GET /v1/{parent}/debugTokens` */
  async listDebugTokens(
    parent: string,
    params: { pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListDebugTokensResponse> {
    return this.request<ListDebugTokensResponse>("GET", "/v1/{parent}/debugTokens", { parent }, { pageSize: params.pageSize, pageToken: params.pageToken }, undefined, options);
  }

  /** `POST /v1/{parent}/debugTokens` */
  async createDebugToken(
    parent: string,
    debugToken: DebugToken,
    options: RequestOptions = {}
  ): Promise<DebugToken> {
    return this.request<DebugToken>("POST", "/v1/{parent}/debugTokens", { parent }, {}, debugToken, options);
  }

  /** `GET /v1/{parent}/services` */
  async listServices(
    parent: string,
    params: { pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListServicesResponse> {
    return this.request<ListServicesResponse>("GET", "/v1/{parent}/services", { parent }, { pageSize: params.pageSize, pageToken: params.pageToken }, undefined, options);
  }

  /** `POST /v1/{parent}/services:batchUpdate` */
  async batchUpdateServices(
    parent: string,
    requestBody: BatchUpdateServicesRequest = {},
    options: RequestOptions = {}
  ): Promise<BatchUpdateServicesResponse> {
    return this.request<BatchUpdateServicesResponse>("POST", "/v1/{parent}/services:batchUpdate", { parent }, {}, requestBody, options);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Readonly<Record<string, string>>,
    query: QueryParams,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(template, pathParams, { ...query, ...options.query });
    const bodyText = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const token = await this.resolveToken();
        if (token !== undefined && token.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (bodyText !== undefined) {
          init.body = bodyText;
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    const seconds = header === null ? Number.NaN : Number(header);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new AppCheckClient(options)`. */
export function createClient(options: ClientOptions = {}): AppCheckClient {
  return new AppCheckClient(options);
}
