/**
 * Zero-dependency TypeScript SDK for the Amazon FinSpace Data API
 * (2020-07-13).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport that resolves the OpenAPI path template, query parameters and
 * optional JSON body described by
 * `specs/valid/apisguru-apis-amazonaws.com-finspace-data-2020-07-13-openapi.json`.
 */
import { appendQuery, fillPath, resolveSameOrigin, splitTemplate, type QueryParams } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Map of string key to string value, as used by changeset params. */
export type StringMap = Record<string, string>;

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

/** Configuration for {@link FinSpaceDataClient}. */
export interface FinSpaceDataClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class FinSpaceDataApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "FinSpaceDataApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://finspace-api.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Identifier for a Dataset (1-26 characters). */
export type DatasetId = string;
/** Identifier for a Changeset (1-26 characters). */
export type ChangesetId = string;
/** Identifier for a Dataview (1-26 characters). */
export type DataViewId = string;
/** Identifier for a Permission Group (1-26 characters). */
export type PermissionGroupId = string;
/** Identifier for a user account (1-26 characters). */
export type UserId = string;
/** Idempotency token (1-128 characters). */
export type ClientToken = string;
/** Opaque pagination token. */
export type PaginationToken = string;
/** Page size, 1-100. */
export type ResultLimit = number;
/** Milliseconds since the UTC epoch. */
export type TimestampEpoch = number;

/** How a Changeset is applied to a Dataset. */
export type ChangeType = "REPLACE" | "APPEND" | "MODIFY";
/** Ingestion status of a Changeset. */
export type IngestionStatus = "PENDING" | "FAILED" | "SUCCESS" | "RUNNING" | "STOP_REQUESTED";
/** Status of a Dataview. */
export type DataViewStatus =
  | "RUNNING"
  | "STARTING"
  | "FAILED"
  | "CANCELLED"
  | "TIMEOUT"
  | "SUCCESS"
  | "PENDING"
  | "FAILED_CLEANUP_FAILED";
/** Destination type for a Dataview. */
export type DataViewDestinationType = "GLUE_TABLE" | "S3";
/** Export file format for an S3 Dataview destination. */
export type ExportFileFormat = "PARQUET" | "DELIMITED_TEXT";
/** Kind of data stored in a Dataset. */
export type DatasetKind = "TABULAR" | "NON_TABULAR";
/** Lifecycle status of a Dataset. */
export type DatasetStatus = "PENDING" | "FAILED" | "SUCCESS" | "RUNNING";
/** Type of a user account. */
export type UserType = "SUPER_USER" | "APP_USER";
/** Status of a user account. */
export type UserStatus = "CREATING" | "ENABLED" | "DISABLED";
/** Whether a user may call API operations. */
export type ApiAccess = "ENABLED" | "DISABLED";
/** Membership status of a user within a permission group. */
export type PermissionGroupMembershipStatus =
  | "ADDITION_IN_PROGRESS"
  | "ADDITION_SUCCESS"
  | "REMOVAL_IN_PROGRESS";
/** FinSpace application permission granted to a permission group. */
export type ApplicationPermission =
  | "CreateDataset"
  | "ManageClusters"
  | "ManageUsersAndGroups"
  | "ManageAttributeSets"
  | "ViewAuditData"
  | "AccessNotebooks"
  | "GetTemporaryCredentials";
/** Type of working location returned by GetWorkingLocation. */
export type LocationType = "INGESTION" | "SAGEMAKER";
/** Category of an ingestion or Dataview error. */
export type ErrorCategory =
  | "VALIDATION"
  | "SERVICE_QUOTA_EXCEEDED"
  | "ACCESS_DENIED"
  | "RESOURCE_NOT_FOUND"
  | "THROTTLING"
  | "INTERNAL_SERVICE_EXCEPTION"
  | "CANCELLED"
  | "USER_RECOVERABLE";

/** Error details attached to a Changeset. */
export interface ChangesetErrorInfo {
  errorMessage?: string;
  errorCategory?: ErrorCategory;
}

/** Summary of a Changeset. */
export interface ChangesetSummary {
  changesetId?: ChangesetId;
  changesetArn?: string;
  datasetId?: DatasetId;
  changeType?: ChangeType;
  sourceParams?: StringMap;
  formatParams?: StringMap;
  createTime?: TimestampEpoch;
  status?: IngestionStatus;
  errorInfo?: ChangesetErrorInfo;
  activeUntilTimestamp?: TimestampEpoch;
  activeFromTimestamp?: TimestampEpoch;
  updatesChangesetId?: ChangesetId;
  updatedByChangesetId?: ChangesetId;
}

/** Destination parameters of a Dataview. */
export interface DataViewDestinationTypeParams {
  destinationType: DataViewDestinationType;
  s3DestinationExportFileFormat?: ExportFileFormat;
  s3DestinationExportFileFormatOptions?: StringMap;
}

/** Summary of a Dataview. */
export interface DataViewSummary {
  dataViewId?: DataViewId;
  dataViewArn?: string;
  datasetId?: DatasetId;
  asOfTimestamp?: TimestampEpoch;
  partitionColumns?: string[];
  sortColumns?: string[];
  status?: DataViewStatus;
  errorInfo?: ChangesetErrorInfo;
  destinationTypeProperties?: DataViewDestinationTypeParams;
  autoUpdate?: boolean;
  createTime?: TimestampEpoch;
  lastModifiedTime?: TimestampEpoch;
}

/** Owner contact details of a Dataset. */
export interface DatasetOwnerInfo {
  name?: string;
  phoneNumber?: string;
  email?: string;
}

/** One resource permission attached to a Dataset. */
export interface ResourcePermission {
  permission?: string;
}

/** Permission group parameters used when creating or updating a Dataset. */
export interface PermissionGroupParams {
  permissionGroupId?: PermissionGroupId;
  datasetPermissions?: ResourcePermission[];
}

/** Schema definition for a tabular Dataset. */
export interface SchemaDefinition {
  columns?: Array<{ dataType?: string; columnName?: string; columnDescription?: string }>;
  primaryKeyColumns?: string[];
}

/** Union of schema types supported by a Dataset. */
export interface SchemaUnion {
  tabularSchemaConfig?: SchemaDefinition;
}

/** Dataset record returned by list operations. */
export interface Dataset {
  datasetId?: DatasetId;
  datasetArn?: string;
  datasetTitle?: string;
  kind?: DatasetKind;
  datasetDescription?: string;
  ownerInfo?: DatasetOwnerInfo;
  createTime?: TimestampEpoch;
  lastModifiedTime?: TimestampEpoch;
  schemaDefinition?: SchemaUnion;
  alias?: string;
}

/** Details of a permission group. */
export interface PermissionGroup {
  permissionGroupId?: PermissionGroupId;
  name?: string;
  description?: string;
  applicationPermissions?: ApplicationPermission[];
  createTime?: TimestampEpoch;
  lastModifiedTime?: TimestampEpoch;
  membershipStatus?: PermissionGroupMembershipStatus;
}

/** Permission group association of one user. */
export interface PermissionGroupByUser {
  permissionGroupId?: PermissionGroupId;
  name?: string;
  membershipStatus?: PermissionGroupMembershipStatus;
}

/** User account record. */
export interface User {
  userId?: UserId;
  status?: UserStatus;
  firstName?: string;
  lastName?: string;
  emailAddress?: string;
  type?: UserType;
  apiAccess?: ApiAccess;
  apiAccessPrincipalArn?: string;
  createTime?: TimestampEpoch;
  lastEnabledTime?: TimestampEpoch;
  lastDisabledTime?: TimestampEpoch;
  lastModifiedTime?: TimestampEpoch;
  lastLoginTime?: TimestampEpoch;
}

/** User record listed within a permission group. */
export interface UserByPermissionGroup extends User {
  membershipStatus?: PermissionGroupMembershipStatus;
}

/** Short-lived API credentials. */
export interface Credentials {
  accessKeyId?: string;
  secretAccessKey?: string;
  sessionToken?: string;
}

/** Credentials required to read an external Dataview from S3. */
export interface AwsCredentials extends Credentials {
  expiration?: TimestampEpoch;
}

/** S3 location of an external Dataview. */
export interface S3Location {
  bucket: string;
  key: string;
}

interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: QueryParams;
  body?: JsonObject;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/permission-group/{permissionGroupId}/users/{userId}",
    operationId: "AssociateUserToPermissionGroup",
  },
  {
    method: "DELETE",
    path: "/permission-group/{permissionGroupId}/users/{userId}",
    operationId: "DisassociateUserFromPermissionGroup",
  },
  {
    method: "POST",
    path: "/datasets/{datasetId}/changesetsv2",
    operationId: "CreateChangeset",
  },
  {
    method: "GET",
    path: "/datasets/{datasetId}/changesetsv2",
    operationId: "ListChangesets",
  },
  { method: "POST", path: "/datasets/{datasetId}/dataviewsv2", operationId: "CreateDataView" },
  { method: "GET", path: "/datasets/{datasetId}/dataviewsv2", operationId: "ListDataViews" },
  { method: "POST", path: "/datasetsv2", operationId: "CreateDataset" },
  { method: "GET", path: "/datasetsv2", operationId: "ListDatasets" },
  { method: "POST", path: "/permission-group", operationId: "CreatePermissionGroup" },
  { method: "POST", path: "/user", operationId: "CreateUser" },
  { method: "DELETE", path: "/datasetsv2/{datasetId}", operationId: "DeleteDataset" },
  { method: "GET", path: "/datasetsv2/{datasetId}", operationId: "GetDataset" },
  { method: "PUT", path: "/datasetsv2/{datasetId}", operationId: "UpdateDataset" },
  {
    method: "DELETE",
    path: "/permission-group/{permissionGroupId}",
    operationId: "DeletePermissionGroup",
  },
  { method: "GET", path: "/permission-group/{permissionGroupId}", operationId: "GetPermissionGroup" },
  {
    method: "PUT",
    path: "/permission-group/{permissionGroupId}",
    operationId: "UpdatePermissionGroup",
  },
  { method: "POST", path: "/user/{userId}/disable", operationId: "DisableUser" },
  { method: "POST", path: "/user/{userId}/enable", operationId: "EnableUser" },
  {
    method: "GET",
    path: "/datasets/{datasetId}/changesetsv2/{changesetId}",
    operationId: "GetChangeset",
  },
  {
    method: "PUT",
    path: "/datasets/{datasetId}/changesetsv2/{changesetId}",
    operationId: "UpdateChangeset",
  },
  {
    method: "GET",
    path: "/datasets/{datasetId}/dataviewsv2/{dataviewId}",
    operationId: "GetDataView",
  },
  {
    method: "POST",
    path: "/datasets/{datasetId}/dataviewsv2/{dataviewId}/external-access-details",
    operationId: "GetExternalDataViewAccessDetails",
  },
  {
    method: "GET",
    path: "/credentials/programmatic#environmentId",
    operationId: "GetProgrammaticAccessCredentials",
  },
  { method: "GET", path: "/user/{userId}", operationId: "GetUser" },
  { method: "PUT", path: "/user/{userId}", operationId: "UpdateUser" },
  { method: "POST", path: "/workingLocationV1", operationId: "GetWorkingLocation" },
  { method: "GET", path: "/permission-group#maxResults", operationId: "ListPermissionGroups" },
  {
    method: "GET",
    path: "/user/{userId}/permission-groups#maxResults",
    operationId: "ListPermissionGroupsByUser",
  },
  { method: "GET", path: "/user#maxResults", operationId: "ListUsers" },
  {
    method: "GET",
    path: "/permission-group/{permissionGroupId}/users#maxResults",
    operationId: "ListUsersByPermissionGroup",
  },
  { method: "POST", path: "/user/{userId}/password", operationId: "ResetUserPassword" },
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
 * Client for the Amazon FinSpace Data API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper.
 */
export class FinSpaceDataClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: FinSpaceDataClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://finspace-api.${region}.amazonaws.com`).replace(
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
        throw new FinSpaceDataApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof FinSpaceDataApiError) {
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

  /** Adds a user account to a permission group. */
  associateUserToPermissionGroup(
    input: { permissionGroupId: PermissionGroupId; userId: UserId; clientToken?: ClientToken },
    options?: RequestOptions
  ): Promise<{ statusCode?: number }> {
    const { permissionGroupId, userId, ...body } = input;
    return this.request("POST", "AssociateUserToPermissionGroup", "/permission-group/{permissionGroupId}/users/{userId}", {
      pathParams: { permissionGroupId, userId },
      body,
      ...options,
    });
  }

  /** Removes a user account from a permission group. */
  disassociateUserFromPermissionGroup(
    input: { permissionGroupId: PermissionGroupId; userId: UserId; clientToken?: ClientToken },
    options?: RequestOptions
  ): Promise<{ statusCode?: number }> {
    const { permissionGroupId, userId, clientToken } = input;
    return this.request("DELETE", "DisassociateUserFromPermissionGroup", "/permission-group/{permissionGroupId}/users/{userId}", {
      pathParams: { permissionGroupId, userId },
      query: { clientToken },
      ...options,
    });
  }

  /** Creates a new Changeset in a FinSpace Dataset. */
  createChangeset(
    input: {
      datasetId: DatasetId;
      changeType: ChangeType;
      sourceParams: StringMap;
      formatParams: StringMap;
      clientToken?: ClientToken;
    },
    options?: RequestOptions
  ): Promise<{ datasetId?: DatasetId; changesetId?: ChangesetId }> {
    const { datasetId, ...body } = input;
    return this.request("POST", "CreateChangeset", "/datasets/{datasetId}/changesetsv2", {
      pathParams: { datasetId },
      body,
      ...options,
    });
  }

  /** Lists the Changesets of a Dataset. */
  listChangesets(
    input: { datasetId: DatasetId; maxResults?: ResultLimit; nextToken?: PaginationToken },
    options?: RequestOptions
  ): Promise<{ changesets?: ChangesetSummary[]; nextToken?: PaginationToken }> {
    const { datasetId, ...query } = input;
    return this.request("GET", "ListChangesets", "/datasets/{datasetId}/changesetsv2", {
      pathParams: { datasetId },
      query,
      ...options,
    });
  }

  /** Creates a Dataview for a Dataset. */
  createDataView(
    input: {
      datasetId: DatasetId;
      destinationTypeParams: DataViewDestinationTypeParams;
      clientToken?: ClientToken;
      autoUpdate?: boolean;
      sortColumns?: string[];
      partitionColumns?: string[];
      asOfTimestamp?: TimestampEpoch;
    },
    options?: RequestOptions
  ): Promise<{ datasetId?: DatasetId; dataViewId?: DataViewId }> {
    const { datasetId, ...body } = input;
    return this.request("POST", "CreateDataView", "/datasets/{datasetId}/dataviewsv2", {
      pathParams: { datasetId },
      body,
      ...options,
    });
  }

  /** Lists all available Dataviews for a Dataset. */
  listDataViews(
    input: { datasetId: DatasetId; nextToken?: PaginationToken; maxResults?: ResultLimit },
    options?: RequestOptions
  ): Promise<{ nextToken?: PaginationToken; dataViews?: DataViewSummary[] }> {
    const { datasetId, ...query } = input;
    return this.request("GET", "ListDataViews", "/datasets/{datasetId}/dataviewsv2", {
      pathParams: { datasetId },
      query,
      ...options,
    });
  }

  /** Creates a new FinSpace Dataset. */
  createDataset(
    input: {
      datasetTitle: string;
      kind: DatasetKind;
      permissionGroupParams: PermissionGroupParams;
      clientToken?: ClientToken;
      datasetDescription?: string;
      ownerInfo?: DatasetOwnerInfo;
      alias?: string;
      schemaDefinition?: SchemaUnion;
    },
    options?: RequestOptions
  ): Promise<{ datasetId?: DatasetId }> {
    return this.request("POST", "CreateDataset", "/datasetsv2", { body: input, ...options });
  }

  /** Lists all active Datasets the caller can access. */
  listDatasets(
    input: { nextToken?: PaginationToken; maxResults?: ResultLimit } = {},
    options?: RequestOptions
  ): Promise<{ datasets?: Dataset[]; nextToken?: PaginationToken }> {
    return this.request("GET", "ListDatasets", "/datasetsv2", { query: input, ...options });
  }

  /** Creates a group of permissions for FinSpace actions. */
  createPermissionGroup(
    input: {
      name: string;
      applicationPermissions: ApplicationPermission[];
      description?: string;
      clientToken?: ClientToken;
    },
    options?: RequestOptions
  ): Promise<{ permissionGroupId?: PermissionGroupId }> {
    return this.request("POST", "CreatePermissionGroup", "/permission-group", {
      body: input,
      ...options,
    });
  }

  /** Creates a new user in FinSpace. */
  createUser(
    input: {
      emailAddress: string;
      type: UserType;
      firstName?: string;
      lastName?: string;
      ApiAccess?: ApiAccess;
      apiAccessPrincipalArn?: string;
      clientToken?: ClientToken;
    },
    options?: RequestOptions
  ): Promise<{ userId?: UserId }> {
    return this.request("POST", "CreateUser", "/user", { body: input, ...options });
  }

  /** Deletes a FinSpace Dataset. */
  deleteDataset(
    input: { datasetId: DatasetId; clientToken?: ClientToken },
    options?: RequestOptions
  ): Promise<{ datasetId?: DatasetId }> {
    const { datasetId, clientToken } = input;
    return this.request("DELETE", "DeleteDataset", "/datasetsv2/{datasetId}", {
      pathParams: { datasetId },
      query: { clientToken },
      ...options,
    });
  }

  /** Returns information about a Dataset. */
  getDataset(
    input: { datasetId: DatasetId },
    options?: RequestOptions
  ): Promise<{
    datasetId?: DatasetId;
    datasetArn?: string;
    datasetTitle?: string;
    kind?: DatasetKind;
    datasetDescription?: string;
    schemaDefinition?: SchemaUnion;
    alias?: string;
    status?: DatasetStatus;
  }> {
    return this.request("GET", "GetDataset", "/datasetsv2/{datasetId}", {
      pathParams: input,
      ...options,
    });
  }

  /** Updates a FinSpace Dataset. */
  updateDataset(
    input: {
      datasetId: DatasetId;
      datasetTitle: string;
      kind: DatasetKind;
      clientToken?: ClientToken;
      datasetDescription?: string;
      alias?: string;
      schemaDefinition?: SchemaUnion;
    },
    options?: RequestOptions
  ): Promise<{ datasetId?: DatasetId }> {
    const { datasetId, ...body } = input;
    return this.request("PUT", "UpdateDataset", "/datasetsv2/{datasetId}", {
      pathParams: { datasetId },
      body,
      ...options,
    });
  }

  /** Deletes a permission group. This action is irreversible. */
  deletePermissionGroup(
    input: { permissionGroupId: PermissionGroupId; clientToken?: ClientToken },
    options?: RequestOptions
  ): Promise<{ permissionGroupId?: PermissionGroupId }> {
    const { permissionGroupId, clientToken } = input;
    return this.request("DELETE", "DeletePermissionGroup", "/permission-group/{permissionGroupId}", {
      pathParams: { permissionGroupId },
      query: { clientToken },
      ...options,
    });
  }

  /** Retrieves the details of a specific permission group. */
  getPermissionGroup(
    input: { permissionGroupId: PermissionGroupId },
    options?: RequestOptions
  ): Promise<{ permissionGroup?: PermissionGroup }> {
    return this.request("GET", "GetPermissionGroup", "/permission-group/{permissionGroupId}", {
      pathParams: input,
      ...options,
    });
  }

  /** Modifies the details of a permission group. */
  updatePermissionGroup(
    input: {
      permissionGroupId: PermissionGroupId;
      name?: string;
      description?: string;
      applicationPermissions?: ApplicationPermission[];
      clientToken?: ClientToken;
    },
    options?: RequestOptions
  ): Promise<{ permissionGroupId?: PermissionGroupId }> {
    const { permissionGroupId, ...body } = input;
    return this.request("PUT", "UpdatePermissionGroup", "/permission-group/{permissionGroupId}", {
      pathParams: { permissionGroupId },
      body,
      ...options,
    });
  }

  /** Denies access to FinSpace for the specified user. */
  disableUser(
    input: { userId: UserId; clientToken?: ClientToken },
    options?: RequestOptions
  ): Promise<{ userId?: UserId }> {
    const { userId, ...body } = input;
    return this.request("POST", "DisableUser", "/user/{userId}/disable", {
      pathParams: { userId },
      body,
      ...options,
    });
  }

  /** Allows the specified user to access FinSpace. */
  enableUser(
    input: { userId: UserId; clientToken?: ClientToken },
    options?: RequestOptions
  ): Promise<{ userId?: UserId }> {
    const { userId, ...body } = input;
    return this.request("POST", "EnableUser", "/user/{userId}/enable", {
      pathParams: { userId },
      body,
      ...options,
    });
  }

  /** Returns information about a Changeset. */
  getChangeset(
    input: { datasetId: DatasetId; changesetId: ChangesetId },
    options?: RequestOptions
  ): Promise<ChangesetSummary> {
    return this.request("GET", "GetChangeset", "/datasets/{datasetId}/changesetsv2/{changesetId}", {
      pathParams: input,
      ...options,
    });
  }

  /** Updates a FinSpace Changeset. */
  updateChangeset(
    input: {
      datasetId: DatasetId;
      changesetId: ChangesetId;
      sourceParams: StringMap;
      formatParams: StringMap;
      clientToken?: ClientToken;
    },
    options?: RequestOptions
  ): Promise<{ changesetId?: ChangesetId; datasetId?: DatasetId }> {
    const { datasetId, changesetId, ...body } = input;
    return this.request(
      "PUT",
      "UpdateChangeset",
      "/datasets/{datasetId}/changesetsv2/{changesetId}",
      { pathParams: { datasetId, changesetId }, body, ...options }
    );
  }

  /** Gets information about a Dataview. */
  getDataView(
    input: { datasetId: DatasetId; dataviewId: DataViewId },
    options?: RequestOptions
  ): Promise<DataViewSummary> {
    return this.request("GET", "GetDataView", "/datasets/{datasetId}/dataviewsv2/{dataviewId}", {
      pathParams: input,
      ...options,
    });
  }

  /** Returns credentials to read an external Dataview from S3. */
  getExternalDataViewAccessDetails(
    input: { datasetId: DatasetId; dataviewId: DataViewId },
    options?: RequestOptions
  ): Promise<{ credentials?: AwsCredentials; s3Location?: S3Location }> {
    return this.request(
      "POST",
      "GetExternalDataViewAccessDetails",
      "/datasets/{datasetId}/dataviewsv2/{dataviewId}/external-access-details",
      { pathParams: input, ...options }
    );
  }

  /** Requests programmatic credentials for the FinSpace SDK. */
  getProgrammaticAccessCredentials(
    input: { environmentId: string; durationInMinutes?: number },
    options?: RequestOptions
  ): Promise<{ credentials?: Credentials; durationInMinutes?: number }> {
    return this.request(
      "GET",
      "GetProgrammaticAccessCredentials",
      "/credentials/programmatic#environmentId",
      { query: input, ...options }
    );
  }

  /** Retrieves details for a specific user. */
  getUser(input: { userId: UserId }, options?: RequestOptions): Promise<User> {
    return this.request("GET", "GetUser", "/user/{userId}", { pathParams: input, ...options });
  }

  /** Modifies the details of the specified user account. */
  updateUser(
    input: {
      userId: UserId;
      type?: UserType;
      firstName?: string;
      lastName?: string;
      apiAccess?: ApiAccess;
      apiAccessPrincipalArn?: string;
      clientToken?: ClientToken;
    },
    options?: RequestOptions
  ): Promise<{ userId?: UserId }> {
    const { userId, ...body } = input;
    return this.request("PUT", "UpdateUser", "/user/{userId}", {
      pathParams: { userId },
      body,
      ...options,
    });
  }

  /** Returns a temporary S3 working location. */
  getWorkingLocation(
    input: { locationType?: LocationType } = {},
    options?: RequestOptions
  ): Promise<{ s3Uri?: string; s3Path?: string; s3Bucket?: string }> {
    return this.request("POST", "GetWorkingLocation", "/workingLocationV1", {
      body: input,
      ...options,
    });
  }

  /** Lists all available permission groups in FinSpace. */
  listPermissionGroups(
    input: { maxResults: ResultLimit; nextToken?: PaginationToken },
    options?: RequestOptions
  ): Promise<{ permissionGroups?: PermissionGroup[]; nextToken?: PaginationToken }> {
    return this.request(
      "GET",
      "ListPermissionGroups",
      "/permission-group#maxResults",
      { query: input, ...options }
    );
  }

  /** Lists the permission groups associated with a specific user account. */
  listPermissionGroupsByUser(
    input: { userId: UserId; maxResults: ResultLimit; nextToken?: PaginationToken },
    options?: RequestOptions
  ): Promise<{ permissionGroups?: PermissionGroupByUser[]; nextToken?: PaginationToken }> {
    const { userId, ...query } = input;
    return this.request(
      "GET",
      "ListPermissionGroupsByUser",
      "/user/{userId}/permission-groups#maxResults",
      { pathParams: { userId }, query, ...options }
    );
  }

  /** Lists all available user accounts in FinSpace. */
  listUsers(
    input: { maxResults: ResultLimit; nextToken?: PaginationToken },
    options?: RequestOptions
  ): Promise<{ users?: User[]; nextToken?: PaginationToken }> {
    return this.request("GET", "ListUsers", "/user#maxResults", { query: input, ...options });
  }

  /** Lists details of all the users in a specific permission group. */
  listUsersByPermissionGroup(
    input: { permissionGroupId: PermissionGroupId; maxResults: ResultLimit; nextToken?: PaginationToken },
    options?: RequestOptions
  ): Promise<{ users?: UserByPermissionGroup[]; nextToken?: PaginationToken }> {
    const { permissionGroupId, ...query } = input;
    return this.request(
      "GET",
      "ListUsersByPermissionGroup",
      "/permission-group/{permissionGroupId}/users#maxResults",
      { pathParams: { permissionGroupId }, query, ...options }
    );
  }

  /** Resets the password for a specified user, returning a temporary one. */
  resetUserPassword(
    input: { userId: UserId; clientToken?: ClientToken },
    options?: RequestOptions
  ): Promise<{ userId?: UserId; temporaryPassword?: string }> {
    const { userId, ...body } = input;
    return this.request("POST", "ResetUserPassword", "/user/{userId}/password", {
      pathParams: { userId },
      body,
      ...options,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: FinSpaceDataClientConfig = {}): FinSpaceDataClient {
  return new FinSpaceDataClient(config);
}
