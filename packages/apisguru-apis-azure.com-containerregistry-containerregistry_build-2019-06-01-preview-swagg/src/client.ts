/**
 * Zero-dependency TypeScript SDK for the Azure Container Registry Build API
 * (`apisguru-apis-azure.com-containerregistry-containerregistry_build-2019-06-01-preview-swagg`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/listBuildSourceUploadUrl",
    operationId: "Registries_GetBuildSourceUploadUrl",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/runs",
    operationId: "Runs_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/runs/{runId}",
    operationId: "Runs_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/runs/{runId}",
    operationId: "Runs_Update",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/runs/{runId}/cancel",
    operationId: "Runs_Cancel",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/runs/{runId}/listLogSasUrl",
    operationId: "Runs_GetLogSasUrl",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/scheduleRun",
    operationId: "Registries_ScheduleRun",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/taskRuns",
    operationId: "TaskRuns_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/taskRuns/{taskRunName}",
    operationId: "TaskRuns_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/taskRuns/{taskRunName}",
    operationId: "TaskRuns_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/taskRuns/{taskRunName}",
    operationId: "TaskRuns_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/taskRuns/{taskRunName}",
    operationId: "TaskRuns_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/tasks",
    operationId: "Tasks_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/tasks/{taskName}",
    operationId: "Tasks_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/tasks/{taskName}",
    operationId: "Tasks_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/tasks/{taskName}",
    operationId: "Tasks_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/tasks/{taskName}",
    operationId: "Tasks_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/tasks/{taskName}/listDetails",
    operationId: "Tasks_GetDetails",
  },
];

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
  baseImageDependencies?: BaseImageDependency[];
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

/** The properties of a source based trigger. */
export interface SourceTrigger {
  name: string;
  sourceRepository: SourceProperties;
  sourceTriggerEvents: ("commit" | "pullrequest")[];
  status?: "Disabled" | "Enabled";
}

/** The properties of the source code repository. */
export interface SourceProperties {
  branch?: string;
  repositoryUrl: string;
  sourceControlAuthProperties?: AuthInfo;
  sourceControlType: "Github" | "VisualStudioTeamService";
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

/** Constructor options for {@link OrchidClient}. */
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

/** Options accepted by `Runs_List`. */
export interface RunsListParams extends RegistryScope {
  filter?: string;
  top?: number;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Maximum accepted response/request payload size in characters. */
export const MAX_PAYLOAD_CHARS = 4 * 1024 * 1024;
/** Maximum accepted object/array nesting depth for JSON payloads. */
export const MAX_JSON_DEPTH = 32;

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_HEADER_NAME = /[^!#$%&'*+.^_`|~0-9A-Za-z-]/;
const DANGEROUS_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const SECRET_ASSIGNMENT =
  /\b(refresh_token|access_token|id_token|token|password|secret|authorization|sig|signature)\b(\s*[:=]\s*)([^\s,;&"']+)/gi;
const BEARER_SECRET = /\b(Bearer|Basic|SharedKey)\s+[A-Za-z0-9._~+/=-]+/gi;

/** Thrown when an input value could escape its URL, header or schema slot. */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

/** Strip credentials from arbitrary text before it reaches a log or error message. */
export function redactSecrets(text: string): string {
  return text
    .replace(BEARER_SECRET, "$1 [REDACTED]")
    .replace(SECRET_ASSIGNMENT, (_match: string, name: string, sep: string) => `${name}${sep}[REDACTED]`);
}

/** Deep-find prototype-polluting keys in already parsed JSON. */
function findDangerousKey(value: unknown, depth = 0): string | null {
  if (depth > MAX_JSON_DEPTH) {
    return "<max-depth>";
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findDangerousKey(item, depth + 1);
      if (found) return found;
    }
    return null;
  }
  if (value !== null && typeof value === "object") {
    for (const key of Object.keys(value)) {
      if (DANGEROUS_KEYS.has(key)) return key;
      const found = findDangerousKey((value as Record<string, unknown>)[key], depth + 1);
      if (found) return found;
    }
  }
  return null;
}

/**
 * Reject payloads carrying `__proto__`, `constructor` or `prototype` keys.
 * Returns the input unchanged so it can be used inline.
 */
export function assertNoPrototypePollution<T>(value: T): T {
  const found = findDangerousKey(value);
  if (found) {
    throw new UnsafeInputError(`Prototype pollution vector rejected: ${found}`);
  }
  return value;
}

/** Validate a header name and value; rejects CRLF, control characters and separators. */
export function sanitizeHeader(name: string, value: string): [string, string] {
  if (!name || UNSAFE_HEADER_NAME.test(name)) {
    throw new UnsafeInputError(`Invalid header name: ${redactSecrets(name)}`);
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new UnsafeInputError(`Invalid CRLF sequence in header ${name}`);
  }
  return [name, value];
}

/** Validate and percent-encode one path segment. */
export function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n\u0000]/.test(raw)) {
    throw new UnsafeInputError("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("\\")) {
    throw new UnsafeInputError("Unsafe path parameter: backslash");
  }
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  for (const candidate of [raw, decoded]) {
    const lowered = candidate.toLowerCase();
    if (candidate.includes("..") || lowered.includes("%2e") || lowered.includes("%2f") || lowered.includes("%5c")) {
      throw new UnsafeInputError(`Unsafe path parameter: ${redactSecrets(raw)}`);
    }
  }
  return encodeURIComponent(raw);
}

/** Validate a query string value (no CRLF, no control characters). */
function sanitizeQuery(value: QueryValue): string {
  const raw = String(value);
  if (/[\r\n\u0000]/.test(raw)) {
    throw new UnsafeInputError("Invalid CRLF sequence in query parameter");
  }
  return raw;
}

/** Parse a response body, enforcing size limits and prototype-pollution checks. */
function parseBody(text: string, ok: boolean): unknown {
  if (text.length > MAX_PAYLOAD_CHARS) {
    throw new ApiError("Response payload too large", 200, undefined);
  }
  if (text.length === 0) {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(text);
    assertNoPrototypePollution(parsed);
    return parsed;
  } catch (error) {
    if (error instanceof UnsafeInputError) {
      throw error;
    }
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, undefined);
    }
    return redactSecrets(text);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** True when the error came from an aborted request rather than a transport fault. */
function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

/**
 * Typed client for the Azure Container Registry Build API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const runs = await client.runsList({ resourceGroupName: "rg", registryName: "registry" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly getToken: (() => Promise<string>) | undefined;
  private tokenInFlight: Promise<string> | null = null;
  private cachedToken: string | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.getToken = options.getToken;
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new UnsafeInputError(`Unsupported protocol: ${base.protocol}`);
    }
    for (const [name, value] of Object.entries(this.headers)) {
      sanitizeHeader(name, value);
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (/[\r\n\u0000]/.test(path)) {
      throw new UnsafeInputError("Invalid CRLF sequence in request path");
    }
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    const origin = new URL(base).origin;
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new UnsafeInputError(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin || url.username !== "" || url.password !== "") {
      throw new UnsafeInputError("URL origin mismatch (SSRF blocked)");
    }
    if (!url.pathname.startsWith("/subscriptions/")) {
      throw new UnsafeInputError("Request path escaped the API root");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, sanitizeQuery(value));
      }
    }
    return url;
  }

  /** Resolve the OAuth token once for all concurrent callers (mutex on refresh). */
  private async authToken(): Promise<string | null> {
    if (!this.getToken) {
      return null;
    }
    if (this.cachedToken) {
      return this.cachedToken;
    }
    if (!this.tokenInFlight) {
      this.tokenInFlight = this.getToken()
        .then((token) => {
          if (/[\r\n\u0000]/.test(token)) {
            throw new UnsafeInputError("Invalid CRLF sequence in bearer token");
          }
          this.cachedToken = token;
          return token;
        })
        .finally(() => {
          this.tokenInFlight = null;
        });
    }
    return this.tokenInFlight;
  }

  private subscriptionOf(subscriptionId: string | undefined): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) {
      throw new UnsafeInputError("Missing required path parameter: subscriptionId");
    }
    return resolved;
  }

  private registryBase(scope: RegistryScope): string {
    const sub = this.subscriptionOf(scope.subscriptionId);
    return `/subscriptions/${encodeSegment(sub)}/resourceGroups/${encodeSegment(
      scope.resourceGroupName
    )}/providers/Microsoft.ContainerRegistry/registries/${encodeSegment(scope.registryName)}`;
  }

  /** `POST .../listBuildSourceUploadUrl` - get the upload location for build sources. */
  async registriesGetBuildSourceUploadUrl(
    scope: RegistryScope,
    options: RequestOptions = {}
  ): Promise<SourceUploadDefinition> {
    return this.request<SourceUploadDefinition>(
      "POST",
      `${this.registryBase(scope)}/listBuildSourceUploadUrl`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../runs` - list all runs of a registry. */
  async runsList(params: RunsListParams, options: RequestOptions = {}): Promise<RunListResult> {
    return this.request<RunListResult>(
      "GET",
      `${this.registryBase(params)}/runs`,
      { $filter: params.filter, $top: params.top },
      undefined,
      options
    );
  }

  /** `GET .../runs/{runId}` - get one run. */
  async runsGet(scope: RegistryScope, runId: string, options: RequestOptions = {}): Promise<Run> {
    return this.request<Run>(
      "GET",
      `${this.registryBase(scope)}/runs/${encodeSegment(runId)}`,
      {},
      undefined,
      options
    );
  }

  /** `PATCH .../runs/{runId}` - patch the run properties. */
  async runsUpdate(
    scope: RegistryScope,
    runId: string,
    body: RunUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Run> {
    return this.request<Run>(
      "PATCH",
      `${this.registryBase(scope)}/runs/${encodeSegment(runId)}`,
      {},
      body,
      options
    );
  }

  /** `POST .../runs/{runId}/cancel` - cancel an existing run. */
  async runsCancel(scope: RegistryScope, runId: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${this.registryBase(scope)}/runs/${encodeSegment(runId)}/cancel`,
      {},
      undefined,
      options
    );
  }

  /** `POST .../runs/{runId}/listLogSasUrl` - get a link to download the run logs. */
  async runsGetLogSasUrl(scope: RegistryScope, runId: string, options: RequestOptions = {}): Promise<RunGetLogResult> {
    return this.request<RunGetLogResult>(
      "POST",
      `${this.registryBase(scope)}/runs/${encodeSegment(runId)}/listLogSasUrl`,
      {},
      undefined,
      options
    );
  }

  /** `POST .../scheduleRun` - schedule a new run and add it to the run queue. */
  async registriesScheduleRun(scope: RegistryScope, body: RunRequest, options: RequestOptions = {}): Promise<Run> {
    return this.request<Run>("POST", `${this.registryBase(scope)}/scheduleRun`, {}, body, options);
  }

  /** `GET .../taskRuns` - list all task runs of a registry. */
  async taskRunsList(scope: RegistryScope, options: RequestOptions = {}): Promise<TaskRunListResult> {
    return this.request<TaskRunListResult>(
      "GET",
      `${this.registryBase(scope)}/taskRuns`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../taskRuns/{taskRunName}` - delete a task run. */
  async taskRunsDelete(scope: RegistryScope, taskRunName: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${this.registryBase(scope)}/taskRuns/${encodeSegment(taskRunName)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../taskRuns/{taskRunName}` - get one task run. */
  async taskRunsGet(scope: RegistryScope, taskRunName: string, options: RequestOptions = {}): Promise<TaskRun> {
    return this.request<TaskRun>(
      "GET",
      `${this.registryBase(scope)}/taskRuns/${encodeSegment(taskRunName)}`,
      {},
      undefined,
      options
    );
  }

  /** `PATCH .../taskRuns/{taskRunName}` - update a task run. */
  async taskRunsUpdate(
    scope: RegistryScope,
    taskRunName: string,
    body: TaskRunUpdateParameters,
    options: RequestOptions = {}
  ): Promise<TaskRun> {
    return this.request<TaskRun>(
      "PATCH",
      `${this.registryBase(scope)}/taskRuns/${encodeSegment(taskRunName)}`,
      {},
      body,
      options
    );
  }

  /** `PUT .../taskRuns/{taskRunName}` - create a task run. */
  async taskRunsCreate(
    scope: RegistryScope,
    taskRunName: string,
    body: TaskRun,
    options: RequestOptions = {}
  ): Promise<TaskRun> {
    return this.request<TaskRun>(
      "PUT",
      `${this.registryBase(scope)}/taskRuns/${encodeSegment(taskRunName)}`,
      {},
      body,
      options
    );
  }

  /** `GET .../tasks` - list all tasks of a registry. */
  async tasksList(scope: RegistryScope, options: RequestOptions = {}): Promise<TaskListResult> {
    return this.request<TaskListResult>(
      "GET",
      `${this.registryBase(scope)}/tasks`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../tasks/{taskName}` - delete a task. */
  async tasksDelete(scope: RegistryScope, taskName: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${this.registryBase(scope)}/tasks/${encodeSegment(taskName)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../tasks/{taskName}` - get one task. */
  async tasksGet(scope: RegistryScope, taskName: string, options: RequestOptions = {}): Promise<Task> {
    return this.request<Task>(
      "GET",
      `${this.registryBase(scope)}/tasks/${encodeSegment(taskName)}`,
      {},
      undefined,
      options
    );
  }

  /** `PATCH .../tasks/{taskName}` - update a task. */
  async tasksUpdate(
    scope: RegistryScope,
    taskName: string,
    body: TaskUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Task> {
    return this.request<Task>(
      "PATCH",
      `${this.registryBase(scope)}/tasks/${encodeSegment(taskName)}`,
      {},
      body,
      options
    );
  }

  /** `PUT .../tasks/{taskName}` - create a task. */
  async tasksCreate(
    scope: RegistryScope,
    taskName: string,
    body: Task,
    options: RequestOptions = {}
  ): Promise<Task> {
    return this.request<Task>(
      "PUT",
      `${this.registryBase(scope)}/tasks/${encodeSegment(taskName)}`,
      {},
      body,
      options
    );
  }

  /** `POST .../tasks/{taskName}/listDetails` - get a task including all secrets. */
  async tasksGetDetails(scope: RegistryScope, taskName: string, options: RequestOptions = {}): Promise<Task> {
    return this.request<Task>(
      "POST",
      `${this.registryBase(scope)}/tasks/${encodeSegment(taskName)}/listDetails`,
      {},
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    const token = await this.authToken();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      if (options.signal?.aborted) {
        controller.abort();
      }
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          const [name, clean] = sanitizeHeader(key, value);
          headers.set(name, clean);
        }
        headers.set("Accept", "application/json");
        if (token) {
          headers.set("Authorization", `Bearer ${token}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          const serialized = JSON.stringify(assertNoPrototypePollution(body));
          if (serialized.length > MAX_PAYLOAD_CHARS) {
            throw new UnsafeInputError("Request payload too large");
          }
          headers.set("Content-Type", "application/json");
          payload = serialized;
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${redactSecrets(path)}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || error instanceof UnsafeInputError) {
          throw error;
        }
        lastError = error;
        const callerAborted = options.signal?.aborted === true;
        if (callerAborted || isAbortError(error) && callerAborted) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${redactSecrets(path)}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
