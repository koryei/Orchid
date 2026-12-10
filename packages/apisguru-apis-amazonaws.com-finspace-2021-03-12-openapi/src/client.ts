/**
 * Zero-dependency TypeScript SDK for the Amazon FinSpace API (2021-03-12).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport that resolves the OpenAPI path template, query parameters and
 * optional JSON body described by
 * `specs/valid/apisguru-apis-amazonaws.com-finspace-2021-03-12-openapi.json`.
 */
import { appendQuery, fillPath, resolveSameOrigin, splitTemplate, type QueryParams } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Map of tag key to tag value. */
export type TagMap = Record<string, string>;

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link FinSpaceClient}. */
export interface FinSpaceClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class FinSpaceApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "FinSpaceApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://finspace.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Identifier for a FinSpace environment (1-26 characters). */
export type EnvironmentId = string;
/** Identifier for a kdb environment (1-32 characters). */
export type KxEnvironmentId = string;
/** Name of a kdb database. */
export type DatabaseName = string;
/** Name of a kdb cluster. */
export type ClusterName = string;
/** Name of a kdb user. */
export type UserName = string;
/** Identifier of a changeset. */
export type ChangesetId = string;
/** Idempotency token. */
export type ClientToken = string;
/** Opaque pagination token. */
export type PaginationToken = string;
/** Page size, 0-100. */
export type ResultLimit = number;
/** Milliseconds since the UTC epoch. */
export type Timestamp = string;

/** Authentication mode of an environment. */
export type FederationMode = "FEDERATED" | "LOCAL";
/** Kind of kdb cluster. */
export type KxClusterType = "HDB" | "RDB" | "GATEWAY";
/** Availability-zone assignment mode of a cluster. */
export type KxAzMode = "SINGLE" | "MULTI";
/** Type of change request applied to a database. */
export type ChangeType = "PUT" | "DELETE";
/** Lifecycle status of a kdb environment. */
export type EnvironmentStatus =
  | "CREATE_REQUESTED"
  | "CREATING"
  | "CREATED"
  | "DELETE_REQUESTED"
  | "DELETING"
  | "DELETED"
  | "FAILED_CREATION"
  | "RETRY_DELETION"
  | "FAILED_DELETION"
  | "UPDATE_NETWORK_REQUESTED"
  | "UPDATING_NETWORK"
  | "FAILED_UPDATING_NETWORK"
  | "SUSPENDED";
/** Status of the transit gateway attachment. */
export type NetworkStatus =
  | "NONE"
  | "UPDATE_REQUESTED"
  | "UPDATING"
  | "FAILED_UPDATE"
  | "SUCCESSFULLY_UPDATED";

/** SAML federation configuration. */
export interface FederationParameters {
  samlMetadataDocument?: string;
  samlMetadataURL?: string;
  applicationCallBackURL?: string;
  federationURN?: string;
  federationProviderName?: string;
  attributeMap?: Record<string, string>;
}

/** Superuser contact details. */
export interface SuperuserParameters {
  emailAddress?: string;
  firstName?: string;
  lastName?: string;
}

/** FinSpace environment record. */
export interface Environment {
  name?: string;
  environmentId?: EnvironmentId;
  awsAccountId?: string;
  status?: EnvironmentStatus;
  environmentUrl?: string;
  description?: string;
  environmentArn?: string;
  sageMakerStudioDomainUrl?: string;
  kmsKeyId?: string;
  dedicatedServiceAccountId?: string;
  federationMode?: FederationMode;
  federationParameters?: FederationParameters;
}

/** Request body of CreateEnvironment. */
export interface CreateEnvironmentRequest {
  name: string;
  description?: string;
  kmsKeyId?: string;
  tags?: TagMap;
  federationMode?: FederationMode;
  federationParameters?: FederationParameters;
  superuserParameters?: SuperuserParameters;
  dataBundles?: string[];
}

/** Response of CreateEnvironment. */
export interface CreateEnvironmentResponse {
  environmentId?: EnvironmentId;
  environmentArn?: string;
  environmentUrl?: string;
}

/** Response of ListEnvironments. */
export interface ListEnvironmentsResponse {
  environments?: Environment[];
  nextToken?: PaginationToken;
}

/** Response of GetEnvironment and UpdateEnvironment. */
export interface EnvironmentResponse {
  environment?: Environment;
}

/** Request body of UpdateEnvironment. */
export interface UpdateEnvironmentRequest {
  name?: string;
  description?: string;
  federationMode?: FederationMode;
  federationParameters?: FederationParameters;
}

/** One change applied to a database by a changeset. */
export interface ChangeRequest {
  changeType: ChangeType;
  s3Path?: string;
  dbPath: string;
}

/** Changeset error details. */
export interface ErrorInfo {
  errorMessage?: string;
  errorType?: string;
}

/** Changeset record. */
export interface KxChangeset {
  changesetId?: ChangesetId;
  databaseName?: DatabaseName;
  environmentId?: KxEnvironmentId;
  changeRequests?: ChangeRequest[];
  createdTimestamp?: string;
  activeFromTimestamp?: string;
  lastModifiedTimestamp?: string;
  status?: string;
  errorInfo?: ErrorInfo;
}

/** Response of CreateKxChangeset. */
export interface KxChangesetResponse {
  changesetId?: ChangesetId;
  databaseName?: DatabaseName;
  environmentId?: KxEnvironmentId;
  changeRequests?: ChangeRequest[];
  createdTimestamp?: string;
  lastModifiedTimestamp?: string;
  activeFromTimestamp?: string;
  status?: string;
  errorInfo?: ErrorInfo;
}

/** Response of ListKxChangesets. */
export interface ListKxChangesetsResponse {
  kxChangesets?: KxChangeset[];
  nextToken?: PaginationToken;
}

/** Database configuration mounted on a cluster. */
export interface KxDatabaseConfiguration {
  databaseName: DatabaseName;
  cacheConfigurations?: KxDatabaseCacheConfiguration[];
  changesetId?: ChangesetId;
}

/** Disk cache configuration of a database path. */
export interface KxDatabaseCacheConfiguration {
  cacheType: string;
  dbPaths: string[];
}

/** Cache storage attached to a cluster. */
export interface KxCacheStorageConfiguration {
  type: string;
  size: number;
}

/** Autoscaling configuration of a cluster. */
export interface AutoScalingConfiguration {
  minNodeCount?: number;
  maxNodeCount?: number;
  autoScalingMetric?: string;
  metricTarget?: number;
  scaleInCooldownSeconds?: number;
  scaleOutCooldownSeconds?: number;
}

/** Hardware configuration of a cluster. */
export interface CapacityConfiguration {
  nodeType?: string;
  nodeCount?: number;
}

/** VPC endpoint configuration of a cluster. */
export interface VpcConfiguration {
  vpcId?: string;
  securityGroupIds?: string[];
  subnetIds?: string[];
  ipAddressType?: string;
}

/** Customer code bundle of a cluster. */
export interface CodeConfiguration {
  s3Bucket?: string;
  s3Key?: string;
  s3ObjectVersion?: string;
}

/** Key/value pair passed to the cluster command line. */
export interface KxCommandLineArgument {
  key?: string;
  value?: string;
}

/** Savedown storage configuration of a cluster. */
export interface KxSavedownStorageConfiguration {
  type: string;
  size: number;
}

/** Request body of CreateKxCluster. */
export interface CreateKxClusterRequest {
  clientToken?: ClientToken;
  clusterName: ClusterName;
  clusterType: KxClusterType;
  databases?: KxDatabaseConfiguration[];
  cacheStorageConfigurations?: KxCacheStorageConfiguration[];
  autoScalingConfiguration?: AutoScalingConfiguration;
  clusterDescription?: string;
  capacityConfiguration?: CapacityConfiguration;
  releaseLabel: string;
  vpcConfiguration?: VpcConfiguration;
  initializationScript?: string;
  commandLineArguments?: KxCommandLineArgument[];
  code?: CodeConfiguration;
  executionRole?: string;
  savedownStorageConfiguration?: KxSavedownStorageConfiguration;
  azMode: KxAzMode;
  availabilityZoneId?: string;
  tags?: TagMap;
}

/** Cluster record returned by list operations. */
export interface KxCluster {
  status?: string;
  statusReason?: string;
  clusterName?: ClusterName;
  clusterType?: KxClusterType;
  clusterDescription?: string;
  releaseLabel?: string;
  initializationScript?: string;
  executionRole?: string;
  azMode?: KxAzMode;
  availabilityZoneId?: string;
  lastModifiedTimestamp?: string;
  createdTimestamp?: string;
}

/** Response of CreateKxCluster and GetKxCluster. */
export interface KxClusterResponse {
  environmentId?: KxEnvironmentId;
  status?: string;
  statusReason?: string;
  clusterName?: ClusterName;
  clusterType?: KxClusterType;
  databases?: KxDatabaseConfiguration[];
  cacheStorageConfigurations?: KxCacheStorageConfiguration[];
  autoScalingConfiguration?: AutoScalingConfiguration;
  clusterDescription?: string;
  capacityConfiguration?: CapacityConfiguration;
  releaseLabel?: string;
  vpcConfiguration?: VpcConfiguration;
  initializationScript?: string;
  commandLineArguments?: KxCommandLineArgument[];
  code?: CodeConfiguration;
  executionRole?: string;
  lastModifiedTimestamp?: string;
  savedownStorageConfiguration?: KxSavedownStorageConfiguration;
  azMode?: KxAzMode;
  availabilityZoneId?: string;
  createdTimestamp?: string;
}

/** Response of ListKxClusters. */
export interface ListKxClustersResponse {
  kxClusterSummaries?: KxCluster[];
  nextToken?: PaginationToken;
}

/** Request body of CreateKxDatabase. */
export interface CreateKxDatabaseRequest {
  databaseName: DatabaseName;
  description?: string;
  tags?: TagMap;
  clientToken: ClientToken;
}

/** Response of CreateKxDatabase, GetKxDatabase and UpdateKxDatabase. */
export interface KxDatabaseResponse {
  databaseName?: DatabaseName;
  databaseArn?: string;
  environmentId?: KxEnvironmentId;
  description?: string;
  createdTimestamp?: string;
  lastModifiedTimestamp?: string;
  lastCompletedChangesetId?: ChangesetId;
  numBytes?: number;
  numChangesets?: number;
  numFiles?: number;
}

/** Database list entry. */
export interface KxDatabaseListEntry {
  databaseName?: DatabaseName;
  createdTimestamp?: string;
  lastModifiedTimestamp?: string;
}

/** Response of ListKxDatabases. */
export interface ListKxDatabasesResponse {
  kxDatabases?: KxDatabaseListEntry[];
  nextToken?: PaginationToken;
}

/** Request body of CreateKxEnvironment. */
export interface CreateKxEnvironmentRequest {
  name: string;
  description?: string;
  kmsKeyId: string;
  tags?: TagMap;
  clientToken?: ClientToken;
}

/** kdb environment record. */
export interface KxEnvironment {
  name?: string;
  environmentId?: KxEnvironmentId;
  awsAccountId?: string;
  status?: EnvironmentStatus;
  tgwStatus?: NetworkStatus;
  dnsStatus?: NetworkStatus;
  errorMessage?: string;
  description?: string;
  environmentArn?: string;
  kmsKeyId?: string;
  dedicatedServiceAccountId?: string;
  transitGatewayConfiguration?: TransitGatewayConfiguration;
  customDNSConfiguration?: CustomDNSServer[];
  creationTimestamp?: string;
  updateTimestamp?: string;
  availabilityZoneIds?: string[];
  certificateAuthorityArn?: string;
}

/** Response of CreateKxEnvironment, GetKxEnvironment, UpdateKxEnvironment and UpdateKxEnvironmentNetwork. */
export interface KxEnvironmentResponse {
  name?: string;
  environmentId?: KxEnvironmentId;
  awsAccountId?: string;
  status?: EnvironmentStatus;
  tgwStatus?: NetworkStatus;
  dnsStatus?: NetworkStatus;
  errorMessage?: string;
  description?: string;
  environmentArn?: string;
  kmsKeyId?: string;
  dedicatedServiceAccountId?: string;
  transitGatewayConfiguration?: TransitGatewayConfiguration;
  customDNSConfiguration?: CustomDNSServer[];
  creationTimestamp?: string;
  updateTimestamp?: string;
  availabilityZoneIds?: string[];
}

/** Response of ListKxEnvironments. */
export interface ListKxEnvironmentsResponse {
  environments?: KxEnvironment[];
  nextToken?: PaginationToken;
}

/** Request body of UpdateKxEnvironment. */
export interface UpdateKxEnvironmentRequest {
  name?: string;
  description?: string;
  clientToken?: ClientToken;
}

/** Transit gateway attachment configuration. */
export interface TransitGatewayConfiguration {
  transitGatewayID: string;
  routableCIDRSpace: string;
}

/** DNS server used by Route 53 outbound resolvers. */
export interface CustomDNSServer {
  customDNSServerName: string;
  customDNSServerIP: string;
}

/** Request body of UpdateKxEnvironmentNetwork. */
export interface UpdateKxEnvironmentNetworkRequest {
  transitGatewayConfiguration?: TransitGatewayConfiguration;
  customDNSConfiguration?: CustomDNSServer[];
  clientToken?: ClientToken;
}

/** Request body of CreateKxUser. */
export interface CreateKxUserRequest {
  userName: UserName;
  iamRole: string;
  tags?: TagMap;
  clientToken?: ClientToken;
}

/** kdb user record. */
export interface KxUser {
  userArn?: string;
  userName?: UserName;
  iamRole?: string;
  createTimestamp?: string;
  updateTimestamp?: string;
}

/** Response of CreateKxUser, GetKxUser and UpdateKxUser. */
export interface KxUserResponse {
  userName?: UserName;
  userArn?: string;
  environmentId?: KxEnvironmentId;
  iamRole?: string;
}

/** Response of ListKxUsers. */
export interface ListKxUsersResponse {
  users?: KxUser[];
  nextToken?: PaginationToken;
}

/** Request body of UpdateKxUser. */
export interface UpdateKxUserRequest {
  iamRole: string;
  clientToken?: ClientToken;
}

/** Node record of a cluster. */
export interface KxNode {
  nodeId?: string;
  availabilityZoneId?: string;
  launchTime?: string;
}

/** Response of ListKxClusterNodes. */
export interface ListKxClusterNodesResponse {
  nodes?: KxNode[];
  nextToken?: PaginationToken;
}

/** Response of ListTagsForResource. */
export interface ListTagsForResourceResponse {
  tags?: TagMap;
}

/** Request body of TagResource. */
export interface TagResourceRequest {
  tags: TagMap;
}

/** Request body of UpdateKxClusterDatabases. */
export interface UpdateKxClusterDatabasesRequest {
  clientToken?: ClientToken;
  databases: KxDatabaseConfiguration[];
}

/** Response of GetKxConnectionString. */
export interface GetKxConnectionStringResponse {
  signedConnectionString?: string;
}

interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/environment", operationId: "CreateEnvironment" },
  { method: "GET", path: "/environment", operationId: "ListEnvironments" },
  {
    method: "POST",
    path: "/kx/environments/{environmentId}/databases/{databaseName}/changesets",
    operationId: "CreateKxChangeset",
  },
  {
    method: "GET",
    path: "/kx/environments/{environmentId}/databases/{databaseName}/changesets",
    operationId: "ListKxChangesets",
  },
  { method: "POST", path: "/kx/environments/{environmentId}/clusters", operationId: "CreateKxCluster" },
  { method: "GET", path: "/kx/environments/{environmentId}/clusters", operationId: "ListKxClusters" },
  { method: "POST", path: "/kx/environments/{environmentId}/databases", operationId: "CreateKxDatabase" },
  { method: "GET", path: "/kx/environments/{environmentId}/databases", operationId: "ListKxDatabases" },
  { method: "POST", path: "/kx/environments", operationId: "CreateKxEnvironment" },
  { method: "GET", path: "/kx/environments", operationId: "ListKxEnvironments" },
  { method: "POST", path: "/kx/environments/{environmentId}/users", operationId: "CreateKxUser" },
  { method: "GET", path: "/kx/environments/{environmentId}/users", operationId: "ListKxUsers" },
  { method: "DELETE", path: "/environment/{environmentId}", operationId: "DeleteEnvironment" },
  { method: "GET", path: "/environment/{environmentId}", operationId: "GetEnvironment" },
  { method: "PUT", path: "/environment/{environmentId}", operationId: "UpdateEnvironment" },
  {
    method: "DELETE",
    path: "/kx/environments/{environmentId}/clusters/{clusterName}",
    operationId: "DeleteKxCluster",
  },
  {
    method: "GET",
    path: "/kx/environments/{environmentId}/clusters/{clusterName}",
    operationId: "GetKxCluster",
  },
  {
    method: "DELETE",
    path: "/kx/environments/{environmentId}/databases/{databaseName}#clientToken",
    operationId: "DeleteKxDatabase",
  },
  { method: "DELETE", path: "/kx/environments/{environmentId}", operationId: "DeleteKxEnvironment" },
  { method: "GET", path: "/kx/environments/{environmentId}", operationId: "GetKxEnvironment" },
  { method: "PUT", path: "/kx/environments/{environmentId}", operationId: "UpdateKxEnvironment" },
  {
    method: "DELETE",
    path: "/kx/environments/{environmentId}/users/{userName}",
    operationId: "DeleteKxUser",
  },
  {
    method: "GET",
    path: "/kx/environments/{environmentId}/users/{userName}",
    operationId: "GetKxUser",
  },
  {
    method: "PUT",
    path: "/kx/environments/{environmentId}/users/{userName}",
    operationId: "UpdateKxUser",
  },
  {
    method: "GET",
    path: "/kx/environments/{environmentId}/databases/{databaseName}/changesets/{changesetId}",
    operationId: "GetKxChangeset",
  },
  {
    method: "GET",
    path: "/kx/environments/{environmentId}/connectionString#userArn&clusterName",
    operationId: "GetKxConnectionString",
  },
  {
    method: "GET",
    path: "/kx/environments/{environmentId}/databases/{databaseName}",
    operationId: "GetKxDatabase",
  },
  {
    method: "PUT",
    path: "/kx/environments/{environmentId}/databases/{databaseName}",
    operationId: "UpdateKxDatabase",
  },
  {
    method: "GET",
    path: "/kx/environments/{environmentId}/clusters/{clusterName}/nodes",
    operationId: "ListKxClusterNodes",
  },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  {
    method: "PUT",
    path: "/kx/environments/{environmentId}/clusters/{clusterName}/configuration/databases",
    operationId: "UpdateKxClusterDatabases",
  },
  {
    method: "PUT",
    path: "/kx/environments/{environmentId}/network",
    operationId: "UpdateKxEnvironmentNetwork",
  },
];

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
 * Client for the Amazon FinSpace API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper.
 */
export class FinSpaceClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: FinSpaceClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://finspace.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const parts = splitTemplate(template);
    const query: QueryParams = { ...options.query };
    for (const key of parts.fragmentKeys) {
      const value = query[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    const url = this.buildUrl(fillPath(parts.path, options.pathParams ?? {}), query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new FinSpaceApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof FinSpaceApiError) {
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

  /** Creates a new FinSpace environment. */
  createEnvironment(
    input: CreateEnvironmentRequest,
    options?: RequestOptions
  ): Promise<CreateEnvironmentResponse> {
    return this.request("POST", "CreateEnvironment", "/environment", { body: input, ...options });
  }

  /** Lists all FinSpace environments. */
  listEnvironments(
    input: { nextToken?: PaginationToken; maxResults?: ResultLimit } = {},
    options?: RequestOptions
  ): Promise<ListEnvironmentsResponse> {
    return this.request("GET", "ListEnvironments", "/environment", { query: input, ...options });
  }

  /** Creates a changeset for a kdb database. */
  createKxChangeset(
    input: {
      environmentId: KxEnvironmentId;
      databaseName: DatabaseName;
      changeRequests: ChangeRequest[];
      clientToken: ClientToken;
    },
    options?: RequestOptions
  ): Promise<KxChangesetResponse> {
    const { environmentId, databaseName, ...body } = input;
    return this.request(
      "POST",
      "CreateKxChangeset",
      "/kx/environments/{environmentId}/databases/{databaseName}/changesets",
      { pathParams: { environmentId, databaseName }, body, ...options }
    );
  }

  /** Lists the changesets of a database. */
  listKxChangesets(
    input: {
      environmentId: KxEnvironmentId;
      databaseName: DatabaseName;
      nextToken?: PaginationToken;
      maxResults?: ResultLimit;
    },
    options?: RequestOptions
  ): Promise<ListKxChangesetsResponse> {
    const { environmentId, databaseName, ...query } = input;
    return this.request(
      "GET",
      "ListKxChangesets",
      "/kx/environments/{environmentId}/databases/{databaseName}/changesets",
      { pathParams: { environmentId, databaseName }, query, ...options }
    );
  }

  /** Creates a new kdb cluster. */
  createKxCluster(
    input: CreateKxClusterRequest & { environmentId: KxEnvironmentId },
    options?: RequestOptions
  ): Promise<KxClusterResponse> {
    const { environmentId, ...body } = input;
    return this.request("POST", "CreateKxCluster", "/kx/environments/{environmentId}/clusters", {
      pathParams: { environmentId },
      body,
      ...options,
    });
  }

  /** Returns a list of clusters. */
  listKxClusters(
    input: {
      environmentId: KxEnvironmentId;
      clusterType?: KxClusterType;
      maxResults?: ResultLimit;
      nextToken?: PaginationToken;
    },
    options?: RequestOptions
  ): Promise<ListKxClustersResponse> {
    const { environmentId, ...query } = input;
    return this.request("GET", "ListKxClusters", "/kx/environments/{environmentId}/clusters", {
      pathParams: { environmentId },
      query,
      ...options,
    });
  }

  /** Creates a new kdb database in the environment. */
  createKxDatabase(
    input: CreateKxDatabaseRequest & { environmentId: KxEnvironmentId },
    options?: RequestOptions
  ): Promise<KxDatabaseResponse> {
    const { environmentId, ...body } = input;
    return this.request("POST", "CreateKxDatabase", "/kx/environments/{environmentId}/databases", {
      pathParams: { environmentId },
      body,
      ...options,
    });
  }

  /** Lists all databases in the kdb environment. */
  listKxDatabases(
    input: { environmentId: KxEnvironmentId; nextToken?: PaginationToken; maxResults?: ResultLimit },
    options?: RequestOptions
  ): Promise<ListKxDatabasesResponse> {
    const { environmentId, ...query } = input;
    return this.request("GET", "ListKxDatabases", "/kx/environments/{environmentId}/databases", {
      pathParams: { environmentId },
      query,
      ...options,
    });
  }

  /** Creates a managed kdb environment. */
  createKxEnvironment(
    input: CreateKxEnvironmentRequest,
    options?: RequestOptions
  ): Promise<KxEnvironmentResponse> {
    return this.request("POST", "CreateKxEnvironment", "/kx/environments", {
      body: input,
      ...options,
    });
  }

  /** Lists the kdb environments created in an account. */
  listKxEnvironments(
    input: { nextToken?: PaginationToken; maxResults?: number } = {},
    options?: RequestOptions
  ): Promise<ListKxEnvironmentsResponse> {
    return this.request("GET", "ListKxEnvironments", "/kx/environments", {
      query: input,
      ...options,
    });
  }

  /** Creates a user in a kdb environment with an associated IAM role. */
  createKxUser(
    input: CreateKxUserRequest & { environmentId: KxEnvironmentId },
    options?: RequestOptions
  ): Promise<KxUserResponse> {
    const { environmentId, ...body } = input;
    return this.request("POST", "CreateKxUser", "/kx/environments/{environmentId}/users", {
      pathParams: { environmentId },
      body,
      ...options,
    });
  }

  /** Lists all users in a kdb environment. */
  listKxUsers(
    input: { environmentId: KxEnvironmentId; nextToken?: PaginationToken; maxResults?: ResultLimit },
    options?: RequestOptions
  ): Promise<ListKxUsersResponse> {
    const { environmentId, ...query } = input;
    return this.request("GET", "ListKxUsers", "/kx/environments/{environmentId}/users", {
      pathParams: { environmentId },
      query,
      ...options,
    });
  }

  /** Deletes a FinSpace environment. */
  deleteEnvironment(
    input: { environmentId: EnvironmentId },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("DELETE", "DeleteEnvironment", "/environment/{environmentId}", {
      pathParams: input,
      ...options,
    });
  }

  /** Returns the FinSpace environment object. */
  getEnvironment(
    input: { environmentId: EnvironmentId },
    options?: RequestOptions
  ): Promise<EnvironmentResponse> {
    return this.request("GET", "GetEnvironment", "/environment/{environmentId}", {
      pathParams: input,
      ...options,
    });
  }

  /** Updates a FinSpace environment. */
  updateEnvironment(
    input: UpdateEnvironmentRequest & { environmentId: EnvironmentId },
    options?: RequestOptions
  ): Promise<EnvironmentResponse> {
    const { environmentId, ...body } = input;
    return this.request("PUT", "UpdateEnvironment", "/environment/{environmentId}", {
      pathParams: { environmentId },
      body,
      ...options,
    });
  }

  /** Deletes a kdb cluster. */
  deleteKxCluster(
    input: { environmentId: KxEnvironmentId; clusterName: ClusterName; clientToken?: ClientToken },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { environmentId, clusterName, clientToken } = input;
    return this.request(
      "DELETE",
      "DeleteKxCluster",
      "/kx/environments/{environmentId}/clusters/{clusterName}",
      { pathParams: { environmentId, clusterName }, query: { clientToken }, ...options }
    );
  }

  /** Retrieves information about a kdb cluster. */
  getKxCluster(
    input: { environmentId: KxEnvironmentId; clusterName: ClusterName },
    options?: RequestOptions
  ): Promise<KxClusterResponse> {
    return this.request(
      "GET",
      "GetKxCluster",
      "/kx/environments/{environmentId}/clusters/{clusterName}",
      { pathParams: input, ...options }
    );
  }

  /** Deletes a database and all of its data. */
  deleteKxDatabase(
    input: { environmentId: KxEnvironmentId; databaseName: DatabaseName; clientToken: ClientToken },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { environmentId, databaseName, clientToken } = input;
    return this.request(
      "DELETE",
      "DeleteKxDatabase",
      "/kx/environments/{environmentId}/databases/{databaseName}#clientToken",
      { pathParams: { environmentId, databaseName }, query: { clientToken }, ...options }
    );
  }

  /** Deletes a kdb environment. */
  deleteKxEnvironment(
    input: { environmentId: KxEnvironmentId },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("DELETE", "DeleteKxEnvironment", "/kx/environments/{environmentId}", {
      pathParams: input,
      ...options,
    });
  }

  /** Retrieves all information for a kdb environment. */
  getKxEnvironment(
    input: { environmentId: KxEnvironmentId },
    options?: RequestOptions
  ): Promise<KxEnvironmentResponse> {
    return this.request("GET", "GetKxEnvironment", "/kx/environments/{environmentId}", {
      pathParams: input,
      ...options,
    });
  }

  /** Updates information for a kdb environment. */
  updateKxEnvironment(
    input: UpdateKxEnvironmentRequest & { environmentId: KxEnvironmentId },
    options?: RequestOptions
  ): Promise<KxEnvironmentResponse> {
    const { environmentId, ...body } = input;
    return this.request("PUT", "UpdateKxEnvironment", "/kx/environments/{environmentId}", {
      pathParams: { environmentId },
      body,
      ...options,
    });
  }

  /** Deletes a user in a kdb environment. */
  deleteKxUser(
    input: { environmentId: KxEnvironmentId; userName: UserName },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request(
      "DELETE",
      "DeleteKxUser",
      "/kx/environments/{environmentId}/users/{userName}",
      { pathParams: input, ...options }
    );
  }

  /** Retrieves information about a kdb user. */
  getKxUser(
    input: { environmentId: KxEnvironmentId; userName: UserName },
    options?: RequestOptions
  ): Promise<KxUserResponse> {
    return this.request("GET", "GetKxUser", "/kx/environments/{environmentId}/users/{userName}", {
      pathParams: input,
      ...options,
    });
  }

  /** Updates the details of a kdb user. */
  updateKxUser(
    input: UpdateKxUserRequest & { environmentId: KxEnvironmentId; userName: UserName },
    options?: RequestOptions
  ): Promise<KxUserResponse> {
    const { environmentId, userName, ...body } = input;
    return this.request("PUT", "UpdateKxUser", "/kx/environments/{environmentId}/users/{userName}", {
      pathParams: { environmentId, userName },
      body,
      ...options,
    });
  }

  /** Returns information about a changeset. */
  getKxChangeset(
    input: { environmentId: KxEnvironmentId; databaseName: DatabaseName; changesetId: ChangesetId },
    options?: RequestOptions
  ): Promise<KxChangesetResponse> {
    return this.request(
      "GET",
      "GetKxChangeset",
      "/kx/environments/{environmentId}/databases/{databaseName}/changesets/{changesetId}",
      { pathParams: input, ...options }
    );
  }

  /** Retrieves a connection string for a user to connect to a kdb cluster. */
  getKxConnectionString(
    input: { environmentId: KxEnvironmentId; userArn: string; clusterName: ClusterName },
    options?: RequestOptions
  ): Promise<GetKxConnectionStringResponse> {
    const { environmentId, ...query } = input;
    return this.request(
      "GET",
      "GetKxConnectionString",
      "/kx/environments/{environmentId}/connectionString#userArn&clusterName",
      { pathParams: { environmentId }, query, ...options }
    );
  }

  /** Returns database information for the specified environment ID. */
  getKxDatabase(
    input: { environmentId: KxEnvironmentId; databaseName: DatabaseName },
    options?: RequestOptions
  ): Promise<KxDatabaseResponse> {
    return this.request(
      "GET",
      "GetKxDatabase",
      "/kx/environments/{environmentId}/databases/{databaseName}",
      { pathParams: input, ...options }
    );
  }

  /** Updates information for a kdb database. */
  updateKxDatabase(
    input: {
      environmentId: KxEnvironmentId;
      databaseName: DatabaseName;
      description?: string;
      clientToken: ClientToken;
    },
    options?: RequestOptions
  ): Promise<KxDatabaseResponse> {
    const { environmentId, databaseName, ...body } = input;
    return this.request(
      "PUT",
      "UpdateKxDatabase",
      "/kx/environments/{environmentId}/databases/{databaseName}",
      { pathParams: { environmentId, databaseName }, body, ...options }
    );
  }

  /** Lists all the nodes in a kdb cluster. */
  listKxClusterNodes(
    input: {
      environmentId: KxEnvironmentId;
      clusterName: ClusterName;
      nextToken?: PaginationToken;
      maxResults?: ResultLimit;
    },
    options?: RequestOptions
  ): Promise<ListKxClusterNodesResponse> {
    const { environmentId, clusterName, ...query } = input;
    return this.request(
      "GET",
      "ListKxClusterNodes",
      "/kx/environments/{environmentId}/clusters/{clusterName}/nodes",
      { pathParams: { environmentId, clusterName }, query, ...options }
    );
  }

  /** Lists all tags for a resource. */
  listTagsForResource(
    input: { resourceArn: string },
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request("GET", "ListTagsForResource", "/tags/{resourceArn}", {
      pathParams: input,
      ...options,
    });
  }

  /** Adds metadata tags to a FinSpace resource. */
  tagResource(
    input: { resourceArn: string; tags: TagMap },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { resourceArn, ...body } = input;
    return this.request("POST", "TagResource", "/tags/{resourceArn}", {
      pathParams: { resourceArn },
      body,
      ...options,
    });
  }

  /** Removes metadata tags from a FinSpace resource. */
  untagResource(
    input: { resourceArn: string; tagKeys: string[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { resourceArn, ...query } = input;
    return this.request("DELETE", "UntagResource", "/tags/{resourceArn}#tagKeys", {
      pathParams: { resourceArn },
      query,
      ...options,
    });
  }

  /** Updates the databases mounted on a kdb cluster. */
  updateKxClusterDatabases(
    input: UpdateKxClusterDatabasesRequest & {
      environmentId: KxEnvironmentId;
      clusterName: ClusterName;
    },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { environmentId, clusterName, ...body } = input;
    return this.request(
      "PUT",
      "UpdateKxClusterDatabases",
      "/kx/environments/{environmentId}/clusters/{clusterName}/configuration/databases",
      { pathParams: { environmentId, clusterName }, body, ...options }
    );
  }

  /** Updates the network of a kdb environment. */
  updateKxEnvironmentNetwork(
    input: UpdateKxEnvironmentNetworkRequest & { environmentId: KxEnvironmentId },
    options?: RequestOptions
  ): Promise<KxEnvironmentResponse> {
    const { environmentId, ...body } = input;
    return this.request(
      "PUT",
      "UpdateKxEnvironmentNetwork",
      "/kx/environments/{environmentId}/network",
      { pathParams: { environmentId }, body, ...options }
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: FinSpaceClientConfig = {}): FinSpaceClient {
  return new FinSpaceClient(config);
}
