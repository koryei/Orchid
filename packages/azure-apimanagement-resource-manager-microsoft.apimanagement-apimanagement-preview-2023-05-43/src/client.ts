/**
 * Zero-dependency TypeScript SDK for the Azure API Management Developer Portal
 * settings resource provider
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-43`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PORTAL_SETTINGS_PATH = `${SERVICE_BASE}/portalsettings`;
const SIGNIN_PATH = `${PORTAL_SETTINGS_PATH}/signin`;
const SIGNUP_PATH = `${PORTAL_SETTINGS_PATH}/signup`;
const DELEGATION_PATH = `${PORTAL_SETTINGS_PATH}/delegation`;
const DELEGATION_SECRETS_PATH = `${DELEGATION_PATH}/listSecrets`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PORTAL_SETTINGS_PATH, operationId: "PortalSettings_ListByService" },
  { method: "HEAD", path: SIGNIN_PATH, operationId: "SignInSettings_GetEntityTag" },
  { method: "GET", path: SIGNIN_PATH, operationId: "SignInSettings_Get" },
  { method: "PATCH", path: SIGNIN_PATH, operationId: "SignInSettings_Update" },
  { method: "PUT", path: SIGNIN_PATH, operationId: "SignInSettings_CreateOrUpdate" },
  { method: "HEAD", path: SIGNUP_PATH, operationId: "SignUpSettings_GetEntityTag" },
  { method: "GET", path: SIGNUP_PATH, operationId: "SignUpSettings_Get" },
  { method: "PATCH", path: SIGNUP_PATH, operationId: "SignUpSettings_Update" },
  { method: "PUT", path: SIGNUP_PATH, operationId: "SignUpSettings_CreateOrUpdate" },
  { method: "HEAD", path: DELEGATION_PATH, operationId: "DelegationSettings_GetEntityTag" },
  { method: "GET", path: DELEGATION_PATH, operationId: "DelegationSettings_Get" },
  { method: "PATCH", path: DELEGATION_PATH, operationId: "DelegationSettings_Update" },
  { method: "PUT", path: DELEGATION_PATH, operationId: "DelegationSettings_CreateOrUpdate" },
  { method: "POST", path: DELEGATION_SECRETS_PATH, operationId: "DelegationSettings_ListSecrets" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** The Resource definition shared by every API Management entity. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error Body contract. */
export interface ErrorResponseBody {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error Response. */
export interface ErrorResponse {
  readonly error?: ErrorResponseBody;
}

/** Portal settings collection item. */
export interface PortalSettingsContract extends Resource {
  readonly properties?: Record<string, unknown>;
}

/** The response of the list portal settings operation. */
export interface PortalSettingsCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly PortalSettingsContract[];
}

/** Terms of service settings. */
export interface TermsOfServiceProperties {
  readonly consentRequired?: boolean;
  readonly enabled?: boolean;
  readonly text?: string;
}

/** Sign-in settings contract. */
export interface PortalSigninSettings extends Resource {
  readonly properties?: {
    readonly enabled?: boolean;
    readonly termsOfService?: TermsOfServiceProperties;
  };
}

/** Sign-up settings contract. */
export interface PortalSignupSettings extends Resource {
  readonly properties?: {
    readonly enabled?: boolean;
    readonly termsOfService?: TermsOfServiceProperties;
  };
}

/** Subscription delegation settings. */
export interface SubscriptionDelegationSettingProperties {
  readonly enabled?: boolean;
}

/** Registration delegation settings. */
export interface RegistrationDelegationSettingsProperties {
  readonly enabled?: boolean;
}

/** OpenID Connect delegation settings. */
export interface OpenIdConnectSettingProperties {
  readonly metadataEndpoint?: string;
  readonly clientId?: string;
  readonly clientSecret?: string;
}

/** Delegation settings contract. */
export interface PortalDelegationSettings extends Resource {
  readonly properties?: {
    readonly subscriptions?: SubscriptionDelegationSettingProperties;
    readonly userRegistration?: RegistrationDelegationSettingsProperties;
    readonly url?: string;
    readonly validationKey?: string;
    readonly openId?: OpenIdConnectSettingProperties;
  };
}

/** The contract for the portal setting validation key. */
export interface PortalSettingValidationKeyContract {
  readonly validationKey?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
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
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Parameters identifying an API Management service instance. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters for the conditional portal settings operations. */
export interface SettingsParams extends ServiceParams {
  /** Entity state version for conditional requests (`If-Match`). */
  readonly ifMatch?: string;
}

/** Parameters for the mutating portal settings operations. */
export interface SettingsUpdateParams<Body> extends SettingsParams {
  readonly body: Body;
}

/** Envelope returned by the entity-tag (HEAD) operation. */
export interface EntityTagResult {
  readonly etag: string | null;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2023-05-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** One decoded HTTP response with the interesting metadata preserved. */
interface ResponseEnvelope<T> {
  readonly status: number;
  readonly etag: string | null;
  readonly data: T;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

function servicePathParams(params: ServiceParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

/**
 * Typed client for the Azure API Management Developer Portal settings API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const settings = await client.signInSettingsGet({ subscriptionId: "sub", resourceGroupName: "rg", serviceName: "apim" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../portalsettings` — lists a collection of portal settings. */
  async portalSettingsListByService(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<PortalSettingsCollection> {
    const response = await this.request<PortalSettingsCollection>(
      "GET",
      PORTAL_SETTINGS_PATH,
      servicePathParams(params),
      {},
      options
    );
    return response.data;
  }

  /** `HEAD .../portalsettings/signin` — gets the entity state of the SignIn settings. */
  async signInSettingsGetEntityTag(params: SettingsParams, options: RequestOptions = {}): Promise<EntityTagResult> {
    const response = await this.request<undefined>(
      "HEAD",
      SIGNIN_PATH,
      servicePathParams(params),
      {},
      options
    );
    return { etag: response.etag };
  }

  /** `GET .../portalsettings/signin` — gets the Sign In settings for the portal. */
  async signInSettingsGet(params: ServiceParams, options: RequestOptions = {}): Promise<PortalSigninSettings> {
    const response = await this.request<PortalSigninSettings>(
      "GET",
      SIGNIN_PATH,
      servicePathParams(params),
      {},
      options
    );
    return response.data;
  }

  /** `PATCH .../portalsettings/signin` — updates the Sign-In settings. */
  async signInSettingsUpdate(
    params: SettingsUpdateParams<PortalSigninSettings>,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("PATCH", SIGNIN_PATH, servicePathParams(params), {}, options, params.body, params.ifMatch);
  }

  /** `PUT .../portalsettings/signin` — creates or updates the Sign-In settings. */
  async signInSettingsCreateOrUpdate(
    params: SettingsUpdateParams<PortalSigninSettings>,
    options: RequestOptions = {}
  ): Promise<PortalSigninSettings> {
    const response = await this.request<PortalSigninSettings>(
      "PUT",
      SIGNIN_PATH,
      servicePathParams(params),
      {},
      options,
      params.body,
      params.ifMatch
    );
    return response.data;
  }

  /** `HEAD .../portalsettings/signup` — gets the entity state of the SignUp settings. */
  async signUpSettingsGetEntityTag(params: SettingsParams, options: RequestOptions = {}): Promise<EntityTagResult> {
    const response = await this.request<undefined>(
      "HEAD",
      SIGNUP_PATH,
      servicePathParams(params),
      {},
      options
    );
    return { etag: response.etag };
  }

  /** `GET .../portalsettings/signup` — gets the Sign Up settings for the portal. */
  async signUpSettingsGet(params: ServiceParams, options: RequestOptions = {}): Promise<PortalSignupSettings> {
    const response = await this.request<PortalSignupSettings>(
      "GET",
      SIGNUP_PATH,
      servicePathParams(params),
      {},
      options
    );
    return response.data;
  }

  /** `PATCH .../portalsettings/signup` — updates the Sign-Up settings. */
  async signUpSettingsUpdate(
    params: SettingsUpdateParams<PortalSignupSettings>,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("PATCH", SIGNUP_PATH, servicePathParams(params), {}, options, params.body, params.ifMatch);
  }

  /** `PUT .../portalsettings/signup` — creates or updates the Sign-Up settings. */
  async signUpSettingsCreateOrUpdate(
    params: SettingsUpdateParams<PortalSignupSettings>,
    options: RequestOptions = {}
  ): Promise<PortalSignupSettings> {
    const response = await this.request<PortalSignupSettings>(
      "PUT",
      SIGNUP_PATH,
      servicePathParams(params),
      {},
      options,
      params.body,
      params.ifMatch
    );
    return response.data;
  }

  /** `HEAD .../portalsettings/delegation` — gets the entity state of the Delegation settings. */
  async delegationSettingsGetEntityTag(
    params: SettingsParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const response = await this.request<undefined>(
      "HEAD",
      DELEGATION_PATH,
      servicePathParams(params),
      {},
      options
    );
    return { etag: response.etag };
  }

  /** `GET .../portalsettings/delegation` — gets the Delegation settings for the portal. */
  async delegationSettingsGet(params: ServiceParams, options: RequestOptions = {}): Promise<PortalDelegationSettings> {
    const response = await this.request<PortalDelegationSettings>(
      "GET",
      DELEGATION_PATH,
      servicePathParams(params),
      {},
      options
    );
    return response.data;
  }

  /** `PATCH .../portalsettings/delegation` — updates the Delegation settings. */
  async delegationSettingsUpdate(
    params: SettingsUpdateParams<PortalDelegationSettings>,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "PATCH",
      DELEGATION_PATH,
      servicePathParams(params),
      {},
      options,
      params.body,
      params.ifMatch
    );
  }

  /** `PUT .../portalsettings/delegation` — creates or updates the Delegation settings. */
  async delegationSettingsCreateOrUpdate(
    params: SettingsUpdateParams<PortalDelegationSettings>,
    options: RequestOptions = {}
  ): Promise<PortalDelegationSettings> {
    const response = await this.request<PortalDelegationSettings>(
      "PUT",
      DELEGATION_PATH,
      servicePathParams(params),
      {},
      options,
      params.body,
      params.ifMatch
    );
    return response.data;
  }

  /** `POST .../portalsettings/delegation/listSecrets` — gets the secret validation key. */
  async delegationSettingsListSecrets(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<PortalSettingValidationKeyContract> {
    const response = await this.request<PortalSettingValidationKeyContract>(
      "POST",
      DELEGATION_SECRETS_PATH,
      servicePathParams(params),
      {},
      options
    );
    return response.data;
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    ifMatch?: string
  ): Promise<ResponseEnvelope<T>> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const hasBody = body !== undefined;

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
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }
        if (ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(ifMatch));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: hasBody ? JSON.stringify(body) : undefined,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);
        const etag = response.headers.get("ETag");

        if (response.ok) {
          return { status: response.status, etag, data: parsed as T };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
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

    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
