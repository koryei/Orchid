/**
 * Zero-dependency TypeScript SDK for the Azure API Management Developer Portal
 * settings service
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-41`).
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

const SETTINGS_BASE = `${SERVICE_BASE}/portalsettings`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SETTINGS_BASE, operationId: "PortalSettings_ListByService" },
  { method: "HEAD", path: `${SETTINGS_BASE}/signin`, operationId: "SignInSettings_GetEntityTag" },
  { method: "GET", path: `${SETTINGS_BASE}/signin`, operationId: "SignInSettings_Get" },
  { method: "PATCH", path: `${SETTINGS_BASE}/signin`, operationId: "SignInSettings_Update" },
  { method: "PUT", path: `${SETTINGS_BASE}/signin`, operationId: "SignInSettings_CreateOrUpdate" },
  { method: "HEAD", path: `${SETTINGS_BASE}/signup`, operationId: "SignUpSettings_GetEntityTag" },
  { method: "GET", path: `${SETTINGS_BASE}/signup`, operationId: "SignUpSettings_Get" },
  { method: "PATCH", path: `${SETTINGS_BASE}/signup`, operationId: "SignUpSettings_Update" },
  { method: "PUT", path: `${SETTINGS_BASE}/signup`, operationId: "SignUpSettings_CreateOrUpdate" },
  { method: "HEAD", path: `${SETTINGS_BASE}/delegation`, operationId: "DelegationSettings_GetEntityTag" },
  { method: "GET", path: `${SETTINGS_BASE}/delegation`, operationId: "DelegationSettings_Get" },
  { method: "PATCH", path: `${SETTINGS_BASE}/delegation`, operationId: "DelegationSettings_Update" },
  { method: "PUT", path: `${SETTINGS_BASE}/delegation`, operationId: "DelegationSettings_CreateOrUpdate" },
  { method: "POST", path: `${SETTINGS_BASE}/delegation/listSecrets`, operationId: "DelegationSettings_ListSecrets" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Hyperlink contract used by the portal settings payloads. */
export interface TermsOfUseProperties {
  readonly text?: string;
  readonly href?: string;
}

/** Sign-in settings of the developer portal. */
export interface PortalSigninSettings {
  readonly enabled?: boolean;
  readonly termsOfUse?: TermsOfUseProperties;
}

/** Sign-up settings of the developer portal. */
export interface PortalSignupSettings {
  readonly enabled?: boolean;
  readonly termsOfUse?: TermsOfUseProperties;
  readonly termsOfService?: TermsOfUseProperties;
}

/** Delegation settings of the developer portal. */
export interface PortalDelegationSettings {
  readonly url?: string;
  readonly validationKey?: string;
  readonly subscriptions?: { readonly enabled?: boolean; readonly delegationUrl?: string; readonly registrationUrl?: string };
  readonly userRegistration?: {
    readonly enabled?: boolean;
    readonly delegationUrl?: string;
    readonly registrationUrl?: string;
  };
}

/** One portal setting entry of the collection. */
export interface PortalSettingContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: PortalSigninSettings | PortalSignupSettings | PortalDelegationSettings;
}

/** Pageable collection of portal settings. */
export interface PortalSettingsCollection {
  readonly value?: readonly PortalSettingContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Secret validation key of the delegation settings. */
export interface PortalSettingValidationKeyContract {
  readonly validationKey?: string;
}

/** Entity tag returned by the `HEAD` operations. */
export interface EntityTag {
  readonly etag: string | null;
}

/** Error field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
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
  /** `If-Match` entity tag for conditional writes. */
  readonly ifMatch?: string;
}

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters for the sign-in settings writes. */
export interface SignInSettingsParams extends ServiceParams {
  readonly settings: PortalSigninSettings;
}

/** Parameters for the sign-up settings writes. */
export interface SignUpSettingsParams extends ServiceParams {
  readonly settings: PortalSignupSettings;
}

/** Parameters for the delegation settings writes. */
export interface DelegationSettingsParams extends ServiceParams {
  readonly settings: PortalDelegationSettings;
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
const DEFAULT_API_VERSION = "2022-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

/**
 * Typed client for the Azure API Management developer portal settings.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const signin = await client.signInSettingsGet({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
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

  /** `GET .../portalsettings` — lists the portal settings of the service. */
  async portalSettingsListByService(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<PortalSettingsCollection> {
    return this.request<PortalSettingsCollection>("GET", SETTINGS_BASE, pathOf(params), {}, options);
  }

  /** `HEAD .../portalsettings/signin` — entity tag of the sign-in settings. */
  async signInSettingsGetEntityTag(params: ServiceParams, options: RequestOptions = {}): Promise<EntityTag> {
    return this.request<EntityTag>("HEAD", `${SETTINGS_BASE}/signin`, pathOf(params), {}, options);
  }

  /** `GET .../portalsettings/signin` — sign-in settings of the portal. */
  async signInSettingsGet(params: ServiceParams, options: RequestOptions = {}): Promise<PortalSigninSettings> {
    return this.request<PortalSigninSettings>("GET", `${SETTINGS_BASE}/signin`, pathOf(params), {}, options);
  }

  /** `PATCH .../portalsettings/signin` — updates the sign-in settings. */
  async signInSettingsUpdate(params: SignInSettingsParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("PATCH", `${SETTINGS_BASE}/signin`, pathOf(params), {}, options, params.settings);
  }

  /** `PUT .../portalsettings/signin` — creates or updates the sign-in settings. */
  async signInSettingsCreateOrUpdate(
    params: SignInSettingsParams,
    options: RequestOptions = {}
  ): Promise<PortalSigninSettings> {
    return this.request<PortalSigninSettings>("PUT", `${SETTINGS_BASE}/signin`, pathOf(params), {}, options, params.settings);
  }

  /** `HEAD .../portalsettings/signup` — entity tag of the sign-up settings. */
  async signUpSettingsGetEntityTag(params: ServiceParams, options: RequestOptions = {}): Promise<EntityTag> {
    return this.request<EntityTag>("HEAD", `${SETTINGS_BASE}/signup`, pathOf(params), {}, options);
  }

  /** `GET .../portalsettings/signup` — sign-up settings of the portal. */
  async signUpSettingsGet(params: ServiceParams, options: RequestOptions = {}): Promise<PortalSignupSettings> {
    return this.request<PortalSignupSettings>("GET", `${SETTINGS_BASE}/signup`, pathOf(params), {}, options);
  }

  /** `PATCH .../portalsettings/signup` — updates the sign-up settings. */
  async signUpSettingsUpdate(params: SignUpSettingsParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("PATCH", `${SETTINGS_BASE}/signup`, pathOf(params), {}, options, params.settings);
  }

  /** `PUT .../portalsettings/signup` — creates or updates the sign-up settings. */
  async signUpSettingsCreateOrUpdate(
    params: SignUpSettingsParams,
    options: RequestOptions = {}
  ): Promise<PortalSignupSettings> {
    return this.request<PortalSignupSettings>("PUT", `${SETTINGS_BASE}/signup`, pathOf(params), {}, options, params.settings);
  }

  /** `HEAD .../portalsettings/delegation` — entity tag of the delegation settings. */
  async delegationSettingsGetEntityTag(params: ServiceParams, options: RequestOptions = {}): Promise<EntityTag> {
    return this.request<EntityTag>("HEAD", `${SETTINGS_BASE}/delegation`, pathOf(params), {}, options);
  }

  /** `GET .../portalsettings/delegation` — delegation settings of the portal. */
  async delegationSettingsGet(params: ServiceParams, options: RequestOptions = {}): Promise<PortalDelegationSettings> {
    return this.request<PortalDelegationSettings>("GET", `${SETTINGS_BASE}/delegation`, pathOf(params), {}, options);
  }

  /** `PATCH .../portalsettings/delegation` — updates the delegation settings. */
  async delegationSettingsUpdate(params: DelegationSettingsParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("PATCH", `${SETTINGS_BASE}/delegation`, pathOf(params), {}, options, params.settings);
  }

  /** `PUT .../portalsettings/delegation` — creates or updates the delegation settings. */
  async delegationSettingsCreateOrUpdate(
    params: DelegationSettingsParams,
    options: RequestOptions = {}
  ): Promise<PortalDelegationSettings> {
    return this.request<PortalDelegationSettings>(
      "PUT",
      `${SETTINGS_BASE}/delegation`,
      pathOf(params),
      {},
      options,
      params.settings
    );
  }

  /** `POST .../portalsettings/delegation/listSecrets` — validation key of the delegation settings. */
  async delegationSettingsListSecrets(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<PortalSettingValidationKeyContract> {
    return this.request<PortalSettingValidationKeyContract>(
      "POST",
      `${SETTINGS_BASE}/delegation/listSecrets`,
      pathOf(params),
      {},
      options
    );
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
    payload?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(payload);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();

        if (response.ok) {
          if (method === "HEAD") {
            return { etag: response.headers.get("ETag") } as T;
          }
          return parseBody(text, true, response.status) as T;
        }

        const parsed = parseBody(text, false, response.status);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response, this.baseDelayMs, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }
}

function pathOf(params: ServiceParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function retryDelay(response: Response, baseDelayMs: number, attempt: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
