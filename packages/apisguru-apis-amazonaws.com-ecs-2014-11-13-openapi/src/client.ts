/**
 * Zero-dependency TypeScript SDK for the Amazon Elastic Container Service API
 * (`apisguru-apis-amazonaws.com-ecs-2014-11-13-openapi`).
 *
 * Every operation is an AWS JSON 1.1 protocol `POST` against a target path of the
 * form `/#X-Amz-Target=AmazonEC2ContainerServiceV20141113.<OperationId>`; the
 * operation is additionally carried in the `X-Amz-Target` header.
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import {
  assertSafePath,
  assertSafeQueryValue,
  inspectPayload,
  redactError,
  sanitizeHeaders,
} from "./security";
import { SingleFlightTokenProvider } from "./auth";

const TARGET_PREFIX = "AmazonEC2ContainerServiceV20141113";

/** API version of the Amazon ECS JSON protocol. */
export const API_VERSION = "2014-11-13";

/** Every operation defined by the OpenAPI document, in document order. */
export const OPERATION_IDS = [
  "CreateCapacityProvider",
  "CreateCluster",
  "CreateService",
  "CreateTaskSet",
  "DeleteAccountSetting",
  "DeleteAttributes",
  "DeleteCapacityProvider",
  "DeleteCluster",
  "DeleteService",
  "DeleteTaskDefinitions",
  "DeleteTaskSet",
  "DeregisterContainerInstance",
  "DeregisterTaskDefinition",
  "DescribeCapacityProviders",
  "DescribeClusters",
  "DescribeContainerInstances",
  "DescribeServices",
  "DescribeTaskDefinition",
  "DescribeTaskSets",
  "DescribeTasks",
  "DiscoverPollEndpoint",
  "ExecuteCommand",
  "GetTaskProtection",
  "ListAccountSettings",
  "ListAttributes",
  "ListClusters",
  "ListContainerInstances",
  "ListServices",
  "ListServicesByNamespace",
  "ListTagsForResource",
  "ListTaskDefinitionFamilies",
  "ListTaskDefinitions",
  "ListTasks",
  "PutAccountSetting",
  "PutAccountSettingDefault",
  "PutAttributes",
  "PutClusterCapacityProviders",
  "RegisterContainerInstance",
  "RegisterTaskDefinition",
  "RunTask",
  "StartTask",
  "StopTask",
  "SubmitAttachmentStateChanges",
  "SubmitContainerStateChange",
  "SubmitTaskStateChange",
  "TagResource",
  "UntagResource",
  "UpdateCapacityProvider",
  "UpdateCluster",
  "UpdateClusterSettings",
  "UpdateContainerAgent",
  "UpdateContainerInstancesState",
  "UpdateService",
  "UpdateServicePrimaryTaskSet",
  "UpdateTaskProtection",
  "UpdateTaskSet",
] as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`,
  operationId,
}));

const RETRYABLE = new Set([429, 500, 502, 503, 504]);

/** Cap applied to a single backoff sleep. */
const MAX_BACKOFF_MS = 2_000;

const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * Parse a `Retry-After` header into milliseconds.
 *
 * The header is either a delay in seconds or an HTTP date; negative and
 * non-numeric values are ignored so a hostile server cannot make the client
 * sleep forever or spin immediately.
 */
export function parseRetryAfter(header: string | null, now = Date.now()): number {
  if (!header) {
    return 0;
  }
  const text = header.trim();
  if (/^\d+(?:\.\d+)?$/.test(text)) {
    return Math.max(0, Number(text) * 1000);
  }
  const at = Date.parse(text);
  if (Number.isNaN(at)) {
    return 0;
  }
  return Math.max(0, at - now);
}

const parse = (text: string): unknown => {
  if (!text) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

/** Error thrown for non-2xx responses. */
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

/**
 * Typed client for the Amazon ECS API.
 *
 * Every operation of the API is available both through the generic
 * {@link EcsClient.request} dispatcher and as a camel-cased convenience method
 * (see the merged interface declarations below).
 *
 * @example
 * const client = new EcsClient({ region: "eu-west-1" });
 * const { clusters } = await client.describeClusters({ clusters: ["default"] });
 */
export class EcsClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly base: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly delay: number;
  private readonly fetchFn: FetchLike;
  private readonly tokenProvider: SingleFlightTokenProvider | null;

  constructor(o: ClientOptions = {}) {
    this.region = o.region ?? "us-east-1";
    this.baseUrl = o.baseUrl ?? `https://ecs.${this.region}.amazonaws.com`;
    this.base = o.headers ?? {};
    this.timeout = o.timeoutMs ?? 15_000;
    this.retries = o.maxRetries ?? 2;
    this.delay = o.baseDelayMs ?? 50;
    this.fetchFn = o.fetch ?? globalThis.fetch;
    this.tokenProvider = o.refreshToken ? new SingleFlightTokenProvider(o.refreshToken) : null;
  }

  /** Credential provider used for single-flight session token refresh, if any. */
  get tokens(): SingleFlightTokenProvider | null {
    return this.tokenProvider;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * OpenAPI paths here carry a `#X-Amz-Target=...` marker; the fragment is
   * dropped from the request target because the operation travels in the
   * `X-Amz-Target` header. Path traversal, backslash origin-override and
   * control-character injection are rejected before the URL is built.
   */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    assertSafePath(path);
    const base = this.baseUrl.replace(/\/+$/, "");
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const url = new URL((path.split("#")[0] ?? path).replace(/^\/+/, ""), `${base}/`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        assertSafeQueryValue(key, text);
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Low-level typed dispatch for any operation in {@link SDK_ENDPOINTS}. */
  async request<TOut = Record<string, unknown>>(
    operationId: OperationId,
    body: unknown = {},
    o: RequestOptions = {},
    query?: Readonly<Record<string, QueryValue>>
  ): Promise<TOut> {
    const url = this.buildUrl(`/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`, query);
    inspectPayload(body);
    const payload = JSON.stringify(body ?? {});
    const secure = this.tokenProvider
      ? await this.tokenProvider.getToken()
      : undefined;
    const headers = sanitizeHeaders({
      ...this.base,
      ...(o.headers ?? {}),
      ...(secure === undefined ? {} : { "X-Amz-Security-Token": secure }),
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      "X-Amz-Target": `${TARGET_PREFIX}.${operationId}`,
    });

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeout);
      const forwardAbort = (): void => controller.abort();
      o.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const data = parse(await response.text());

        if (response.ok) {
          return (data ?? {}) as TOut;
        }
        if (response.status === 403 && this.tokenProvider) {
          this.tokenProvider.invalidate();
        }
        if (RETRYABLE.has(response.status) && attempt < this.retries) {
          const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
          await wait(
            retryAfter > 0
              ? Math.min(retryAfter, MAX_BACKOFF_MS)
              : this.delay * (attempt + 1)
          );
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for POST ${TARGET_PREFIX}.${operationId}`,
          response.status,
          data
        );
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.retries) {
          if (timedOut) {
            throw redactError(new Error(`Request timed out after ${this.timeout}ms`));
          }
          throw redactError(error);
        }
        await wait(this.delay * (attempt + 1));
      } finally {
        clearTimeout(timer);
        o.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/**
 * Install one camel-cased convenience method per operation.
 *
 * `maxResults`/`nextToken` are mirrored into the query string, matching how the
 * ECS JSON protocol accepts pagination.
 */
const proto = EcsClient.prototype as unknown as Record<string, unknown>;
for (const operationId of OPERATION_IDS) {
  proto[operationId.charAt(0).toLowerCase() + operationId.slice(1)] = function (
    this: EcsClient,
    input: Record<string, unknown> = {},
    o: RequestOptions = {}
  ): Promise<unknown> {
    const query: Record<string, QueryValue> = {};
    for (const key of ["maxResults", "nextToken"]) {
      const value = input[key];
      if (typeof value === "string" || typeof value === "number") {
        query[key] = value;
      }
    }
    return this.request(operationId, input, o, query);
  };
}

/** Convenience factory mirroring `new EcsClient(options)`. */
export function createClient(o: ClientOptions = {}): EcsClient {
  return new EcsClient(o);
}

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Union of all operation identifiers of the API. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A list of strings, as used for ARNs and names. */
export type StringList = readonly string[];

/** A key/value metadata pair attached to an ECS resource. */
export interface Tag {
  readonly key?: string;
  readonly value?: string;
}

/** Metadata tags applied to an ECS resource. */
export type Tags = readonly Tag[];

/** A name/value pair, used for environment variables and Docker labels. */
export interface KeyValuePair {
  readonly name?: string;
  readonly value?: string;
}

/** A failed resource operation reported alongside a successful response. */
export interface Failure {
  readonly arn?: string;
  readonly reason?: string;
  readonly detail?: string;
}

/** Failures associated with a call. */
export type Failures = readonly Failure[];

/** A resource requirement or capability of a container instance. */
export interface Resource {
  readonly name?: string;
  readonly type?: string;
  readonly doubleValue?: number;
  readonly longValue?: number;
  readonly integerValue?: number;
  readonly stringSetValue?: StringList;
}

/** Resources available on or required by a container instance. */
export type Resources = readonly Resource[];

/** A custom attribute applied to an ECS resource. */
export interface Attribute {
  readonly name: string;
  readonly value?: string;
  readonly targetType?: string;
  readonly targetId?: string;
}

/** Custom attributes applied to an ECS resource. */
export type Attributes = readonly Attribute[];

/** The version information of the ECS agent and Docker daemon. */
export interface VersionInfo {
  readonly agentVersion?: string;
  readonly agentHash?: string;
  readonly dockerVersion?: string;
}

/** A device available on a container instance (GPU). */
export interface PlatformDevice {
  readonly id?: string;
  readonly type?: string;
}

/** Devices available on a container instance. */
export type PlatformDevices = readonly PlatformDevice[];

/** A capacity provider strategy item: provider, base and weight. */
export interface CapacityProviderStrategyItem {
  readonly capacityProvider: string;
  readonly weight?: number;
  readonly base?: number;
}

/** A capacity provider strategy. */
export type CapacityProviderStrategy = readonly CapacityProviderStrategyItem[];

/** Managed scaling configuration of an Auto Scaling group capacity provider. */
export interface ManagedScaling {
  readonly status?: string;
  readonly targetCapacity?: number;
  readonly minimumScalingStepSize?: number;
  readonly maximumScalingStepSize?: number;
  readonly instanceWarmupPeriod?: number;
}

/** Auto Scaling group settings of a capacity provider. */
export interface AutoScalingGroupProvider {
  readonly autoScalingGroupArn: string;
  readonly managedScaling?: ManagedScaling;
  readonly managedTerminationProtection?: string;
  readonly managedDraining?: string;
}

/** A capacity provider used to scale a cluster. */
export interface CapacityProvider {
  readonly capacityProviderArn?: string;
  readonly name?: string;
  readonly status?: string;
  readonly autoScalingGroupProvider?: AutoScalingGroupProvider;
  readonly updateStatus?: string;
  readonly updateStatusReason?: string;
  readonly tags?: Tags;
}

/** Capacity providers returned by a describe call. */
export type CapacityProviders = readonly CapacityProvider[];

/** A setting applied to a cluster. */
export interface ClusterSetting {
  readonly name?: string;
  readonly value?: string;
}

/** Settings applied to a cluster. */
export type ClusterSettings = readonly ClusterSetting[];

/** Execute-command configuration of a cluster. */
export interface ExecuteCommandConfiguration {
  readonly kmsKeyId?: string;
  readonly logging?: string;
  readonly logConfiguration?: ExecuteCommandLogConfiguration;
}

/** Log configuration for execute-command sessions. */
export interface ExecuteCommandLogConfiguration {
  readonly cloudWatchLogGroupName?: string;
  readonly cloudWatchEncryptionEnabled?: boolean;
  readonly s3BucketName?: string;
  readonly s3KeyPrefix?: string;
  readonly s3EncryptionEnabled?: boolean;
}

/** Configuration of a cluster. */
export interface ClusterConfiguration {
  readonly executeCommandConfiguration?: ExecuteCommandConfiguration;
}

/** Service Connect defaults requested for a cluster. */
export interface ClusterServiceConnectDefaultsRequest {
  readonly namespace?: string;
}

/** Service Connect defaults of a cluster. */
export interface ClusterServiceConnectDefaults {
  readonly namespace?: string;
}

/** An attachment associated with an ECS resource. */
export interface Attachment {
  readonly id?: string;
  readonly type?: string;
  readonly status?: string;
  readonly details?: readonly KeyValuePair[];
}

/** Attachments of an ECS resource. */
export type Attachments = readonly Attachment[];

/** An Amazon ECS cluster. */
export interface Cluster {
  readonly clusterArn?: string;
  readonly clusterName?: string;
  readonly configuration?: ClusterConfiguration;
  readonly status?: string;
  readonly registeredContainerInstancesCount?: number;
  readonly runningTasksCount?: number;
  readonly pendingTasksCount?: number;
  readonly activeServicesCount?: number;
  readonly statistics?: readonly KeyValuePair[];
  readonly tags?: Tags;
  readonly settings?: ClusterSettings;
  readonly capacityProviders?: StringList;
  readonly defaultCapacityProviderStrategy?: CapacityProviderStrategy;
  readonly attachments?: readonly Attachment[];
  readonly attachmentsStatus?: string;
  readonly serviceConnectDefaults?: ClusterServiceConnectDefaults;
}

/** Clusters returned by a describe call. */
export type Clusters = readonly Cluster[];

/** A load balancer attached to a service or task set. */
export interface LoadBalancer {
  readonly targetGroupArn?: string;
  readonly loadBalancerName?: string;
  readonly containerName?: string;
  readonly containerPort?: number;
}

/** Load balancers attached to a service or task set. */
export type LoadBalancers = readonly LoadBalancer[];

/** A service discovery registry. */
export interface ServiceRegistry {
  readonly registryArn?: string;
  readonly port?: number;
  readonly containerName?: string;
  readonly containerPort?: number;
}

/** Service discovery registries. */
export type ServiceRegistries = readonly ServiceRegistry[];

/** A placement constraint. */
export interface PlacementConstraint {
  readonly type?: string;
  readonly expression?: string;
}

/** Placement constraints. */
export type PlacementConstraints = readonly PlacementConstraint[];

/** A placement strategy. */
export interface PlacementStrategy {
  readonly type?: string;
  readonly field?: string;
}

/** Placement strategies. */
export type PlacementStrategies = readonly PlacementStrategy[];

/** Elastic network interface configuration for `awsvpc` tasks. */
export interface AwsVpcConfiguration {
  readonly subnets: StringList;
  readonly securityGroups?: StringList;
  readonly assignPublicIp?: string;
}

/** Network configuration of a task or service. */
export interface NetworkConfiguration {
  readonly awsvpcConfiguration?: AwsVpcConfiguration;
}

/** Rolling update circuit breaker settings. */
export interface DeploymentCircuitBreaker {
  readonly enable: boolean;
  readonly rollback: boolean;
}

/** Deployment parameters of a service. */
export interface DeploymentConfiguration {
  readonly maximumPercent?: number;
  readonly minimumHealthyPercent?: number;
  readonly deploymentCircuitBreaker?: DeploymentCircuitBreaker;
}

/** Deployment controller of a service. */
export interface DeploymentController {
  readonly type?: string;
}

/** A Service Connect resource created for a service. */
export interface ServiceConnectResource {
  readonly discoveryName?: string;
  readonly discoveryPort?: number;
  readonly ingressPortOverride?: number;
}

/** Service Connect client alias. */
export interface ServiceConnectClientAlias {
  readonly port: number;
  readonly dnsName?: string;
}

/** Service Connect client aliases. */
export type ServiceConnectClientAliases = readonly ServiceConnectClientAlias[];

/** Service Connect service configuration. */
export interface ServiceConnectService {
  readonly portName: string;
  readonly discoveryName?: string;
  readonly clientAliases?: ServiceConnectClientAliases;
  readonly ingressPortOverride?: number;
}

/** Service Connect services. */
export type ServiceConnectServices = readonly ServiceConnectService[];

/** A secret referenced by a log configuration. */
export interface Secret {
  readonly name: string;
  readonly valueFrom: string;
}

/** Docker log configuration. */
export interface LogConfiguration {
  readonly logDriver: string;
  readonly options?: Record<string, string>;
  readonly secretOptions?: readonly Secret[];
}

/** Service Connect configuration of a service. */
export interface ServiceConnectConfiguration {
  readonly enabled: boolean;
  readonly namespace?: string;
  readonly services?: ServiceConnectServices;
  readonly logConfiguration?: LogConfiguration;
}

/** A deployment of a service. */
export interface Deployment {
  readonly id?: string;
  readonly status?: string;
  readonly taskDefinition?: string;
  readonly desiredCount?: number;
  readonly pendingCount?: number;
  readonly runningCount?: number;
  readonly failedTasks?: number;
  readonly createdAt?: string;
  readonly updatedAt?: string;
  readonly capacityProviderStrategy?: CapacityProviderStrategy;
  readonly launchType?: string;
  readonly platformVersion?: string;
  readonly platformFamily?: string;
  readonly networkConfiguration?: NetworkConfiguration;
  readonly rolloutState?: string;
  readonly rolloutStateReason?: string;
  readonly serviceConnectConfiguration?: ServiceConnectConfiguration;
  readonly serviceConnectResources?: readonly ServiceConnectResource[];
}

/** Deployments of a service. */
export type Deployments = readonly Deployment[];

/** A service event emitted by the scheduler. */
export interface ServiceEvent {
  readonly id?: string;
  readonly createdAt?: string;
  readonly message?: string;
}

/** Service events. */
export type ServiceEvents = readonly ServiceEvent[];

/** An Amazon ECS service. */
export interface Service {
  readonly serviceArn?: string;
  readonly serviceName?: string;
  readonly clusterArn?: string;
  readonly loadBalancers?: LoadBalancers;
  readonly serviceRegistries?: ServiceRegistries;
  readonly status?: string;
  readonly desiredCount?: number;
  readonly runningCount?: number;
  readonly pendingCount?: number;
  readonly launchType?: string;
  readonly capacityProviderStrategy?: CapacityProviderStrategy;
  readonly platformVersion?: string;
  readonly platformFamily?: string;
  readonly taskDefinition?: string;
  readonly deploymentConfiguration?: DeploymentConfiguration;
  readonly taskSets?: TaskSets;
  readonly deployments?: Deployments;
  readonly roleArn?: string;
  readonly events?: ServiceEvents;
  readonly createdAt?: string;
  readonly currentServiceDeployment?: string;
  readonly placementConstraints?: PlacementConstraints;
  readonly placementStrategy?: PlacementStrategies;
  readonly networkConfiguration?: NetworkConfiguration;
  readonly healthCheckGracePeriodSeconds?: number;
  readonly schedulingStrategy?: string;
  readonly deploymentController?: DeploymentController;
  readonly tags?: Tags;
  readonly createdBy?: string;
  readonly enableECSManagedTags?: boolean;
  readonly propagateTags?: string;
  readonly enableExecuteCommand?: boolean;
}

/** Services returned by a describe call. */
export type Services = readonly Service[];

/** A network binding of a container. */
export interface NetworkBinding {
  readonly bindIP?: string;
  readonly containerPort?: number;
  readonly hostPort?: number;
  readonly protocol?: string;
  readonly containerPortRange?: string;
  readonly hostPortRange?: string;
}

/** Network bindings of a container. */
export type NetworkBindings = readonly NetworkBinding[];

/** A network interface attached to a task. */
export interface NetworkInterface {
  readonly attachmentId?: string;
  readonly privateIpv4Address?: string;
  readonly ipv6Address?: string;
}

/** A managed agent of a container. */
export interface ManagedAgent {
  readonly lastStartedAt?: string;
  readonly name?: string;
  readonly reason?: string;
  readonly lastStatus?: string;
}

/** A container running as part of a task. */
export interface Container {
  readonly containerArn?: string;
  readonly taskArn?: string;
  readonly name?: string;
  readonly image?: string;
  readonly imageDigest?: string;
  readonly runtimeId?: string;
  readonly lastStatus?: string;
  readonly exitCode?: number;
  readonly reason?: string;
  readonly networkBindings?: NetworkBindings;
  readonly networkInterfaces?: readonly NetworkInterface[];
  readonly healthStatus?: string;
  readonly managedAgents?: readonly ManagedAgent[];
  readonly cpu?: string;
  readonly memory?: string;
  readonly memoryReservation?: string;
  readonly gpuIds?: StringList;
}

/** Containers of a task. */
export type Containers = readonly Container[];

/** A task managed agent state change. */
export interface ManagedAgentStateChange {
  readonly containerName: string;
  readonly managedAgentName: string;
  readonly status: string;
  readonly reason?: string;
}

/** Managed agent state changes. */
export type ManagedAgentStateChanges = readonly ManagedAgentStateChange[];

/** An environment file referenced by a container override. */
export interface EnvironmentFile {
  readonly value: string;
  readonly type: string;
}

/** A resource requirement of a container. */
export interface ResourceRequirement {
  readonly value: string;
  readonly type: string;
}

/** Container overrides applied to a task. */
export interface ContainerOverride {
  readonly name?: string;
  readonly command?: StringList;
  readonly environment?: readonly KeyValuePair[];
  readonly environmentFiles?: readonly EnvironmentFile[];
  readonly cpu?: number;
  readonly memory?: number;
  readonly memoryReservation?: number;
  readonly resourceRequirements?: readonly ResourceRequirement[];
}

/** Container overrides. */
export type ContainerOverrides = readonly ContainerOverride[];

/** An inference accelerator override. */
export interface InferenceAcceleratorOverride {
  readonly deviceName?: string;
  readonly deviceType?: string;
}

/** Ephemeral storage configuration. */
export interface EphemeralStorage {
  readonly sizeInGiB: number;
}

/** Overrides applied when running a task. */
export interface TaskOverride {
  readonly containerOverrides?: ContainerOverrides;
  readonly cpu?: string;
  readonly inferenceAcceleratorOverrides?: readonly InferenceAcceleratorOverride[];
  readonly executionRoleArn?: string;
  readonly memory?: string;
  readonly taskRoleArn?: string;
  readonly ephemeralStorage?: EphemeralStorage;
}

/** An inference accelerator of a task. */
export interface InferenceAccelerator {
  readonly deviceName?: string;
  readonly deviceType?: string;
}

/** Inference accelerators of a task. */
export type InferenceAccelerators = readonly InferenceAccelerator[];

/** A task running on a cluster. */
export interface Task {
  readonly attachments?: Attachments;
  readonly attributes?: Attributes;
  readonly availabilityZone?: string;
  readonly capacityProviderName?: string;
  readonly clusterArn?: string;
  readonly connectivity?: string;
  readonly connectivityAt?: string;
  readonly containerInstanceArn?: string;
  readonly containers?: Containers;
  readonly cpu?: string;
  readonly createdAt?: string;
  readonly desiredStatus?: string;
  readonly enableExecuteCommand?: boolean;
  readonly group?: string;
  readonly healthStatus?: string;
  readonly inferenceAccelerators?: readonly InferenceAccelerator[];
  readonly lastStatus?: string;
  readonly launchType?: string;
  readonly memory?: string;
  readonly overrides?: TaskOverride;
  readonly platformVersion?: string;
  readonly platformFamily?: string;
  readonly pullStartedAt?: string;
  readonly pullStoppedAt?: string;
  readonly startedAt?: string;
  readonly startedBy?: string;
  readonly stopCode?: string;
  readonly stoppedAt?: string;
  readonly stoppedReason?: string;
  readonly stoppingAt?: string;
  readonly tags?: Tags;
  readonly taskArn?: string;
  readonly taskDefinitionArn?: string;
  readonly version?: number;
  readonly ephemeralStorage?: EphemeralStorage;
}

/** Tasks returned by a describe call. */
export type Tasks = readonly Task[];

/** A single container instance health check. */
export interface HealthCheck {
  readonly type?: string;
  readonly status?: string;
  readonly lastUpdated?: string;
  readonly lastStatusChange?: string;
  readonly reason?: string;
  readonly details?: readonly KeyValuePair[];
}

/** Health status of a container instance. */
export interface HealthStatus {
  readonly overallStatus?: string;
  readonly details?: readonly HealthCheck[];
}

/** A container instance registered with a cluster. */
export interface ContainerInstance {
  readonly containerInstanceArn?: string;
  readonly ec2InstanceId?: string;
  readonly capacityProviderName?: string;
  readonly version?: number;
  readonly versionInfo?: VersionInfo;
  readonly remainingResources?: Resources;
  readonly registeredResources?: Resources;
  readonly status?: string;
  readonly statusReason?: string;
  readonly agentConnected?: boolean;
  readonly runningTasksCount?: number;
  readonly pendingTasksCount?: number;
  readonly agentUpdateStatus?: string;
  readonly attributes?: Attributes;
  readonly registeredAt?: string;
  readonly attachments?: Attachments;
  readonly tags?: Tags;
  readonly healthStatus?: HealthStatus;
}

/** Container instances returned by a describe call. */
export type ContainerInstances = readonly ContainerInstance[];

/** A ulimit of a container definition. */
export interface Ulimit {
  readonly name: string;
  readonly softLimit: number;
  readonly hardLimit: number;
}

/** A port mapping of a container definition. */
export interface PortMapping {
  readonly containerPort?: number;
  readonly hostPort?: number;
  readonly protocol?: string;
  readonly name?: string;
  readonly appProtocol?: string;
  readonly containerPortRange?: string;
}

/** Port mappings of a container definition. */
export type PortMappingList = readonly PortMapping[];

/** A mount point of a container definition. */
export interface MountPoint {
  readonly sourceVolume?: string;
  readonly containerPath?: string;
  readonly readOnly?: boolean;
}

/** Mount points of a container definition. */
export type MountPointList = readonly MountPoint[];

/** A volume-from relationship of a container definition. */
export interface VolumeFrom {
  readonly sourceContainer?: string;
  readonly readOnly?: boolean;
}

/** Volume-from relationships of a container definition. */
export type VolumeFromList = readonly VolumeFrom[];

/** A dependency of a container definition. */
export interface ContainerDependency {
  readonly containerName: string;
  readonly condition: string;
}

/** Container dependencies. */
export type ContainerDependencies = readonly ContainerDependency[];

/** A host entry injected into a container. */
export interface HostEntry {
  readonly hostname?: string;
  readonly ipAddress?: string;
}

/** Host entries of a container definition. */
export type HostEntryList = readonly HostEntry[];

/** A health check of a container definition. */
export interface ContainerHealthCheck {
  readonly command: StringList;
  readonly interval?: number;
  readonly retries?: number;
  readonly startPeriod?: number;
  readonly timeout?: number;
}

/** A system control of a container definition. */
export interface SystemControl {
  readonly namespace?: string;
  readonly value?: string;
}

/** System controls of a container definition. */
export type SystemControls = readonly SystemControl[];

/** A restart policy for a container definition. */
export interface RestartPolicy {
  readonly enabled: boolean;
  readonly ignoredExitCodes?: readonly number[];
  readonly restartAttemptPeriod?: number;
}

/** Credentials of a private registry. */
export interface RepositoryCredentials {
  readonly credentialsParameter: string;
}

/** Linux capabilities of a container. */
export interface KernelCapabilities {
  readonly add?: StringList;
  readonly drop?: StringList;
}

/** A host device exposed to a container. */
export interface Device {
  readonly hostPath: string;
  readonly containerPath?: string;
  readonly permissions?: StringList;
}

/** A tmpfs mount of a container. */
export interface Tmpfs {
  readonly containerPath: string;
  readonly size: number;
  readonly mountOptions?: StringList;
}

/** Linux-specific options of a container definition. */
export interface LinuxParameters {
  readonly capabilities?: KernelCapabilities;
  readonly devices?: readonly Device[];
  readonly initProcessEnabled?: boolean;
  readonly sharedMemorySize?: number;
  readonly tmpfs?: readonly Tmpfs[];
  readonly maxSwap?: number;
  readonly swappiness?: number;
}

/** FireLens configuration of a container definition. */
export interface FirelensConfiguration {
  readonly type: string;
  readonly options?: Record<string, string>;
}

/** A container definition inside a task definition. */
export interface ContainerDefinition {
  readonly name?: string;
  readonly image?: string;
  readonly repositoryCredentials?: RepositoryCredentials;
  readonly cpu?: number;
  readonly memory?: number;
  readonly memoryReservation?: number;
  readonly links?: StringList;
  readonly portMappings?: PortMappingList;
  readonly essential?: boolean;
  readonly restartPolicy?: RestartPolicy;
  readonly entryPoint?: StringList;
  readonly command?: StringList;
  readonly environment?: readonly KeyValuePair[];
  readonly environmentFiles?: readonly EnvironmentFile[];
  readonly mountPoints?: MountPointList;
  readonly volumesFrom?: VolumeFromList;
  readonly linuxParameters?: LinuxParameters;
  readonly secrets?: readonly Secret[];
  readonly dependsOn?: ContainerDependencies;
  readonly startTimeout?: number;
  readonly stopTimeout?: number;
  readonly versionConsistency?: string;
  readonly hostname?: string;
  readonly user?: string;
  readonly workingDirectory?: string;
  readonly disableNetworking?: boolean;
  readonly privileged?: boolean;
  readonly readonlyRootFilesystem?: boolean;
  readonly dnsServers?: StringList;
  readonly dnsSearchDomains?: StringList;
  readonly extraHosts?: HostEntryList;
  readonly dockerSecurityOptions?: StringList;
  readonly interactive?: boolean;
  readonly pseudoTerminal?: boolean;
  readonly dockerLabels?: Record<string, string>;
  readonly ulimits?: readonly Ulimit[];
  readonly logConfiguration?: LogConfiguration;
  readonly healthCheck?: ContainerHealthCheck;
  readonly systemControls?: SystemControls;
  readonly resourceRequirements?: readonly ResourceRequirement[];
  readonly firelensConfiguration?: FirelensConfiguration;
  readonly credentialSpecs?: StringList;
}

/** Container definitions of a task definition. */
export type ContainerDefinitions = readonly ContainerDefinition[];

/** Host volume properties. */
export interface HostVolumeProperties {
  readonly sourcePath?: string;
}

/** Docker volume configuration. */
export interface DockerVolumeConfiguration {
  readonly scope?: string;
  readonly autoprovision?: boolean;
  readonly driver?: string;
  readonly driverOpts?: Record<string, string>;
  readonly labels?: Record<string, string>;
}

/** EFS authorization configuration. */
export interface EFSAuthorizationConfig {
  readonly accessPointId?: string;
  readonly iam?: string;
}

/** EFS volume configuration. */
export interface EFSVolumeConfiguration {
  readonly fileSystemId: string;
  readonly rootDirectory?: string;
  readonly transitEncryption?: string;
  readonly transitEncryptionPort?: number;
  readonly authorizationConfig?: EFSAuthorizationConfig;
}

/** FSx Windows file server authorization configuration. */
export interface FSxWindowsFileServerAuthorizationConfig {
  readonly credentialsParameter: string;
  readonly domain: string;
}

/** FSx Windows file server volume configuration. */
export interface FSxWindowsFileServerVolumeConfiguration {
  readonly fileSystemId: string;
  readonly rootDirectory: string;
  readonly authorizationConfig: FSxWindowsFileServerAuthorizationConfig;
}

/** A volume declared by a task definition. */
export interface Volume {
  readonly name?: string;
  readonly host?: HostVolumeProperties;
  readonly dockerVolumeConfiguration?: DockerVolumeConfiguration;
  readonly efsVolumeConfiguration?: EFSVolumeConfiguration;
  readonly fsxWindowsFileServerVolumeConfiguration?: FSxWindowsFileServerVolumeConfiguration;
}

/** Volumes of a task definition. */
export type Volumes = readonly Volume[];

/** The runtime platform of a task. */
export interface RuntimePlatform {
  readonly cpuArchitecture?: string;
  readonly operatingSystemFamily?: string;
}

/** Proxy configuration of a task. */
export interface ProxyConfiguration {
  readonly type?: string;
  readonly containerName: string;
  readonly properties?: readonly KeyValuePair[];
}

/** A task definition registered with the account. */
export interface TaskDefinition {
  readonly taskDefinitionArn?: string;
  readonly containerDefinitions?: ContainerDefinitions;
  readonly family?: string;
  readonly taskRoleArn?: string;
  readonly executionRoleArn?: string;
  readonly networkMode?: string;
  readonly revision?: number;
  readonly volumes?: Volumes;
  readonly status?: string;
  readonly requiresAttributes?: Attributes;
  readonly placementConstraints?: PlacementConstraints;
  readonly compatibilities?: StringList;
  readonly runtimePlatform?: RuntimePlatform;
  readonly requiresCompatibilities?: StringList;
  readonly cpu?: string;
  readonly memory?: string;
  readonly inferenceAccelerators?: InferenceAccelerators;
  readonly pidMode?: string;
  readonly ipcMode?: string;
  readonly proxyConfiguration?: ProxyConfiguration;
  readonly registeredAt?: string;
  readonly deregisteredAt?: string;
  readonly registeredBy?: string;
  readonly ephemeralStorage?: EphemeralStorage;
}

/** Task definitions returned by a call. */
export type TaskDefinitionList = readonly TaskDefinition[];

/** Floating-point percentage scale of a task set. */
export interface Scale {
  readonly value?: number;
  readonly unit?: string;
}

/** A task set in an external deployment controller service. */
export interface TaskSet {
  readonly id?: string;
  readonly taskSetArn?: string;
  readonly serviceArn?: string;
  readonly clusterArn?: string;
  readonly status?: string;
  readonly taskDefinition?: string;
  readonly computedDesiredCount?: number;
  readonly pendingCount?: number;
  readonly runningCount?: number;
  readonly createdAt?: string;
  readonly updatedAt?: string;
  readonly launchType?: string;
  readonly capacityProviderStrategy?: CapacityProviderStrategy;
  readonly platformVersion?: string;
  readonly platformFamily?: string;
  readonly networkConfiguration?: NetworkConfiguration;
  readonly loadBalancers?: LoadBalancers;
  readonly serviceRegistries?: ServiceRegistries;
  readonly scale?: Scale;
  readonly stabilityStatus?: string;
  readonly stabilityStatusAt?: string;
  readonly tags?: Tags;
}

/** Task sets returned by a call. */
export type TaskSets = readonly TaskSet[];

/** An account setting. */
export interface Setting {
  readonly name?: string;
  readonly value?: string;
  readonly principalArn?: string;
}

/** Account settings. */
export type Settings = readonly Setting[];

/** A protected task returned by GetTaskProtection. */
export interface ProtectedTask {
  readonly taskArn?: string;
  readonly protectionEnabled?: boolean;
  readonly expirationDate?: string;
}

/** Protected tasks. */
export type ProtectedTasks = readonly ProtectedTask[];

/** The SSM session of an execute-command session. */
export interface Session {
  readonly sessionId?: string;
  readonly streamUrl?: string;
  readonly tokenValue?: string;
}

/** A deployment circuit breaker of a task set update. */
export interface DeploymentAlarms {
  readonly alarmNames: readonly string[];
  readonly enable: boolean;
  readonly rollback: boolean;
}

/** Constructor options for {@link EcsClient}. */
export interface ClientOptions {
  /** API base URL, defaults to the regional ECS endpoint. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
  /** Single-flight session credential refresh (optional). */
  readonly refreshToken?: TokenProviderOptions;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Readonly<Record<string, string>>;
}

/** Common reference to a cluster by short name or full ARN. */
export interface ClusterRef {
  readonly cluster?: string;
}

/** Common reference to a service by short name or full ARN. */
export interface ServiceRef extends ClusterRef {
  readonly service: string;
}

/** Common reference to a task by ID or full ARN. */
export interface TaskRef extends ClusterRef {
  readonly task: string;
}

/** Pagination parameters shared by list operations. */
export interface Pagination {
  readonly maxResults?: number;
  readonly nextToken?: string;
}

/**
 * Typed convenience methods, one per operation.
 *
 * The implementations are installed on the prototype from {@link OPERATION_IDS}
 * (see below); these declarations are erased at compile time and only provide
 * editor/type information.
 */
export interface EcsClient {
  createCapacityProvider(input: { readonly name: string; readonly autoScalingGroupProvider: AutoScalingGroupProvider; readonly tags?: Tags }, options?: RequestOptions): Promise<{ readonly capacityProvider?: CapacityProvider }>;
  createCluster(input?: { readonly clusterName?: string; readonly tags?: Tags; readonly settings?: ClusterSettings; readonly configuration?: ClusterConfiguration; readonly capacityProviders?: StringList; readonly defaultCapacityProviderStrategy?: CapacityProviderStrategy; readonly serviceConnectDefaults?: ClusterServiceConnectDefaultsRequest }, options?: RequestOptions): Promise<{ readonly cluster?: Cluster }>;
  createService(input: { readonly cluster?: string; readonly serviceName: string; readonly taskDefinition?: string; readonly loadBalancers?: LoadBalancers; readonly serviceRegistries?: ServiceRegistries; readonly desiredCount?: number; readonly clientToken?: string; readonly launchType?: string; readonly capacityProviderStrategy?: CapacityProviderStrategy; readonly platformVersion?: string; readonly role?: string; readonly deploymentConfiguration?: DeploymentConfiguration; readonly placementConstraints?: PlacementConstraints; readonly placementStrategy?: PlacementStrategies; readonly networkConfiguration?: NetworkConfiguration; readonly healthCheckGracePeriodSeconds?: number; readonly schedulingStrategy?: string; readonly deploymentController?: DeploymentController; readonly tags?: Tags; readonly enableECSManagedTags?: boolean; readonly propagateTags?: string; readonly enableExecuteCommand?: boolean; readonly serviceConnectConfiguration?: ServiceConnectConfiguration }, options?: RequestOptions): Promise<{ readonly service?: Service }>;
  createTaskSet(input: ServiceRef & { readonly taskDefinition: string; readonly externalId?: string; readonly networkConfiguration?: NetworkConfiguration; readonly loadBalancers?: LoadBalancers; readonly serviceRegistries?: ServiceRegistries; readonly launchType?: string; readonly capacityProviderStrategy?: CapacityProviderStrategy; readonly platformVersion?: string; readonly scale?: Scale; readonly clientToken?: string; readonly tags?: Tags }, options?: RequestOptions): Promise<{ readonly taskSet?: TaskSet }>;
  deleteAccountSetting(input: { readonly name: string; readonly principalArn?: string }, options?: RequestOptions): Promise<{ readonly setting?: Setting }>;
  deleteAttributes(input: ClusterRef & { readonly attributes: Attributes }, options?: RequestOptions): Promise<{ readonly attributes?: Attributes }>;
  deleteCapacityProvider(input: { readonly capacityProvider: string }, options?: RequestOptions): Promise<{ readonly capacityProvider?: CapacityProvider }>;
  deleteCluster(input: { readonly cluster: string }, options?: RequestOptions): Promise<{ readonly cluster?: Cluster }>;
  deleteService(input: ServiceRef & { readonly force?: boolean }, options?: RequestOptions): Promise<{ readonly service?: Service }>;
  deleteTaskDefinitions(input: { readonly taskDefinitions: StringList }, options?: RequestOptions): Promise<{ readonly taskDefinitions?: TaskDefinitionList; readonly failures?: Failures }>;
  deleteTaskSet(input: ServiceRef & { readonly taskSet: string; readonly force?: boolean }, options?: RequestOptions): Promise<{ readonly taskSet?: TaskSet }>;
  deregisterContainerInstance(input: ClusterRef & { readonly containerInstance: string; readonly force?: boolean }, options?: RequestOptions): Promise<{ readonly containerInstance?: ContainerInstance }>;
  deregisterTaskDefinition(input: { readonly taskDefinition: string }, options?: RequestOptions): Promise<{ readonly taskDefinition?: TaskDefinition }>;
  describeCapacityProviders(input?: Pagination & { readonly capacityProviders?: StringList; readonly include?: StringList }, options?: RequestOptions): Promise<{ readonly capacityProviders?: CapacityProviders; readonly failures?: Failures; readonly nextToken?: string }>;
  describeClusters(input?: { readonly clusters?: StringList; readonly include?: StringList }, options?: RequestOptions): Promise<{ readonly clusters?: Clusters; readonly failures?: Failures }>;
  describeContainerInstances(input: ClusterRef & { readonly containerInstances: StringList; readonly include?: StringList }, options?: RequestOptions): Promise<{ readonly containerInstances?: ContainerInstances; readonly failures?: Failures }>;
  describeServices(input: ClusterRef & { readonly services: StringList; readonly include?: StringList }, options?: RequestOptions): Promise<{ readonly services?: Services; readonly failures?: Failures }>;
  describeTaskDefinition(input: { readonly taskDefinition: string; readonly include?: StringList }, options?: RequestOptions): Promise<{ readonly taskDefinition?: TaskDefinition; readonly tags?: Tags }>;
  describeTaskSets(input: ServiceRef & { readonly taskSets?: StringList; readonly include?: StringList }, options?: RequestOptions): Promise<{ readonly taskSets?: TaskSets; readonly failures?: Failures }>;
  describeTasks(input: ClusterRef & { readonly tasks: StringList; readonly include?: StringList }, options?: RequestOptions): Promise<{ readonly tasks?: Tasks; readonly failures?: Failures }>;
  discoverPollEndpoint(input?: ClusterRef & { readonly containerInstance?: string }, options?: RequestOptions): Promise<{ readonly endpoint?: string; readonly telemetryEndpoint?: string; readonly serviceConnectEndpoint?: string }>;
  executeCommand(input: ClusterRef & { readonly container?: string; readonly command: string; readonly interactive: boolean; readonly task: string }, options?: RequestOptions): Promise<{ readonly clusterArn?: string; readonly containerArn?: string; readonly containerName?: string; readonly interactive?: boolean; readonly session?: Session; readonly taskArn?: string }>;
  getTaskProtection(input: { readonly cluster: string; readonly tasks?: StringList }, options?: RequestOptions): Promise<{ readonly protectedTasks?: ProtectedTasks; readonly failures?: Failures }>;
  listAccountSettings(input?: Pagination & { readonly name?: string; readonly value?: string; readonly principalArn?: string; readonly effectiveSettings?: boolean }, options?: RequestOptions): Promise<{ readonly settings?: Settings; readonly nextToken?: string }>;
  listAttributes(input: ClusterRef & Pagination & { readonly targetType: string; readonly attributeName?: string; readonly attributeValue?: string }, options?: RequestOptions): Promise<{ readonly attributes?: Attributes; readonly nextToken?: string }>;
  listClusters(input?: Pagination, options?: RequestOptions): Promise<{ readonly clusterArns?: StringList; readonly nextToken?: string }>;
  listContainerInstances(input?: ClusterRef & Pagination & { readonly filter?: string; readonly status?: string }, options?: RequestOptions): Promise<{ readonly containerInstanceArns?: StringList; readonly nextToken?: string }>;
  listServices(input?: ClusterRef & Pagination & { readonly launchType?: string; readonly schedulingStrategy?: string }, options?: RequestOptions): Promise<{ readonly serviceArns?: StringList; readonly nextToken?: string }>;
  listServicesByNamespace(input: { readonly namespace: string } & Pagination, options?: RequestOptions): Promise<{ readonly serviceArns?: StringList; readonly nextToken?: string }>;
  listTagsForResource(input: { readonly resourceArn: string }, options?: RequestOptions): Promise<{ readonly tags?: Tags }>;
  listTaskDefinitionFamilies(input?: Pagination & { readonly familyPrefix?: string; readonly status?: string }, options?: RequestOptions): Promise<{ readonly taskDefinitionArns?: StringList; readonly nextToken?: string }>;
  listTaskDefinitions(input?: Pagination & { readonly familyPrefix?: string; readonly status?: string; readonly sort?: string }, options?: RequestOptions): Promise<{ readonly taskDefinitionArns?: StringList; readonly nextToken?: string }>;
  listTasks(input?: ClusterRef & Pagination & { readonly containerInstance?: string; readonly family?: string; readonly startedBy?: string; readonly serviceName?: string; readonly desiredStatus?: string; readonly launchType?: string }, options?: RequestOptions): Promise<{ readonly taskArns?: StringList; readonly nextToken?: string }>;
  putAccountSetting(input: { readonly name: string; readonly value: string; readonly principalArn?: string }, options?: RequestOptions): Promise<{ readonly setting?: Setting }>;
  putAccountSettingDefault(input: { readonly name: string; readonly value: string }, options?: RequestOptions): Promise<{ readonly setting?: Setting }>;
  putAttributes(input: ClusterRef & { readonly attributes: Attributes }, options?: RequestOptions): Promise<{ readonly attributes?: Attributes }>;
  putClusterCapacityProviders(input: { readonly cluster: string; readonly capacityProviders: StringList; readonly defaultCapacityProviderStrategy: CapacityProviderStrategy }, options?: RequestOptions): Promise<{ readonly cluster?: Cluster }>;
  registerContainerInstance(input?: ClusterRef & { readonly instanceIdentityDocument?: string; readonly instanceIdentityDocumentSignature?: string; readonly totalResources?: Resources; readonly versionInfo?: VersionInfo; readonly containerInstanceArn?: string; readonly attributes?: Attributes; readonly platformDevices?: PlatformDevices; readonly tags?: Tags }, options?: RequestOptions): Promise<{ readonly containerInstance?: ContainerInstance }>;
  registerTaskDefinition(input: { readonly family: string; readonly taskRoleArn?: string; readonly executionRoleArn?: string; readonly networkMode?: string; readonly containerDefinitions: ContainerDefinitions; readonly volumes?: Volumes; readonly placementConstraints?: PlacementConstraints; readonly requiresCompatibilities?: StringList; readonly cpu?: string; readonly memory?: string; readonly tags?: Tags; readonly pidMode?: string; readonly ipcMode?: string; readonly proxyConfiguration?: ProxyConfiguration; readonly inferenceAccelerators?: InferenceAccelerators; readonly ephemeralStorage?: EphemeralStorage; readonly runtimePlatform?: RuntimePlatform }, options?: RequestOptions): Promise<{ readonly taskDefinition?: TaskDefinition; readonly tags?: Tags }>;
  runTask(input: ClusterRef & { readonly taskDefinition: string; readonly overrides?: TaskOverride; readonly count?: number; readonly startedBy?: string; readonly group?: string; readonly launchType?: string; readonly capacityProviderStrategy?: CapacityProviderStrategy; readonly platformVersion?: string; readonly enableECSManagedTags?: boolean; readonly enableExecuteCommand?: boolean; readonly networkConfiguration?: NetworkConfiguration; readonly placementConstraints?: PlacementConstraints; readonly placementStrategy?: PlacementStrategies; readonly propagateTags?: string; readonly referenceId?: string; readonly tags?: Tags }, options?: RequestOptions): Promise<{ readonly tasks?: Tasks; readonly failures?: Failures }>;
  startTask(input: ClusterRef & { readonly taskDefinition: string; readonly containerInstances: StringList; readonly overrides?: TaskOverride; readonly startedBy?: string; readonly group?: string; readonly networkConfiguration?: NetworkConfiguration; readonly enableECSManagedTags?: boolean; readonly propagateTags?: string; readonly referenceId?: string; readonly tags?: Tags; readonly enableExecuteCommand?: boolean }, options?: RequestOptions): Promise<{ readonly tasks?: Tasks; readonly failures?: Failures }>;
  stopTask(input: TaskRef & { readonly reason?: string }, options?: RequestOptions): Promise<{ readonly task?: Task }>;
  submitAttachmentStateChanges(input: ClusterRef & { readonly attachments: Attachments }, options?: RequestOptions): Promise<{ readonly acknowledgment?: string }>;
  submitContainerStateChange(input?: { readonly cluster?: string; readonly task?: string; readonly containerName?: string; readonly runtimeId?: string; readonly status?: string; readonly exitCode?: number; readonly reason?: string; readonly networkBindings?: NetworkBindings }, options?: RequestOptions): Promise<{ readonly acknowledgment?: string }>;
  submitTaskStateChange(input?: { readonly cluster?: string; readonly task?: string; readonly status?: string; readonly reason?: string; readonly containers?: Containers; readonly attachments?: Attachments; readonly managedAgents?: ManagedAgentStateChanges; readonly pullStartedAt?: string; readonly pullStoppedAt?: string; readonly executionStoppedAt?: string }, options?: RequestOptions): Promise<Record<string, never>>;
  tagResource(input: { readonly resourceArn: string; readonly tags: Tags }, options?: RequestOptions): Promise<Record<string, never>>;
  untagResource(input: { readonly resourceArn: string; readonly tagKeys: StringList }, options?: RequestOptions): Promise<Record<string, never>>;
  updateCapacityProvider(input: { readonly name: string; readonly autoScalingGroupProvider?: AutoScalingGroupProvider }, options?: RequestOptions): Promise<{ readonly capacityProvider?: CapacityProvider }>;
  updateCluster(input: { readonly cluster: string; readonly settings?: ClusterSettings; readonly configuration?: ClusterConfiguration }, options?: RequestOptions): Promise<{ readonly cluster?: Cluster }>;
  updateClusterSettings(input: { readonly cluster: string; readonly settings: ClusterSettings }, options?: RequestOptions): Promise<{ readonly cluster?: Cluster }>;
  updateContainerAgent(input: ClusterRef & { readonly containerInstance: string }, options?: RequestOptions): Promise<{ readonly containerInstance?: ContainerInstance }>;
  updateContainerInstancesState(input: ClusterRef & { readonly containerInstances: StringList; readonly status: string }, options?: RequestOptions): Promise<{ readonly containerInstances?: ContainerInstances; readonly failures?: Failures }>;
  updateService(input: ServiceRef & { readonly desiredCount?: number; readonly taskDefinition?: string; readonly capacityProviderStrategy?: CapacityProviderStrategy; readonly deploymentConfiguration?: DeploymentConfiguration; readonly availabilityZoneRebalancing?: string; readonly networkConfiguration?: NetworkConfiguration; readonly placementConstraints?: PlacementConstraints; readonly placementStrategy?: PlacementStrategies; readonly platformVersion?: string; readonly forceNewDeployment?: boolean; readonly healthCheckGracePeriodSeconds?: number; readonly enableExecuteCommand?: boolean; readonly enableECSManagedTags?: boolean; readonly loadBalancers?: LoadBalancers; readonly propagateTags?: string; readonly serviceRegistries?: ServiceRegistries; readonly serviceConnectConfiguration?: ServiceConnectConfiguration }, options?: RequestOptions): Promise<{ readonly service?: Service }>;
  updateServicePrimaryTaskSet(input: ServiceRef & { readonly primaryTaskSet: string }, options?: RequestOptions): Promise<{ readonly taskSet?: TaskSet }>;
  updateTaskProtection(input: { readonly cluster: string; readonly tasks: StringList; readonly protectionEnabled: boolean; readonly expiresInMinutes?: number }, options?: RequestOptions): Promise<{ readonly protectedTasks?: ProtectedTasks; readonly failures?: Failures }>;
  updateTaskSet(input: { readonly cluster: string; readonly service: string; readonly taskSet: string; readonly scale: Scale }, options?: RequestOptions): Promise<{ readonly taskSet?: TaskSet }>;
}

/** Credential refresh options accepted by {@link ClientOptions}. */
export type TokenProviderOptions = import("./auth").TokenProviderOptions;
