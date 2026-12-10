/**
 * Zero-dependency TypeScript SDK for Amazon Redshift Serverless (2021-04-21).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose path selects the
 * operation through the `X-Amz-Target` header, matching the OpenAPI document
 * at `specs/valid/apisguru-apis-amazonaws.com-redshift-serverless-2021-04-21-openapi.json`.
 */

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

/** Query string parameters, in the order the OpenAPI document declares them. */
export type QueryParams = Record<string, string | number | boolean | undefined>;

/** Configuration for {@link RedshiftServerlessClient}. */
export interface ClientConfig extends RequestOptions {
  baseUrl?: string;
  region?: string;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
}

/** Error thrown for every non-2xx response. */
export class RedshiftServerlessApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "RedshiftServerlessApiError";
    this.status = status;
    this.body = body;
  }
}

export const SERVICE_TARGET = "RedshiftServerless";
export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://redshift-serverless.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** ISO-8601 timestamp as returned by the service. */
export type Timestamp = string;

/** Every operation identifier declared by the OpenAPI document. */
export const OPERATION_IDS = [
  "ConvertRecoveryPointToSnapshot",
  "CreateEndpointAccess",
  "CreateNamespace",
  "CreateSnapshot",
  "CreateUsageLimit",
  "CreateWorkgroup",
  "DeleteEndpointAccess",
  "DeleteNamespace",
  "DeleteResourcePolicy",
  "DeleteSnapshot",
  "DeleteUsageLimit",
  "DeleteWorkgroup",
  "GetCredentials",
  "GetEndpointAccess",
  "GetNamespace",
  "GetRecoveryPoint",
  "GetResourcePolicy",
  "GetSnapshot",
  "GetTableRestoreStatus",
  "GetUsageLimit",
  "GetWorkgroup",
  "ListEndpointAccess",
  "ListNamespaces",
  "ListRecoveryPoints",
  "ListSnapshots",
  "ListTableRestoreStatus",
  "ListTagsForResource",
  "ListUsageLimits",
  "ListWorkgroups",
  "PutResourcePolicy",
  "RestoreFromRecoveryPoint",
  "RestoreFromSnapshot",
  "RestoreTableFromSnapshot",
  "TagResource",
  "UntagResource",
  "UpdateEndpointAccess",
  "UpdateNamespace",
  "UpdateSnapshot",
  "UpdateUsageLimit",
  "UpdateWorkgroup",
] as const;

/** Union of every operation identifier. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** The request path that selects `operationId` on the wire. */
export function endpointPath(operationId: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET}.${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: endpointPath(operationId),
  operationId,
}));

// ---------------------------------------------------------------------------
// Entity types (mirrors of the OpenAPI components.schemas shapes).
// ---------------------------------------------------------------------------

export type LogExport = "useractivitylog" | "userlog" | "connectionlog";
export type UsageLimitBreachAction = "log" | "emit-metric" | "deactivate";
export type UsageLimitPeriod = "daily" | "weekly" | "monthly";
export type UsageLimitUsageType = "serverless-compute" | "cross-region-datasharing";

export interface Tag {
  key: string;
  value: string;
}

export interface ConfigParameter {
  parameterKey?: string;
  parameterValue?: string;
}

export interface NetworkInterface {
  availabilityZone?: string;
  networkInterfaceId?: string;
  privateIpAddress?: string;
  subnetId?: string;
}

export interface VpcEndpoint {
  networkInterfaces?: NetworkInterface[];
  vpcEndpointId?: string;
  vpcId?: string;
}

export interface VpcSecurityGroupMembership {
  status?: string;
  vpcSecurityGroupId?: string;
}

export interface Endpoint {
  address?: string;
  port?: number;
  vpcEndpoints?: VpcEndpoint[];
}

export interface EndpointAccess {
  address?: string;
  endpointArn?: string;
  endpointCreateTime?: Timestamp;
  endpointName?: string;
  endpointStatus?: string;
  port?: number;
  subnetIds?: string[];
  vpcEndpoint?: VpcEndpoint;
  vpcSecurityGroups?: VpcSecurityGroupMembership[];
  workgroupName?: string;
}

export interface Namespace {
  adminUsername?: string;
  creationDate?: Timestamp;
  dbName?: string;
  defaultIamRoleArn?: string;
  iamRoles?: string[];
  kmsKeyId?: string;
  logExports?: LogExport[];
  namespaceArn?: string;
  namespaceId?: string;
  namespaceName?: string;
  status?: "AVAILABLE" | "MODIFYING" | "DELETING";
}

export interface Workgroup {
  baseCapacity?: number;
  configParameters?: ConfigParameter[];
  creationDate?: Timestamp;
  endpoint?: Endpoint;
  enhancedVpcRouting?: boolean;
  namespaceName?: string;
  port?: number;
  publiclyAccessible?: boolean;
  securityGroupIds?: string[];
  status?: "CREATING" | "AVAILABLE" | "MODIFYING" | "DELETING";
  subnetIds?: string[];
  workgroupArn?: string;
  workgroupId?: string;
  workgroupName?: string;
}

export interface Snapshot {
  accountsWithProvisionedRestoreAccess?: string[];
  accountsWithRestoreAccess?: string[];
  actualIncrementalBackupSizeInMegaBytes?: number;
  adminUsername?: string;
  backupProgressInMegaBytes?: number;
  currentBackupRateInMegaBytesPerSecond?: number;
  elapsedTimeInSeconds?: number;
  estimatedSecondsToCompletion?: number;
  kmsKeyId?: string;
  namespaceArn?: string;
  namespaceName?: string;
  ownerAccount?: string;
  snapshotArn?: string;
  snapshotCreateTime?: Timestamp;
  snapshotName?: string;
  snapshotRemainingDays?: number;
  snapshotRetentionPeriod?: number;
  snapshotRetentionStartTime?: Timestamp;
  status?: "AVAILABLE" | "CREATING" | "DELETED" | "CANCELLED" | "FAILED" | "COPYING";
  totalBackupSizeInMegaBytes?: number;
}

export interface UsageLimit {
  amount?: number;
  breachAction?: UsageLimitBreachAction;
  period?: UsageLimitPeriod;
  resourceArn?: string;
  usageLimitArn?: string;
  usageLimitId?: string;
  usageType?: UsageLimitUsageType;
}

export interface RecoveryPoint {
  namespaceArn?: string;
  namespaceName?: string;
  recoveryPointCreateTime?: Timestamp;
  recoveryPointId?: string;
  totalSizeInMegaBytes?: number;
  workgroupName?: string;
}

export interface ResourcePolicy {
  policy?: string;
  resourceArn?: string;
}

export interface TableRestoreStatus {
  message?: string;
  namespaceName?: string;
  newTableName?: string;
  progressInMegaBytes?: number;
  requestTime?: Timestamp;
  snapshotName?: string;
  sourceDatabaseName?: string;
  sourceSchemaName?: string;
  sourceTableName?: string;
  status?: string;
  tableRestoreRequestId?: string;
  targetDatabaseName?: string;
  targetSchemaName?: string;
  totalDataInMegaBytes?: number;
  workgroupName?: string;
}

// ---------------------------------------------------------------------------
// Request / response types.
// ---------------------------------------------------------------------------

export interface ConvertRecoveryPointToSnapshotRequest extends JsonObject {
  recoveryPointId: string;
  snapshotName: string;
  retentionPeriod?: number;
  tags?: Tag[];
}

export interface ConvertRecoveryPointToSnapshotResponse extends JsonObject {
  snapshot?: Snapshot;
}

export interface CreateEndpointAccessRequest extends JsonObject {
  endpointName: string;
  subnetIds: string[];
  workgroupName: string;
  vpcSecurityGroupIds?: string[];
}

export interface CreateEndpointAccessResponse extends JsonObject {
  endpoint?: EndpointAccess;
}

export interface CreateNamespaceRequest extends JsonObject {
  namespaceName: string;
  adminUserPassword?: string;
  adminUsername?: string;
  dbName?: string;
  defaultIamRoleArn?: string;
  iamRoles?: string[];
  kmsKeyId?: string;
  logExports?: LogExport[];
  tags?: Tag[];
}

export interface CreateNamespaceResponse extends JsonObject {
  namespace?: Namespace;
}

export interface CreateSnapshotRequest extends JsonObject {
  namespaceName: string;
  snapshotName: string;
  retentionPeriod?: number;
  tags?: Tag[];
}

export interface CreateSnapshotResponse extends JsonObject {
  snapshot?: Snapshot;
}

export interface CreateUsageLimitRequest extends JsonObject {
  amount: number;
  resourceArn: string;
  usageType: UsageLimitUsageType;
  breachAction?: UsageLimitBreachAction;
  period?: UsageLimitPeriod;
}

export interface CreateUsageLimitResponse extends JsonObject {
  usageLimit?: UsageLimit;
}

export interface CreateWorkgroupRequest extends JsonObject {
  namespaceName: string;
  workgroupName: string;
  baseCapacity?: number;
  configParameters?: ConfigParameter[];
  enhancedVpcRouting?: boolean;
  port?: number;
  publiclyAccessible?: boolean;
  securityGroupIds?: string[];
  subnetIds?: string[];
  tags?: Tag[];
}

export interface CreateWorkgroupResponse extends JsonObject {
  workgroup?: Workgroup;
}

export interface DeleteEndpointAccessRequest extends JsonObject {
  endpointName: string;
}

export interface DeleteEndpointAccessResponse extends JsonObject {
  endpoint?: EndpointAccess;
}

export interface DeleteNamespaceRequest extends JsonObject {
  namespaceName: string;
  finalSnapshotName?: string;
  finalSnapshotRetentionPeriod?: number;
}

export interface DeleteNamespaceResponse extends JsonObject {
  namespace?: Namespace;
}

export interface DeleteResourcePolicyRequest extends JsonObject {
  resourceArn: string;
}

export type DeleteResourcePolicyResponse = JsonObject;

export interface DeleteSnapshotRequest extends JsonObject {
  snapshotName: string;
}

export interface DeleteSnapshotResponse extends JsonObject {
  snapshot?: Snapshot;
}

export interface DeleteUsageLimitRequest extends JsonObject {
  usageLimitId: string;
}

export interface DeleteUsageLimitResponse extends JsonObject {
  usageLimit?: UsageLimit;
}

export interface DeleteWorkgroupRequest extends JsonObject {
  workgroupName: string;
}

export interface DeleteWorkgroupResponse extends JsonObject {
  workgroup?: Workgroup;
}

export interface GetCredentialsRequest extends JsonObject {
  workgroupName: string;
  dbName?: string;
  durationSeconds?: number;
}

export interface GetCredentialsResponse extends JsonObject {
  dbPassword?: string;
  dbUser?: string;
  expiration?: Timestamp;
  nextRefreshTime?: Timestamp;
}

export interface GetEndpointAccessRequest extends JsonObject {
  endpointName: string;
}

export interface GetEndpointAccessResponse extends JsonObject {
  endpoint?: EndpointAccess;
}

export interface GetNamespaceRequest extends JsonObject {
  namespaceName: string;
}

export interface GetNamespaceResponse extends JsonObject {
  namespace?: Namespace;
}

export interface GetRecoveryPointRequest extends JsonObject {
  recoveryPointId: string;
}

export interface GetRecoveryPointResponse extends JsonObject {
  recoveryPoint?: RecoveryPoint;
}

export interface GetResourcePolicyRequest extends JsonObject {
  resourceArn: string;
}

export interface GetResourcePolicyResponse extends JsonObject {
  resourcePolicy?: ResourcePolicy;
}

export interface GetSnapshotRequest extends JsonObject {
  ownerAccount?: string;
  snapshotArn?: string;
  snapshotName?: string;
}

export interface GetSnapshotResponse extends JsonObject {
  snapshot?: Snapshot;
}

export interface GetTableRestoreStatusRequest extends JsonObject {
  tableRestoreRequestId: string;
}

export interface GetTableRestoreStatusResponse extends JsonObject {
  tableRestoreStatus?: TableRestoreStatus;
}

export interface GetUsageLimitRequest extends JsonObject {
  usageLimitId: string;
}

export interface GetUsageLimitResponse extends JsonObject {
  usageLimit?: UsageLimit;
}

export interface GetWorkgroupRequest extends JsonObject {
  workgroupName: string;
}

export interface GetWorkgroupResponse extends JsonObject {
  workgroup?: Workgroup;
}

export interface ListEndpointAccessRequest extends JsonObject {
  maxResults?: number;
  nextToken?: string;
  vpcId?: string;
  workgroupName?: string;
}

export interface ListEndpointAccessResponse extends JsonObject {
  endpoints?: EndpointAccess[];
  nextToken?: string;
}

export interface ListNamespacesRequest extends JsonObject {
  maxResults?: number;
  nextToken?: string;
}

export interface ListNamespacesResponse extends JsonObject {
  namespaces?: Namespace[];
  nextToken?: string;
}

export interface ListRecoveryPointsRequest extends JsonObject {
  endTime?: Timestamp;
  maxResults?: number;
  namespaceArn?: string;
  namespaceName?: string;
  nextToken?: string;
  startTime?: Timestamp;
}

export interface ListRecoveryPointsResponse extends JsonObject {
  nextToken?: string;
  recoveryPoints?: RecoveryPoint[];
}

export interface ListSnapshotsRequest extends JsonObject {
  endTime?: Timestamp;
  maxResults?: number;
  namespaceArn?: string;
  namespaceName?: string;
  nextToken?: string;
  ownerAccount?: string;
  startTime?: Timestamp;
}

export interface ListSnapshotsResponse extends JsonObject {
  nextToken?: string;
  snapshots?: Snapshot[];
}

export interface ListTableRestoreStatusRequest extends JsonObject {
  maxResults?: number;
  namespaceName?: string;
  nextToken?: string;
  workgroupName?: string;
}

export interface ListTableRestoreStatusResponse extends JsonObject {
  nextToken?: string;
  tableRestoreStatuses?: TableRestoreStatus[];
}

export interface ListTagsForResourceRequest extends JsonObject {
  resourceArn: string;
}

export interface ListTagsForResourceResponse extends JsonObject {
  tags?: Tag[];
}

export interface ListUsageLimitsRequest extends JsonObject {
  maxResults?: number;
  nextToken?: string;
  resourceArn?: string;
  usageType?: UsageLimitUsageType;
}

export interface ListUsageLimitsResponse extends JsonObject {
  nextToken?: string;
  usageLimits?: UsageLimit[];
}

export interface ListWorkgroupsRequest extends JsonObject {
  maxResults?: number;
  nextToken?: string;
}

export interface ListWorkgroupsResponse extends JsonObject {
  nextToken?: string;
  workgroups?: Workgroup[];
}

export interface PutResourcePolicyRequest extends JsonObject {
  policy: string;
  resourceArn: string;
}

export interface PutResourcePolicyResponse extends JsonObject {
  resourcePolicy?: ResourcePolicy;
}

export interface RestoreFromRecoveryPointRequest extends JsonObject {
  namespaceName: string;
  recoveryPointId: string;
  workgroupName: string;
}

export interface RestoreFromRecoveryPointResponse extends JsonObject {
  namespace?: Namespace;
  recoveryPointId?: string;
}

export interface RestoreFromSnapshotRequest extends JsonObject {
  namespaceName: string;
  workgroupName: string;
  ownerAccount?: string;
  snapshotArn?: string;
  snapshotName?: string;
}

export interface RestoreFromSnapshotResponse extends JsonObject {
  namespace?: Namespace;
  ownerAccount?: string;
  snapshotName?: string;
}

export interface RestoreTableFromSnapshotRequest extends JsonObject {
  namespaceName: string;
  newTableName: string;
  snapshotName: string;
  sourceDatabaseName: string;
  sourceTableName: string;
  workgroupName: string;
  activateCaseSensitiveIdentifier?: boolean;
  sourceSchemaName?: string;
  targetDatabaseName?: string;
  targetSchemaName?: string;
}

export interface RestoreTableFromSnapshotResponse extends JsonObject {
  tableRestoreStatus?: TableRestoreStatus;
}

export interface TagResourceRequest extends JsonObject {
  resourceArn: string;
  tags: Tag[];
}

export type TagResourceResponse = JsonObject;

export interface UntagResourceRequest extends JsonObject {
  resourceArn: string;
  tagKeys: string[];
}

export type UntagResourceResponse = JsonObject;

export interface UpdateEndpointAccessRequest extends JsonObject {
  endpointName: string;
  vpcSecurityGroupIds?: string[];
}

export interface UpdateEndpointAccessResponse extends JsonObject {
  endpoint?: EndpointAccess;
}

export interface UpdateNamespaceRequest extends JsonObject {
  namespaceName: string;
  adminUserPassword?: string;
  adminUsername?: string;
  defaultIamRoleArn?: string;
  iamRoles?: string[];
  kmsKeyId?: string;
  logExports?: LogExport[];
}

export interface UpdateNamespaceResponse extends JsonObject {
  namespace?: Namespace;
}

export interface UpdateSnapshotRequest extends JsonObject {
  snapshotName: string;
  retentionPeriod?: number;
}

export interface UpdateSnapshotResponse extends JsonObject {
  snapshot?: Snapshot;
}

export interface UpdateUsageLimitRequest extends JsonObject {
  usageLimitId: string;
  amount?: number;
  breachAction?: UsageLimitBreachAction;
}

export interface UpdateUsageLimitResponse extends JsonObject {
  usageLimit?: UsageLimit;
}

export interface UpdateWorkgroupRequest extends JsonObject {
  workgroupName: string;
  baseCapacity?: number;
  configParameters?: ConfigParameter[];
  enhancedVpcRouting?: boolean;
  port?: number;
  publiclyAccessible?: boolean;
  securityGroupIds?: string[];
  subnetIds?: string[];
}

export interface UpdateWorkgroupResponse extends JsonObject {
  workgroup?: Workgroup;
}

// ---------------------------------------------------------------------------
// Transport helpers.
// ---------------------------------------------------------------------------

function splitFragment(path: string): { readonly head: string; readonly hash: string } {
  const at = path.indexOf("#");
  return at === -1
    ? { head: path, hash: "" }
    : { head: path.slice(0, at), hash: path.slice(at) };
}

/** Appends defined query parameters to `path`, preserving any fragment. */
export function appendQuery(path: string, query?: QueryParams): string {
  if (query === undefined) {
    return path;
  }
  const { head, hash } = splitFragment(path);
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) {
      params.set(key, String(value));
    }
  }
  const search = params.toString();
  if (search.length === 0) {
    return path;
  }
  return `${head}${head.includes("?") ? "&" : "?"}${search}${hash}`;
}

/** Resolves `path` against `baseUrl`, refusing anything that escapes its origin. */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const normalized = path.replace(/\\/g, "/");
  const candidate = new URL(normalized, base);
  if (candidate.origin !== base.origin) {
    throw new Error(`refusing to request foreign origin ${candidate.origin}`);
  }
  return candidate.toString();
}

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

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

// ---------------------------------------------------------------------------
// Client.
// ---------------------------------------------------------------------------

/**
 * Client for Amazon Redshift Serverless.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class RedshiftServerlessClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://redshift-serverless.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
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
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query));
  }

  private async call<T>(
    operationId: OperationId,
    body: JsonObject,
    query?: QueryParams,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(endpointPath(operationId), query);
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${SERVICE_TARGET}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new RedshiftServerlessApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof RedshiftServerlessApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(backoffMs(attempt, null));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }

  convertRecoveryPointToSnapshot(
    body: ConvertRecoveryPointToSnapshotRequest,
    options?: RequestOptions
  ): Promise<ConvertRecoveryPointToSnapshotResponse> {
    return this.call("ConvertRecoveryPointToSnapshot", body, undefined, options);
  }

  createEndpointAccess(
    body: CreateEndpointAccessRequest,
    options?: RequestOptions
  ): Promise<CreateEndpointAccessResponse> {
    return this.call("CreateEndpointAccess", body, undefined, options);
  }

  createNamespace(
    body: CreateNamespaceRequest,
    options?: RequestOptions
  ): Promise<CreateNamespaceResponse> {
    return this.call("CreateNamespace", body, undefined, options);
  }

  createSnapshot(body: CreateSnapshotRequest, options?: RequestOptions): Promise<CreateSnapshotResponse> {
    return this.call("CreateSnapshot", body, undefined, options);
  }

  createUsageLimit(
    body: CreateUsageLimitRequest,
    options?: RequestOptions
  ): Promise<CreateUsageLimitResponse> {
    return this.call("CreateUsageLimit", body, undefined, options);
  }

  createWorkgroup(body: CreateWorkgroupRequest, options?: RequestOptions): Promise<CreateWorkgroupResponse> {
    return this.call("CreateWorkgroup", body, undefined, options);
  }

  deleteEndpointAccess(
    body: DeleteEndpointAccessRequest,
    options?: RequestOptions
  ): Promise<DeleteEndpointAccessResponse> {
    return this.call("DeleteEndpointAccess", body, undefined, options);
  }

  deleteNamespace(
    body: DeleteNamespaceRequest,
    options?: RequestOptions
  ): Promise<DeleteNamespaceResponse> {
    return this.call("DeleteNamespace", body, undefined, options);
  }

  deleteResourcePolicy(
    body: DeleteResourcePolicyRequest,
    options?: RequestOptions
  ): Promise<DeleteResourcePolicyResponse> {
    return this.call("DeleteResourcePolicy", body, undefined, options);
  }

  deleteSnapshot(body: DeleteSnapshotRequest, options?: RequestOptions): Promise<DeleteSnapshotResponse> {
    return this.call("DeleteSnapshot", body, undefined, options);
  }

  deleteUsageLimit(
    body: DeleteUsageLimitRequest,
    options?: RequestOptions
  ): Promise<DeleteUsageLimitResponse> {
    return this.call("DeleteUsageLimit", body, undefined, options);
  }

  deleteWorkgroup(body: DeleteWorkgroupRequest, options?: RequestOptions): Promise<DeleteWorkgroupResponse> {
    return this.call("DeleteWorkgroup", body, undefined, options);
  }

  getCredentials(body: GetCredentialsRequest, options?: RequestOptions): Promise<GetCredentialsResponse> {
    return this.call("GetCredentials", body, undefined, options);
  }

  getEndpointAccess(
    body: GetEndpointAccessRequest,
    options?: RequestOptions
  ): Promise<GetEndpointAccessResponse> {
    return this.call("GetEndpointAccess", body, undefined, options);
  }

  getNamespace(body: GetNamespaceRequest, options?: RequestOptions): Promise<GetNamespaceResponse> {
    return this.call("GetNamespace", body, undefined, options);
  }

  getRecoveryPoint(
    body: GetRecoveryPointRequest,
    options?: RequestOptions
  ): Promise<GetRecoveryPointResponse> {
    return this.call("GetRecoveryPoint", body, undefined, options);
  }

  getResourcePolicy(
    body: GetResourcePolicyRequest,
    options?: RequestOptions
  ): Promise<GetResourcePolicyResponse> {
    return this.call("GetResourcePolicy", body, undefined, options);
  }

  getSnapshot(body: GetSnapshotRequest = {}, options?: RequestOptions): Promise<GetSnapshotResponse> {
    return this.call("GetSnapshot", body, undefined, options);
  }

  getTableRestoreStatus(
    body: GetTableRestoreStatusRequest,
    options?: RequestOptions
  ): Promise<GetTableRestoreStatusResponse> {
    return this.call("GetTableRestoreStatus", body, undefined, options);
  }

  getUsageLimit(body: GetUsageLimitRequest, options?: RequestOptions): Promise<GetUsageLimitResponse> {
    return this.call("GetUsageLimit", body, undefined, options);
  }

  getWorkgroup(body: GetWorkgroupRequest, options?: RequestOptions): Promise<GetWorkgroupResponse> {
    return this.call("GetWorkgroup", body, undefined, options);
  }

  listEndpointAccess(
    body: ListEndpointAccessRequest = {},
    options?: RequestOptions
  ): Promise<ListEndpointAccessResponse> {
    return this.call(
      "ListEndpointAccess",
      body,
      { maxResults: body.maxResults, nextToken: body.nextToken },
      options
    );
  }

  listNamespaces(
    body: ListNamespacesRequest = {},
    options?: RequestOptions
  ): Promise<ListNamespacesResponse> {
    return this.call(
      "ListNamespaces",
      body,
      { maxResults: body.maxResults, nextToken: body.nextToken },
      options
    );
  }

  listRecoveryPoints(
    body: ListRecoveryPointsRequest = {},
    options?: RequestOptions
  ): Promise<ListRecoveryPointsResponse> {
    return this.call(
      "ListRecoveryPoints",
      body,
      { maxResults: body.maxResults, nextToken: body.nextToken },
      options
    );
  }

  listSnapshots(body: ListSnapshotsRequest = {}, options?: RequestOptions): Promise<ListSnapshotsResponse> {
    return this.call(
      "ListSnapshots",
      body,
      { maxResults: body.maxResults, nextToken: body.nextToken },
      options
    );
  }

  listTableRestoreStatus(
    body: ListTableRestoreStatusRequest = {},
    options?: RequestOptions
  ): Promise<ListTableRestoreStatusResponse> {
    return this.call(
      "ListTableRestoreStatus",
      body,
      { maxResults: body.maxResults, nextToken: body.nextToken },
      options
    );
  }

  listTagsForResource(
    body: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.call("ListTagsForResource", body, undefined, options);
  }

  listUsageLimits(
    body: ListUsageLimitsRequest = {},
    options?: RequestOptions
  ): Promise<ListUsageLimitsResponse> {
    return this.call(
      "ListUsageLimits",
      body,
      { maxResults: body.maxResults, nextToken: body.nextToken },
      options
    );
  }

  listWorkgroups(
    body: ListWorkgroupsRequest = {},
    options?: RequestOptions
  ): Promise<ListWorkgroupsResponse> {
    return this.call(
      "ListWorkgroups",
      body,
      { maxResults: body.maxResults, nextToken: body.nextToken },
      options
    );
  }

  putResourcePolicy(
    body: PutResourcePolicyRequest,
    options?: RequestOptions
  ): Promise<PutResourcePolicyResponse> {
    return this.call("PutResourcePolicy", body, undefined, options);
  }

  restoreFromRecoveryPoint(
    body: RestoreFromRecoveryPointRequest,
    options?: RequestOptions
  ): Promise<RestoreFromRecoveryPointResponse> {
    return this.call("RestoreFromRecoveryPoint", body, undefined, options);
  }

  restoreFromSnapshot(
    body: RestoreFromSnapshotRequest,
    options?: RequestOptions
  ): Promise<RestoreFromSnapshotResponse> {
    return this.call("RestoreFromSnapshot", body, undefined, options);
  }

  restoreTableFromSnapshot(
    body: RestoreTableFromSnapshotRequest,
    options?: RequestOptions
  ): Promise<RestoreTableFromSnapshotResponse> {
    return this.call("RestoreTableFromSnapshot", body, undefined, options);
  }

  tagResource(body: TagResourceRequest, options?: RequestOptions): Promise<TagResourceResponse> {
    return this.call("TagResource", body, undefined, options);
  }

  untagResource(body: UntagResourceRequest, options?: RequestOptions): Promise<UntagResourceResponse> {
    return this.call("UntagResource", body, undefined, options);
  }

  updateEndpointAccess(
    body: UpdateEndpointAccessRequest,
    options?: RequestOptions
  ): Promise<UpdateEndpointAccessResponse> {
    return this.call("UpdateEndpointAccess", body, undefined, options);
  }

  updateNamespace(
    body: UpdateNamespaceRequest,
    options?: RequestOptions
  ): Promise<UpdateNamespaceResponse> {
    return this.call("UpdateNamespace", body, undefined, options);
  }

  updateSnapshot(body: UpdateSnapshotRequest, options?: RequestOptions): Promise<UpdateSnapshotResponse> {
    return this.call("UpdateSnapshot", body, undefined, options);
  }

  updateUsageLimit(
    body: UpdateUsageLimitRequest,
    options?: RequestOptions
  ): Promise<UpdateUsageLimitResponse> {
    return this.call("UpdateUsageLimit", body, undefined, options);
  }

  updateWorkgroup(
    body: UpdateWorkgroupRequest,
    options?: RequestOptions
  ): Promise<UpdateWorkgroupResponse> {
    return this.call("UpdateWorkgroup", body, undefined, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ClientConfig = {}): RedshiftServerlessClient {
  return new RedshiftServerlessClient(config);
}
