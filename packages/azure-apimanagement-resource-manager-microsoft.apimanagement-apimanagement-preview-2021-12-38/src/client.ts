/**
 * Zero-dependency TypeScript SDK for the Azure API Management developer-portal
 * settings service
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-38`).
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
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SERVICE_BASE, operationId: "PortalSettings_ListByService" },
  { method: "HEAD", path: `${SERVICE_BASE}/signin`, operationId: "SignInSettings_GetEntityTag" },
  { method: "GET", path: `${SERVICE_BASE}/signin`, operationId: "SignInSettings_Get" },
  { method: "PATCH", path: `${SERVICE_BASE}/signin`, operationId: "SignInSettings_Update" },
  { method: "PUT", path: `${SERVICE_BASE}/signin`, operationId: "SignInSettings_CreateOrUpdate" },
  { method: "HEAD", path: `${SERVICE_BASE}/signup`, operationId: "SignUpSettings_GetEntityTag" },
  { method: "GET", path: `${SERVICE_BASE}/signup`, operationId: "SignUpSettings_Get" },
  { method: "PATCH", path: `${SERVICE_BASE}/signup`, operationId: "SignUpSettings_Update" },
  { method: "PUT", path: `${SERVICE_BASE}/signup`, operationId: "SignUpSettings_CreateOrUpdate" },
  { method: "HEAD", path: `${SERVICE_BASE}/delegation`, operationId: "DelegationSettings_GetEntityTag" },
  { method: "GET", path: `${SERVICE_BASE}/delegation`, operationId: "DelegationSettings_Get" },
  { method: "PATCH", path: `${SERVICE_BASE}/delegation`, operationId: "DelegationSettings_Update" },
  { method: "PUT", path: `${SERVICE_BASE}/delegation`, operationId: "DelegationSettings_CreateOrUpdate" },
  { method: "POST", path: `${SERVICE_BASE}/delegation/listSecrets`, operationId: "DelegationSettings_ListSecrets" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Terms of service agreement shown on the sign-up page. */
export interface TermsOfServiceProperties {
  readonly text?: string;
  readonly enabled?: boolean;
}

/** Sign-in page settings. */
export interface PortalSigninSettings {
  readonly properties?: {
    readonly enabled?: boolean;
  };
}

/** Sign-up page settings. */
export interface PortalSignupSettings {
  readonly properties?: {
    readonly enabled?: boolean;
    readonly termsOfService?: TermsOfServiceProperties;
  };
}

/** Delegation (OAuth redirect) settings. */
export interface PortalDelegationSettings {
  readonly properties?: {
    readonly url?: string;
    readonly validationKey?: string;
    readonly subscriptions?: { readonly enabled?: boolean };
    readonly userRegistration?: {
      readonly enabled?: boolean;
      readonly termsOfService?: TermsOfServiceProperties;
    };
  };
}

/** One portal settings entry returned by the collection endpoint. */
export interface PortalSettingsContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly url?: string;
    readonly validationKey?: string;
    readonly subscriptions?: { readonly enabled?: boolean };
    readonly delegation?: { readonly enabled?: boolean };
    readonly signIn?: { readonly enabled?: boolean };
    readonly signUp?: {
      readonly enabled?: boolean;
      readonly termsOfService?: TermsOfServiceProperties;
    };
  };
}

/** Collection of portal settings entries. */
export interface PortalSettingsCollection {
  readonly value?: readonly PortalSettingsContract[];
  readonly nextLink?: string;
}

/** Validation key of the delegation settings. */
export interface PortalSettingValidationKeyContract {
  readonly validationKey?: string;
}

/** Result of an `HEAD` request: the opaque entity tag only. */
export interface EntityTagResult {
  readonly etag?: string;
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
  signal?: AbortSignal;
  apiVersion?: string;
  /** `If-Match` header value for conditional writes. */
  ifMatch?: string;
}

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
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
const DEFAULT_API_VERSION = "2021-12-01-preview";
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
 * Typed client for the Azure API Management developer-portal settings service.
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
    return this.request<PortalSettingsCollection>("GET", SERVICE_BASE, params, {}, undefined, options);
  }

  /** `HEAD .../portalsettings/signin` — entity state (Etag) of the sign-in settings. */
  async signInSettingsGetEntityTag(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    return this.head(`${SERVICE_BASE}/signin`, params, options);
  }

  /** `GET .../portalsettings/signin` — sign-in settings of the developer portal. */
  async signInSettingsGet(params: ServiceParams, options: RequestOptions = {}): Promise<PortalSigninSettings> {
    return this.request<PortalSigninSettings>("GET", `${SERVICE_BASE}/signin`, params, {}, undefined, options);
  }

  /** `PATCH .../portalsettings/signin` — updates the sign-in settings. */
  async signInSettingsUpdate(
    params: ServiceParams,
    body: PortalSigninSettings,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("PATCH", `${SERVICE_BASE}/signin`, params, {}, body, options);
  }

  /** `PUT .../portalsettings/signin` — creates or updates the sign-in settings. */
  async signInSettingsCreateOrUpdate(
    params: ServiceParams,
    body: PortalSigninSettings,
    options: RequestOptions = {}
  ): Promise<PortalSigninSettings> {
    return this.request<PortalSigninSettings>("PUT", `${SERVICE_BASE}/signin`, params, {}, body, options);
  }

  /** `HEAD .../portalsettings/signup` — entity state (Etag) of the sign-up settings. */
  async signUpSettingsGetEntityTag(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    return this.head(`${SERVICE_BASE}/signup`, params, options);
  }

  /** `GET .../portalsettings/signup` — sign-up settings of the developer portal. */
  async signUpSettingsGet(params: ServiceParams, options: RequestOptions = {}): Promise<PortalSignupSettings> {
    return this.request<PortalSignupSettings>("GET", `${SERVICE_BASE}/signup`, params, {}, undefined, options);
  }

  /** `PATCH .../portalsettings/signup` — updates the sign-up settings. */
  async signUpSettingsUpdate(
    params: ServiceParams,
    body: PortalSignupSettings,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("PATCH", `${SERVICE_BASE}/signup`, params, {}, body, options);
  }

  /** `PUT .../portalsettings/signup` — creates or updates the sign-up settings. */
  async signUpSettingsCreateOrUpdate(
    params: ServiceParams,
    body: PortalSignupSettings,
    options: RequestOptions = {}
  ): Promise<PortalSignupSettings> {
    return this.request<PortalSignupSettings>("PUT", `${SERVICE_BASE}/signup`, params, {}, body, options);
  }

  /** `HEAD .../portalsettings/delegation` — entity state (Etag) of the delegation settings. */
  async delegationSettingsGetEntityTag(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    return this.head(`${SERVICE_BASE}/delegation`, params, options);
  }

  /** `GET .../portalsettings/delegation` — delegation settings of the developer portal. */
  async delegationSettingsGet(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<PortalDelegationSettings> {
    return this.request<PortalDelegationSettings>(
      "GET",
      `${SERVICE_BASE}/delegation`,
      params,
      {},
      undefined,
      options
    );
  }

  /** `PATCH .../portalsettings/delegation` — updates the delegation settings. */
  async delegationSettingsUpdate(
    params: ServiceParams,
    body: PortalDelegationSettings,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("PATCH", `${SERVICE_BASE}/delegation`, params, {}, body, options);
  }

  /** `PUT .../portalsettings/delegation` — creates or updates the delegation settings. */
  async delegationSettingsCreateOrUpdate(
    params: ServiceParams,
    body: PortalDelegationSettings,
    options: RequestOptions = {}
  ): Promise<PortalDelegationSettings> {
    return this.request<PortalDelegationSettings>(
      "PUT",
      `${SERVICE_BASE}/delegation`,
      params,
      {},
      body,
      options
    );
  }

  /** `POST .../portalsettings/delegation/listSecrets` — secret validation key of the delegation settings. */
  async delegationSettingsListSecrets(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<PortalSettingValidationKeyContract> {
    return this.request<PortalSettingValidationKeyContract>(
      "POST",
      `${SERVICE_BASE}/delegation/listSecrets`,
      params,
      {},
      undefined,
      options
    );
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private pathParams(params: ServiceParams): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private async head(
    pathTemplate: string,
    params: ServiceParams,
    options: RequestOptions
  ): Promise<EntityTagResult> {
    const response = await this.send("HEAD", pathTemplate, params, options, undefined);
    const etag = response.headers.get("ETag");
    return etag === null ? {} : { etag };
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    params: ServiceParams,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, pathTemplate, params, options, body, query);
    const text = method === "HEAD" ? "" : await response.text();
    return parseBody(text, true, response.status) as T;
  }

  private async send(
    method: string,
    pathTemplate: string,
    params: ServiceParams,
    options: RequestOptions,
    body: unknown,
    query: Record<string, QueryValue> = {}
  ): Promise<Response> {
    const url = this.buildUrl(pathTemplate, this.pathParams(params), {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });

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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);

        if (response.ok) {
          return response;
        }
        const text = method === "HEAD" ? "" : await response.text();
        const parsed = parseBody(text, false, response.status);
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
