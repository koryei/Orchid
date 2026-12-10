/**
 * Zero-dependency TypeScript SDK for the AWS SSO OIDC API (2019-06-10).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST against the regional OIDC
 * endpoint described by
 * `specs/valid/apisguru-apis-amazonaws.com-sso-oidc-2019-06-10-openapi.json`:
 * `/token`, `/client/register` and `/device_authorization`.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link SsoOidcClient}. */
export interface SsoOidcClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Body returned by every documented error response. */
export interface SsoOidcErrorBody {
  error?: string;
  error_description?: string;
  message?: string;
}

/** Error thrown for every non-2xx response. */
export class SsoOidcApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SsoOidcApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://oidc.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Every operation id defined by the SSO OIDC API. */
export const OPERATION_IDS = ["CreateToken", "RegisterClient", "StartDeviceAuthorization"] as const;

/** Union of the operation ids exposed by this SDK. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** OpenAPI path of each operation. */
export const OPERATION_PATHS: Readonly<Record<OperationId, string>> = {
  CreateToken: "/token",
  RegisterClient: "/client/register",
  StartDeviceAuthorization: "/device_authorization",
};

/** Returns the OpenAPI path of an operation. */
export function endpointPath(operationId: OperationId): string {
  return OPERATION_PATHS[operationId];
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: endpointPath(operationId),
  operationId,
}));

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Scalar query value types accepted by {@link appendQuery}. */
export type QueryValue = string | number | boolean | undefined | null | ReadonlyArray<string | number>;

/** Query parameter bag. */
export type QueryParams = Record<string, QueryValue>;

/**
 * Percent-encodes one path parameter, rejecting traversal and
 * control-character payloads. Slashes are encoded rather than rejected so
 * ARNs stay usable.
 */
export function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[\r\n\t\\]/.test(raw) || /(^|[/\\])\.\.?([/\\]|$)/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Substitutes `{name}` placeholders in a path template with encoded values. */
export function fillPath(
  path: string,
  params: Record<string, string | number | boolean | undefined>
): string {
  return path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Appends query parameters to `path`. `undefined`, `null` and empty string
 * values are dropped; array values are appended once per element.
 */
export function appendQuery(path: string, params: QueryParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, String(item));
      }
      continue;
    }
    search.append(key, String(value));
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const separator = head.includes("?") ? "&" : "?";
  return `${head}${separator}${qs}${tail}`;
}

/** Scope granted to the client, e.g. `sso:account:access`. */
export type Scope = string;
/** List of scopes requested or granted. */
export type Scopes = Scope[];
/** Opaque token granting access to IAM Identity Center resources. */
export type AccessToken = string;
/** Token type, `BearerToken`. */
export type TokenType = string;
/** Number of seconds until the access token expires. */
export type ExpirationInSeconds = number;
/** Token that can refresh a previously issued access token. */
export type RefreshToken = string;
/** Identifier of the user associated with the access token. */
export type IdToken = string;
/** Seconds the client must wait between polling attempts. */
export type IntervalInSeconds = number;
/** Epoch-second timestamp. */
export type LongTimeStampType = number;
/** Unique identifier of a registered client. */
export type ClientId = string;
/** Secret generated for a registered client. */
export type ClientSecret = string;
/** Friendly name of a client. */
export type ClientName = string;
/** Type of client, only `public` is supported. */
export type ClientType = string;
/** Authorization grant type. */
export type GrantType = string;
/** Short-lived device code. */
export type DeviceCode = string;
/** One-time user verification code. */
export type UserCode = string;
/** Authorization code received from the authorization service. */
export type AuthCode = string;
/** URI value such as a verification or token endpoint. */
export type URI = string;

export interface CreateTokenRequest {
  clientId: ClientId;
  clientSecret: ClientSecret;
  grantType: GrantType;
  deviceCode?: DeviceCode;
  code?: AuthCode;
  refreshToken?: RefreshToken;
  scope?: Scopes;
  redirectUri?: URI;
}

export interface CreateTokenResponse {
  accessToken?: AccessToken;
  tokenType?: TokenType;
  expiresIn?: ExpirationInSeconds;
  refreshToken?: RefreshToken;
  idToken?: IdToken;
}

export interface RegisterClientRequest {
  clientName: ClientName;
  clientType: ClientType;
  scopes?: Scopes;
}

export interface RegisterClientResponse {
  clientId?: ClientId;
  clientSecret?: ClientSecret;
  clientIdIssuedAt?: LongTimeStampType;
  clientSecretExpiresAt?: LongTimeStampType;
  authorizationEndpoint?: URI;
  tokenEndpoint?: URI;
}

export interface StartDeviceAuthorizationRequest {
  clientId: ClientId;
  clientSecret: ClientSecret;
  startUrl: URI;
}

export interface StartDeviceAuthorizationResponse {
  deviceCode?: DeviceCode;
  userCode?: UserCode;
  verificationUri?: URI;
  verificationUriComplete?: URI;
  expiresIn?: ExpirationInSeconds;
  interval?: IntervalInSeconds;
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/**
 * Client for the AWS SSO OIDC API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper.
 */
export class SsoOidcClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SsoOidcClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://oidc.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** The base URL requests are sent to. */
  get origin(): string {
    return this.baseUrl;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async request<T>(
    operationId: OperationId,
    path: string,
    options: CallOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(fillPath(path, options.pathParams ?? {}), options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new SsoOidcApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof SsoOidcApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Creates and returns an access token for the authorized client. */
  createToken(input: CreateTokenRequest, options?: RequestOptions): Promise<CreateTokenResponse> {
    return this.request("CreateToken", OPERATION_PATHS.CreateToken, { body: input, ...options });
  }

  /** Registers a client with IAM Identity Center. */
  registerClient(
    input: RegisterClientRequest,
    options?: RequestOptions
  ): Promise<RegisterClientResponse> {
    return this.request("RegisterClient", OPERATION_PATHS.RegisterClient, {
      body: input,
      ...options,
    });
  }

  /** Initiates device authorization by requesting a pair of verification codes. */
  startDeviceAuthorization(
    input: StartDeviceAuthorizationRequest,
    options?: RequestOptions
  ): Promise<StartDeviceAuthorizationResponse> {
    return this.request("StartDeviceAuthorization", OPERATION_PATHS.StartDeviceAuthorization, {
      body: input,
      ...options,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SsoOidcClientConfig = {}): SsoOidcClient {
  return new SsoOidcClient(config);
}
