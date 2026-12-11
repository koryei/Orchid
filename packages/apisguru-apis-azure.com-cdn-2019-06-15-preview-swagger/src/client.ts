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

/* Shared path prefixes: every template is composed from these segments. */
const S = "/subscriptions/{subscriptionId}";
const G = `${S}/resourceGroups/{resourceGroupName}`;
const P = `${G}/providers/Microsoft.Cdn/profiles/{profileName}`;
const E = `${P}/endpoints/{endpointName}`;
const C = `${E}/customDomains/{customDomainName}`;
const O = `${E}/origins/{originName}`;

/** Operation table backing {@link SDK_ENDPOINTS} and every typed SDK method. */
export const API_OPS = {
  checkNameAvailability: ["POST", "/providers/Microsoft.Cdn/checkNameAvailability", "CheckNameAvailability"],
  listEdgeNodes: ["GET", "/providers/Microsoft.Cdn/edgenodes", "EdgeNodes_List"],
  listOperations: ["GET", "/providers/Microsoft.Cdn/operations", "Operations_List"],
  checkNameAvailabilityWithSubscription: [
    "POST",
    `${S}/providers/Microsoft.Cdn/checkNameAvailability`,
    "CheckNameAvailabilityWithSubscription",
  ],
  listSubscriptionResourceUsage: ["POST", `${S}/providers/Microsoft.Cdn/checkResourceUsage`, "ResourceUsage_List"],
  listProfiles: ["GET", `${S}/providers/Microsoft.Cdn/profiles`, "Profiles_List"],
  validateProbe: ["POST", `${S}/providers/Microsoft.Cdn/validateProbe`, "ValidateProbe"],
  listProfilesByResourceGroup: ["GET", `${G}/providers/Microsoft.Cdn/profiles`, "Profiles_ListByResourceGroup"],
  deleteProfile: ["DELETE", P, "Profiles_Delete"],
  getProfile: ["GET", P, "Profiles_Get"],
  updateProfile: ["PATCH", P, "Profiles_Update"],
  createProfile: ["PUT", P, "Profiles_Create"],
  listProfileResourceUsage: ["POST", `${P}/checkResourceUsage`, "Profiles_ListResourceUsage"],
  listEndpoints: ["GET", `${P}/endpoints`, "Endpoints_ListByProfile"],
  deleteEndpoint: ["DELETE", E, "Endpoints_Delete"],
  getEndpoint: ["GET", E, "Endpoints_Get"],
  updateEndpoint: ["PATCH", E, "Endpoints_Update"],
  createEndpoint: ["PUT", E, "Endpoints_Create"],
  listEndpointResourceUsage: ["POST", `${E}/checkResourceUsage`, "Endpoints_ListResourceUsage"],
  listCustomDomains: ["GET", `${E}/customDomains`, "CustomDomains_ListByEndpoint"],
  deleteCustomDomain: ["DELETE", C, "CustomDomains_Delete"],
  getCustomDomain: ["GET", C, "CustomDomains_Get"],
  createCustomDomain: ["PUT", C, "CustomDomains_Create"],
  disableCustomHttps: ["POST", `${C}/disableCustomHttps`, "CustomDomains_DisableCustomHttps"],
  enableCustomHttps: ["POST", `${C}/enableCustomHttps`, "CustomDomains_EnableCustomHttps"],
  loadContent: ["POST", `${E}/load`, "Endpoints_LoadContent"],
  listOrigins: ["GET", `${E}/origins`, "Origins_ListByEndpoint"],
  getOrigin: ["GET", O, "Origins_Get"],
  updateOrigin: ["PATCH", O, "Origins_Update"],
  purgeContent: ["POST", `${E}/purge`, "Endpoints_PurgeContent"],
  startEndpoint: ["POST", `${E}/start`, "Endpoints_Start"],
  stopEndpoint: ["POST", `${E}/stop`, "Endpoints_Stop"],
  validateCustomDomain: ["POST", `${E}/validateCustomDomain`, "Endpoints_ValidateCustomDomain"],
  generateSsoUri: ["POST", `${P}/generateSsoUri`, "Profiles_GenerateSsoUri"],
  listSupportedOptimizationTypes: [
    "POST",
    `${P}/getSupportedOptimizationTypes`,
    "Profiles_ListSupportedOptimizationTypes",
  ],
} as const satisfies Record<string, OpDef>;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.values(API_OPS).map(
  ([method, path, operationId]) => ({ method, path, operationId })
);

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
const RETRYABLE = [429, 502, 503, 504];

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

/**
 * Typed surface of every generated operation method.
 *
 * Declared as a type-only interface and merged into {@link CdnClient}: the
 * methods themselves are bound at construction time from {@link API_OPS}, so
 * the runtime cost of the whole API surface is the operation table alone.
 */
export interface CdnApi {
  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/checkNameAvailability` */
  checkNameAvailabilityWithSubscription(
    subscriptionId: string,
    body: CheckNameAvailabilityInput,
    o?: RequestOptions
  ): Promise<CheckNameAvailabilityOutput>;
  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/checkResourceUsage` */
  listSubscriptionResourceUsage(subscriptionId: string, o?: RequestOptions): Promise<Page<ResourceUsage>>;
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles` */
  listProfiles(subscriptionId: string, o?: RequestOptions): Promise<Page<Profile>>;
  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/validateProbe` */
  validateProbe(subscriptionId: string, body: ValidateProbeInput, o?: RequestOptions): Promise<ValidateProbeOutput>;
  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles` */
  listProfilesByResourceGroup(p: Omit<ProfilePath, "profileName">, o?: RequestOptions): Promise<Page<Profile>>;
  deleteProfile(p: ProfilePath, o?: RequestOptions): Promise<void>;
  getProfile(p: ProfilePath, o?: RequestOptions): Promise<Profile>;
  updateProfile(p: ProfilePath, body: ProfileUpdateParameters, o?: RequestOptions): Promise<Profile>;
  createProfile(p: ProfilePath, body: Profile, o?: RequestOptions): Promise<Profile>;
  listProfileResourceUsage(p: ProfilePath, o?: RequestOptions): Promise<Page<ResourceUsage>>;
  listEndpoints(p: ProfilePath, o?: RequestOptions): Promise<Page<Endpoint>>;
  deleteEndpoint(p: EndpointPath, o?: RequestOptions): Promise<void>;
  getEndpoint(p: EndpointPath, o?: RequestOptions): Promise<Endpoint>;
  updateEndpoint(p: EndpointPath, body: EndpointUpdateParameters, o?: RequestOptions): Promise<Endpoint>;
  createEndpoint(p: EndpointPath, body: Endpoint, o?: RequestOptions): Promise<Endpoint>;
  listEndpointResourceUsage(p: EndpointPath, o?: RequestOptions): Promise<Page<ResourceUsage>>;
  listCustomDomains(p: EndpointPath, o?: RequestOptions): Promise<Page<CustomDomain>>;
  deleteCustomDomain(p: CustomDomainPath, o?: RequestOptions): Promise<CustomDomain | void>;
  getCustomDomain(p: CustomDomainPath, o?: RequestOptions): Promise<CustomDomain>;
  createCustomDomain(p: CustomDomainPath, body: CustomDomainParameters, o?: RequestOptions): Promise<CustomDomain>;
  disableCustomHttps(p: CustomDomainPath, o?: RequestOptions): Promise<CustomDomain | void>;
  enableCustomHttps(
    p: CustomDomainPath,
    body: CustomDomainHttpsParameters,
    o?: RequestOptions
  ): Promise<CustomDomain | void>;
  loadContent(p: EndpointPath, body: LoadParameters, o?: RequestOptions): Promise<void>;
  listOrigins(p: EndpointPath, o?: RequestOptions): Promise<Page<Origin>>;
  getOrigin(p: OriginPath, o?: RequestOptions): Promise<Origin>;
  updateOrigin(p: OriginPath, body: OriginUpdateParameters, o?: RequestOptions): Promise<Origin>;
  purgeContent(p: EndpointPath, body: PurgeParameters, o?: RequestOptions): Promise<void>;
  startEndpoint(p: EndpointPath, o?: RequestOptions): Promise<Endpoint>;
  stopEndpoint(p: EndpointPath, o?: RequestOptions): Promise<Endpoint>;
  validateCustomDomain(
    p: EndpointPath,
    body: ValidateCustomDomainInput,
    o?: RequestOptions
  ): Promise<ValidateCustomDomainOutput>;
  generateSsoUri(p: ProfilePath, o?: RequestOptions): Promise<SsoUri>;
  listSupportedOptimizationTypes(p: ProfilePath, o?: RequestOptions): Promise<SupportedOptimizationTypesListResult>;
}

type Generated = (...args: [unknown, unknown?, unknown?]) => Promise<unknown>;

/* Argument shapes of the generated methods: `subscriptionId`-first and/or body. */
const SUB_KEYS = ["listSubscriptionResourceUsage", "listProfiles"];
const SUB_BODY_KEYS = ["checkNameAvailabilityWithSubscription", "validateProbe"];
const BODY_KEYS = [
  "updateProfile",
  "createProfile",
  "updateEndpoint",
  "createEndpoint",
  "createCustomDomain",
  "enableCustomHttps",
  "loadContent",
  "updateOrigin",
  "purgeContent",
  "validateCustomDomain",
];
const EXPLICIT = ["checkNameAvailability", "listEdgeNodes", "listOperations"];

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
    if (typeof value !== "string") {
      throw new Error(`Missing path parameter: ${key}`);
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

function assertSafeUrl(url: URL): void {
  if (url.protocol !== "https:" && url.protocol !== "http:") {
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
export interface CdnClient extends CdnApi {}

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
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    for (const [name, value] of Object.entries(this.headers)) {
      sanitizeHeaderName(name);
      sanitizeHeaderValue(value);
    }
    if (options.token !== undefined) {
      sanitizeHeaderValue(options.token);
    }
    this.token = options.token;

    const api = this as unknown as Record<string, Generated>;
    for (const key of Object.keys(API_OPS) as (keyof typeof API_OPS)[]) {
      if (EXPLICIT.includes(key)) {
        continue;
      }
      const sub = SUB_KEYS.includes(key) || SUB_BODY_KEYS.includes(key);
      const body = SUB_BODY_KEYS.includes(key) || BODY_KEYS.includes(key);
      api[key] = (a, b, c) =>
        this.request(API_OPS[key], sub ? { subscriptionId: a as string } : (a as Record<string, string>), {
          ...((body ? c : b) as RequestOptions | undefined),
          body: body ? b : undefined,
        });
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
    assertSafeUrl(baseUrl);
    const relative = path.startsWith("/") ? path.slice(1) : path;
    if (relative.startsWith("/") || relative.includes("\\") || relative.includes("://")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(relative, `${baseUrl.origin}${baseUrl.pathname.replace(/\/$/, "")}/`);
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(sanitizeQuery(query))) {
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
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...options.query });
    const bodyText = serializeBody(options.body);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers(this.headers);
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${this.token}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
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
    throw new Error(redact(`Request failed: ${method} ${path}`, this.token));
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  checkNameAvailability(
    body: CheckNameAvailabilityInput,
    o?: RequestOptions
  ): Promise<CheckNameAvailabilityOutput> {
    return this.request(API_OPS.checkNameAvailability, {}, { ...o, body });
  }

  listEdgeNodes(o?: RequestOptions): Promise<Page<EdgeNode>> {
    return this.request(API_OPS.listEdgeNodes, {}, o);
  }

  listOperations(o?: RequestOptions): Promise<Page<JsonObject>> {
    return this.request(API_OPS.listOperations, {}, o);
  }
}

/** Convenience factory mirroring `new CdnClient(options)`. */
export function createClient(options: ClientOptions = {}): CdnClient {
  return new CdnClient(options);
}
