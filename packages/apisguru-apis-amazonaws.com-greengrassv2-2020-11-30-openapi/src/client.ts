/**
 * Zero-dependency TypeScript SDK for the AWS IoT Greengrass V2 API
 * (2020-11-30), generated from
 * `specs/valid/apisguru-apis-amazonaws.com-greengrassv2-2020-11-30-openapi.json`.
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation declared by the OpenAPI document is
 * described once in the compact `ROUTES` table and exposed through
 * {@link SDK_ENDPOINTS} and one typed method per operation.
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
const RETRY_BASE_DELAY_MS = 50;
const RETRY_MAX_DELAY_MS = 2000;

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

/** One operation: `[method, path, query keys, body keys]`. */
type RouteSpec = readonly [string, string, string?, string?];

/**
 * Compact route table: the only place an operation is described.
 *
 * - `path` may carry a documentation-only `#fragment` that never goes on the wire
 * - query/body keys are space separated; `"*"` forwards the whole parameter object
 */
const ROUTES = {
  AssociateServiceRoleToAccount: ["PUT", "/greengrass/servicerole", undefined, "*"],
  DisassociateServiceRoleFromAccount: ["DELETE", "/greengrass/servicerole"],
  GetServiceRoleForAccount: ["GET", "/greengrass/servicerole"],
  BatchAssociateClientDeviceWithCoreDevice: ["POST", "/greengrass/v2/coreDevices/{coreDeviceThingName}/associateClientDevices", undefined, "entries"],
  BatchDisassociateClientDeviceFromCoreDevice: ["POST", "/greengrass/v2/coreDevices/{coreDeviceThingName}/disassociateClientDevices", undefined, "entries"],
  CancelDeployment: ["POST", "/greengrass/v2/deployments/{deploymentId}/cancel"],
  CreateComponentVersion: ["POST", "/greengrass/v2/createComponentVersion", undefined, "*"],
  CreateDeployment: ["POST", "/greengrass/v2/deployments", undefined, "*"],
  ListDeployments: ["GET", "/greengrass/v2/deployments", "targetArn historyFilter parentTargetArn maxResults nextToken"],
  DeleteComponent: ["DELETE", "/greengrass/v2/components/{arn}"],
  GetComponent: ["GET", "/greengrass/v2/components/{arn}", "recipeOutputFormat"],
  DeleteCoreDevice: ["DELETE", "/greengrass/v2/coreDevices/{coreDeviceThingName}"],
  GetCoreDevice: ["GET", "/greengrass/v2/coreDevices/{coreDeviceThingName}"],
  DeleteDeployment: ["DELETE", "/greengrass/v2/deployments/{deploymentId}"],
  GetDeployment: ["GET", "/greengrass/v2/deployments/{deploymentId}"],
  DescribeComponent: ["GET", "/greengrass/v2/components/{arn}/metadata"],
  GetComponentVersionArtifact: ["GET", "/greengrass/v2/components/{arn}/artifacts/{artifactName}"],
  GetConnectivityInfo: ["GET", "/greengrass/things/{thingName}/connectivityInfo"],
  UpdateConnectivityInfo: ["PUT", "/greengrass/things/{thingName}/connectivityInfo", undefined, "ConnectivityInfo"],
  ListClientDevicesAssociatedWithCoreDevice: ["GET", "/greengrass/v2/coreDevices/{coreDeviceThingName}/associatedClientDevices", "maxResults nextToken"],
  ListComponentVersions: ["GET", "/greengrass/v2/components/{arn}/versions", "maxResults nextToken"],
  ListComponents: ["GET", "/greengrass/v2/components", "scope maxResults nextToken"],
  ListCoreDevices: ["GET", "/greengrass/v2/coreDevices", "thingGroupArn status maxResults nextToken"],
  ListEffectiveDeployments: ["GET", "/greengrass/v2/coreDevices/{coreDeviceThingName}/effectiveDeployments", "maxResults nextToken"],
  ListInstalledComponents: ["GET", "/greengrass/v2/coreDevices/{coreDeviceThingName}/installedComponents", "maxResults nextToken topologyFilter"],
  ListTagsForResource: ["GET", "/tags/{resourceArn}"],
  TagResource: ["POST", "/tags/{resourceArn}", undefined, "tags"],
  ResolveComponentCandidates: ["POST", "/greengrass/v2/resolveComponentCandidates", undefined, "*"],
  UntagResource: ["DELETE", "/tags/{resourceArn}#tagKeys", "tagKeys"],
} satisfies Record<string, RouteSpec>;

/** Name of one operation, as declared by the OpenAPI document. */
export type OperationName = keyof typeof ROUTES;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = Object.entries(ROUTES).map(
  ([operationId, [method, path]]): EndpointSpec => ({ method, path, operationId })
);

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

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, RETRY_MAX_DELAY_MS);
  }
  return RETRY_BASE_DELAY_MS * (attempt + 1);
}

/** Copies the defined entries of `keys` (space separated) out of `values`. */
function pick(values: Record<string, unknown>, keys: string | undefined): Record<string, unknown> {
  const picked: Record<string, unknown> = {};
  for (const key of keys === undefined ? [] : keys.split(" ")) {
    if (values[key] !== undefined) {
      picked[key] = values[key];
    }
  }
  return picked;
}

/** Expands `{name}` placeholders, dropping any documentation-only fragment. */
function fillPath(template: string, values: Record<string, unknown>): string {
  return (template.split("#")[0] ?? template).replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return pathSegment(String(value));
  });
}

/**
 * Client for the AWS IoT Greengrass V2 API.
 *
 * Transport concerns (timeouts, abort signals, retries with backoff) live in a
 * single helper; every operation is one entry of `ROUTES` dispatched through
 * the compact `request` dispatcher.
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

  /** Dispatches one operation of `ROUTES` and decodes its JSON response. */
  request<T = JsonObject>(name: OperationName, params?: unknown, options?: RequestOptions): Promise<T> {
    const [method, path, queryKeys, bodyKeys] = ROUTES[name];
    const values = (params ?? {}) as Record<string, unknown>;
    return this.send(name, fillPath(path, values), method, {
      query: pick(values, queryKeys) as Record<string, QueryValue>,
      body: bodyKeys === "*" ? params : bodyKeys === undefined ? undefined : pick(values, bodyKeys),
      headers: options?.headers,
      signal: options?.signal,
    }) as Promise<T>;
  }

  /** Performs one raw request against an endpoint path. */
  async send(
    operationId: string,
    path: string,
    method: string,
    init: CallInit = {}
  ): Promise<JsonObject> {
    const url = this.buildUrl(appendQuery(path, init.query ?? {}));
    const external = init.signal ?? this.signal;
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      if (external?.aborted === true) {
        controller.abort();
      }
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
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as JsonObject;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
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
        if (external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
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
}

/** One typed signature per operation, merged into the compact dispatcher. */
export interface GreengrassV2Client {
  associateServiceRoleToAccount(body: AssociateServiceRoleToAccountRequest, options?: RequestOptions): Promise<AssociateServiceRoleToAccountResponse>;
  disassociateServiceRoleFromAccount(options?: RequestOptions): Promise<DisassociateServiceRoleFromAccountResponse>;
  getServiceRoleForAccount(options?: RequestOptions): Promise<GetServiceRoleForAccountResponse>;
  batchAssociateClientDeviceWithCoreDevice(params: BatchAssociateClientDeviceWithCoreDeviceRequest, options?: RequestOptions): Promise<BatchAssociateClientDeviceWithCoreDeviceResponse>;
  batchDisassociateClientDeviceFromCoreDevice(params: BatchDisassociateClientDeviceFromCoreDeviceRequest, options?: RequestOptions): Promise<BatchDisassociateClientDeviceFromCoreDeviceResponse>;
  cancelDeployment(params: CancelDeploymentRequest, options?: RequestOptions): Promise<CancelDeploymentResponse>;
  createComponentVersion(body: CreateComponentVersionRequest, options?: RequestOptions): Promise<CreateComponentVersionResponse>;
  createDeployment(body: CreateDeploymentRequest, options?: RequestOptions): Promise<CreateDeploymentResponse>;
  listDeployments(params?: ListDeploymentsRequest, options?: RequestOptions): Promise<ListDeploymentsResponse>;
  deleteComponent(params: DeleteComponentRequest, options?: RequestOptions): Promise<JsonObject>;
  getComponent(params: GetComponentRequest, options?: RequestOptions): Promise<GetComponentResponse>;
  deleteCoreDevice(params: DeleteCoreDeviceRequest, options?: RequestOptions): Promise<JsonObject>;
  getCoreDevice(params: GetCoreDeviceRequest, options?: RequestOptions): Promise<GetCoreDeviceResponse>;
  deleteDeployment(params: DeleteDeploymentRequest, options?: RequestOptions): Promise<JsonObject>;
  getDeployment(params: GetDeploymentRequest, options?: RequestOptions): Promise<GetDeploymentResponse>;
  describeComponent(params: DescribeComponentRequest, options?: RequestOptions): Promise<DescribeComponentResponse>;
  getComponentVersionArtifact(params: GetComponentVersionArtifactRequest, options?: RequestOptions): Promise<GetComponentVersionArtifactResponse>;
  getConnectivityInfo(params: GetConnectivityInfoRequest, options?: RequestOptions): Promise<GetConnectivityInfoResponse>;
  updateConnectivityInfo(params: UpdateConnectivityInfoRequest, options?: RequestOptions): Promise<UpdateConnectivityInfoResponse>;
  listClientDevicesAssociatedWithCoreDevice(params: ListClientDevicesAssociatedWithCoreDeviceRequest, options?: RequestOptions): Promise<ListClientDevicesAssociatedWithCoreDeviceResponse>;
  listComponentVersions(params: ListComponentVersionsRequest, options?: RequestOptions): Promise<ListComponentVersionsResponse>;
  listComponents(params?: ListComponentsRequest, options?: RequestOptions): Promise<ListComponentsResponse>;
  listCoreDevices(params?: ListCoreDevicesRequest, options?: RequestOptions): Promise<ListCoreDevicesResponse>;
  listEffectiveDeployments(params: ListEffectiveDeploymentsRequest, options?: RequestOptions): Promise<ListEffectiveDeploymentsResponse>;
  listInstalledComponents(params: ListInstalledComponentsRequest, options?: RequestOptions): Promise<ListInstalledComponentsResponse>;
  listTagsForResource(params: ListTagsForResourceRequest, options?: RequestOptions): Promise<ListTagsForResourceResponse>;
  tagResource(params: TagResourceRequest, options?: RequestOptions): Promise<TagResourceResponse>;
  resolveComponentCandidates(body: ResolveComponentCandidatesRequest, options?: RequestOptions): Promise<ResolveComponentCandidatesResponse>;
  untagResource(params: UntagResourceRequest, options?: RequestOptions): Promise<UntagResourceResponse>;
}

for (const operation of Object.keys(ROUTES) as OperationName[]) {
  Object.defineProperty(GreengrassV2Client.prototype, operation.charAt(0).toLowerCase() + operation.slice(1), {
    value(this: GreengrassV2Client, params?: unknown, options?: RequestOptions): Promise<unknown> {
      return this.request(operation, params, options);
    },
    writable: true,
    configurable: true,
  });
}

/** Creates a client with the given configuration. */
export function createClient(config: GreengrassV2ClientConfig = {}): GreengrassV2Client {
  return new GreengrassV2Client(config);
}
