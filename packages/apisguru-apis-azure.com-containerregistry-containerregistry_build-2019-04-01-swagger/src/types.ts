/**
 * Type surface of the Azure Container Registry Build SDK.
 *
 * Everything here is erased at compile time, so the runtime bundle only pays
 * for the compact client in `client.ts`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The provisioning state of an Azure resource. */
export type ProvisioningState = "Creating" | "Updating" | "Deleting" | "Succeeded" | "Failed" | "Canceled";

/** The current status of a run. */
export type RunStatus =
  | "Queued"
  | "Started"
  | "Running"
  | "Succeeded"
  | "Failed"
  | "Canceled"
  | "Error"
  | "Timeout";

/** The type of run. */
export type RunType = "QuickBuild" | "QuickRun" | "AutoBuild" | "AutoRun";

/** The OS platform against which a run happens. */
export interface PlatformProperties {
  readonly architecture?: "amd64" | "x86" | "arm";
  readonly os: "Windows" | "Linux";
  readonly variant?: "v6" | "v7" | "v8";
}

/** The properties that determine the run agent configuration. */
export interface AgentProperties {
  readonly cpu?: number;
}

/** The properties of a run argument. */
export interface Argument {
  readonly isSecret?: boolean;
  readonly name: string;
  readonly value: string;
}

/** The properties of an overridable value that can be passed to a task template. */
export interface SetValue {
  readonly isSecret?: boolean;
  readonly name: string;
  readonly value: string;
}

/** The type of a secret object value. */
export type SecretObjectType = "Opaque" | "Vaultsecret";

/** Describes the properties of a secret object value. */
export interface SecretObject {
  readonly type?: SecretObjectType;
  readonly value?: string;
}

/** Describes credentials for accessing a custom registry during a run. */
export interface CustomRegistryCredentials {
  readonly identity?: string;
  readonly password?: SecretObject;
  readonly userName?: SecretObject;
}

/** Describes the credential parameters for accessing the source registry. */
export interface SourceRegistryCredentials {
  readonly loginMode?: "None" | "Default";
}

/** The parameters that describe the credentials used when a run is invoked. */
export interface Credentials {
  readonly customRegistries?: Record<string, CustomRegistryCredentials>;
  readonly sourceRegistry?: SourceRegistryCredentials;
}

/** The authorization properties for accessing the source code repository. */
export interface AuthInfo {
  readonly expiresIn?: number;
  readonly refreshToken?: string;
  readonly scope?: string;
  readonly token: string;
  readonly tokenType: "PAT" | "OAuth";
}

/** The authorization properties for updating the source code repository. */
export interface AuthInfoUpdateParameters {
  readonly expiresIn?: number;
  readonly refreshToken?: string;
  readonly scope?: string;
  readonly token?: string;
  readonly tokenType?: "PAT" | "OAuth";
}

/** The properties of the source code repository. */
export interface SourceProperties {
  readonly branch?: string;
  readonly repositoryUrl: string;
  readonly sourceControlAuthProperties?: AuthInfo;
  readonly sourceControlType: "Github" | "VisualStudioTeamService";
}

/** The properties for updating the source code repository. */
export interface SourceUpdateParameters {
  readonly branch?: string;
  readonly repositoryUrl?: string;
  readonly sourceControlAuthProperties?: AuthInfoUpdateParameters;
  readonly sourceControlType?: "Github" | "VisualStudioTeamService";
}

/** ARM proxy resource fields shared by runs. */
export interface ProxyResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** The image update trigger that caused a build. */
export interface ImageDescriptor {
  readonly digest?: string;
  readonly registry?: string;
  readonly repository?: string;
  readonly tag?: string;
}

/** The image update trigger that caused a build. */
export interface ImageUpdateTrigger {
  readonly id?: string;
  readonly images?: readonly ImageDescriptor[];
  readonly timestamp?: string;
}

/** The source trigger that caused a run. */
export interface SourceTriggerDescriptor {
  readonly branchName?: string;
  readonly commitId?: string;
  readonly eventType?: string;
  readonly id?: string;
  readonly providerType?: string;
  readonly pullRequestId?: string;
  readonly repositoryUrl?: string;
}

/** The timer trigger descriptor. */
export interface TimerTriggerDescriptor {
  readonly scheduleOccurrence?: string;
  readonly timerTriggerName?: string;
}

/** The properties of a run. */
export interface RunProperties {
  readonly agentConfiguration?: AgentProperties;
  readonly createTime?: string;
  readonly customRegistries?: readonly string[];
  readonly finishTime?: string;
  readonly imageUpdateTrigger?: ImageUpdateTrigger;
  readonly isArchiveEnabled?: boolean;
  readonly lastUpdatedTime?: string;
  readonly outputImages?: readonly ImageDescriptor[];
  readonly platform?: PlatformProperties;
  readonly provisioningState?: ProvisioningState;
  readonly runErrorMessage?: string;
  readonly runId?: string;
  readonly runType?: RunType;
  readonly sourceRegistryAuth?: string;
  readonly sourceTrigger?: SourceTriggerDescriptor;
  readonly startTime?: string;
  readonly status?: RunStatus;
  readonly task?: string;
  readonly timerTrigger?: TimerTriggerDescriptor;
}

/** Run resource properties. */
export interface Run extends ProxyResource {
  readonly properties?: RunProperties;
}

/** Collection of runs. */
export interface RunListResult {
  readonly nextLink?: string;
  readonly value?: readonly Run[];
}

/** The set of run properties that can be updated. */
export interface RunUpdateParameters {
  readonly isArchiveEnabled?: boolean;
}

/** The result of a get log link operation. */
export interface RunGetLogResult {
  readonly logLink?: string;
}

/** The properties of a response to a source upload request. */
export interface SourceUploadDefinition {
  readonly relativePath?: string;
  readonly uploadUrl?: string;
}

/** The request parameters for scheduling a run. */
export interface RunRequest {
  readonly isArchiveEnabled?: boolean;
  readonly type?: string;
}

/** The parameters for a docker quick build. */
export interface DockerBuildRequest extends RunRequest {
  readonly agentConfiguration?: AgentProperties;
  readonly arguments?: readonly Argument[];
  readonly credentials?: Credentials;
  readonly dockerFilePath: string;
  readonly imageNames?: readonly string[];
  readonly isPushEnabled?: boolean;
  readonly noCache?: boolean;
  readonly platform: PlatformProperties;
  readonly sourceLocation?: string;
  readonly target?: string;
  readonly timeout?: number;
}

/** The parameters for a quick task run request. */
export interface EncodedTaskRunRequest extends RunRequest {
  readonly agentConfiguration?: AgentProperties;
  readonly credentials?: Credentials;
  readonly encodedTaskContent: string;
  readonly encodedValuesContent?: string;
  readonly platform: PlatformProperties;
  readonly sourceLocation?: string;
  readonly timeout?: number;
  readonly values?: readonly SetValue[];
}

/** The request parameters for scheduling a run against a task file. */
export interface FileTaskRunRequest extends RunRequest {
  readonly agentConfiguration?: AgentProperties;
  readonly credentials?: Credentials;
  readonly platform: PlatformProperties;
  readonly sourceLocation?: string;
  readonly taskFilePath: string;
  readonly timeout?: number;
  readonly values?: readonly SetValue[];
  readonly valuesFilePath?: string;
}

/** The parameters for a task run request. */
export interface TaskRunRequest extends RunRequest {
  readonly taskName: string;
  readonly values?: readonly SetValue[];
}

/** An Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Managed identity for the resource. */
export interface IdentityProperties {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: "SystemAssigned" | "UserAssigned" | "SystemAssigned, UserAssigned" | "None";
  readonly userAssignedIdentities?: Record<string, UserIdentityProperties>;
}

/** Properties of a user-assigned identity. */
export interface UserIdentityProperties {
  readonly clientId?: string;
  readonly principalId?: string;
}

/** Base properties for a task step. */
export interface TaskStepProperties {
  readonly baseImageDependencies?: readonly BaseImageDependency[];
  readonly contextAccessToken?: string;
  readonly contextPath?: string;
  readonly type?: "Docker" | "FileTask" | "EncodedTask";
}

/** Properties that describe a base image dependency. */
export interface BaseImageDependency {
  readonly digest?: string;
  readonly registry?: string;
  readonly repository?: string;
  readonly tag?: string;
  readonly type?: "BuildTime" | "RunTime";
}

/** The Docker build step. */
export interface DockerBuildStep extends TaskStepProperties {
  readonly arguments?: readonly Argument[];
  readonly dockerFilePath: string;
  readonly imageNames?: readonly string[];
  readonly isPushEnabled?: boolean;
  readonly noCache?: boolean;
  readonly target?: string;
}

/** The properties of a task step. */
export interface FileTaskStep extends TaskStepProperties {
  readonly taskFilePath: string;
  readonly values?: readonly SetValue[];
  readonly valuesFilePath?: string;
}

/** The properties of an encoded task step. */
export interface EncodedTaskStep extends TaskStepProperties {
  readonly encodedTaskContent: string;
  readonly encodedValuesContent?: string;
  readonly values?: readonly SetValue[];
}

/** Base properties for updating the task step. */
export interface TaskStepUpdateParameters {
  readonly contextAccessToken?: string;
  readonly contextPath?: string;
  readonly type?: "Docker" | "FileTask" | "EncodedTask";
}

/** The properties for updating a docker build step. */
export interface DockerBuildStepUpdateParameters extends TaskStepUpdateParameters {
  readonly arguments?: readonly Argument[];
  readonly dockerFilePath?: string;
  readonly imageNames?: readonly string[];
  readonly isPushEnabled?: boolean;
  readonly noCache?: boolean;
  readonly target?: string;
}

/** The properties for updating a task step. */
export interface FileTaskStepUpdateParameters extends TaskStepUpdateParameters {
  readonly taskFilePath?: string;
  readonly values?: readonly SetValue[];
  readonly valuesFilePath?: string;
}

/** The properties for updating an encoded task step. */
export interface EncodedTaskStepUpdateParameters extends TaskStepUpdateParameters {
  readonly encodedTaskContent?: string;
  readonly encodedValuesContent?: string;
  readonly values?: readonly SetValue[];
}

/** The type of trigger status. */
export type TriggerStatus = "Disabled" | "Enabled";

/** The trigger based on base image dependency. */
export interface BaseImageTrigger {
  readonly baseImageTriggerType: "All" | "Runtime";
  readonly name: string;
  readonly status?: TriggerStatus;
}

/** The properties for updating the base image dependency trigger. */
export interface BaseImageTriggerUpdateParameters {
  readonly baseImageTriggerType?: "All" | "Runtime";
  readonly name: string;
  readonly status?: TriggerStatus;
}

/** The properties of a source based trigger. */
export interface SourceTrigger {
  readonly name: string;
  readonly sourceRepository: SourceProperties;
  readonly sourceTriggerEvents: readonly ("commit" | "pullrequest")[];
  readonly status?: TriggerStatus;
}

/** The properties for updating a source based trigger. */
export interface SourceTriggerUpdateParameters {
  readonly name: string;
  readonly sourceRepository?: SourceUpdateParameters;
  readonly sourceTriggerEvents?: readonly ("commit" | "pullrequest")[];
  readonly status?: TriggerStatus;
}

/** The properties of a timer trigger. */
export interface TimerTrigger {
  readonly name: string;
  readonly schedule: string;
  readonly status?: TriggerStatus;
}

/** The properties for updating a timer trigger. */
export interface TimerTriggerUpdateParameters {
  readonly name: string;
  readonly schedule?: string;
  readonly status?: TriggerStatus;
}

/** The properties of a trigger. */
export interface TriggerProperties {
  readonly baseImageTrigger?: BaseImageTrigger;
  readonly sourceTriggers?: readonly SourceTrigger[];
  readonly timerTriggers?: readonly TimerTrigger[];
}

/** The properties for updating triggers. */
export interface TriggerUpdateParameters {
  readonly baseImageTrigger?: BaseImageTriggerUpdateParameters;
  readonly sourceTriggers?: readonly SourceTriggerUpdateParameters[];
  readonly timerTriggers?: readonly TimerTriggerUpdateParameters[];
}

/** The properties of a task. */
export interface TaskProperties {
  readonly agentConfiguration?: AgentProperties;
  readonly creationDate?: string;
  readonly credentials?: Credentials;
  readonly platform: PlatformProperties;
  readonly provisioningState?: ProvisioningState;
  readonly status?: "Disabled" | "Enabled";
  readonly step: TaskStepProperties;
  readonly timeout?: number;
  readonly trigger?: TriggerProperties;
}

/** The properties for updating a task. */
export interface TaskPropertiesUpdateParameters {
  readonly agentConfiguration?: AgentProperties;
  readonly credentials?: Credentials;
  readonly platform?: Omit<PlatformProperties, "os"> & { os?: PlatformProperties["os"] };
  readonly status?: "Disabled" | "Enabled";
  readonly step?: TaskStepUpdateParameters;
  readonly timeout?: number;
  readonly trigger?: TriggerUpdateParameters;
}

/** The task that has the ARM resource and task properties. */
export interface Task extends Resource {
  readonly identity?: IdentityProperties;
  readonly properties?: TaskProperties;
}

/** The collection of tasks. */
export interface TaskListResult {
  readonly nextLink?: string;
  readonly value?: readonly Task[];
}

/** The parameters for updating a task. */
export interface TaskUpdateParameters {
  readonly identity?: IdentityProperties;
  readonly properties?: TaskPropertiesUpdateParameters;
  readonly tags?: Record<string, string>;
}

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Path parameters identifying a container registry. */
export interface RegistryScope {
  subscriptionId: string;
  resourceGroupName: string;
  registryName: string;
  apiVersion?: string;
}

/** Path parameters identifying a run of a container registry. */
export interface RunScope extends RegistryScope {
  runId: string;
}

/** Path parameters identifying a task of a container registry. */
export interface TaskScope extends RegistryScope {
  taskName: string;
}

/** Options accepted by `runsList`. */
export interface RunsListParams extends RegistryScope {
  filter?: string;
  top?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}
