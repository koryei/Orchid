/** Public types of the AWS Amplify (2017-07-25) SDK. */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of the SDK endpoint manifest. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Compact route tuple: method, operationId, path template. */
export type SdkEndpoint = readonly [string, string, string];

/** Query parameters accepted by the request builder. */
export type QueryParams = Record<string, string | number | readonly string[] | undefined>;

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for the Amplify client. */
export interface AmplifyClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  /** Exchanges a credential for a fresh token; shared single-flight. */
  tokenExchange?: () => Promise<string>;
}

/** Hosting platform of an Amplify app. */
export type Platform = "WEB" | "WEB_DYNAMIC" | "WEB_COMPUTE";

/** Deployment stage of a branch. */
export type Stage =
  | "PRODUCTION"
  | "BETA"
  | "DEVELOPMENT"
  | "EXPERIMENTAL"
  | "PULL_REQUEST";

/** Type of a branch job. */
export type JobType = "RELEASE" | "RETRY" | "MANUAL" | "WEB_HOOK";

/** Lifecycle status of a branch job. */
export type JobStatus =
  | "PENDING"
  | "PROVISIONING"
  | "RUNNING"
  | "FAILED"
  | "SUCCEED"
  | "CANCELLING"
  | "CANCELLED";

/** Lifecycle status of a domain association. */
export type DomainStatus =
  | "PENDING_VERIFICATION"
  | "IN_PROGRESS"
  | "AVAILABLE"
  | "PENDING_DEPLOYMENT"
  | "FAILED"
  | "CREATING"
  | "REQUESTING_CERTIFICATE"
  | "UPDATING";

/** Map of environment variable name to value. */
export type EnvironmentVariables = Record<string, string>;

/** Map of tag key to tag value. */
export type TagMap = Record<string, string>;

/** A rewrite or redirect rule. */
export type CustomRule = {
  source: string;
  target: string;
  status?: string;
  condition?: string;
};

/** Automated branch creation configuration. */
export type AutoBranchCreationConfig = {
  stage?: Stage;
  framework?: string;
  enableAutoBuild?: boolean;
  environmentVariables?: EnvironmentVariables;
  basicAuthCredentials?: string;
  enableBasicAuth?: boolean;
  enablePerformanceMode?: boolean;
  buildSpec?: string;
  enablePullRequestPreview?: boolean;
  pullRequestEnvironmentName?: string;
};

/** Subdomain prefix bound to a branch. */
export type SubDomainSetting = { prefix: string; branchName: string };

/** An Amplify app. */
export type App = {
  appId?: string;
  appArn?: string;
  name?: string;
  tags?: TagMap;
  description?: string;
  repository?: string;
  platform?: Platform;
  createTime?: string;
  updateTime?: string;
  iamServiceRoleArn?: string;
  environmentVariables?: EnvironmentVariables;
  defaultDomain?: string;
  enableBranchAutoBuild?: boolean;
  enableBranchAutoDeletion?: boolean;
  enableBasicAuth?: boolean;
  basicAuthCredentials?: string;
  customRules?: CustomRule[];
  productionBranch?: JsonObject;
  buildSpec?: string;
  customHeaders?: string;
  enableAutoBranchCreation?: boolean;
  autoBranchCreationPatterns?: string[];
  autoBranchCreationConfig?: AutoBranchCreationConfig;
  repositoryCloneMethod?: "SSH" | "TOKEN" | "SIGV4";
};

/** A backend environment of an Amplify app. */
export type BackendEnvironment = {
  backendEnvironmentArn?: string;
  environmentName?: string;
  stackName?: string;
  deploymentArtifacts?: string;
  createTime?: string;
  updateTime?: string;
};

/** A branch of an Amplify app. */
export type Branch = {
  branchArn?: string;
  branchName?: string;
  description?: string;
  tags?: TagMap;
  stage?: Stage;
  displayName?: string;
  enableNotification?: boolean;
  createTime?: string;
  updateTime?: string;
  environmentVariables?: EnvironmentVariables;
  enableAutoBuild?: boolean;
  customDomains?: string[];
  framework?: string;
  activeJobId?: string;
  totalNumberOfJobs?: string;
  enableBasicAuth?: boolean;
  enablePerformanceMode?: boolean;
  thumbnailUrl?: string;
  basicAuthCredentials?: string;
  buildSpec?: string;
  ttl?: string;
  associatedResources?: string[];
  enablePullRequestPreview?: boolean;
  pullRequestEnvironmentName?: string;
  destinationBranch?: string;
  sourceBranch?: string;
  backendEnvironmentArn?: string;
};

/** A custom domain associated with an Amplify app. */
export type DomainAssociation = {
  domainAssociationArn?: string;
  domainName?: string;
  enableAutoSubDomain?: boolean;
  autoSubDomainCreationPatterns?: string[];
  autoSubDomainIAMRole?: string;
  domainStatus?: DomainStatus;
  statusReason?: string;
  certificateVerificationDNSRecord?: string;
  subDomains?: Array<{ subDomainSetting?: SubDomainSetting; verified?: boolean; dnsRecord?: string }>;
};

/** A webhook that connects repository events to an Amplify app. */
export type Webhook = {
  webhookArn?: string;
  webhookId?: string;
  webhookUrl?: string;
  branchName?: string;
  description?: string;
  createTime?: string;
  updateTime?: string;
};

/** Summary of a branch job. */
export type JobSummary = {
  jobArn?: string;
  jobId?: string;
  commitId?: string;
  commitMessage?: string;
  commitTime?: string;
  startTime?: string;
  status?: JobStatus;
  endTime?: string;
  jobType?: JobType;
};

/** A branch job with its execution steps. */
export type Job = { summary?: JobSummary; steps?: JsonObject[] };

/** An artifact produced by a job. */
export type Artifact = { artifactFileName?: string; artifactId?: string };

/** Query parameters shared by the paginated list operations. */
export type PageQuery = { nextToken?: string; maxResults?: number };

export type CreateAppRequest = {
  name: string;
  description?: string;
  repository?: string;
  platform?: Platform;
  iamServiceRoleArn?: string;
  oauthToken?: string;
  accessToken?: string;
  environmentVariables?: EnvironmentVariables;
  enableBranchAutoBuild?: boolean;
  enableBranchAutoDeletion?: boolean;
  enableBasicAuth?: boolean;
  basicAuthCredentials?: string;
  customRules?: CustomRule[];
  tags?: TagMap;
  buildSpec?: string;
  customHeaders?: string;
  enableAutoBranchCreation?: boolean;
  autoBranchCreationPatterns?: string[];
  autoBranchCreationConfig?: AutoBranchCreationConfig;
};

export type CreateBackendEnvironmentRequest = {
  environmentName: string;
  stackName?: string;
  deploymentArtifacts?: string;
};

export type CreateBranchRequest = {
  branchName: string;
  description?: string;
  stage?: Stage;
  framework?: string;
  enableNotification?: boolean;
  enableAutoBuild?: boolean;
  environmentVariables?: EnvironmentVariables;
  basicAuthCredentials?: string;
  enableBasicAuth?: boolean;
  enablePerformanceMode?: boolean;
  tags?: TagMap;
  buildSpec?: string;
  ttl?: string;
  displayName?: string;
  enablePullRequestPreview?: boolean;
  pullRequestEnvironmentName?: string;
  backendEnvironmentArn?: string;
};

export type CreateDeploymentRequest = { fileMap?: Record<string, string> };

export type CreateDomainAssociationRequest = {
  domainName: string;
  subDomainSettings: SubDomainSetting[];
  enableAutoSubDomain?: boolean;
  autoSubDomainCreationPatterns?: string[];
  autoSubDomainIAMRole?: string;
};

export type CreateWebhookRequest = { branchName: string; description?: string };

export type UpdateAppRequest = {
  name?: string;
  description?: string;
  platform?: Platform;
  iamServiceRoleArn?: string;
  environmentVariables?: EnvironmentVariables;
  enableBranchAutoBuild?: boolean;
  enableBranchAutoDeletion?: boolean;
  enableBasicAuth?: boolean;
  basicAuthCredentials?: string;
  customRules?: CustomRule[];
  buildSpec?: string;
  customHeaders?: string;
  enableAutoBranchCreation?: boolean;
  autoBranchCreationPatterns?: string[];
  autoBranchCreationConfig?: AutoBranchCreationConfig;
  repository?: string;
  oauthToken?: string;
  accessToken?: string;
};

export type UpdateBranchRequest = {
  description?: string;
  framework?: string;
  stage?: Stage;
  enableNotification?: boolean;
  enableAutoBuild?: boolean;
  environmentVariables?: EnvironmentVariables;
  basicAuthCredentials?: string;
  enableBasicAuth?: boolean;
  enablePerformanceMode?: boolean;
  buildSpec?: string;
  ttl?: string;
  displayName?: string;
  enablePullRequestPreview?: boolean;
  pullRequestEnvironmentName?: string;
  backendEnvironmentArn?: string;
};

export type UpdateDomainAssociationRequest = {
  enableAutoSubDomain?: boolean;
  subDomainSettings?: SubDomainSetting[];
  autoSubDomainCreationPatterns?: string[];
  autoSubDomainIAMRole?: string;
};

export type UpdateWebhookRequest = { branchName?: string; description?: string };

export type GenerateAccessLogsRequest = {
  domainName: string;
  startTime?: string;
  endTime?: string;
};

export type StartJobRequest = {
  jobType: JobType;
  jobId?: string;
  jobReason?: string;
  commitId?: string;
  commitMessage?: string;
  commitTime?: string;
};

export type StartDeploymentRequest = { jobId?: string; sourceUrl?: string };

export type TagResourceRequest = { tags: TagMap };

export type AppResult = { app?: App };
export type AppsResult = { apps?: App[]; nextToken?: string };
export type BackendEnvironmentResult = { backendEnvironment?: BackendEnvironment };
export type BackendEnvironmentsResult = {
  backendEnvironments?: BackendEnvironment[];
  nextToken?: string;
};
export type BranchResult = { branch?: Branch };
export type BranchesResult = { branches?: Branch[]; nextToken?: string };
export type DomainAssociationResult = { domainAssociation?: DomainAssociation };
export type DomainAssociationsResult = {
  domainAssociations?: DomainAssociation[];
  nextToken?: string;
};
export type WebhookResult = { webhook?: Webhook };
export type WebhooksResult = { webhooks?: Webhook[]; nextToken?: string };
export type JobResult = { job?: Job };
export type JobSummaryResult = { jobSummary?: JobSummary };
export type JobSummariesResult = { jobSummaries?: JobSummary[]; nextToken?: string };
export type ArtifactUrlResult = { artifactId?: string; artifactUrl?: string };
export type ArtifactsResult = { artifacts?: Artifact[]; nextToken?: string };
export type DeploymentResult = {
  jobId?: string;
  fileUploadUrls?: Record<string, string>;
  zipUploadUrl?: string;
};
export type AccessLogsResult = { logUrl?: string };
export type TagsResult = { tags?: TagMap };
export type EmptyResult = JsonObject;
