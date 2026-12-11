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

/** Sort direction accepted by the list operations. */
export type SortOrderType = "ASCENDING" | "DESCENDING";

/** Public visibility of a project's builds. */
export type ProjectVisibilityType = "PUBLIC_READ" | "PRIVATE";

/** Key/value tag attached to a project or report group. */
export interface Tag extends JsonObject {
  key?: string;
  value?: string;
}

/** One environment variable of a project or build. */
export interface EnvironmentVariable extends JsonObject {
  name?: string;
  value?: string;
  type?: string;
}

/** Source code configuration of a project. */
export interface ProjectSource extends JsonObject {
  type?: string;
  location?: string;
  buildspec?: string;
  gitCloneDepth?: number;
  insecureSsl?: boolean;
  reportBuildStatus?: boolean;
  sourceIdentifier?: string;
}

/** Build output artifact configuration. */
export interface ProjectArtifacts extends JsonObject {
  type?: string;
  location?: string;
  path?: string;
  name?: string;
  packaging?: string;
  namespaceType?: string;
  encryptionDisabled?: boolean;
  overrideArtifactName?: boolean;
  artifactIdentifier?: string;
}

/** Build environment of a project. */
export interface ProjectEnvironment extends JsonObject {
  type?: string;
  image?: string;
  computeType?: string;
  environmentVariables?: EnvironmentVariable[];
  privilegedMode?: boolean;
  certificate?: string;
  imagePullCredentialsType?: string;
}

/** Where a report group exports its raw results. */
export interface ReportExportConfig extends JsonObject {
  exportConfigType?: string;
  s3Destination?: JsonObject;
}

/** One webhook filter rule. */
export interface WebhookFilter extends JsonObject {
  type?: string;
  pattern?: string;
  excludeMatchedPattern?: boolean;
}

/** A group of webhook filters that must all match. */
export type FilterGroup = WebhookFilter[];

/** Webhook connecting repository events to a project. */
export interface Webhook extends JsonObject {
  url?: string;
  payloadUrl?: string;
  branchFilter?: string;
  buildType?: string;
}

/** Information about a build that could not be deleted. */
export interface BuildNotDeleted extends JsonObject {
  id?: string;
  statusCode?: string;
}

/** Information about a build. */
export interface Build extends JsonObject {
  id?: string;
  arn?: string;
  projectName?: string;
  buildStatus?: string;
  currentPhase?: string;
  startTime?: string;
  endTime?: string;
  phases?: JsonObject[];
  source?: ProjectSource;
  artifacts?: ProjectArtifacts;
  environment?: ProjectEnvironment;
  serviceRole?: string;
  initiator?: string;
}

/** Information about a batch build. */
export interface BuildBatch extends JsonObject {
  id?: string;
  arn?: string;
  projectName?: string;
  buildBatchStatus?: string;
  currentPhase?: string;
  startTime?: string;
  endTime?: string;
  phases?: JsonObject[];
  source?: ProjectSource;
  artifacts?: ProjectArtifacts;
  environment?: ProjectEnvironment;
  initiator?: string;
}

/** Information about a build project. */
export interface Project extends JsonObject {
  name?: string;
  arn?: string;
  description?: string;
  source?: ProjectSource;
  artifacts?: ProjectArtifacts;
  environment?: ProjectEnvironment;
  serviceRole?: string;
  tags?: Tag[];
  created?: string;
  lastModified?: string;
  webhook?: Webhook;
  projectVisibility?: string;
  concurrentBuildLimit?: number;
}

/** A series of reports produced by a build. */
export interface ReportGroup extends JsonObject {
  arn?: string;
  name?: string;
  type?: string;
  exportConfig?: ReportExportConfig;
  created?: string;
  lastModified?: string;
  status?: string;
}

/** One report run. */
export interface Report extends JsonObject {
  arn?: string;
  type?: string;
  name?: string;
  reportGroupArn?: string;
  executionId?: string;
  status?: string;
  created?: string;
  expired?: string;
  truncated?: boolean;
}

/** Code coverage figures for one file. */
export interface CodeCoverage extends JsonObject {
  id?: string;
  reportARN?: string;
  filePath?: string;
  lineCoveragePercentage?: number;
  linesCovered?: number;
  linesMissed?: number;
}

/** One test case of a test report. */
export interface TestCase extends JsonObject {
  status?: string;
  durationInNanoSeconds?: number;
  message?: string;
  prefix?: string;
  name?: string;
  reportArn?: string;
}

/** A group of Docker images sharing a language. */
export interface EnvironmentLanguage extends JsonObject {
  language?: string;
  images?: JsonObject[];
}

/** A platform with its available language images. */
export interface EnvironmentPlatform extends JsonObject {
  platform?: string;
  languages?: EnvironmentLanguage[];
}

/** Stored repository credentials (never the secret itself). */
export interface SourceCredentialsInfo extends JsonObject {
  arn?: string;
  serverType?: string;
  authType?: string;
  resourceArn?: string;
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
export type ListBuildBatchesRequest = JsonObject & {
  maxResults?: number;
  nextToken?: string;
};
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
export type ListBuildsForProjectRequest = JsonObject & {
  projectName: string;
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
export type UpdateReportGroupRequest = JsonObject & { arn: string; exportConfig?: ReportExportConfig };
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

/** Flag bit: the operation paginates with `maxResults` and `nextToken`. */
const PAGE_FULL = 1;
/** Flag bit: the operation paginates with `nextToken` only. */
const PAGE_TOKEN = 2;

/**
 * One row per operation: `[operationId, required request key, flags]`.
 * `flags & 3` selects the pagination style of the operation.
 */
export const OPERATION_ROWS: ReadonlyArray<readonly [string, string, number]> = [
  ["BatchDeleteBuilds", "ids", 0],
  ["BatchGetBuildBatches", "ids", 0],
  ["BatchGetBuilds", "ids", 0],
  ["BatchGetProjects", "names", 0],
  ["BatchGetReportGroups", "reportGroupArns", 0],
  ["BatchGetReports", "reportArns", 0],
  ["CreateProject", "name", 0],
  ["CreateReportGroup", "name", 0],
  ["CreateWebhook", "projectName", 0],
  ["DeleteBuildBatch", "id", 0],
  ["DeleteProject", "name", 0],
  ["DeleteReport", "arn", 0],
  ["DeleteReportGroup", "arn", 0],
  ["DeleteResourcePolicy", "resourceArn", 0],
  ["DeleteSourceCredentials", "arn", 0],
  ["DeleteWebhook", "projectName", 0],
  ["DescribeCodeCoverages", "reportArn", PAGE_FULL],
  ["DescribeTestCases", "reportArn", PAGE_FULL],
  ["GetReportGroupTrend", "reportGroupArn", 0],
  ["GetResourcePolicy", "resourceArn", 0],
  ["ImportSourceCredentials", "token", 0],
  ["InvalidateProjectCache", "projectName", 0],
  ["ListBuildBatches", "", PAGE_FULL],
  ["ListBuildBatchesForProject", "", PAGE_FULL],
  ["ListBuilds", "", PAGE_TOKEN],
  ["ListBuildsForProject", "projectName", PAGE_TOKEN],
  ["ListCuratedEnvironmentImages", "", 0],
  ["ListProjects", "", PAGE_TOKEN],
  ["ListReportGroups", "", PAGE_FULL],
  ["ListReports", "", PAGE_FULL],
  ["ListReportsForReportGroup", "reportGroupArn", PAGE_FULL],
  ["ListSharedProjects", "", PAGE_FULL],
  ["ListSharedReportGroups", "", PAGE_FULL],
  ["ListSourceCredentials", "", 0],
  ["PutResourcePolicy", "policy", 0],
  ["RetryBuild", "", 0],
  ["RetryBuildBatch", "", 0],
  ["StartBuild", "projectName", 0],
  ["StartBuildBatch", "projectName", 0],
  ["StopBuild", "id", 0],
  ["StopBuildBatch", "id", 0],
  ["UpdateProject", "name", 0],
  ["UpdateProjectVisibility", "projectArn", 0],
  ["UpdateReportGroup", "arn", 0],
  ["UpdateWebhook", "projectName", 0],
];

/** Every operation of the CodeBuild API, in specification order. */
export const OPERATION_IDS: string[] = OPERATION_ROWS.map((row) => row[0]);

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: targetPath(operationId),
  operationId,
}));

interface Paging {
  maxResults?: number;
  nextToken?: string;
}

function requestPath(operationId: string, body: JsonObject): string {
  const path = targetPath(operationId);
  for (const row of OPERATION_ROWS) {
    if (row[0] !== operationId) {
      continue;
    }
    const flags = row[2];
    if (flags === 0) {
      return path;
    }
    const paging = body as Paging;
    return appendQuery(
      path,
      flags === PAGE_FULL
        ? { maxResults: paging.maxResults, nextToken: paging.nextToken }
        : { nextToken: paging.nextToken }
    );
  }
  return path;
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

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  return Number.isFinite(seconds) && seconds > 0
    ? Math.min(seconds * 1000, 2000)
    : 50 * (attempt + 1);
}

/**
 * Client for the AWS CodeBuild API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in {@link CodeBuildClient.send}; every operation is described
 * by one row of {@link OPERATION_ROWS}.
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
    operationId: string,
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<T> {
    return this.send<T>(operationId, requestPath(operationId, body), body, options);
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

  /** Gets a list of build IDs, each representing a single build. */
  listBuilds(body: ListBuildsRequest = {}, options?: RequestOptions): Promise<ListBuildsResponse> {
    return this.call<ListBuildsResponse>("ListBuilds", body, options);
  }

  /** Gets a list of build project names. */
  listProjects(
    body: ListProjectsRequest = {},
    options?: RequestOptions
  ): Promise<ListProjectsResponse> {
    return this.call<ListProjectsResponse>("ListProjects", body, options);
  }

  /** Retrieves one or more code coverage reports. */
  describeCodeCoverages(
    body: DescribeCodeCoveragesRequest,
    options?: RequestOptions
  ): Promise<DescribeCodeCoveragesResponse> {
    return this.call<DescribeCodeCoveragesResponse>("DescribeCodeCoverages", body, options);
  }

  /** Deletes a build project; its builds are not deleted. */
  deleteProject(
    body: DeleteProjectRequest,
    options?: RequestOptions
  ): Promise<DeleteProjectResponse> {
    return this.call<DeleteProjectResponse>("DeleteProject", body, options);
  }

  /** Gets information about one or more builds. */
  batchGetBuilds(
    body: BatchGetBuildsRequest,
    options?: RequestOptions
  ): Promise<BatchGetBuildsResponse> {
    return this.call<BatchGetBuildsResponse>("BatchGetBuilds", body, options);
  }

  /** Attempts to stop running a build. */
  stopBuild(body: StopBuildRequest, options?: RequestOptions): Promise<StopBuildResponse> {
    return this.call<StopBuildResponse>("StopBuild", body, options);
  }

  /** Stops CodeBuild from rebuilding a project's source on repository changes. */
  deleteWebhook(
    body: DeleteWebhookRequest,
    options?: RequestOptions
  ): Promise<DeleteWebhookResponse> {
    return this.call<DeleteWebhookResponse>("DeleteWebhook", body, options);
  }

  /** Restarts a build. */
  retryBuild(body: RetryBuildRequest = {}, options?: RequestOptions): Promise<RetryBuildResponse> {
    return this.call<RetryBuildResponse>("RetryBuild", body, options);
  }

  private async send<T>(
    operationId: string,
    path: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; ; attempt += 1) {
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
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        const retry = RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries;
        if (retry) {
          await new Promise((resolve) => {
            setTimeout(resolve, backoffMs(attempt, response.headers.get("Retry-After")));
          });
          continue;
        }
        throw new CodeBuildApiError(operationId, response.status, parsed);
      } catch (error) {
        if (error instanceof CodeBuildApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await new Promise((resolve) => {
          setTimeout(resolve, backoffMs(attempt, null));
        });
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CodeBuildClientConfig = {}): CodeBuildClient {
  return new CodeBuildClient(config);
}
