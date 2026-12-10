/**
 * Zero-dependency TypeScript SDK for the Google Compute Engine Replica Pool
 * API (v1beta1).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation of the OpenAPI document at
 * `specs/valid/apisguru-apis-googleapis.com-replicapool-v1beta1-openapi.json`
 * is exposed as one typed method, and {SDK_ENDPOINTS} lists them all.
 */
import { appendQuery, fillPath } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link ReplicaPoolClient}. */
export interface ReplicaPoolClientConfig {
  baseUrl?: string;
  apiKey?: string;
  accessToken?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ReplicaPoolApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ReplicaPoolApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://www.googleapis.com/replicapool/v1beta1/projects";

const API_PREFIX = "/replicapool/v1beta1/projects";

const POOLS_PATH = "/{projectName}/zones/{zone}/pools";
const POOL_PATH = "/{projectName}/zones/{zone}/pools/{poolName}";
const REPLICAS_PATH = "/{projectName}/zones/{zone}/pools/{poolName}/replicas";
const REPLICA_PATH = "/{projectName}/zones/{zone}/pools/{poolName}/replicas/{replicaName}";
const REPLICA_RESTART_PATH =
  "/{projectName}/zones/{zone}/pools/{poolName}/replicas/{replicaName}/restart";
const POOL_RESIZE_PATH = "/{projectName}/zones/{zone}/pools/{poolName}/resize";
const POOL_TEMPLATE_PATH = "/{projectName}/zones/{zone}/pools/{poolName}/updateTemplate";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Query parameters shared by every Google API operation. */
export interface GoogleQueryParams {
  /** Data format for the response; only `json` is supported. */
  alt?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying the project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Opaque string identifying a user for quota purposes. */
  quotaUser?: string;
  /** Deprecated; use `quotaUser` instead. */
  userIp?: string;
}

/** A Compute Engine network access configuration. */
export interface AccessConfig extends JsonObject {
  name?: string;
  natIp?: string;
  type?: string;
}

/** An action executed during replica initialization. */
export interface Action extends JsonObject {
  commands?: string[];
  envVariables?: EnvVariable[];
  timeoutMilliSeconds?: number;
}

/** How a persistent disk is attached to a replica. */
export interface DiskAttachment extends JsonObject {
  deviceName?: string;
  index?: number;
}

/** An environment variable for an action. */
export interface EnvVariable extends JsonObject {
  hidden?: boolean;
  name?: string;
  value?: string;
}

/** A pre-existing disk attached read-only to every replica. */
export interface ExistingDisk extends JsonObject {
  attachment?: DiskAttachment;
  source?: string;
}

/** An HTTP health check definition. */
export interface HealthCheck extends JsonObject {
  checkIntervalSec?: number;
  description?: string;
  healthyThreshold?: number;
  host?: string;
  name?: string;
  path?: string;
  port?: number;
  timeoutSec?: number;
  unhealthyThreshold?: number;
}

/** A label applied to a replica pool. */
export interface Label extends JsonObject {
  key?: string;
  value?: string;
}

/** A Compute Engine metadata entry. */
export interface Metadata extends JsonObject {
  fingerPrint?: string;
  items?: MetadataItem[];
}

/** A Compute Engine metadata key/value item. */
export interface MetadataItem extends JsonObject {
  key?: string;
  value?: string;
}

/** A Compute Engine network interface. */
export interface NetworkInterface extends JsonObject {
  accessConfigs?: AccessConfig[];
  network?: string;
  networkIp?: string;
}

/** A persistent disk created and attached read-write to each replica. */
export interface NewDisk extends JsonObject {
  attachment?: DiskAttachment;
  autoDelete?: boolean;
  boot?: boolean;
  initializeParams?: NewDiskInitializeParams;
}

/** Initialization parameters for a new disk. */
export interface NewDiskInitializeParams extends JsonObject {
  diskSizeGb?: string;
  diskType?: string;
  sourceImage?: string;
}

/** A replica pool resource. */
export interface Pool extends JsonObject {
  autoRestart?: boolean;
  baseInstanceName?: string;
  currentNumReplicas?: number;
  description?: string;
  healthChecks?: HealthCheck[];
  initialNumReplicas?: number;
  labels?: Label[];
  name?: string;
  numReplicas?: number;
  resourceViews?: string[];
  selfLink?: string;
  targetPool?: string;
  targetPools?: string[];
  template?: Template;
  type?: string;
}

/** Body of the pool delete operation. */
export interface PoolsDeleteRequest extends JsonObject {
  abandonInstances?: string[];
}

/** Response of the pool list operation. */
export interface PoolsListResponse extends JsonObject {
  nextPageToken?: string;
  resources?: Pool[];
}

/** An individual replica inside a pool. */
export interface Replica extends JsonObject {
  name?: string;
  selfLink?: string;
  status?: ReplicaStatus;
}

/** Current status of a replica. */
export interface ReplicaStatus extends JsonObject {
  details?: string;
  state?: string;
  templateVersion?: string;
  vmLink?: string;
  vmStartTime?: string;
}

/** Body of the replica delete operation. */
export interface ReplicasDeleteRequest extends JsonObject {
  abandonInstance?: boolean;
}

/** Response of the replica list operation. */
export interface ReplicasListResponse extends JsonObject {
  nextPageToken?: string;
  resources?: Replica[];
}

/** A Compute Engine service account. */
export interface ServiceAccount extends JsonObject {
  email?: string;
  scopes?: string[];
}

/** A Compute Engine instance tag. */
export interface Tag extends JsonObject {
  fingerPrint?: string;
  items?: string[];
}

/** The template used for creating replicas in a pool. */
export interface Template extends JsonObject {
  action?: Action;
  healthChecks?: HealthCheck[];
  version?: string;
  vmParams?: VmParams;
}

/** Parameters for creating a Compute Engine instance. */
export interface VmParams extends JsonObject {
  baseInstanceName?: string;
  canIpForward?: boolean;
  description?: string;
  disksToAttach?: ExistingDisk[];
  disksToCreate?: NewDisk[];
  machineType?: string;
  metadata?: Metadata;
  networkInterfaces?: NetworkInterface[];
  onHostMaintenance?: string;
  serviceAccounts?: ServiceAccount[];
  tags?: Tag;
}

/** Path parameters identifying a replica pool. */
export interface PoolPathParams {
  projectName: string;
  zone: string;
  poolName: string;
}

/** Path parameters identifying a single replica. */
export interface ReplicaPathParams extends PoolPathParams {
  replicaName: string;
}

export interface ListPoolsParams extends GoogleQueryParams {
  projectName: string;
  zone: string;
  maxResults?: number;
  pageToken?: string;
}

export interface InsertPoolParams extends GoogleQueryParams {
  projectName: string;
  zone: string;
  body: Pool;
}

export interface GetPoolParams extends GoogleQueryParams, PoolPathParams {}

export interface DeletePoolParams extends GoogleQueryParams, PoolPathParams {
  body?: PoolsDeleteRequest;
}

export interface ListReplicasParams extends GoogleQueryParams, PoolPathParams {
  maxResults?: number;
  pageToken?: string;
}

export interface GetReplicaParams extends GoogleQueryParams, ReplicaPathParams {}

export interface DeleteReplicaParams extends GoogleQueryParams, ReplicaPathParams {
  body?: ReplicasDeleteRequest;
}

export interface RestartReplicaParams extends GoogleQueryParams, ReplicaPathParams {}

export interface ResizePoolParams extends GoogleQueryParams, PoolPathParams {
  numReplicas?: number;
}

export interface UpdateTemplateParams extends GoogleQueryParams, PoolPathParams {
  body: Template;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "GET", path: POOLS_PATH, operationId: "replicapool.pools.list" },
  { method: "POST", path: POOLS_PATH, operationId: "replicapool.pools.insert" },
  { method: "GET", path: POOL_PATH, operationId: "replicapool.pools.get" },
  { method: "POST", path: POOL_PATH, operationId: "replicapool.pools.delete" },
  { method: "GET", path: REPLICAS_PATH, operationId: "replicapool.replicas.list" },
  { method: "GET", path: REPLICA_PATH, operationId: "replicapool.replicas.get" },
  { method: "POST", path: REPLICA_PATH, operationId: "replicapool.replicas.delete" },
  { method: "POST", path: REPLICA_RESTART_PATH, operationId: "replicapool.replicas.restart" },
  { method: "POST", path: POOL_RESIZE_PATH, operationId: "replicapool.pools.resize" },
  { method: "POST", path: POOL_TEMPLATE_PATH, operationId: "replicapool.pools.updatetemplate" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

function commonQuery(params: GoogleQueryParams, apiKey: string | undefined): Record<string, string | number | boolean | undefined> {
  return {
    alt: params.alt,
    fields: params.fields,
    key: params.key ?? apiKey,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    userIp: params.userIp,
  };
}

/**
 * Client for the Google Replica Pool API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class ReplicaPoolClient {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ReplicaPoolClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiKey = config.apiKey;
    this.accessToken = config.accessToken;
    this.defaultHeaders = {
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves an endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return `${new URL(this.baseUrl).origin}${API_PREFIX}${path}`;
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.accessToken !== undefined && this.accessToken.length > 0) {
          headers.set("Authorization", `Bearer ${this.accessToken}`);
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          ...(payload === undefined ? {} : { body: payload }),
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new ReplicaPoolApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ReplicaPoolApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Lists all replica pools in a zone. */
  listPools(params: ListPoolsParams, options?: RequestOptions): Promise<PoolsListResponse> {
    const path = appendQuery(
      fillPath(POOLS_PATH, { projectName: params.projectName, zone: params.zone }),
      { maxResults: params.maxResults, pageToken: params.pageToken, ...commonQuery(params, this.apiKey) }
    );
    return this.request<PoolsListResponse>("replicapool.pools.list", "GET", path, undefined, options);
  }

  /** Inserts a new replica pool. */
  insertPool(params: InsertPoolParams, options?: RequestOptions): Promise<Pool> {
    const path = appendQuery(
      fillPath(POOLS_PATH, { projectName: params.projectName, zone: params.zone }),
      commonQuery(params, this.apiKey)
    );
    return this.request<Pool>("replicapool.pools.insert", "POST", path, params.body, options);
  }

  /** Gets information about a single replica pool. */
  getPool(params: GetPoolParams, options?: RequestOptions): Promise<Pool> {
    const path = appendQuery(fillPath(POOL_PATH, pathValues(params)), commonQuery(params, this.apiKey));
    return this.request<Pool>("replicapool.pools.get", "GET", path, undefined, options);
  }

  /** Deletes a replica pool. */
  async deletePool(params: DeletePoolParams, options?: RequestOptions): Promise<void> {
    const path = appendQuery(fillPath(POOL_PATH, pathValues(params)), commonQuery(params, this.apiKey));
    await this.request<undefined>(
      "replicapool.pools.delete",
      "POST",
      path,
      params.body,
      options
    );
  }

  /** Lists all replicas in a pool. */
  listReplicas(
    params: ListReplicasParams,
    options?: RequestOptions
  ): Promise<ReplicasListResponse> {
    const path = appendQuery(fillPath(REPLICAS_PATH, pathValues(params)), {
      maxResults: params.maxResults,
      pageToken: params.pageToken,
      ...commonQuery(params, this.apiKey),
    });
    return this.request<ReplicasListResponse>(
      "replicapool.replicas.list",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** Gets information about a specific replica. */
  getReplica(params: GetReplicaParams, options?: RequestOptions): Promise<Replica> {
    const path = appendQuery(
      fillPath(REPLICA_PATH, replicaPathValues(params)),
      commonQuery(params, this.apiKey)
    );
    return this.request<Replica>("replicapool.replicas.get", "GET", path, undefined, options);
  }

  /** Deletes a replica from the pool. */
  deleteReplica(params: DeleteReplicaParams, options?: RequestOptions): Promise<Replica> {
    const path = appendQuery(
      fillPath(REPLICA_PATH, replicaPathValues(params)),
      commonQuery(params, this.apiKey)
    );
    return this.request<Replica>(
      "replicapool.replicas.delete",
      "POST",
      path,
      params.body,
      options
    );
  }

  /** Restarts a replica in a pool. */
  restartReplica(params: RestartReplicaParams, options?: RequestOptions): Promise<Replica> {
    const path = appendQuery(
      fillPath(REPLICA_RESTART_PATH, replicaPathValues(params)),
      commonQuery(params, this.apiKey)
    );
    return this.request<Replica>(
      "replicapool.replicas.restart",
      "POST",
      path,
      undefined,
      options
    );
  }

  /** Resizes a pool to the requested number of replicas. */
  resizePool(params: ResizePoolParams, options?: RequestOptions): Promise<Pool> {
    const path = appendQuery(fillPath(POOL_RESIZE_PATH, pathValues(params)), {
      numReplicas: params.numReplicas,
      ...commonQuery(params, this.apiKey),
    });
    return this.request<Pool>("replicapool.pools.resize", "POST", path, undefined, options);
  }

  /** Updates the template used by the pool. */
  async updateTemplate(params: UpdateTemplateParams, options?: RequestOptions): Promise<void> {
    const path = appendQuery(
      fillPath(POOL_TEMPLATE_PATH, pathValues(params)),
      commonQuery(params, this.apiKey)
    );
    await this.request<undefined>(
      "replicapool.pools.updatetemplate",
      "POST",
      path,
      params.body,
      options
    );
  }
}

function pathValues(params: PoolPathParams): Record<string, string> {
  return { projectName: params.projectName, zone: params.zone, poolName: params.poolName };
}

function replicaPathValues(params: ReplicaPathParams): Record<string, string> {
  return {
    projectName: params.projectName,
    zone: params.zone,
    poolName: params.poolName,
    replicaName: params.replicaName,
  };
}

/** Creates a client with the given configuration. */
export function createClient(config: ReplicaPoolClientConfig = {}): ReplicaPoolClient {
  return new ReplicaPoolClient(config);
}
