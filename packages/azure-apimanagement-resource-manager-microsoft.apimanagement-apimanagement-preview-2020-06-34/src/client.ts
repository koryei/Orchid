/**
 * Zero-dependency TypeScript SDK for the Azure API Management PortalSettings
 * API (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-34`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const SETTINGS_PATH = `${SERVICE_PATH}/portalsettings`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SETTINGS_PATH, operationId: "PortalSettings_ListByService" },
  { method: "HEAD", path: `${SETTINGS_PATH}/signin`, operationId: "SignInSettings_GetEntityTag" },
  { method: "GET", path: `${SETTINGS_PATH}/signin`, operationId: "SignInSettings_Get" },
  { method: "PATCH", path: `${SETTINGS_PATH}/signin`, operationId: "SignInSettings_Update" },
  { method: "PUT", path: `${SETTINGS_PATH}/signin`, operationId: "SignInSettings_CreateOrUpdate" },
  { method: "HEAD", path: `${SETTINGS_PATH}/signup`, operationId: "SignUpSettings_GetEntityTag" },
  { method: "GET", path: `${SETTINGS_PATH}/signup`, operationId: "SignUpSettings_Get" },
  { method: "PATCH", path: `${SETTINGS_PATH}/signup`, operationId: "SignUpSettings_Update" },
  { method: "PUT", path: `${SETTINGS_PATH}/signup`, operationId: "SignUpSettings_CreateOrUpdate" },
  { method: "HEAD", path: `${SETTINGS_PATH}/delegation`, operationId: "DelegationSettings_GetEntityTag" },
  { method: "GET", path: `${SETTINGS_PATH}/delegation`, operationId: "DelegationSettings_Get" },
  { method: "PATCH", path: `${SETTINGS_PATH}/delegation`, operationId: "DelegationSettings_Update" },
  { method: "PUT", path: `${SETTINGS_PATH}/delegation`, operationId: "DelegationSettings_CreateOrUpdate" },
  { method: "POST", path: `${SETTINGS_PATH}/delegation/listSecrets`, operationId: "DelegationSettings_ListSecrets" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters shared by every operation of this API. */
export interface ServicePathParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query parameter (defaults to `2020-06-01-preview`). */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization`. */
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

/** Entity tag returned by the `HEAD` operations. */
export interface EntityTagResult {
  readonly etag: string | null;
}

/** A single portal settings contract. */
export interface PortalSettingsContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Record<string, unknown>;
}

/** Paged collection returned by `GET .../portalsettings`. */
export interface PortalSettingsCollection {
  readonly value?: readonly PortalSettingsContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Sign-in settings of the developer portal. */
export interface PortalSigninSettings {
  readonly enabled?: boolean;
}

/** Terms of service block of the sign-up settings. */
export interface TermsOfServiceProperties {
  readonly text?: string;
  readonly enabled?: boolean;
  readonly consentRequired?: boolean;
}

/** Sign-up settings of the developer portal. */
export interface PortalSignupSettings {
  readonly enabled?: boolean;
  readonly termsOfService?: TermsOfServiceProperties;
}

/** Subscription delegation toggle. */
export interface SubscriptionDelegationSettingProperties {
  readonly enabled?: boolean;
}

/** User registration delegation toggle. */
export interface RegistrationDelegationSettingsProperties {
  readonly enabled?: boolean;
}

/** Delegation settings of the developer portal. */
export interface PortalDelegationSettings {
  readonly url?: string;
  readonly validationKey?: string;
  readonly subscriptions?: SubscriptionDelegationSettingProperties;
  readonly userRegistration?: RegistrationDelegationSettingsProperties;
}

/** Validation key of the delegation settings. */
export interface PortalSettingValidationKeyContract {
  readonly validationKey?: string;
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
const DEFAULT_API_VERSION = "2020-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface RequestConfig {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly headers?: Record<string, string | undefined>;
  readonly signal?: AbortSignal;
}

interface ResponseEnvelope<T> {
  readonly data: T;
  readonly etag: string | null;
}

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
 * Typed client for the Azure API Management PortalSettings API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const settings = await client.portalSettingsListByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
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

  /** Expand path placeholders and build a same-origin URL for a known endpoint. */
  buildUrl(path: string, pathParams: ServicePathParams, query?: Record<string, QueryValue>): URL {
    const values: Record<string, string> = {
      subscriptionId: pathParams.subscriptionId,
      resourceGroupName: pathParams.resourceGroupName,
      serviceName: pathParams.serviceName,
    };
    const expanded = path.replace(/\{([A-Za-z0-9_]+)\}/g, (match: string, key: string): string => {
      const value = values[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
    if (expanded.includes("{")) {
      throw new Error(`Unresolved path parameter in ${path}`);
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${expanded}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../portalsettings` — list every portal setting of a service. */
  async portalSettingsListByService(
    params: ServicePathParams,
    options: RequestOptions = {}
  ): Promise<PortalSettingsCollection> {
    const { data } = await this.send<PortalSettingsCollection>("GET", SETTINGS_PATH, params, {
      signal: options.signal,
    });
    return data;
  }

  /** `HEAD .../portalsettings/signin` — entity tag of the sign-in settings. */
  async signInSettingsGetEntityTag(
    params: ServicePathParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const { etag } = await this.send<void>("HEAD", `${SETTINGS_PATH}/signin`, params, {
      signal: options.signal,
    });
    return { etag };
  }

  /** `GET .../portalsettings/signin` — sign-in settings. */
  async signInSettingsGet(params: ServicePathParams, options: RequestOptions = {}): Promise<PortalSigninSettings> {
    const { data } = await this.send<PortalSigninSettings>("GET", `${SETTINGS_PATH}/signin`, params, {
      signal: options.signal,
    });
    return data;
  }

  /** `PATCH .../portalsettings/signin` — update sign-in settings. */
  async signInSettingsUpdate(
    params: ServicePathParams & { readonly ifMatch: string },
    body: PortalSigninSettings,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<void>("PATCH", `${SETTINGS_PATH}/signin`, params, {
      body,
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
  }

  /** `PUT .../portalsettings/signin` — create or update sign-in settings. */
  async signInSettingsCreateOrUpdate(
    params: ServicePathParams & { readonly ifMatch?: string },
    body: PortalSigninSettings,
    options: RequestOptions = {}
  ): Promise<PortalSigninSettings> {
    const { data } = await this.send<PortalSigninSettings>("PUT", `${SETTINGS_PATH}/signin`, params, {
      body,
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
    return data;
  }

  /** `HEAD .../portalsettings/signup` — entity tag of the sign-up settings. */
  async signUpSettingsGetEntityTag(
    params: ServicePathParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const { etag } = await this.send<void>("HEAD", `${SETTINGS_PATH}/signup`, params, {
      signal: options.signal,
    });
    return { etag };
  }

  /** `GET .../portalsettings/signup` — sign-up settings. */
  async signUpSettingsGet(params: ServicePathParams, options: RequestOptions = {}): Promise<PortalSignupSettings> {
    const { data } = await this.send<PortalSignupSettings>("GET", `${SETTINGS_PATH}/signup`, params, {
      signal: options.signal,
    });
    return data;
  }

  /** `PATCH .../portalsettings/signup` — update sign-up settings. */
  async signUpSettingsUpdate(
    params: ServicePathParams & { readonly ifMatch: string },
    body: PortalSignupSettings,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<void>("PATCH", `${SETTINGS_PATH}/signup`, params, {
      body,
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
  }

  /** `PUT .../portalsettings/signup` — create or update sign-up settings. */
  async signUpSettingsCreateOrUpdate(
    params: ServicePathParams & { readonly ifMatch?: string },
    body: PortalSignupSettings,
    options: RequestOptions = {}
  ): Promise<PortalSignupSettings> {
    const { data } = await this.send<PortalSignupSettings>("PUT", `${SETTINGS_PATH}/signup`, params, {
      body,
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
    return data;
  }

  /** `HEAD .../portalsettings/delegation` — entity tag of the delegation settings. */
  async delegationSettingsGetEntityTag(
    params: ServicePathParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const { etag } = await this.send<void>("HEAD", `${SETTINGS_PATH}/delegation`, params, {
      signal: options.signal,
    });
    return { etag };
  }

  /** `GET .../portalsettings/delegation` — delegation settings. */
  async delegationSettingsGet(
    params: ServicePathParams,
    options: RequestOptions = {}
  ): Promise<PortalDelegationSettings> {
    const { data } = await this.send<PortalDelegationSettings>("GET", `${SETTINGS_PATH}/delegation`, params, {
      signal: options.signal,
    });
    return data;
  }

  /** `PATCH .../portalsettings/delegation` — update delegation settings. */
  async delegationSettingsUpdate(
    params: ServicePathParams & { readonly ifMatch: string },
    body: PortalDelegationSettings,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<void>("PATCH", `${SETTINGS_PATH}/delegation`, params, {
      body,
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
  }

  /** `PUT .../portalsettings/delegation` — create or update delegation settings. */
  async delegationSettingsCreateOrUpdate(
    params: ServicePathParams & { readonly ifMatch?: string },
    body: PortalDelegationSettings,
    options: RequestOptions = {}
  ): Promise<PortalDelegationSettings> {
    const { data } = await this.send<PortalDelegationSettings>("PUT", `${SETTINGS_PATH}/delegation`, params, {
      body,
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
    return data;
  }

  /** `POST .../portalsettings/delegation/listSecrets` — validation key of the delegation settings. */
  async delegationSettingsListSecrets(
    params: ServicePathParams,
    options: RequestOptions = {}
  ): Promise<PortalSettingValidationKeyContract> {
    const { data } = await this.send<PortalSettingValidationKeyContract>(
      "POST",
      `${SETTINGS_PATH}/delegation/listSecrets`,
      params,
      { signal: options.signal }
    );
    return data;
  }

  private async send<T>(
    method: string,
    path: string,
    pathParams: ServicePathParams,
    config: RequestConfig
  ): Promise<ResponseEnvelope<T>> {
    const url = this.buildUrl(path, pathParams, config.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      config.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(config.headers ?? {})) {
          if (value !== undefined && value.length > 0) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (config.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(config.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { data: parsed as T, etag: response.headers.get("ETag") };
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
        config.signal?.removeEventListener("abort", forwardAbort);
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
