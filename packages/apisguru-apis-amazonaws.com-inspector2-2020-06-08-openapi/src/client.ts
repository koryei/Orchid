/**
 * Zero-dependency TypeScript SDK for the AWS Inspector2 API (2020-06-08).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport that resolves the OpenAPI path template, query parameters and
 * optional JSON body described by
 * `specs/valid/apisguru-apis-amazonaws.com-inspector2-2020-06-08-openapi.json`.
 */
import {
  assertSafeBaseUrl,
  assertSafeHeader,
  assertSafeInput,
  redactSecrets,
  sanitizeJson,
} from "./security";
import { appendQuery, fillPath, resolveSameOrigin, splitTemplate, type QueryParams } from "./url";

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

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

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

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/members/associate", operationId: "AssociateMember" },
  { method: "POST", path: "/status/batch/get", operationId: "BatchGetAccountStatus" },
  { method: "POST", path: "/codesnippet/batchget", operationId: "BatchGetCodeSnippet" },
  { method: "POST", path: "/findings/details/batch/get", operationId: "BatchGetFindingDetails" },
  { method: "POST", path: "/freetrialinfo/batchget", operationId: "BatchGetFreeTrialInfo" },
  {
    method: "POST",
    path: "/ec2deepinspectionstatus/member/batch/get",
    operationId: "BatchGetMemberEc2DeepInspectionStatus",
  },
  {
    method: "POST",
    path: "/ec2deepinspectionstatus/member/batch/update",
    operationId: "BatchUpdateMemberEc2DeepInspectionStatus",
  },
  { method: "POST", path: "/reporting/cancel", operationId: "CancelFindingsReport" },
  { method: "POST", path: "/sbomexport/cancel", operationId: "CancelSbomExport" },
  { method: "POST", path: "/filters/create", operationId: "CreateFilter" },
  { method: "POST", path: "/reporting/create", operationId: "CreateFindingsReport" },
  { method: "POST", path: "/sbomexport/create", operationId: "CreateSbomExport" },
  { method: "POST", path: "/filters/delete", operationId: "DeleteFilter" },
  {
    method: "POST",
    path: "/organizationconfiguration/describe",
    operationId: "DescribeOrganizationConfiguration",
  },
  { method: "POST", path: "/disable", operationId: "Disable" },
  { method: "POST", path: "/delegatedadminaccounts/disable", operationId: "DisableDelegatedAdminAccount" },
  { method: "POST", path: "/members/disassociate", operationId: "DisassociateMember" },
  { method: "POST", path: "/enable", operationId: "Enable" },
  { method: "POST", path: "/delegatedadminaccounts/enable", operationId: "EnableDelegatedAdminAccount" },
  { method: "POST", path: "/configuration/get", operationId: "GetConfiguration" },
  { method: "POST", path: "/delegatedadminaccounts/get", operationId: "GetDelegatedAdminAccount" },
  {
    method: "POST",
    path: "/ec2deepinspectionconfiguration/get",
    operationId: "GetEc2DeepInspectionConfiguration",
  },
  {
    method: "GET",
    path: "/encryptionkey/get#resourceType&scanType",
    operationId: "GetEncryptionKey",
  },
  { method: "POST", path: "/reporting/status/get", operationId: "GetFindingsReportStatus" },
  { method: "POST", path: "/members/get", operationId: "GetMember" },
  { method: "POST", path: "/sbomexport/get", operationId: "GetSbomExport" },
  { method: "POST", path: "/accountpermissions/list", operationId: "ListAccountPermissions" },
  { method: "POST", path: "/coverage/list", operationId: "ListCoverage" },
  { method: "POST", path: "/coverage/statistics/list", operationId: "ListCoverageStatistics" },
  {
    method: "POST",
    path: "/delegatedadminaccounts/list",
    operationId: "ListDelegatedAdminAccounts",
  },
  { method: "POST", path: "/filters/list", operationId: "ListFilters" },
  { method: "POST", path: "/findings/aggregation/list", operationId: "ListFindingAggregations" },
  { method: "POST", path: "/findings/list", operationId: "ListFindings" },
  { method: "POST", path: "/members/list", operationId: "ListMembers" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/usage/list", operationId: "ListUsageTotals" },
  { method: "PUT", path: "/encryptionkey/reset", operationId: "ResetEncryptionKey" },
  { method: "POST", path: "/vulnerabilities/search", operationId: "SearchVulnerabilities" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "POST", path: "/configuration/update", operationId: "UpdateConfiguration" },
  {
    method: "POST",
    path: "/ec2deepinspectionconfiguration/update",
    operationId: "UpdateEc2DeepInspectionConfiguration",
  },
  { method: "PUT", path: "/encryptionkey/update", operationId: "UpdateEncryptionKey" },
  { method: "POST", path: "/filters/update", operationId: "UpdateFilter" },
  {
    method: "POST",
    path: "/ec2deepinspectionconfiguration/org/update",
    operationId: "UpdateOrgEc2DeepInspectionConfiguration",
  },
  {
    method: "POST",
    path: "/organizationconfiguration/update",
    operationId: "UpdateOrganizationConfiguration",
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
 * Client for the AWS Inspector2 API.
 *
 * Transport concerns (origin locking, header validation, payload
 * sanitisation, timeouts, abort signals, retry with backoff) live in one place
 * so each endpoint method stays a thin, typed wrapper.
 */
export class Inspector2Client {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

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
    const safeBody = options.body === undefined ? undefined : sanitizeJson(options.body);
    if (safeBody !== undefined) {
      assertSafeInput(safeBody);
    }
    const payload = safeBody === undefined ? undefined : JSON.stringify(safeBody);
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
          assertSafeHeader(key, value);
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
        throw new Inspector2ApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof Inspector2ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        const detail = error instanceof Error ? error.message : String(error);
        throw new Error(redactSecrets(`${operationId} request failed: ${detail}`));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Associates an Amazon Web Services account with an Amazon Inspector delegated administrator. */
  associateMember(
    input: { accountId: AccountId },
    options?: RequestOptions
  ): Promise<{ accountId?: AccountId }> {
    return this.request("POST", "AssociateMember", "/members/associate", { body: input, ...options });
  }

  /** Retrieves the Amazon Inspector status of multiple accounts. */
  batchGetAccountStatus(
    input: { accountIds?: AccountId[] },
    options?: RequestOptions
  ): Promise<{ accounts: JsonObject[]; failedAccounts?: JsonObject[] }> {
    return this.request("POST", "BatchGetAccountStatus", "/status/batch/get", {
      body: input,
      ...options,
    });
  }

  /** Retrieves code snippets for findings with code vulnerabilities. */
  batchGetCodeSnippet(
    input: { findingArns: FindingArn[] },
    options?: RequestOptions
  ): Promise<{ codeSnippetResults?: JsonObject[]; errors?: JsonObject[] }> {
    return this.request("POST", "BatchGetCodeSnippet", "/codesnippet/batchget", {
      body: input,
      ...options,
    });
  }

  /** Gets vulnerability details for findings. */
  batchGetFindingDetails(
    input: { findingArns: FindingArn[] },
    options?: RequestOptions
  ): Promise<{ findingDetails?: JsonObject[]; errors?: JsonObject[] }> {
    return this.request("POST", "BatchGetFindingDetails", "/findings/details/batch/get", {
      body: input,
      ...options,
    });
  }

  /** Gets free trial status for multiple accounts. */
  batchGetFreeTrialInfo(
    input: { accountIds: string[] },
    options?: RequestOptions
  ): Promise<{ accounts: JsonObject[]; failedAccounts: JsonObject[] }> {
    return this.request("POST", "BatchGetFreeTrialInfo", "/freetrialinfo/batchget", {
      body: input,
      ...options,
    });
  }

  /** Retrieves deep inspection activation status of multiple member accounts. */
  batchGetMemberEc2DeepInspectionStatus(
    input: { accountIds?: AccountId[] },
    options?: RequestOptions
  ): Promise<{ accountIds?: JsonObject[]; failedAccountIds?: JsonObject[] }> {
    return this.request(
      "POST",
      "BatchGetMemberEc2DeepInspectionStatus",
      "/ec2deepinspectionstatus/member/batch/get",
      { body: input, ...options }
    );
  }

  /** Activates or deactivates deep inspection for member accounts. */
  batchUpdateMemberEc2DeepInspectionStatus(
    input: { accountIds: Array<{ accountId: AccountId; activateDeepInspection: boolean }> },
    options?: RequestOptions
  ): Promise<{ accountIds?: JsonObject[]; failedAccountIds?: JsonObject[] }> {
    return this.request(
      "POST",
      "BatchUpdateMemberEc2DeepInspectionStatus",
      "/ec2deepinspectionstatus/member/batch/update",
      { body: input, ...options }
    );
  }

  /** Cancels the given findings report. */
  cancelFindingsReport(
    input: { reportId: ReportId },
    options?: RequestOptions
  ): Promise<{ reportId: ReportId }> {
    return this.request("POST", "CancelFindingsReport", "/reporting/cancel", {
      body: input,
      ...options,
    });
  }

  /** Cancels a software bill of materials (SBOM) report. */
  cancelSbomExport(
    input: { reportId: ReportId },
    options?: RequestOptions
  ): Promise<{ reportId?: ReportId }> {
    return this.request("POST", "CancelSbomExport", "/sbomexport/cancel", { body: input, ...options });
  }

  /** Creates a filter resource using the specified filter criteria. */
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
  ): Promise<{ arn: FilterArn }> {
    return this.request("POST", "CreateFilter", "/filters/create", { body: input, ...options });
  }

  /** Creates a findings report. */
  createFindingsReport(
    input: { reportFormat: ReportFormat; s3Destination: Destination; filterCriteria?: FilterCriteria },
    options?: RequestOptions
  ): Promise<{ reportId?: ReportId }> {
    return this.request("POST", "CreateFindingsReport", "/reporting/create", {
      body: input,
      ...options,
    });
  }

  /** Creates a software bill of materials (SBOM) report. */
  createSbomExport(
    input: {
      reportFormat: SbomReportFormat;
      s3Destination: Destination;
      resourceFilterCriteria?: ResourceFilterCriteria;
    },
    options?: RequestOptions
  ): Promise<{ reportId?: ReportId }> {
    return this.request("POST", "CreateSbomExport", "/sbomexport/create", { body: input, ...options });
  }

  /** Deletes a filter resource. */
  deleteFilter(input: { arn: FilterArn }, options?: RequestOptions): Promise<{ arn: FilterArn }> {
    return this.request("POST", "DeleteFilter", "/filters/delete", { body: input, ...options });
  }

  /** Describes Amazon Inspector configuration settings for an organization. */
  describeOrganizationConfiguration(
    options?: RequestOptions
  ): Promise<{ autoEnable?: AutoEnable; maxAccountLimitReached?: boolean }> {
    return this.request(
      "POST",
      "DescribeOrganizationConfiguration",
      "/organizationconfiguration/describe",
      options
    );
  }

  /** Disables Amazon Inspector scans for one or more accounts. */
  disable(
    input: { accountIds?: AccountId[]; resourceTypes?: ResourceScanType[] },
    options?: RequestOptions
  ): Promise<{ accounts: Account[]; failedAccounts?: JsonObject[] }> {
    return this.request("POST", "Disable", "/disable", { body: input, ...options });
  }

  /** Disables the Amazon Inspector delegated administrator for your organization. */
  disableDelegatedAdminAccount(
    input: { delegatedAdminAccountId: AccountId },
    options?: RequestOptions
  ): Promise<{ delegatedAdminAccountId: AccountId }> {
    return this.request(
      "POST",
      "DisableDelegatedAdminAccount",
      "/delegatedadminaccounts/disable",
      { body: input, ...options }
    );
  }

  /** Disassociates a member account from an Amazon Inspector delegated administrator. */
  disassociateMember(
    input: { accountId: AccountId },
    options?: RequestOptions
  ): Promise<{ accountId: AccountId }> {
    return this.request("POST", "DisassociateMember", "/members/disassociate", {
      body: input,
      ...options,
    });
  }

  /** Enables Amazon Inspector scans for one or more accounts. */
  enable(
    input: { resourceTypes: ResourceScanType[]; accountIds?: AccountId[]; clientToken?: string },
    options?: RequestOptions
  ): Promise<{ accounts: Account[]; failedAccounts?: JsonObject[] }> {
    return this.request("POST", "Enable", "/enable", { body: input, ...options });
  }

  /** Enables the Amazon Inspector delegated administrator for your organization. */
  enableDelegatedAdminAccount(
    input: { delegatedAdminAccountId: AccountId; clientToken?: string },
    options?: RequestOptions
  ): Promise<{ delegatedAdminAccountId: AccountId }> {
    return this.request("POST", "EnableDelegatedAdminAccount", "/delegatedadminaccounts/enable", {
      body: input,
      ...options,
    });
  }

  /** Retrieves setting configurations for Inspector scans. */
  getConfiguration(options?: RequestOptions): Promise<{ ecrConfiguration?: EcrConfigurationState }> {
    return this.request("POST", "GetConfiguration", "/configuration/get", options);
  }

  /** Retrieves information about the delegated administrator for your organization. */
  getDelegatedAdminAccount(
    options?: RequestOptions
  ): Promise<{ delegatedAdmin?: { accountId?: AccountId; relationshipStatus?: RelationshipStatus } }> {
    return this.request("POST", "GetDelegatedAdminAccount", "/delegatedadminaccounts/get", options);
  }

  /** Retrieves deep inspection activation status and custom paths for your account. */
  getEc2DeepInspectionConfiguration(options?: RequestOptions): Promise<{
    errorMessage?: string;
    orgPackagePaths?: string[];
    packagePaths?: string[];
    status?: "ACTIVATED" | "DEACTIVATED" | "PENDING" | "FAILED";
  }> {
    return this.request(
      "POST",
      "GetEc2DeepInspectionConfiguration",
      "/ec2deepinspectionconfiguration/get",
      options
    );
  }

  /** Gets an encryption key. */
  getEncryptionKey(
    input: { resourceType: EncryptionKeyResourceType; scanType: ScanType },
    options?: RequestOptions
  ): Promise<{ kmsKeyId: string }> {
    return this.request("GET", "GetEncryptionKey", "/encryptionkey/get#resourceType&scanType", {
      query: input,
      ...options,
    });
  }

  /** Gets the status of a findings report. */
  getFindingsReportStatus(
    input: { reportId?: ReportId } = {},
    options?: RequestOptions
  ): Promise<{
    destination?: Destination;
    errorCode?: string;
    errorMessage?: string;
    filterCriteria?: FilterCriteria;
    reportId?: ReportId;
    status?: "SUCCEEDED" | "IN_PROGRESS" | "CANCELLED" | "FAILED";
  }> {
    return this.request("POST", "GetFindingsReportStatus", "/reporting/status/get", {
      body: input,
      ...options,
    });
  }

  /** Gets member information for your organization. */
  getMember(
    input: { accountId: AccountId },
    options?: RequestOptions
  ): Promise<{ member?: Member }> {
    return this.request("POST", "GetMember", "/members/get", { body: input, ...options });
  }

  /** Gets details of a software bill of materials (SBOM) report. */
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
  }> {
    return this.request("POST", "GetSbomExport", "/sbomexport/get", { body: input, ...options });
  }

  /** Lists the permissions an account has to configure Amazon Inspector. */
  listAccountPermissions(
    input: {
      maxResults?: number;
      nextToken?: NextToken;
      service?: "EC2" | "ECR" | "LAMBDA";
    } = {},
    options?: RequestOptions
  ): Promise<{ nextToken?: NextToken; permissions: JsonObject[] }> {
    const { maxResults, nextToken, ...body } = input;
    return this.request("POST", "ListAccountPermissions", "/accountpermissions/list", {
      query: { maxResults, nextToken },
      body,
      ...options,
    });
  }

  /** Lists coverage details for your environment. */
  listCoverage(
    input: {
      filterCriteria?: CoverageFilterCriteria;
      maxResults?: number;
      nextToken?: NextToken;
    } = {},
    options?: RequestOptions
  ): Promise<{ coveredResources?: CoveredResource[]; nextToken?: NextToken }> {
    const { maxResults, nextToken, ...body } = input;
    return this.request("POST", "ListCoverage", "/coverage/list", {
      query: { maxResults, nextToken },
      body,
      ...options,
    });
  }

  /** Lists Amazon Inspector coverage statistics for your environment. */
  listCoverageStatistics(
    input: { filterCriteria?: CoverageFilterCriteria; groupBy?: GroupKey; nextToken?: NextToken } = {},
    options?: RequestOptions
  ): Promise<{ countsByGroup?: Counts[]; nextToken?: NextToken; totalCounts: number }> {
    const { nextToken, ...body } = input;
    return this.request("POST", "ListCoverageStatistics", "/coverage/statistics/list", {
      query: { nextToken },
      body,
      ...options,
    });
  }

  /** Lists information about the delegated administrator of your organization. */
  listDelegatedAdminAccounts(
    input: { maxResults?: number; nextToken?: NextToken } = {},
    options?: RequestOptions
  ): Promise<{ delegatedAdminAccounts?: DelegatedAdminAccount[]; nextToken?: NextToken }> {
    const { maxResults, nextToken, ...body } = input;
    return this.request("POST", "ListDelegatedAdminAccounts", "/delegatedadminaccounts/list", {
      query: { maxResults, nextToken },
      body,
      ...options,
    });
  }

  /** Lists the filters associated with your account. */
  listFilters(
    input: {
      action?: FilterAction;
      arns?: FilterArn[];
      maxResults?: number;
      nextToken?: NextToken;
    } = {},
    options?: RequestOptions
  ): Promise<{ filters: Filter[]; nextToken?: NextToken }> {
    const { maxResults, nextToken, ...body } = input;
    return this.request("POST", "ListFilters", "/filters/list", {
      query: { maxResults, nextToken },
      body,
      ...options,
    });
  }

  /** Lists aggregated finding data for your environment. */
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
  ): Promise<{
    aggregationType: string;
    nextToken?: NextToken;
    responses?: AggregationResponse[];
  }> {
    const { maxResults, nextToken, ...body } = input;
    return this.request("POST", "ListFindingAggregations", "/findings/aggregation/list", {
      query: { maxResults, nextToken },
      body,
      ...options,
    });
  }

  /** Lists findings for your environment. */
  listFindings(
    input: {
      filterCriteria?: FilterCriteria;
      maxResults?: number;
      nextToken?: NextToken;
      sortCriteria?: { field?: string; sortOrder?: SortOrder };
    } = {},
    options?: RequestOptions
  ): Promise<{ findings?: Finding[]; nextToken?: NextToken }> {
    const { maxResults, nextToken, ...body } = input;
    return this.request("POST", "ListFindings", "/findings/list", {
      query: { maxResults, nextToken },
      body,
      ...options,
    });
  }

  /** Lists members associated with the delegated administrator. */
  listMembers(
    input: { maxResults?: number; nextToken?: NextToken; onlyAssociated?: boolean } = {},
    options?: RequestOptions
  ): Promise<{ members?: Member[]; nextToken?: NextToken }> {
    const { maxResults, nextToken, ...body } = input;
    return this.request("POST", "ListMembers", "/members/list", {
      query: { maxResults, nextToken },
      body,
      ...options,
    });
  }

  /** Lists all tags attached to a given resource. */
  listTagsForResource(
    input: { resourceArn: ResourceArn },
    options?: RequestOptions
  ): Promise<{ tags?: TagMap }> {
    return this.request("GET", "ListTagsForResource", "/tags/{resourceArn}", {
      pathParams: input,
      ...options,
    });
  }

  /** Adds tags to a resource. */
  tagResource(
    input: { resourceArn: ResourceArn; tags: TagMap },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { resourceArn, ...body } = input;
    return this.request("POST", "TagResource", "/tags/{resourceArn}", {
      pathParams: { resourceArn },
      body,
      ...options,
    });
  }

  /** Lists the Amazon Inspector usage totals over the last 30 days. */
  listUsageTotals(
    input: { accountIds?: string[]; maxResults?: number; nextToken?: NextToken } = {},
    options?: RequestOptions
  ): Promise<{ nextToken?: string; totals?: UsageTotal[] }> {
    const { maxResults, nextToken, ...body } = input;
    return this.request("POST", "ListUsageTotals", "/usage/list", {
      query: { maxResults, nextToken },
      body,
      ...options,
    });
  }

  /** Resets an encryption key so resources are encrypted by an Amazon Web Services owned key. */
  resetEncryptionKey(
    input: { resourceType: EncryptionKeyResourceType; scanType: ScanType },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("PUT", "ResetEncryptionKey", "/encryptionkey/reset", {
      body: input,
      ...options,
    });
  }

  /** Lists Amazon Inspector coverage details for a specific vulnerability. */
  searchVulnerabilities(
    input: { filterCriteria: { vulnerabilityIds?: string[] }; nextToken?: NextToken },
    options?: RequestOptions
  ): Promise<{ nextToken?: NextToken; vulnerabilities: JsonObject[] }> {
    const { nextToken, ...body } = input;
    return this.request("POST", "SearchVulnerabilities", "/vulnerabilities/search", {
      query: { nextToken },
      body,
      ...options,
    });
  }

  /** Removes tags from a resource. */
  untagResource(
    input: { resourceArn: ResourceArn; tagKeys: string[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("DELETE", "UntagResource", "/tags/{resourceArn}#tagKeys", {
      pathParams: { resourceArn: input.resourceArn },
      query: { tagKeys: input.tagKeys },
      ...options,
    });
  }

  /** Updates setting configurations for your account. */
  updateConfiguration(
    input: { ecrConfiguration: { rescanDuration?: "LIFETIME" | "DAYS_30" | "DAYS_180" } },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "UpdateConfiguration", "/configuration/update", {
      body: input,
      ...options,
    });
  }

  /** Activates, deactivates deep inspection, or updates custom paths for your account. */
  updateEc2DeepInspectionConfiguration(
    input: { activateDeepInspection?: boolean; packagePaths?: string[] } = {},
    options?: RequestOptions
  ): Promise<{
    errorMessage?: string;
    orgPackagePaths?: string[];
    packagePaths?: string[];
    status?: "ACTIVATED" | "DEACTIVATED" | "PENDING" | "FAILED";
  }> {
    return this.request(
      "POST",
      "UpdateEc2DeepInspectionConfiguration",
      "/ec2deepinspectionconfiguration/update",
      { body: input, ...options }
    );
  }

  /** Updates an encryption key. */
  updateEncryptionKey(
    input: { kmsKeyId: string; resourceType: EncryptionKeyResourceType; scanType: ScanType },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("PUT", "UpdateEncryptionKey", "/encryptionkey/update", {
      body: input,
      ...options,
    });
  }

  /** Specifies the action applied to findings that match the filter. */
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
  ): Promise<{ arn: FilterArn }> {
    return this.request("POST", "UpdateFilter", "/filters/update", { body: input, ...options });
  }

  /** Updates deep inspection custom paths for your organization. */
  updateOrgEc2DeepInspectionConfiguration(
    input: { orgPackagePaths: string[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request(
      "POST",
      "UpdateOrgEc2DeepInspectionConfiguration",
      "/ec2deepinspectionconfiguration/org/update",
      { body: input, ...options }
    );
  }

  /** Updates the configurations for your Amazon Inspector organization. */
  updateOrganizationConfiguration(
    input: { autoEnable: AutoEnable },
    options?: RequestOptions
  ): Promise<{ autoEnable: AutoEnable }> {
    return this.request(
      "POST",
      "UpdateOrganizationConfiguration",
      "/organizationconfiguration/update",
      { body: input, ...options }
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: Inspector2ClientConfig = {}): Inspector2Client {
  return new Inspector2Client(config);
}
