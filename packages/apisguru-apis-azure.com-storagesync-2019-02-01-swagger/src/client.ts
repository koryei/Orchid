const S = "/subscriptions/{subscriptionId}";
const G = `${S}/resourceGroups/{resourceGroupName}`;
const Y = `${G}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}`;
const SG = `${Y}/syncGroups/{syncGroupName}`;
const CE = `${SG}/cloudEndpoints/{cloudEndpointName}`;
const SE = `${SG}/serverEndpoints/{serverEndpointName}`;
const RS = `${Y}/registeredServers/{serverId}`;
const WF = `${Y}/workflows/{workflowId}`;

/** Every OpenAPI operation as one compact row: method, path template, operationId. */
const ROWS = [
  ["GET", "/providers/Microsoft.StorageSync/operations", "Operations_List"],
  ["POST", `${S}/providers/Microsoft.StorageSync/locations/{locationName}/checkNameAvailability`, "StorageSyncServices_CheckNameAvailability"],
  ["GET", `${S}/providers/Microsoft.StorageSync/storageSyncServices`, "StorageSyncServices_ListBySubscription"],
  ["GET", `${G}/providers/Microsoft.StorageSync/storageSyncServices`, "StorageSyncServices_ListByResourceGroup"],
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

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

function camelId(id: string): string {
  return id
    .replace(/_(\w)/g, (_m, c: string) => c.toUpperCase())
    .replace(/^./, (c) => c.toLowerCase());
}

const BASE = "https://management.azure.com";
const VERSION = "2019-02-01";
const RETRY: readonly number[] = [429, 502, 503, 504];
const BAD = ["__proto__", "constructor", "prototype"];
const MAX_DELAY = 2_000;
const MAX_DEPTH = 32;

const sleep = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

function clean(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence");
  }
  return value;
}

function hide(text: string, secret: string | undefined): string {
  return secret ? text.split(secret).join("[REDACTED]") : text;
}

function fillPath(template: string, values: readonly string[]): string {
  let index = 0;
  return template.replace(/\{[^}]+\}/g, () => {
    const value = values[index];
    index += 1;
    if (!value) {
      throw new Error("Missing path parameter");
    }
    let decoded = value;
    try {
      decoded = decodeURIComponent(value);
    } catch {
      throw new Error(`Invalid path parameter ${index}`);
    }
    if (
      value.length > 512 ||
      /[\u0000-\u001f\u007f]/.test(value) ||
      /%2e|%2f|%5c|%00/i.test(value) ||
      value.includes("..") ||
      value.includes("/") ||
      value.includes("\\") ||
      decoded.split(/[/\\]/).some((part) => part === "." || part === "..")
    ) {
      throw new Error(`Invalid path parameter ${index}`);
    }
    return encodeURIComponent(value);
  });
}

function sanitize(value: unknown, depth: number): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("JSON payload too deep");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitize(item, depth + 1));
  }
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (BAD.includes(key)) {
      throw new Error(`Prototype pollution blocked: ${key}`);
    }
    out[key] = sanitize(item, depth + 1);
  }
  return out;
}

function parseBody(text: string, ok: boolean): unknown {
  if (!text) {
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

function retryAfter(header: string | null): number {
  if (!header) {
    return 0;
  }
  const seconds = Number(header);
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? seconds * 1_000 : 0;
  }
  const delta = Date.parse(header) - Date.now();
  return delta > 0 ? delta : 0;
}

/** Merged into {@link OrchidClient}: one typed method per OpenAPI operation. */
export interface OrchidClient extends ApiMethods {}

/** Typed client for the Microsoft Storage Sync ARM API. */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly tp: (() => Promise<string> | string) | undefined;
  private readonly h: Readonly<Record<string, string>>;
  private readonly to: number;
  private readonly mr: number;
  private readonly bd: number;
  private readonly f: FetchLike;
  private tv: string | undefined;
  private tg = 0;
  private rp: Promise<string> | null = null;

  constructor(o: ClientOptions = {}) {
    this.baseUrl = o.baseUrl ?? BASE;
    this.tp = o.tokenProvider;
    this.tv = o.token;
    this.h = o.headers ?? {};
    this.to = o.timeoutMs ?? 15_000;
    this.mr = o.maxRetries ?? 2;
    this.bd = o.baseDelayMs ?? 50;
    this.f = o.fetch ?? globalThis.fetch;
    const self = this as unknown as Record<string, unknown>;
    for (const [method, path, operationId] of ROWS) {
      self[camelId(operationId)] = (...args: (string | MethodOptions)[]): Promise<ApiResult> => {
        const last = args[args.length - 1];
        const options = typeof last === "object" && last !== null ? (args.pop() as MethodOptions) : {};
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
    const url = new URL(base + path);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("SSRF blocked");
    }
    for (const [key, value] of Object.entries(query)) {
      if (BAD.includes(key)) {
        throw new Error(`Prototype pollution blocked: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Invoke any endpoint of {@link SDK_ENDPOINTS} by method and path template. */
  async request<T = unknown>(
    method: string,
    template: string,
    params: readonly string[] = [],
    options: CallOptions = {}
  ): Promise<T> {
    const path = fillPath(template, params);
    const url = this.buildUrl(path, {
      ...(sanitize(options.query ?? {}, 0) as Record<string, QueryValue>),
      "api-version": options.apiVersion ?? VERSION,
    });
    const body = options.body === undefined ? undefined : JSON.stringify(sanitize(options.body, 0));
    const signal = options.signal;
    let last: unknown = null;

    for (let attempt = 0; attempt <= this.mr; attempt += 1) {
      const token = await this.cur();
      const generation = this.tg;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.to);
      const onAbort = (): void => controller.abort();
      signal?.addEventListener("abort", onAbort, { once: true });
      try {
        const headers = new Headers();
        for (const key of Object.keys(this.h)) {
          headers.set(clean(key), clean(this.h[key] ?? ""));
        }
        headers.set("Accept", "application/json");
        if (token) {
          headers.set("Authorization", `Bearer ${clean(token)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const response = await this.f(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && this.tp !== undefined && attempt < this.mr) {
          await this.refreshAfter(generation);
          continue;
        }
        if (RETRY.includes(response.status) && attempt < this.mr) {
          await sleep(this.delay(response, attempt));
          continue;
        }
        throw new ApiError(hide(`HTTP ${response.status} for ${method} ${path}`, token), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        last = error;
        if (attempt < this.mr) {
          await sleep(this.bd * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? error.message : "request failed";
        throw new Error(hide(`${message}: ${method} ${path}`, token));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
      }
    }

    throw last instanceof Error ? last : new Error(`Request failed: ${template}`);
  }

  private async cur(): Promise<string | undefined> {
    if (this.tv !== undefined) {
      return this.tv;
    }
    return this.tp === undefined ? undefined : this.refresh();
  }

  private refresh(): Promise<string> {
    if (this.tv !== undefined) {
      return Promise.resolve(this.tv);
    }
    if (this.rp !== null) {
      return this.rp;
    }
    const provider = this.tp;
    if (provider === undefined) {
      return Promise.resolve("");
    }
    this.rp = Promise.resolve()
      .then(() => provider())
      .then(
        (value) => {
          this.tv = value;
          this.tg += 1;
          this.rp = null;
          return value;
        },
        (error: unknown) => {
          this.rp = null;
          throw error;
        }
      );
    return this.rp;
  }

  private async refreshAfter(observed: number): Promise<void> {
    if (this.tg === observed) {
      this.tv = undefined;
      this.tg += 1;
    }
    await this.refresh();
  }

  private delay(response: Response, attempt: number): number {
    const requested = retryAfter(response.headers.get("Retry-After"));
    return requested > 0 ? Math.min(requested, MAX_DELAY) : this.bd * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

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
