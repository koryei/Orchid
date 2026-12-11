import type {
  AgentProperties,
  Argument,
  AuthInfo,
  AuthInfoUpdateParameters,
  BaseImageTrigger,
  BaseImageTriggerUpdateParameters,
  Credentials,
  FetchLike,
  PlatformProperties,
  PlatformUpdateParameters,
  ProxyResource,
  Resource,
  RunProperties,
  RunRequest,
  SetValue,
} from "./types";

export type * from "./types";

/** Run resource properties. */
export interface Run extends ProxyResource {
  properties?: RunProperties;
}

/** Collection of runs. */
export interface RunListResult {
  nextLink?: string;
  value?: Run[];
}

/** The set of run properties that can be updated. */
export interface RunUpdateParameters {
  isArchiveEnabled?: boolean;
}

/** The result of the get log link operation. */
export interface RunGetLogResult {
  logLink?: string;
}

/** The properties of a source upload request response. */
export interface SourceUploadDefinition {
  relativePath?: string;
  uploadUrl?: string;
}

/** Managed identity properties of a resource. */
export interface UserIdentityProperties {
  clientId?: string;
  principalId?: string;
}

/** Managed identity for the resource. */
export interface IdentityProperties {
  principalId?: string;
  tenantId?: string;
  type?: "SystemAssigned" | "UserAssigned" | "SystemAssigned, UserAssigned" | "None";
  userAssignedIdentities?: Record<string, UserIdentityProperties>;
}

/** Base properties for any task step. */
export interface TaskStepProperties {
  baseImageDependencies?: import("./types").BaseImageDependency[];
  contextAccessToken?: string;
  contextPath?: string;
  type: "Docker" | "FileTask" | "EncodedTask";
}

/** The Docker build step. */
export interface DockerBuildStep extends TaskStepProperties {
  arguments?: Argument[];
  dockerFilePath: string;
  imageNames?: string[];
  isPushEnabled?: boolean;
  noCache?: boolean;
  target?: string;
}

/** The properties of a file task step. */
export interface FileTaskStep extends TaskStepProperties {
  taskFilePath: string;
  values?: SetValue[];
  valuesFilePath?: string;
}

/** The properties of an encoded task step. */
export interface EncodedTaskStep extends TaskStepProperties {
  encodedTaskContent: string;
  encodedValuesContent?: string;
  values?: SetValue[];
}

/** Base properties for updating any task step. */
export interface TaskStepUpdateParameters {
  contextAccessToken?: string;
  contextPath?: string;
  type: "Docker" | "FileTask" | "EncodedTask";
}

/** The properties for updating a docker build step. */
export interface DockerBuildStepUpdateParameters extends TaskStepUpdateParameters {
  arguments?: Argument[];
  dockerFilePath?: string;
  imageNames?: string[];
  isPushEnabled?: boolean;
  noCache?: boolean;
  target?: string;
}

/** The properties of updating a file task step. */
export interface FileTaskStepUpdateParameters extends TaskStepUpdateParameters {
  taskFilePath?: string;
  values?: SetValue[];
  valuesFilePath?: string;
}

/** The properties for updating an encoded task step. */
export interface EncodedTaskStepUpdateParameters extends TaskStepUpdateParameters {
  encodedTaskContent?: string;
  encodedValuesContent?: string;
  values?: SetValue[];
}

/** The properties of the source code repository. */
export interface SourceProperties {
  branch?: string;
  repositoryUrl: string;
  sourceControlAuthProperties?: AuthInfo;
  sourceControlType: "Github" | "VisualStudioTeamService";
}

/** The properties of a source based trigger. */
export interface SourceTrigger {
  name: string;
  sourceRepository: SourceProperties;
  sourceTriggerEvents: ("commit" | "pullrequest")[];
  status?: "Disabled" | "Enabled";
}

/** The properties for updating the source code repository. */
export interface SourceUpdateParameters {
  branch?: string;
  repositoryUrl?: string;
  sourceControlAuthProperties?: AuthInfoUpdateParameters;
  sourceControlType?: "Github" | "VisualStudioTeamService";
}

/** The properties for updating a source based trigger. */
export interface SourceTriggerUpdateParameters {
  name: string;
  sourceRepository?: SourceUpdateParameters;
  sourceTriggerEvents?: ("commit" | "pullrequest")[];
  status?: "Disabled" | "Enabled";
}

/** The properties of a timer trigger. */
export interface TimerTrigger {
  name: string;
  schedule: string;
  status?: "Disabled" | "Enabled";
}

/** The properties for updating a timer trigger. */
export interface TimerTriggerUpdateParameters {
  name: string;
  schedule?: string;
  status?: "Disabled" | "Enabled";
}

/** The properties of a trigger. */
export interface TriggerProperties {
  baseImageTrigger?: BaseImageTrigger;
  sourceTriggers?: SourceTrigger[];
  timerTriggers?: TimerTrigger[];
}

/** The properties for updating triggers. */
export interface TriggerUpdateParameters {
  baseImageTrigger?: BaseImageTriggerUpdateParameters;
  sourceTriggers?: SourceTriggerUpdateParameters[];
  timerTriggers?: TimerTriggerUpdateParameters[];
}

/** The properties of a task. */
export interface TaskProperties {
  agentConfiguration?: AgentProperties;
  creationDate?: string;
  credentials?: Credentials;
  platform: PlatformProperties;
  provisioningState?: "Creating" | "Updating" | "Deleting" | "Succeeded" | "Failed" | "Canceled";
  status?: "Disabled" | "Enabled";
  step: TaskStepProperties;
  timeout?: number;
  trigger?: TriggerProperties;
}

/** The parameters for updating a task. */
export interface TaskPropertiesUpdateParameters {
  agentConfiguration?: AgentProperties;
  credentials?: Credentials;
  platform?: PlatformUpdateParameters;
  status?: "Disabled" | "Enabled";
  step?: TaskStepUpdateParameters;
  timeout?: number;
  trigger?: TriggerUpdateParameters;
}

/** The ARM resource and task properties. */
export interface Task extends Resource {
  identity?: IdentityProperties;
  properties?: TaskProperties;
}

/** The collection of tasks. */
export interface TaskListResult {
  nextLink?: string;
  value?: Task[];
}

/** The parameters for updating a task. */
export interface TaskUpdateParameters {
  identity?: IdentityProperties;
  properties?: TaskPropertiesUpdateParameters;
  tags?: Record<string, string>;
}

/** The properties of task run. */
export interface TaskRunProperties {
  forceUpdateTag?: string;
  provisioningState?: "Creating" | "Updating" | "Deleting" | "Succeeded" | "Failed" | "Canceled";
  runRequest?: RunRequest;
  runResult?: Run;
}

/** The properties of task run update parameters. */
export interface TaskRunPropertiesUpdateParameters {
  forceUpdateTag?: string;
  runRequest?: RunRequest;
}

/** The ARM resource and task run properties. */
export interface TaskRun extends Resource {
  identity?: IdentityProperties;
  properties?: TaskRunProperties;
}

/** The collection of task runs. */
export interface TaskRunListResult {
  nextLink?: string;
  value?: TaskRun[];
}

/** The parameters for updating a task run. */
export interface TaskRunUpdateParameters {
  identity?: IdentityProperties;
  properties?: TaskRunPropertiesUpdateParameters;
  tags?: Record<string, string>;
}

/** Constructor options for the SDK client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2019-06-01-preview`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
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
  /** OAuth access-token provider; concurrent callers share one refresh. */
  getToken?: () => Promise<string>;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Registry scoped addressing shared by most operations. */
export interface RegistryScope {
  subscriptionId?: string;
  resourceGroupName: string;
  registryName: string;
}

/** Options accepted by the runs list operation. */
export interface RunsListParams extends RegistryScope {
  filter?: string;
  top?: number;
}
