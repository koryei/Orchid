/**
 * Zero-dependency TypeScript SDK for the Cloud Filestore API
 * (`apisguru-apis-googleapis.com-file-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "file.projects.locations.operations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "file.projects.locations.operations.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "file.projects.locations.instances.snapshots.patch" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "file.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "file.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "file.projects.locations.operations.cancel" },
  { method: "POST", path: "/v1/{name}:restore", operationId: "file.projects.locations.instances.restore" },
  { method: "POST", path: "/v1/{name}:revert", operationId: "file.projects.locations.instances.revert" },
  { method: "GET", path: "/v1/{parent}/backups", operationId: "file.projects.locations.backups.list" },
  { method: "POST", path: "/v1/{parent}/backups", operationId: "file.projects.locations.backups.create" },
  { method: "GET", path: "/v1/{parent}/instances", operationId: "file.projects.locations.instances.list" },
  { method: "POST", path: "/v1/{parent}/instances", operationId: "file.projects.locations.instances.create" },
  { method: "GET", path: "/v1/{parent}/snapshots", operationId: "file.projects.locations.instances.snapshots.list" },
  { method: "POST", path: "/v1/{parent}/snapshots", operationId: "file.projects.locations.instances.snapshots.create" },
];

/** HTTP verbs used by the API. */
export type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON object as returned by Google APIs. */
export type JsonObject = Record<string, unknown>;

/** Google RPC status payload attached to failed operations. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly JsonObject[];
}

/** A long-running operation resource. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly error?: Status;
  readonly metadata?: JsonObject;
  readonly response?: JsonObject;
}

/** A generic empty message returned by write operations. */
export interface Empty {
  readonly [key: string]: unknown;
}

/** A Google Cloud location resource. */
export interface Location {
  readonly name?: string;
  readonly locationId?: string;
  readonly displayName?: string;
  readonly labels?: Record<string, string>;
  readonly metadata?: JsonObject;
}

/** A Filestore instance. */
export interface Instance {
  readonly name?: string;
  readonly description?: string;
  readonly state?: string;
  readonly statusMessage?: string;
  readonly tier?: string;
  readonly labels?: Record<string, string>;
  readonly etag?: string;
  readonly createTime?: string;
  readonly kmsKeyName?: string;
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
  readonly kmsKey?: string;
  readonly labels?: Record<string, string>;
  readonly createTime?: string;
}

/** A Filestore snapshot. */
export interface Snapshot {
  readonly name?: string;
  readonly description?: string;
  readonly state?: string;
  readonly labels?: Record<string, string>;
  readonly filesystemUsedBytes?: string;
  readonly createTime?: string;
}

/** Request payload for restoring a file share from a backup. */
export interface RestoreInstanceRequest {
  readonly fileShare?: string;
  readonly sourceBackup?: string;
}

/** Request payload for reverting a file share to a snapshot. */
export interface RevertInstanceRequest {
  readonly targetSnapshotId?: string;
}

/** Request payload for cancelling a long-running operation. */
export interface CancelOperationRequest {
  readonly [key: string]: unknown;
}

/** Response of `GET /v1/{name}/locations`. */
export interface ListLocationsResponse {
  readonly locations?: readonly Location[];
  readonly nextPageToken?: string;
}

/** Response of `GET /v1/{name}/operations`. */
export interface ListOperationsResponse {
  readonly operations?: readonly Operation[];
  readonly nextPageToken?: string;
}

/** Response of `GET /v1/{parent}/instances`. */
export interface ListInstancesResponse {
  readonly instances?: readonly Instance[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** Response of `GET /v1/{parent}/backups`. */
export interface ListBackupsResponse {
  readonly backups?: readonly Backup[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** Response of `GET /v1/{parent}/snapshots`. */
export interface ListSnapshotsResponse {
  readonly snapshots?: readonly Snapshot[];
  readonly nextPageToken?: string;
}

/**
 * Query parameters supported by every operation of the discovery document
 * (`$.xgafv`, `access_token`, `alt`, `callback`, `fields`, `key`,
 * `oauth_token`, `prettyPrint`, `quotaUser`, `upload_protocol`, `uploadType`).
 */
export interface CommonParams {
  xgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

/** Parameters of `DELETE /v1/{name}`. */
export interface DeleteOperationParams extends CommonParams {
  force?: boolean;
}

/** Parameters of `PATCH /v1/{name}`. */
export interface PatchSnapshotParams extends CommonParams {
  updateMask?: string;
}

/** Parameters of list operations. */
export interface ListParams extends CommonParams {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters of `GET /v1/{name}/locations`. */
export interface ListLocationsParams extends CommonParams {
  filter?: string;
  includeUnrevealedLocations?: boolean;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters of `POST /v1/{parent}/backups`. */
export interface CreateBackupParams extends CommonParams {
  backupId?: string;
}

/** Parameters of `POST /v1/{parent}/instances`. */
export interface CreateInstanceParams extends CommonParams {
  instanceId?: string;
}

/** Parameters of `POST /v1/{parent}/snapshots`. */
export interface CreateSnapshotParams extends CommonParams {
  snapshotId?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth access token sent as a bearer credential. */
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
const UNSAFE_PATH_CHARS = /[\r\n\u0000]/;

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

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const raw = values[key];
    if (typeof raw !== "string" || raw.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    if (UNSAFE_PATH_CHARS.test(raw) || raw.split("/").includes("..")) {
      throw new Error(`Unsafe path parameter: ${key}`);
    }
    return raw
      .split("/")
      .map((segment: string) => encodeURIComponent(segment))
      .join("/");
  });
}

function toQuery(params: CommonParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/**
 * Typed client for the Cloud Filestore API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ACCESS_TOKEN });
 * const locations = await client.listLocations("projects/demo");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
    const origin = new URL(base).origin;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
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

  /** `DELETE /v1/{name}` — delete a long-running operation. */
  async deleteOperation(
    name: string,
    params: DeleteOperationParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "DELETE",
      "/v1/{name}",
      { name },
      { ...toQuery(params), force: params.force },
      undefined,
      options
    );
  }

  /** `GET /v1/{name}` — get the latest state of a long-running operation. */
  async getOperation(name: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("GET", "/v1/{name}", { name }, toQuery(params), undefined, options);
  }

  /** `PATCH /v1/{name}` — update the settings of a snapshot. */
  async patchSnapshot(
    name: string,
    body: Snapshot,
    params: PatchSnapshotParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "PATCH",
      "/v1/{name}",
      { name },
      { ...toQuery(params), updateMask: params.updateMask },
      body,
      options
    );
  }

  /** `GET /v1/{name}/locations` — list supported locations. */
  async listLocations(
    name: string,
    params: ListLocationsParams = {},
    options: RequestOptions = {}
  ): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>(
      "GET",
      "/v1/{name}/locations",
      { name },
      {
        ...toQuery(params),
        filter: params.filter,
        includeUnrevealedLocations: params.includeUnrevealedLocations,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      undefined,
      options
    );
  }

  /** `GET /v1/{name}/operations` — list operations on a resource. */
  async listOperations(
    name: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(
      "GET",
      "/v1/{name}/operations",
      { name },
      { ...toQuery(params), filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:cancel` — start asynchronous cancellation of an operation. */
  async cancelOperation(
    name: string,
    body: CancelOperationRequest = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>("POST", "/v1/{name}:cancel", { name }, toQuery(params), body, options);
  }

  /** `POST /v1/{name}:restore` — restore a file share from a backup. */
  async restoreInstance(
    name: string,
    body: RestoreInstanceRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:restore", { name }, toQuery(params), body, options);
  }

  /** `POST /v1/{name}:revert` — revert a file system to a snapshot. */
  async revertInstance(
    name: string,
    body: RevertInstanceRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:revert", { name }, toQuery(params), body, options);
  }

  /** `GET /v1/{parent}/backups` — list backups in a project/location. */
  async listBackups(
    parent: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListBackupsResponse> {
    return this.request<ListBackupsResponse>(
      "GET",
      "/v1/{parent}/backups",
      { parent },
      {
        ...toQuery(params),
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/backups` — create a backup. */
  async createBackup(
    parent: string,
    body: Backup,
    params: CreateBackupParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1/{parent}/backups",
      { parent },
      { ...toQuery(params), backupId: params.backupId },
      body,
      options
    );
  }

  /** `GET /v1/{parent}/instances` — list instances in a project/location. */
  async listInstances(
    parent: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListInstancesResponse> {
    return this.request<ListInstancesResponse>(
      "GET",
      "/v1/{parent}/instances",
      { parent },
      {
        ...toQuery(params),
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/instances` — create an instance. */
  async createInstance(
    parent: string,
    body: Instance,
    params: CreateInstanceParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1/{parent}/instances",
      { parent },
      { ...toQuery(params), instanceId: params.instanceId },
      body,
      options
    );
  }

  /** `GET /v1/{parent}/snapshots` — list snapshots of an instance. */
  async listSnapshots(
    parent: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListSnapshotsResponse> {
    return this.request<ListSnapshotsResponse>(
      "GET",
      "/v1/{parent}/snapshots",
      { parent },
      {
        ...toQuery(params),
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/snapshots` — create a snapshot. */
  async createSnapshot(
    parent: string,
    body: Snapshot,
    params: CreateSnapshotParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1/{parent}/snapshots",
      { parent },
      { ...toQuery(params), snapshotId: params.snapshotId },
      body,
      options
    );
  }

  private async request<T>(
    method: HttpMethod,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, pathParams);
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${template}`);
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
