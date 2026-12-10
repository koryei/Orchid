/**
 * Zero-dependency TypeScript SDK for the AWS IoT Greengrass V2 API
 * (2020-11-30), generated from
 * `specs/valid/apisguru-apis-amazonaws.com-greengrassv2-2020-11-30-openapi.json`.
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation declared by the OpenAPI document is
 * available both as a typed method and through {@link SDK_ENDPOINTS}.
 */
import { appendQuery, pathSegment, resolveSameOrigin, type QueryValue } from "./url";

/** Loose JSON object shape. */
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

/** Configuration for {@link GreengrassV2Client}. */
export interface GreengrassV2ClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class GreengrassV2ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "GreengrassV2ApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://greengrass.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Map of tag keys to tag values. */
export type TagMap = Record<string, string>;
/** Opaque pagination token. */
export type NextTokenString = string;
/** ARN of an IoT thing or thing group. */
export type TargetARN = string;
/** ARN of an IoT thing group. */
export type ThingGroupARN = string;
/** ARN of an IoT job. */
export type IoTJobARN = string;
/** ARN of a Greengrass component version. */
export type ComponentVersionARN = string;
/** ARN of a Greengrass component. */
export type ComponentARN = string;
/** ARN of any taggable Greengrass resource. */
export type GenericV2ARN = string;

export type DeploymentStatus = "ACTIVE" | "COMPLETED" | "CANCELED" | "FAILED" | "INACTIVE";
export type DeploymentHistoryFilter = "ALL" | "LATEST_ONLY";
export type RecipeOutputFormat = "JSON" | "YAML";
export type ComponentVisibilityScope = "PRIVATE" | "PUBLIC";
export type CoreDeviceStatus = "HEALTHY" | "UNHEALTHY";
export type InstalledComponentTopologyFilter = "ALL" | "ROOT";
export type InstalledComponentLifecycleState =
  | "NEW"
  | "INSTALLED"
  | "STARTING"
  | "RUNNING"
  | "STOPPING"
  | "ERRORED"
  | "BROKEN"
  | "FINISHED";
export type EffectiveDeploymentExecutionStatus =
  | "IN_PROGRESS"
  | "QUEUED"
  | "FAILED"
  | "COMPLETED"
  | "TIMED_OUT"
  | "CANCELED"
  | "REJECTED"
  | "SUCCEEDED";
export type LambdaIsolationMode = "GreengrassContainer" | "NoContainer";
export type LambdaFilesystemPermission = "ro" | "rw";
export type LambdaInputPayloadEncodingType = "json" | "binary";
export type LambdaEventSourceType = "PUB_SUB" | "IOT_CORE";
export type ComponentDependencyType = "HARD" | "SOFT";
export type DeploymentFailureHandlingPolicy = "ROLLBACK" | "DO_NOTHING";
export type DeploymentComponentUpdatePolicyAction = "NOTIFY_COMPONENTS" | "SKIP_NOTIFY_COMPONENTS";
export type VendorGuidance = "ACTIVE" | "DISCONTINUED" | "DELETED";
export type CloudComponentState = "REQUESTED" | "INITIATED" | "DEPLOYABLE" | "FAILED" | "DEPRECATED";
export type IoTJobExecutionFailureType = "FAILED" | "REJECTED" | "TIMED_OUT" | "ALL";
export type IoTJobAbortAction = "CANCEL";

/** Timestamp rendered as an ISO 8601 string. */
export type Timestamp = string;

/** A platform that a component version supports. */
export interface ComponentPlatform {
  name?: string;
  attributes?: Record<string, string>;
}

/** Status of a component version in the cloud. */
export interface CloudComponentStatus {
  componentState?: CloudComponentState;
  message?: string;
  errors?: Record<string, string>;
  vendorGuidance?: VendorGuidance;
  vendorGuidanceMessage?: string;
}

/** Latest published version of a component. */
export interface ComponentLatestVersion {
  arn?: ComponentVersionARN;
  componentVersion?: string;
  creationTimestamp?: Timestamp;
  description?: string;
  publisher?: string;
  platforms?: ComponentPlatform[];
}

/** Summary of one component. */
export interface Component {
  arn?: ComponentARN;
  componentName?: string;
  latestVersion?: ComponentLatestVersion;
}

/** Summary of one component version. */
export interface ComponentVersionListItem {
  componentName?: string;
  componentVersion?: string;
  arn?: string;
}

/** Summary of one deployment. */
export interface Deployment {
  targetArn?: TargetARN;
  revisionId?: string;
  deploymentId?: string;
  deploymentName?: string;
  creationTimestamp?: Timestamp;
  deploymentStatus?: DeploymentStatus;
  isLatestForTarget?: boolean;
  parentTargetArn?: ThingGroupARN;
}

/** Summary of one core device. */
export interface CoreDevice {
  coreDeviceThingName?: string;
  status?: CoreDeviceStatus;
  lastStatusUpdateTimestamp?: Timestamp;
}

/** One deployment job that a core device received. */
export interface EffectiveDeployment {
  deploymentId: string;
  deploymentName: string;
  iotJobId?: string;
  iotJobArn?: IoTJobARN;
  description?: string;
  targetArn: TargetARN;
  coreDeviceExecutionStatus: EffectiveDeploymentExecutionStatus;
  reason?: string;
  creationTimestamp: Timestamp;
  modifiedTimestamp: Timestamp;
  statusDetails?: {
    errorStack?: string[];
    errorTypes?: string[];
  };
}

/** One installed component on a core device. */
export interface InstalledComponent {
  componentName?: string;
  componentVersion?: string;
  lifecycleState?: InstalledComponentLifecycleState;
  lifecycleStateDetails?: string;
  isRoot?: boolean;
  lastStatusChangeTimestamp?: Timestamp;
  lastReportedTimestamp?: Timestamp;
  lastInstallationSource?: string;
  lifecycleStatusCodes?: string[];
}

/** One client device associated with a core device. */
export interface AssociatedClientDevice {
  thingName?: string;
  associationTimestamp?: Timestamp;
}

/** Connectivity endpoint of a core device. */
export interface ConnectivityInfo {
  id?: string;
  hostAddress?: string;
  portNumber?: number;
  metadata?: string;
}

/** Error entry returned by the batch associate operation. */
export interface AssociateClientDeviceWithCoreDeviceErrorEntry {
  thingName?: string;
  code?: string;
  message?: string;
}

/** Error entry returned by the batch disassociate operation. */
export interface DisassociateClientDeviceFromCoreDeviceErrorEntry {
  thingName?: string;
  code?: string;
  message?: string;
}

/** Request entry for associating a client device. */
export interface AssociateClientDeviceWithCoreDeviceEntry {
  thingName: string;
}

/** Request entry for disassociating a client device. */
export interface DisassociateClientDeviceFromCoreDeviceEntry {
  thingName: string;
}

/** Version requirement of one component dependency. */
export interface ComponentDependencyRequirement {
  versionRequirement?: string;
  dependencyType?: ComponentDependencyType;
}

/** Configuration update for one deployed component. */
export interface ComponentConfigurationUpdate {
  merge?: string;
  reset?: string[];
}

/** System resource limits applied to a component process. */
export interface SystemResourceLimits {
  memory?: number;
  cpus?: number;
}

/** User and resource limits used to run a component. */
export interface ComponentRunWith {
  posixUser?: string;
  systemResourceLimits?: SystemResourceLimits;
  windowsUser?: string;
}

/** Deployment specification of one component. */
export interface ComponentDeploymentSpecification {
  componentVersion?: string;
  configurationUpdate?: ComponentConfigurationUpdate;
  runWith?: ComponentRunWith;
}

/** Lambda execution parameters. */
export interface LambdaExecutionParameters {
  eventSources?: Array<{ topic?: string; type?: LambdaEventSourceType }>;
  maxQueueSize?: number;
  maxInstancesCount?: number;
  maxIdleTimeInSeconds?: number;
  timeoutInSeconds?: number;
  statusTimeoutInSeconds?: number;
  pinned?: boolean;
  inputPayloadEncodingType?: LambdaInputPayloadEncodingType;
  execArgs?: string[];
  environmentVariables?: Record<string, string>;
  linuxProcessParams?: {
    isolationMode?: LambdaIsolationMode;
    containerParams?: {
      memorySizeInKB?: number;
      mountROSysfs?: boolean;
      volumes?: Array<{
        sourcePath?: string;
        destinationPath?: string;
        permission?: LambdaFilesystemPermission;
        addGroupOwner?: boolean;
      }>;
      devices?: Array<{
        path?: string;
        permission?: LambdaFilesystemPermission;
        addGroupOwner?: boolean;
      }>;
    };
  };
}

/** Source of a Lambda function used to create a component version. */
export interface LambdaFunctionRecipeSource {
  lambdaArn: string;
  componentName?: string;
  componentVersion?: string;
  componentPlatforms?: ComponentPlatform[];
  componentDependencies?: Record<string, ComponentDependencyRequirement>;
  componentLambdaParameters?: LambdaExecutionParameters;
}

/** Rollout configuration of an IoT job. */
export interface IoTJobExecutionsRolloutConfig {
  exponentialRate?: {
    baseRatePerMinute?: number;
    incrementFactor?: number;
    rateIncreaseCriteria?: {
      numberOfNotifiedThings?: number;
      numberOfSucceededThings?: number;
    };
  };
  maximumPerMinute?: number;
}

/** Abort criteria of an IoT job. */
export interface IoTJobAbortCriteria {
  failureType?: IoTJobExecutionFailureType;
  action?: IoTJobAbortAction;
  thresholdPercentage?: number;
  minNumberOfExecutedThings?: number;
}

/** Abort configuration of an IoT job. */
export interface IoTJobAbortConfig {
  criteriaList: IoTJobAbortCriteria[];
}

/** Timeout configuration of an IoT job. */
export interface IoTJobTimeoutConfig {
  inProgressTimeoutInMinutes?: number;
}

/** IoT job configuration of a deployment. */
export interface DeploymentIoTJobConfiguration {
  jobExecutionsRolloutConfig?: IoTJobExecutionsRolloutConfig;
  abortConfig?: IoTJobAbortConfig;
  timeoutConfig?: IoTJobTimeoutConfig;
}

/** Component update policy of a deployment. */
export interface DeploymentComponentUpdatePolicy {
  timeoutInSeconds?: number;
  action?: DeploymentComponentUpdatePolicyAction;
}

/** Configuration validation policy of a deployment. */
export interface DeploymentConfigurationValidationPolicy {
  timeoutInSeconds?: number;
}

/** Policies of a deployment. */
export interface DeploymentPolicies {
  failureHandlingPolicy?: DeploymentFailureHandlingPolicy;
  componentUpdatePolicy?: DeploymentComponentUpdatePolicy;
  configurationValidationPolicy?: DeploymentConfigurationValidationPolicy;
}

export interface AssociateServiceRoleToAccountRequest {
  RoleArn: string;
}

export interface AssociateServiceRoleToAccountResponse {
  associatedAt?: string;
}

export interface DisassociateServiceRoleFromAccountResponse {
  disassociatedAt?: string;
}

export interface GetServiceRoleForAccountResponse {
  associatedAt?: string;
  roleArn?: string;
}

export interface BatchAssociateClientDeviceWithCoreDeviceRequest {
  coreDeviceThingName: string;
  entries: AssociateClientDeviceWithCoreDeviceEntry[];
}

export interface BatchAssociateClientDeviceWithCoreDeviceResponse {
  errorEntries?: AssociateClientDeviceWithCoreDeviceErrorEntry[];
}

export interface BatchDisassociateClientDeviceFromCoreDeviceRequest {
  coreDeviceThingName: string;
  entries: DisassociateClientDeviceFromCoreDeviceEntry[];
}

export interface BatchDisassociateClientDeviceFromCoreDeviceResponse {
  errorEntries?: DisassociateClientDeviceFromCoreDeviceErrorEntry[];
}

export interface CancelDeploymentRequest {
  deploymentId: string;
}

export interface CancelDeploymentResponse {
  message?: string;
}

export interface CreateComponentVersionRequest {
  inlineRecipe?: string;
  lambdaFunction?: LambdaFunctionRecipeSource;
  tags?: TagMap;
  clientToken?: string;
}

export interface CreateComponentVersionResponse {
  arn?: ComponentVersionARN;
  componentName?: string;
  componentVersion?: string;
  creationTimestamp?: Timestamp;
  status?: CloudComponentStatus;
}

export interface CreateDeploymentRequest {
  targetArn: TargetARN;
  deploymentName?: string;
  components?: Record<string, ComponentDeploymentSpecification>;
  iotJobConfiguration?: DeploymentIoTJobConfiguration;
  deploymentPolicies?: DeploymentPolicies;
  parentTargetArn?: ThingGroupARN;
  tags?: TagMap;
  clientToken?: string;
}

export interface CreateDeploymentResponse {
  deploymentId?: string;
  iotJobId?: string;
  iotJobArn?: IoTJobARN;
}

export interface ListDeploymentsRequest {
  targetArn?: TargetARN;
  historyFilter?: DeploymentHistoryFilter;
  parentTargetArn?: ThingGroupARN;
  maxResults?: number;
  nextToken?: NextTokenString;
}

export interface ListDeploymentsResponse {
  deployments?: Deployment[];
  nextToken?: NextTokenString;
}

export interface DeleteComponentRequest {
  arn: ComponentARN;
}

export interface GetComponentRequest {
  arn: ComponentARN;
  recipeOutputFormat?: RecipeOutputFormat;
}

export interface GetComponentResponse {
  recipeOutputFormat?: RecipeOutputFormat;
  recipe?: string;
  tags?: TagMap;
}

export interface DeleteCoreDeviceRequest {
  coreDeviceThingName: string;
}

export interface GetCoreDeviceRequest {
  coreDeviceThingName: string;
}

export interface GetCoreDeviceResponse {
  coreDeviceThingName?: string;
  coreVersion?: string;
  platform?: string;
  architecture?: string;
  status?: CoreDeviceStatus;
  lastStatusUpdateTimestamp?: Timestamp;
  tags?: TagMap;
}

export interface DeleteDeploymentRequest {
  deploymentId: string;
}

export interface GetDeploymentRequest {
  deploymentId: string;
}

export interface GetDeploymentResponse {
  targetArn?: TargetARN;
  revisionId?: string;
  deploymentId?: string;
  deploymentName?: string;
  deploymentStatus?: DeploymentStatus;
  iotJobId?: string;
  iotJobArn?: IoTJobARN;
  components?: Record<string, ComponentDeploymentSpecification>;
  deploymentPolicies?: DeploymentPolicies;
  iotJobConfiguration?: DeploymentIoTJobConfiguration;
  creationTimestamp?: Timestamp;
  isLatestForTarget?: boolean;
  parentTargetArn?: ThingGroupARN;
  tags?: TagMap;
}

export interface DescribeComponentRequest {
  arn: ComponentARN;
}

export interface DescribeComponentResponse {
  arn?: ComponentVersionARN;
  componentName?: string;
  componentVersion?: string;
  creationTimestamp?: Timestamp;
  publisher?: string;
  description?: string;
  status?: CloudComponentStatus;
  platforms?: ComponentPlatform[];
  tags?: TagMap;
}

export interface GetComponentVersionArtifactRequest {
  arn: ComponentARN;
  artifactName: string;
}

export interface GetComponentVersionArtifactResponse {
  preSignedUrl?: string;
}

export interface GetConnectivityInfoRequest {
  thingName: string;
}

export interface GetConnectivityInfoResponse {
  connectivityInfo?: ConnectivityInfo[];
  message?: string;
}

export interface UpdateConnectivityInfoRequest {
  thingName: string;
  ConnectivityInfo: ConnectivityInfo[];
}

export interface UpdateConnectivityInfoResponse {
  version?: string;
  message?: string;
}

export interface ListClientDevicesAssociatedWithCoreDeviceRequest {
  coreDeviceThingName: string;
  maxResults?: number;
  nextToken?: NextTokenString;
}

export interface ListClientDevicesAssociatedWithCoreDeviceResponse {
  associatedClientDevices?: AssociatedClientDevice[];
  nextToken?: NextTokenString;
}

export interface ListComponentVersionsRequest {
  arn: ComponentARN;
  maxResults?: number;
  nextToken?: NextTokenString;
}

export interface ListComponentVersionsResponse {
  componentVersions?: ComponentVersionListItem[];
  nextToken?: NextTokenString;
}

export interface ListComponentsRequest {
  scope?: ComponentVisibilityScope;
  maxResults?: number;
  nextToken?: NextTokenString;
}

export interface ListComponentsResponse {
  components?: Component[];
  nextToken?: NextTokenString;
}

export interface ListCoreDevicesRequest {
  thingGroupArn?: ThingGroupARN;
  status?: CoreDeviceStatus;
  maxResults?: number;
  nextToken?: NextTokenString;
}

export interface ListCoreDevicesResponse {
  coreDevices?: CoreDevice[];
  nextToken?: NextTokenString;
}

export interface ListEffectiveDeploymentsRequest {
  coreDeviceThingName: string;
  maxResults?: number;
  nextToken?: NextTokenString;
}

export interface ListEffectiveDeploymentsResponse {
  effectiveDeployments?: EffectiveDeployment[];
  nextToken?: NextTokenString;
}

export interface ListInstalledComponentsRequest {
  coreDeviceThingName: string;
  maxResults?: number;
  nextToken?: NextTokenString;
  topologyFilter?: InstalledComponentTopologyFilter;
}

export interface ListInstalledComponentsResponse {
  installedComponents?: InstalledComponent[];
  nextToken?: NextTokenString;
}

export interface ListTagsForResourceRequest {
  resourceArn: GenericV2ARN;
}

export interface ListTagsForResourceResponse {
  tags?: TagMap;
}

export interface TagResourceRequest {
  resourceArn: GenericV2ARN;
  tags: TagMap;
}

export type TagResourceResponse = JsonObject;

export interface UntagResourceRequest {
  resourceArn: GenericV2ARN;
  tagKeys: string[];
}

export type UntagResourceResponse = JsonObject;

export interface ResolveComponentCandidatesRequest {
  platform?: ComponentPlatform;
  componentCandidates?: Array<{
    componentName?: string;
    componentVersion?: string;
    versionRequirements?: Record<string, string>;
  }>;
}

export interface ResolvedComponentVersion {
  arn?: ComponentVersionARN;
  componentName?: string;
  componentVersion?: string;
  recipe?: string;
  vendorGuidance?: VendorGuidance;
  message?: string;
}

export interface ResolveComponentCandidatesResponse {
  resolvedComponentVersions?: ResolvedComponentVersion[];
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "PUT", path: "/greengrass/servicerole", operationId: "AssociateServiceRoleToAccount" },
  {
    method: "DELETE",
    path: "/greengrass/servicerole",
    operationId: "DisassociateServiceRoleFromAccount",
  },
  { method: "GET", path: "/greengrass/servicerole", operationId: "GetServiceRoleForAccount" },
  {
    method: "POST",
    path: "/greengrass/v2/coreDevices/{coreDeviceThingName}/associateClientDevices",
    operationId: "BatchAssociateClientDeviceWithCoreDevice",
  },
  {
    method: "POST",
    path: "/greengrass/v2/coreDevices/{coreDeviceThingName}/disassociateClientDevices",
    operationId: "BatchDisassociateClientDeviceFromCoreDevice",
  },
  {
    method: "POST",
    path: "/greengrass/v2/deployments/{deploymentId}/cancel",
    operationId: "CancelDeployment",
  },
  {
    method: "POST",
    path: "/greengrass/v2/createComponentVersion",
    operationId: "CreateComponentVersion",
  },
  { method: "POST", path: "/greengrass/v2/deployments", operationId: "CreateDeployment" },
  { method: "GET", path: "/greengrass/v2/deployments", operationId: "ListDeployments" },
  {
    method: "DELETE",
    path: "/greengrass/v2/components/{arn}",
    operationId: "DeleteComponent",
  },
  { method: "GET", path: "/greengrass/v2/components/{arn}", operationId: "GetComponent" },
  {
    method: "DELETE",
    path: "/greengrass/v2/coreDevices/{coreDeviceThingName}",
    operationId: "DeleteCoreDevice",
  },
  {
    method: "GET",
    path: "/greengrass/v2/coreDevices/{coreDeviceThingName}",
    operationId: "GetCoreDevice",
  },
  {
    method: "DELETE",
    path: "/greengrass/v2/deployments/{deploymentId}",
    operationId: "DeleteDeployment",
  },
  {
    method: "GET",
    path: "/greengrass/v2/deployments/{deploymentId}",
    operationId: "GetDeployment",
  },
  {
    method: "GET",
    path: "/greengrass/v2/components/{arn}/metadata",
    operationId: "DescribeComponent",
  },
  {
    method: "GET",
    path: "/greengrass/v2/components/{arn}/artifacts/{artifactName}",
    operationId: "GetComponentVersionArtifact",
  },
  {
    method: "GET",
    path: "/greengrass/things/{thingName}/connectivityInfo",
    operationId: "GetConnectivityInfo",
  },
  {
    method: "PUT",
    path: "/greengrass/things/{thingName}/connectivityInfo",
    operationId: "UpdateConnectivityInfo",
  },
  {
    method: "GET",
    path: "/greengrass/v2/coreDevices/{coreDeviceThingName}/associatedClientDevices",
    operationId: "ListClientDevicesAssociatedWithCoreDevice",
  },
  {
    method: "GET",
    path: "/greengrass/v2/components/{arn}/versions",
    operationId: "ListComponentVersions",
  },
  { method: "GET", path: "/greengrass/v2/components", operationId: "ListComponents" },
  { method: "GET", path: "/greengrass/v2/coreDevices", operationId: "ListCoreDevices" },
  {
    method: "GET",
    path: "/greengrass/v2/coreDevices/{coreDeviceThingName}/effectiveDeployments",
    operationId: "ListEffectiveDeployments",
  },
  {
    method: "GET",
    path: "/greengrass/v2/coreDevices/{coreDeviceThingName}/installedComponents",
    operationId: "ListInstalledComponents",
  },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  {
    method: "POST",
    path: "/greengrass/v2/resolveComponentCandidates",
    operationId: "ResolveComponentCandidates",
  },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Init values shared by the internal request helper. */
interface CallInit {
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return {};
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

function fillPath(template: string, values: Record<string, string>): string {
  const withoutFragment = template.split("#")[0] ?? template;
  return withoutFragment.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return pathSegment(value);
  });
}

/**
 * Client for the AWS IoT Greengrass V2 API.
 *
 * Transport concerns (timeouts, abort signals, retries with backoff) live in a
 * single helper so each endpoint method stays a thin, typed wrapper.
 */
export class GreengrassV2Client {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: GreengrassV2ClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://greengrass.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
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

  /** Performs one raw request against an endpoint path. */
  async send<T>(
    operationId: string,
    path: string,
    method: string,
    init: CallInit = {}
  ): Promise<T> {
    const url = this.buildUrl(appendQuery(path, init.query ?? {}));
    const external = init.signal ?? this.signal;
    const hasBody = init.body !== undefined;
    const payload = hasBody ? JSON.stringify(init.body) : undefined;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(init.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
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
        throw new GreengrassV2ApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof GreengrassV2ApiError) {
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

  private call<T>(
    operationId: string,
    method: string,
    template: string,
    pathValues: Record<string, string>,
    init: CallInit = {}
  ): Promise<T> {
    return this.send<T>(operationId, fillPath(template, pathValues), method, init);
  }

  /** Associates a Greengrass service role with the account in this Region. */
  associateServiceRoleToAccount(
    body: AssociateServiceRoleToAccountRequest,
    options?: RequestOptions
  ): Promise<AssociateServiceRoleToAccountResponse> {
    return this.call("AssociateServiceRoleToAccount", "PUT", "/greengrass/servicerole", {}, {
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Disassociates the Greengrass service role from the account in this Region. */
  disassociateServiceRoleFromAccount(
    options?: RequestOptions
  ): Promise<DisassociateServiceRoleFromAccountResponse> {
    return this.call(
      "DisassociateServiceRoleFromAccount",
      "DELETE",
      "/greengrass/servicerole",
      {},
      { headers: options?.headers, signal: options?.signal }
    );
  }

  /** Gets the service role associated with Greengrass for this account. */
  getServiceRoleForAccount(options?: RequestOptions): Promise<GetServiceRoleForAccountResponse> {
    return this.call("GetServiceRoleForAccount", "GET", "/greengrass/servicerole", {}, {
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Associates client devices with a core device for cloud discovery. */
  batchAssociateClientDeviceWithCoreDevice(
    params: BatchAssociateClientDeviceWithCoreDeviceRequest,
    options?: RequestOptions
  ): Promise<BatchAssociateClientDeviceWithCoreDeviceResponse> {
    return this.call(
      "BatchAssociateClientDeviceWithCoreDevice",
      "POST",
      "/greengrass/v2/coreDevices/{coreDeviceThingName}/associateClientDevices",
      { coreDeviceThingName: params.coreDeviceThingName },
      { body: { entries: params.entries }, headers: options?.headers, signal: options?.signal }
    );
  }

  /** Disassociates client devices from a core device. */
  batchDisassociateClientDeviceFromCoreDevice(
    params: BatchDisassociateClientDeviceFromCoreDeviceRequest,
    options?: RequestOptions
  ): Promise<BatchDisassociateClientDeviceFromCoreDeviceResponse> {
    return this.call(
      "BatchDisassociateClientDeviceFromCoreDevice",
      "POST",
      "/greengrass/v2/coreDevices/{coreDeviceThingName}/disassociateClientDevices",
      { coreDeviceThingName: params.coreDeviceThingName },
      { body: { entries: params.entries }, headers: options?.headers, signal: options?.signal }
    );
  }

  /** Cancels a deployment that devices have not yet received. */
  cancelDeployment(
    params: CancelDeploymentRequest,
    options?: RequestOptions
  ): Promise<CancelDeploymentResponse> {
    return this.call(
      "CancelDeployment",
      "POST",
      "/greengrass/v2/deployments/{deploymentId}/cancel",
      { deploymentId: params.deploymentId },
      { headers: options?.headers, signal: options?.signal }
    );
  }

  /** Creates a component version from a recipe or a Lambda function. */
  createComponentVersion(
    body: CreateComponentVersionRequest,
    options?: RequestOptions
  ): Promise<CreateComponentVersionResponse> {
    return this.call(
      "CreateComponentVersion",
      "POST",
      "/greengrass/v2/createComponentVersion",
      {},
      { body, headers: options?.headers, signal: options?.signal }
    );
  }

  /** Creates or replaces the continuous deployment of a target. */
  createDeployment(
    body: CreateDeploymentRequest,
    options?: RequestOptions
  ): Promise<CreateDeploymentResponse> {
    return this.call("CreateDeployment", "POST", "/greengrass/v2/deployments", {}, {
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Retrieves a paginated list of deployments. */
  listDeployments(
    params: ListDeploymentsRequest = {},
    options?: RequestOptions
  ): Promise<ListDeploymentsResponse> {
    return this.call("ListDeployments", "GET", "/greengrass/v2/deployments", {}, {
      query: {
        targetArn: params.targetArn,
        historyFilter: params.historyFilter,
        parentTargetArn: params.parentTargetArn,
        maxResults: params.maxResults,
        nextToken: params.nextToken,
      },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Deletes a component version and its artifacts. */
  deleteComponent(
    params: DeleteComponentRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DeleteComponent", "DELETE", "/greengrass/v2/components/{arn}", {
      arn: params.arn,
    }, { headers: options?.headers, signal: options?.signal });
  }

  /** Gets the recipe of a component version. */
  getComponent(
    params: GetComponentRequest,
    options?: RequestOptions
  ): Promise<GetComponentResponse> {
    return this.call("GetComponent", "GET", "/greengrass/v2/components/{arn}", {
      arn: params.arn,
    }, {
      query: { recipeOutputFormat: params.recipeOutputFormat },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Removes a core device from the list of core devices. */
  deleteCoreDevice(
    params: DeleteCoreDeviceRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call(
      "DeleteCoreDevice",
      "DELETE",
      "/greengrass/v2/coreDevices/{coreDeviceThingName}",
      { coreDeviceThingName: params.coreDeviceThingName },
      { headers: options?.headers, signal: options?.signal }
    );
  }

  /** Retrieves metadata for a core device. */
  getCoreDevice(
    params: GetCoreDeviceRequest,
    options?: RequestOptions
  ): Promise<GetCoreDeviceResponse> {
    return this.call(
      "GetCoreDevice",
      "GET",
      "/greengrass/v2/coreDevices/{coreDeviceThingName}",
      { coreDeviceThingName: params.coreDeviceThingName },
      { headers: options?.headers, signal: options?.signal }
    );
  }

  /** Deletes a deployment. */
  deleteDeployment(
    params: DeleteDeploymentRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call(
      "DeleteDeployment",
      "DELETE",
      "/greengrass/v2/deployments/{deploymentId}",
      { deploymentId: params.deploymentId },
      { headers: options?.headers, signal: options?.signal }
    );
  }

  /** Gets a deployment. */
  getDeployment(
    params: GetDeploymentRequest,
    options?: RequestOptions
  ): Promise<GetDeploymentResponse> {
    return this.call(
      "GetDeployment",
      "GET",
      "/greengrass/v2/deployments/{deploymentId}",
      { deploymentId: params.deploymentId },
      { headers: options?.headers, signal: options?.signal }
    );
  }

  /** Retrieves metadata for a component version. */
  describeComponent(
    params: DescribeComponentRequest,
    options?: RequestOptions
  ): Promise<DescribeComponentResponse> {
    return this.call(
      "DescribeComponent",
      "GET",
      "/greengrass/v2/components/{arn}/metadata",
      { arn: params.arn },
      { headers: options?.headers, signal: options?.signal }
    );
  }

  /** Gets a pre-signed URL to download a component artifact. */
  getComponentVersionArtifact(
    params: GetComponentVersionArtifactRequest,
    options?: RequestOptions
  ): Promise<GetComponentVersionArtifactResponse> {
    return this.call(
      "GetComponentVersionArtifact",
      "GET",
      "/greengrass/v2/components/{arn}/artifacts/{artifactName}",
      { arn: params.arn, artifactName: params.artifactName },
      { headers: options?.headers, signal: options?.signal }
    );
  }

  /** Retrieves connectivity information for a core device. */
  getConnectivityInfo(
    params: GetConnectivityInfoRequest,
    options?: RequestOptions
  ): Promise<GetConnectivityInfoResponse> {
    return this.call(
      "GetConnectivityInfo",
      "GET",
      "/greengrass/things/{thingName}/connectivityInfo",
      { thingName: params.thingName },
      { headers: options?.headers, signal: options?.signal }
    );
  }

  /** Updates connectivity information for a core device. */
  updateConnectivityInfo(
    params: UpdateConnectivityInfoRequest,
    options?: RequestOptions
  ): Promise<UpdateConnectivityInfoResponse> {
    return this.call(
      "UpdateConnectivityInfo",
      "PUT",
      "/greengrass/things/{thingName}/connectivityInfo",
      { thingName: params.thingName },
      {
        body: { ConnectivityInfo: params.ConnectivityInfo },
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Lists client devices associated with a core device. */
  listClientDevicesAssociatedWithCoreDevice(
    params: ListClientDevicesAssociatedWithCoreDeviceRequest,
    options?: RequestOptions
  ): Promise<ListClientDevicesAssociatedWithCoreDeviceResponse> {
    return this.call(
      "ListClientDevicesAssociatedWithCoreDevice",
      "GET",
      "/greengrass/v2/coreDevices/{coreDeviceThingName}/associatedClientDevices",
      { coreDeviceThingName: params.coreDeviceThingName },
      {
        query: { maxResults: params.maxResults, nextToken: params.nextToken },
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Lists all versions of a component. */
  listComponentVersions(
    params: ListComponentVersionsRequest,
    options?: RequestOptions
  ): Promise<ListComponentVersionsResponse> {
    return this.call(
      "ListComponentVersions",
      "GET",
      "/greengrass/v2/components/{arn}/versions",
      { arn: params.arn },
      {
        query: { maxResults: params.maxResults, nextToken: params.nextToken },
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Lists component summaries. */
  listComponents(
    params: ListComponentsRequest = {},
    options?: RequestOptions
  ): Promise<ListComponentsResponse> {
    return this.call("ListComponents", "GET", "/greengrass/v2/components", {}, {
      query: {
        scope: params.scope,
        maxResults: params.maxResults,
        nextToken: params.nextToken,
      },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Lists core devices. */
  listCoreDevices(
    params: ListCoreDevicesRequest = {},
    options?: RequestOptions
  ): Promise<ListCoreDevicesResponse> {
    return this.call("ListCoreDevices", "GET", "/greengrass/v2/coreDevices", {}, {
      query: {
        thingGroupArn: params.thingGroupArn,
        status: params.status,
        maxResults: params.maxResults,
        nextToken: params.nextToken,
      },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Lists deployment jobs sent to a core device. */
  listEffectiveDeployments(
    params: ListEffectiveDeploymentsRequest,
    options?: RequestOptions
  ): Promise<ListEffectiveDeploymentsResponse> {
    return this.call(
      "ListEffectiveDeployments",
      "GET",
      "/greengrass/v2/coreDevices/{coreDeviceThingName}/effectiveDeployments",
      { coreDeviceThingName: params.coreDeviceThingName },
      {
        query: { maxResults: params.maxResults, nextToken: params.nextToken },
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Lists the components installed on a core device. */
  listInstalledComponents(
    params: ListInstalledComponentsRequest,
    options?: RequestOptions
  ): Promise<ListInstalledComponentsResponse> {
    return this.call(
      "ListInstalledComponents",
      "GET",
      "/greengrass/v2/coreDevices/{coreDeviceThingName}/installedComponents",
      { coreDeviceThingName: params.coreDeviceThingName },
      {
        query: {
          maxResults: params.maxResults,
          nextToken: params.nextToken,
          topologyFilter: params.topologyFilter,
        },
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Lists the tags of a Greengrass resource. */
  listTagsForResource(
    params: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.call("ListTagsForResource", "GET", "/tags/{resourceArn}", {
      resourceArn: params.resourceArn,
    }, { headers: options?.headers, signal: options?.signal });
  }

  /** Adds tags to a Greengrass resource. */
  tagResource(
    params: TagResourceRequest,
    options?: RequestOptions
  ): Promise<TagResourceResponse> {
    return this.call("TagResource", "POST", "/tags/{resourceArn}", {
      resourceArn: params.resourceArn,
    }, {
      body: { tags: params.tags },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Resolves the components that meet the requirements of a deployment. */
  resolveComponentCandidates(
    body: ResolveComponentCandidatesRequest,
    options?: RequestOptions
  ): Promise<ResolveComponentCandidatesResponse> {
    return this.call(
      "ResolveComponentCandidates",
      "POST",
      "/greengrass/v2/resolveComponentCandidates",
      {},
      { body, headers: options?.headers, signal: options?.signal }
    );
  }

  /** Removes tags from a Greengrass resource. */
  untagResource(
    params: UntagResourceRequest,
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    return this.call("UntagResource", "DELETE", "/tags/{resourceArn}", {
      resourceArn: params.resourceArn,
    }, {
      query: { tagKeys: params.tagKeys },
      headers: options?.headers,
      signal: options?.signal,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: GreengrassV2ClientConfig = {}): GreengrassV2Client {
  return new GreengrassV2Client(config);
}
