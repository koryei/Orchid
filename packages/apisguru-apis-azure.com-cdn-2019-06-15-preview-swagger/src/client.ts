/**
 * Zero-dependency TypeScript SDK for the Azure CDN Management API
 * (`apisguru-apis-azure.com-cdn-2019-06-15-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  MAX_JSON_BYTES,
  encodePathParam,
  isBoundedJson,
  redact,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
  sanitizeQuery,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A tuple describing one operation: HTTP method, path template, operation id. */
export type OpDef = readonly [method: string, path: string, operationId: string];

/** Operation table backing {@link SDK_ENDPOINTS} and every typed SDK method. */
export const API_OPS = {
  checkNameAvailability: ["POST", "/providers/Microsoft.Cdn/checkNameAvailability", "CheckNameAvailability"],
  listEdgeNodes: ["GET", "/providers/Microsoft.Cdn/edgenodes", "EdgeNodes_List"],
  listOperations: ["GET", "/providers/Microsoft.Cdn/operations", "Operations_List"],
  checkNameAvailabilityWithSubscription: [
    "POST",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Cdn/checkNameAvailability",
    "CheckNameAvailabilityWithSubscription",
  ],
  listSubscriptionResourceUsage: [
    "POST",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Cdn/checkResourceUsage",
    "ResourceUsage_List",
  ],
  listProfiles: ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles", "Profiles_List"],
  validateProbe: ["POST", "/subscriptions/{subscriptionId}/providers/Microsoft.Cdn/validateProbe", "ValidateProbe"],
  listProfilesByResourceGroup: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles",
    "Profiles_ListByResourceGroup",
  ],
  deleteProfile: [
    "DELETE",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}",
    "Profiles_Delete",
  ],
  getProfile: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}",
    "Profiles_Get",
  ],
  updateProfile: [
    "PATCH",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}",
    "Profiles_Update",
  ],
  createProfile: [
    "PUT",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}",
    "Profiles_Create",
  ],
  listProfileResourceUsage: [
    "POST",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/checkResourceUsage",
    "Profiles_ListResourceUsage",
  ],
  listEndpoints: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints",
    "Endpoints_ListByProfile",
  ],
  deleteEndpoint: [
    "DELETE",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}",
    "Endpoints_Delete",
  ],
  getEndpoint: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}",
    "Endpoints_Get",
  ],
  updateEndpoint: [
    "PATCH",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}",
    "Endpoints_Update",
  ],
  createEndpoint: [
    "PUT",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}",
    "Endpoints_Create",
  ],
  listEndpointResourceUsage: [
    "POST",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/checkResourceUsage",
    "Endpoints_ListResourceUsage",
  ],
  listCustomDomains: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains",
    "CustomDomains_ListByEndpoint",
  ],
  deleteCustomDomain: [
    "DELETE",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}",
    "CustomDomains_Delete",
  ],
  getCustomDomain: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}",
    "CustomDomains_Get",
  ],
  createCustomDomain: [
    "PUT",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}",
    "CustomDomains_Create",
  ],
  disableCustomHttps: [
    "POST",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}/disableCustomHttps",
    "CustomDomains_DisableCustomHttps",
  ],
  enableCustomHttps: [
    "POST",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}/enableCustomHttps",
    "CustomDomains_EnableCustomHttps",
  ],
  loadContent: [
    "POST",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/load",
    "Endpoints_LoadContent",
  ],
  listOrigins: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins",
    "Origins_ListByEndpoint",
  ],
  getOrigin: [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins/{originName}",
    "Origins_Get",
  ],
  updateOrigin: [
    "PATCH",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins/{originName}",
    "Origins_Update",
  ],
  purgeContent: [
    "POST",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/purge",
    "Endpoints_PurgeContent",
  ],
  startEndpoint: [
    "POST",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/start",
    "Endpoints_Start",
  ],
  stopEndpoint: [
    "POST",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/stop",
    "Endpoints_Stop",
  ],
  validateCustomDomain: [
    "POST",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/validateCustomDomain",
    "Endpoints_ValidateCustomDomain",
  ],
  generateSsoUri: [
    "POST",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/generateSsoUri",
    "Profiles_GenerateSsoUri",
  ],
  listSupportedOptimizationTypes: [
    "POST",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/getSupportedOptimizationTypes",
    "Profiles_ListSupportedOptimizationTypes",
  ],
} as const satisfies Record<string, OpDef>;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = (
  Object.keys(API_OPS) as (keyof typeof API_OPS)[]
).map((key) => {
  const [method, path, operationId] = API_OPS[key];
  return { method, path, operationId };
});

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Loosely typed JSON object used for complex ARM resource payloads. */
export type JsonObject = Record<string, unknown>;

/** Generic ARM list envelope. */
export interface Page<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Constructor options for {@link CdnClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value (default `2019-06-15-preview`). */
  apiVersion?: string;
  /** Azure AD bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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

/** Per-call options plus query and body overrides. */
export interface CallOptions extends RequestOptions {
  query?: Record<string, QueryValue>;
  body?: unknown;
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
const DEFAULT_API_VERSION = "2019-06-15-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ALLOWED_PROTOCOLS = new Set<string>(["https:", "http:"]);
const ABSOLUTE_URL = /^[A-Za-z][A-Za-z0-9+.-]*:/;

/** CDN error payload. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Pricing tier of a CDN profile. */
export interface Sku {
  name?: string;
  type?: string;
}

/** Resource identity fields shared by ARM resources. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** CDN profile: a logical grouping of endpoints. */
export interface Profile extends Resource {
  location: string;
  tags?: Record<string, string>;
  sku?: Sku;
  properties?: JsonObject;
}

/** Tags-only payload used to update a profile. */
export interface ProfileUpdateParameters {
  tags?: Record<string, string>;
}

/** CDN endpoint inside a profile. */
export interface Endpoint extends Resource {
  location: string;
  tags?: Record<string, string>;
  properties?: JsonObject;
}

/** Endpoint update payload. */
export interface EndpointUpdateParameters {
  tags?: Record<string, string>;
  properties?: JsonObject;
}

/** Custom domain mapped to an endpoint host name. */
export interface CustomDomain extends Resource {
  properties?: JsonObject;
}

/** Custom domain creation payload. */
export interface CustomDomainParameters {
  properties?: JsonObject;
}

/** HTTPS configuration for a custom domain. */
export interface CustomDomainHttpsParameters {
  certificateSource: string;
  protocolType: string;
  minimumTlsVersion?: string;
  certificateSourceParameters?: JsonObject;
}

/** Origin of the content delivered by an endpoint. */
export interface Origin extends Resource {
  location?: string;
  properties?: JsonObject;
}

/** Origin update payload. */
export interface OriginUpdateParameters {
  properties?: JsonObject;
}

/** Quota/usage entry. */
export interface ResourceUsage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly resourceType?: string;
  readonly unit?: string;
}

/** Check-name-availability request payload. */
export interface CheckNameAvailabilityInput {
  name: string;
  type: string;
}

/** Check-name-availability response payload. */
export interface CheckNameAvailabilityOutput {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** Probe validation request payload. */
export interface ValidateProbeInput {
  probeURL: string;
}

/** Probe validation response payload. */
export interface ValidateProbeOutput {
  readonly errorCode?: string;
  readonly isValid?: boolean;
  readonly message?: string;
}

/** Custom domain validation request payload. */
export interface ValidateCustomDomainInput {
  hostName: string;
}

/** Custom domain validation response payload. */
export interface ValidateCustomDomainOutput {
  readonly customDomainValidated?: boolean;
  readonly message?: string;
  readonly reason?: string;
}

/** Content load payload. */
export interface LoadParameters {
  contentPaths: string[];
}

/** Content purge payload. */
export interface PurgeParameters {
  contentPaths: string[];
}

/** Edge node (point of presence) description. */
export interface EdgeNode extends Resource {
  properties?: JsonObject;
}

/** SSO URI response. */
export interface SsoUri {
  readonly ssoUriValue?: string;
}

/** Supported optimization types response. */
export interface SupportedOptimizationTypesListResult {
  readonly supportedOptimizationTypes?: readonly string[];
}

/** Path parameters shared by every profile-scoped operation. */
export interface ProfilePath {
  subscriptionId: string;
  resourceGroupName: string;
  profileName: string;
}

/** Path parameters shared by every endpoint-scoped operation. */
export interface EndpointPath extends ProfilePath {
  endpointName: string;
}

/** Path parameters shared by every custom-domain-scoped operation. */
export interface CustomDomainPath extends EndpointPath {
  customDomainName: string;
}

/** Path parameters shared by every origin-scoped operation. */
export interface OriginPath extends EndpointPath {
  originName: string;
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (typeof value !== "string") {
      throw new Error(`Invalid path parameter ${key}: expected a string`);
    }
    return encodePathParam(key, value);
  });
}

function serializeBody(body: unknown): string | undefined {
  if (body === undefined) {
    return undefined;
  }
  if (!isBoundedJson(body)) {
    throw new Error("Invalid request body: payload is too large or nested too deeply");
  }
  const text = JSON.stringify(sanitizeJson(body));
  if (Buffer.byteLength(text, "utf8") > MAX_JSON_BYTES) {
    throw new Error(`Invalid request body: payload exceeds ${MAX_JSON_BYTES} bytes`);
  }
  return text;
}

function assertSafeUrl(url: URL, expectedOrigin: string): void {
  if (url.origin !== expectedOrigin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("URL credentials are not allowed (SSRF blocked)");
  }
}

/**
 * Typed client for the Azure CDN Management API.
 *
 * @example
 * const client = new CdnClient({ token: process.env.AZURE_TOKEN });
 * const profiles = await client.listProfiles("subid");
 */
export class CdnClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    for (const [name, value] of Object.entries(this.headers)) {
      sanitizeHeaderName(name);
      sanitizeHeaderValue(value);
    }
    if (this.token !== undefined) {
      sanitizeHeaderValue(this.token);
    }
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Endpoint paths are always treated as relative segments of the configured
   * origin: absolute URLs, protocol-relative paths and backslash tricks are
   * rejected instead of being resolved (SSRF / origin override).
   */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const trimmed = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(trimmed);
    assertSafeUrl(baseUrl, baseUrl.origin);
    const relative = path.startsWith("/") ? path.slice(1) : path;
    if (ABSOLUTE_URL.test(relative) || relative.startsWith("/") || relative.includes("\\")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(relative, `${baseUrl.origin}${baseUrl.pathname.replace(/\/$/, "")}/`);
    assertSafeUrl(url, baseUrl.origin);
    const safeQuery = sanitizeQuery(query as Record<string, unknown>);
    for (const [key, value] of Object.entries(safeQuery)) {
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** Execute any operation of {@link API_OPS} with path/query/body overrides. */
  async request<T = JsonObject>(
    op: OpDef,
    pathParams: Record<string, string> = {},
    options: CallOptions = {}
  ): Promise<T> {
    const [method, template] = op;
    const path = fillPath(template, pathParams);
    const query: Record<string, QueryValue> = { "api-version": this.apiVersion, ...options.query };
    const url = this.buildUrl(path, query);
    const bodyText = serializeBody(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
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
          redact(`HTTP ${response.status} for ${method} ${path}`, this.token),
          response.status,
          parsed
        );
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
    throw new Error(redact(`Request failed: ${method} ${path}`, this.token));
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `POST /providers/Microsoft.Cdn/checkNameAvailability` */
  checkNameAvailability(
    body: CheckNameAvailabilityInput,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityOutput> {
    return this.request(API_OPS.checkNameAvailability, {}, { ...options, body });
  }

  /** `GET /providers/Microsoft.Cdn/edgenodes` */
  listEdgeNodes(options: RequestOptions = {}): Promise<Page<EdgeNode>> {
    return this.request(API_OPS.listEdgeNodes, {}, options);
  }

  /** `GET /providers/Microsoft.Cdn/operations` */
  listOperations(options: RequestOptions = {}): Promise<Page<JsonObject>> {
    return this.request(API_OPS.listOperations, {}, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/checkNameAvailability` */
  checkNameAvailabilityWithSubscription(
    subscriptionId: string,
    body: CheckNameAvailabilityInput,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityOutput> {
    return this.request(API_OPS.checkNameAvailabilityWithSubscription, { subscriptionId }, { ...options, body });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/checkResourceUsage` */
  listSubscriptionResourceUsage(subscriptionId: string, options: RequestOptions = {}): Promise<Page<ResourceUsage>> {
    return this.request(API_OPS.listSubscriptionResourceUsage, { subscriptionId }, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles` */
  listProfiles(subscriptionId: string, options: RequestOptions = {}): Promise<Page<Profile>> {
    return this.request(API_OPS.listProfiles, { subscriptionId }, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/validateProbe` */
  validateProbe(
    subscriptionId: string,
    body: ValidateProbeInput,
    options: RequestOptions = {}
  ): Promise<ValidateProbeOutput> {
    return this.request(API_OPS.validateProbe, { subscriptionId }, { ...options, body });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles` */
  listProfilesByResourceGroup(
    params: Omit<ProfilePath, "profileName">,
    options: RequestOptions = {}
  ): Promise<Page<Profile>> {
    return this.request(API_OPS.listProfilesByResourceGroup, { ...params }, options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}` */
  deleteProfile(params: ProfilePath, options: RequestOptions = {}): Promise<void> {
    return this.request(API_OPS.deleteProfile, { ...params }, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}` */
  getProfile(params: ProfilePath, options: RequestOptions = {}): Promise<Profile> {
    return this.request(API_OPS.getProfile, { ...params }, options);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}` */
  updateProfile(
    params: ProfilePath,
    body: ProfileUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Profile> {
    return this.request(API_OPS.updateProfile, { ...params }, { ...options, body });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}` */
  createProfile(params: ProfilePath, body: Profile, options: RequestOptions = {}): Promise<Profile> {
    return this.request(API_OPS.createProfile, { ...params }, { ...options, body });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/checkResourceUsage` */
  listProfileResourceUsage(params: ProfilePath, options: RequestOptions = {}): Promise<Page<ResourceUsage>> {
    return this.request(API_OPS.listProfileResourceUsage, { ...params }, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints` */
  listEndpoints(params: ProfilePath, options: RequestOptions = {}): Promise<Page<Endpoint>> {
    return this.request(API_OPS.listEndpoints, { ...params }, options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}` */
  deleteEndpoint(params: EndpointPath, options: RequestOptions = {}): Promise<void> {
    return this.request(API_OPS.deleteEndpoint, { ...params }, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}` */
  getEndpoint(params: EndpointPath, options: RequestOptions = {}): Promise<Endpoint> {
    return this.request(API_OPS.getEndpoint, { ...params }, options);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}` */
  updateEndpoint(
    params: EndpointPath,
    body: EndpointUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Endpoint> {
    return this.request(API_OPS.updateEndpoint, { ...params }, { ...options, body });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}` */
  createEndpoint(params: EndpointPath, body: Endpoint, options: RequestOptions = {}): Promise<Endpoint> {
    return this.request(API_OPS.createEndpoint, { ...params }, { ...options, body });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/checkResourceUsage` */
  listEndpointResourceUsage(params: EndpointPath, options: RequestOptions = {}): Promise<Page<ResourceUsage>> {
    return this.request(API_OPS.listEndpointResourceUsage, { ...params }, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains` */
  listCustomDomains(params: EndpointPath, options: RequestOptions = {}): Promise<Page<CustomDomain>> {
    return this.request(API_OPS.listCustomDomains, { ...params }, options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}` */
  deleteCustomDomain(params: CustomDomainPath, options: RequestOptions = {}): Promise<CustomDomain | void> {
    return this.request(API_OPS.deleteCustomDomain, { ...params }, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}` */
  getCustomDomain(params: CustomDomainPath, options: RequestOptions = {}): Promise<CustomDomain> {
    return this.request(API_OPS.getCustomDomain, { ...params }, options);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}` */
  createCustomDomain(
    params: CustomDomainPath,
    body: CustomDomainParameters,
    options: RequestOptions = {}
  ): Promise<CustomDomain> {
    return this.request(API_OPS.createCustomDomain, { ...params }, { ...options, body });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}/disableCustomHttps` */
  disableCustomHttps(params: CustomDomainPath, options: RequestOptions = {}): Promise<CustomDomain | void> {
    return this.request(API_OPS.disableCustomHttps, { ...params }, options);
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/customDomains/{customDomainName}/enableCustomHttps` */
  enableCustomHttps(
    params: CustomDomainPath,
    body: CustomDomainHttpsParameters,
    options: RequestOptions = {}
  ): Promise<CustomDomain | void> {
    return this.request(API_OPS.enableCustomHttps, { ...params }, { ...options, body });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/load` */
  loadContent(params: EndpointPath, body: LoadParameters, options: RequestOptions = {}): Promise<void> {
    return this.request(API_OPS.loadContent, { ...params }, { ...options, body });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins` */
  listOrigins(params: EndpointPath, options: RequestOptions = {}): Promise<Page<Origin>> {
    return this.request(API_OPS.listOrigins, { ...params }, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins/{originName}` */
  getOrigin(params: OriginPath, options: RequestOptions = {}): Promise<Origin> {
    return this.request(API_OPS.getOrigin, { ...params }, options);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/origins/{originName}` */
  updateOrigin(
    params: OriginPath,
    body: OriginUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Origin> {
    return this.request(API_OPS.updateOrigin, { ...params }, { ...options, body });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/purge` */
  purgeContent(params: EndpointPath, body: PurgeParameters, options: RequestOptions = {}): Promise<void> {
    return this.request(API_OPS.purgeContent, { ...params }, { ...options, body });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/start` */
  startEndpoint(params: EndpointPath, options: RequestOptions = {}): Promise<Endpoint> {
    return this.request(API_OPS.startEndpoint, { ...params }, options);
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/stop` */
  stopEndpoint(params: EndpointPath, options: RequestOptions = {}): Promise<Endpoint> {
    return this.request(API_OPS.stopEndpoint, { ...params }, options);
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/endpoints/{endpointName}/validateCustomDomain` */
  validateCustomDomain(
    params: EndpointPath,
    body: ValidateCustomDomainInput,
    options: RequestOptions = {}
  ): Promise<ValidateCustomDomainOutput> {
    return this.request(API_OPS.validateCustomDomain, { ...params }, { ...options, body });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/generateSsoUri` */
  generateSsoUri(params: ProfilePath, options: RequestOptions = {}): Promise<SsoUri> {
    return this.request(API_OPS.generateSsoUri, { ...params }, options);
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles/{profileName}/getSupportedOptimizationTypes` */
  listSupportedOptimizationTypes(
    params: ProfilePath,
    options: RequestOptions = {}
  ): Promise<SupportedOptimizationTypesListResult> {
    return this.request(API_OPS.listSupportedOptimizationTypes, { ...params }, options);
  }
}

/** Convenience factory mirroring `new CdnClient(options)`. */
export function createClient(options: ClientOptions = {}): CdnClient {
  return new CdnClient(options);
}
