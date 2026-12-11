/**
 * Shared type surface for the AWS CodeBuild (2016-10-06) API.
 *
 * These declarations are the common vocabulary of the generated SDK client and
 * the semantic MCP server, so they live in `@factory/core` and are re-used by
 * every CodeBuild package instead of being duplicated per package.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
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
