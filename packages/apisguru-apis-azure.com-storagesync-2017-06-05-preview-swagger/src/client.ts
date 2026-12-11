/**
 * Zero-dependency TypeScript SDK for the Microsoft Storage Sync management API
 * (`apisguru-apis-azure.com-storagesync-2017-06-05-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

type Row = readonly [method: string, path: string, operationId: string];

const P = "/subscriptions/{subscriptionId}";
const OPS = "/providers/Microsoft.StorageSync/operations";
const SUBSVC = `${P}/providers/Microsoft.StorageSync/storageSyncServices`;
const SVCS = `${P}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices`;
const SVC = `${SVCS}/{storageSyncServiceName}`;
const RS = `${SVC}/registeredServers`;
const R = `${RS}/{serverId}`;
const SG = `${SVC}/syncGroups`;
const G = `${SG}/{syncGroupName}`;
const CE = `${G}/cloudEndpoints`;
const C = `${CE}/{cloudEndpointName}`;
const SE = `${G}/serverEndpoints`;
const E = `${SE}/{serverEndpointName}`;
const W = `${SVC}/workflows/{workflowId}`;

const ROWS: readonly Row[] = [
  ["GET", OPS, "listOps"],
  ["GET", SUBSVC, "listSub"],
  ["GET", SVCS, "listRg"],
  ["DELETE", SVC, "delSvc"],
  ["GET", SVC, "getSvc"],
  ["PATCH", SVC, "updSvc"],
  ["PUT", SVC, "putSvc"],
  ["GET", RS, "listRs"],
  ["DELETE", R, "delRs"],
  ["GET", R, "getRs"],
  ["PUT", R, "putRs"],
  ["GET", SG, "listSg"],
  ["DELETE", G, "delSg"],
  ["GET", G, "getSg"],
  ["PUT", G, "putSg"],
  ["GET", CE, "listCe"],
  ["DELETE", C, "delCe"],
  ["GET", C, "getCe"],
  ["PUT", C, "putCe"],
  ["POST", `${C}/postbackup`, "postBk"],
  ["POST", `${C}/postrestore`, "postRs"],
  ["POST", `${C}/prebackup`, "preBk"],
  ["POST", `${C}/prerestore`, "preRs"],
  ["POST", `${C}/restoreheartbeat`, "hb"],
  ["GET", SE, "listSe"],
  ["DELETE", E, "delSe"],
  ["GET", E, "getSe"],
  ["PATCH", E, "updSe"],
  ["PUT", E, "putSe"],
  ["POST", `${E}/recallAction`, "recall"],
  ["GET", W, "getWf"],
  ["POST", `${W}/abort`, "abort"],
];

/** 100% of the operations defined in the Storage Sync OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The Azure Resource Manager resource. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** ARM tracked resource. */
export interface TrackedResource extends ArmResource {
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** Type of the Feature Status. */
export type FeatureStatus = "on" | "off";

/** Type of the ProgressType. */
export type ProgressType = "none" | "initialize" | "download" | "upload" | "recall";

/** Type of the Operation Direction. */
export type OperationDirection = "do" | "undo" | "cancel";

/** Type of the Workflow Status. */
export type WorkflowStatus = "active" | "expired" | "succeeded" | "aborted" | "failed";

/** The operation supported by storage sync. */
export interface OperationDisplayInfo {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** The operation supported by storage sync. */
export interface OperationEntity {
  readonly display?: OperationDisplayInfo;
  readonly name?: string;
  readonly origin?: string;
}

/** The list of storage sync operations. */
export interface OperationEntityListResult {
  readonly nextLink?: string;
  readonly value?: readonly OperationEntity[];
}

/** Storage Sync Service Properties object. */
export interface StorageSyncServiceProperties {
  readonly storageSyncServiceStatus?: number;
  readonly storageSyncServiceUid?: string;
}

/** Storage Sync Service object. */
export interface StorageSyncService extends TrackedResource {
  readonly properties?: StorageSyncServiceProperties;
}

/** Array of StorageSyncServices. */
export interface StorageSyncServiceArray {
  readonly value?: readonly StorageSyncService[];
}

/** RegisteredServer Properties object. */
export interface RegisteredServerProperties {
  readonly agentVersion?: string;
  readonly clusterId?: string;
  readonly clusterName?: string;
  readonly lastHeartBeat?: string;
  readonly lastWorkflowId?: string;
  readonly provisioningState?: string;
  readonly serverCertificate?: string;
  readonly serverId?: string;
  readonly serverManagementtErrorCode?: number;
  readonly serverOSVersion?: string;
  readonly serverRole?: string;
  readonly storageSyncServiceUid?: string;
}

/** Registered Server resource. */
export interface RegisteredServer extends ArmResource {
  readonly properties?: RegisteredServerProperties;
}

/** Array of RegisteredServer. */
export interface RegisteredServerArray {
  readonly value?: readonly RegisteredServer[];
}

/** SyncGroup Properties object. */
export interface SyncGroupProperties {
  readonly syncGroupStatus?: string;
  readonly uniqueId?: string;
}

/** Sync Group object. */
export interface SyncGroup extends ArmResource {
  readonly properties?: SyncGroupProperties;
}

/** Array of SyncGroup. */
export interface SyncGroupArray {
  readonly value?: readonly SyncGroup[];
}

/** CloudEndpoint Properties object. */
export interface CloudEndpointProperties {
  readonly backupEnabled?: boolean;
  readonly friendlyName?: string;
  readonly lastWorkflowId?: string;
  readonly partnershipId?: string;
  readonly provisioningState?: string;
  readonly storageAccount?: string;
  readonly storageAccountKey?: string;
  readonly storageAccountResourceId?: string;
  readonly storageAccountShareName?: string;
  readonly storageAccountTenantId?: string;
}

/** Cloud Endpoint object. */
export interface CloudEndpoint extends ArmResource {
  readonly properties?: CloudEndpointProperties;
}

/** Array of CloudEndpoint. */
export interface CloudEndpointArray {
  readonly value?: readonly CloudEndpoint[];
}

/** ServerEndpoint Properties object. */
export interface ServerEndpointProperties {
  readonly byteProgress?: number;
  readonly byteTotal?: number;
  readonly cloudTiering?: FeatureStatus;
  readonly currentProgressType?: ProgressType;
  readonly friendlyName?: string;
  readonly itemDownloadErrorCount?: number;
  readonly itemProgressCount?: number;
  readonly itemTotalCount?: number;
  readonly itemUploadErrorCount?: number;
  readonly lastSyncSuccess?: string;
  readonly lastWorkflowId?: string;
  readonly provisioningState?: string;
  readonly serverLocalPath?: string;
  readonly serverResourceId?: string;
  readonly syncErrorContext?: string;
  readonly syncErrorDirection?: ProgressType;
  readonly syncErrorState?: string;
  readonly syncErrorStateTimestamp?: string;
  readonly totalProgress?: number;
  readonly volumeFreeSpacePercent?: number;
}

/** Server Endpoint object. */
export interface ServerEndpoint extends ArmResource {
  readonly properties?: ServerEndpointProperties;
}

/** Array of ServerEndpoint. */
export interface ServerEndpointArray {
  readonly value?: readonly ServerEndpoint[];
}

/** Workflow Properties object. */
export interface WorkflowProperties {
  readonly lastOperationId?: string;
  readonly lastStepName?: string;
  readonly operation?: OperationDirection;
  readonly status?: WorkflowStatus;
  readonly steps?: string;
}

/** Workflow resource. */
export interface Workflow extends ArmResource {
  readonly properties?: WorkflowProperties;
}

/** Backup request. */
export interface BackupRequest {
  readonly azureFileShare?: string;
}

/** Post Backup Response Properties object. */
export interface PostBackupResponseProperties {
  readonly cloudEndpointName?: string;
}

/** Post Backup Response. */
export interface PostBackupResponse {
  readonly backupMetadata?: PostBackupResponseProperties;
}

/** Restore file spec. */
export interface RestoreFileSpec {
  readonly isdir?: boolean;
  readonly path?: string;
}

/** Post Restore Request. */
export interface PostRestoreRequest {
  readonly azureFileShareUri?: string;
  readonly failedFileList?: string;
  readonly partition?: string;
  readonly replicaGroup?: string;
  readonly requestId?: string;
  readonly restoreFileSpec?: readonly RestoreFileSpec[];
  readonly sourceAzureFileShareUri?: string;
  readonly status?: string;
}

/** Pre Restore request object. */
export interface PreRestoreRequest {
  readonly azureFileShareUri?: string;
  readonly backupMetadataPropertyBag?: string;
  readonly partition?: string;
  readonly pauseWaitForSyncDrainTimePeriodInSeconds?: number;
  readonly replicaGroup?: string;
  readonly requestId?: string;
  readonly restoreFileSpec?: readonly RestoreFileSpec[];
  readonly sourceAzureFileShareUri?: string;
  readonly status?: string;
}

/** Error Details object. */
export interface StorageSyncErrorDetails {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error type. */
export interface StorageSyncError {
  readonly code?: string;
  readonly details?: StorageSyncErrorDetails;
  readonly message?: string;
}

/** Long-running operation accepted with `202`; poll `location` or `azureAsyncOperation`. */
export interface AcceptedOperation {
  readonly kind: "accepted";
  readonly status: number;
  readonly location?: string;
  readonly azureAsyncOperation?: string;
  readonly retryAfter?: string;
}

/** Operation that finished synchronously. */
export interface CompletedOperation<T> {
  readonly kind: "completed";
  readonly status: number;
  readonly value?: T;
}

/** Outcome of an operation that may be long-running. */
export type OperationResult<T> = CompletedOperation<T> | AcceptedOperation;

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link StorageSyncClient}. */
export interface ClientOptions {
  readonly baseUrl?: string;
  readonly apiVersion?: string;
  readonly token?: string;
  readonly tokenProvider?: (context: TokenContext) => Promise<string>;
  readonly headers?: Record<string, string>;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  readonly maxRetryDelayMs?: number;
  readonly maxResponseChars?: number;
  readonly maxRequestChars?: number;
  readonly fetch?: FetchLike;
  readonly sleep?: (ms: number) => Promise<void>;
}

/** Context handed to a {@link ClientOptions.tokenProvider} on every refresh. */
export interface TokenContext {
  /** How many times the provider has been invoked on this client. */
  readonly attempt: number;
  /** The token that was rejected with `401`, if the refresh was forced by one. */
  readonly staleToken?: string;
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

const RETRY: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const BAD: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const HNAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const AVERSION = /^[0-9]{4}-[0-9]{2}-[0-9]{2}(?:-preview)?$/;
const BEARER = /^Bearer\s+/i;
const CTRL = /[\u0000-\u0008\u000a-\u001f\u007f]/;
const DEPTH = "JSON nesting depth exceeded";
const ABORTED = "The operation was aborted";

interface Raw {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

function clean(value: unknown, depth = 0): unknown {
  if (depth > 64) {
    throw new Error(DEPTH);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => clean(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (BAD.has(key)) continue;
      out[key] = clean(entry, depth + 1);
    }
    return out;
  }
  return value;
}

function hval(value: string): string {
  if (CTRL.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

function hname(name: string): string {
  if (!HNAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function segment(key: string, value: string): void {
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    decoded = value;
  }
  for (const probe of [value, decoded]) {
    if (probe === "." || probe === ".." || /[/\\\u0000-\u001f\u007f]/.test(probe)) {
      throw new Error(`Path traversal segment rejected: ${key}`);
    }
    if (probe.split(/[%]+/i).some((part) => part === "2e" || part === "2E")) {
      throw new Error(`Path traversal segment rejected: ${key}`);
    }
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fill(template: string, values: readonly string[]): string {
  let index = 0;
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = values[index++];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    segment(key, value);
    return encodeURIComponent(value);
  });
}

function decode(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return clean(JSON.parse(text));
  } catch (error) {
    if (error instanceof Error && error.message === DEPTH) {
      throw error;
    }
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function encode(body: unknown, maxChars: number): string | undefined {
  if (body === undefined) {
    return undefined;
  }
  const text = JSON.stringify(body);
  if (text === undefined) {
    return undefined;
  }
  if (text.length > maxChars) {
    throw new Error("Request body exceeds maximum allowed size");
  }
  return text;
}

function outcome<T>(raw: Raw): OperationResult<T> {
  if (raw.status === 202) {
    return {
      kind: "accepted",
      status: raw.status,
      location: raw.headers.get("Location") ?? undefined,
      azureAsyncOperation: raw.headers.get("Azure-AsyncOperation") ?? undefined,
      retryAfter: raw.headers.get("Retry-After") ?? undefined,
    };
  }
  return { kind: "completed", status: raw.status, value: raw.data as T | undefined };
}

function retryDelayMs(headers: Headers, attempt: number, base: number, cap: number): number {
  const raw = headers.get("Retry-After");
  if (raw !== null) {
    const seconds = Number(raw.trim());
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(seconds * 1000, cap);
    }
    const at = Date.parse(raw);
    if (Number.isFinite(at)) {
      return Math.min(Math.max(at - Date.now(), 0), cap);
    }
  }
  return Math.min(base * 2 ** attempt, cap);
}

function abortReason(signal: AbortSignal, fallback: string): Error {
  const reason: unknown = signal.reason;
  if (reason instanceof Error) {
    return reason;
  }
  return new Error(fallback);
}

/** Raised when an attempt exceeds `timeoutMs`; retried like a transient outage. */
export class RequestTimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RequestTimeoutError";
  }
}

/** Typed client for the Microsoft Storage Sync management API. */
export class StorageSyncClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly t: string | undefined;
  private readonly tp: ((context: TokenContext) => Promise<string>) | undefined;
  private readonly h: Readonly<Record<string, string>>;
  private readonly tm: number;
  private readonly rt: number;
  private readonly bd: number;
  private readonly rd: number;
  private readonly mc: number;
  private readonly xc: number;
  private readonly f: FetchLike;
  private readonly sl: (ms: number) => Promise<void>;
  private ct: string | undefined;
  private ip: Promise<string> | undefined;
  private refreshes = 0;

  constructor(o: ClientOptions = {}) {
    this.baseUrl = o.baseUrl ?? "https://management.azure.com";
    this.apiVersion = o.apiVersion ?? "2017-06-05-preview";
    if (!AVERSION.test(this.apiVersion)) {
      throw new Error("Invalid api-version value");
    }
    this.t = o.token === undefined ? undefined : hval(o.token.replace(BEARER, ""));
    this.tp = o.tokenProvider;
    this.h = o.headers ?? {};
    this.tm = o.timeoutMs ?? 15_000;
    this.rt = o.maxRetries ?? 2;
    this.bd = o.baseDelayMs ?? 50;
    this.rd = o.maxRetryDelayMs ?? 2_000;
    this.mc = o.maxResponseChars ?? 8_000_000;
    this.xc = o.maxRequestChars ?? 2_000_000;
    this.f = o.fetch ?? globalThis.fetch;
    this.sl = o.sleep ?? wait;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL credentials are not allowed");
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (BAD.has(key)) {
        throw new Error(`Unsafe query parameter rejected: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Discard the cached token so the next request performs a refresh. */
  invalidateToken(): void {
    this.ct = undefined;
  }

  /** Number of token-provider invocations performed so far. */
  get refreshCount(): number {
    return this.refreshes;
  }

  /**
   * Resolve the bearer token. Concurrent callers share one in-flight refresh
   * (single flight), and a forced refresh (after `401`) joins that flight too.
   */
  private async tk(force: boolean, stale: string | undefined): Promise<string | undefined> {
    if (!force && this.ct !== undefined) {
      return this.ct;
    }
    if (this.tp === undefined) {
      return this.t;
    }
    if (this.ip === undefined) {
      this.refreshes += 1;
      const attempt = this.refreshes;
      const provider = this.tp;
      this.ip = provider({ attempt, staleToken: stale })
        .then((token) => {
          const cleaned = hval(token.replace(BEARER, ""));
          this.ct = cleaned;
          return cleaned;
        })
        .finally(() => {
          this.ip = undefined;
        });
    }
    return this.ip;
  }

  /** `GET /providers/Microsoft.StorageSync/operations`. */
  async listOperations(o?: RequestOptions): Promise<OperationEntityListResult> {
    return this.g(OPS, [], o);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/storageSyncServices`. */
  async listStorageSyncServicesBySubscription(
    sub: string,
    o?: RequestOptions
  ): Promise<StorageSyncServiceArray> {
    return this.g(SUBSVC, [sub], o);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices`. */
  async listStorageSyncServicesByResourceGroup(
    sub: string,
    rg: string,
    o?: RequestOptions
  ): Promise<StorageSyncServiceArray> {
    return this.g(SVCS, [sub, rg], o);
  }

  /** `DELETE .../storageSyncServices/{storageSyncServiceName}`. */
  async deleteStorageSyncService(sub: string, rg: string, svc: string, o?: RequestOptions): Promise<void> {
    await this.s("DELETE", SVC, [sub, rg, svc], o);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}`. */
  async getStorageSyncService(
    sub: string,
    rg: string,
    svc: string,
    o?: RequestOptions
  ): Promise<StorageSyncService> {
    return this.g(SVC, [sub, rg, svc], o);
  }

  /** `PATCH .../storageSyncServices/{storageSyncServiceName}`. */
  async updateStorageSyncService(
    sub: string,
    rg: string,
    svc: string,
    body: StorageSyncService,
    o?: RequestOptions
  ): Promise<StorageSyncService> {
    return this.s("PATCH", SVC, [sub, rg, svc], o, body);
  }

  /** `PUT .../storageSyncServices/{storageSyncServiceName}`. */
  async createStorageSyncService(
    sub: string,
    rg: string,
    svc: string,
    body: StorageSyncService,
    o?: RequestOptions
  ): Promise<StorageSyncService> {
    return this.s("PUT", SVC, [sub, rg, svc], o, body);
  }

  /** `GET .../storageSyncServices/{name}/registeredServers`. */
  async listRegisteredServers(
    sub: string,
    rg: string,
    svc: string,
    o?: RequestOptions
  ): Promise<RegisteredServerArray> {
    return this.g(RS, [sub, rg, svc], o);
  }

  /** `DELETE .../registeredServers/{serverId}`. */
  async deleteRegisteredServer(
    sub: string,
    rg: string,
    svc: string,
    serverId: string,
    o?: RequestOptions
  ): Promise<OperationResult<null>> {
    return this.l("DELETE", R, [sub, rg, svc, serverId], o);
  }

  /** `GET .../registeredServers/{serverId}`. */
  async getRegisteredServer(
    sub: string,
    rg: string,
    svc: string,
    serverId: string,
    o?: RequestOptions
  ): Promise<RegisteredServer> {
    return this.g(R, [sub, rg, svc, serverId], o);
  }

  /** `PUT .../registeredServers/{serverId}`. */
  async createRegisteredServer(
    sub: string,
    rg: string,
    svc: string,
    serverId: string,
    body: RegisteredServer,
    o?: RequestOptions
  ): Promise<OperationResult<RegisteredServer>> {
    return this.l("PUT", R, [sub, rg, svc, serverId], o, body);
  }

  /** `GET .../storageSyncServices/{name}/syncGroups`. */
  async listSyncGroups(sub: string, rg: string, svc: string, o?: RequestOptions): Promise<SyncGroupArray> {
    return this.g(SG, [sub, rg, svc], o);
  }

  /** `DELETE .../syncGroups/{syncGroupName}`. */
  async deleteSyncGroup(sub: string, rg: string, svc: string, sg: string, o?: RequestOptions): Promise<void> {
    await this.s("DELETE", G, [sub, rg, svc, sg], o);
  }

  /** `GET .../syncGroups/{syncGroupName}`. */
  async getSyncGroup(sub: string, rg: string, svc: string, sg: string, o?: RequestOptions): Promise<SyncGroup> {
    return this.g(G, [sub, rg, svc, sg], o);
  }

  /** `PUT .../syncGroups/{syncGroupName}`. */
  async createSyncGroup(
    sub: string,
    rg: string,
    svc: string,
    sg: string,
    body: SyncGroup,
    o?: RequestOptions
  ): Promise<SyncGroup> {
    return this.s("PUT", G, [sub, rg, svc, sg], o, body);
  }

  /** `GET .../syncGroups/{syncGroupName}/cloudEndpoints`. */
  async listCloudEndpoints(
    sub: string,
    rg: string,
    svc: string,
    sg: string,
    o?: RequestOptions
  ): Promise<CloudEndpointArray> {
    return this.g(CE, [sub, rg, svc, sg], o);
  }

  /** `DELETE .../cloudEndpoints/{cloudEndpointName}`. */
  async deleteCloudEndpoint(
    sub: string,
    rg: string,
    svc: string,
    sg: string,
    ce: string,
    o?: RequestOptions
  ): Promise<OperationResult<null>> {
    return this.l("DELETE", C, [sub, rg, svc, sg, ce], o);
  }

  /** `GET .../cloudEndpoints/{cloudEndpointName}`. */
  async getCloudEndpoint(
    sub: string,
    rg: string,
    svc: string,
    sg: string,
    ce: string,
    o?: RequestOptions
  ): Promise<CloudEndpoint> {
    return this.g(C, [sub, rg, svc, sg, ce], o);
  }

  /** `PUT .../cloudEndpoints/{cloudEndpointName}`. */
  async createCloudEndpoint(
    sub: string,
    rg: string,
    svc: string,
    sg: string,
    ce: string,
    body: CloudEndpoint,
    o?: RequestOptions
  ): Promise<OperationResult<CloudEndpoint>> {
    return this.l("PUT", C, [sub, rg, svc, sg, ce], o, body);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/postbackup`. */
  async postBackup(
    sub: string,
    rg: string,
    svc: string,
    sg: string,
    ce: string,
    body: BackupRequest,
    o?: RequestOptions
  ): Promise<OperationResult<PostBackupResponse>> {
    return this.l("POST", `${C}/postbackup`, [sub, rg, svc, sg, ce], o, body);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/postrestore`. */
  async postRestore(
    sub: string,
    rg: string,
    svc: string,
    sg: string,
    ce: string,
    body: PostRestoreRequest,
    o?: RequestOptions
  ): Promise<OperationResult<null>> {
    return this.l("POST", `${C}/postrestore`, [sub, rg, svc, sg, ce], o, body);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/prebackup`. */
  async preBackup(
    sub: string,
    rg: string,
    svc: string,
    sg: string,
    ce: string,
    body: BackupRequest,
    o?: RequestOptions
  ): Promise<OperationResult<null>> {
    return this.l("POST", `${C}/prebackup`, [sub, rg, svc, sg, ce], o, body);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/prerestore`. */
  async preRestore(
    sub: string,
    rg: string,
    svc: string,
    sg: string,
    ce: string,
    body: PreRestoreRequest,
    o?: RequestOptions
  ): Promise<OperationResult<null>> {
    return this.l("POST", `${C}/prerestore`, [sub, rg, svc, sg, ce], o, body);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/restoreheartbeat`. */
  async restoreHeartbeat(
    sub: string,
    rg: string,
    svc: string,
    sg: string,
    ce: string,
    o?: RequestOptions
  ): Promise<void> {
    await this.s("POST", `${C}/restoreheartbeat`, [sub, rg, svc, sg, ce], o);
  }

  /** `GET .../syncGroups/{syncGroupName}/serverEndpoints`. */
  async listServerEndpoints(
    sub: string,
    rg: string,
    svc: string,
    sg: string,
    o?: RequestOptions
  ): Promise<ServerEndpointArray> {
    return this.g(SE, [sub, rg, svc, sg], o);
  }

  /** `DELETE .../serverEndpoints/{serverEndpointName}`. */
  async deleteServerEndpoint(
    sub: string,
    rg: string,
    svc: string,
    sg: string,
    se: string,
    o?: RequestOptions
  ): Promise<OperationResult<null>> {
    return this.l("DELETE", E, [sub, rg, svc, sg, se], o);
  }

  /** `GET .../serverEndpoints/{serverEndpointName}`. */
  async getServerEndpoint(
    sub: string,
    rg: string,
    svc: string,
    sg: string,
    se: string,
    o?: RequestOptions
  ): Promise<ServerEndpoint> {
    return this.g(E, [sub, rg, svc, sg, se], o);
  }

  /** `PATCH .../serverEndpoints/{serverEndpointName}`. */
  async updateServerEndpoint(
    sub: string,
    rg: string,
    svc: string,
    sg: string,
    se: string,
    body: ServerEndpoint,
    o?: RequestOptions
  ): Promise<OperationResult<ServerEndpoint>> {
    return this.l("PATCH", E, [sub, rg, svc, sg, se], o, body);
  }

  /** `PUT .../serverEndpoints/{serverEndpointName}`. */
  async createServerEndpoint(
    sub: string,
    rg: string,
    svc: string,
    sg: string,
    se: string,
    body: ServerEndpoint,
    o?: RequestOptions
  ): Promise<OperationResult<ServerEndpoint>> {
    return this.l("PUT", E, [sub, rg, svc, sg, se], o, body);
  }

  /** `POST .../serverEndpoints/{serverEndpointName}/recallAction`. */
  async recallServerEndpoint(
    sub: string,
    rg: string,
    svc: string,
    sg: string,
    se: string,
    o?: RequestOptions
  ): Promise<OperationResult<null>> {
    return this.l("POST", `${E}/recallAction`, [sub, rg, svc, sg, se], o);
  }

  /** `GET .../workflows/{workflowId}`. */
  async getWorkflow(sub: string, rg: string, svc: string, wf: string, o?: RequestOptions): Promise<Workflow> {
    return this.g(W, [sub, rg, svc, wf], o);
  }

  /** `POST .../workflows/{workflowId}/abort`. */
  async abortWorkflow(sub: string, rg: string, svc: string, wf: string, o?: RequestOptions): Promise<void> {
    await this.s("POST", `${W}/abort`, [sub, rg, svc, wf], o);
  }

  private async g<T>(template: string, values: readonly string[], o?: RequestOptions): Promise<T> {
    return this.s<T>("GET", template, values, o);
  }

  private async s<T>(
    method: string,
    template: string,
    values: readonly string[],
    o?: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const result = await this.q(method, fill(template, values), body, o?.signal);
    return result.data as T;
  }

  private async l<T>(
    method: string,
    template: string,
    values: readonly string[],
    o?: RequestOptions,
    body?: unknown
  ): Promise<OperationResult<T>> {
    return outcome<T>(await this.q(method, fill(template, values), body, o?.signal));
  }

  /** One transport attempt with its own timeout and forwarded cancellation. */
  private async attempt(
    method: string,
    url: URL,
    bodyText: string | undefined,
    signal: AbortSignal | undefined,
    force: boolean,
    stale: string | undefined
  ): Promise<Raw> {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort(new RequestTimeoutError(`Request timed out after ${this.tm}ms`));
    }, this.tm);
    const forward = (): void => {
      controller.abort(signal === undefined ? new Error(ABORTED) : abortReason(signal, ABORTED));
    };
    if (signal !== undefined) {
      if (signal.aborted) forward();
      else signal.addEventListener("abort", forward, { once: true });
    }
    try {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.h)) {
        headers.set(hname(key), hval(value));
      }
      headers.set("Accept", "application/json");
      if (bodyText !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const token = await this.tk(force, stale);
      if (token !== undefined && token.length > 0) {
        headers.set("Authorization", `Bearer ${hval(token)}`);
      }
      const response = await this.f(url, {
        method,
        headers,
        body: bodyText,
        signal: controller.signal,
      });
      const text = await response.text();
      if (text.length > this.mc) {
        throw new ApiError("Response body exceeds maximum allowed size", response.status, undefined);
      }
      return { status: response.status, headers: response.headers, data: decode(text, response.ok) };
    } finally {
      clearTimeout(timer);
      if (signal !== undefined) signal.removeEventListener("abort", forward);
    }
  }

  private async q(method: string, path: string, body: unknown, signal: AbortSignal | undefined): Promise<Raw> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
    const bodyText = encode(body, this.xc);
    if (signal?.aborted) {
      throw abortReason(signal, ABORTED);
    }

    let attempt = 0;
    let retries = 0;
    let refreshed = false;
    let force = false;
    let stale: string | undefined;
    for (;;) {
      let raw: Raw;
      try {
        raw = await this.attempt(method, url, bodyText, signal, force, stale);
      } catch (error) {
        force = false;
        stale = undefined;
        if (signal?.aborted) {
          throw error;
        }
        const retryable =
          error instanceof RequestTimeoutError || (error instanceof Error && error.name === "AbortError");
        const terminal = error instanceof ApiError || (!retryable && retries >= this.rt);
        if (terminal || retries >= this.rt) {
          throw error;
        }
        retries += 1;
        await this.sl(Math.min(this.bd * 2 ** attempt, this.rd));
        attempt += 1;
        continue;
      }
      force = false;
      stale = undefined;

      if (raw.status === 401 && !refreshed && this.tp !== undefined) {
        refreshed = true;
        force = true;
        stale = this.ct;
        this.invalidateToken();
        continue;
      }
      if (raw.status >= 200 && raw.status < 300) {
        return raw;
      }
      const failure = new ApiError(`HTTP ${raw.status} for ${method} ${path}`, raw.status, raw.data);
      if (!RETRY.has(raw.status) || retries >= this.rt) {
        throw failure;
      }
      retries += 1;
      await this.sl(retryDelayMs(raw.headers, attempt, this.bd, this.rd));
      attempt += 1;
    }
  }
}

/** Convenience factory mirroring `new StorageSyncClient(options)`. */
export function createClient(options: ClientOptions = {}): StorageSyncClient {
  return new StorageSyncClient(options);
}
