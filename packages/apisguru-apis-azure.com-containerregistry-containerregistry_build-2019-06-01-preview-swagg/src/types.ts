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

/** Free-form JSON value used by loosely typed OpenAPI fields. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
}

/** An Azure resource carrying a location and tags. */
export interface Resource extends ArmResource {
  location: string;
  tags?: Record<string, string>;
}

/** The resource model definition for a proxy resource. */
export interface ProxyResource extends ArmResource {}

/** An error response from the Azure Container Registry service. */
export interface ContainerRegistryError {
  code: string;
  message: string;
}

/** The error envelope returned for failed requests. */
export interface ErrorSchema {
  error?: ContainerRegistryError;
}

/** The properties that determine the run agent configuration. */
export interface AgentProperties {
  cpu?: number;
}

/** The properties of a run argument. */
export interface Argument {
  isSecret?: boolean;
  name: string;
  value: string;
}

/** The authorization properties for accessing the source code repository. */
export interface AuthInfo {
  expiresIn?: number;
  refreshToken?: string;
  scope?: string;
  token: string;
  tokenType: "PAT" | "OAuth";
}

/** The authorization properties used when updating a source repository. */
export interface AuthInfoUpdateParameters {
  expiresIn?: number;
  refreshToken?: string;
  scope?: string;
  token?: string;
  tokenType?: "PAT" | "OAuth";
}

/** A base image dependency of a task step. */
export interface BaseImageDependency {
  digest?: string;
  registry?: string;
  repository?: string;
  tag?: string;
  type?: "BuildTime" | "RunTime";
}

/** The trigger based on base image dependency. */
export interface BaseImageTrigger {
  baseImageTriggerType: "All" | "Runtime";
  name: string;
  status?: "Disabled" | "Enabled";
  updateTriggerEndpoint?: string;
  updateTriggerPayloadType?: "Default" | "Token";
}

/** The properties for updating a base image trigger. */
export interface BaseImageTriggerUpdateParameters {
  baseImageTriggerType?: "All" | "Runtime";
  name: string;
  status?: "Disabled" | "Enabled";
  updateTriggerEndpoint?: string;
  updateTriggerPayloadType?: "Default" | "Token";
}

/** The properties of a secret object value. */
export interface SecretObject {
  type?: "Opaque" | "Vaultsecret";
  value?: string;
}

/** Describes credentials used to access a custom registry during a run. */
export interface CustomRegistryCredentials {
  identity?: string;
  password?: SecretObject;
  userName?: SecretObject;
}

/** Describes the credential parameters for accessing the source registry. */
export interface SourceRegistryCredentials {
  loginMode?: "None" | "Default";
}

/** The parameters describing credentials used when a run is invoked. */
export interface Credentials {
  customRegistries?: Record<string, CustomRegistryCredentials>;
  sourceRegistry?: SourceRegistryCredentials;
}

/** The platform properties against which the run has to happen. */
export interface PlatformProperties {
  architecture?: "amd64" | "x86" | "386" | "arm" | "arm64";
  os: "Windows" | "Linux";
  variant?: "v6" | "v7" | "v8";
}

/** The properties for updating the platform configuration. */
export interface PlatformUpdateParameters {
  architecture?: "amd64" | "x86" | "386" | "arm" | "arm64";
  os?: "Windows" | "Linux";
  variant?: "v6" | "v7" | "v8";
}

/** The properties of an overridable value passed to a task template. */
export interface SetValue {
  isSecret?: boolean;
  name: string;
  value: string;
}

/** The request parameters for scheduling a run. */
export interface RunRequest {
  isArchiveEnabled?: boolean;
  type: string;
}

/** The properties for a docker quick build request. */
export interface DockerBuildRequest extends RunRequest {
  agentConfiguration?: AgentProperties;
  arguments?: Argument[];
  credentials?: Credentials;
  dockerFilePath: string;
  imageNames?: string[];
  isPushEnabled?: boolean;
  noCache?: boolean;
  platform: PlatformProperties;
  sourceLocation?: string;
  target?: string;
  timeout?: number;
}

/** The parameters for a quick task run request. */
export interface EncodedTaskRunRequest extends RunRequest {
  agentConfiguration?: AgentProperties;
  credentials?: Credentials;
  encodedTaskContent: string;
  encodedValuesContent?: string;
  platform: PlatformProperties;
  sourceLocation?: string;
  timeout?: number;
  values?: SetValue[];
}

/** The request parameters for scheduling a run against a task file. */
export interface FileTaskRunRequest extends RunRequest {
  agentConfiguration?: AgentProperties;
  credentials?: Credentials;
  platform: PlatformProperties;
  sourceLocation?: string;
  taskFilePath: string;
  timeout?: number;
  values?: SetValue[];
  valuesFilePath?: string;
}

/** The parameters for a task run request. */
export interface TaskRunRequest extends RunRequest {
  overrideTaskStepProperties?: OverrideTaskStepProperties;
  taskId: string;
}

/** Overridable properties of a task step execution. */
export interface OverrideTaskStepProperties {
  arguments?: Argument[];
  contextPath?: string;
  file?: string;
  target?: string;
  updateTriggerToken?: string;
  values?: SetValue[];
}

/** Properties for a registry image. */
export interface ImageDescriptor {
  digest?: string;
  registry?: string;
  repository?: string;
  tag?: string;
}

/** The image update trigger that caused a build. */
export interface ImageUpdateTrigger {
  id?: string;
  images?: ImageDescriptor[];
  timestamp?: string;
}

/** The source trigger that caused a run. */
export interface SourceTriggerDescriptor {
  branchName?: string;
  commitId?: string;
  eventType?: string;
  id?: string;
  providerType?: string;
  pullRequestId?: string;
  repositoryUrl?: string;
}

/** The timer trigger that caused a run. */
export interface TimerTriggerDescriptor {
  scheduleOccurrence?: string;
  timerTriggerName?: string;
}

/** The properties for a run. */
export interface RunProperties {
  agentConfiguration?: AgentProperties;
  createTime?: string;
  customRegistries?: string[];
  finishTime?: string;
  imageUpdateTrigger?: ImageUpdateTrigger;
  isArchiveEnabled?: boolean;
  lastUpdatedTime?: string;
  outputImages?: ImageDescriptor[];
  platform?: PlatformProperties;
  provisioningState?: "Creating" | "Updating" | "Deleting" | "Succeeded" | "Failed" | "Canceled";
  runErrorMessage?: string;
  runId?: string;
  runType?: "QuickBuild" | "QuickRun" | "AutoBuild" | "AutoRun";
  sourceRegistryAuth?: string;
  sourceTrigger?: SourceTriggerDescriptor;
  startTime?: string;
  status?: "Queued" | "Started" | "Running" | "Succeeded" | "Failed" | "Canceled" | "Error" | "Timeout";
  task?: string;
  timerTrigger?: TimerTriggerDescriptor;
  updateTriggerToken?: string;
}
