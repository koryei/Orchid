/**
 * Zero-dependency TypeScript SDK for the Azure CDN Management API
 * (`apisguru-apis-azure.com-cdn-2019-12-31-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}`;
const PROVIDER = `${RESOURCE_GROUP}/providers/Microsoft.Cdn`;
const PROFILES = `${PROVIDER}/profiles`;
const PROFILE = `${PROFILES}/{profileName}`;
const ENDPOINT = `${PROFILE}/endpoints/{endpointName}`;
const CUSTOM_DOMAIN = `${ENDPOINT}/customDomains/{customDomainName}`;
const ORIGIN_GROUP = `${ENDPOINT}/originGroups/{originGroupName}`;
const ORIGIN = `${ENDPOINT}/origins/{originName}`;
const ROOT_PROVIDER = "/providers/Microsoft.Cdn";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: `${ROOT_PROVIDER}/checkNameAvailability`, operationId: "CheckNameAvailability" },
  { method: "GET", path: `${ROOT_PROVIDER}/edgenodes`, operationId: "EdgeNodes_List" },
  { method: "GET", path: `${ROOT_PROVIDER}/operations`, operationId: "Operations_List" },
  {
    method: "POST",
    path: `${SUBSCRIPTION}/providers/Microsoft.Cdn/checkNameAvailability`,
    operationId: "CheckNameAvailabilityWithSubscription",
  },
  {
    method: "POST",
    path: `${SUBSCRIPTION}/providers/Microsoft.Cdn/checkResourceUsage`,
    operationId: "ResourceUsage_List",
  },
  { method: "GET", path: `${SUBSCRIPTION}/providers/Microsoft.Cdn/profiles`, operationId: "Profiles_List" },
  {
    method: "POST",
    path: `${SUBSCRIPTION}/providers/Microsoft.Cdn/validateProbe`,
    operationId: "ValidateProbe",
  },
  { method: "GET", path: PROFILES, operationId: "Profiles_ListByResourceGroup" },
  { method: "DELETE", path: PROFILE, operationId: "Profiles_Delete" },
  { method: "GET", path: PROFILE, operationId: "Profiles_Get" },
  { method: "PATCH", path: PROFILE, operationId: "Profiles_Update" },
  { method: "PUT", path: PROFILE, operationId: "Profiles_Create" },
  { method: "POST", path: `${PROFILE}/checkResourceUsage`, operationId: "Profiles_ListResourceUsage" },
  { method: "GET", path: `${PROFILE}/endpoints`, operationId: "Endpoints_ListByProfile" },
  { method: "DELETE", path: ENDPOINT, operationId: "Endpoints_Delete" },
  { method: "GET", path: ENDPOINT, operationId: "Endpoints_Get" },
  { method: "PATCH", path: ENDPOINT, operationId: "Endpoints_Update" },
  { method: "PUT", path: ENDPOINT, operationId: "Endpoints_Create" },
  { method: "POST", path: `${ENDPOINT}/checkResourceUsage`, operationId: "Endpoints_ListResourceUsage" },
  { method: "GET", path: `${ENDPOINT}/customDomains`, operationId: "CustomDomains_ListByEndpoint" },
  { method: "DELETE", path: CUSTOM_DOMAIN, operationId: "CustomDomains_Delete" },
  { method: "GET", path: CUSTOM_DOMAIN, operationId: "CustomDomains_Get" },
  { method: "PUT", path: CUSTOM_DOMAIN, operationId: "CustomDomains_Create" },
  { method: "POST", path: `${CUSTOM_DOMAIN}/disableCustomHttps`, operationId: "CustomDomains_DisableCustomHttps" },
  { method: "POST", path: `${CUSTOM_DOMAIN}/enableCustomHttps`, operationId: "CustomDomains_EnableCustomHttps" },
  { method: "POST", path: `${ENDPOINT}/load`, operationId: "Endpoints_LoadContent" },
  { method: "GET", path: `${ENDPOINT}/originGroups`, operationId: "OriginGroups_ListByEndpoint" },
  { method: "DELETE", path: ORIGIN_GROUP, operationId: "OriginGroups_Delete" },
  { method: "GET", path: ORIGIN_GROUP, operationId: "OriginGroups_Get" },
  { method: "PATCH", path: ORIGIN_GROUP, operationId: "OriginGroups_Update" },
  { method: "PUT", path: ORIGIN_GROUP, operationId: "OriginGroups_Create" },
  { method: "GET", path: `${ENDPOINT}/origins`, operationId: "Origins_ListByEndpoint" },
  { method: "DELETE", path: ORIGIN, operationId: "Origins_Delete" },
  { method: "GET", path: ORIGIN, operationId: "Origins_Get" },
  { method: "PATCH", path: ORIGIN, operationId: "Origins_Update" },
  { method: "PUT", path: ORIGIN, operationId: "Origins_Create" },
  { method: "POST", path: `${ENDPOINT}/purge`, operationId: "Endpoints_PurgeContent" },
  { method: "POST", path: `${ENDPOINT}/start`, operationId: "Endpoints_Start" },
  { method: "POST", path: `${ENDPOINT}/stop`, operationId: "Endpoints_Stop" },
  { method: "POST", path: `${ENDPOINT}/validateCustomDomain`, operationId: "Endpoints_ValidateCustomDomain" },
  { method: "POST", path: `${PROFILE}/generateSsoUri`, operationId: "Profiles_GenerateSsoUri" },
  {
    method: "POST",
    path: `${PROFILE}/getSupportedOptimizationTypes`,
    operationId: "Profiles_ListSupportedOptimizationTypes",
  },
];

const ENDPOINTS_BY_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters shared by every subscription-scoped operation. */
export type SubscriptionPath = { subscriptionId: string };

/** Path parameters shared by every resource-group-scoped operation. */
export type ResourceGroupPath = SubscriptionPath & { resourceGroupName: string };

/** Path parameters identifying a CDN profile. */
export type ProfilePath = ResourceGroupPath & { profileName: string };

/** Path parameters identifying a CDN endpoint. */
export type EndpointPath = ProfilePath & { endpointName: string };

/** Path parameters identifying a custom domain. */
export type CustomDomainPath = EndpointPath & { customDomainName: string };

/** Path parameters identifying an origin group. */
export type OriginGroupPath = EndpointPath & { originGroupName: string };

/** Path parameters identifying an origin. */
export type OriginPath = EndpointPath & { originName: string };

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  query?: Record<string, QueryValue>;
}

/** Output of the check name availability operations. */
export interface CheckNameAvailabilityOutput {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** Output of the validate probe operation. */
export interface ValidateProbeOutput {
  readonly errorCode?: string;
  readonly isValid?: boolean;
  readonly message?: string;
}

/** Output of the validate custom domain operation. */
export interface ValidateCustomDomainOutput {
  readonly customDomainValidated?: boolean;
  readonly message?: string;
  readonly reason?: string;
}

/** Supplemental portal SSO URI. */
export interface SsoUri {
  readonly ssoUriValue?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure AD access token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** `api-version` query value (default `2019-12-31`). */
  apiVersion?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-12-31";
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
 * Typed client for the Azure CDN Management API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const profile = await client.profilesGet({ subscriptionId, resourceGroupName, profileName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Resolve a path template such as `/subscriptions/{subscriptionId}` against caller values. */
  static resolvePath(template: string, params: Record<string, string> = {}): string {
    return template.replace(/\{(\w+)\}/g, (placeholder, name: string) => {
      const value = params[name];
      if (typeof value !== "string" || value.length === 0) {
        throw new Error(`Missing path parameter "${name}" for ${placeholder}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** Execute any operation of {@link SDK_ENDPOINTS} by its `operationId`. */
  async call<T = unknown>(
    operationId: string,
    path: Record<string, string> = {},
    options: RequestOptions & { body?: unknown } = {}
  ): Promise<T> {
    const endpoint = ENDPOINTS_BY_ID.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(endpoint.method, OrchidClient.resolvePath(endpoint.path, path), options, options.body);
  }

  /** `POST /providers/Microsoft.Cdn/checkNameAvailability` */
  checkNameAvailability(body: unknown, options?: RequestOptions): Promise<CheckNameAvailabilityOutput> {
    return this.call("CheckNameAvailability", {}, { ...options, body });
  }

  /** `GET /providers/Microsoft.Cdn/edgenodes` */
  edgeNodesList(options?: RequestOptions): Promise<unknown> {
    return this.call("EdgeNodes_List", {}, options);
  }

  /** `GET /providers/Microsoft.Cdn/operations` */
  operationsList(options?: RequestOptions): Promise<unknown> {
    return this.call("Operations_List", {}, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/checkNameAvailability` */
  checkNameAvailabilityWithSubscription(
    path: SubscriptionPath,
    body: unknown,
    options?: RequestOptions
  ): Promise<CheckNameAvailabilityOutput> {
    return this.call("CheckNameAvailabilityWithSubscription", path, { ...options, body });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/checkResourceUsage` */
  resourceUsageList(path: SubscriptionPath, options?: RequestOptions): Promise<unknown> {
    return this.call("ResourceUsage_List", path, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles` */
  profilesList(path: SubscriptionPath, options?: RequestOptions): Promise<unknown> {
    return this.call("Profiles_List", path, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/validateProbe` */
  validateProbe(path: SubscriptionPath, body: unknown, options?: RequestOptions): Promise<ValidateProbeOutput> {
    return this.call("ValidateProbe", path, { ...options, body });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles` */
  profilesListByResourceGroup(path: ResourceGroupPath, options?: RequestOptions): Promise<unknown> {
    return this.call("Profiles_ListByResourceGroup", path, options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}` */
  profilesDelete(path: ProfilePath, options?: RequestOptions): Promise<unknown> {
    return this.call("Profiles_Delete", path, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}` */
  profilesGet(path: ProfilePath, options?: RequestOptions): Promise<unknown> {
    return this.call("Profiles_Get", path, options);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}` */
  profilesUpdate(path: ProfilePath, body: unknown, options?: RequestOptions): Promise<unknown> {
    return this.call("Profiles_Update", path, { ...options, body });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}` */
  profilesCreate(path: ProfilePath, body: unknown, options?: RequestOptions): Promise<unknown> {
    return this.call("Profiles_Create", path, { ...options, body });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/checkResourceUsage` */
  profilesListResourceUsage(path: ProfilePath, options?: RequestOptions): Promise<unknown> {
    return this.call("Profiles_ListResourceUsage", path, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints` */
  endpointsListByProfile(path: ProfilePath, options?: RequestOptions): Promise<unknown> {
    return this.call("Endpoints_ListByProfile", path, options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}` */
  endpointsDelete(path: EndpointPath, options?: RequestOptions): Promise<unknown> {
    return this.call("Endpoints_Delete", path, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}` */
  endpointsGet(path: EndpointPath, options?: RequestOptions): Promise<unknown> {
    return this.call("Endpoints_Get", path, options);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}` */
  endpointsUpdate(path: EndpointPath, body: unknown, options?: RequestOptions): Promise<unknown> {
    return this.call("Endpoints_Update", path, { ...options, body });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}` */
  endpointsCreate(path: EndpointPath, body: unknown, options?: RequestOptions): Promise<unknown> {
    return this.call("Endpoints_Create", path, { ...options, body });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/checkResourceUsage` */
  endpointsListResourceUsage(path: EndpointPath, options?: RequestOptions): Promise<unknown> {
    return this.call("Endpoints_ListResourceUsage", path, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains` */
  customDomainsListByEndpoint(path: EndpointPath, options?: RequestOptions): Promise<unknown> {
    return this.call("CustomDomains_ListByEndpoint", path, options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}` */
  customDomainsDelete(path: CustomDomainPath, options?: RequestOptions): Promise<unknown> {
    return this.call("CustomDomains_Delete", path, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}` */
  customDomainsGet(path: CustomDomainPath, options?: RequestOptions): Promise<unknown> {
    return this.call("CustomDomains_Get", path, options);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}` */
  customDomainsCreate(path: CustomDomainPath, body: unknown, options?: RequestOptions): Promise<unknown> {
    return this.call("CustomDomains_Create", path, { ...options, body });
  }

  /** `POST .../customDomains/{customDomainName}/disableCustomHttps` */
  customDomainsDisableCustomHttps(path: CustomDomainPath, options?: RequestOptions): Promise<unknown> {
    return this.call("CustomDomains_DisableCustomHttps", path, options);
  }

  /** `POST .../customDomains/{customDomainName}/enableCustomHttps` */
  customDomainsEnableCustomHttps(
    path: CustomDomainPath,
    body?: unknown,
    options?: RequestOptions
  ): Promise<unknown> {
    return this.call("CustomDomains_EnableCustomHttps", path, { ...options, body });
  }

  /** `POST .../endpoints/{endpointName}/load` */
  endpointsLoadContent(path: EndpointPath, body: unknown, options?: RequestOptions): Promise<unknown> {
    return this.call("Endpoints_LoadContent", path, { ...options, body });
  }

  /** `GET .../endpoints/{endpointName}/originGroups` */
  originGroupsListByEndpoint(path: EndpointPath, options?: RequestOptions): Promise<unknown> {
    return this.call("OriginGroups_ListByEndpoint", path, options);
  }

  /** `DELETE .../originGroups/{originGroupName}` */
  originGroupsDelete(path: OriginGroupPath, options?: RequestOptions): Promise<unknown> {
    return this.call("OriginGroups_Delete", path, options);
  }

  /** `GET .../originGroups/{originGroupName}` */
  originGroupsGet(path: OriginGroupPath, options?: RequestOptions): Promise<unknown> {
    return this.call("OriginGroups_Get", path, options);
  }

  /** `PATCH .../originGroups/{originGroupName}` */
  originGroupsUpdate(path: OriginGroupPath, body: unknown, options?: RequestOptions): Promise<unknown> {
    return this.call("OriginGroups_Update", path, { ...options, body });
  }

  /** `PUT .../originGroups/{originGroupName}` */
  originGroupsCreate(path: OriginGroupPath, body: unknown, options?: RequestOptions): Promise<unknown> {
    return this.call("OriginGroups_Create", path, { ...options, body });
  }

  /** `GET .../endpoints/{endpointName}/origins` */
  originsListByEndpoint(path: EndpointPath, options?: RequestOptions): Promise<unknown> {
    return this.call("Origins_ListByEndpoint", path, options);
  }

  /** `DELETE .../origins/{originName}` */
  originsDelete(path: OriginPath, options?: RequestOptions): Promise<unknown> {
    return this.call("Origins_Delete", path, options);
  }

  /** `GET .../origins/{originName}` */
  originsGet(path: OriginPath, options?: RequestOptions): Promise<unknown> {
    return this.call("Origins_Get", path, options);
  }

  /** `PATCH .../origins/{originName}` */
  originsUpdate(path: OriginPath, body: unknown, options?: RequestOptions): Promise<unknown> {
    return this.call("Origins_Update", path, { ...options, body });
  }

  /** `PUT .../origins/{originName}` */
  originsCreate(path: OriginPath, body: unknown, options?: RequestOptions): Promise<unknown> {
    return this.call("Origins_Create", path, { ...options, body });
  }

  /** `POST .../endpoints/{endpointName}/purge` */
  endpointsPurgeContent(path: EndpointPath, body: unknown, options?: RequestOptions): Promise<unknown> {
    return this.call("Endpoints_PurgeContent", path, { ...options, body });
  }

  /** `POST .../endpoints/{endpointName}/start` */
  endpointsStart(path: EndpointPath, options?: RequestOptions): Promise<unknown> {
    return this.call("Endpoints_Start", path, options);
  }

  /** `POST .../endpoints/{endpointName}/stop` */
  endpointsStop(path: EndpointPath, options?: RequestOptions): Promise<unknown> {
    return this.call("Endpoints_Stop", path, options);
  }

  /** `POST .../endpoints/{endpointName}/validateCustomDomain` */
  endpointsValidateCustomDomain(
    path: EndpointPath,
    body: unknown,
    options?: RequestOptions
  ): Promise<ValidateCustomDomainOutput> {
    return this.call("Endpoints_ValidateCustomDomain", path, { ...options, body });
  }

  /** `POST .../profiles/{profileName}/generateSsoUri` */
  profilesGenerateSsoUri(path: ProfilePath, options?: RequestOptions): Promise<SsoUri> {
    return this.call("Profiles_GenerateSsoUri", path, options);
  }

  /** `POST .../profiles/{profileName}/getSupportedOptimizationTypes` */
  profilesListSupportedOptimizationTypes(path: ProfilePath, options?: RequestOptions): Promise<unknown> {
    return this.call("Profiles_ListSupportedOptimizationTypes", path, options);
  }

  private async request<T>(
    method: string,
    path: string,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, options.query);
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
        if (this.token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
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
        options.signal?.removeEventListener("abort", forwardAbort);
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
