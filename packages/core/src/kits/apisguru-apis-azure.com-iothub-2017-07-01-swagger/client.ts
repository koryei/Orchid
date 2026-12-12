/**
 * Client for the Azure IoT Hub Resource Provider (api-version 2017-07-01).
 *
 * The transport concerns (same-origin URL building, path traversal rejection,
 * prototype-pollution stripping, CRLF/header-injection rejection, bounded
 * payloads, timeouts, abort forwarding, `Retry-After`-aware retries, single
 * flight token refresh and secret redaction) live in this shared kit so the
 * package keeps only its public surface and its domain types.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { ENDPOINT_ROWS, HUB_PATH, CERT_PATH, CONSUMER_GROUP_PATH, SDK_ENDPOINTS } from "./endpoints";
import type {
  CertificateBodyDescription,
  CertificateDescription,
  CertificateListDescription,
  CertificateVerificationDescription,
  CertificateWithNonceDescription,
  EventHubConsumerGroupInfo,
  EventHubConsumerGroupsListResult,
  ExportDevicesRequest,
  ImportDevicesRequest,
  IotHubDescription,
  IotHubDescriptionListResult,
  IotHubNameAvailabilityInfo,
  IotHubQuotaMetricInfoListResult,
  IotHubSkuDescriptionListResult,
  JobResponse,
  JobResponseListResult,
  OperationInputs,
  OperationListResult,
  RegistryStatistics,
  SharedAccessSignatureAuthorizationRule,
  SharedAccessSignatureAuthorizationRuleListResult,
} from "./types";

/** A generic JSON object returned by the Azure ARM API. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Minimal fetch signature the client depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A bearer token, or an async provider invoked at most once per refresh. */
export type TokenProvider = string | (() => string | Promise<string>);

/** Constructor options for {@link IotHubClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to `2017-07-01`). */
  apiVersion?: string;
  /** Bearer token, or a provider invoked at most once per concurrent refresh. */
  accessToken?: TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Maximum accepted response body size in bytes (default 8388608). */
  maxResponseBytes?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Parameters shared by every call (the optional `api-version` query). */
export interface ApiVersionParams {
  apiVersion?: string;
}

/** Parameters addressing a subscription. */
export interface SubscriptionParams extends ApiVersionParams {
  subscriptionId: string;
}

/** Parameters addressing a resource group inside a subscription. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters addressing one IoT hub. */
export interface HubParams extends ResourceGroupParams {
  resourceName: string;
}

/** Parameters addressing one certificate of an IoT hub. */
export interface CertificateParams extends HubParams {
  certificateName: string;
}

/** Parameters addressing one consumer group of an Event Hub-compatible endpoint. */
export interface ConsumerGroupParams extends HubParams {
  eventHubEndpointName: string;
  name: string;
}

/** Parameters addressing one shared access policy key of an IoT hub. */
export interface KeyParams extends HubParams {
  keyName: string;
}

/** Parameters addressing one job of an IoT hub. */
export interface JobParams extends HubParams {
  jobId: string;
}

/** Extra header options for certificate and hub mutations. */
export interface ETagOptions {
  /** ETag sent as `If-Match`. */
  ifMatch?: string;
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

export const DEFAULT_BASE_URL = "https://management.azure.com";
export const DEFAULT_API_VERSION = "2017-07-01";
export const DEFAULT_MAX_RESPONSE_BYTES = 8_388_608;

const MAX_JSON_DEPTH = 64;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const POLLUTION_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Reject CRLF, NUL and other control characters used for header injection. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject header names that could smuggle a second header. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Validate one OpenAPI path parameter and percent-encode it.
 * Blocks `..`, encoded dots/slashes, raw separators and control characters.
 */
export function encodePathSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  const lowered = value.toLowerCase();
  if (
    /[/\\]/.test(value) ||
    lowered.includes("..") ||
    lowered.includes("%2e") ||
    lowered.includes("%2f") ||
    lowered.includes("%5c")
  ) {
    throw new Error(`Path traversal blocked in path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/** Expand `{name}` placeholders of an OpenAPI path template. */
export function expandTemplate(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathSegment(key, value);
  });
}

/** Build a same-origin URL for a known endpoint path (SSRF pinned). */
export function buildOriginUrl(baseUrl: string, path: string, query?: Record<string, QueryValue>): URL {
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(path) || path.startsWith("//") || path.includes("\\")) {
    throw new Error("Absolute URL is not allowed in request path (SSRF blocked)");
  }
  const base = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const root = new URL(base);
  if (root.username.length > 0 || root.password.length > 0) {
    throw new Error("Credentials are not allowed in the base URL");
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base}${relative}`);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.origin !== root.origin || url.hostname !== root.hostname) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url;
}

/**
 * Recursively rebuild JSON values while dropping `__proto__`, `constructor`
 * and `prototype` keys, so hostile payloads can never reach a prototype.
 * Also enforces a maximum nesting depth against stack-exhaustion payloads.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON nesting depth exceeded");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (POLLUTION_KEYS.has(key)) {
        continue;
      }
      out[key] = sanitizeJson(entry, depth + 1);
    }
    return out;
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
    return sanitizeJson(JSON.parse(text));
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Path parameters of one IoT hub. */
export function hubPath(params: HubParams): Record<string, string> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    resourceName: params.resourceName,
  };
}

/** Path parameters of one certificate. */
export function certificatePath(params: CertificateParams): Record<string, string> {
  return { ...hubPath(params), certificateName: params.certificateName };
}

/** Path parameters of one consumer group. */
export function consumerGroupPath(params: ConsumerGroupParams): Record<string, string> {
  return { ...hubPath(params), eventHubEndpointName: params.eventHubEndpointName, name: params.name };
}

/** `If-Match` header bag of an ETag-bearing call. */
export function ifMatchHeaders(params: ETagOptions): Record<string, string> {
  return params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch };
}

/** Path templates shared by several operations. */
export const PATHS = { hub: HUB_PATH, certificate: CERT_PATH, consumerGroup: CONSUMER_GROUP_PATH } as const;

/** Every (method, path) pair exposed by this SDK. */
export { SDK_ENDPOINTS };

/** Typed method surface installed on {@link IotHubClient}. */
export interface IotHubOperations {
  operationsList(params?: ApiVersionParams, options?: RequestOptions): Promise<OperationListResult>;
  listBySubscription(params: SubscriptionParams, options?: RequestOptions): Promise<IotHubDescriptionListResult>;
  checkNameAvailability(
    params: SubscriptionParams & { body: OperationInputs },
    options?: RequestOptions
  ): Promise<IotHubNameAvailabilityInfo>;
  listByResourceGroup(params: ResourceGroupParams, options?: RequestOptions): Promise<IotHubDescriptionListResult>;
  delete(params: HubParams, options?: RequestOptions): Promise<IotHubDescription | undefined>;
  get(params: HubParams, options?: RequestOptions): Promise<IotHubDescription>;
  createOrUpdate(
    params: HubParams & { body: IotHubDescription } & ETagOptions,
    options?: RequestOptions
  ): Promise<IotHubDescription>;
  getKeysForKeyName(
    params: KeyParams,
    options?: RequestOptions
  ): Promise<SharedAccessSignatureAuthorizationRule>;
  getStats(params: HubParams, options?: RequestOptions): Promise<RegistryStatistics>;
  listCertificates(params: HubParams, options?: RequestOptions): Promise<CertificateListDescription>;
  deleteCertificate(params: CertificateParams & ETagOptions, options?: RequestOptions): Promise<void>;
  getCertificate(params: CertificateParams, options?: RequestOptions): Promise<CertificateDescription>;
  createOrUpdateCertificate(
    params: CertificateParams & { body: CertificateBodyDescription } & ETagOptions,
    options?: RequestOptions
  ): Promise<CertificateDescription>;
  generateVerificationCode(
    params: CertificateParams & ETagOptions,
    options?: RequestOptions
  ): Promise<CertificateWithNonceDescription>;
  verifyCertificate(
    params: CertificateParams & ETagOptions & { body: CertificateVerificationDescription },
    options?: RequestOptions
  ): Promise<CertificateDescription>;
  listEventHubConsumerGroups(
    params: HubParams & { eventHubEndpointName: string },
    options?: RequestOptions
  ): Promise<EventHubConsumerGroupsListResult>;
  deleteEventHubConsumerGroup(params: ConsumerGroupParams, options?: RequestOptions): Promise<void>;
  getEventHubConsumerGroup(
    params: ConsumerGroupParams,
    options?: RequestOptions
  ): Promise<EventHubConsumerGroupInfo>;
  createEventHubConsumerGroup(
    params: ConsumerGroupParams,
    options?: RequestOptions
  ): Promise<EventHubConsumerGroupInfo>;
  exportDevices(
    params: HubParams & { body: ExportDevicesRequest },
    options?: RequestOptions
  ): Promise<JobResponse>;
  importDevices(
    params: HubParams & { body: ImportDevicesRequest },
    options?: RequestOptions
  ): Promise<JobResponse>;
  listJobs(params: HubParams, options?: RequestOptions): Promise<JobResponseListResult>;
  getJob(params: JobParams, options?: RequestOptions): Promise<JobResponse>;
  listKeys(
    params: HubParams,
    options?: RequestOptions
  ): Promise<SharedAccessSignatureAuthorizationRuleListResult>;
  getQuotaMetrics(params: HubParams, options?: RequestOptions): Promise<IotHubQuotaMetricInfoListResult>;
  getValidSkus(params: HubParams, options?: RequestOptions): Promise<IotHubSkuDescriptionListResult>;
}

/** Runtime shape of one table-driven SDK method. */
export type OperationDispatch = (
  input?: Record<string, unknown>,
  options?: RequestOptions
) => Promise<unknown>;

/**
 * Client for the Azure IoT Hub Resource Provider.
 *
 * One method per endpoint row is installed from the table, so the class only
 * carries configuration; the typed surface is merged in by
 * {@link IotHubOperations}.
 *
 * @example
 * const client = new IotHubClient({ accessToken: token });
 * const hubs = await client.listBySubscription({ subscriptionId: "sub" });
 */
export class IotHubClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: TokenProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxResponseBytes: number;
  private readonly fetchFn: FetchLike;
  private tokenValue: string | undefined;
  private tokenPending: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxResponseBytes = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const self = this as unknown as Record<string, OperationDispatch>;
    for (const [method, path, , methodName] of ENDPOINT_ROWS) {
      self[methodName] = (input = {}, callOptions) => this.dispatch(method, path, input, callOptions);
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    return buildOriginUrl(this.baseUrl, path, query);
  }

  /** Expand `{name}` placeholders of an OpenAPI path template. */
  expandPath(template: string, params: Readonly<Record<string, string>>): string {
    return expandTemplate(template, params);
  }

  /** `api-version` query bag of one call. */
  versionQuery(params: ApiVersionParams): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  /** Send one request built from a fully expanded path and query bag. */
  async request<T>(
    method: string,
    template: string,
    pathParams: Readonly<Record<string, string>>,
    query: Record<string, QueryValue>,
    body: unknown,
    extraHeaders: Readonly<Record<string, string>> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const path = expandTemplate(template, pathParams);
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(sanitizeJson(body));
    let lastError: unknown = null;
    let authRetried = false;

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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = await this.resolveToken();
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
        if (text.length > this.maxResponseBytes) {
          throw new ApiError(this.redact("Response exceeded the maximum allowed size"), response.status, undefined);
        }
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (
          response.status === 401 &&
          typeof this.accessToken === "function" &&
          !authRetried &&
          attempt < this.maxRetries
        ) {
          authRetried = true;
          this.invalidateToken();
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(this.redact(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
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

  /**
   * Run one operation from a flat argument bag: template placeholders become
   * path parameters, `body` becomes the JSON body, `ifMatch` becomes the
   * `If-Match` header and every other field becomes a query parameter.
   */
  async dispatch(
    method: string,
    template: string,
    input: Record<string, unknown> = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    const pathParams: Record<string, string> = {};
    const query: Record<string, QueryValue> = {};
    let body: unknown;
    let extraHeaders: Record<string, string> = {};
    for (const [key, value] of Object.entries(input)) {
      if (key === "body") {
        body = value;
        continue;
      }
      if (key === "ifMatch") {
        extraHeaders = ifMatchHeaders({ ifMatch: typeof value === "string" ? value : undefined });
        continue;
      }
      if (template.includes(`{${key}}`)) {
        pathParams[key] = String(value);
        continue;
      }
      query[key === "apiVersion" ? "api-version" : key] = value as QueryValue;
    }
    if (query["api-version"] === undefined) {
      query["api-version"] = this.apiVersion;
    }
    return this.request(method, template, pathParams, query, body, extraHeaders, options);
  }

  /**
   * Resolve the bearer token. Async providers are single-flight: concurrent
   * requests share one refresh instead of racing for a new token.
   */
  private resolveToken(): Promise<string | undefined> | string | undefined {
    const source = this.accessToken;
    if (source === undefined) {
      return undefined;
    }
    if (typeof source === "string") {
      return source;
    }
    if (this.tokenValue !== undefined) {
      return this.tokenValue;
    }
    if (this.tokenPending === null) {
      this.tokenPending = Promise.resolve()
        .then(() => source())
        .then((token) => {
          this.tokenValue = token;
          return token;
        })
        .finally(() => {
          this.tokenPending = null;
        });
    }
    return this.tokenPending;
  }

  /** Drop the cached token so the next request refreshes it once. */
  private invalidateToken(): void {
    this.tokenValue = undefined;
    this.tokenPending = null;
  }

  /** Remove any known bearer token from an error message. */
  private redact(message: string): string {
    const secret = this.tokenValue;
    if (secret === undefined || secret.length < 4) {
      return message;
    }
    return message.split(secret).join("[REDACTED]");
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Merges the typed operation surface into the client class. */
export interface IotHubClient extends IotHubOperations {}

/** Convenience factory mirroring `new IotHubClient(options)`. */
export function createClient(options: ClientOptions = {}): IotHubClient {
  return new IotHubClient(options);
}
