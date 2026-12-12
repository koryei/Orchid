/**
 * Typed surface of the Inspector2 client.
 *
 * Every member is installed at runtime from the route table; these
 * declarations are erased at build time so they cost nothing in the bundle.
 */
import type {
  AccountId,
  EncryptionKeyResourceType,
  FilterAction,
  FilterArn,
  FindingArn,
  GroupKey,
  JsonObject,
  NextToken,
  ReportFormat,
  ReportId,
  ResourceArn,
  ResourceScanType,
  SbomReportFormat,
  ScanType,
  SortOrder,
  TagMap,
} from "./models";
import type {
  AutoEnable,
  CoverageFilterCriteria,
  Destination,
  EcrConfigurationState,
  FilterCriteria,
  ResourceFilterCriteria,
} from "./models-2";

/** Per-call options accepted by every SDK method. */
export interface SurfaceRequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** One typed method per operation of the Inspector2 API. */
export interface Inspector2Surface {
  associateMember(
    input: { accountId: AccountId },
    options?: SurfaceRequestOptions
  ): Promise<{ accountId?: AccountId }>;
  batchGetAccountStatus(
    input: { accountIds?: AccountId[] },
    options?: SurfaceRequestOptions
  ): Promise<{ accounts: JsonObject[]; failedAccounts?: JsonObject[] }>;
  batchGetCodeSnippet(
    input: { findingArns: FindingArn[] },
    options?: SurfaceRequestOptions
  ): Promise<{ codeSnippetResults?: JsonObject[]; errors?: JsonObject[] }>;
  batchGetFindingDetails(
    input: { findingArns: FindingArn[] },
    options?: SurfaceRequestOptions
  ): Promise<{ findingDetails?: JsonObject[]; errors?: JsonObject[] }>;
  batchGetFreeTrialInfo(
    input: { accountIds: string[] },
    options?: SurfaceRequestOptions
  ): Promise<{ accounts: JsonObject[]; failedAccounts: JsonObject[] }>;
  batchGetMemberEc2DeepInspectionStatus(
    input: { accountIds?: AccountId[] },
    options?: SurfaceRequestOptions
  ): Promise<{ accountIds?: JsonObject[]; failedAccountIds?: JsonObject[] }>;
  batchUpdateMemberEc2DeepInspectionStatus(
    input: { accountIds: Array<{ accountId: AccountId; activateDeepInspection: boolean }> },
    options?: SurfaceRequestOptions
  ): Promise<{ accountIds?: JsonObject[]; failedAccountIds?: JsonObject[] }>;
  cancelFindingsReport(
    input: { reportId: ReportId },
    options?: SurfaceRequestOptions
  ): Promise<{ reportId: ReportId }>;
  cancelSbomExport(
    input: { reportId: ReportId },
    options?: SurfaceRequestOptions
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
    options?: SurfaceRequestOptions
  ): Promise<{ arn: FilterArn }>;
  createFindingsReport(
    input: {
      reportFormat: ReportFormat;
      s3Destination: Destination;
      filterCriteria?: FilterCriteria;
    },
    options?: SurfaceRequestOptions
  ): Promise<{ reportId?: ReportId }>;
  createSbomExport(
    input: {
      reportFormat: SbomReportFormat;
      s3Destination: Destination;
      resourceFilterCriteria?: ResourceFilterCriteria;
    },
    options?: SurfaceRequestOptions
  ): Promise<{ reportId?: ReportId }>;
  deleteFilter(
    input: { arn: FilterArn },
    options?: SurfaceRequestOptions
  ): Promise<{ arn: FilterArn }>;
  describeOrganizationConfiguration(
    options?: SurfaceRequestOptions
  ): Promise<{ autoEnable?: AutoEnable; maxAccountLimitReached?: boolean }>;
  disable(
    input: { accountIds?: AccountId[]; resourceTypes?: ResourceScanType[] },
    options?: SurfaceRequestOptions
  ): Promise<{ accounts: JsonObject[]; failedAccounts?: JsonObject[] }>;
  disableDelegatedAdminAccount(
    input: { delegatedAdminAccountId: AccountId },
    options?: SurfaceRequestOptions
  ): Promise<{ delegatedAdminAccountId: AccountId }>;
  disassociateMember(
    input: { accountId: AccountId },
    options?: SurfaceRequestOptions
  ): Promise<{ accountId: AccountId }>;
  enable(
    input: { resourceTypes: ResourceScanType[]; accountIds?: AccountId[]; clientToken?: string },
    options?: SurfaceRequestOptions
  ): Promise<{ accounts: JsonObject[]; failedAccounts?: JsonObject[] }>;
  enableDelegatedAdminAccount(
    input: { delegatedAdminAccountId: AccountId; clientToken?: string },
    options?: SurfaceRequestOptions
  ): Promise<{ delegatedAdminAccountId: AccountId }>;
  getConfiguration(
    options?: SurfaceRequestOptions
  ): Promise<{ ecrConfiguration?: EcrConfigurationState }>;
  getDelegatedAdminAccount(options?: SurfaceRequestOptions): Promise<{
    delegatedAdmin?: { accountId?: AccountId; relationshipStatus?: string };
  }>;
  getEc2DeepInspectionConfiguration(options?: SurfaceRequestOptions): Promise<{
    errorMessage?: string;
    orgPackagePaths?: string[];
    packagePaths?: string[];
    status?: "ACTIVATED" | "DEACTIVATED" | "PENDING" | "FAILED";
  }>;
  getEncryptionKey(
    input: { resourceType: EncryptionKeyResourceType; scanType: ScanType },
    options?: SurfaceRequestOptions
  ): Promise<{ kmsKeyId: string }>;
  getFindingsReportStatus(
    input?: { reportId?: ReportId },
    options?: SurfaceRequestOptions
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
    options?: SurfaceRequestOptions
  ): Promise<{ member?: { accountId?: AccountId; relationshipStatus?: string } }>;
  getSbomExport(
    input: { reportId: ReportId },
    options?: SurfaceRequestOptions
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
    options?: SurfaceRequestOptions
  ): Promise<{ nextToken?: NextToken; permissions: JsonObject[] }>;
  listCoverage(
    input?: {
      filterCriteria?: CoverageFilterCriteria;
      maxResults?: number;
      nextToken?: NextToken;
    },
    options?: SurfaceRequestOptions
  ): Promise<{ coveredResources?: JsonObject[]; nextToken?: NextToken }>;
  listCoverageStatistics(
    input?: {
      filterCriteria?: CoverageFilterCriteria;
      groupBy?: GroupKey;
      nextToken?: NextToken;
    },
    options?: SurfaceRequestOptions
  ): Promise<{ countsByGroup?: JsonObject[]; nextToken?: NextToken; totalCounts: number }>;
  listDelegatedAdminAccounts(
    input?: { maxResults?: number; nextToken?: NextToken },
    options?: SurfaceRequestOptions
  ): Promise<{ delegatedAdminAccounts?: JsonObject[]; nextToken?: NextToken }>;
  listFilters(
    input?: { action?: FilterAction; arns?: FilterArn[]; maxResults?: number; nextToken?: NextToken },
    options?: SurfaceRequestOptions
  ): Promise<{ filters: JsonObject[]; nextToken?: NextToken }>;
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
      aggregationRequest?: JsonObject;
      accountIds?: Array<{ comparison: string; value: string }>;
      maxResults?: number;
      nextToken?: NextToken;
    },
    options?: SurfaceRequestOptions
  ): Promise<{ aggregationType: string; nextToken?: NextToken; responses?: JsonObject[] }>;
  listFindings(
    input?: {
      filterCriteria?: FilterCriteria;
      maxResults?: number;
      nextToken?: NextToken;
      sortCriteria?: { field?: string; sortOrder?: SortOrder };
    },
    options?: SurfaceRequestOptions
  ): Promise<{ findings?: JsonObject[]; nextToken?: NextToken }>;
  listMembers(
    input?: { maxResults?: number; nextToken?: NextToken; onlyAssociated?: boolean },
    options?: SurfaceRequestOptions
  ): Promise<{ members?: JsonObject[]; nextToken?: NextToken }>;
  listTagsForResource(
    input: { resourceArn: ResourceArn },
    options?: SurfaceRequestOptions
  ): Promise<{ tags?: TagMap }>;
  tagResource(
    input: { resourceArn: ResourceArn; tags: TagMap },
    options?: SurfaceRequestOptions
  ): Promise<JsonObject>;
  listUsageTotals(
    input?: { accountIds?: string[]; maxResults?: number; nextToken?: NextToken },
    options?: SurfaceRequestOptions
  ): Promise<{ nextToken?: string; totals?: JsonObject[] }>;
  resetEncryptionKey(
    input: { resourceType: EncryptionKeyResourceType; scanType: ScanType },
    options?: SurfaceRequestOptions
  ): Promise<JsonObject>;
  searchVulnerabilities(
    input: { filterCriteria: { vulnerabilityIds?: string[] }; nextToken?: NextToken },
    options?: SurfaceRequestOptions
  ): Promise<{ nextToken?: NextToken; vulnerabilities: JsonObject[] }>;
  untagResource(
    input: { resourceArn: ResourceArn; tagKeys: string[] },
    options?: SurfaceRequestOptions
  ): Promise<JsonObject>;
  updateConfiguration(
    input: { ecrConfiguration: { rescanDuration?: "LIFETIME" | "DAYS_30" | "DAYS_180" } },
    options?: SurfaceRequestOptions
  ): Promise<JsonObject>;
  updateEc2DeepInspectionConfiguration(
    input?: { activateDeepInspection?: boolean; packagePaths?: string[] },
    options?: SurfaceRequestOptions
  ): Promise<{
    errorMessage?: string;
    orgPackagePaths?: string[];
    packagePaths?: string[];
    status?: "ACTIVATED" | "DEACTIVATED" | "PENDING" | "FAILED";
  }>;
  updateEncryptionKey(
    input: { kmsKeyId: string; resourceType: EncryptionKeyResourceType; scanType: ScanType },
    options?: SurfaceRequestOptions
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
    options?: SurfaceRequestOptions
  ): Promise<{ arn: FilterArn }>;
  updateOrgEc2DeepInspectionConfiguration(
    input: { orgPackagePaths: string[] },
    options?: SurfaceRequestOptions
  ): Promise<JsonObject>;
  updateOrganizationConfiguration(
    input: { autoEnable: AutoEnable },
    options?: SurfaceRequestOptions
  ): Promise<{ autoEnable: AutoEnable }>;
}
