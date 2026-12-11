/**
 * Zero-dependency TypeScript SDK for the Azure CDN Management API
 * (`apisguru-apis-azure.com-cdn-2015-06-01-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`. No runtime npm dependency is required.
 */
import {
  CONTROL_CHARACTER,
  FORBIDDEN_KEYS,
  assertSafeJson,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "./redact";

export {
  CONTROL_CHARACTER,
  FORBIDDEN_KEYS,
  MAX_JSON_DEPTH,
  assertSafeJson,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "./redact";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/* ------------------------------------------------------------------ */
/* Path templates (identical to the OpenAPI document)                  */
/* ------------------------------------------------------------------ */

const CHECK_NAME_AVAILABILITY_PATH = "/providers/Microsoft.Cdn/checkNameAvailability";
const OPERATIONS_PATH = "/providers/Microsoft.Cdn/operations";
const SUBSCRIPTION_PROFILES_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles";
const PROFILES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles";
const PROFILE_PATH = `${PROFILES_PATH}/{profileName}`;
const ENDPOINTS_PATH = `${PROFILE_PATH}/endpoints`;
const ENDPOINT_PATH = `${ENDPOINTS_PATH}/{endpointName}`;
const CUSTOM_DOMAINS_PATH = `${ENDPOINT_PATH}/customDomains`;
const CUSTOM_DOMAIN_PATH = `${CUSTOM_DOMAINS_PATH}/{customDomainName}`;
const ORIGINS_PATH = `${ENDPOINT_PATH}/origins`;
const ORIGIN_PATH = `${ORIGINS_PATH}/{originName}`;
const LOAD_PATH = `${ENDPOINT_PATH}/load`;
const PURGE_PATH = `${ENDPOINT_PATH}/purge`;
const START_PATH = `${ENDPOINT_PATH}/start`;
const STOP_PATH = `${ENDPOINT_PATH}/stop`;
const VALIDATE_CUSTOM_DOMAIN_PATH = `${ENDPOINT_PATH}/validateCustomDomain`;
const GENERATE_SSO_URI_PATH = `${PROFILE_PATH}/generateSsoUri`;

/** 100% of the operations defined in the OpenAPI document (29 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: CHECK_NAME_AVAILABILITY_PATH,
    operationId: "NameAvailability_CheckNameAvailability",
  },
  { method: "GET", path: OPERATIONS_PATH, operationId: "Operations_List" },
  {
    method: "GET",
    path: SUBSCRIPTION_PROFILES_PATH,
    operationId: "Profiles_ListBySubscriptionId",
  },
  { method: "GET", path: PROFILES_PATH, operationId: "Profiles_ListByResourceGroup" },
  { method: "DELETE", path: PROFILE_PATH, operationId: "Profiles_DeleteIfExists" },
  { method: "GET", path: PROFILE_PATH, operationId: "Profiles_Get" },
  { method: "PATCH", path: PROFILE_PATH, operationId: "Profiles_Update" },
  { method: "PUT", path: PROFILE_PATH, operationId: "Profiles_Create" },
  { method: "GET", path: ENDPOINTS_PATH, operationId: "Endpoints_ListByProfile" },
  { method: "DELETE", path: ENDPOINT_PATH, operationId: "Endpoints_DeleteIfExists" },
  { method: "GET", path: ENDPOINT_PATH, operationId: "Endpoints_Get" },
  { method: "PATCH", path: ENDPOINT_PATH, operationId: "Endpoints_Update" },
  { method: "PUT", path: ENDPOINT_PATH, operationId: "Endpoints_Create" },
  { method: "GET", path: CUSTOM_DOMAINS_PATH, operationId: "CustomDomains_ListByEndpoint" },
  { method: "DELETE", path: CUSTOM_DOMAIN_PATH, operationId: "CustomDomains_DeleteIfExists" },
  { method: "GET", path: CUSTOM_DOMAIN_PATH, operationId: "CustomDomains_Get" },
  { method: "PATCH", path: CUSTOM_DOMAIN_PATH, operationId: "CustomDomains_Update" },
  { method: "PUT", path: CUSTOM_DOMAIN_PATH, operationId: "CustomDomains_Create" },
  { method: "POST", path: LOAD_PATH, operationId: "Endpoints_LoadContent" },
  { method: "GET", path: ORIGINS_PATH, operationId: "Origins_ListByEndpoint" },
  { method: "DELETE", path: ORIGIN_PATH, operationId: "Origins_DeleteIfExists" },
  { method: "GET", path: ORIGIN_PATH, operationId: "Origins_Get" },
  { method: "PATCH", path: ORIGIN_PATH, operationId: "Origins_Update" },
  { method: "PUT", path: ORIGIN_PATH, operationId: "Origins_Create" },
  { method: "POST", path: PURGE_PATH, operationId: "Endpoints_PurgeContent" },
  { method: "POST", path: START_PATH, operationId: "Endpoints_Start" },
  { method: "POST", path: STOP_PATH, operationId: "Endpoints_Stop" },
  {
    method: "POST",
    path: VALIDATE_CUSTOM_DOMAIN_PATH,
    operationId: "Endpoints_ValidateCustomDomain",
  },
  { method: "POST", path: GENERATE_SSO_URI_PATH, operationId: "Profiles_GenerateSsoUri" },
];

/* ------------------------------------------------------------------ */
/* Transport primitives                                                */
/* ------------------------------------------------------------------ */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON-compatible value. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object payload. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /**
   * Supplies the bearer token, refreshing it when needed. Concurrent requests
   * share a single in-flight refresh so a token can never be rotated twice.
   */
  accessTokenProvider?: () => Promise<string>;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Maximum serialized request body size in bytes (default 4 MiB). */
  maxBodyBytes?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2015-06-01";
const DEFAULT_MAX_BODY_BYTES = 4_194_304;
const MAX_RAW_BODY_ECHO = 512;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

function decodeRepeatedly(value: string): string {
  let decoded = value;
  for (let pass = 0; pass < 3; pass += 1) {
    try {
      decoded = decodeURIComponent(decoded);
    } catch {
      return decoded;
    }
  }
  return decoded;
}

/** Reject `..`/`.` traversal segments, including percent-encoded variants. */
function assertNoTraversal(value: string, label: string): void {
  if (CONTROL_CHARACTER.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${label}`);
  }
  const segments = decodeRepeatedly(value).replace(/\\/g, "/").split("/");
  if (segments.some((segment) => segment === ".." || segment === ".")) {
    throw new Error(`Path traversal detected in path parameter: ${label}`);
  }
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  assertNoTraversal(value, label);
  return encodeURIComponent(value);
}

function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, name: string) =>
    encodeSegment(params[name] ?? "", name)
  );
}

function hasDotSegment(pathname: string): boolean {
  return pathname.split("/").some((segment) => segment === ".." || segment === ".");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function isAborted(signal?: AbortSignal): boolean {
  return signal !== undefined && signal.aborted;
}

function abortReason(signal: AbortSignal): Error {
  const reason: unknown = signal.reason;
  if (reason instanceof Error) {
    return reason;
  }
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

/** Sleep that rejects as soon as the caller's signal aborts. */
function sleepOrAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal === undefined) {
    return sleep(ms);
  }
  if (signal.aborted) {
    return Promise.reject(abortReason(signal));
  }
  return new Promise<void>((resolve, reject) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortReason(signal));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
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
      throw new ApiError("Malformed JSON response", 200, text.slice(0, MAX_RAW_BODY_ECHO));
    }
    return text.slice(0, MAX_RAW_BODY_ECHO);
  }
}

/* ------------------------------------------------------------------ */
/* Domain types                                                        */
/* ------------------------------------------------------------------ */

/** Provisioning status of a CDN resource. */
export type ProvisioningState = "Creating" | "Succeeded" | "Failed";

/** Resource status of a CDN profile. */
export type ProfileResourceState = "Creating" | "Active" | "Deleting" | "Disabled";

/** Resource status of a CDN endpoint. */
export type EndpointResourceState =
  | "Creating"
  | "Deleting"
  | "Running"
  | "Starting"
  | "Stopped"
  | "Stopping";

/** Resource status of a CDN origin. */
export type OriginResourceState = "Creating" | "Active" | "Deleting";

/** Resource status of a CDN custom domain. */
export type CustomDomainResourceState = "Creating" | "Active" | "Deleting";

/** Query-string caching policy of an endpoint. */
export type QueryStringCachingBehavior =
  | "IgnoreQueryString"
  | "BypassCaching"
  | "UseQueryString"
  | "NotSet";

/** Pricing tier name of a CDN profile. */
export type SkuName = "Standard" | "Premium";

/** The SKU (pricing tier) of a CDN profile. */
export interface Sku {
  readonly name?: SkuName;
}

/** Common Azure resource attributes. */
export interface ResourceAttributes {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** ARM tracked resource attributes. */
export interface TrackedResource extends ResourceAttributes {
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** Properties of a CDN profile. */
export interface ProfileProperties {
  readonly provisioningState?: ProvisioningState;
  readonly resourceState?: ProfileResourceState;
  readonly sku?: Sku;
}

/** CDN profile: the top level CDN resource. */
export interface Profile extends TrackedResource {
  readonly properties?: ProfileProperties;
}

/** Properties of a deep created origin embedded in an endpoint. */
export interface DeepCreatedOriginProperties {
  readonly hostName?: string;
  readonly httpPort?: number;
  readonly httpsPort?: number;
}

/** Deep created origin within a CDN endpoint. */
export interface DeepCreatedOrigin {
  readonly name: string;
  readonly properties?: DeepCreatedOriginProperties;
}

/** Properties of a CDN endpoint. */
export interface EndpointProperties {
  readonly contentTypesToCompress?: readonly string[];
  readonly hostName?: string;
  readonly isCompressionEnabled?: boolean;
  readonly isHttpAllowed?: boolean;
  readonly isHttpsAllowed?: boolean;
  readonly originHostHeader?: string;
  readonly originPath?: string;
  readonly origins?: readonly DeepCreatedOrigin[];
  readonly provisioningState?: ProvisioningState;
  readonly queryStringCachingBehavior?: QueryStringCachingBehavior;
  readonly resourceState?: EndpointResourceState;
}

/** CDN endpoint: the entity serving content within a profile. */
export interface Endpoint extends TrackedResource {
  readonly properties?: EndpointProperties;
}

/** Properties accepted when creating an endpoint. */
export interface EndpointPropertiesCreateParameters {
  readonly contentTypesToCompress?: readonly string[];
  readonly isCompressionEnabled?: boolean;
  readonly isHttpAllowed?: boolean;
  readonly isHttpsAllowed?: boolean;
  readonly originHostHeader?: string;
  readonly originPath?: string;
  readonly origins: readonly DeepCreatedOrigin[];
  readonly queryStringCachingBehavior?: QueryStringCachingBehavior;
}

/** Properties accepted when updating an endpoint. */
export interface EndpointPropertiesUpdateParameters {
  readonly contentTypesToCompress?: readonly string[];
  readonly isCompressionEnabled?: boolean;
  readonly isHttpAllowed?: boolean;
  readonly isHttpsAllowed?: boolean;
  readonly originHostHeader?: string;
  readonly originPath?: string;
  readonly queryStringCachingBehavior?: QueryStringCachingBehavior;
}

/** Properties of a CDN origin. */
export interface OriginProperties {
  readonly hostName?: string;
  readonly httpPort?: number;
  readonly httpsPort?: number;
  readonly provisioningState?: ProvisioningState;
  readonly resourceState?: OriginResourceState;
}

/** CDN origin: the source of the content delivered by the CDN. */
export interface Origin extends ResourceAttributes {
  readonly properties?: OriginProperties;
}

/** Properties of a CDN custom domain. */
export interface CustomDomainProperties {
  readonly hostName?: string;
  readonly provisioningState?: ProvisioningState;
  readonly resourceState?: CustomDomainResourceState;
}

/** CDN custom domain mapped onto an endpoint. */
export interface CustomDomain extends ResourceAttributes {
  readonly properties?: CustomDomainProperties;
}

/** List of CDN profiles. */
export interface ProfileListResult {
  readonly value?: readonly Profile[];
}

/** List of CDN endpoints. */
export interface EndpointListResult {
  readonly value?: readonly Endpoint[];
}

/** List of CDN origins. */
export interface OriginListResult {
  readonly value?: readonly Origin[];
}

/** List of CDN custom domains. */
export interface CustomDomainListResult {
  readonly value?: readonly CustomDomain[];
}

/** Display metadata of one CDN REST operation. */
export interface OperationDisplay {
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One CDN REST API operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** List of CDN REST operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
}

/** Type of CDN resource used in CheckNameAvailability. */
export type ResourceType = "Microsoft.Cdn/Profiles/Endpoints";

/** Input of the CheckNameAvailability API. */
export interface CheckNameAvailabilityInput {
  readonly name: string;
  readonly type: ResourceType;
}

/** Output of the CheckNameAvailability API. */
export interface CheckNameAvailabilityOutput {
  readonly Message?: string;
  readonly NameAvailable?: boolean;
  readonly Reason?: string;
}

/** Custom domain properties required for creation or update. */
export interface CustomDomainPropertiesParameters {
  readonly hostName: string;
}

/** Custom domain payload required for creation or update. */
export interface CustomDomainParameters {
  readonly properties?: CustomDomainPropertiesParameters;
}

/** Origin properties needed for origin creation or update. */
export interface OriginPropertiesParameters {
  readonly hostName: string;
  readonly httpPort?: number;
  readonly httpsPort?: number;
}

/** Origin payload needed for origin creation or update. */
export interface OriginParameters {
  readonly properties?: OriginPropertiesParameters;
}

/** Parameters required for endpoint load. */
export interface LoadParameters {
  readonly contentPaths: readonly string[];
}

/** Parameters required for endpoint purge. */
export interface PurgeParameters {
  readonly contentPaths: readonly string[];
}

/** Input of the custom domain validation API. */
export interface ValidateCustomDomainInput {
  readonly hostName: string;
}

/** Output of the custom domain validation API. */
export interface ValidateCustomDomainOutput {
  readonly customDomainValidated?: boolean;
  readonly message?: string;
  readonly reason?: string;
}

/** SSO URI required to log in to a third party web portal. */
export interface SsoUri {
  readonly ssoUriValue?: string;
}

/** Error response describing why an operation failed. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/* ------------------------------------------------------------------ */
/* Operation parameter types                                           */
/* ------------------------------------------------------------------ */

/** Common `api-version` query parameter. */
export interface ApiVersionParams {
  apiVersion?: string;
}

/** Parameters identifying an Azure subscription. */
export interface SubscriptionParams extends ApiVersionParams {
  subscriptionId: string;
}

/** Parameters identifying a resource group within a subscription. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters identifying a CDN profile. */
export interface ProfileParams extends ResourceGroupParams {
  profileName: string;
}

/** Parameters identifying a CDN endpoint. */
export interface EndpointParams extends ProfileParams {
  endpointName: string;
}

/** Parameters identifying a CDN custom domain. */
export interface CustomDomainParams extends EndpointParams {
  customDomainName: string;
}

/** Parameters identifying a CDN origin. */
export interface OriginParams extends EndpointParams {
  originName: string;
}

/* ------------------------------------------------------------------ */
/* Client                                                             */
/* ------------------------------------------------------------------ */

function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

function redactError(error: unknown, secret?: string): unknown {
  if (!(error instanceof Error)) {
    return new Error("Request failed");
  }
  const message = redactSecrets(error.message, secret);
  if (message === error.message) {
    return error;
  }
  const wrapped = new Error(message);
  wrapped.name = error.name;
  return wrapped;
}

/**
 * Typed client for the Azure CDN Management API.
 *
 * Every path parameter is percent-encoded and screened for traversal, the
 * request origin can never be overridden by caller input, header values are
 * CRLF-checked, bodies are prototype-pollution checked and size limited, and
 * bearer credentials are never echoed back in errors.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const profile = await client.profilesGet({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   profileName: "cdn",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private refreshPromise: Promise<string> | null = null;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxBodyBytes: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.accessTokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxBodyBytes = options.maxBodyBytes ?? DEFAULT_MAX_BODY_BYTES;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    let base: URL;
    try {
      base = new URL(this.baseUrl);
    } catch {
      throw new Error("Invalid base URL");
    }
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username !== "" || base.password !== "") {
      throw new Error("Base URL must not contain credentials");
    }
    const basePath = base.pathname.endsWith("/") ? base.pathname.slice(0, -1) : base.pathname;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (hasDotSegment(url.pathname)) {
      throw new Error("Path traversal detected in request URL");
    }
    for (const [key, value] of Object.entries(query)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Prototype pollution attempt detected: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (CONTROL_CHARACTER.test(text)) {
          throw new Error("Invalid control character in query parameter");
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /**
   * Execute one operation by method and path template, substituting
   * `{param}` placeholders from `pathParams`.
   */
  async execute<T = JsonValue | undefined>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const path = expandPath(pathTemplate, pathParams);
    const url = this.buildUrl(path, query);
    let payload: string | undefined;
    if (body !== undefined) {
      assertSafeJson(body);
      payload = JSON.stringify(body);
      if (byteLength(payload) > this.maxBodyBytes) {
        throw new Error(`Request body exceeds limit of ${this.maxBodyBytes} bytes`);
      }
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const callerSignal = options.signal;
      if (isAborted(callerSignal) && callerSignal !== undefined) {
        throw abortReason(callerSignal);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(new Error("Request timed out")), this.timeoutMs);
      const forwardAbort = (): void => {
        if (callerSignal !== undefined) {
          controller.abort(abortReason(callerSignal));
        }
      };
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      let token: string | undefined;
      try {
        token = await this.resolveToken();
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const scrubbed = token === undefined ? text : redactSecrets(text, token);
        const parsed = parseBody(scrubbed, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const delay = this.retryDelay(response, attempt);
          clearTimeout(timer);
          await sleepOrAbort(delay, callerSignal);
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (isAborted(callerSignal) && callerSignal !== undefined) {
          throw abortReason(callerSignal);
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          clearTimeout(timer);
          await sleepOrAbort(this.baseDelayMs * (attempt + 1), callerSignal);
          continue;
        }
        if (controller.signal.aborted && !(error instanceof Error && error.name === "AbortError")) {
          const timeoutError = new Error(`Request timed out after ${this.timeoutMs}ms`);
          timeoutError.name = "TimeoutError";
          throw redactError(timeoutError, token);
        }
        throw redactError(error, token);
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  /**
   * Resolve the bearer token, collapsing concurrent refreshes into a single
   * in-flight request so a rotating token is never used twice.
   */
  private resolveToken(): Promise<string | undefined> | string | undefined {
    if (this.tokenProvider === undefined) {
      return this.accessToken;
    }
    if (this.refreshPromise === null) {
      this.refreshPromise = (async (): Promise<string> => {
        try {
          const provider = this.tokenProvider;
          return provider === undefined ? "" : await provider();
        } finally {
          this.refreshPromise = null;
        }
      })();
    }
    return this.refreshPromise;
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    if (header !== null) {
      const seconds = Number(header);
      if (Number.isFinite(seconds) && seconds > 0) {
        return Math.min(seconds * 1000, 2_000);
      }
      const date = Date.parse(header);
      if (!Number.isNaN(date)) {
        const wait = date - Date.now();
        if (wait > 0) {
          return Math.min(wait, 2_000);
        }
      }
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private query(apiVersion?: string): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? this.apiVersion };
  }

  private profilePath(params: ProfileParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      profileName: params.profileName,
    };
  }

  private endpointPath(params: EndpointParams): Record<string, string> {
    return { ...this.profilePath(params), endpointName: params.endpointName };
  }

  private customDomainPath(params: CustomDomainParams): Record<string, string> {
    return { ...this.endpointPath(params), customDomainName: params.customDomainName };
  }

  private originPath(params: OriginParams): Record<string, string> {
    return { ...this.endpointPath(params), originName: params.originName };
  }

  /** `POST /providers/Microsoft.Cdn/checkNameAvailability` */
  async nameAvailabilityCheckNameAvailability(
    params: ApiVersionParams & { body: CheckNameAvailabilityInput },
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityOutput> {
    return this.execute<CheckNameAvailabilityOutput>(
      "POST",
      CHECK_NAME_AVAILABILITY_PATH,
      {},
      this.query(params.apiVersion),
      params.body,
      options
    );
  }

  /** `GET /providers/Microsoft.Cdn/operations` */
  async operationsList(
    params: ApiVersionParams = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.execute<OperationListResult>(
      "GET",
      OPERATIONS_PATH,
      {},
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles` */
  async profilesListBySubscriptionId(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ProfileListResult> {
    return this.execute<ProfileListResult>(
      "GET",
      SUBSCRIPTION_PROFILES_PATH,
      { subscriptionId: params.subscriptionId },
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles` */
  async profilesListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ProfileListResult> {
    return this.execute<ProfileListResult>(
      "GET",
      PROFILES_PATH,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE .../profiles/{profileName}` */
  async profilesDeleteIfExists(
    params: ProfileParams,
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.execute(
      "DELETE",
      PROFILE_PATH,
      this.profilePath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../profiles/{profileName}` */
  async profilesGet(params: ProfileParams, options: RequestOptions = {}): Promise<Profile> {
    return this.execute<Profile>(
      "GET",
      PROFILE_PATH,
      this.profilePath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PATCH .../profiles/{profileName}` */
  async profilesUpdate(
    params: ProfileParams & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<Profile> {
    return this.execute<Profile>(
      "PATCH",
      PROFILE_PATH,
      this.profilePath(params),
      this.query(params.apiVersion),
      params.body,
      options
    );
  }

  /** `PUT .../profiles/{profileName}` */
  async profilesCreate(
    params: ProfileParams & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<Profile> {
    return this.execute<Profile>(
      "PUT",
      PROFILE_PATH,
      this.profilePath(params),
      this.query(params.apiVersion),
      params.body,
      options
    );
  }

  /** `GET .../profiles/{profileName}/endpoints` */
  async endpointsListByProfile(
    params: ProfileParams,
    options: RequestOptions = {}
  ): Promise<EndpointListResult> {
    return this.execute<EndpointListResult>(
      "GET",
      ENDPOINTS_PATH,
      this.profilePath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE .../endpoints/{endpointName}` */
  async endpointsDeleteIfExists(
    params: EndpointParams,
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.execute(
      "DELETE",
      ENDPOINT_PATH,
      this.endpointPath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../endpoints/{endpointName}` */
  async endpointsGet(params: EndpointParams, options: RequestOptions = {}): Promise<Endpoint> {
    return this.execute<Endpoint>(
      "GET",
      ENDPOINT_PATH,
      this.endpointPath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PATCH .../endpoints/{endpointName}` */
  async endpointsUpdate(
    params: EndpointParams & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<Endpoint> {
    return this.execute<Endpoint>(
      "PATCH",
      ENDPOINT_PATH,
      this.endpointPath(params),
      this.query(params.apiVersion),
      params.body,
      options
    );
  }

  /** `PUT .../endpoints/{endpointName}` */
  async endpointsCreate(
    params: EndpointParams & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<Endpoint> {
    return this.execute<Endpoint>(
      "PUT",
      ENDPOINT_PATH,
      this.endpointPath(params),
      this.query(params.apiVersion),
      params.body,
      options
    );
  }

  /** `GET .../endpoints/{endpointName}/customDomains` */
  async customDomainsListByEndpoint(
    params: EndpointParams,
    options: RequestOptions = {}
  ): Promise<CustomDomainListResult> {
    return this.execute<CustomDomainListResult>(
      "GET",
      CUSTOM_DOMAINS_PATH,
      this.endpointPath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE .../customDomains/{customDomainName}` */
  async customDomainsDeleteIfExists(
    params: CustomDomainParams,
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.execute(
      "DELETE",
      CUSTOM_DOMAIN_PATH,
      this.customDomainPath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../customDomains/{customDomainName}` */
  async customDomainsGet(
    params: CustomDomainParams,
    options: RequestOptions = {}
  ): Promise<CustomDomain> {
    return this.execute<CustomDomain>(
      "GET",
      CUSTOM_DOMAIN_PATH,
      this.customDomainPath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PATCH .../customDomains/{customDomainName}` */
  async customDomainsUpdate(
    params: CustomDomainParams & { body: CustomDomainParameters },
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.execute(
      "PATCH",
      CUSTOM_DOMAIN_PATH,
      this.customDomainPath(params),
      this.query(params.apiVersion),
      params.body,
      options
    );
  }

  /** `PUT .../customDomains/{customDomainName}` */
  async customDomainsCreate(
    params: CustomDomainParams & { body: CustomDomainParameters },
    options: RequestOptions = {}
  ): Promise<CustomDomain> {
    return this.execute<CustomDomain>(
      "PUT",
      CUSTOM_DOMAIN_PATH,
      this.customDomainPath(params),
      this.query(params.apiVersion),
      params.body,
      options
    );
  }

  /** `POST .../endpoints/{endpointName}/load` */
  async endpointsLoadContent(
    params: EndpointParams & { body: LoadParameters },
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.execute(
      "POST",
      LOAD_PATH,
      this.endpointPath(params),
      this.query(params.apiVersion),
      params.body,
      options
    );
  }

  /** `GET .../endpoints/{endpointName}/origins` */
  async originsListByEndpoint(
    params: EndpointParams,
    options: RequestOptions = {}
  ): Promise<OriginListResult> {
    return this.execute<OriginListResult>(
      "GET",
      ORIGINS_PATH,
      this.endpointPath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE .../origins/{originName}` */
  async originsDeleteIfExists(
    params: OriginParams,
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.execute(
      "DELETE",
      ORIGIN_PATH,
      this.originPath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../origins/{originName}` */
  async originsGet(params: OriginParams, options: RequestOptions = {}): Promise<Origin> {
    return this.execute<Origin>(
      "GET",
      ORIGIN_PATH,
      this.originPath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PATCH .../origins/{originName}` */
  async originsUpdate(
    params: OriginParams & { body: OriginParameters },
    options: RequestOptions = {}
  ): Promise<Origin> {
    return this.execute<Origin>(
      "PATCH",
      ORIGIN_PATH,
      this.originPath(params),
      this.query(params.apiVersion),
      params.body,
      options
    );
  }

  /** `PUT .../origins/{originName}` */
  async originsCreate(
    params: OriginParams & { body: OriginParameters },
    options: RequestOptions = {}
  ): Promise<Origin> {
    return this.execute<Origin>(
      "PUT",
      ORIGIN_PATH,
      this.originPath(params),
      this.query(params.apiVersion),
      params.body,
      options
    );
  }

  /** `POST .../endpoints/{endpointName}/purge` */
  async endpointsPurgeContent(
    params: EndpointParams & { body: PurgeParameters },
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.execute(
      "POST",
      PURGE_PATH,
      this.endpointPath(params),
      this.query(params.apiVersion),
      params.body,
      options
    );
  }

  /** `POST .../endpoints/{endpointName}/start` */
  async endpointsStart(
    params: EndpointParams,
    options: RequestOptions = {}
  ): Promise<Endpoint | undefined> {
    return this.execute<Endpoint | undefined>(
      "POST",
      START_PATH,
      this.endpointPath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../endpoints/{endpointName}/stop` */
  async endpointsStop(
    params: EndpointParams,
    options: RequestOptions = {}
  ): Promise<Endpoint | undefined> {
    return this.execute<Endpoint | undefined>(
      "POST",
      STOP_PATH,
      this.endpointPath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../endpoints/{endpointName}/validateCustomDomain` */
  async endpointsValidateCustomDomain(
    params: EndpointParams & { body: ValidateCustomDomainInput },
    options: RequestOptions = {}
  ): Promise<ValidateCustomDomainOutput> {
    return this.execute<ValidateCustomDomainOutput>(
      "POST",
      VALIDATE_CUSTOM_DOMAIN_PATH,
      this.endpointPath(params),
      this.query(params.apiVersion),
      params.body,
      options
    );
  }

  /** `POST .../profiles/{profileName}/generateSsoUri` */
  async profilesGenerateSsoUri(
    params: ProfileParams,
    options: RequestOptions = {}
  ): Promise<SsoUri> {
    return this.execute<SsoUri>(
      "POST",
      GENERATE_SSO_URI_PATH,
      this.profilePath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
