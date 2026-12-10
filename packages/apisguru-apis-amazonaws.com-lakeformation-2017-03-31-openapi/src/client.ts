/**
 * Zero-dependency TypeScript SDK for AWS Lake Formation (2017-03-31).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Lake
 * Formation speaks the AWS JSON protocol: every operation is an HTTP POST
 * whose action is named by the `X-Amz-Target` header. Each operation maps 1:1
 * to an entry of the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-lakeformation-2017-03-31-openapi.json`.
 */
import { appendQuery, resolveSameOrigin } from "./url";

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

/** Query parameters accepted by an operation. */
export type QueryParams = Record<string, string | number | boolean | undefined>;

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  query?: QueryParams;
  signal?: AbortSignal;
}

/** Configuration for {@link LakeFormationClient}. */
export interface LakeFormationClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response from Lake Formation. */
export class LakeFormationApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "LakeFormationApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const JSON_CONTENT_TYPE = "application/x-amz-json-1.1";
export const TARGET_PREFIX = "AWSLakeFormation";

/** Builds the regional Lake Formation endpoint URL. */
export function regionEndpoint(region: string = DEFAULT_REGION): string {
  return `https://lakeformation.${region}.amazonaws.com`;
}

export const DEFAULT_BASE_URL = regionEndpoint();

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** A data lake principal (IAM user or role). */
export interface DataLakePrincipal extends JsonObject {
  DataLakePrincipalIdentifier?: string;
}

/** A resource in the Data Catalog. */
export interface Resource extends JsonObject {
  Catalog?: JsonObject;
  Database?: JsonObject;
  Table?: JsonObject;
  TableWithColumns?: JsonObject;
  DataLocation?: JsonObject;
  DataCellsFilter?: JsonObject;
  LFTag?: JsonObject;
  LFTagPolicy?: JsonObject;
}

/** An LF-tag key/value pair. */
export interface LFTagPair extends JsonObject {
  CatalogId?: string;
  TagKey: string;
  TagValues: string[];
}

/** An LF-tag condition used by search expressions. */
export interface LFTag extends JsonObject {
  TagKey: string;
  TagValues: string[];
}

/** A data cells filter describing columns and rows of a table. */
export interface DataCellsFilter extends JsonObject {
  TableCatalogId: string;
  DatabaseName: string;
  TableName: string;
  Name: string;
  RowFilter?: JsonObject;
  ColumnNames?: string[];
  ColumnWildcard?: JsonObject;
  VersionId?: string;
}

/** Settings of a data lake, including administrators. */
export interface DataLakeSettings extends JsonObject {
  DataLakeAdmins?: DataLakePrincipal[];
  ReadOnlyAdmins?: DataLakePrincipal[];
  CreateDatabaseDefaultPermissions?: JsonObject[];
  CreateTableDefaultPermissions?: JsonObject[];
  Parameters?: Record<string, string>;
  TrustedResourceOwners?: string[];
  AllowExternalDataFiltering?: boolean;
  AllowFullTableExternalDataAccess?: boolean;
  ExternalDataFilteringAllowList?: DataLakePrincipal[];
  AuthorizedSessionTagValueList?: string[];
}

/** A principal with the permissions granted to it. */
export interface PrincipalResourcePermissions extends JsonObject {
  Principal?: DataLakePrincipal;
  Resource?: Resource;
  Permissions?: string[];
  PermissionsWithGrantOption?: string[];
  AdditionalDetails?: JsonObject;
}

/** A registered resource in the Data Catalog. */
export interface ResourceInfo extends JsonObject {
  ResourceArn?: string;
  RoleArn?: string;
  LastModified?: string;
  WithFederation?: boolean;
}

/** A transaction summary. */
export interface TransactionDescription extends JsonObject {
  TransactionId?: string;
  TransactionStatus?: string;
  TransactionStartTime?: string;
  TransactionEndTime?: string;
}

/** A storage optimizer configuration entry. */
export interface StorageOptimizer extends JsonObject {
  StorageOptimizerType?: string;
  Config?: Record<string, string>;
  ErrorMessage?: string;
  Warnings?: string;
  LastRunDetails?: string;
}

export interface AddLFTagsToResourceRequest extends JsonObject {
  CatalogId?: string;
  Resource: Resource;
  LFTags: LFTagPair[];
}
export interface AddLFTagsToResourceResponse extends JsonObject {
  Failures?: JsonObject[];
}

export interface AssumeDecoratedRoleWithSAMLRequest extends JsonObject {
  SAMLAssertion: string;
  RoleArn: string;
  PrincipalArn: string;
  DurationSeconds?: number;
}
export interface AssumeDecoratedRoleWithSAMLResponse extends JsonObject {
  AccessKeyId?: string;
  SecretAccessKey?: string;
  SessionToken?: string;
  Expiration?: string;
}

export interface BatchGrantPermissionsRequest extends JsonObject {
  CatalogId?: string;
  Entries: JsonObject[];
}
export interface BatchGrantPermissionsResponse extends JsonObject {
  Failures?: JsonObject[];
}

export interface BatchRevokePermissionsRequest extends JsonObject {
  CatalogId?: string;
  Entries: JsonObject[];
}
export interface BatchRevokePermissionsResponse extends JsonObject {
  Failures?: JsonObject[];
}

export interface CancelTransactionRequest extends JsonObject {
  TransactionId: string;
}
export type CancelTransactionResponse = JsonObject;

export interface CommitTransactionRequest extends JsonObject {
  TransactionId: string;
}
export interface CommitTransactionResponse extends JsonObject {
  TransactionStatus?: string;
}

export interface CreateDataCellsFilterRequest extends JsonObject {
  TableData: DataCellsFilter;
}
export type CreateDataCellsFilterResponse = JsonObject;

export interface CreateLFTagRequest extends JsonObject {
  CatalogId?: string;
  TagKey: string;
  TagValues: string[];
}
export type CreateLFTagResponse = JsonObject;

export interface DeleteDataCellsFilterRequest extends JsonObject {
  TableCatalogId?: string;
  DatabaseName?: string;
  TableName?: string;
  Name?: string;
}
export type DeleteDataCellsFilterResponse = JsonObject;

export interface DeleteLFTagRequest extends JsonObject {
  CatalogId?: string;
  TagKey: string;
}
export type DeleteLFTagResponse = JsonObject;

export interface DeleteObjectsOnCancelRequest extends JsonObject {
  CatalogId?: string;
  DatabaseName: string;
  TableName: string;
  TransactionId: string;
  Objects: JsonObject[];
}
export type DeleteObjectsOnCancelResponse = JsonObject;

export interface DeregisterResourceRequest extends JsonObject {
  ResourceArn: string;
}
export type DeregisterResourceResponse = JsonObject;

export interface DescribeResourceRequest extends JsonObject {
  ResourceArn: string;
}
export interface DescribeResourceResponse extends JsonObject {
  ResourceInfo?: ResourceInfo;
}

export interface DescribeTransactionRequest extends JsonObject {
  TransactionId: string;
}
export interface DescribeTransactionResponse extends JsonObject {
  TransactionDescription?: TransactionDescription;
}

export interface ExtendTransactionRequest extends JsonObject {
  TransactionId?: string;
}
export type ExtendTransactionResponse = JsonObject;

export interface GetDataCellsFilterRequest extends JsonObject {
  TableCatalogId: string;
  DatabaseName: string;
  TableName: string;
  Name: string;
}
export interface GetDataCellsFilterResponse extends JsonObject {
  DataCellsFilter?: DataCellsFilter;
}

export interface GetDataLakeSettingsRequest extends JsonObject {
  CatalogId?: string;
}
export interface GetDataLakeSettingsResponse extends JsonObject {
  DataLakeSettings?: DataLakeSettings;
}

export interface GetEffectivePermissionsForPathRequest extends JsonObject {
  CatalogId?: string;
  ResourceArn: string;
  NextToken?: string;
  MaxResults?: number;
}
export interface GetEffectivePermissionsForPathResponse extends JsonObject {
  Permissions?: PrincipalResourcePermissions[];
  NextToken?: string;
}

export interface GetLFTagRequest extends JsonObject {
  CatalogId?: string;
  TagKey: string;
}
export interface GetLFTagResponse extends JsonObject {
  CatalogId?: string;
  TagKey?: string;
  TagValues?: string[];
}

export interface GetQueryStateRequest extends JsonObject {
  QueryId: string;
}
export interface GetQueryStateResponse extends JsonObject {
  Error?: string;
  State: string;
}

export interface GetQueryStatisticsRequest extends JsonObject {
  QueryId: string;
}
export interface GetQueryStatisticsResponse extends JsonObject {
  ExecutionStatistics?: JsonObject;
  PlanningStatistics?: JsonObject;
  QuerySubmissionTime?: string;
}

export interface GetResourceLFTagsRequest extends JsonObject {
  CatalogId?: string;
  Resource: Resource;
  ShowAssignedLFTags?: boolean;
}
export interface GetResourceLFTagsResponse extends JsonObject {
  LFTagOnDatabase?: LFTagPair[];
  LFTagsOnTable?: LFTagPair[];
  LFTagsOnColumns?: JsonObject[];
}

export interface GetTableObjectsRequest extends JsonObject {
  CatalogId?: string;
  DatabaseName: string;
  TableName: string;
  TransactionId?: string;
  QueryAsOfTime?: string;
  PartitionPredicate?: string;
  MaxResults?: number;
  NextToken?: string;
}
export interface GetTableObjectsResponse extends JsonObject {
  Objects?: JsonObject[];
  NextToken?: string;
}

export interface GetTemporaryGluePartitionCredentialsRequest extends JsonObject {
  TableArn: string;
  Partition: JsonObject;
  Permissions?: string[];
  DurationSeconds?: number;
  AuditContext?: JsonObject;
  SupportedPermissionTypes?: string[];
}
export interface GetTemporaryGluePartitionCredentialsResponse extends JsonObject {
  AccessKeyId?: string;
  SecretAccessKey?: string;
  SessionToken?: string;
  Expiration?: string;
}

export interface GetTemporaryGlueTableCredentialsRequest extends JsonObject {
  TableArn: string;
  Permissions?: string[];
  DurationSeconds?: number;
  AuditContext?: JsonObject;
  SupportedPermissionTypes?: string[];
}
export interface GetTemporaryGlueTableCredentialsResponse extends JsonObject {
  AccessKeyId?: string;
  SecretAccessKey?: string;
  SessionToken?: string;
  Expiration?: string;
}

export interface GetWorkUnitResultsRequest extends JsonObject {
  QueryId: string;
  WorkUnitId: number;
  WorkUnitToken: string;
}
export interface GetWorkUnitResultsResponse extends JsonObject {
  ResultStream?: string;
}

export interface GetWorkUnitsRequest extends JsonObject {
  NextToken?: string;
  PageSize?: number;
  QueryId: string;
}
export interface GetWorkUnitsResponse extends JsonObject {
  NextToken?: string;
  QueryId: string;
  WorkUnitRanges: JsonObject[];
}

export interface GrantPermissionsRequest extends JsonObject {
  CatalogId?: string;
  Principal: DataLakePrincipal;
  Resource: Resource;
  Permissions: string[];
  PermissionsWithGrantOption?: string[];
}
export type GrantPermissionsResponse = JsonObject;

export interface ListDataCellsFilterRequest extends JsonObject {
  Table?: JsonObject;
  NextToken?: string;
  MaxResults?: number;
}
export interface ListDataCellsFilterResponse extends JsonObject {
  DataCellsFilters?: DataCellsFilter[];
  NextToken?: string;
}

export interface ListLFTagsRequest extends JsonObject {
  CatalogId?: string;
  ResourceShareType?: string;
  MaxResults?: number;
  NextToken?: string;
}
export interface ListLFTagsResponse extends JsonObject {
  LFTags?: LFTagPair[];
  NextToken?: string;
}

export interface ListPermissionsRequest extends JsonObject {
  CatalogId?: string;
  Principal?: DataLakePrincipal;
  ResourceType?: string;
  Resource?: Resource;
  NextToken?: string;
  MaxResults?: number;
  IncludeRelated?: string;
}
export interface ListPermissionsResponse extends JsonObject {
  PrincipalResourcePermissions?: PrincipalResourcePermissions[];
  NextToken?: string;
}

export interface ListResourcesRequest extends JsonObject {
  FilterConditionList?: JsonObject[];
  MaxResults?: number;
  NextToken?: string;
}
export interface ListResourcesResponse extends JsonObject {
  ResourceInfoList?: ResourceInfo[];
  NextToken?: string;
}

export interface ListTableStorageOptimizersRequest extends JsonObject {
  CatalogId?: string;
  DatabaseName: string;
  TableName: string;
  StorageOptimizerType?: string;
  MaxResults?: number;
  NextToken?: string;
}
export interface ListTableStorageOptimizersResponse extends JsonObject {
  StorageOptimizerList?: StorageOptimizer[];
  NextToken?: string;
}

export interface ListTransactionsRequest extends JsonObject {
  CatalogId?: string;
  StatusFilter?: string;
  MaxResults?: number;
  NextToken?: string;
}
export interface ListTransactionsResponse extends JsonObject {
  Transactions?: TransactionDescription[];
  NextToken?: string;
}

export interface PutDataLakeSettingsRequest extends JsonObject {
  CatalogId?: string;
  DataLakeSettings: DataLakeSettings;
}
export type PutDataLakeSettingsResponse = JsonObject;

export interface RegisterResourceRequest extends JsonObject {
  ResourceArn: string;
  UseServiceLinkedRole?: boolean;
  RoleArn?: string;
  WithFederation?: boolean;
}
export type RegisterResourceResponse = JsonObject;

export interface RemoveLFTagsFromResourceRequest extends JsonObject {
  CatalogId?: string;
  Resource: Resource;
  LFTags: LFTagPair[];
}
export interface RemoveLFTagsFromResourceResponse extends JsonObject {
  Failures?: JsonObject[];
}

export interface RevokePermissionsRequest extends JsonObject {
  CatalogId?: string;
  Principal: DataLakePrincipal;
  Resource: Resource;
  Permissions: string[];
  PermissionsWithGrantOption?: string[];
}
export type RevokePermissionsResponse = JsonObject;

export interface SearchDatabasesByLFTagsRequest extends JsonObject {
  NextToken?: string;
  MaxResults?: number;
  CatalogId?: string;
  Expression: LFTag[];
}
export interface SearchDatabasesByLFTagsResponse extends JsonObject {
  NextToken?: string;
  DatabaseList?: JsonObject[];
}

export interface SearchTablesByLFTagsRequest extends JsonObject {
  NextToken?: string;
  MaxResults?: number;
  CatalogId?: string;
  Expression: LFTag[];
}
export interface SearchTablesByLFTagsResponse extends JsonObject {
  NextToken?: string;
  TableList?: JsonObject[];
}

export interface StartQueryPlanningRequest extends JsonObject {
  QueryPlanningContext: JsonObject;
  QueryString: string;
}
export interface StartQueryPlanningResponse extends JsonObject {
  QueryId: string;
}

export interface StartTransactionRequest extends JsonObject {
  TransactionType?: string;
}
export interface StartTransactionResponse extends JsonObject {
  TransactionId?: string;
}

export interface UpdateDataCellsFilterRequest extends JsonObject {
  TableData: DataCellsFilter;
}
export type UpdateDataCellsFilterResponse = JsonObject;

export interface UpdateLFTagRequest extends JsonObject {
  CatalogId?: string;
  TagKey: string;
  TagValuesToDelete?: string[];
  TagValuesToAdd?: string[];
}
export type UpdateLFTagResponse = JsonObject;

export interface UpdateResourceRequest extends JsonObject {
  RoleArn: string;
  ResourceArn: string;
  WithFederation?: boolean;
}
export type UpdateResourceResponse = JsonObject;

export interface UpdateTableObjectsRequest extends JsonObject {
  CatalogId?: string;
  DatabaseName: string;
  TableName: string;
  TransactionId?: string;
  WriteOperations: JsonObject[];
}
export type UpdateTableObjectsResponse = JsonObject;

export interface UpdateTableStorageOptimizerRequest extends JsonObject {
  CatalogId?: string;
  DatabaseName: string;
  TableName: string;
  StorageOptimizerConfig: Record<string, JsonObject>;
}
export interface UpdateTableStorageOptimizerResponse extends JsonObject {
  Result?: string;
}

/** Operation ids in OpenAPI document order. */
export const OPERATION_IDS = [
  "AddLFTagsToResource",
  "AssumeDecoratedRoleWithSAML",
  "BatchGrantPermissions",
  "BatchRevokePermissions",
  "CancelTransaction",
  "CommitTransaction",
  "CreateDataCellsFilter",
  "CreateLFTag",
  "DeleteDataCellsFilter",
  "DeleteLFTag",
  "DeleteObjectsOnCancel",
  "DeregisterResource",
  "DescribeResource",
  "DescribeTransaction",
  "ExtendTransaction",
  "GetDataCellsFilter",
  "GetDataLakeSettings",
  "GetEffectivePermissionsForPath",
  "GetLFTag",
  "GetQueryState",
  "GetQueryStatistics",
  "GetResourceLFTags",
  "GetTableObjects",
  "GetTemporaryGluePartitionCredentials",
  "GetTemporaryGlueTableCredentials",
  "GetWorkUnitResults",
  "GetWorkUnits",
  "GrantPermissions",
  "ListDataCellsFilter",
  "ListLFTags",
  "ListPermissions",
  "ListResources",
  "ListTableStorageOptimizers",
  "ListTransactions",
  "PutDataLakeSettings",
  "RegisterResource",
  "RemoveLFTagsFromResource",
  "RevokePermissions",
  "SearchDatabasesByLFTags",
  "SearchTablesByLFTags",
  "StartQueryPlanning",
  "StartTransaction",
  "UpdateDataCellsFilter",
  "UpdateLFTag",
  "UpdateResource",
  "UpdateTableObjects",
  "UpdateTableStorageOptimizer",
] as const;

/** An operation id supported by this SDK. */
export type LakeFormationOperation = (typeof OPERATION_IDS)[number];

/** Returns the OpenAPI path for an operation id. */
export function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: ReadonlyArray<EndpointSpec> = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `/${operationId}`,
  operationId,
}));

export type SdkEndpoint = EndpointSpec;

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
 * Client for the AWS Lake Formation API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class LakeFormationClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: LakeFormationClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? regionEndpoint(region)).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    const withQuery = query === undefined ? path : appendQuery(path, query);
    return resolveSameOrigin(this.baseUrl, withQuery);
  }

  private async invoke<T>(
    operationId: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(`/${operationId}`, options?.query);
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("Content-Type", JSON_CONTENT_TYPE);
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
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
        throw new LakeFormationApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof LakeFormationApiError) {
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

  /** Attaches one or more LF-tags to an existing resource. */
  addLFTagsToResource(
    input: AddLFTagsToResourceRequest,
    options?: RequestOptions
  ): Promise<AddLFTagsToResourceResponse> {
    return this.invoke("AddLFTagsToResource", input, options);
  }

  /** Assumes an IAM role decorated as the SAML user from a SAML assertion. */
  assumeDecoratedRoleWithSAML(
    input: AssumeDecoratedRoleWithSAMLRequest,
    options?: RequestOptions
  ): Promise<AssumeDecoratedRoleWithSAMLResponse> {
    return this.invoke("AssumeDecoratedRoleWithSAML", input, options);
  }

  /** Batch operation to grant permissions to the principal. */
  batchGrantPermissions(
    input: BatchGrantPermissionsRequest,
    options?: RequestOptions
  ): Promise<BatchGrantPermissionsResponse> {
    return this.invoke("BatchGrantPermissions", input, options);
  }

  /** Batch operation to revoke permissions from the principal. */
  batchRevokePermissions(
    input: BatchRevokePermissionsRequest,
    options?: RequestOptions
  ): Promise<BatchRevokePermissionsResponse> {
    return this.invoke("BatchRevokePermissions", input, options);
  }

  /** Attempts to cancel the specified transaction. */
  cancelTransaction(
    input: CancelTransactionRequest,
    options?: RequestOptions
  ): Promise<CancelTransactionResponse> {
    return this.invoke("CancelTransaction", input, options);
  }

  /** Attempts to commit the specified transaction. */
  commitTransaction(
    input: CommitTransactionRequest,
    options?: RequestOptions
  ): Promise<CommitTransactionResponse> {
    return this.invoke("CommitTransaction", input, options);
  }

  /** Creates a data cell filter granting access to certain columns and rows. */
  createDataCellsFilter(
    input: CreateDataCellsFilterRequest,
    options?: RequestOptions
  ): Promise<CreateDataCellsFilterResponse> {
    return this.invoke("CreateDataCellsFilter", input, options);
  }

  /** Creates an LF-tag with the specified name and values. */
  createLFTag(
    input: CreateLFTagRequest,
    options?: RequestOptions
  ): Promise<CreateLFTagResponse> {
    return this.invoke("CreateLFTag", input, options);
  }

  /** Deletes a data cell filter. */
  deleteDataCellsFilter(
    input: DeleteDataCellsFilterRequest = {},
    options?: RequestOptions
  ): Promise<DeleteDataCellsFilterResponse> {
    return this.invoke("DeleteDataCellsFilter", input, options);
  }

  /** Deletes the specified LF-tag given a key name. */
  deleteLFTag(
    input: DeleteLFTagRequest,
    options?: RequestOptions
  ): Promise<DeleteLFTagResponse> {
    return this.invoke("DeleteLFTag", input, options);
  }

  /** Lists Amazon S3 objects to delete automatically if a transaction cancels. */
  deleteObjectsOnCancel(
    input: DeleteObjectsOnCancelRequest,
    options?: RequestOptions
  ): Promise<DeleteObjectsOnCancelResponse> {
    return this.invoke("DeleteObjectsOnCancel", input, options);
  }

  /** Deregisters the resource as managed by the Data Catalog. */
  deregisterResource(
    input: DeregisterResourceRequest,
    options?: RequestOptions
  ): Promise<DeregisterResourceResponse> {
    return this.invoke("DeregisterResource", input, options);
  }

  /** Retrieves the current data access role for a registered resource. */
  describeResource(
    input: DescribeResourceRequest,
    options?: RequestOptions
  ): Promise<DescribeResourceResponse> {
    return this.invoke("DescribeResource", input, options);
  }

  /** Returns the details of a single transaction. */
  describeTransaction(
    input: DescribeTransactionRequest,
    options?: RequestOptions
  ): Promise<DescribeTransactionResponse> {
    return this.invoke("DescribeTransaction", input, options);
  }

  /** Marks a transaction as still active so it is not aborted as idle. */
  extendTransaction(
    input: ExtendTransactionRequest = {},
    options?: RequestOptions
  ): Promise<ExtendTransactionResponse> {
    return this.invoke("ExtendTransaction", input, options);
  }

  /** Returns a data cells filter. */
  getDataCellsFilter(
    input: GetDataCellsFilterRequest,
    options?: RequestOptions
  ): Promise<GetDataCellsFilterResponse> {
    return this.invoke("GetDataCellsFilter", input, options);
  }

  /** Retrieves the data lake administrators of a managed data lake. */
  getDataLakeSettings(
    input: GetDataLakeSettingsRequest = {},
    options?: RequestOptions
  ): Promise<GetDataLakeSettingsResponse> {
    return this.invoke("GetDataLakeSettings", input, options);
  }

  /** Returns the permissions for a table or database at an Amazon S3 path. */
  getEffectivePermissionsForPath(
    input: GetEffectivePermissionsForPathRequest,
    options?: RequestOptions
  ): Promise<GetEffectivePermissionsForPathResponse> {
    return this.invoke("GetEffectivePermissionsForPath", input, options);
  }

  /** Returns an LF-tag definition. */
  getLFTag(input: GetLFTagRequest, options?: RequestOptions): Promise<GetLFTagResponse> {
    return this.invoke("GetLFTag", input, options);
  }

  /** Returns the state of a query previously submitted. */
  getQueryState(
    input: GetQueryStateRequest,
    options?: RequestOptions
  ): Promise<GetQueryStateResponse> {
    return this.invoke("GetQueryState", input, options);
  }

  /** Retrieves statistics on the planning and execution of a query. */
  getQueryStatistics(
    input: GetQueryStatisticsRequest,
    options?: RequestOptions
  ): Promise<GetQueryStatisticsResponse> {
    return this.invoke("GetQueryStatistics", input, options);
  }

  /** Returns the LF-tags applied to a resource. */
  getResourceLFTags(
    input: GetResourceLFTagsRequest,
    options?: RequestOptions
  ): Promise<GetResourceLFTagsResponse> {
    return this.invoke("GetResourceLFTags", input, options);
  }

  /** Returns the Amazon S3 objects that make up a governed table. */
  getTableObjects(
    input: GetTableObjectsRequest,
    options?: RequestOptions
  ): Promise<GetTableObjectsResponse> {
    return this.invoke("GetTableObjects", input, options);
  }

  /** Vends temporary credentials scoped down to a single table partition. */
  getTemporaryGluePartitionCredentials(
    input: GetTemporaryGluePartitionCredentialsRequest,
    options?: RequestOptions
  ): Promise<GetTemporaryGluePartitionCredentialsResponse> {
    return this.invoke("GetTemporaryGluePartitionCredentials", input, options);
  }

  /** Vends temporary credentials scoped down to a single table prefix. */
  getTemporaryGlueTableCredentials(
    input: GetTemporaryGlueTableCredentialsRequest,
    options?: RequestOptions
  ): Promise<GetTemporaryGlueTableCredentialsResponse> {
    return this.invoke("GetTemporaryGlueTableCredentials", input, options);
  }

  /** Returns the work units resulting from a query. */
  getWorkUnitResults(
    input: GetWorkUnitResultsRequest,
    options?: RequestOptions
  ): Promise<GetWorkUnitResultsResponse> {
    return this.invoke("GetWorkUnitResults", input, options);
  }

  /** Retrieves the work units generated by StartQueryPlanning. */
  getWorkUnits(
    input: GetWorkUnitsRequest,
    options?: RequestOptions
  ): Promise<GetWorkUnitsResponse> {
    return this.invoke("GetWorkUnits", input, options);
  }

  /** Grants permissions to the principal to access metadata and data. */
  grantPermissions(
    input: GrantPermissionsRequest,
    options?: RequestOptions
  ): Promise<GrantPermissionsResponse> {
    return this.invoke("GrantPermissions", input, options);
  }

  /** Lists all the data cell filters on a table. */
  listDataCellsFilter(
    input: ListDataCellsFilterRequest = {},
    options?: RequestOptions
  ): Promise<ListDataCellsFilterResponse> {
    return this.invoke("ListDataCellsFilter", input, options);
  }

  /** Lists LF-tags that the requester has permission to view. */
  listLFTags(
    input: ListLFTagsRequest = {},
    options?: RequestOptions
  ): Promise<ListLFTagsResponse> {
    return this.invoke("ListLFTags", input, options);
  }

  /** Returns the principal permissions on a resource, filtered by caller. */
  listPermissions(
    input: ListPermissionsRequest = {},
    options?: RequestOptions
  ): Promise<ListPermissionsResponse> {
    return this.invoke("ListPermissions", input, options);
  }

  /** Lists the resources registered to be managed by the Data Catalog. */
  listResources(
    input: ListResourcesRequest = {},
    options?: RequestOptions
  ): Promise<ListResourcesResponse> {
    return this.invoke("ListResources", input, options);
  }

  /** Returns the configuration of storage optimizers for a table. */
  listTableStorageOptimizers(
    input: ListTableStorageOptimizersRequest,
    options?: RequestOptions
  ): Promise<ListTableStorageOptimizersResponse> {
    return this.invoke("ListTableStorageOptimizers", input, options);
  }

  /** Returns metadata about transactions and their status. */
  listTransactions(
    input: ListTransactionsRequest = {},
    options?: RequestOptions
  ): Promise<ListTransactionsResponse> {
    return this.invoke("ListTransactions", input, options);
  }

  /** Sets the list of data lake administrators. */
  putDataLakeSettings(
    input: PutDataLakeSettingsRequest,
    options?: RequestOptions
  ): Promise<PutDataLakeSettingsResponse> {
    return this.invoke("PutDataLakeSettings", input, options);
  }

  /** Registers the resource as managed by the Data Catalog. */
  registerResource(
    input: RegisterResourceRequest,
    options?: RequestOptions
  ): Promise<RegisterResourceResponse> {
    return this.invoke("RegisterResource", input, options);
  }

  /** Removes an LF-tag from a resource. */
  removeLFTagsFromResource(
    input: RemoveLFTagsFromResourceRequest,
    options?: RequestOptions
  ): Promise<RemoveLFTagsFromResourceResponse> {
    return this.invoke("RemoveLFTagsFromResource", input, options);
  }

  /** Revokes permissions to the principal to access metadata and data. */
  revokePermissions(
    input: RevokePermissionsRequest,
    options?: RequestOptions
  ): Promise<RevokePermissionsResponse> {
    return this.invoke("RevokePermissions", input, options);
  }

  /** Searches DATABASE resources by LF-tag conditions. */
  searchDatabasesByLFTags(
    input: SearchDatabasesByLFTagsRequest,
    options?: RequestOptions
  ): Promise<SearchDatabasesByLFTagsResponse> {
    return this.invoke("SearchDatabasesByLFTags", input, options);
  }

  /** Searches TABLE resources by LF-tags. */
  searchTablesByLFTags(
    input: SearchTablesByLFTagsRequest,
    options?: RequestOptions
  ): Promise<SearchTablesByLFTagsResponse> {
    return this.invoke("SearchTablesByLFTags", input, options);
  }

  /** Submits a request to process a query statement. */
  startQueryPlanning(
    input: StartQueryPlanningRequest,
    options?: RequestOptions
  ): Promise<StartQueryPlanningResponse> {
    return this.invoke("StartQueryPlanning", input, options);
  }

  /** Starts a new transaction and returns its transaction ID. */
  startTransaction(
    input: StartTransactionRequest = {},
    options?: RequestOptions
  ): Promise<StartTransactionResponse> {
    return this.invoke("StartTransaction", input, options);
  }

  /** Updates a data cell filter. */
  updateDataCellsFilter(
    input: UpdateDataCellsFilterRequest,
    options?: RequestOptions
  ): Promise<UpdateDataCellsFilterResponse> {
    return this.invoke("UpdateDataCellsFilter", input, options);
  }

  /** Updates the list of possible values for an LF-tag key. */
  updateLFTag(
    input: UpdateLFTagRequest,
    options?: RequestOptions
  ): Promise<UpdateLFTagResponse> {
    return this.invoke("UpdateLFTag", input, options);
  }

  /** Updates the data access role used for a registered resource. */
  updateResource(
    input: UpdateResourceRequest,
    options?: RequestOptions
  ): Promise<UpdateResourceResponse> {
    return this.invoke("UpdateResource", input, options);
  }

  /** Updates the manifest of Amazon S3 objects of a governed table. */
  updateTableObjects(
    input: UpdateTableObjectsRequest,
    options?: RequestOptions
  ): Promise<UpdateTableObjectsResponse> {
    return this.invoke("UpdateTableObjects", input, options);
  }

  /** Updates the configuration of the storage optimizers for a table. */
  updateTableStorageOptimizer(
    input: UpdateTableStorageOptimizerRequest,
    options?: RequestOptions
  ): Promise<UpdateTableStorageOptimizerResponse> {
    return this.invoke("UpdateTableStorageOptimizer", input, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: LakeFormationClientConfig = {}): LakeFormationClient {
  return new LakeFormationClient(config);
}
