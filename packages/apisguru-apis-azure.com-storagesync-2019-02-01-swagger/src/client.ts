/**
 * Zero-dependency TypeScript SDK for the Microsoft Storage Sync API
 * (Azure Resource Manager REST surface, api-version 2019-02-01).
 *
 * Runtime uses Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`.
 * Every operation lives in one compact row table; SDK_ENDPOINTS, the typed
 * client methods and the MCP tool catalogue are all derived from that table.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON value returned by the service. */
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/** Common ARM resource envelope. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** ARM collection envelope. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Storage Sync Service resource. */
export interface StorageSyncService extends ArmResource {
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: {
    readonly storageSyncServiceStatus?: number;
    readonly storageSyncServiceUid?: string;
  };
}

/** Result of a name-availability probe. */
export interface CheckNameAvailabilityResult {
  readonly nameAvailable?: boolean;
  readonly reason?: string;
  readonly message?: string;
}

/** An operation advertised by the resource provider. */
export interface OperationEntity {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
    readonly description?: string;
  };
}

/** Registered server resource. */
export interface RegisteredServer extends ArmResource {
  readonly properties?: {
    readonly serverId?: string;
    readonly serverOSVersion?: string;
    readonly serverRole?: string;
    readonly agentVersion?: string;
    readonly clusterId?: string;
    readonly clusterName?: string;
    readonly friendlyName?: string;
    readonly lastHeartBeat?: string;
    readonly provisioningState?: string;
    readonly resourceLocation?: string;
    readonly serviceLocation?: string;
  };
}

/** Sync group resource. */
export interface SyncGroup extends ArmResource {
  readonly properties?: {
    readonly syncGroupStatus?: string;
    readonly uniqueId?: string;
  };
}

/** Cloud endpoint resource. */
export interface CloudEndpoint extends ArmResource {
  readonly properties?: {
    readonly azureFileShareName?: string;
    readonly backupEnabled?: string;
    readonly friendlyName?: string;
    readonly lastOperationName?: string;
    readonly lastWorkflowId?: string;
    readonly partnershipId?: string;
    readonly provisioningState?: string;
    readonly storageAccountResourceId?: string;
    readonly storageAccountTenantId?: string;
  };
}

/** Server endpoint resource. */
export interface ServerEndpoint extends ArmResource {
  readonly properties?: {
    readonly cloudTiering?: string;
    readonly friendlyName?: string;
    readonly offlineDataTransfer?: string;
    readonly offlineDataTransferShareName?: string;
    readonly provisioningState?: string;
    readonly serverLocalPath?: string;
    readonly serverResourceId?: string;
    readonly tierFilesOlderThanDays?: number;
    readonly volumeFreeSpacePercent?: number;
    readonly syncStatus?: {
      readonly combinedHealth?: string;
      readonly downloadHealth?: string;
      readonly uploadHealth?: string;
      readonly syncActivity?: string;
      readonly offlineDataTransferStatus?: string;
      readonly lastUpdatedTimestamp?: string;
    };
  };
}

/** Workflow (long running operation) resource. */
export interface Workflow extends ArmResource {
  readonly properties?: {
    readonly lastOperationId?: string;
    readonly lastStepName?: string;
    readonly operation?: string;
    readonly status?: string;
    readonly steps?: string;
  };
}

/** Response of `POST .../postbackup`. */
export interface PostBackupResponse {
  readonly backupMetadata?: {
    readonly cloudEndpointName?: string;
  };
}

/** Per-call options shared by every SDK method. */
export interface CallOptions {
  /** Value of the mandatory `api-version` query parameter (default `2019-02-01`). */
  readonly apiVersion?: string;
  /** JSON request body, serialized with `JSON.stringify`. */
  readonly body?: unknown;
  /** Extra query-string parameters. */
  readonly query?: Record<string, QueryValue>;
  /** Caller cancellation signal, forwarded to the request. */
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the ARM endpoint of the OpenAPI document. */
  readonly baseUrl?: string;
  /** OAuth2 bearer token sent in the `Authorization` header. */
  readonly token?: string;
  /** OAuth2 token source; concurrent callers share one in-flight refresh. */
  readonly tokenProvider?: () => Promise<string> | string;
  /** Extra headers merged into every request. */
  readonly headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504, 401 refresh and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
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

/** Generic shape of any service response, usable without a per-endpoint type. */
export interface ApiResult {
  readonly [key: string]: unknown;
  readonly value?: readonly ApiResult[];
  readonly name?: string;
  readonly location?: string;
  readonly properties?: ApiResult;
  readonly nameAvailable?: boolean;
}

const S = "/subscriptions/{subscriptionId}";
const G = `${S}/resourceGroups/{resourceGroupName}`;
const Y = `${G}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}`;
const SG = `${Y}/syncGroups/{syncGroupName}`;
const CE = `${SG}/cloudEndpoints/{cloudEndpointName}`;
const SE = `${SG}/serverEndpoints/{serverEndpointName}`;
const RS = `${Y}/registeredServers/{serverId}`;
const WF = `${Y}/workflows/{workflowId}`;
const OPS = "/providers/Microsoft.StorageSync/operations";
const LOC = `${S}/providers/Microsoft.StorageSync/locations/{locationName}/checkNameAvailability`;
const SVC_LIST = `${S}/providers/Microsoft.StorageSync/storageSyncServices`;
const RG_LIST = `${G}/providers/Microsoft.StorageSync/storageSyncServices`;

/** Every OpenAPI operation as one compact row: method, path template, operationId. */
const ROWS = [
  ["GET", OPS, "Operations_List"],
  ["POST", LOC, "StorageSyncServices_CheckNameAvailability"],
  ["GET", SVC_LIST, "StorageSyncServices_ListBySubscription"],
  ["GET", RG_LIST, "StorageSyncServices_ListByResourceGroup"],
  ["DELETE", Y, "StorageSyncServices_Delete"],
  ["GET", Y, "StorageSyncServices_Get"],
  ["PATCH", Y, "StorageSyncServices_Update"],
  ["PUT", Y, "StorageSyncServices_Create"],
  ["GET", `${Y}/registeredServers`, "RegisteredServers_ListByStorageSyncService"],
  ["DELETE", RS, "RegisteredServers_Delete"],
  ["GET", RS, "RegisteredServers_Get"],
  ["PUT", RS, "RegisteredServers_Create"],
  ["POST", `${RS}/triggerRollover`, "RegisteredServers_triggerRollover"],
  ["GET", `${Y}/syncGroups`, "SyncGroups_ListByStorageSyncService"],
  ["DELETE", SG, "SyncGroups_Delete"],
  ["GET", SG, "SyncGroups_Get"],
  ["PUT", SG, "SyncGroups_Create"],
  ["GET", `${SG}/cloudEndpoints`, "CloudEndpoints_ListBySyncGroup"],
  ["DELETE", CE, "CloudEndpoints_Delete"],
  ["GET", CE, "CloudEndpoints_Get"],
  ["PUT", CE, "CloudEndpoints_Create"],
  ["POST", `${CE}/postbackup`, "CloudEndpoints_PostBackup"],
  ["POST", `${CE}/postrestore`, "CloudEndpoints_PostRestore"],
  ["POST", `${CE}/prebackup`, "CloudEndpoints_PreBackup"],
  ["POST", `${CE}/prerestore`, "CloudEndpoints_PreRestore"],
  ["POST", `${CE}/restoreheartbeat`, "CloudEndpoints_RestoreHeartbeat"],
  ["GET", `${SG}/serverEndpoints`, "ServerEndpoints_ListBySyncGroup"],
  ["DELETE", SE, "ServerEndpoints_Delete"],
  ["GET", SE, "ServerEndpoints_Get"],
  ["PATCH", SE, "ServerEndpoints_Update"],
  ["PUT", SE, "ServerEndpoints_Create"],
  ["POST", `${SE}/recallAction`, "ServerEndpoints_recallAction"],
  ["GET", `${Y}/workflows`, "Workflows_ListByStorageSyncService"],
  ["GET", WF, "Workflows_Get"],
  ["POST", `${WF}/abort`, "Workflows_Abort"],
] as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

type Row = (typeof ROWS)[number];
type CamelId<Id extends string> = Id extends `${infer Head}_${infer Tail}`
  ? `${Uncapitalize<Head>}${Capitalize<CamelId<Tail>>}`
  : Uncapitalize<Id>;

/** Options accepted as the trailing argument of every generated method. */
export type MethodOptions = CallOptions;

/** Generated per-operation methods, one per row of the table. */
export type ApiMethods = {
  [R in Row as CamelId<R[2]>]: (...args: (string | MethodOptions)[]) => Promise<ApiResult>;
};

function camelId(id: string): string {
  return id
    .replace(/^./, (char) => char.toLowerCase())
    .replace(/_(\w)/g, (_match, char: string) => char.toUpperCase());
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-02-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_SEGMENT_LENGTH = 512;
const MAX_JSON_DEPTH = 32;
const MAX_RETRY_DELAY_MS = 2_000;
const FORBIDDEN_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const REDACTED = "[REDACTED]";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function redact(text: string, secret: string | undefined): string {
  return secret === undefined || secret.length === 0 ? text : text.split(secret).join(REDACTED);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function assertSafeSegment(value: string, template: string, index: number): void {
  if (value.length > MAX_SEGMENT_LENGTH) {
    throw new Error(`Path parameter #${index} exceeds ${MAX_SEGMENT_LENGTH} characters for ${template}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Path parameter #${index} contains control characters for ${template}`);
  }
  if (value === "." || value === ".." || value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Path traversal blocked in path parameter #${index} for ${template}`);
  }
  if (/%2e|%2f|%5c|%00/i.test(value)) {
    throw new Error(`Encoded traversal sequence blocked in path parameter #${index} for ${template}`);
  }
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    throw new Error(`Malformed percent-encoding in path parameter #${index} for ${template}`);
  }
  if (decoded.split(/[/\\]/).some((part) => part === "." || part === "..")) {
    throw new Error(`Path traversal blocked in path parameter #${index} for ${template}`);
  }
}

function fillPath(template: string, values: readonly string[]): string {
  let index = 0;
  return template.replace(/\{[^}]+\}/g, () => {
    const value = values[index];
    index += 1;
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter #${index} for ${template}`);
    }
    assertSafeSegment(value, template, index);
    return encodeURIComponent(value);
  });
}

function sanitizeJson(value: unknown, depth: number): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error(`JSON payload exceeds maximum nesting depth of ${MAX_JSON_DEPTH}`);
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJson(item, depth + 1));
  }
  const source = value as Record<string, unknown>;
  const clean: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Prototype pollution blocked: forbidden JSON key "${key}"`);
    }
    clean[key] = sanitizeJson(source[key], depth + 1);
  }
  return clean;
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

/** Parse a `Retry-After` header (delta-seconds or HTTP-date) into milliseconds. */
function parseRetryAfter(header: string | null): number {
  if (header === null || header.length === 0) {
    return 0;
  }
  const seconds = Number(header);
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? seconds * 1000 : 0;
  }
  const date = Date.parse(header);
  if (Number.isNaN(date)) {
    return 0;
  }
  const delta = date - Date.now();
  return delta > 0 ? delta : 0;
}

/** Merged into {@link OrchidClient}: one typed method per OpenAPI operation. */
export interface OrchidClient extends ApiMethods {}

/**
 * Typed client for the Microsoft Storage Sync ARM API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const services = await client.storageSyncServicesListBySubscription("sub");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly tokenProvider: (() => Promise<string> | string) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private tokenValue: string | undefined;
  private tokenGeneration = 0;
  private refreshPromise: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.tokenProvider = options.tokenProvider;
    this.tokenValue = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const self = this as unknown as Record<string, unknown>;
    for (const [method, path, operationId] of ROWS) {
      self[camelId(operationId)] = (...args: (string | MethodOptions)[]): Promise<ApiResult> => {
        const last = args[args.length - 1];
        const options: MethodOptions = typeof last === "object" && last !== null ? (args.pop() as MethodOptions) : {};
        return this.request<ApiResult>(method, path, args as string[], options);
      };
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    if (
      !path.startsWith("/") ||
      path.startsWith("//") ||
      path.includes("\\") ||
      /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(path)
    ) {
      throw new Error("Invalid request path (origin override blocked)");
    }
    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(`${base}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const key of Object.keys(query)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Prototype pollution blocked: forbidden query key "${key}"`);
      }
      const value = query[key];
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Invoke any endpoint of {@link SDK_ENDPOINTS} by method and path template. */
  async request<T = unknown>(
    method: string,
    pathTemplate: string,
    pathParams: readonly string[] = [],
    options: CallOptions = {}
  ): Promise<T> {
    const path = fillPath(pathTemplate, pathParams);
    const extraQuery = options.query === undefined ? {} : sanitizeJson(options.query, 0);
    const query: Record<string, QueryValue> = {
      ...(extraQuery as Record<string, QueryValue>),
      "api-version": options.apiVersion ?? DEFAULT_API_VERSION,
    };
    const url = this.buildUrl(path, query);
    const bodyText = options.body === undefined ? undefined : JSON.stringify(sanitizeJson(options.body, 0));
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const token = await this.currentToken();
      const generation = this.tokenGeneration;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });
      try {
        const headers = new Headers();
        for (const key of Object.keys(this.headers)) {
          headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(this.headers[key] ?? ""));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined && token.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method, headers, body: bodyText, signal: controller.signal });
        // A truncated stream can fail while reading: keep it inside the guarded block.
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && this.tokenProvider !== undefined && attempt < this.maxRetries) {
          await this.refreshAfterUnauthorized(generation);
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(redact(`HTTP ${response.status} for ${method} ${path}`, token), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? error.message : "request failed";
        throw new Error(redact(`${message}: ${method} ${path}`, token));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }

    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private async currentToken(): Promise<string | undefined> {
    if (this.tokenValue !== undefined) {
      return this.tokenValue;
    }
    if (this.tokenProvider === undefined) {
      return this.token;
    }
    return this.refreshToken();
  }

  private refreshToken(): Promise<string> {
    if (this.tokenValue !== undefined) {
      return Promise.resolve(this.tokenValue);
    }
    if (this.refreshPromise !== null) {
      return this.refreshPromise;
    }
    const provider = this.tokenProvider;
    if (provider === undefined) {
      return Promise.resolve(this.token ?? "");
    }
    const pending = Promise.resolve()
      .then(() => provider())
      .then(
        (value) => {
          this.tokenValue = value;
          this.tokenGeneration += 1;
          this.refreshPromise = null;
          return value;
        },
        (error: unknown) => {
          this.refreshPromise = null;
          throw error;
        }
      );
    this.refreshPromise = pending;
    return pending;
  }

  private async refreshAfterUnauthorized(observedGeneration: number): Promise<void> {
    if (this.tokenGeneration === observedGeneration) {
      this.tokenValue = undefined;
      this.tokenGeneration += 1;
    }
    await this.refreshToken();
  }

  private retryDelay(response: Response, attempt: number): number {
    const requested = parseRetryAfter(response.headers.get("Retry-After"));
    return requested > 0 ? Math.min(requested, MAX_RETRY_DELAY_MS) : this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
