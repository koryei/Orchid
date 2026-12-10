/**
 * Zero-dependency TypeScript SDK for Amazon DocumentDB Elastic Clusters
 * (2022-11-28).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation mirrors the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-docdb-elastic-2022-11-28-openapi.json`.
 */
import { appendQuery, fillPath, resolveSameOrigin } from "./url";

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

/** Configuration for {@link DocDbElasticClient}. */
export interface DocDbElasticClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class DocDbElasticApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "DocDbElasticApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://docdb-elastic.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Lifecycle status of a cluster or snapshot. */
export type Status =
  | "CREATING"
  | "ACTIVE"
  | "DELETING"
  | "UPDATING"
  | "VPC_ENDPOINT_LIMIT_EXCEEDED"
  | "IP_ADDRESS_LIMIT_EXCEEDED"
  | "INVALID_SECURITY_GROUP_ID"
  | "INVALID_SUBNET_ID"
  | "INACCESSIBLE_ENCRYPTION_CREDS";

/** Authentication type for a cluster administrator. */
export type Auth = "PLAIN_TEXT" | "SECRET_ARN";

/** Map of tag name to tag value. */
export type TagMap = Record<string, string>;

/** Opaque pagination token. */
export type PaginationToken = string;

/** Returns information about a specific Elastic DocumentDB cluster. */
export interface Cluster {
  adminUserName?: string;
  authType?: Auth;
  clusterArn?: string;
  clusterEndpoint?: string;
  clusterName?: string;
  createTime?: string;
  kmsKeyId?: string;
  preferredMaintenanceWindow?: string;
  shardCapacity?: number;
  shardCount?: number;
  status?: Status;
  subnetIds?: string[];
  vpcSecurityGroupIds?: string[];
}

/** Short cluster projection returned by list operations. */
export interface ClusterInList {
  clusterArn?: string;
  clusterName?: string;
  status?: Status;
}

/** Returns information about a specific Elastic DocumentDB snapshot. */
export interface ClusterSnapshot {
  adminUserName?: string;
  clusterArn?: string;
  clusterCreationTime?: string;
  kmsKeyId?: string;
  snapshotArn?: string;
  snapshotCreationTime?: string;
  snapshotName?: string;
  status?: Status;
  subnetIds?: string[];
  vpcSecurityGroupIds?: string[];
}

/** Short snapshot projection returned by list operations. */
export interface ClusterSnapshotInList {
  clusterArn?: string;
  snapshotArn?: string;
  snapshotCreationTime?: string;
  snapshotName?: string;
  status?: Status;
}

export interface CreateClusterRequest extends JsonObject {
  adminUserName: string;
  adminUserPassword: string;
  authType: Auth;
  clientToken?: string;
  clusterName: string;
  kmsKeyId?: string;
  preferredMaintenanceWindow?: string;
  shardCapacity: number;
  shardCount: number;
  subnetIds?: string[];
  tags?: TagMap;
  vpcSecurityGroupIds?: string[];
}

export interface CreateClusterResponse extends JsonObject {
  cluster?: Cluster;
}

export interface CreateClusterSnapshotRequest extends JsonObject {
  clusterArn: string;
  snapshotName: string;
  tags?: TagMap;
}

export interface CreateClusterSnapshotResponse extends JsonObject {
  snapshot?: ClusterSnapshot;
}

export interface UpdateClusterRequest extends JsonObject {
  adminUserPassword?: string;
  authType?: Auth;
  clientToken?: string;
  preferredMaintenanceWindow?: string;
  shardCapacity?: number;
  shardCount?: number;
  subnetIds?: string[];
  vpcSecurityGroupIds?: string[];
}

export interface UpdateClusterResponse extends JsonObject {
  cluster?: Cluster;
}

export interface GetClusterResponse extends JsonObject {
  cluster?: Cluster;
}

export interface DeleteClusterResponse extends JsonObject {
  cluster?: Cluster;
}

export interface GetClusterSnapshotResponse extends JsonObject {
  snapshot?: ClusterSnapshot;
}

export interface DeleteClusterSnapshotResponse extends JsonObject {
  snapshot?: ClusterSnapshot;
}

export interface ListClusterSnapshotsQuery {
  clusterArn?: string;
  maxResults?: number;
  nextToken?: PaginationToken;
}

export interface ListClusterSnapshotsResponse extends JsonObject {
  nextToken?: PaginationToken;
  snapshots?: ClusterSnapshotInList[];
}

export interface ListClustersQuery {
  maxResults?: number;
  nextToken?: PaginationToken;
}

export interface ListClustersResponse extends JsonObject {
  clusters?: ClusterInList[];
  nextToken?: PaginationToken;
}

export interface ListTagsForResourceResponse extends JsonObject {
  tags?: TagMap;
}

export interface TagResourceRequest extends JsonObject {
  tags: TagMap;
}

export interface RestoreClusterFromSnapshotRequest extends JsonObject {
  clusterName: string;
  kmsKeyId?: string;
  subnetIds?: string[];
  tags?: TagMap;
  vpcSecurityGroupIds?: string[];
}

export interface RestoreClusterFromSnapshotResponse extends JsonObject {
  cluster?: Cluster;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/cluster", operationId: "CreateCluster" },
  { method: "POST", path: "/cluster-snapshot", operationId: "CreateClusterSnapshot" },
  { method: "DELETE", path: "/cluster/{clusterArn}", operationId: "DeleteCluster" },
  { method: "GET", path: "/cluster/{clusterArn}", operationId: "GetCluster" },
  { method: "PUT", path: "/cluster/{clusterArn}", operationId: "UpdateCluster" },
  {
    method: "DELETE",
    path: "/cluster-snapshot/{snapshotArn}",
    operationId: "DeleteClusterSnapshot",
  },
  {
    method: "GET",
    path: "/cluster-snapshot/{snapshotArn}",
    operationId: "GetClusterSnapshot",
  },
  { method: "GET", path: "/cluster-snapshots", operationId: "ListClusterSnapshots" },
  { method: "GET", path: "/clusters", operationId: "ListClusters" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  {
    method: "POST",
    path: "/cluster-snapshot/{snapshotArn}/restore",
    operationId: "RestoreClusterFromSnapshot",
  },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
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

/**
 * Client for the Amazon DocumentDB Elastic Clusters API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class DocDbElasticClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: DocDbElasticClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://docdb-elastic.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    body?: JsonObject,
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
        headers.set("X-Amz-Target", `DocDBElastic.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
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
        throw new DocDbElasticApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof DocDbElasticApiError) {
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

  /** Creates a new Elastic DocumentDB cluster and returns its Cluster structure. */
  createCluster(
    body: CreateClusterRequest,
    options?: RequestOptions
  ): Promise<CreateClusterResponse> {
    return this.request<CreateClusterResponse>("CreateCluster", "POST", "/cluster", body, options);
  }

  /** Creates a snapshot of a cluster. */
  createClusterSnapshot(
    body: CreateClusterSnapshotRequest,
    options?: RequestOptions
  ): Promise<CreateClusterSnapshotResponse> {
    return this.request<CreateClusterSnapshotResponse>(
      "CreateClusterSnapshot",
      "POST",
      "/cluster-snapshot",
      body,
      options
    );
  }

  /** Deletes an Elastic DocumentDB cluster. */
  deleteCluster(clusterArn: string, options?: RequestOptions): Promise<DeleteClusterResponse> {
    return this.request<DeleteClusterResponse>(
      "DeleteCluster",
      "DELETE",
      fillPath("/cluster/{clusterArn}", { clusterArn }),
      undefined,
      options
    );
  }

  /** Returns information about a specific Elastic DocumentDB cluster. */
  getCluster(clusterArn: string, options?: RequestOptions): Promise<GetClusterResponse> {
    return this.request<GetClusterResponse>(
      "GetCluster",
      "GET",
      fillPath("/cluster/{clusterArn}", { clusterArn }),
      undefined,
      options
    );
  }

  /** Modifies an Elastic DocumentDB cluster. */
  updateCluster(
    clusterArn: string,
    body: UpdateClusterRequest,
    options?: RequestOptions
  ): Promise<UpdateClusterResponse> {
    return this.request<UpdateClusterResponse>(
      "UpdateCluster",
      "PUT",
      fillPath("/cluster/{clusterArn}", { clusterArn }),
      body,
      options
    );
  }

  /** Deletes an Elastic DocumentDB snapshot. */
  deleteClusterSnapshot(
    snapshotArn: string,
    options?: RequestOptions
  ): Promise<DeleteClusterSnapshotResponse> {
    return this.request<DeleteClusterSnapshotResponse>(
      "DeleteClusterSnapshot",
      "DELETE",
      fillPath("/cluster-snapshot/{snapshotArn}", { snapshotArn }),
      undefined,
      options
    );
  }

  /** Returns information about a specific Elastic DocumentDB snapshot. */
  getClusterSnapshot(
    snapshotArn: string,
    options?: RequestOptions
  ): Promise<GetClusterSnapshotResponse> {
    return this.request<GetClusterSnapshotResponse>(
      "GetClusterSnapshot",
      "GET",
      fillPath("/cluster-snapshot/{snapshotArn}", { snapshotArn }),
      undefined,
      options
    );
  }

  /** Returns information about Elastic DocumentDB snapshots for a specified cluster. */
  listClusterSnapshots(
    query: ListClusterSnapshotsQuery = {},
    options?: RequestOptions
  ): Promise<ListClusterSnapshotsResponse> {
    const path = appendQuery("/cluster-snapshots", {
      clusterArn: query.clusterArn,
      maxResults: query.maxResults,
      nextToken: query.nextToken,
    });
    return this.request<ListClusterSnapshotsResponse>(
      "ListClusterSnapshots",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** Returns information about provisioned Elastic DocumentDB clusters. */
  listClusters(
    query: ListClustersQuery = {},
    options?: RequestOptions
  ): Promise<ListClustersResponse> {
    const path = appendQuery("/clusters", {
      maxResults: query.maxResults,
      nextToken: query.nextToken,
    });
    return this.request<ListClustersResponse>("ListClusters", "GET", path, undefined, options);
  }

  /** Lists all tags on an Elastic DocumentDB resource. */
  listTagsForResource(
    resourceArn: string,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>(
      "ListTagsForResource",
      "GET",
      fillPath("/tags/{resourceArn}", { resourceArn }),
      undefined,
      options
    );
  }

  /** Adds metadata tags to an Elastic DocumentDB resource. */
  tagResource(
    resourceArn: string,
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "TagResource",
      "POST",
      fillPath("/tags/{resourceArn}", { resourceArn }),
      body,
      options
    );
  }

  /** Restores an Elastic DocumentDB cluster from a snapshot. */
  restoreClusterFromSnapshot(
    snapshotArn: string,
    body: RestoreClusterFromSnapshotRequest,
    options?: RequestOptions
  ): Promise<RestoreClusterFromSnapshotResponse> {
    return this.request<RestoreClusterFromSnapshotResponse>(
      "RestoreClusterFromSnapshot",
      "POST",
      fillPath("/cluster-snapshot/{snapshotArn}/restore", { snapshotArn }),
      body,
      options
    );
  }

  /** Removes metadata tags from an Elastic DocumentDB resource. */
  untagResource(
    resourceArn: string,
    tagKeys: readonly string[],
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = appendQuery(fillPath("/tags/{resourceArn}", { resourceArn }), {
      tagKeys: [...tagKeys],
    });
    return this.request<JsonObject>("UntagResource", "DELETE", path, undefined, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: DocDbElasticClientConfig = {}): DocDbElasticClient {
  return new DocDbElasticClient(config);
}
