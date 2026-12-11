/**
 * Zero-dependency TypeScript SDK for the AWS Inspector2 API (2020-06-08).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport that resolves the OpenAPI path template, query parameters and
 * optional JSON body described by
 * `specs/valid/apisguru-apis-amazonaws.com-inspector2-2020-06-08-openapi.json`.
 *
 * The 46 operations live in one compact route table ({@link ROUTES}); runtime
 * methods and {@link SDK_ENDPOINTS} are both derived from it, so no path or
 * operation name is ever duplicated in the bundle.
 */
import {
  assertSafeBaseUrl,
  assertSafeHeader,
  assertSafeInput,
  redactSecrets,
  sanitizeJson,
} from "./security";
import { appendQuery, fillPath, resolveSameOrigin, splitTemplate, type QueryParams } from "./url";
import type { TokenSource } from "./auth";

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

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link Inspector2Client}. */
export interface Inspector2ClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  /** Credential source refreshed at most once for concurrent requests. */
  tokenSource?: TokenSource;
  /** Base delay for exponential backoff when no Retry-After is present. */
  retryBaseMs?: number;
  /** Upper bound for any single retry delay. */
  maxRetryDelayMs?: number;
}

/** Error thrown for every non-2xx response. */
export class Inspector2ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "Inspector2ApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://inspector2.${DEFAULT_REGION}.amazonaws.com`;

/** 12-digit Amazon Web Services account ID. */
export type AccountId = string;
/** Amazon resource number (ARN) of a finding. */
export type FindingArn = string;
/** Amazon resource number (ARN) of an arbitrary resource. */
export type ResourceArn = string;
/** Amazon resource number (ARN) of a filter. */
export type FilterArn = string;
/** Unique identifier `[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}`. */
export type ReportId = string;
/** Opaque pagination token. */
export type NextToken = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;

/** Map of tag key to tag value. */
export type TagMap = Record<string, string>;

/** Which resource types Amazon Inspector scans. */
export type ResourceScanType = "EC2" | "ECR" | "LAMBDA" | "LAMBDA_CODE";
/** Resource type an encryption key encrypts. */
export type EncryptionKeyResourceType =
  | "AWS_EC2_INSTANCE"
  | "AWS_ECR_CONTAINER_IMAGE"
  | "AWS_ECR_REPOSITORY"
  | "AWS_LAMBDA_FUNCTION";
/** Scan type an encryption key encrypts. */
export type ScanType = "NETWORK" | "PACKAGE" | "CODE";
/** Action applied to findings that match a filter. */
export type FilterAction = "NONE" | "SUPPRESS";
/** Status of an Amazon Inspector account or resource scan. */
export type Status = "ENABLING" | "ENABLED" | "DISABLING" | "DISABLED" | "SUSPENDING" | "SUSPENDED";
/** Severity of a finding. */
export type Severity = "INFORMATIONAL" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" | "UNTRIAGED";
/** Sort direction. */
export type SortOrder = "ASC" | "DESC";
/** Format of an exported findings report. */
export type ReportFormat = "CSV" | "JSON";
/** Format of an exported software bill of materials report. */
export type SbomReportFormat = "CYCLONEDX_1_4" | "SPDX_2_3";

/** Comparison operator for a string filter. */
export type StringComparison = "EQUALS" | "PREFIX" | "NOT_EQUALS";
/** Comparison operator for a coverage string filter. */
export type CoverageStringComparison = "EQUALS" | "NOT_EQUALS";
/** Comparison operator for a coverage map filter. */
export type CoverageMapComparison = "EQUALS";

/** Grouping key for coverage statistics. */
export type GroupKey =
  | "SCAN_STATUS_CODE"
  | "SCAN_STATUS_REASON"
  | "ACCOUNT_ID"
  | "RESOURCE_TYPE"
  | "ECR_REPOSITORY_NAME";

/** One string filter clause. */
export interface StringFilter {
  comparison: StringComparison;
  value: string;
}

/** One date range filter clause. */
export interface DateFilter {
  startInclusive?: Timestamp;
  endInclusive?: Timestamp;
}

/** One numeric filter clause. */
export interface NumberFilter {
  upperInclusive?: number;
  lowerInclusive?: number;
}

/** One port range filter clause. */
export interface PortRangeFilter {
  beginInclusive?: number;
  endInclusive?: number;
}

/** One map (tag) filter clause. */
export interface MapFilter {
  comparison: "EQUALS";
  key?: string;
  value?: string;
}

/** One package filter clause. */
export interface PackageFilter {
  architecture?: StringFilter;
  epoch?: NumberFilter;
  name?: StringFilter;
  release?: StringFilter;
  sourceLambdaLayerArn?: StringFilter;
  sourceLayerHash?: StringFilter;
  version?: StringFilter;
}

/** Coverage string filter clause. */
export interface CoverageStringFilter {
  comparison: CoverageStringComparison;
  value: string;
}

/** Coverage map filter clause. */
export interface CoverageMapFilter {
  comparison: CoverageMapComparison;
  key: string;
  value?: string;
}

/** Coverage date range filter clause. */
export interface CoverageDateFilter {
  startInclusive?: Timestamp;
  endInclusive?: Timestamp;
}

/** Resource string filter clause. */
export interface ResourceStringFilter {
  comparison: StringComparison;
  value: string;
}

/** Resource map filter clause. */
export interface ResourceMapFilter {
  comparison: "EQUALS";
  key?: string;
  value?: string;
}

/** Criteria used to filter findings. */
export interface FilterCriteria {
  awsAccountId?: StringFilter[];
  codeVulnerabilityDetectorName?: StringFilter[];
  codeVulnerabilityDetectorTags?: StringFilter[];
  codeVulnerabilityFilePath?: StringFilter[];
  componentId?: StringFilter[];
  componentType?: StringFilter[];
  ec2InstanceImageId?: StringFilter[];
  ec2InstanceSubnetId?: StringFilter[];
  ec2InstanceVpcId?: StringFilter[];
  ecrImageArchitecture?: StringFilter[];
  ecrImageHash?: StringFilter[];
  ecrImagePushedAt?: DateFilter[];
  ecrImageRegistry?: StringFilter[];
  ecrImageRepositoryName?: StringFilter[];
  ecrImageTags?: StringFilter[];
  epssScore?: NumberFilter[];
  exploitAvailable?: StringFilter[];
  findingArn?: StringFilter[];
  findingStatus?: StringFilter[];
  findingType?: StringFilter[];
  firstObservedAt?: DateFilter[];
  fixAvailable?: StringFilter[];
  inspectorScore?: NumberFilter[];
  lambdaFunctionExecutionRoleArn?: StringFilter[];
  lambdaFunctionLastModifiedAt?: DateFilter[];
  lambdaFunctionLayers?: StringFilter[];
  lambdaFunctionName?: StringFilter[];
  lambdaFunctionRuntime?: StringFilter[];
  lastObservedAt?: DateFilter[];
  networkProtocol?: StringFilter[];
  portRange?: PortRangeFilter[];
  relatedVulnerabilities?: StringFilter[];
  resourceId?: StringFilter[];
  resourceTags?: MapFilter[];
  resourceType?: StringFilter[];
  severity?: StringFilter[];
  title?: StringFilter[];
  updatedAt?: DateFilter[];
  vendorSeverity?: StringFilter[];
  vulnerabilityId?: StringFilter[];
  vulnerabilitySource?: StringFilter[];
  vulnerablePackages?: PackageFilter[];
}

/** Criteria used to filter coverage resources. */
export interface CoverageFilterCriteria {
  accountId?: CoverageStringFilter[];
  ec2InstanceTags?: CoverageMapFilter[];
  ecrImageTags?: CoverageStringFilter[];
  ecrRepositoryName?: CoverageStringFilter[];
  lambdaFunctionName?: CoverageStringFilter[];
  lambdaFunctionRuntime?: CoverageStringFilter[];
  lambdaFunctionTags?: CoverageMapFilter[];
  lastScannedAt?: CoverageDateFilter[];
  resourceId?: CoverageStringFilter[];
  resourceType?: CoverageStringFilter[];
  scanStatusCode?: CoverageStringFilter[];
  scanStatusReason?: CoverageStringFilter[];
  scanType?: CoverageStringFilter[];
}

/** Criteria used to filter SBOM resources. */
export interface ResourceFilterCriteria {
  accountId?: ResourceStringFilter[];
  ec2InstanceTags?: ResourceMapFilter[];
  ecrImageTags?: ResourceStringFilter[];
  ecrRepositoryName?: ResourceStringFilter[];
  lambdaFunctionName?: ResourceStringFilter[];
  lambdaFunctionTags?: ResourceMapFilter[];
  resourceId?: ResourceStringFilter[];
  resourceType?: ResourceStringFilter[];
}

/** Amazon S3 bucket and KMS key used to export a report. */
export interface Destination {
  bucketName: string;
  keyPrefix?: string;
  kmsKeyArn: string;
}

/** Status of Amazon Inspector for one account. */
export interface Account {
  accountId: AccountId;
  resourceStatus: ResourceStatus;
  status: Status;
}

/** Scan status by resource type. */
export interface ResourceStatus {
  ec2: Status;
  ecr: Status;
  lambda?: Status;
  lambdaCode?: Status;
}

/** State of Amazon Inspector for one resource type. */
export interface State {
  errorCode: ErrorCode;
  errorMessage: string;
  status: Status;
}

/** Error code explaining why an account is in its current state. */
export type ErrorCode =
  | "ALREADY_ENABLED"
  | "ENABLE_IN_PROGRESS"
  | "DISABLE_IN_PROGRESS"
  | "SUSPEND_IN_PROGRESS"
  | "RESOURCE_NOT_FOUND"
  | "ACCESS_DENIED"
  | "INTERNAL_ERROR"
  | "SSM_UNAVAILABLE"
  | "SSM_THROTTLED"
  | "EVENTBRIDGE_UNAVAILABLE"
  | "EVENTBRIDGE_THROTTLED"
  | "RESOURCE_SCAN_NOT_DISABLED"
  | "DISASSOCIATE_ALL_MEMBERS"
  | "ACCOUNT_IS_ISOLATED";

/** Member account record. */
export interface Member {
  accountId?: AccountId;
  delegatedAdminAccountId?: AccountId;
  relationshipStatus?: RelationshipStatus;
  updatedAt?: Timestamp;
}

/** Relationship status of an organization member. */
export type RelationshipStatus =
  | "CREATED"
  | "INVITED"
  | "DISABLED"
  | "ENABLED"
  | "REMOVED"
  | "RESIGNED"
  | "DELETED"
  | "EMAIL_VERIFICATION_IN_PROGRESS"
  | "EMAIL_VERIFICATION_FAILED"
  | "REGION_DISABLED"
  | "ACCOUNT_SUSPENDED"
  | "CANNOT_CREATE_DETECTOR_IN_ORG_MASTER";

/** Delegated administrator account record. */
export interface DelegatedAdminAccount {
  accountId?: AccountId;
  status?: "ENABLED" | "DISABLE_IN_PROGRESS";
}

/** Filter resource record. */
export interface Filter {
  action: FilterAction;
  arn: FilterArn;
  createdAt: Timestamp;
  criteria: FilterCriteria;
  description?: string;
  name: string;
  ownerId: string;
  reason?: string;
  tags?: TagMap;
  updatedAt: Timestamp;
}

/** Summary of one covered resource. */
export interface CoveredResource {
  accountId: AccountId;
  resourceId: string;
  resourceType: string;
  scanType: ScanType;
  lastScannedAt?: Timestamp;
  resourceMetadata?: ResourceScanMetadata;
  scanStatus?: ScanStatus;
}

/** Metadata about a scanned resource. */
export interface ResourceScanMetadata {
  ec2?: JsonObject;
  ecrImage?: JsonObject;
  ecrRepository?: JsonObject;
  lambdaFunction?: JsonObject;
}

/** Status of a scan. */
export interface ScanStatus {
  reason: string;
  statusCode: string;
}

/** One aggregated finding response entry. */
export interface AggregationResponse {
  accountAggregation?: JsonObject;
  amiAggregation?: JsonObject;
  awsEcrContainerAggregation?: JsonObject;
  ec2InstanceAggregation?: JsonObject;
  findingTypeAggregation?: JsonObject;
  imageLayerAggregation?: JsonObject;
  lambdaFunctionAggregation?: JsonObject;
  lambdaLayerAggregation?: JsonObject;
  packageAggregation?: JsonObject;
  repositoryAggregation?: JsonObject;
  titleAggregation?: JsonObject;
}

/** One aggregation request entry. */
export interface AggregationRequest {
  accountAggregation?: JsonObject;
  amiAggregation?: JsonObject;
  awsEcrContainerAggregation?: JsonObject;
  ec2InstanceAggregation?: JsonObject;
  findingTypeAggregation?: JsonObject;
  imageLayerAggregation?: JsonObject;
  lambdaFunctionAggregation?: JsonObject;
  lambdaLayerAggregation?: JsonObject;
  packageAggregation?: JsonObject;
  repositoryAggregation?: JsonObject;
  titleAggregation?: JsonObject;
}

/** One finding returned by ListFindings. */
export interface Finding {
  awsAccountId: AccountId;
  description: string;
  findingArn: FindingArn;
  firstObservedAt: Timestamp;
  lastObservedAt: Timestamp;
  remediation: JsonObject;
  resources: JsonObject[];
  severity: Severity;
  status: "ACTIVE" | "SUPPRESSED" | "CLOSED";
  type: "NETWORK_REACHABILITY" | "PACKAGE_VULNERABILITY" | "CODE_VULNERABILITY";
  codeVulnerabilityDetails?: JsonObject;
  epss?: JsonObject;
  exploitAvailable?: "YES" | "NO";
  exploitabilityDetails?: JsonObject;
  fixAvailable?: "YES" | "NO" | "PARTIAL";
  inspectorScore?: number;
  inspectorScoreDetails?: JsonObject;
  networkReachabilityDetails?: JsonObject;
  packageVulnerabilityDetails?: JsonObject;
  title?: string;
  updatedAt?: Timestamp;
}

/** One usage total entry. */
export interface UsageTotal {
  accountId?: string;
  usage?: JsonObject[];
}

/** ECR re-scan duration state. */
export interface EcrRescanDurationState {
  rescanDuration?: "LIFETIME" | "DAYS_30" | "DAYS_180";
  status?: "SUCCESS" | "PENDING" | "FAILED";
  updatedAt?: Timestamp;
}

/** ECR configuration state. */
export interface EcrConfigurationState {
  rescanDurationState?: EcrRescanDurationState;
}

/** Automatically enabled scan types for new organization members. */
export interface AutoEnable {
  ec2: boolean;
  ecr: boolean;
  lambda?: boolean;
  lambdaCode?: boolean;
}

/** One count entry for coverage statistics. */
export interface Counts {
  count?: number;
  groupKey?: GroupKey;
}

interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: QueryParams;
  body?: JsonObject;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/**
 * One route: `[methodName, httpMethod, pathTemplate, mode]`.
 *
 * Modes keep the per-endpoint wiring declarative:
 * `b` body, `p` path parameters, `pb` path + body, `q` query,
 * `pq` path + query, `g` paginated (maxResults/nextToken to the query),
 * `n` no input (the first argument is {@link RequestOptions}).
 */
const ROUTES: ReadonlyArray<readonly [string, string, string, string]> = [
  ["associateMember", "POST", "/members/associate", "b"],
  ["batchGetAccountStatus", "POST", "/status/batch/get", "b"],
  ["batchGetCodeSnippet", "POST", "/codesnippet/batchget", "b"],
  ["batchGetFindingDetails", "POST", "/findings/details/batch/get", "b"],
  ["batchGetFreeTrialInfo", "POST", "/freetrialinfo/batchget", "b"],
  ["batchGetMemberEc2DeepInspectionStatus", "POST", "/ec2deepinspectionstatus/member/batch/get", "b"],
  [
    "batchUpdateMemberEc2DeepInspectionStatus",
    "POST",
    "/ec2deepinspectionstatus/member/batch/update",
    "b",
  ],
  ["cancelFindingsReport", "POST", "/reporting/cancel", "b"],
  ["cancelSbomExport", "POST", "/sbomexport/cancel", "b"],
  ["createFilter", "POST", "/filters/create", "b"],
  ["createFindingsReport", "POST", "/reporting/create", "b"],
  ["createSbomExport", "POST", "/sbomexport/create", "b"],
  ["deleteFilter", "POST", "/filters/delete", "b"],
  ["describeOrganizationConfiguration", "POST", "/organizationconfiguration/describe", "n"],
  ["disable", "POST", "/disable", "b"],
  ["disableDelegatedAdminAccount", "POST", "/delegatedadminaccounts/disable", "b"],
  ["disassociateMember", "POST", "/members/disassociate", "b"],
  ["enable", "POST", "/enable", "b"],
  ["enableDelegatedAdminAccount", "POST", "/delegatedadminaccounts/enable", "b"],
  ["getConfiguration", "POST", "/configuration/get", "n"],
  ["getDelegatedAdminAccount", "POST", "/delegatedadminaccounts/get", "n"],
  ["getEc2DeepInspectionConfiguration", "POST", "/ec2deepinspectionconfiguration/get", "n"],
  ["getEncryptionKey", "GET", "/encryptionkey/get#resourceType&scanType", "q"],
  ["getFindingsReportStatus", "POST", "/reporting/status/get", "b"],
  ["getMember", "POST", "/members/get", "b"],
  ["getSbomExport", "POST", "/sbomexport/get", "b"],
  ["listAccountPermissions", "POST", "/accountpermissions/list", "g"],
  ["listCoverage", "POST", "/coverage/list", "g"],
  ["listCoverageStatistics", "POST", "/coverage/statistics/list", "g"],
  ["listDelegatedAdminAccounts", "POST", "/delegatedadminaccounts/list", "g"],
  ["listFilters", "POST", "/filters/list", "g"],
  ["listFindingAggregations", "POST", "/findings/aggregation/list", "g"],
  ["listFindings", "POST", "/findings/list", "g"],
  ["listMembers", "POST", "/members/list", "g"],
  ["listTagsForResource", "GET", "/tags/{resourceArn}", "p"],
  ["tagResource", "POST", "/tags/{resourceArn}", "pb"],
  ["listUsageTotals", "POST", "/usage/list", "g"],
  ["resetEncryptionKey", "PUT", "/encryptionkey/reset", "b"],
  ["searchVulnerabilities", "POST", "/vulnerabilities/search", "g"],
  ["untagResource", "DELETE", "/tags/{resourceArn}#tagKeys", "pq"],
  ["updateConfiguration", "POST", "/configuration/update", "b"],
  ["updateEc2DeepInspectionConfiguration", "POST", "/ec2deepinspectionconfiguration/update", "b"],
  ["updateEncryptionKey", "PUT", "/encryptionkey/update", "b"],
  ["updateFilter", "POST", "/filters/update", "b"],
  ["updateOrgEc2DeepInspectionConfiguration", "POST", "/ec2deepinspectionconfiguration/org/update", "b"],
  ["updateOrganizationConfiguration", "POST", "/organizationconfiguration/update", "b"],
];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([name, method, path]) => ({
  method,
  path,
  operationId: name.charAt(0).toUpperCase() + name.slice(1),
}));

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Typed surface of {@link Inspector2Client}. Every member is installed at
 * runtime from {@link ROUTES}; the declarations are erased at build time so
 * they cost nothing in the bundle.
 */
export interface Inspector2Client {
  associateMember(
    input: { accountId: AccountId },
    options?: RequestOptions
  ): Promise<{ accountId?: AccountId }>;
  batchGetAccountStatus(
    input: { accountIds?: AccountId[] },
    options?: RequestOptions
  ): Promise<{ accounts: JsonObject[]; failedAccounts?: JsonObject[] }>;
  batchGetCodeSnippet(
    input: { findingArns: FindingArn[] },
    options?: RequestOptions
  ): Promise<{ codeSnippetResults?: JsonObject[]; errors?: JsonObject[] }>;
  batchGetFindingDetails(
    input: { findingArns: FindingArn[] },
    options?: RequestOptions
  ): Promise<{ findingDetails?: JsonObject[]; errors?: JsonObject[] }>;
  batchGetFreeTrialInfo(
    input: { accountIds: string[] },
    options?: RequestOptions
  ): Promise<{ accounts: JsonObject[]; failedAccounts: JsonObject[] }>;
  batchGetMemberEc2DeepInspectionStatus(
    input: { accountIds?: AccountId[] },
    options?: RequestOptions
  ): Promise<{ accountIds?: JsonObject[]; failedAccountIds?: JsonObject[] }>;
  batchUpdateMemberEc2DeepInspectionStatus(
    input: { accountIds: Array<{ accountId: AccountId; activateDeepInspection: boolean }> },
    options?: RequestOptions
  ): Promise<{ accountIds?: JsonObject[]; failedAccountIds?: JsonObject[] }>;
  cancelFindingsReport(
    input: { reportId: ReportId },
    options?: RequestOptions
  ): Promise<{ reportId: ReportId }>;
  cancelSbomExport(
    input: { reportId: ReportId },
    options?: RequestOptions
  ): Promise<{ reportId?: ReportId }>;
  createFilter(
    input: {
      action: FilterAction;
      filterCriteria: FilterCriteria;
      name: string;
      description?: string;
      reason?: string;
      tags?: TagMap;
    },
    options?: RequestOptions
  ): Promise<{ arn: FilterArn }>;
  createFindingsReport(
    input: {
      reportFormat: ReportFormat;
      s3Destination: Destination;
      filterCriteria?: FilterCriteria;
    },
    options?: RequestOptions
  ): Promise<{ reportId?: ReportId }>;
  createSbomExport(
    input: {
      reportFormat: SbomReportFormat;
      s3Destination: Destination;
      resourceFilterCriteria?: ResourceFilterCriteria;
    },
    options?: RequestOptions
  ): Promise<{ reportId?: ReportId }>;
  deleteFilter(
    input: { arn: FilterArn },
    options?: RequestOptions
  ): Promise<{ arn: FilterArn }>;
  describeOrganizationConfiguration(
    options?: RequestOptions
  ): Promise<{ autoEnable?: AutoEnable; maxAccountLimitReached?: boolean }>;
  disable(
    input: { accountIds?: AccountId[]; resourceTypes?: ResourceScanType[] },
    options?: RequestOptions
  ): Promise<{ accounts: Account[]; failedAccounts?: JsonObject[] }>;
  disableDelegatedAdminAccount(
    input: { delegatedAdminAccountId: AccountId },
    options?: RequestOptions
  ): Promise<{ delegatedAdminAccountId: AccountId }>;
  disassociateMember(
    input: { accountId: AccountId },
    options?: RequestOptions
  ): Promise<{ accountId: AccountId }>;
  enable(
    input: { resourceTypes: ResourceScanType[]; accountIds?: AccountId[]; clientToken?: string },
    options?: RequestOptions
  ): Promise<{ accounts: Account[]; failedAccounts?: JsonObject[] }>;
  enableDelegatedAdminAccount(
    input: { delegatedAdminAccountId: AccountId; clientToken?: string },
    options?: RequestOptions
  ): Promise<{ delegatedAdminAccountId: AccountId }>;
  getConfiguration(options?: RequestOptions): Promise<{ ecrConfiguration?: EcrConfigurationState }>;
  getDelegatedAdminAccount(
    options?: RequestOptions
  ): Promise<{
    delegatedAdmin?: { accountId?: AccountId; relationshipStatus?: RelationshipStatus };
  }>;
  getEc2DeepInspectionConfiguration(options?: RequestOptions): Promise<{
    errorMessage?: string;
    orgPackagePaths?: string[];
    packagePaths?: string[];
    status?: "ACTIVATED" | "DEACTIVATED" | "PENDING" | "FAILED";
  }>;
  getEncryptionKey(
    input: { resourceType: EncryptionKeyResourceType; scanType: ScanType },
    options?: RequestOptions
  ): Promise<{ kmsKeyId: string }>;
  getFindingsReportStatus(
    input?: { reportId?: ReportId },
    options?: RequestOptions
  ): Promise<{
    destination?: Destination;
    errorCode?: string;
    errorMessage?: string;
    filterCriteria?: FilterCriteria;
    reportId?: ReportId;
    status?: "SUCCEEDED" | "IN_PROGRESS" | "CANCELLED" | "FAILED";
  }>;
  getMember(
    input: { accountId: AccountId },
    options?: RequestOptions
  ): Promise<{ member?: Member }>;
  getSbomExport(
    input: { reportId: ReportId },
    options?: RequestOptions
  ): Promise<{
    errorCode?: string;
    errorMessage?: string;
    filterCriteria?: ResourceFilterCriteria;
    format?: SbomReportFormat;
    reportId?: ReportId;
    s3Destination?: Destination;
    status?: "SUCCEEDED" | "IN_PROGRESS" | "CANCELLED" | "FAILED";
  }>;
  listAccountPermissions(
    input?: { maxResults?: number; nextToken?: NextToken; service?: "EC2" | "ECR" | "LAMBDA" },
    options?: RequestOptions
  ): Promise<{ nextToken?: NextToken; permissions: JsonObject[] }>;
  listCoverage(
    input?: { filterCriteria?: CoverageFilterCriteria; maxResults?: number; nextToken?: NextToken },
    options?: RequestOptions
  ): Promise<{ coveredResources?: CoveredResource[]; nextToken?: NextToken }>;
  listCoverageStatistics(
    input?: { filterCriteria?: CoverageFilterCriteria; groupBy?: GroupKey; nextToken?: NextToken },
    options?: RequestOptions
  ): Promise<{ countsByGroup?: Counts[]; nextToken?: NextToken; totalCounts: number }>;
  listDelegatedAdminAccounts(
    input?: { maxResults?: number; nextToken?: NextToken },
    options?: RequestOptions
  ): Promise<{ delegatedAdminAccounts?: DelegatedAdminAccount[]; nextToken?: NextToken }>;
  listFilters(
    input?: { action?: FilterAction; arns?: FilterArn[]; maxResults?: number; nextToken?: NextToken },
    options?: RequestOptions
  ): Promise<{ filters: Filter[]; nextToken?: NextToken }>;
  listFindingAggregations(
    input: {
      aggregationType:
        | "FINDING_TYPE"
        | "PACKAGE"
        | "TITLE"
        | "REPOSITORY"
        | "AMI"
        | "AWS_EC2_INSTANCE"
        | "AWS_ECR_CONTAINER"
        | "IMAGE_LAYER"
        | "ACCOUNT"
        | "AWS_LAMBDA_FUNCTION"
        | "LAMBDA_LAYER";
      aggregationRequest?: AggregationRequest;
      accountIds?: StringFilter[];
      maxResults?: number;
      nextToken?: NextToken;
    },
    options?: RequestOptions
  ): Promise<{ aggregationType: string; nextToken?: NextToken; responses?: AggregationResponse[] }>;
  listFindings(
    input?: {
      filterCriteria?: FilterCriteria;
      maxResults?: number;
      nextToken?: NextToken;
      sortCriteria?: { field?: string; sortOrder?: SortOrder };
    },
    options?: RequestOptions
  ): Promise<{ findings?: Finding[]; nextToken?: NextToken }>;
  listMembers(
    input?: { maxResults?: number; nextToken?: NextToken; onlyAssociated?: boolean },
    options?: RequestOptions
  ): Promise<{ members?: Member[]; nextToken?: NextToken }>;
  listTagsForResource(
    input: { resourceArn: ResourceArn },
    options?: RequestOptions
  ): Promise<{ tags?: TagMap }>;
  tagResource(
    input: { resourceArn: ResourceArn; tags: TagMap },
    options?: RequestOptions
  ): Promise<JsonObject>;
  listUsageTotals(
    input?: { accountIds?: string[]; maxResults?: number; nextToken?: NextToken },
    options?: RequestOptions
  ): Promise<{ nextToken?: string; totals?: UsageTotal[] }>;
  resetEncryptionKey(
    input: { resourceType: EncryptionKeyResourceType; scanType: ScanType },
    options?: RequestOptions
  ): Promise<JsonObject>;
  searchVulnerabilities(
    input: { filterCriteria: { vulnerabilityIds?: string[] }; nextToken?: NextToken },
    options?: RequestOptions
  ): Promise<{ nextToken?: NextToken; vulnerabilities: JsonObject[] }>;
  untagResource(
    input: { resourceArn: ResourceArn; tagKeys: string[] },
    options?: RequestOptions
  ): Promise<JsonObject>;
  updateConfiguration(
    input: { ecrConfiguration: { rescanDuration?: "LIFETIME" | "DAYS_30" | "DAYS_180" } },
    options?: RequestOptions
  ): Promise<JsonObject>;
  updateEc2DeepInspectionConfiguration(
    input?: { activateDeepInspection?: boolean; packagePaths?: string[] },
    options?: RequestOptions
  ): Promise<{
    errorMessage?: string;
    orgPackagePaths?: string[];
    packagePaths?: string[];
    status?: "ACTIVATED" | "DEACTIVATED" | "PENDING" | "FAILED";
  }>;
  updateEncryptionKey(
    input: { kmsKeyId: string; resourceType: EncryptionKeyResourceType; scanType: ScanType },
    options?: RequestOptions
  ): Promise<JsonObject>;
  updateFilter(
    input: {
      filterArn: FilterArn;
      action?: FilterAction;
      description?: string;
      filterCriteria?: FilterCriteria;
      name?: string;
      reason?: string;
    },
    options?: RequestOptions
  ): Promise<{ arn: FilterArn }>;
  updateOrgEc2DeepInspectionConfiguration(
    input: { orgPackagePaths: string[] },
    options?: RequestOptions
  ): Promise<JsonObject>;
  updateOrganizationConfiguration(
    input: { autoEnable: AutoEnable },
    options?: RequestOptions
  ): Promise<{ autoEnable: AutoEnable }>;
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_RETRY_BASE_MS = 50;
const DEFAULT_MAX_RETRY_DELAY_MS = 2_000;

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

/**
 * Parses a successful response body.
 *
 * An empty body (204 No Content, or any empty payload) resolves to
 * `undefined`; a non-empty body that is not JSON is a hard error rather than a
 * silently mistyped string, because every Inspector2 success response is
 * JSON.
 */
function parseSuccess<T>(text: string, operationId: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`${operationId} returned a malformed JSON response`);
  }
}

function sleep(ms: number): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Converts a `Retry-After` header (delta-seconds or HTTP-date) plus the
 * exponential backoff for `attempt` into a bounded delay in milliseconds.
 */
function backoffMs(
  attempt: number,
  baseDelayMs: number,
  maxDelayMs: number,
  retryAfter: string | null
): number {
  if (retryAfter !== null) {
    const trimmed = retryAfter.trim();
    const seconds = Number(trimmed);
    if (trimmed.length > 0 && Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(seconds * 1000, maxDelayMs);
    }
    const at = Date.parse(trimmed);
    if (Number.isFinite(at)) {
      return Math.min(Math.max(at - Date.now(), 0), maxDelayMs);
    }
  }
  return Math.min(baseDelayMs * 2 ** attempt, maxDelayMs);
}

/**
 * Client for the AWS Inspector2 API.
 *
 * Transport concerns (origin locking, header validation, payload
 * sanitisation, timeouts, abort signals, retry with backoff, single-flight
 * credential refresh) live in one place so each endpoint method stays a thin,
 * typed wrapper.
 */
export class Inspector2Client {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly retryBaseMs: number;
  private readonly maxRetryDelayMs: number;
  private readonly signal: AbortSignal | undefined;
  private readonly tokenSource: TokenSource | null;

  static {
    const proto = Inspector2Client.prototype as unknown as Record<
      string,
      (input?: JsonObject, options?: RequestOptions) => Promise<unknown>
    >;
    for (const [name, method, path, mode] of ROUTES) {
      proto[name] = function (
        this: Inspector2Client,
        input?: JsonObject,
        options?: RequestOptions
      ): Promise<unknown> {
        return this.dispatch(name, method, path, mode, input, options);
      };
    }
  }

  constructor(config: Inspector2ClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = assertSafeBaseUrl(
      config.baseUrl ?? `https://inspector2.${region}.amazonaws.com`
    );
    this.defaultHeaders = { Accept: "application/json" };
    for (const [name, value] of Object.entries(config.headers ?? {})) {
      assertSafeHeader(name, value);
      this.defaultHeaders[name] = value;
    }
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.retryBaseMs = config.retryBaseMs ?? DEFAULT_RETRY_BASE_MS;
    this.maxRetryDelayMs = config.maxRetryDelayMs ?? DEFAULT_MAX_RETRY_DELAY_MS;
    this.signal = config.signal;
    this.tokenSource = config.tokenSource ?? null;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  /** Maps one route-table entry onto a transport call. */
  private dispatch(
    name: string,
    method: string,
    path: string,
    mode: string,
    input?: JsonObject,
    options?: RequestOptions
  ): Promise<unknown> {
    const call: CallOptions = {
      ...(mode === "n" ? (input as RequestOptions | undefined) : options),
    };
    const rest: JsonObject = mode === "n" ? {} : { ...input };
    if (mode.includes("p")) {
      const params: Record<string, string | number | boolean> = {};
      for (const token of path.match(/\{[^}]+\}/g) ?? []) {
        const key = token.slice(1, -1);
        const value = rest[key];
        if (value !== undefined) {
          params[key] = value as string | number | boolean;
          delete rest[key];
        }
      }
      call.pathParams = params;
    }
    if (mode === "q" || mode === "pq") {
      call.query = rest as QueryParams;
    } else if (mode === "g") {
      call.query = {
        maxResults: rest.maxResults as number | undefined,
        nextToken: rest.nextToken as string | undefined,
      };
      delete rest.maxResults;
      delete rest.nextToken;
    }
    if (mode === "b" || mode === "pb") {
      call.body = rest;
    }
    return this.request(method, name.charAt(0).toUpperCase() + name.slice(1), path, call);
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
    const safeBody = options.body === undefined ? undefined : sanitizeJson(options.body);
    if (safeBody !== undefined) {
      assertSafeInput(safeBody);
    }
    const payload = safeBody === undefined ? undefined : JSON.stringify(safeBody);
    const external = options.signal ?? this.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (external !== undefined && external.aborted) {
        throw new Error(redactSecrets(`${operationId} request aborted by the caller`));
      }
      const headers = new Headers(this.defaultHeaders);
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        assertSafeHeader(key, value);
        headers.set(key, value);
      }
      if (this.tokenSource !== null) {
        const token = await this.tokenSource.getToken();
        headers.set("Authorization", `Bearer ${token}`);
      }

      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);

      let response: Response;
      try {
        response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
      } catch (error) {
        if (external !== undefined && external.aborted) {
          throw new Error(redactSecrets(`${operationId} request aborted by the caller`));
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, this.retryBaseMs, this.maxRetryDelayMs, null));
          continue;
        }
        const detail = error instanceof Error ? error.message : String(error);
        const reason = timedOut ? `timed out after ${this.timeoutMs}ms (${detail})` : detail;
        throw new Error(redactSecrets(`${operationId} request failed: ${reason}`));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }

      const text = await response.text();

      if (response.status === 401 && this.tokenSource !== null && attempt < this.maxRetries) {
        this.tokenSource.invalidate();
        await sleep(backoffMs(attempt, this.retryBaseMs, this.maxRetryDelayMs, null));
        continue;
      }
      if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
        await sleep(
          backoffMs(attempt, this.retryBaseMs, this.maxRetryDelayMs, response.headers.get("Retry-After"))
        );
        continue;
      }
      if (!response.ok) {
        throw new Inspector2ApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parseBody(text)
        );
      }
      return parseSuccess<T>(text, operationId);
    }
    throw new Error(redactSecrets(`${operationId} exhausted all retry attempts`));
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: Inspector2ClientConfig = {}): Inspector2Client {
  return new Inspector2Client(config);
}
