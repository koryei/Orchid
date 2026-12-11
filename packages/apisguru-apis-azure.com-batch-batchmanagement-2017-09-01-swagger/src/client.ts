/**
 * Zero-dependency TypeScript SDK for the Azure Batch Management API
 * (`Microsoft.Batch`, api-version 2017-09-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController` - no runtime npm dependencies. Every endpoint is one row of
 * the table in `./endpoints`, and one shared request function dispatches all of
 * them.
 */
import { API_PATHS, ENDPOINTS, methodName } from "./endpoints";

export { API_PATHS };

/** A JSON scalar value. */
export type JsonPrimitive = string | number | boolean | null;

/** A JSON object with arbitrary keys. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Any JSON value. */
export type JsonValue = JsonPrimitive | JsonObject | readonly JsonValue[];

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Every operation of the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINTS.map(
  ([method, path, operationId]): EndpointSpec => ({ method, path, operationId })
);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base of every operation parameter object. */
export interface CallParams {
  /** Overrides the client `api-version` for this call. */
  readonly apiVersion?: string;
}

/** Parameters shared by subscription-scoped operations. */
export interface SubscriptionParams extends CallParams {
  readonly subscriptionId: string;
}

/** Parameters shared by resource-group-scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Parameters shared by Batch account scoped operations. */
export interface AccountParams extends ResourceGroupParams {
  readonly accountName: string;
}

/** Parameters of the location scoped operations. */
export interface LocationParams extends SubscriptionParams {
  readonly locationName: string;
}

/** Parameters of the application scoped operations. */
export interface ApplicationParams extends AccountParams {
  readonly applicationId: string;
}

/** Parameters of the application package operations. */
export interface PackageParams extends ApplicationParams {
  readonly version: string;
}

/** Parameters of the certificate scoped operations. */
export interface CertificateParams extends AccountParams {
  readonly certificateName: string;
}

/** Parameters of the pool scoped operations. */
export interface PoolParams extends AccountParams {
  readonly poolName: string;
}

/** Optional `maxresults`, `$select` and `$filter` of the list operations. */
export interface ListOptions {
  readonly maxresults?: number;
  readonly select?: string;
  readonly filter?: string;
}

/** Optional entity-state headers of the certificate and pool operations. */
export interface ConditionalHeaders {
  readonly ifMatch?: string;
  readonly ifNoneMatch?: string;
}

/** Parameters of `Application_List`. */
export interface ApplicationListParams extends AccountParams, ListOptions {}

/** Parameters of `Certificate_ListByBatchAccount`. */
export interface CertificateListParams extends AccountParams, ListOptions {}

/** Parameters of `Pool_ListByBatchAccount`. */
export interface PoolListParams extends AccountParams, ListOptions {}

/** Certificate format. */
export type CertificateFormat = "Pfx" | "Cer";

/** Certificate provisioning state. */
export type CertificateProvisioningState = "Succeeded" | "Deleting" | "Failed";

/** Application package state. */
export type PackageState = "Pending" | "Active" | "Unmapped";

/** A REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: JsonObject;
  readonly properties?: JsonObject;
}

/** Result of `Operations_List`. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Base shape of an Azure trackable resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** Base shape of an Azure proxy resource. */
export interface ProxyResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
}

/** Account specific properties. */
export interface BatchAccountProperties {
  readonly accountEndpoint?: string;
  readonly provisioningState?: "Invalid" | "Creating" | "Deleting" | "Succeeded" | "Failed" | "Cancelled";
  readonly poolAllocationMode?: "BatchService" | "UserSubscription";
  readonly keyVaultReference?: JsonObject;
  readonly autoStorage?: JsonObject;
  readonly dedicatedCoreQuota?: number;
  readonly lowPriorityCoreQuota?: number;
  readonly poolQuota?: number;
  readonly activeJobAndJobScheduleQuota?: number;
}

/** An Azure Batch account. */
export interface BatchAccount extends Resource {
  readonly properties?: BatchAccountProperties;
}

/** Values returned by the Batch account list operations. */
export interface BatchAccountListResult {
  readonly value?: readonly BatchAccount[];
  readonly nextLink?: string;
}

/** A set of Azure Batch account keys. */
export interface BatchAccountKeys {
  readonly accountName?: string;
  readonly primary?: string;
  readonly secondary?: string;
}

/** Quotas associated with a Batch region for a subscription. */
export interface BatchLocationQuota {
  readonly accountQuota?: number;
}

/** Result of the name availability check. */
export interface CheckNameAvailabilityResult {
  readonly nameAvailable?: boolean;
  readonly reason?: "Invalid" | "AlreadyExists";
  readonly message?: string;
}

/** Parameters for a check name availability request. */
export interface CheckNameAvailabilityParameters {
  readonly name: string;
  readonly type: "Microsoft.Batch/batchAccounts";
}

/** Parameters supplied to the regenerate key operation. */
export interface BatchAccountRegenerateKeyParameters {
  readonly keyName: "Primary" | "Secondary";
}

/** Parameters supplied to the create Batch account operation. */
export interface BatchAccountCreateParameters {
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly properties?: JsonObject;
}

/** Parameters supplied to the update Batch account operation. */
export interface BatchAccountUpdateParameters {
  readonly tags?: Record<string, string>;
  readonly properties?: JsonObject;
}

/** Parameters for adding an application. */
export interface ApplicationCreateParameters {
  readonly allowUpdates?: boolean;
  readonly displayName?: string;
}

/** Parameters for an update application request. */
export interface ApplicationUpdateParameters {
  readonly allowUpdates?: boolean;
  readonly defaultVersion?: string;
  readonly displayName?: string;
}

/** Parameters for activating an application package. */
export interface ActivateApplicationPackageParameters {
  readonly format: string;
}

/** An application package which represents a version of an application. */
export interface ApplicationPackage {
  readonly id?: string;
  readonly version?: string;
  readonly state?: PackageState;
  readonly format?: string;
  readonly storageUrl?: string;
  readonly storageUrlExpiry?: string;
  readonly lastActivationTime?: string;
}

/** An application in a Batch account. */
export interface Application {
  readonly id?: string;
  readonly displayName?: string;
  readonly allowUpdates?: boolean;
  readonly defaultVersion?: string;
  readonly packages?: readonly ApplicationPackage[];
}

/** Result of `Application_List`. */
export interface ListApplicationsResult {
  readonly value?: readonly Application[];
  readonly nextLink?: string;
}

/** Certificate properties. */
export interface CertificateProperties {
  readonly thumbprint?: string;
  readonly thumbprintAlgorithm?: string;
  readonly format?: CertificateFormat;
  readonly provisioningState?: CertificateProvisioningState;
  readonly previousProvisioningState?: CertificateProvisioningState;
  readonly publicData?: string;
  readonly deleteCertificateError?: JsonObject;
  readonly provisioningStateTransitionTime?: string;
  readonly previousProvisioningStateTransitionTime?: string;
}

/** A Batch certificate. */
export interface Certificate extends ProxyResource {
  readonly properties?: CertificateProperties;
}

/** Result of `Certificate_ListByBatchAccount`. */
export interface ListCertificatesResult {
  readonly value?: readonly Certificate[];
  readonly nextLink?: string;
}

/** Parameters supplied to create or update a certificate. */
export interface CertificateCreateOrUpdateParameters extends ProxyResource {
  readonly properties: JsonObject;
}

/** Pool properties. */
export interface PoolProperties {
  readonly vmSize?: string;
  readonly displayName?: string;
  readonly provisioningState?: "Succeeded" | "Deleting";
  readonly allocationState?: "Steady" | "Resizing" | "Stopping";
  readonly interNodeCommunication?: "Enabled" | "Disabled";
  readonly maxTasksPerNode?: number;
  readonly currentDedicatedNodes?: number;
  readonly currentLowPriorityNodes?: number;
  readonly creationTime?: string;
  readonly lastModified?: string;
  readonly allocationStateTransitionTime?: string;
  readonly provisioningStateTransitionTime?: string;
  readonly scaleSettings?: JsonObject;
  readonly deploymentConfiguration?: JsonObject;
  readonly startTask?: JsonObject;
  readonly networkConfiguration?: JsonObject;
  readonly resizeOperationStatus?: JsonObject;
  readonly autoScaleRun?: JsonObject;
  readonly taskSchedulingPolicy?: JsonObject;
  readonly metadata?: readonly JsonObject[];
  readonly userAccounts?: readonly JsonObject[];
  readonly certificates?: readonly JsonObject[];
  readonly applicationPackages?: readonly JsonObject[];
  readonly applicationLicenses?: readonly string[];
}

/** A Batch pool. */
export interface Pool extends ProxyResource {
  readonly properties?: PoolProperties;
}

/** Result of `Pool_ListByBatchAccount`. */
export interface ListPoolsResult {
  readonly value?: readonly Pool[];
  readonly nextLink?: string;
}

/** Outcome of a token refresh performed by an injected callback. */
export interface TokenRefreshResult {
  readonly accessToken: string;
  readonly expiresInMs?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to `2017-09-01`). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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
  /** Async callback exchanging the current bearer token for a fresh one. */
  refreshToken?: (current: string | undefined) => Promise<TokenRefreshResult>;
  /** Refresh proactively when the token is older than this (default 5 minutes). */
  refreshSkewMs?: number;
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
const DEFAULT_API_VERSION = "2017-09-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ALLOWED_PROTOCOLS = new Set<string>(["https:", "http:"]);
const DANGEROUS_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const MAX_BODY_DEPTH = 64;
const MAX_BODY_NODES = 20_000;
const MAX_JSON_CHARS = 4_000_000;
const MAX_SEGMENT_LENGTH = 512;
const MAX_QUERY_VALUE = 2_048;
const MAX_HEADER_VALUE = 4_096;
const MAX_API_VERSION = 64;
const MAX_ERROR_BODY_CHARS = 2_000;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const URL_SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const CRLF = /[\r\n]/;
const UNSAFE_SEGMENT = /[/\\@?#]/;

/** Rejects CR/LF (and oversized values) in a header value. */
function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_HEADER_VALUE) {
    throw new Error("Header value too long");
  }
  return value;
}

/** Repeatedly percent-decodes a value so double encoding cannot hide a payload. */
function fullyDecode(value: string): string {
  let current = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/** Rejects traversal, separators, host tricks, control characters and schemes. */
function assertSafeSegment(name: string, value: string): string {
  const decoded = fullyDecode(value);
  if (decoded.includes("..") || UNSAFE_SEGMENT.test(decoded) || CONTROL_CHARS.test(decoded)) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  if (URL_SCHEME.test(decoded)) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/** Rejects protocol-relative, absolute and dot-segment request paths. */
function assertSafePath(path: string): void {
  const decoded = fullyDecode(path);
  if (decoded.includes("//") || decoded.includes("\\") || CONTROL_CHARS.test(decoded)) {
    throw new Error("Unsafe path");
  }
  if (URL_SCHEME.test(decoded.replace(/^\//, ""))) {
    throw new Error("Unsafe path");
  }
  for (const segment of decoded.split("/")) {
    if (segment === "." || segment === "..") {
      throw new Error("Unsafe path");
    }
  }
}

function fillPath(template: string, params: object): string {
  const values = params as Record<string, unknown>;
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = values[name];
    if (typeof value !== "string" || value.length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    if (value.length > MAX_SEGMENT_LENGTH) {
      throw new Error(`Path parameter too long: ${name}`);
    }
    return assertSafeSegment(name, value);
  });
}

function assertSafeQuery(key: string, value: string): string {
  if (value.length > MAX_QUERY_VALUE) {
    throw new Error(`Query parameter too long: ${key}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in query parameter: ${key}`);
  }
  return value;
}

/** `maxresults`, `$select` and `$filter` carried by the parameter object. */
function paramQuery(params: CallParams): Record<string, QueryValue> {
  const values = params as CallParams & ListOptions;
  return { maxresults: values.maxresults, "$select": values.select, "$filter": values.filter };
}

/** `If-Match` and `If-None-Match` carried by the parameter object. */
function paramHeaders(params: CallParams): Record<string, string | undefined> {
  const values = params as CallParams & ConditionalHeaders;
  return { "If-Match": values.ifMatch, "If-None-Match": values.ifNoneMatch };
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
  if (text.length > MAX_JSON_CHARS) {
    throw new ApiError("Response body too large", ok ? 200 : 413, undefined);
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text.slice(0, 200));
    }
    return text.slice(0, MAX_ERROR_BODY_CHARS);
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * Rejects payloads that would pollute prototypes or exhaust the stack, and
 * returns a clean copy without `__proto__`, `constructor` or `prototype` keys.
 */
function sanitizePayload(value: unknown, depth = 0, budget = { nodes: 0 }): unknown {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  budget.nodes += 1;
  if (budget.nodes > MAX_BODY_NODES) {
    throw new Error("Payload too large");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizePayload(entry, depth + 1, budget));
  }
  if (isPlainObject(value)) {
    const clean: Record<string, unknown> = {};
    for (const key of Object.keys(value)) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error(`Prototype pollution attempt blocked: ${key}`);
      }
      clean[key] = sanitizePayload(value[key], depth + 1, budget);
    }
    return clean;
  }
  return value;
}

/** Removes credentials from a string before it becomes part of an error. */
function redact(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message.replace(/Bearer\s+[^\s"',;]+/gi, "Bearer [redacted]");
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out.slice(0, 500);
}

/**
 * Typed client for the Azure Batch Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const account = await client.batchAccountGet({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   accountName: "sampleacct",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly apiVersion: string;
  private accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly refreshCallback: ClientOptions["refreshToken"];
  private readonly refreshSkewMs: number;
  private refreshAt = 0;
  private refreshing: Promise<void> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.origin = new URL(this.baseUrl).origin;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.refreshCallback = options.refreshToken;
    this.refreshSkewMs = options.refreshSkewMs ?? 300_000;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const relative = path.startsWith("/") ? path : `/${path}`;
    assertSafePath(relative);
    const url = new URL(`${this.baseUrl}${relative}`);
    if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, assertSafeQuery(key, String(value)));
      }
    }
    return url;
  }

  /** Refreshes the bearer token at most once even under concurrent calls. */
  private async ensureToken(): Promise<void> {
    const callback = this.refreshCallback;
    if (callback === undefined || Date.now() < this.refreshAt) {
      return;
    }
    if (this.refreshing === null) {
      this.refreshing = (async (): Promise<void> => {
        const result = await callback(this.accessToken);
        this.accessToken = result.accessToken;
        const lifetime = Math.max(result.expiresInMs ?? 3_600_000, 1_000);
        this.refreshAt = Date.now() + lifetime - this.refreshSkewMs;
      })().finally(() => {
        this.refreshing = null;
      });
    }
    await this.refreshing;
  }

  /** Executes one operation of the endpoint table (the single request path). */
  async request<T>(
    method: string,
    template: string,
    params: CallParams = {},
    body?: unknown,
    signal?: AbortSignal
  ): Promise<T> {
    const path = fillPath(template, params);
    const apiVersion = params.apiVersion ?? this.apiVersion;
    if (apiVersion.length > MAX_API_VERSION) {
      throw new Error("api-version too long");
    }
    const url = this.buildUrl(path, { "api-version": apiVersion, ...paramQuery(params) });
    const extraHeaders = paramHeaders(params);
    const sendsBody = method !== "GET" && method !== "HEAD" && body !== undefined;
    const payload = sendsBody ? sanitizePayload(body) : undefined;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      await this.ensureToken();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const requestHeaders = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          requestHeaders.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
          if (value !== undefined) {
            requestHeaders.set(key, sanitizeHeaderValue(value));
          }
        }
        requestHeaders.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          requestHeaders.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers: requestHeaders, signal: controller.signal };
        if (payload !== undefined) {
          requestHeaders.set("Content-Type", "application/json");
          init.body = JSON.stringify(payload);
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
        throw new ApiError(
          redact(`HTTP ${response.status} for ${method} ${path}`, [this.accessToken, apiVersion]),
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
        const detail = error instanceof Error ? error.message : "unknown transport error";
        throw new Error(redact(`${method} ${path} failed: ${detail}`, [this.accessToken, apiVersion]));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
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

/** Typed method per operation, installed from the endpoint table at load time. */
export interface OrchidClient {
  operationsList(params?: CallParams): Promise<OperationListResult>;
  batchAccountList(params: SubscriptionParams): Promise<BatchAccountListResult>;
  locationCheckNameAvailability(
    params: LocationParams,
    body: CheckNameAvailabilityParameters
  ): Promise<CheckNameAvailabilityResult>;
  locationGetQuotas(params: LocationParams): Promise<BatchLocationQuota>;
  batchAccountListByResourceGroup(params: ResourceGroupParams): Promise<BatchAccountListResult>;
  batchAccountDelete(params: AccountParams): Promise<JsonValue | undefined>;
  batchAccountGet(params: AccountParams): Promise<BatchAccount>;
  batchAccountUpdate(params: AccountParams, body: BatchAccountUpdateParameters): Promise<BatchAccount>;
  batchAccountCreate(params: AccountParams, body: BatchAccountCreateParameters): Promise<BatchAccount>;
  applicationList(params: ApplicationListParams): Promise<ListApplicationsResult>;
  applicationDelete(params: ApplicationParams): Promise<JsonValue | undefined>;
  applicationGet(params: ApplicationParams): Promise<Application>;
  applicationUpdate(
    params: ApplicationParams,
    body: ApplicationUpdateParameters
  ): Promise<JsonValue | undefined>;
  applicationCreate(params: ApplicationParams, body: ApplicationCreateParameters): Promise<Application>;
  applicationPackageDelete(params: PackageParams): Promise<JsonValue | undefined>;
  applicationPackageGet(params: PackageParams): Promise<ApplicationPackage>;
  applicationPackageCreate(params: PackageParams): Promise<ApplicationPackage>;
  applicationPackageActivate(
    params: PackageParams,
    body: ActivateApplicationPackageParameters
  ): Promise<JsonValue | undefined>;
  certificateListByBatchAccount(params: CertificateListParams): Promise<ListCertificatesResult>;
  certificateDelete(params: CertificateParams): Promise<JsonValue | undefined>;
  certificateGet(params: CertificateParams): Promise<Certificate>;
  certificateUpdate(
    params: CertificateParams & ConditionalHeaders,
    body: CertificateCreateOrUpdateParameters
  ): Promise<Certificate>;
  certificateCreate(
    params: CertificateParams & ConditionalHeaders,
    body: CertificateCreateOrUpdateParameters
  ): Promise<Certificate>;
  certificateCancelDeletion(params: CertificateParams): Promise<Certificate>;
  batchAccountGetKeys(params: AccountParams): Promise<BatchAccountKeys>;
  poolListByBatchAccount(params: PoolListParams): Promise<ListPoolsResult>;
  poolDelete(params: PoolParams): Promise<JsonValue | undefined>;
  poolGet(params: PoolParams): Promise<Pool>;
  poolUpdate(params: PoolParams & ConditionalHeaders, body: Pool): Promise<Pool>;
  poolCreate(params: PoolParams & ConditionalHeaders, body: Pool): Promise<Pool>;
  poolDisableAutoScale(params: PoolParams): Promise<Pool>;
  poolStopResize(params: PoolParams): Promise<Pool>;
  batchAccountRegenerateKey(
    params: AccountParams,
    body: BatchAccountRegenerateKeyParameters
  ): Promise<BatchAccountKeys>;
  batchAccountSynchronizeAutoStorageKeys(params: AccountParams): Promise<JsonValue | undefined>;
}

// One short row per operation installs the typed method of that operation:
// `Pool_StopResize` -> `client.poolStopResize(params)` -> `request("POST", ...)`.
for (const [method, path, operationId] of ENDPOINTS) {
  Object.defineProperty(OrchidClient.prototype, methodName(operationId), {
    value(this: OrchidClient, params: CallParams = {}, body?: unknown) {
      return this.request(method, path, params, body);
    },
    writable: true,
    configurable: true,
  });
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
