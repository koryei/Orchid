/**
 * Zero-dependency TypeScript SDK for AWS CodeBuild (2016-10-06).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is an AWS JSON 1.1 POST whose path selects
 * the operation (`/#X-Amz-Target=CodeBuild_20161006.<OperationId>`), matching
 * the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-codebuild-2016-10-06-openapi.json`.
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

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link CodeBuildClient}. */
export interface CodeBuildClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class CodeBuildApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly operationId: string;

  constructor(operationId: string, status: number, body: unknown) {
    super(`HTTP ${status} for ${operationId}`);
    this.name = "CodeBuildApiError";
    this.status = status;
    this.body = body;
    this.operationId = operationId;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://codebuild.${DEFAULT_REGION}.amazonaws.com`;
/** Value prefix of the `X-Amz-Target` header for this service. */
export const TARGET_PREFIX = "CodeBuild_20161006.";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Canonical request path for a CodeBuild operation. */
export function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}${operationId}`;
}

/** Every operation of the CodeBuild API, in specification order. */
export const OPERATION_IDS = [
  "BatchDeleteBuilds",
  "BatchGetBuildBatches",
  "BatchGetBuilds",
  "BatchGetProjects",
  "BatchGetReportGroups",
  "BatchGetReports",
  "CreateProject",
  "CreateReportGroup",
  "CreateWebhook",
  "DeleteBuildBatch",
  "DeleteProject",
  "DeleteReport",
  "DeleteReportGroup",
  "DeleteResourcePolicy",
  "DeleteSourceCredentials",
  "DeleteWebhook",
  "DescribeCodeCoverages",
  "DescribeTestCases",
  "GetReportGroupTrend",
  "GetResourcePolicy",
  "ImportSourceCredentials",
  "InvalidateProjectCache",
  "ListBuildBatches",
  "ListBuildBatchesForProject",
  "ListBuilds",
  "ListBuildsForProject",
  "ListCuratedEnvironmentImages",
  "ListProjects",
  "ListReportGroups",
  "ListReports",
  "ListReportsForReportGroup",
  "ListSharedProjects",
  "ListSharedReportGroups",
  "ListSourceCredentials",
  "PutResourcePolicy",
  "RetryBuild",
  "RetryBuildBatch",
  "StartBuild",
  "StartBuildBatch",
  "StopBuild",
  "StopBuildBatch",
  "UpdateProject",
  "UpdateProjectVisibility",
  "UpdateReportGroup",
  "UpdateWebhook",
] as const;

/** Union of all CodeBuild operation identifiers. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: targetPath(operationId),
  operationId,
}));

/** Sort direction accepted by the list operations. */
export type SortOrderType = "ASCENDING" | "DESCENDING";
/** Lifecycle status of a build, batch build, phase or report. */
export type StatusType = "SUCCEEDED" | "FAILED" | "FAULT" | "TIMED_OUT" | "IN_PROGRESS" | "STOPPED";
/** Kind of report produced by a report group. */
export type ReportType = "TEST" | "CODE_COVERAGE";
/** Source provider of imported credentials. */
export type ServerType = "GITHUB" | "BITBUCKET" | "GITHUB_ENTERPRISE";
/** Authentication flavour of imported credentials. */
export type AuthType = "OAUTH" | "BASIC_AUTH" | "PERSONAL_ACCESS_TOKEN";
/** Repository kind of a project source. */
export type SourceType =
  | "CODECOMMIT"
  | "CODEPIPELINE"
  | "GITHUB"
  | "S3"
  | "BITBUCKET"
  | "GITHUB_ENTERPRISE"
  | "NO_SOURCE";
/** Kind of build output artifact. */
export type ArtifactsType = "CODEPIPELINE" | "S3" | "NO_ARTIFACTS";
/** Container flavour used for a build. */
export type EnvironmentType =
  | "WINDOWS_CONTAINER"
  | "LINUX_CONTAINER"
  | "LINUX_GPU_CONTAINER"
  | "ARM_CONTAINER"
  | "WINDOWS_SERVER_2019_CONTAINER";
/** Compute class of the build environment. */
export type ComputeType =
  | "BUILD_GENERAL1_SMALL"
  | "BUILD_GENERAL1_MEDIUM"
  | "BUILD_GENERAL1_LARGE"
  | "BUILD_GENERAL1_2XLARGE";
/** Cache backend of a project. */
export type CacheType = "NO_CACHE" | "S3" | "LOCAL";
/** Local cache mode. */
export type CacheMode = "LOCAL_DOCKER_LAYER_CACHE" | "LOCAL_SOURCE_CACHE" | "LOCAL_CUSTOM_CACHE";
/** How CodeBuild pulls the build image. */
export type ImagePullCredentialsType = "CODEBUILD" | "SERVICE_ROLE";
/** Storage backend of an environment variable. */
export type EnvironmentVariableType = "PLAINTEXT" | "PARAMETER_STORE" | "SECRETS_MANAGER";
/** Kind of build a webhook triggers. */
export type WebhookBuildType = "BUILD" | "BUILD_BATCH";
/** Webhook filter dimensions. */
export type WebhookFilterType =
  | "EVENT"
  | "BASE_REF"
  | "HEAD_REF"
  | "ACTOR_ACCOUNT_ID"
  | "FILE_PATH"
  | "COMMIT_MESSAGE";
/** Public visibility of a project's builds. */
export type ProjectVisibilityType = "PUBLIC_READ" | "PRIVATE";
/** Enabled/disabled switch shared by log destinations. */
export type LogsConfigStatusType = "ENABLED" | "DISABLED";
/** Value accumulated by `GetReportGroupTrend`. */
export type ReportGroupTrendFieldType =
  | "PASS_RATE"
  | "DURATION"
  | "TOTAL"
  | "LINE_COVERAGE"
  | "LINES_COVERED"
  | "LINES_MISSED"
  | "BRANCH_COVERAGE"
  | "BRANCHES_COVERED"
  | "BRANCHES_MISSED";
/** Retry strategy for a failed batch build. */
export type RetryBuildBatchType = "RETRY_ALL_BUILDS" | "RETRY_FAILED_BUILDS";
/** Sort key of `DescribeCodeCoverages`. */
export type ReportCodeCoverageSortByType = "LINE_COVERAGE_PERCENTAGE" | "FILE_PATH";
/** Sort key of `ListProjects`. */
export type ProjectSortByType = "NAME" | "CREATED_TIME" | "LAST_MODIFIED_TIME";
/** Sort key of `ListReportGroups`. */
export type ReportGroupSortByType = "NAME" | "CREATED_TIME" | "LAST_MODIFIED_TIME";
/** Sort key of the shared-resource listings. */
export type SharedResourceSortByType = "ARN" | "MODIFIED_TIME";
/** Status of a report run. */
export type ReportStatusType = "GENERATING" | "SUCCEEDED" | "FAILED" | "INCOMPLETE" | "DELETING";
/** Backend that stores private registry credentials. */
export type CredentialProviderType = "SECRETS_MANAGER";
/** Supported file system types. */
export type FileSystemType = "EFS";

/** Key/value tag attached to a project or report group. */
export interface Tag extends JsonObject {
  key?: string;
  value?: string;
}

/** One environment variable of a project or build. */
export interface EnvironmentVariable extends JsonObject {
  name: string;
  value: string;
  type?: EnvironmentVariableType;
}

/** Authorization settings CodeBuild uses to reach source code. */
export interface SourceAuth extends JsonObject {
  type: AuthType;
  resource?: string;
}

/** Git submodules configuration. */
export interface GitSubmodulesConfig extends JsonObject {
  fetchSubmodules: boolean;
}

/** Build status reporting configuration. */
export interface BuildStatusConfig extends JsonObject {
  context?: string;
  targetUrl?: string;
}

/** Source code configuration of a project. */
export interface ProjectSource extends JsonObject {
  type: SourceType;
  location?: string;
  gitCloneDepth?: number;
  gitSubmodulesConfig?: GitSubmodulesConfig;
  buildspec?: string;
  auth?: SourceAuth;
  reportBuildStatus?: boolean;
  buildStatusConfig?: BuildStatusConfig;
  insecureSsl?: boolean;
  sourceIdentifier?: string;
}

/** A source identifier paired with the version to build. */
export interface ProjectSourceVersion extends JsonObject {
  sourceIdentifier: string;
  sourceVersion: string;
}

/** Build output artifact configuration. */
export interface ProjectArtifacts extends JsonObject {
  type: ArtifactsType;
  location?: string;
  path?: string;
  namespaceType?: "NONE" | "BUILD_ID";
  name?: string;
  packaging?: "NONE" | "ZIP";
  overrideArtifactName?: boolean;
  encryptionDisabled?: boolean;
  artifactIdentifier?: string;
  bucketOwnerAccess?: "NONE" | "READ_ONLY" | "FULL";
}

/** Cache configuration of a project. */
export interface ProjectCache extends JsonObject {
  type: CacheType;
  location?: string;
  modes?: CacheMode[];
}

/** Credentials used to pull a private build image. */
export interface RegistryCredential extends JsonObject {
  credential: string;
  credentialProvider: CredentialProviderType;
}

/** Build environment of a project. */
export interface ProjectEnvironment extends JsonObject {
  type: EnvironmentType;
  image: string;
  computeType: ComputeType;
  environmentVariables?: EnvironmentVariable[];
  privilegedMode?: boolean;
  certificate?: string;
  registryCredential?: RegistryCredential;
  imagePullCredentialsType?: ImagePullCredentialsType;
}

/** VPC configuration used by a project. */
export interface VpcConfig extends JsonObject {
  vpcId?: string;
  subnets?: string[];
  securityGroupIds?: string[];
}

/** CloudWatch Logs destination of a project. */
export interface CloudWatchLogsConfig extends JsonObject {
  status: LogsConfigStatusType;
  groupName?: string;
  streamName?: string;
}

/** S3 Logs destination of a project. */
export interface S3LogsConfig extends JsonObject {
  status: LogsConfigStatusType;
  location?: string;
  encryptionDisabled?: boolean;
  bucketOwnerAccess?: "NONE" | "READ_ONLY" | "FULL";
}

/** Combined log destinations of a project. */
export interface LogsConfig extends JsonObject {
  cloudWatchLogs?: CloudWatchLogsConfig;
  s3Logs?: S3LogsConfig;
}

/** EFS mount configuration of a project. */
export interface ProjectFileSystemLocation extends JsonObject {
  type?: FileSystemType;
  location?: string;
  mountPoint?: string;
  identifier?: string;
  mountOptions?: string;
}

/** Restrictions applied to every build of a batch. */
export interface BatchRestrictions extends JsonObject {
  maximumBuildsAllowed?: number;
  computeTypesAllowed?: string[];
}

/** Batch build options of a project. */
export interface ProjectBuildBatchConfig extends JsonObject {
  serviceRole?: string;
  combineArtifacts?: boolean;
  restrictions?: BatchRestrictions;
  timeoutInMins?: number;
  batchReportMode?: "REPORT_INDIVIDUAL_BUILDS" | "REPORT_AGGREGATED_BATCH";
}

/** One webhook filter rule. */
export interface WebhookFilter extends JsonObject {
  type: WebhookFilterType;
  pattern: string;
  excludeMatchedPattern?: boolean;
}

/** A group of webhook filters that must all match. */
export type FilterGroup = WebhookFilter[];

/** Webhook connecting repository events to a project. */
export interface Webhook extends JsonObject {
  url?: string;
  payloadUrl?: string;
  secret?: string;
  branchFilter?: string;
  filterGroups?: FilterGroup[];
  buildType?: WebhookBuildType;
  lastModifiedSecret?: string;
}

/** Information about a build that could not be deleted. */
export interface BuildNotDeleted extends JsonObject {
  id?: string;
  statusCode?: string;
}

/** Additional context about a build phase. */
export interface PhaseContext extends JsonObject {
  statusCode?: string;
  message?: string;
}

/** One phase of a build. */
export interface BuildPhase extends JsonObject {
  phaseType?: string;
  phaseStatus?: StatusType;
  startTime?: string;
  endTime?: string;
  durationInSeconds?: number;
  contexts?: PhaseContext[];
}

/** Information about a build. */
export interface Build extends JsonObject {
  id?: string;
  arn?: string;
  buildNumber?: number;
  startTime?: string;
  endTime?: string;
  currentPhase?: string;
  buildStatus?: StatusType;
  sourceVersion?: string;
  resolvedSourceVersion?: string;
  projectName?: string;
  phases?: BuildPhase[];
  source?: ProjectSource;
  artifacts?: ProjectArtifacts;
  cache?: ProjectCache;
  environment?: ProjectEnvironment;
  serviceRole?: string;
  timeoutInMinutes?: number;
  queuedTimeoutInMinutes?: number;
  buildComplete?: boolean;
  initiator?: string;
  vpcConfig?: VpcConfig;
  encryptionKey?: string;
  reportArns?: string[];
  fileSystemLocations?: ProjectFileSystemLocation[];
  buildBatchArn?: string;
}

/** One group of builds inside a batch build. */
export interface BuildGroup extends JsonObject {
  identifier?: string;
  dependsOn?: string[];
  ignoreFailure?: boolean;
  currentBuildSummary?: JsonObject;
  priorBuildSummaryList?: JsonObject[];
}

/** One phase of a batch build. */
export interface BuildBatchPhase extends JsonObject {
  phaseType?: string;
  phaseStatus?: StatusType;
  startTime?: string;
  endTime?: string;
  durationInSeconds?: number;
  contexts?: PhaseContext[];
}

/** Information about a batch build. */
export interface BuildBatch extends JsonObject {
  id?: string;
  arn?: string;
  startTime?: string;
  endTime?: string;
  currentPhase?: string;
  buildBatchStatus?: StatusType;
  sourceVersion?: string;
  resolvedSourceVersion?: string;
  projectName?: string;
  phases?: BuildBatchPhase[];
  source?: ProjectSource;
  artifacts?: ProjectArtifacts;
  cache?: ProjectCache;
  environment?: ProjectEnvironment;
  serviceRole?: string;
  complete?: boolean;
  initiator?: string;
  encryptionKey?: string;
  buildBatchNumber?: number;
  buildGroups?: BuildGroup[];
}

/** Information about a build project. */
export interface Project extends JsonObject {
  name?: string;
  arn?: string;
  description?: string;
  source?: ProjectSource;
  secondarySources?: ProjectSource[];
  artifacts?: ProjectArtifacts;
  cache?: ProjectCache;
  environment?: ProjectEnvironment;
  serviceRole?: string;
  timeoutInMinutes?: number;
  queuedTimeoutInMinutes?: number;
  encryptionKey?: string;
  tags?: Tag[];
  created?: string;
  lastModified?: string;
  webhook?: Webhook;
  vpcConfig?: VpcConfig;
  logsConfig?: LogsConfig;
  fileSystemLocations?: ProjectFileSystemLocation[];
  buildBatchConfig?: ProjectBuildBatchConfig;
  concurrentBuildLimit?: number;
  projectVisibility?: ProjectVisibilityType;
  publicProjectAlias?: string;
  resourceAccessRole?: string;
}

/** S3 destination of an exported report. */
export interface S3ReportExportConfig extends JsonObject {
  bucket?: string;
  bucketOwner?: string;
  path?: string;
  packaging?: "ZIP" | "NONE";
  encryptionKey?: string;
  encryptionDisabled?: boolean;
}

/** Where a report group exports its raw results. */
export interface ReportExportConfig extends JsonObject {
  exportConfigType?: "S3" | "NO_EXPORT";
  s3Destination?: S3ReportExportConfig;
}

/** A series of reports produced by a build. */
export interface ReportGroup extends JsonObject {
  arn?: string;
  name?: string;
  type?: ReportType;
  exportConfig?: ReportExportConfig;
  created?: string;
  lastModified?: string;
  tags?: Tag[];
  status?: "ACTIVE" | "DELETING";
}

/** One report run. */
export interface Report extends JsonObject {
  arn?: string;
  type?: ReportType;
  name?: string;
  reportGroupArn?: string;
  executionId?: string;
  status?: ReportStatusType;
  created?: string;
  expired?: string;
  exportConfig?: ReportExportConfig;
  truncated?: boolean;
  testSummary?: JsonObject;
  codeCoverageSummary?: JsonObject;
}

/** Code coverage figures for one file. */
export interface CodeCoverage extends JsonObject {
  id?: string;
  reportARN?: string;
  filePath?: string;
  lineCoveragePercentage?: number;
  linesCovered?: number;
  linesMissed?: number;
  branchCoveragePercentage?: number;
  branchesCovered?: number;
  branchesMissed?: number;
  expired?: string;
}

/** One test case of a test report. */
export interface TestCase extends JsonObject {
  status?: string;
  durationInNanoSeconds?: number;
  message?: string;
  expired?: string;
  testRawDataPath?: string;
  prefix?: string;
  name?: string;
  reportArn?: string;
}

/** Filter applied to the returned test cases. */
export interface TestCaseFilter extends JsonObject {
  status?: string;
  keyword?: string;
}

/** Filter applied to the returned reports. */
export interface ReportFilter extends JsonObject {
  status?: ReportStatusType;
}

/** Filter applied to the returned batch builds. */
export interface BuildBatchFilter extends JsonObject {
  status?: StatusType;
}

/** Statistics accumulated by `GetReportGroupTrend`. */
export interface ReportGroupTrendStats extends JsonObject {
  average?: string;
  max?: string;
  min?: string;
}

/** One report together with its raw trend value. */
export interface ReportWithRawData extends JsonObject {
  reportArn?: string;
  data?: string;
}

/** A Docker image managed by CodeBuild. */
export interface EnvironmentImage extends JsonObject {
  name?: string;
  description?: string;
  versions?: string[];
}

/** A group of Docker images sharing a language. */
export interface EnvironmentLanguage extends JsonObject {
  language?: string;
  images?: EnvironmentImage[];
}

/** A platform with its available language images. */
export interface EnvironmentPlatform extends JsonObject {
  platform?: string;
  languages?: EnvironmentLanguage[];
}

/** Stored repository credentials (never the secret itself). */
export interface SourceCredentialsInfo extends JsonObject {
  arn?: string;
  serverType?: ServerType;
  authType?: AuthType;
  resourceArn?: string;
}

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
export type BatchGetReportGroupsResponse = JsonObject & {
  reportGroups?: ReportGroup[];
  reportGroupsNotFound?: string[];
};

/** Request body of `BatchGetReports`. */
export type BatchGetReportsRequest = JsonObject & { reportArns: string[] };
/** Response of `BatchGetReports`. */
export type BatchGetReportsResponse = JsonObject & {
  reports?: Report[];
  reportsNotFound?: string[];
};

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
  type: ReportType;
  exportConfig: ReportExportConfig;
};
/** Response of `CreateReportGroup`. */
export type CreateReportGroupResponse = JsonObject & { reportGroup?: ReportGroup };

/** Request body of `CreateWebhook`. */
export type CreateWebhookRequest = JsonObject & {
  projectName: string;
  branchFilter?: string;
  filterGroups?: FilterGroup[];
  buildType?: WebhookBuildType;
};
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
  sortOrder?: SortOrderType;
  sortBy?: ReportCodeCoverageSortByType;
  minLineCoveragePercentage?: number;
  maxLineCoveragePercentage?: number;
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
  filter?: TestCaseFilter;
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
  trendField: ReportGroupTrendFieldType;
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
  username?: string;
  token: string;
  serverType: ServerType;
  authType: AuthType;
  shouldOverwrite?: boolean;
};
/** Response of `ImportSourceCredentials`. */
export type ImportSourceCredentialsResponse = JsonObject & { arn?: string };

/** Request body of `InvalidateProjectCache`. */
export type InvalidateProjectCacheRequest = JsonObject & { projectName: string };
/** Response of `InvalidateProjectCache`. */
export type InvalidateProjectCacheResponse = JsonObject;

/** Request body of `ListBuildBatches`. */
export type ListBuildBatchesRequest = JsonObject & {
  filter?: BuildBatchFilter;
  maxResults?: number;
  sortOrder?: SortOrderType;
  nextToken?: string;
};
/** Response of `ListBuildBatches`. */
export type ListBuildBatchesResponse = JsonObject & { ids?: string[]; nextToken?: string };

/** Request body of `ListBuildBatchesForProject`. */
export type ListBuildBatchesForProjectRequest = JsonObject & {
  projectName?: string;
  filter?: BuildBatchFilter;
  maxResults?: number;
  sortOrder?: SortOrderType;
  nextToken?: string;
};
/** Response of `ListBuildBatchesForProject`. */
export type ListBuildBatchesForProjectResponse = JsonObject & {
  ids?: string[];
  nextToken?: string;
};

/** Request body of `ListBuilds`. */
export type ListBuildsRequest = JsonObject & { sortOrder?: SortOrderType; nextToken?: string };
/** Response of `ListBuilds`. */
export type ListBuildsResponse = JsonObject & { ids?: string[]; nextToken?: string };

/** Request body of `ListBuildsForProject`. */
export type ListBuildsForProjectRequest = JsonObject & {
  projectName: string;
  sortOrder?: SortOrderType;
  nextToken?: string;
};
/** Response of `ListBuildsForProject`. */
export type ListBuildsForProjectResponse = JsonObject & { ids?: string[]; nextToken?: string };

/** Request body of `ListCuratedEnvironmentImages`. */
export type ListCuratedEnvironmentImagesRequest = JsonObject;
/** Response of `ListCuratedEnvironmentImages`. */
export type ListCuratedEnvironmentImagesResponse = JsonObject & {
  platforms?: EnvironmentPlatform[];
};

/** Request body of `ListProjects`. */
export type ListProjectsRequest = JsonObject & {
  sortBy?: ProjectSortByType;
  sortOrder?: SortOrderType;
  nextToken?: string;
};
/** Response of `ListProjects`. */
export type ListProjectsResponse = JsonObject & { nextToken?: string; projects?: string[] };

/** Request body of `ListReportGroups`. */
export type ListReportGroupsRequest = JsonObject & {
  sortOrder?: SortOrderType;
  sortBy?: ReportGroupSortByType;
  nextToken?: string;
  maxResults?: number;
};
/** Response of `ListReportGroups`. */
export type ListReportGroupsResponse = JsonObject & {
  nextToken?: string;
  reportGroups?: string[];
};

/** Request body of `ListReports`. */
export type ListReportsRequest = JsonObject & {
  sortOrder?: SortOrderType;
  nextToken?: string;
  maxResults?: number;
  filter?: ReportFilter;
};
/** Response of `ListReports`. */
export type ListReportsResponse = JsonObject & { nextToken?: string; reports?: string[] };

/** Request body of `ListReportsForReportGroup`. */
export type ListReportsForReportGroupRequest = JsonObject & {
  reportGroupArn: string;
  nextToken?: string;
  sortOrder?: SortOrderType;
  maxResults?: number;
  filter?: ReportFilter;
};
/** Response of `ListReportsForReportGroup`. */
export type ListReportsForReportGroupResponse = JsonObject & {
  nextToken?: string;
  reports?: string[];
};

/** Request body of `ListSharedProjects`. */
export type ListSharedProjectsRequest = JsonObject & {
  sortBy?: SharedResourceSortByType;
  sortOrder?: SortOrderType;
  maxResults?: number;
  nextToken?: string;
};
/** Response of `ListSharedProjects`. */
export type ListSharedProjectsResponse = JsonObject & {
  nextToken?: string;
  projects?: string[];
};

/** Request body of `ListSharedReportGroups`. */
export type ListSharedReportGroupsRequest = JsonObject & {
  sortOrder?: SortOrderType;
  sortBy?: SharedResourceSortByType;
  nextToken?: string;
  maxResults?: number;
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
export type RetryBuildBatchRequest = JsonObject & { id?: string; retryType?: RetryBuildBatchType };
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
export type UpdateProjectRequest = JsonObject & {
  name: string;
  description?: string;
  source?: ProjectSource;
  artifacts?: ProjectArtifacts;
  environment?: ProjectEnvironment;
  serviceRole?: string;
  tags?: Tag[];
  concurrentBuildLimit?: number;
};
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
  tags?: Tag[];
};
/** Response of `UpdateReportGroup`. */
export type UpdateReportGroupResponse = JsonObject & { reportGroup?: ReportGroup };

/** Request body of `UpdateWebhook`. */
export type UpdateWebhookRequest = JsonObject & {
  projectName: string;
  branchFilter?: string;
  rotateSecret?: boolean;
  filterGroups?: FilterGroup[];
  buildType?: WebhookBuildType;
};
/** Response of `UpdateWebhook`. */
export type UpdateWebhookResponse = JsonObject & { webhook?: Webhook };

/** Pagination parameters that also travel in the query string. */
interface PagingParams {
  maxResults?: number | undefined;
  nextToken?: string | undefined;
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

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the AWS CodeBuild API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in {@link CodeBuildClient.send} so each endpoint method stays a
 * thin typed wrapper.
 */
export class CodeBuildClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: CodeBuildClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://codebuild.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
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

  /**
   * Invokes one CodeBuild operation by its OpenAPI operation id.
   *
   * Retries 429/5xx responses (honouring `Retry-After`) up to `maxRetries`
   * times and throws {@link CodeBuildApiError} for every other failure.
   */
  call<T = JsonObject>(
    operationId: OperationId,
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<T> {
    return this.send<T>(operationId, targetPath(operationId), body, options);
  }

  private async send<T>(
    operationId: OperationId,
    path: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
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
        headers.set("X-Amz-Target", `${TARGET_PREFIX}${operationId}`);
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
        throw new CodeBuildApiError(operationId, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof CodeBuildApiError) {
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

  private paged<T>(
    operationId: OperationId,
    body: JsonObject,
    paging: PagingParams,
    options?: RequestOptions
  ): Promise<T> {
    const path = appendQuery(targetPath(operationId), {
      maxResults: paging.maxResults,
      nextToken: paging.nextToken,
    });
    return this.send<T>(operationId, path, body, options);
  }

  /** Deletes one or more builds. */
  batchDeleteBuilds(
    body: BatchDeleteBuildsRequest,
    options?: RequestOptions
  ): Promise<BatchDeleteBuildsResponse> {
    return this.call<BatchDeleteBuildsResponse>("BatchDeleteBuilds", body, options);
  }

  /** Retrieves information about one or more batch builds. */
  batchGetBuildBatches(
    body: BatchGetBuildBatchesRequest,
    options?: RequestOptions
  ): Promise<BatchGetBuildBatchesResponse> {
    return this.call<BatchGetBuildBatchesResponse>("BatchGetBuildBatches", body, options);
  }

  /** Gets information about one or more builds. */
  batchGetBuilds(
    body: BatchGetBuildsRequest,
    options?: RequestOptions
  ): Promise<BatchGetBuildsResponse> {
    return this.call<BatchGetBuildsResponse>("BatchGetBuilds", body, options);
  }

  /** Gets information about one or more build projects. */
  batchGetProjects(
    body: BatchGetProjectsRequest,
    options?: RequestOptions
  ): Promise<BatchGetProjectsResponse> {
    return this.call<BatchGetProjectsResponse>("BatchGetProjects", body, options);
  }

  /** Returns an array of report groups. */
  batchGetReportGroups(
    body: BatchGetReportGroupsRequest,
    options?: RequestOptions
  ): Promise<BatchGetReportGroupsResponse> {
    return this.call<BatchGetReportGroupsResponse>("BatchGetReportGroups", body, options);
  }

  /** Returns an array of reports. */
  batchGetReports(
    body: BatchGetReportsRequest,
    options?: RequestOptions
  ): Promise<BatchGetReportsResponse> {
    return this.call<BatchGetReportsResponse>("BatchGetReports", body, options);
  }

  /** Creates a build project. */
  createProject(
    body: CreateProjectRequest,
    options?: RequestOptions
  ): Promise<CreateProjectResponse> {
    return this.call<CreateProjectResponse>("CreateProject", body, options);
  }

  /** Creates a report group that contains a collection of reports. */
  createReportGroup(
    body: CreateReportGroupRequest,
    options?: RequestOptions
  ): Promise<CreateReportGroupResponse> {
    return this.call<CreateReportGroupResponse>("CreateReportGroup", body, options);
  }

  /** Enables CodeBuild to rebuild on every push to a GitHub or Bitbucket repository. */
  createWebhook(
    body: CreateWebhookRequest,
    options?: RequestOptions
  ): Promise<CreateWebhookResponse> {
    return this.call<CreateWebhookResponse>("CreateWebhook", body, options);
  }

  /** Deletes a batch build. */
  deleteBuildBatch(
    body: DeleteBuildBatchRequest,
    options?: RequestOptions
  ): Promise<DeleteBuildBatchResponse> {
    return this.call<DeleteBuildBatchResponse>("DeleteBuildBatch", body, options);
  }

  /** Deletes a build project; its builds are not deleted. */
  deleteProject(
    body: DeleteProjectRequest,
    options?: RequestOptions
  ): Promise<DeleteProjectResponse> {
    return this.call<DeleteProjectResponse>("DeleteProject", body, options);
  }

  /** Deletes a report. */
  deleteReport(body: DeleteReportRequest, options?: RequestOptions): Promise<DeleteReportResponse> {
    return this.call<DeleteReportResponse>("DeleteReport", body, options);
  }

  /** Deletes a report group, optionally deleting its reports first. */
  deleteReportGroup(
    body: DeleteReportGroupRequest,
    options?: RequestOptions
  ): Promise<DeleteReportGroupResponse> {
    return this.call<DeleteReportGroupResponse>("DeleteReportGroup", body, options);
  }

  /** Deletes a resource policy identified by its resource ARN. */
  deleteResourcePolicy(
    body: DeleteResourcePolicyRequest,
    options?: RequestOptions
  ): Promise<DeleteResourcePolicyResponse> {
    return this.call<DeleteResourcePolicyResponse>("DeleteResourcePolicy", body, options);
  }

  /** Deletes a set of GitHub, GitHub Enterprise or Bitbucket source credentials. */
  deleteSourceCredentials(
    body: DeleteSourceCredentialsRequest,
    options?: RequestOptions
  ): Promise<DeleteSourceCredentialsResponse> {
    return this.call<DeleteSourceCredentialsResponse>("DeleteSourceCredentials", body, options);
  }

  /** Stops CodeBuild from rebuilding a project's source on repository changes. */
  deleteWebhook(
    body: DeleteWebhookRequest,
    options?: RequestOptions
  ): Promise<DeleteWebhookResponse> {
    return this.call<DeleteWebhookResponse>("DeleteWebhook", body, options);
  }

  /** Retrieves one or more code coverage reports. */
  describeCodeCoverages(
    body: DescribeCodeCoveragesRequest,
    options?: RequestOptions
  ): Promise<DescribeCodeCoveragesResponse> {
    return this.paged<DescribeCodeCoveragesResponse>(
      "DescribeCodeCoverages",
      body,
      { maxResults: body.maxResults, nextToken: body.nextToken },
      options
    );
  }

  /** Returns a list of details about test cases for a report. */
  describeTestCases(
    body: DescribeTestCasesRequest,
    options?: RequestOptions
  ): Promise<DescribeTestCasesResponse> {
    return this.paged<DescribeTestCasesResponse>(
      "DescribeTestCases",
      body,
      { maxResults: body.maxResults, nextToken: body.nextToken },
      options
    );
  }

  /** Analyzes and accumulates test report values for the specified report group. */
  getReportGroupTrend(
    body: GetReportGroupTrendRequest,
    options?: RequestOptions
  ): Promise<GetReportGroupTrendResponse> {
    return this.call<GetReportGroupTrendResponse>("GetReportGroupTrend", body, options);
  }

  /** Gets a resource policy identified by its resource ARN. */
  getResourcePolicy(
    body: GetResourcePolicyRequest,
    options?: RequestOptions
  ): Promise<GetResourcePolicyResponse> {
    return this.call<GetResourcePolicyResponse>("GetResourcePolicy", body, options);
  }

  /** Imports source repository credentials for a project. */
  importSourceCredentials(
    body: ImportSourceCredentialsRequest,
    options?: RequestOptions
  ): Promise<ImportSourceCredentialsResponse> {
    return this.call<ImportSourceCredentialsResponse>("ImportSourceCredentials", body, options);
  }

  /** Resets the cache for a project. */
  invalidateProjectCache(
    body: InvalidateProjectCacheRequest,
    options?: RequestOptions
  ): Promise<InvalidateProjectCacheResponse> {
    return this.call<InvalidateProjectCacheResponse>("InvalidateProjectCache", body, options);
  }

  /** Retrieves the identifiers of the batch builds in the current region. */
  listBuildBatches(
    body: ListBuildBatchesRequest = {},
    options?: RequestOptions
  ): Promise<ListBuildBatchesResponse> {
    return this.paged<ListBuildBatchesResponse>(
      "ListBuildBatches",
      body,
      { maxResults: body.maxResults, nextToken: body.nextToken },
      options
    );
  }

  /** Retrieves the identifiers of the batch builds for a specific project. */
  listBuildBatchesForProject(
    body: ListBuildBatchesForProjectRequest = {},
    options?: RequestOptions
  ): Promise<ListBuildBatchesForProjectResponse> {
    return this.paged<ListBuildBatchesForProjectResponse>(
      "ListBuildBatchesForProject",
      body,
      { maxResults: body.maxResults, nextToken: body.nextToken },
      options
    );
  }

  /** Gets a list of build IDs, each representing a single build. */
  listBuilds(body: ListBuildsRequest = {}, options?: RequestOptions): Promise<ListBuildsResponse> {
    return this.paged<ListBuildsResponse>(
      "ListBuilds",
      body,
      { nextToken: body.nextToken },
      options
    );
  }

  /** Gets a list of build identifiers for the specified build project. */
  listBuildsForProject(
    body: ListBuildsForProjectRequest,
    options?: RequestOptions
  ): Promise<ListBuildsForProjectResponse> {
    return this.paged<ListBuildsForProjectResponse>(
      "ListBuildsForProject",
      body,
      { nextToken: body.nextToken },
      options
    );
  }

  /** Gets information about Docker images that are managed by CodeBuild. */
  listCuratedEnvironmentImages(
    body: ListCuratedEnvironmentImagesRequest = {},
    options?: RequestOptions
  ): Promise<ListCuratedEnvironmentImagesResponse> {
    return this.call<ListCuratedEnvironmentImagesResponse>(
      "ListCuratedEnvironmentImages",
      body,
      options
    );
  }

  /** Gets a list of build project names. */
  listProjects(
    body: ListProjectsRequest = {},
    options?: RequestOptions
  ): Promise<ListProjectsResponse> {
    return this.paged<ListProjectsResponse>(
      "ListProjects",
      body,
      { nextToken: body.nextToken },
      options
    );
  }

  /** Gets a list of ARNs for the report groups in the current account. */
  listReportGroups(
    body: ListReportGroupsRequest = {},
    options?: RequestOptions
  ): Promise<ListReportGroupsResponse> {
    return this.paged<ListReportGroupsResponse>(
      "ListReportGroups",
      body,
      { maxResults: body.maxResults, nextToken: body.nextToken },
      options
    );
  }

  /** Returns a list of ARNs for the reports in the current account. */
  listReports(body: ListReportsRequest = {}, options?: RequestOptions): Promise<ListReportsResponse> {
    return this.paged<ListReportsResponse>(
      "ListReports",
      body,
      { maxResults: body.maxResults, nextToken: body.nextToken },
      options
    );
  }

  /** Returns a list of ARNs for the reports that belong to a report group. */
  listReportsForReportGroup(
    body: ListReportsForReportGroupRequest,
    options?: RequestOptions
  ): Promise<ListReportsForReportGroupResponse> {
    return this.paged<ListReportsForReportGroupResponse>(
      "ListReportsForReportGroup",
      body,
      { maxResults: body.maxResults, nextToken: body.nextToken },
      options
    );
  }

  /** Gets a list of projects shared with other accounts or users. */
  listSharedProjects(
    body: ListSharedProjectsRequest = {},
    options?: RequestOptions
  ): Promise<ListSharedProjectsResponse> {
    return this.paged<ListSharedProjectsResponse>(
      "ListSharedProjects",
      body,
      { maxResults: body.maxResults, nextToken: body.nextToken },
      options
    );
  }

  /** Gets a list of report groups shared with other accounts or users. */
  listSharedReportGroups(
    body: ListSharedReportGroupsRequest = {},
    options?: RequestOptions
  ): Promise<ListSharedReportGroupsResponse> {
    return this.paged<ListSharedReportGroupsResponse>(
      "ListSharedReportGroups",
      body,
      { maxResults: body.maxResults, nextToken: body.nextToken },
      options
    );
  }

  /** Returns a list of source credentials objects. */
  listSourceCredentials(
    body: ListSourceCredentialsRequest = {},
    options?: RequestOptions
  ): Promise<ListSourceCredentialsResponse> {
    return this.call<ListSourceCredentialsResponse>("ListSourceCredentials", body, options);
  }

  /** Stores a resource policy for a project or report group ARN. */
  putResourcePolicy(
    body: PutResourcePolicyRequest,
    options?: RequestOptions
  ): Promise<PutResourcePolicyResponse> {
    return this.call<PutResourcePolicyResponse>("PutResourcePolicy", body, options);
  }

  /** Restarts a build. */
  retryBuild(body: RetryBuildRequest = {}, options?: RequestOptions): Promise<RetryBuildResponse> {
    return this.call<RetryBuildResponse>("RetryBuild", body, options);
  }

  /** Restarts a failed batch build. */
  retryBuildBatch(
    body: RetryBuildBatchRequest = {},
    options?: RequestOptions
  ): Promise<RetryBuildBatchResponse> {
    return this.call<RetryBuildBatchResponse>("RetryBuildBatch", body, options);
  }

  /** Starts running a build. */
  startBuild(body: StartBuildRequest, options?: RequestOptions): Promise<StartBuildResponse> {
    return this.call<StartBuildResponse>("StartBuild", body, options);
  }

  /** Starts a batch build for a project. */
  startBuildBatch(
    body: StartBuildBatchRequest,
    options?: RequestOptions
  ): Promise<StartBuildBatchResponse> {
    return this.call<StartBuildBatchResponse>("StartBuildBatch", body, options);
  }

  /** Attempts to stop running a build. */
  stopBuild(body: StopBuildRequest, options?: RequestOptions): Promise<StopBuildResponse> {
    return this.call<StopBuildResponse>("StopBuild", body, options);
  }

  /** Stops a running batch build. */
  stopBuildBatch(
    body: StopBuildBatchRequest,
    options?: RequestOptions
  ): Promise<StopBuildBatchResponse> {
    return this.call<StopBuildBatchResponse>("StopBuildBatch", body, options);
  }

  /** Changes the settings of a build project. */
  updateProject(
    body: UpdateProjectRequest,
    options?: RequestOptions
  ): Promise<UpdateProjectResponse> {
    return this.call<UpdateProjectResponse>("UpdateProject", body, options);
  }

  /** Changes the public visibility of a project. */
  updateProjectVisibility(
    body: UpdateProjectVisibilityRequest,
    options?: RequestOptions
  ): Promise<UpdateProjectVisibilityResponse> {
    return this.call<UpdateProjectVisibilityResponse>("UpdateProjectVisibility", body, options);
  }

  /** Updates a report group. */
  updateReportGroup(
    body: UpdateReportGroupRequest,
    options?: RequestOptions
  ): Promise<UpdateReportGroupResponse> {
    return this.call<UpdateReportGroupResponse>("UpdateReportGroup", body, options);
  }

  /** Updates the webhook associated with a build project. */
  updateWebhook(
    body: UpdateWebhookRequest,
    options?: RequestOptions
  ): Promise<UpdateWebhookResponse> {
    return this.call<UpdateWebhookResponse>("UpdateWebhook", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CodeBuildClientConfig = {}): CodeBuildClient {
  return new CodeBuildClient(config);
}
