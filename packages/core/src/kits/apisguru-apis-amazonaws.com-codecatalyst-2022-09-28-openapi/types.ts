/**
 * Domain vocabulary of the Amazon CodeCatalyst API (2022-09-28).
 *
 * Scalar aliases, the closed enums the service accepts, the resource objects it
 * returns and the free-form JSON object every request and response extends.
 */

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

/** Values accepted as a query string parameter. */
export type QueryValue = string | number | boolean | undefined | null;

/** Per-call transport options. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Extra options accepted by the generated endpoint methods. */
export interface CallOptions extends RequestOptions {
  query?: Record<string, QueryValue>;
}

/** Supplies a bearer token, possibly by performing an OAuth refresh. */
export type AccessTokenProvider = () => string | Promise<string>;

/** Configuration for the CodeCatalyst client. */
export interface CodeCatalystClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  tokenProvider?: AccessTokenProvider;
}

/** Space, project and repository name. */
export type NameString = string;
/** System-generated unique identifier. */
export type Uuid = string;
/** Opaque pagination token. */
export type NextToken = string;
/** RFC 3339 timestamp. */
export type Timestamp = string;
/** Status of a Dev Environment. */
export type DevEnvironmentStatus =
  | "PENDING"
  | "RUNNING"
  | "STARTING"
  | "STOPPING"
  | "STOPPED"
  | "FAILED"
  | "DELETING"
  | "DELETED";
/** EC2 instance type backing a Dev Environment. */
export type InstanceType =
  | "dev.standard1.small"
  | "dev.standard1.medium"
  | "dev.standard1.large"
  | "dev.standard1.xlarge";

/** Information about an IDE configured for a Dev Environment. */
export interface IdeConfiguration {
  runtime?: string;
  name?: string;
}

/** Information about a repository cloned into a Dev Environment. */
export interface RepositoryInput {
  repositoryName: string;
  branchName?: string;
}

/** Information about persistent storage for a Dev Environment. */
export interface PersistentStorageConfiguration {
  sizeInGiB?: number;
}

/** Information about a filter used to narrow list results. */
export interface Filter {
  key: string;
  values: string[];
  comparisonOperator?: string;
}

/** Information about a project filter. */
export interface ProjectListFilter {
  key: "hasAccessTo";
  values: string[];
  comparisonOperator?: "EQ" | "GT" | "GE" | "LT" | "LE";
}

/** Configuration of a Dev Environment session. */
export interface DevEnvironmentSessionConfiguration {
  sessionType: "SSM" | "SSH";
  executeCommandSessionConfiguration?: ExecuteCommandSessionConfiguration;
}

/** Command executed when an SSH session begins. */
export interface ExecuteCommandSessionConfiguration {
  command: string;
  arguments?: string[];
}

/** Personal access token summary. */
export interface AccessTokenSummary {
  id: string;
  name: string;
  expiresTime?: Timestamp;
}

/** Project summary. */
export interface ProjectSummary {
  name: string;
  displayName?: string;
  description?: string;
}

/** Space summary. */
export interface SpaceSummary {
  name: NameString;
  regionName: string;
  displayName?: string;
  description?: string;
}

/** Dev Environment summary returned by list operations. */
export interface DevEnvironmentSummary {
  spaceName?: NameString;
  projectName?: NameString;
  id: Uuid;
  lastUpdatedTime: Timestamp;
  creatorId: string;
  status: DevEnvironmentStatus;
  statusReason?: string;
  repositories: Array<{ repositoryName: string; branchName?: string }>;
  alias?: string;
  ides?: IdeConfiguration[];
  instanceType: InstanceType;
  inactivityTimeoutMinutes: number;
  persistentStorage: { sizeInGiB: number };
}

/** Active session summary for a Dev Environment. */
export interface DevEnvironmentSessionSummary {
  spaceName: NameString;
  projectName: NameString;
  devEnvironmentId: Uuid;
  startedTime: Timestamp;
  id: string;
}

/** Access details for connecting to a Dev Environment session. */
export interface DevEnvironmentAccessDetails {
  streamUrl: string;
  tokenValue: string;
}

/** Information about an event log entry. */
export interface EventLogEntry {
  id: string;
  eventName: string;
  eventType: string;
  eventCategory: string;
  eventSource: string;
  eventTime: Timestamp;
  operationType: "READONLY" | "MUTATION";
  userIdentity: {
    userType: "USER" | "AWS_ACCOUNT" | "UNKNOWN";
    principalId: string;
    userName?: string;
    awsAccountId?: string;
  };
  projectInformation?: { name?: string; projectId?: string };
  requestId?: string;
  requestPayload?: { contentType?: string; data?: string };
  responsePayload?: { contentType?: string; data?: string };
  errorCode?: string;
  sourceIpAddress?: string;
  userAgent?: string;
}

/** Source repository summary. */
export interface ListSourceRepositoriesItem {
  id: Uuid;
  name: string;
  description?: string;
  lastUpdatedTime: Timestamp;
  createdTime: Timestamp;
}

/** Branch summary. */
export interface ListSourceRepositoryBranchesItem {
  ref?: string;
  name?: string;
  lastUpdatedTime?: Timestamp;
  headCommitId?: string;
}

/** Body of the CreateAccessToken operation. */
export interface CreateAccessTokenRequest extends JsonObject {
  name: string;
  expiresTime?: Timestamp;
}

/** Result of the CreateAccessToken operation. */
export interface CreateAccessTokenResponse extends JsonObject {
  secret?: string;
  name?: string;
  expiresTime?: Timestamp;
  accessTokenId?: string;
}

/** Body of the ListAccessTokens operation. */
export interface ListAccessTokensRequest extends JsonObject {
  maxResults?: number;
  nextToken?: NextToken;
}

/** Result of the ListAccessTokens operation. */
export interface ListAccessTokensResponse extends JsonObject {
  items?: AccessTokenSummary[];
  nextToken?: NextToken;
}

/** Body of the CreateProject operation. */
export interface CreateProjectRequest extends JsonObject {
  displayName: string;
  description?: string;
}

/** Result of the CreateProject operation. */
export interface CreateProjectResponse extends JsonObject {
  spaceName?: NameString;
  name?: NameString;
  displayName?: string;
  description?: string;
}

/** Result of the GetProject operation. */
export interface GetProjectResponse extends JsonObject {
  spaceName?: NameString;
  name?: string;
  displayName?: string;
  description?: string;
}

/** Result of the DeleteProject operation. */
export interface DeleteProjectResponse extends JsonObject {
  spaceName?: NameString;
  name?: NameString;
  displayName?: string;
}

/** Body of the UpdateProject operation. */
export interface UpdateProjectRequest extends JsonObject {
  description?: string;
}

/** Result of the UpdateProject operation. */
export type UpdateProjectResponse = JsonObject;

/** Result of the GetSpace operation. */
export interface GetSpaceResponse extends JsonObject {
  name?: NameString;
  regionName?: string;
  displayName?: string;
  description?: string;
}

/** Result of the DeleteSpace operation. */
export interface DeleteSpaceResponse extends JsonObject {
  name?: NameString;
  displayName?: string;
}

/** Body of the UpdateSpace operation. */
export interface UpdateSpaceRequest extends JsonObject {
  description?: string;
}

/** Result of the UpdateSpace operation. */
export type UpdateSpaceResponse = JsonObject;

/** Body of the ListSpaces operation. */
export interface ListSpacesRequest extends JsonObject {
  nextToken?: NextToken;
}

/** Result of the ListSpaces operation. */
export interface ListSpacesResponse extends JsonObject {
  nextToken?: NextToken;
  items?: SpaceSummary[];
}

/** Body of the ListProjects operation. */
export interface ListProjectsRequest extends JsonObject {
  nextToken?: NextToken;
  maxResults?: number;
  filters?: ProjectListFilter[];
}

/** Result of the ListProjects operation. */
export interface ListProjectsResponse extends JsonObject {
  nextToken?: NextToken;
  items?: ProjectSummary[];
}

/** Result of the GetSubscription operation. */
export interface GetSubscriptionResponse extends JsonObject {
  subscriptionType?: string;
  awsAccountName?: NameString;
}

/** Result of the GetUserDetails operation. */
export interface GetUserDetailsResponse extends JsonObject {
  userId?: string;
  userName?: string;
  displayName?: string;
  primaryEmail?: { email?: string; verified?: boolean };
  version?: string;
}

/** Result of the VerifySession operation. */
export interface VerifySessionResponse extends JsonObject {
  identity?: string;
}

/** Body of the CreateDevEnvironment operation. */
export interface CreateDevEnvironmentRequest extends JsonObject {
  repositories?: RepositoryInput[];
  clientToken?: string;
  alias?: string;
  ides?: IdeConfiguration[];
  instanceType: InstanceType;
  inactivityTimeoutMinutes?: number;
  persistentStorage: PersistentStorageConfiguration;
}

/** Result of the CreateDevEnvironment operation. */
export interface CreateDevEnvironmentResponse extends JsonObject {
  spaceName?: NameString;
  projectName?: NameString;
  id?: Uuid;
}

/** Result of the GetDevEnvironment operation. */
export interface GetDevEnvironmentResponse extends JsonObject {
  spaceName?: NameString;
  projectName?: NameString;
  id?: Uuid;
  lastUpdatedTime?: Timestamp;
  creatorId?: string;
  status?: DevEnvironmentStatus;
  statusReason?: string;
  repositories?: Array<{ repositoryName: string; branchName?: string }>;
  alias?: string;
  ides?: IdeConfiguration[];
  instanceType?: InstanceType;
  inactivityTimeoutMinutes?: number;
  persistentStorage?: { sizeInGiB: number };
}

/** Result of the DeleteDevEnvironment operation. */
export interface DeleteDevEnvironmentResponse extends JsonObject {
  spaceName?: NameString;
  projectName?: NameString;
  id?: Uuid;
}

/** Body of the UpdateDevEnvironment operation. */
export interface UpdateDevEnvironmentRequest extends JsonObject {
  alias?: string;
  ides?: IdeConfiguration[];
  instanceType?: InstanceType;
  inactivityTimeoutMinutes?: number;
  clientToken?: string;
}

/** Result of the UpdateDevEnvironment operation. */
export interface UpdateDevEnvironmentResponse extends JsonObject {
  id?: Uuid;
  spaceName?: NameString;
  projectName?: NameString;
  alias?: string;
  ides?: IdeConfiguration[];
  instanceType?: InstanceType;
  inactivityTimeoutMinutes?: number;
  clientToken?: string;
}

/** Body of the ListDevEnvironments operation. */
export interface ListDevEnvironmentsRequest extends JsonObject {
  filters?: Filter[];
  nextToken?: NextToken;
  maxResults?: number;
}

/** Result of the ListDevEnvironments operation. */
export interface ListDevEnvironmentsResponse extends JsonObject {
  items?: DevEnvironmentSummary[];
  nextToken?: NextToken;
}

/** Body of the ListDevEnvironmentSessions operation. */
export interface ListDevEnvironmentSessionsRequest extends JsonObject {
  nextToken?: NextToken;
  maxResults?: number;
}

/** Result of the ListDevEnvironmentSessions operation. */
export interface ListDevEnvironmentSessionsResponse extends JsonObject {
  items?: DevEnvironmentSessionSummary[];
  nextToken?: NextToken;
}

/** Body of the StartDevEnvironment operation. */
export interface StartDevEnvironmentRequest extends JsonObject {
  ides?: IdeConfiguration[];
  instanceType?: InstanceType;
  inactivityTimeoutMinutes?: number;
}

/** Result of the StartDevEnvironment operation. */
export interface StartDevEnvironmentResponse extends JsonObject {
  spaceName?: NameString;
  projectName?: NameString;
  id?: Uuid;
  status?: DevEnvironmentStatus;
}

/** Body of the StartDevEnvironmentSession operation. */
export interface StartDevEnvironmentSessionRequest extends JsonObject {
  sessionConfiguration: DevEnvironmentSessionConfiguration;
}

/** Result of the StartDevEnvironmentSession operation. */
export interface StartDevEnvironmentSessionResponse extends JsonObject {
  accessDetails?: DevEnvironmentAccessDetails;
  sessionId?: string;
  spaceName?: NameString;
  projectName?: NameString;
  id?: Uuid;
}

/** Result of the StopDevEnvironment operation. */
export interface StopDevEnvironmentResponse extends JsonObject {
  spaceName?: NameString;
  projectName?: NameString;
  id?: Uuid;
  status?: DevEnvironmentStatus;
}

/** Result of the StopDevEnvironmentSession operation. */
export interface StopDevEnvironmentSessionResponse extends JsonObject {
  spaceName?: NameString;
  projectName?: NameString;
  id?: Uuid;
  sessionId?: string;
}

/** Body of the CreateSourceRepository operation. */
export interface CreateSourceRepositoryRequest extends JsonObject {
  description?: string;
}

/** Result of the CreateSourceRepository operation. */
export interface CreateSourceRepositoryResponse extends JsonObject {
  spaceName?: NameString;
  projectName?: NameString;
  name?: string;
  description?: string;
}

/** Result of the DeleteSourceRepository operation. */
export interface DeleteSourceRepositoryResponse extends JsonObject {
  spaceName?: NameString;
  projectName?: NameString;
  name?: string;
}

/** Result of the GetSourceRepository operation. */
export interface GetSourceRepositoryResponse extends JsonObject {
  spaceName?: NameString;
  projectName?: NameString;
  name?: string;
  description?: string;
  lastUpdatedTime?: Timestamp;
  createdTime?: Timestamp;
}

/** Result of the GetSourceRepositoryCloneUrls operation. */
export interface GetSourceRepositoryCloneUrlsResponse extends JsonObject {
  https?: string;
}

/** Body of the CreateSourceRepositoryBranch operation. */
export interface CreateSourceRepositoryBranchRequest extends JsonObject {
  headCommitId?: string;
}

/** Result of the CreateSourceRepositoryBranch operation. */
export interface CreateSourceRepositoryBranchResponse extends JsonObject {
  ref?: string;
  name?: string;
  lastUpdatedTime?: Timestamp;
  headCommitId?: string;
}

/** Body of the ListSourceRepositories operation. */
export interface ListSourceRepositoriesRequest extends JsonObject {
  nextToken?: NextToken;
  maxResults?: number;
}

/** Result of the ListSourceRepositories operation. */
export interface ListSourceRepositoriesResponse extends JsonObject {
  items?: ListSourceRepositoriesItem[];
  nextToken?: NextToken;
}

/** Body of the ListSourceRepositoryBranches operation. */
export interface ListSourceRepositoryBranchesRequest extends JsonObject {
  nextToken?: NextToken;
  maxResults?: number;
}

/** Result of the ListSourceRepositoryBranches operation. */
export interface ListSourceRepositoryBranchesResponse extends JsonObject {
  items?: ListSourceRepositoryBranchesItem[];
  nextToken?: NextToken;
}

/** Body of the ListEventLogs operation. */
export interface ListEventLogsRequest extends JsonObject {
  startTime: Timestamp;
  endTime: Timestamp;
  eventName?: string;
  nextToken?: NextToken;
  maxResults?: number;
}

/** Result of the ListEventLogs operation. */
export interface ListEventLogsResponse extends JsonObject {
  nextToken?: NextToken;
  items?: EventLogEntry[];
}

/** Result of the DeleteAccessToken operation. */
export type DeleteAccessTokenResponse = JsonObject;
