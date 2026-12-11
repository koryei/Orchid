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
/* Path templates (identical to the OpenAPI document) and route table  */
/* ------------------------------------------------------------------ */

const CDN = "/providers/Microsoft.Cdn";
const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}`;
const PROFILES = `${RESOURCE_GROUP}${CDN}/profiles`;
const PROFILE = `${PROFILES}/{profileName}`;
const ENDPOINTS = `${PROFILE}/endpoints`;
const ENDPOINT = `${ENDPOINTS}/{endpointName}`;
const CUSTOM_DOMAINS = `${ENDPOINT}/customDomains`;
const CUSTOM_DOMAIN = `${CUSTOM_DOMAINS}/{customDomainName}`;
const ORIGINS = `${ENDPOINT}/origins`;
const ORIGIN = `${ORIGINS}/{originName}`;

/** `[method, path, method name]` for every operation of the OpenAPI document. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["POST", `${CDN}/checkNameAvailability`, "nameAvailabilityCheckNameAvailability"],
  ["GET", `${CDN}/operations`, "operationsList"],
  ["GET", `${SUBSCRIPTION}${CDN}/profiles`, "profilesListBySubscriptionId"],
  ["GET", PROFILES, "profilesListByResourceGroup"],
  ["DELETE", PROFILE, "profilesDeleteIfExists"],
  ["GET", PROFILE, "profilesGet"],
  ["PATCH", PROFILE, "profilesUpdate"],
  ["PUT", PROFILE, "profilesCreate"],
  ["GET", ENDPOINTS, "endpointsListByProfile"],
  ["DELETE", ENDPOINT, "endpointsDeleteIfExists"],
  ["GET", ENDPOINT, "endpointsGet"],
  ["PATCH", ENDPOINT, "endpointsUpdate"],
  ["PUT", ENDPOINT, "endpointsCreate"],
  ["GET", CUSTOM_DOMAINS, "customDomainsListByEndpoint"],
  ["DELETE", CUSTOM_DOMAIN, "customDomainsDeleteIfExists"],
  ["GET", CUSTOM_DOMAIN, "customDomainsGet"],
  ["PATCH", CUSTOM_DOMAIN, "customDomainsUpdate"],
  ["PUT", CUSTOM_DOMAIN, "customDomainsCreate"],
  ["POST", `${ENDPOINT}/load`, "endpointsLoadContent"],
  ["GET", ORIGINS, "originsListByEndpoint"],
  ["DELETE", ORIGIN, "originsDeleteIfExists"],
  ["GET", ORIGIN, "originsGet"],
  ["PATCH", ORIGIN, "originsUpdate"],
  ["PUT", ORIGIN, "originsCreate"],
  ["POST", `${ENDPOINT}/purge`, "endpointsPurgeContent"],
  ["POST", `${ENDPOINT}/start`, "endpointsStart"],
  ["POST", `${ENDPOINT}/stop`, "endpointsStop"],
  ["POST", `${ENDPOINT}/validateCustomDomain`, "endpointsValidateCustomDomain"],
  ["POST", `${PROFILE}/generateSsoUri`, "profilesGenerateSsoUri"],
];

/** 100% of the operations defined in the OpenAPI document (29 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string;
  accessTokenProvider?: () => Promise<string>;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  maxBodyBytes?: number;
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
const RETRYABLE = [429, 502, 503, 504];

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

/** True when the value contains a `.` or `..` segment, encoded or not. */
function hasDotSegment(value: string): boolean {
  return decodeRepeatedly(value)
    .replace(/\\/g, "/")
    .split("/")
    .some((segment) => segment === ".." || segment === ".");
}

/** Reject traversal segments and control characters in a path parameter. */
function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (CONTROL_CHARACTER.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${label}`);
  }
  if (hasDotSegment(value)) {
    throw new Error(`Path traversal detected in path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/** Substitute every `{param}` placeholder of a path template. */
function expandPath(template: string, params: object): string {
  const values = params as Record<string, unknown>;
  return template.replace(/\{([^{}]+)\}/g, (_match: string, name: string) =>
    encodeSegment(String(values[name] ?? ""), name)
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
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

/** Throw the caller's abort reason when the signal already fired. */
function throwIfAborted(signal: AbortSignal | undefined): void {
  if (signal !== undefined && signal.aborted) {
    throw abortReason(signal);
  }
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

export type ProvisioningState = "Creating" | "Succeeded" | "Failed";
export type ProfileResourceState = "Creating" | "Active" | "Deleting" | "Disabled";
export type EndpointResourceState =
  | "Creating"
  | "Deleting"
  | "Running"
  | "Starting"
  | "Stopped"
  | "Stopping";
export type OriginResourceState = "Creating" | "Active" | "Deleting";
export type CustomDomainResourceState = "Creating" | "Active" | "Deleting";
export type QueryStringCachingBehavior =
  | "IgnoreQueryString"
  | "BypassCaching"
  | "UseQueryString"
  | "NotSet";
export type SkuName = "Standard" | "Premium";

export interface Sku {
  readonly name?: SkuName;
}

export interface ResourceAttributes {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

export interface TrackedResource extends ResourceAttributes {
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

export interface ProfileProperties {
  readonly provisioningState?: ProvisioningState;
  readonly resourceState?: ProfileResourceState;
  readonly sku?: Sku;
}

export interface Profile extends TrackedResource {
  readonly properties?: ProfileProperties;
}

export interface DeepCreatedOriginProperties {
  readonly hostName?: string;
  readonly httpPort?: number;
  readonly httpsPort?: number;
}

export interface DeepCreatedOrigin {
  readonly name: string;
  readonly properties?: DeepCreatedOriginProperties;
}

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

export interface Endpoint extends TrackedResource {
  readonly properties?: EndpointProperties;
}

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

export interface EndpointPropertiesUpdateParameters {
  readonly contentTypesToCompress?: readonly string[];
  readonly isCompressionEnabled?: boolean;
  readonly isHttpAllowed?: boolean;
  readonly isHttpsAllowed?: boolean;
  readonly originHostHeader?: string;
  readonly originPath?: string;
  readonly queryStringCachingBehavior?: QueryStringCachingBehavior;
}

export interface OriginProperties {
  readonly hostName?: string;
  readonly httpPort?: number;
  readonly httpsPort?: number;
  readonly provisioningState?: ProvisioningState;
  readonly resourceState?: OriginResourceState;
}

export interface Origin extends ResourceAttributes {
  readonly properties?: OriginProperties;
}

export interface CustomDomainProperties {
  readonly hostName?: string;
  readonly provisioningState?: ProvisioningState;
  readonly resourceState?: CustomDomainResourceState;
}

export interface CustomDomain extends ResourceAttributes {
  readonly properties?: CustomDomainProperties;
}

export interface ProfileListResult {
  readonly value?: readonly Profile[];
}

export interface EndpointListResult {
  readonly value?: readonly Endpoint[];
}

export interface OriginListResult {
  readonly value?: readonly Origin[];
}

export interface CustomDomainListResult {
  readonly value?: readonly CustomDomain[];
}

export interface OperationDisplay {
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

export interface OperationListResult {
  readonly value?: readonly Operation[];
}

export type ResourceType = "Microsoft.Cdn/Profiles/Endpoints";

export interface CheckNameAvailabilityInput {
  readonly name: string;
  readonly type: ResourceType;
}

export interface CheckNameAvailabilityOutput {
  readonly Message?: string;
  readonly NameAvailable?: boolean;
  readonly Reason?: string;
}

export interface CustomDomainPropertiesParameters {
  readonly hostName: string;
}

export interface CustomDomainParameters {
  readonly properties?: CustomDomainPropertiesParameters;
}

export interface OriginPropertiesParameters {
  readonly hostName: string;
  readonly httpPort?: number;
  readonly httpsPort?: number;
}

export interface OriginParameters {
  readonly properties?: OriginPropertiesParameters;
}

export interface LoadParameters {
  readonly contentPaths: readonly string[];
}

export interface PurgeParameters {
  readonly contentPaths: readonly string[];
}

export interface ValidateCustomDomainInput {
  readonly hostName: string;
}

export interface ValidateCustomDomainOutput {
  readonly customDomainValidated?: boolean;
  readonly message?: string;
  readonly reason?: string;
}

export interface SsoUri {
  readonly ssoUriValue?: string;
}

export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/* ------------------------------------------------------------------ */
/* Operation parameter types                                           */
/* ------------------------------------------------------------------ */

export interface ApiVersionParams {
  apiVersion?: string;
}

export interface SubscriptionParams extends ApiVersionParams {
  subscriptionId: string;
}

export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

export interface ProfileParams extends ResourceGroupParams {
  profileName: string;
}

export interface EndpointParams extends ProfileParams {
  endpointName: string;
}

export interface CustomDomainParams extends EndpointParams {
  customDomainName: string;
}

export interface OriginParams extends EndpointParams {
  originName: string;
}

/* ------------------------------------------------------------------ */
/* Client                                                              */
/* ------------------------------------------------------------------ */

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
    const url = new URL(`${base.origin}${basePath}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch");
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
      if (new TextEncoder().encode(payload).length > this.maxBodyBytes) {
        throw new Error(`Request body exceeds limit of ${this.maxBodyBytes} bytes`);
      }
    }
    const signal = options.signal;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      throwIfAborted(signal);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(new Error("Request timed out")), this.timeoutMs);
      const forwardAbort = (): void => {
        if (signal !== undefined) {
          controller.abort(abortReason(signal));
        }
      };
      signal?.addEventListener("abort", forwardAbort, { once: true });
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
        const parsed = parseBody(token === undefined ? text : redactSecrets(text, token), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          clearTimeout(timer);
          await sleepOrAbort(this.retryDelay(response, attempt), signal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        throwIfAborted(signal);
        lastError = error;
        if (attempt < this.maxRetries) {
          clearTimeout(timer);
          await sleepOrAbort(this.baseDelayMs * (attempt + 1), signal);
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  /**
   * Dispatch one operation: `params` carries the path fields, an optional
   * `apiVersion` override and an optional JSON `body`.
   */
  send<T>(
    method: string,
    path: string,
    params: ApiVersionParams & object = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const input = params as ApiVersionParams & { body?: unknown };
    return this.execute<T>(
      method,
      path,
      params as Record<string, string>,
      { "api-version": input.apiVersion ?? this.apiVersion },
      input.body,
      options
    );
  }

  private resolveToken(): Promise<string | undefined> | string | undefined {
    const provider = this.tokenProvider;
    if (provider === undefined) {
      return this.accessToken;
    }
    if (this.refreshPromise === null) {
      this.refreshPromise = (async (): Promise<string> => {
        try {
          return await provider();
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
      if (!Number.isNaN(date) && date > Date.now()) {
        return Math.min(date - Date.now(), 2_000);
      }
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Typed operation methods, one per OpenAPI operation (runtime is generated). */
export interface OrchidClient {
  nameAvailabilityCheckNameAvailability(
    params: ApiVersionParams & { body: CheckNameAvailabilityInput },
    options?: RequestOptions
  ): Promise<CheckNameAvailabilityOutput>;
  operationsList(params?: ApiVersionParams, options?: RequestOptions): Promise<OperationListResult>;
  profilesListBySubscriptionId(
    params: SubscriptionParams,
    options?: RequestOptions
  ): Promise<ProfileListResult>;
  profilesListByResourceGroup(
    params: ResourceGroupParams,
    options?: RequestOptions
  ): Promise<ProfileListResult>;
  profilesDeleteIfExists(
    params: ProfileParams,
    options?: RequestOptions
  ): Promise<JsonValue | undefined>;
  profilesGet(params: ProfileParams, options?: RequestOptions): Promise<Profile>;
  profilesUpdate(
    params: ProfileParams & { body: JsonObject },
    options?: RequestOptions
  ): Promise<Profile>;
  profilesCreate(
    params: ProfileParams & { body: JsonObject },
    options?: RequestOptions
  ): Promise<Profile>;
  endpointsListByProfile(
    params: ProfileParams,
    options?: RequestOptions
  ): Promise<EndpointListResult>;
  endpointsDeleteIfExists(
    params: EndpointParams,
    options?: RequestOptions
  ): Promise<JsonValue | undefined>;
  endpointsGet(params: EndpointParams, options?: RequestOptions): Promise<Endpoint>;
  endpointsUpdate(
    params: EndpointParams & { body: JsonObject },
    options?: RequestOptions
  ): Promise<Endpoint>;
  endpointsCreate(
    params: EndpointParams & { body: JsonObject },
    options?: RequestOptions
  ): Promise<Endpoint>;
  customDomainsListByEndpoint(
    params: EndpointParams,
    options?: RequestOptions
  ): Promise<CustomDomainListResult>;
  customDomainsDeleteIfExists(
    params: CustomDomainParams,
    options?: RequestOptions
  ): Promise<JsonValue | undefined>;
  customDomainsGet(params: CustomDomainParams, options?: RequestOptions): Promise<CustomDomain>;
  customDomainsUpdate(
    params: CustomDomainParams & { body: CustomDomainParameters },
    options?: RequestOptions
  ): Promise<JsonValue | undefined>;
  customDomainsCreate(
    params: CustomDomainParams & { body: CustomDomainParameters },
    options?: RequestOptions
  ): Promise<CustomDomain>;
  endpointsLoadContent(
    params: EndpointParams & { body: LoadParameters },
    options?: RequestOptions
  ): Promise<JsonValue | undefined>;
  originsListByEndpoint(params: EndpointParams, options?: RequestOptions): Promise<OriginListResult>;
  originsDeleteIfExists(
    params: OriginParams,
    options?: RequestOptions
  ): Promise<JsonValue | undefined>;
  originsGet(params: OriginParams, options?: RequestOptions): Promise<Origin>;
  originsUpdate(params: OriginParams & { body: OriginParameters }, options?: RequestOptions): Promise<Origin>;
  originsCreate(params: OriginParams & { body: OriginParameters }, options?: RequestOptions): Promise<Origin>;
  endpointsPurgeContent(
    params: EndpointParams & { body: PurgeParameters },
    options?: RequestOptions
  ): Promise<JsonValue | undefined>;
  endpointsStart(params: EndpointParams, options?: RequestOptions): Promise<Endpoint | undefined>;
  endpointsStop(params: EndpointParams, options?: RequestOptions): Promise<Endpoint | undefined>;
  endpointsValidateCustomDomain(
    params: EndpointParams & { body: ValidateCustomDomainInput },
    options?: RequestOptions
  ): Promise<ValidateCustomDomainOutput>;
  profilesGenerateSsoUri(params: ProfileParams, options?: RequestOptions): Promise<SsoUri>;
}

for (const [method, path, name] of ROUTES) {
  Object.defineProperty(OrchidClient.prototype, name, {
    configurable: true,
    writable: true,
    value: function dispatch(
      this: OrchidClient,
      params: ApiVersionParams & object = {},
      options: RequestOptions = {}
    ): Promise<unknown> {
      return this.send(method, path, params, options);
    },
  });
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
