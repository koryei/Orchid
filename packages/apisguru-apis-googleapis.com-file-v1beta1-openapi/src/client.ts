/**
 * Zero-dependency TypeScript SDK for the Cloud Filestore API v1beta1
 * (`apisguru-apis-googleapis.com-file-v1beta1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { encodePathValue } from "./path";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v1beta1/{name}", operationId: "file.projects.locations.operations.delete" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "file.projects.locations.operations.get" },
  { method: "PATCH", path: "/v1beta1/{name}", operationId: "file.projects.locations.instances.snapshots.patch" },
  { method: "GET", path: "/v1beta1/{name}/locations", operationId: "file.projects.locations.list" },
  { method: "GET", path: "/v1beta1/{name}/operations", operationId: "file.projects.locations.operations.list" },
  { method: "POST", path: "/v1beta1/{name}:cancel", operationId: "file.projects.locations.operations.cancel" },
  { method: "POST", path: "/v1beta1/{name}:restore", operationId: "file.projects.locations.instances.restore" },
  { method: "POST", path: "/v1beta1/{name}:revert", operationId: "file.projects.locations.instances.revert" },
  { method: "GET", path: "/v1beta1/{parent}/backups", operationId: "file.projects.locations.backups.list" },
  { method: "POST", path: "/v1beta1/{parent}/backups", operationId: "file.projects.locations.backups.create" },
  { method: "GET", path: "/v1beta1/{parent}/instances", operationId: "file.projects.locations.instances.list" },
  { method: "POST", path: "/v1beta1/{parent}/instances", operationId: "file.projects.locations.instances.create" },
  { method: "GET", path: "/v1beta1/{parent}/shares", operationId: "file.projects.locations.instances.shares.list" },
  { method: "POST", path: "/v1beta1/{parent}/shares", operationId: "file.projects.locations.instances.shares.create" },
  { method: "GET", path: "/v1beta1/{parent}/snapshots", operationId: "file.projects.locations.instances.snapshots.list" },
  { method: "POST", path: "/v1beta1/{parent}/snapshots", operationId: "file.projects.locations.instances.snapshots.create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON document as returned by Google APIs. */
export type Json = unknown;

/** A long-running operation resource. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly metadata?: Record<string, unknown>;
  readonly response?: Record<string, unknown>;
  readonly error?: { code?: number; message?: string; details?: readonly unknown[] };
}

/** A generic empty message. */
export interface Empty {
  readonly [key: string]: never;
}

/** The request message for `Operations.cancel`. */
export interface CancelOperationRequest {
  readonly [key: string]: never;
}

/** A Google Cloud location resource. */
export interface Location {
  readonly name?: string;
  readonly locationId?: string;
  readonly displayName?: string;
  readonly labels?: Record<string, string>;
  readonly metadata?: Record<string, unknown>;
}

/** The response message for `Locations.list`. */
export interface ListLocationsResponse {
  readonly locations?: readonly Location[];
  readonly nextPageToken?: string;
}

/** The response message for `Operations.list`. */
export interface ListOperationsResponse {
  readonly operations?: readonly Operation[];
  readonly nextPageToken?: string;
}

/** A Filestore backup. */
export interface Backup {
  readonly name?: string;
  readonly description?: string;
  readonly state?: string;
  readonly capacityGb?: string;
  readonly storageBytes?: string;
  readonly sourceInstance?: string;
  readonly sourceFileShare?: string;
  readonly labels?: Record<string, string>;
}

/** A Filestore instance. */
export interface Instance {
  readonly name?: string;
  readonly description?: string;
  readonly state?: string;
  readonly tier?: string;
  readonly capacityGb?: string;
  readonly labels?: Record<string, string>;
  readonly protocol?: string;
}

/** A Filestore share. */
export interface Share {
  readonly name?: string;
  readonly description?: string;
  readonly state?: string;
  readonly capacityGb?: string;
  readonly mountName?: string;
  readonly labels?: Record<string, string>;
}

/** A Filestore snapshot. */
export interface Snapshot {
  readonly name?: string;
  readonly description?: string;
  readonly state?: string;
  readonly filesystemUsedBytes?: string;
  readonly labels?: Record<string, string>;
}

/** The response message for `Backups.list`. */
export interface ListBackupsResponse {
  readonly backups?: readonly Backup[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** The response message for `Instances.list`. */
export interface ListInstancesResponse {
  readonly instances?: readonly Instance[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** The response message for `Shares.list`. */
export interface ListSharesResponse {
  readonly shares?: readonly Share[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** The response message for `Snapshots.list`. */
export interface ListSnapshotsResponse {
  readonly snapshots?: readonly Snapshot[];
  readonly nextPageToken?: string;
}

/** Request body for `Instances.restore`. */
export interface RestoreInstanceRequest {
  readonly fileShare?: string;
  readonly sourceBackup?: string;
  readonly sourceSnapshot?: string;
}

/** Request body for `Instances.revert`. */
export interface RevertInstanceRequest {
  readonly targetSnapshotId?: string;
}

/**
 * Standard Google discovery-system query parameters accepted by every
 * operation in the OpenAPI document.
 */
export interface CommonParams {
  /** V1 error format (`1` or `2`), sent as `$.xgafv`. */
  dollarXgafv?: string;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for the response (`json`, `media`, `proto`). */
  alt?: string;
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying your project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Opaque quota identifier for server-side applications. */
  quotaUser?: string;
  /** Upload protocol (`raw`, `multipart`), sent as `upload_protocol`. */
  uploadProtocol?: string;
  /** Legacy upload protocol for media. */
  uploadType?: string;
}

/** Parameters for `Operations.delete`. */
export interface DeleteOperationParams extends CommonParams {
  /** The name of the operation resource to be deleted. */
  name: string;
  /** If true, any snapshots of the instance are also deleted. */
  force?: boolean;
}

/** Parameters for `Operations.get`. */
export interface GetOperationParams extends CommonParams {
  /** The name of the operation resource. */
  name: string;
}

/** Parameters for `Snapshots.patch`. */
export interface PatchSnapshotParams extends CommonParams {
  /** Full resource name of the snapshot. */
  name: string;
  /** Mask of fields to update. */
  updateMask?: string;
  /** Snapshot fields to update. */
  body?: Snapshot;
}

/** Parameters for `Locations.list`. */
export interface ListLocationsParams extends CommonParams {
  /** The resource that owns the locations collection. */
  name: string;
  /** Filter to narrow down results. */
  filter?: string;
  /** Include locations which are not yet revealed. */
  includeUnrevealedLocations?: boolean;
  /** Maximum number of results to return. */
  pageSize?: number;
  /** Page token from a previous response. */
  pageToken?: string;
}

/** Parameters for `Operations.list`. */
export interface ListOperationsParams extends CommonParams {
  /** The name of the operation's parent resource. */
  name: string;
  /** The standard list filter. */
  filter?: string;
  /** The standard list page size. */
  pageSize?: number;
  /** The standard list page token. */
  pageToken?: string;
}

/** Parameters for `Operations.cancel`. */
export interface CancelOperationParams extends CommonParams {
  /** The name of the operation resource to be cancelled. */
  name: string;
  /** Cancellation request body. */
  body?: CancelOperationRequest;
}

/** Parameters for `Instances.restore`. */
export interface RestoreInstanceParams extends CommonParams {
  /** Resource name of the instance. */
  name: string;
  /** Restore request body. */
  body?: RestoreInstanceRequest;
}

/** Parameters for `Instances.revert`. */
export interface RevertInstanceParams extends CommonParams {
  /** Resource name of the instance. */
  name: string;
  /** Revert request body. */
  body?: RevertInstanceRequest;
}

/** Parameters shared by the collection `list` operations. */
export interface ListCollectionParams extends CommonParams {
  /** The parent resource name. */
  parent: string;
  /** List filter. */
  filter?: string;
  /** Sort order, e.g. `name` or `name desc`. */
  orderBy?: string;
  /** Maximum number of items to return. */
  pageSize?: number;
  /** Page token from a previous response. */
  pageToken?: string;
}

/** Parameters for `Backups.list`. */
export type ListBackupsParams = ListCollectionParams;

/** Parameters for `Instances.list`. */
export type ListInstancesParams = ListCollectionParams;

/** Parameters for `Shares.list`. */
export type ListSharesParams = ListCollectionParams;

/** Parameters for `Snapshots.list`. */
export type ListSnapshotsParams = ListCollectionParams;

/** Parameters for `Backups.create`. */
export interface CreateBackupParams extends CommonParams {
  /** The backup's project and location. */
  parent: string;
  /** The ID to use for the backup. */
  backupId?: string;
  /** Backup resource to create. */
  body?: Backup;
}

/** Parameters for `Instances.create`. */
export interface CreateInstanceParams extends CommonParams {
  /** The instance's project and location. */
  parent: string;
  /** The ID of the instance to create. */
  instanceId?: string;
  /** Instance resource to create. */
  body?: Instance;
}

/** Parameters for `Shares.create`. */
export interface CreateShareParams extends CommonParams {
  /** The Filestore instance to create the share for. */
  parent: string;
  /** The ID to use for the share. */
  shareId?: string;
  /** Share resource to create. */
  body?: Share;
}

/** Parameters for `Snapshots.create`. */
export interface CreateSnapshotParams extends CommonParams {
  /** The Filestore instance to create the snapshot of. */
  parent: string;
  /** The ID to use for the snapshot. */
  snapshotId?: string;
  /** Snapshot resource to create. */
  body?: Snapshot;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** OAuth access token sent as a bearer header and `access_token` query. */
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

const DEFAULT_BASE_URL = "https://file.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface RequestInput {
  readonly method: string;
  readonly path: string;
  readonly pathParams: Readonly<Record<string, QueryValue>>;
  readonly query: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
}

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

/** Merge the standard discovery query parameters with operation-specific ones. */
function toQuery(common: CommonParams, extra: Record<string, QueryValue>): Record<string, QueryValue> {
  return {
    "$.xgafv": common.dollarXgafv,
    access_token: common.accessToken,
    alt: common.alt,
    callback: common.callback,
    fields: common.fields,
    key: common.key,
    oauth_token: common.oauthToken,
    prettyPrint: common.prettyPrint,
    quotaUser: common.quotaUser,
    upload_protocol: common.uploadProtocol,
    uploadType: common.uploadType,
    ...extra,
  };
}

/**
 * Typed client for the Cloud Filestore API v1beta1.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const locations = await client.listLocations({ name: "projects/demo" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Substitute `{placeholders}` of an OpenAPI path template. */
  resolvePath(template: string, params: Readonly<Record<string, QueryValue>>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined || value === null || value === "") {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return encodePathValue(value);
    });
  }

  /** `DELETE /v1beta1/{name}` — deletes a long-running operation. */
  async deleteOperation(params: DeleteOperationParams, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>({
      method: "DELETE",
      path: "/v1beta1/{name}",
      pathParams: { name: params.name },
      query: toQuery(params, { force: params.force }),
      ...options,
    });
  }

  /** `GET /v1beta1/{name}` — gets the latest state of a long-running operation. */
  async getOperation(params: GetOperationParams, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>({
      method: "GET",
      path: "/v1beta1/{name}",
      pathParams: { name: params.name },
      query: toQuery(params, {}),
      ...options,
    });
  }

  /** `PATCH /v1beta1/{name}` — updates the settings of a specific snapshot. */
  async patchSnapshot(params: PatchSnapshotParams, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>({
      method: "PATCH",
      path: "/v1beta1/{name}",
      pathParams: { name: params.name },
      query: toQuery(params, { updateMask: params.updateMask }),
      body: params.body,
      ...options,
    });
  }

  /** `GET /v1beta1/{name}/locations` — lists supported locations. */
  async listLocations(params: ListLocationsParams, options: RequestOptions = {}): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>({
      method: "GET",
      path: "/v1beta1/{name}/locations",
      pathParams: { name: params.name },
      query: toQuery(params, {
        filter: params.filter,
        includeUnrevealedLocations: params.includeUnrevealedLocations,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      }),
      ...options,
    });
  }

  /** `GET /v1beta1/{name}/operations` — lists operations matching a filter. */
  async listOperations(params: ListOperationsParams, options: RequestOptions = {}): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>({
      method: "GET",
      path: "/v1beta1/{name}/operations",
      pathParams: { name: params.name },
      query: toQuery(params, {
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      }),
      ...options,
    });
  }

  /** `POST /v1beta1/{name}:cancel` — starts asynchronous cancellation of an operation. */
  async cancelOperation(params: CancelOperationParams, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>({
      method: "POST",
      path: "/v1beta1/{name}:cancel",
      pathParams: { name: params.name },
      query: toQuery(params, {}),
      body: params.body,
      ...options,
    });
  }

  /** `POST /v1beta1/{name}:restore` — restores a file share from a backup. */
  async restoreInstance(params: RestoreInstanceParams, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>({
      method: "POST",
      path: "/v1beta1/{name}:restore",
      pathParams: { name: params.name },
      query: toQuery(params, {}),
      body: params.body,
      ...options,
    });
  }

  /** `POST /v1beta1/{name}:revert` — reverts an instance to a snapshot. */
  async revertInstance(params: RevertInstanceParams, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>({
      method: "POST",
      path: "/v1beta1/{name}:revert",
      pathParams: { name: params.name },
      query: toQuery(params, {}),
      body: params.body,
      ...options,
    });
  }

  /** `GET /v1beta1/{parent}/backups` — lists backups. */
  async listBackups(params: ListBackupsParams, options: RequestOptions = {}): Promise<ListBackupsResponse> {
    return this.request<ListBackupsResponse>({
      method: "GET",
      path: "/v1beta1/{parent}/backups",
      pathParams: { parent: params.parent },
      query: toQuery(params, this.collectionQuery(params)),
      ...options,
    });
  }

  /** `POST /v1beta1/{parent}/backups` — creates a backup. */
  async createBackup(params: CreateBackupParams, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>({
      method: "POST",
      path: "/v1beta1/{parent}/backups",
      pathParams: { parent: params.parent },
      query: toQuery(params, { backupId: params.backupId }),
      body: params.body,
      ...options,
    });
  }

  /** `GET /v1beta1/{parent}/instances` — lists instances. */
  async listInstances(params: ListInstancesParams, options: RequestOptions = {}): Promise<ListInstancesResponse> {
    return this.request<ListInstancesResponse>({
      method: "GET",
      path: "/v1beta1/{parent}/instances",
      pathParams: { parent: params.parent },
      query: toQuery(params, this.collectionQuery(params)),
      ...options,
    });
  }

  /** `POST /v1beta1/{parent}/instances` — creates an instance. */
  async createInstance(params: CreateInstanceParams, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>({
      method: "POST",
      path: "/v1beta1/{parent}/instances",
      pathParams: { parent: params.parent },
      query: toQuery(params, { instanceId: params.instanceId }),
      body: params.body,
      ...options,
    });
  }

  /** `GET /v1beta1/{parent}/shares` — lists shares of an instance. */
  async listShares(params: ListSharesParams, options: RequestOptions = {}): Promise<ListSharesResponse> {
    return this.request<ListSharesResponse>({
      method: "GET",
      path: "/v1beta1/{parent}/shares",
      pathParams: { parent: params.parent },
      query: toQuery(params, this.collectionQuery(params)),
      ...options,
    });
  }

  /** `POST /v1beta1/{parent}/shares` — creates a share. */
  async createShare(params: CreateShareParams, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>({
      method: "POST",
      path: "/v1beta1/{parent}/shares",
      pathParams: { parent: params.parent },
      query: toQuery(params, { shareId: params.shareId }),
      body: params.body,
      ...options,
    });
  }

  /** `GET /v1beta1/{parent}/snapshots` — lists snapshots of an instance. */
  async listSnapshots(params: ListSnapshotsParams, options: RequestOptions = {}): Promise<ListSnapshotsResponse> {
    return this.request<ListSnapshotsResponse>({
      method: "GET",
      path: "/v1beta1/{parent}/snapshots",
      pathParams: { parent: params.parent },
      query: toQuery(params, this.collectionQuery(params)),
      ...options,
    });
  }

  /** `POST /v1beta1/{parent}/snapshots` — creates a snapshot. */
  async createSnapshot(params: CreateSnapshotParams, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>({
      method: "POST",
      path: "/v1beta1/{parent}/snapshots",
      pathParams: { parent: params.parent },
      query: toQuery(params, { snapshotId: params.snapshotId }),
      body: params.body,
      ...options,
    });
  }

  private collectionQuery(params: ListCollectionParams): Record<string, QueryValue> {
    return {
      filter: params.filter,
      orderBy: params.orderBy,
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    };
  }

  private async request<T>(input: RequestInput & RequestOptions): Promise<T> {
    const path = this.resolvePath(input.path, input.pathParams);
    const query: Record<string, QueryValue> = { ...input.query };
    if (this.apiKey !== undefined && query["key"] === undefined) {
      query["key"] = this.apiKey;
    }
    if (this.accessToken !== undefined && query["access_token"] === undefined) {
      query["access_token"] = this.accessToken;
    }
    const url = this.buildUrl(path, query);
    const bodyText = input.body === undefined ? undefined : JSON.stringify(input.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      input.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }

        const init: RequestInit = { method: input.method, headers, signal: controller.signal };
        if (bodyText !== undefined) {
          init.body = bodyText;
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
        throw new ApiError(`HTTP ${response.status} for ${input.method} ${path}`, response.status, parsed);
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
        input.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${input.method} ${path}`);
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
