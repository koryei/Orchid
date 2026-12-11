/**
 * Request and response shapes of the AWS CodeBuild (2016-10-06) API.
 *
 * Shared by the SDK client and the MCP server through `@factory/core` so a
 * package only declares its operation table, not its whole type surface.
 */
import type {
  Build,
  BuildBatch,
  BuildNotDeleted,
  CodeCoverage,
  EnvironmentPlatform,
  EnvironmentVariable,
  JsonObject,
  Project,
  ProjectArtifacts,
  ProjectEnvironment,
  ProjectSource,
  ProjectVisibilityType,
  Report,
  ReportExportConfig,
  ReportGroup,
  ReportGroupTrendStats,
  ReportWithRawData,
  SourceCredentialsInfo,
  TestCase,
  Webhook,
} from "./codebuild-models";

/** Request body of `BatchDeleteBuilds`. */
export type BatchDeleteBuildsRequest = JsonObject & { ids: string[] };
/** Response of `BatchDeleteBuilds`. */
export type BatchDeleteBuildsResponse = JsonObject & {
  buildsDeleted?: string[];
  buildsNotDeleted?: BuildNotDeleted[];
};
/** Request body of `BatchGetBuildBatches`. */
export type BatchGetBuildBatchesRequest = JsonObject & { ids: string[] };
/** Response of `BatchGetBuildBatches`. */
export type BatchGetBuildBatchesResponse = JsonObject & {
  buildBatches?: BuildBatch[];
  buildBatchesNotFound?: string[];
};
/** Request body of `BatchGetBuilds`. */
export type BatchGetBuildsRequest = JsonObject & { ids: string[] };
/** Response of `BatchGetBuilds`. */
export type BatchGetBuildsResponse = JsonObject & {
  builds?: Build[];
  buildsNotFound?: string[];
};
/** Request body of `BatchGetProjects`. */
export type BatchGetProjectsRequest = JsonObject & { names: string[] };
/** Response of `BatchGetProjects`. */
export type BatchGetProjectsResponse = JsonObject & {
  projects?: Project[];
  projectsNotFound?: string[];
};
/** Request body of `BatchGetReportGroups`. */
export type BatchGetReportGroupsRequest = JsonObject & { reportGroupArns: string[] };
/** Response of `BatchGetReportGroups`. */
export type BatchGetReportGroupsResponse = JsonObject & { reportGroups?: ReportGroup[] };
/** Request body of `BatchGetReports`. */
export type BatchGetReportsRequest = JsonObject & { reportArns: string[] };
/** Response of `BatchGetReports`. */
export type BatchGetReportsResponse = JsonObject & { reports?: Report[] };
/** Request body of `CreateProject`. */
export type CreateProjectRequest = JsonObject & {
  name: string;
  source: ProjectSource;
  artifacts: ProjectArtifacts;
  environment: ProjectEnvironment;
  serviceRole: string;
};
/** Response of `CreateProject`. */
export type CreateProjectResponse = JsonObject & { project?: Project };
/** Request body of `CreateReportGroup`. */
export type CreateReportGroupRequest = JsonObject & {
  name: string;
  type: string;
  exportConfig: ReportExportConfig;
};
/** Response of `CreateReportGroup`. */
export type CreateReportGroupResponse = JsonObject & { reportGroup?: ReportGroup };
/** Request body of `CreateWebhook`. */
export type CreateWebhookRequest = JsonObject & { projectName: string };
/** Response of `CreateWebhook`. */
export type CreateWebhookResponse = JsonObject & { webhook?: Webhook };
/** Request body of `DeleteBuildBatch`. */
export type DeleteBuildBatchRequest = JsonObject & { id: string };
/** Response of `DeleteBuildBatch`. */
export type DeleteBuildBatchResponse = JsonObject & {
  statusCode?: string;
  buildsDeleted?: string[];
  buildsNotDeleted?: BuildNotDeleted[];
};
/** Request body of `DeleteProject`. */
export type DeleteProjectRequest = JsonObject & { name: string };
/** Response of `DeleteProject`. */
export type DeleteProjectResponse = JsonObject;
/** Request body of `DeleteReport`. */
export type DeleteReportRequest = JsonObject & { arn: string };
/** Response of `DeleteReport`. */
export type DeleteReportResponse = JsonObject;
/** Request body of `DeleteReportGroup`. */
export type DeleteReportGroupRequest = JsonObject & { arn: string; deleteReports?: boolean };
/** Response of `DeleteReportGroup`. */
export type DeleteReportGroupResponse = JsonObject;
/** Request body of `DeleteResourcePolicy`. */
export type DeleteResourcePolicyRequest = JsonObject & { resourceArn: string };
/** Response of `DeleteResourcePolicy`. */
export type DeleteResourcePolicyResponse = JsonObject;
/** Request body of `DeleteSourceCredentials`. */
export type DeleteSourceCredentialsRequest = JsonObject & { arn: string };
/** Response of `DeleteSourceCredentials`. */
export type DeleteSourceCredentialsResponse = JsonObject & { arn?: string };
/** Request body of `DeleteWebhook`. */
export type DeleteWebhookRequest = JsonObject & { projectName: string };
/** Response of `DeleteWebhook`. */
export type DeleteWebhookResponse = JsonObject;
/** Request body of `DescribeCodeCoverages`. */
export type DescribeCodeCoveragesRequest = JsonObject & {
  reportArn: string;
  nextToken?: string;
  maxResults?: number;
};
/** Response of `DescribeCodeCoverages`. */
export type DescribeCodeCoveragesResponse = JsonObject & {
  nextToken?: string;
  codeCoverages?: CodeCoverage[];
};
/** Request body of `DescribeTestCases`. */
export type DescribeTestCasesRequest = JsonObject & {
  reportArn: string;
  nextToken?: string;
  maxResults?: number;
};
/** Response of `DescribeTestCases`. */
export type DescribeTestCasesResponse = JsonObject & {
  nextToken?: string;
  testCases?: TestCase[];
};
/** Request body of `GetReportGroupTrend`. */
export type GetReportGroupTrendRequest = JsonObject & {
  reportGroupArn: string;
  numOfReports?: number;
  trendField: string;
};
/** Response of `GetReportGroupTrend`. */
export type GetReportGroupTrendResponse = JsonObject & {
  stats?: ReportGroupTrendStats;
  rawData?: ReportWithRawData[];
};
/** Request body of `GetResourcePolicy`. */
export type GetResourcePolicyRequest = JsonObject & { resourceArn: string };
/** Response of `GetResourcePolicy`. */
export type GetResourcePolicyResponse = JsonObject & { policy?: string };
/** Request body of `ImportSourceCredentials`. */
export type ImportSourceCredentialsRequest = JsonObject & {
  token: string;
  serverType: string;
  authType: string;
};
/** Response of `ImportSourceCredentials`. */
export type ImportSourceCredentialsResponse = JsonObject & { arn?: string };
/** Request body of `InvalidateProjectCache`. */
export type InvalidateProjectCacheRequest = JsonObject & { projectName: string };
/** Response of `InvalidateProjectCache`. */
export type InvalidateProjectCacheResponse = JsonObject;
/** Request body of `ListBuildBatches`. */
export type ListBuildBatchesRequest = JsonObject & { maxResults?: number; nextToken?: string };
/** Response of `ListBuildBatches`. */
export type ListBuildBatchesResponse = JsonObject & { ids?: string[]; nextToken?: string };
/** Request body of `ListBuildBatchesForProject`. */
export type ListBuildBatchesForProjectRequest = JsonObject & {
  projectName?: string;
  maxResults?: number;
  nextToken?: string;
};
/** Response of `ListBuildBatchesForProject`. */
export type ListBuildBatchesForProjectResponse = JsonObject & {
  ids?: string[];
  nextToken?: string;
};
/** Request body of `ListBuilds`. */
export type ListBuildsRequest = JsonObject & { nextToken?: string };
/** Response of `ListBuilds`. */
export type ListBuildsResponse = JsonObject & { ids?: string[]; nextToken?: string };
/** Request body of `ListBuildsForProject`. */
export type ListBuildsForProjectRequest = JsonObject & { projectName: string; nextToken?: string };
/** Response of `ListBuildsForProject`. */
export type ListBuildsForProjectResponse = JsonObject & { ids?: string[]; nextToken?: string };
/** Request body of `ListCuratedEnvironmentImages`. */
export type ListCuratedEnvironmentImagesRequest = JsonObject;
/** Response of `ListCuratedEnvironmentImages`. */
export type ListCuratedEnvironmentImagesResponse = JsonObject & {
  platforms?: EnvironmentPlatform[];
};
/** Request body of `ListProjects`. */
export type ListProjectsRequest = JsonObject & { nextToken?: string };
/** Response of `ListProjects`. */
export type ListProjectsResponse = JsonObject & { nextToken?: string; projects?: string[] };
/** Request body of `ListReportGroups`. */
export type ListReportGroupsRequest = JsonObject & { maxResults?: number; nextToken?: string };
/** Response of `ListReportGroups`. */
export type ListReportGroupsResponse = JsonObject & {
  nextToken?: string;
  reportGroups?: string[];
};
/** Request body of `ListReports`. */
export type ListReportsRequest = JsonObject & { maxResults?: number; nextToken?: string };
/** Response of `ListReports`. */
export type ListReportsResponse = JsonObject & { nextToken?: string; reports?: string[] };
/** Request body of `ListReportsForReportGroup`. */
export type ListReportsForReportGroupRequest = JsonObject & {
  reportGroupArn: string;
  maxResults?: number;
  nextToken?: string;
};
/** Response of `ListReportsForReportGroup`. */
export type ListReportsForReportGroupResponse = JsonObject & {
  nextToken?: string;
  reports?: string[];
};
/** Request body of `ListSharedProjects`. */
export type ListSharedProjectsRequest = JsonObject & { maxResults?: number; nextToken?: string };
/** Response of `ListSharedProjects`. */
export type ListSharedProjectsResponse = JsonObject & {
  nextToken?: string;
  projects?: string[];
};
/** Request body of `ListSharedReportGroups`. */
export type ListSharedReportGroupsRequest = JsonObject & {
  maxResults?: number;
  nextToken?: string;
};
/** Response of `ListSharedReportGroups`. */
export type ListSharedReportGroupsResponse = JsonObject & {
  nextToken?: string;
  reportGroups?: string[];
};
/** Request body of `ListSourceCredentials`. */
export type ListSourceCredentialsRequest = JsonObject;
/** Response of `ListSourceCredentials`. */
export type ListSourceCredentialsResponse = JsonObject & {
  sourceCredentialsInfos?: SourceCredentialsInfo[];
};
/** Request body of `PutResourcePolicy`. */
export type PutResourcePolicyRequest = JsonObject & { policy: string; resourceArn: string };
/** Response of `PutResourcePolicy`. */
export type PutResourcePolicyResponse = JsonObject & { resourceArn?: string };
/** Request body of `RetryBuild`. */
export type RetryBuildRequest = JsonObject & { id?: string };
/** Response of `RetryBuild`. */
export type RetryBuildResponse = JsonObject & { build?: Build };
/** Request body of `RetryBuildBatch`. */
export type RetryBuildBatchRequest = JsonObject & { id?: string; retryType?: string };
/** Response of `RetryBuildBatch`. */
export type RetryBuildBatchResponse = JsonObject & { buildBatch?: BuildBatch };
/** Request body of `StartBuild`. */
export type StartBuildRequest = JsonObject & {
  projectName: string;
  sourceVersion?: string;
  environmentVariablesOverride?: EnvironmentVariable[];
};
/** Response of `StartBuild`. */
export type StartBuildResponse = JsonObject & { build?: Build };
/** Request body of `StartBuildBatch`. */
export type StartBuildBatchRequest = JsonObject & {
  projectName: string;
  sourceVersion?: string;
  environmentVariablesOverride?: EnvironmentVariable[];
};
/** Response of `StartBuildBatch`. */
export type StartBuildBatchResponse = JsonObject & { buildBatch?: BuildBatch };
/** Request body of `StopBuild`. */
export type StopBuildRequest = JsonObject & { id: string };
/** Response of `StopBuild`. */
export type StopBuildResponse = JsonObject & { build?: Build };
/** Request body of `StopBuildBatch`. */
export type StopBuildBatchRequest = JsonObject & { id: string };
/** Response of `StopBuildBatch`. */
export type StopBuildBatchResponse = JsonObject & { buildBatch?: BuildBatch };
/** Request body of `UpdateProject`. */
export type UpdateProjectRequest = JsonObject & { name: string };
/** Response of `UpdateProject`. */
export type UpdateProjectResponse = JsonObject & { project?: Project };
/** Request body of `UpdateProjectVisibility`. */
export type UpdateProjectVisibilityRequest = JsonObject & {
  projectArn: string;
  projectVisibility: ProjectVisibilityType;
  resourceAccessRole?: string;
};
/** Response of `UpdateProjectVisibility`. */
export type UpdateProjectVisibilityResponse = JsonObject & {
  projectArn?: string;
  publicProjectAlias?: string;
  projectVisibility?: ProjectVisibilityType;
};
/** Request body of `UpdateReportGroup`. */
export type UpdateReportGroupRequest = JsonObject & {
  arn: string;
  exportConfig?: ReportExportConfig;
};
/** Response of `UpdateReportGroup`. */
export type UpdateReportGroupResponse = JsonObject & { reportGroup?: ReportGroup };
/** Request body of `UpdateWebhook`. */
export type UpdateWebhookRequest = JsonObject & { projectName: string };
/** Response of `UpdateWebhook`. */
export type UpdateWebhookResponse = JsonObject & { webhook?: Webhook };

/** Enum-like aliases kept for API compatibility with the OpenAPI document. */
export type ArtifactsType = string;
export type AuthType = string;
export type BatchRestrictions = JsonObject;
export type BuildBatchFilter = JsonObject;
export type BuildBatchPhase = JsonObject;
export type BuildGroup = JsonObject;
export type BuildPhase = JsonObject;
export type BuildStatusConfig = JsonObject;
export type CacheMode = string;
export type CacheType = string;
export type CloudWatchLogsConfig = JsonObject;
export type ComputeType = string;
export type CredentialProviderType = string;
export type EnvironmentImage = JsonObject;
export type EnvironmentType = string;
export type EnvironmentVariableType = string;
export type FileSystemType = string;
export type GitSubmodulesConfig = JsonObject;
export type ImagePullCredentialsType = string;
export type LogsConfig = JsonObject;
export type LogsConfigStatusType = string;
export type OperationId = string;
export type ProjectBuildBatchConfig = JsonObject;
export type ProjectCache = JsonObject;
export type ProjectFileSystemLocation = JsonObject;
export type ProjectSortByType = string;
export type ProjectSourceVersion = JsonObject;
export type RegistryCredential = JsonObject;
export type ReportCodeCoverageSortByType = string;
export type ReportFilter = JsonObject;
export type ReportGroupSortByType = string;
export type ReportGroupTrendFieldType = string;
export type ReportStatusType = string;
export type ReportType = string;
export type RetryBuildBatchType = string;
export type S3LogsConfig = JsonObject;
export type S3ReportExportConfig = JsonObject;
export type ServerType = string;
export type SharedResourceSortByType = string;
export type SourceAuth = JsonObject;
export type SourceType = string;
export type StatusType = string;
export type TestCaseFilter = JsonObject;
export type VpcConfig = JsonObject;
export type WebhookBuildType = string;
export type WebhookFilterType = string;
