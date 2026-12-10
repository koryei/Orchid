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

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const TARGET_PREFIX = "AmazonEC2ContainerServiceV20141113";

/** API version of the Amazon ECS JSON protocol. */
export const API_VERSION = "2014-11-13";

function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;
}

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

/** Union of all operation identifiers of the API. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: targetPath(operationId),
  operationId,
}));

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

/** An attachment associated with an ECS resource. */
export interface Attachment {
  readonly id?: string;
  readonly type?: string;
  readonly status?: string;
  readonly details?: readonly KeyValuePair[];
}

/** Attachments of an ECS resource. */
export type Attachments = readonly Attachment[];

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

/** Deployment parameters of a service. */
export interface DeploymentConfiguration {
  readonly maximumPercent?: number;
  readonly minimumHealthyPercent?: number;
  readonly deploymentCircuitBreaker?: DeploymentCircuitBreaker;
}

/** Rolling update circuit breaker settings. */
export interface DeploymentCircuitBreaker {
  readonly enable: boolean;
  readonly rollback: boolean;
}

/** Deployment controller of a service. */
export interface DeploymentController {
  readonly type?: string;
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

/** Service Connect configuration of a service. */
export interface ServiceConnectConfiguration {
  readonly enabled: boolean;
  readonly namespace?: string;
  readonly services?: ServiceConnectServices;
  readonly logConfiguration?: LogConfiguration;
}

/** Docker log configuration. */
export interface LogConfiguration {
  readonly logDriver: string;
  readonly options?: Record<string, string>;
  readonly secretOptions?: readonly Secret[];
}

/** A secret referenced by a log configuration. */
export interface Secret {
  readonly name: string;
  readonly valueFrom: string;
}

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

/** A task managed agent state change. */
export interface ManagedAgentStateChange {
  readonly containerName: string;
  readonly managedAgentName: string;
  readonly status: string;
  readonly reason?: string;
}

/** Managed agent state changes. */
export type ManagedAgentStateChanges = readonly ManagedAgentStateChange[];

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

/** An inference accelerator override. */
export interface InferenceAcceleratorOverride {
  readonly deviceName?: string;
  readonly deviceType?: string;
}

/** Ephemeral storage configuration. */
export interface EphemeralStorage {
  readonly sizeInGiB: number;
}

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

/** An inference accelerator of a task. */
export interface InferenceAccelerator {
  readonly deviceName?: string;
  readonly deviceType?: string;
}

/** Inference accelerators. */
export type InferenceAccelerators = readonly InferenceAccelerator[];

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

/** Health status of a container instance. */
export interface HealthStatus {
  readonly overallStatus?: string;
  readonly details?: readonly HealthCheck[];
}

/** A single container instance health check. */
export interface HealthCheck {
  readonly type?: string;
  readonly status?: string;
  readonly lastUpdated?: string;
  readonly lastStatusChange?: string;
  readonly reason?: string;
  readonly details?: readonly KeyValuePair[];
}

/** A key/value pair used for Docker labels and Ulimits hints. */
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

/** FireLens configuration of a container definition. */
export interface FirelensConfiguration {
  readonly type: string;
  readonly options?: Record<string, string>;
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

/** EFS volume configuration. */
export interface EFSVolumeConfiguration {
  readonly fileSystemId: string;
  readonly rootDirectory?: string;
  readonly transitEncryption?: string;
  readonly transitEncryptionPort?: number;
  readonly authorizationConfig?: EFSAuthorizationConfig;
}

/** EFS authorization configuration. */
export interface EFSAuthorizationConfig {
  readonly accessPointId?: string;
  readonly iam?: string;
}

/** FSx Windows file server volume configuration. */
export interface FSxWindowsFileServerVolumeConfiguration {
  readonly fileSystemId: string;
  readonly rootDirectory: string;
  readonly authorizationConfig: FSxWindowsFileServerAuthorizationConfig;
}

/** FSx Windows file server authorization configuration. */
export interface FSxWindowsFileServerAuthorizationConfig {
  readonly credentialsParameter: string;
  readonly domain: string;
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

/** Floating-point percentage scale of a task set. */
export interface Scale {
  readonly value?: number;
  readonly unit?: string;
}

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
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Readonly<Record<string, string>>;
}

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

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

function defaultBaseUrl(region: string): string {
  return `https://ecs.${region}.amazonaws.com`;
}

/** Reject CR/LF sequences so header values cannot be injected. */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Narrow a decoded response body to the shape declared for an operation. */
function asResponse<T>(raw: unknown): T {
  const value: unknown = raw === undefined || raw === null ? {} : raw;
  return value as T;
}

/** Arguments for the internal request helper. */
interface CallArgs {
  readonly operationId: OperationId;
  readonly body?: unknown;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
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

/** Inclusive/exclusive filters shared by list operations. */
export interface IncludeFilter<T extends string> {
  readonly include?: readonly T[];
}

/**
 * Typed client for the Amazon ECS API.
 *
 * @example
 * const client = new EcsClient({ region: "eu-west-1" });
 * const { clusters } = await client.describeClusters({ clusters: ["default"] });
 */
export class EcsClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? defaultBaseUrl(this.region);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * OpenAPI paths here carry a `#X-Amz-Target=...` marker; the fragment is
   * dropped from the request target because the operation travels in the
   * `X-Amz-Target` header.
   */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const rawPath = path.split("#")[0] ?? path;
    const relative = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
    const url = new URL(`${base}${relative}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Low-level typed dispatch for any operation in {@link SDK_ENDPOINTS}. */
  async request<TOut = Record<string, unknown>>(
    operationId: OperationId,
    body: unknown = {},
    options: RequestOptions = {},
    query?: Readonly<Record<string, QueryValue>>
  ): Promise<TOut> {
    const args: CallArgs = {
      operationId,
      body,
      query,
      headers: options.headers,
      signal: options.signal,
    };
    return asResponse<TOut>(await this.call(args));
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.CreateCapacityProvider`. */
  async createCapacityProvider(
    input: { readonly name: string; readonly autoScalingGroupProvider: AutoScalingGroupProvider; readonly tags?: Tags },
    options: RequestOptions = {}
  ): Promise<{ readonly capacityProvider?: CapacityProvider }> {
    return this.request("CreateCapacityProvider", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.CreateCluster`. */
  async createCluster(
    input: {
      readonly clusterName?: string;
      readonly tags?: Tags;
      readonly settings?: ClusterSettings;
      readonly configuration?: ClusterConfiguration;
      readonly capacityProviders?: StringList;
      readonly defaultCapacityProviderStrategy?: CapacityProviderStrategy;
      readonly serviceConnectDefaults?: ClusterServiceConnectDefaultsRequest;
    } = {},
    options: RequestOptions = {}
  ): Promise<{ readonly cluster?: Cluster }> {
    return this.request("CreateCluster", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.CreateService`. */
  async createService(
    input: {
      readonly cluster?: string;
      readonly serviceName: string;
      readonly taskDefinition?: string;
      readonly loadBalancers?: LoadBalancers;
      readonly serviceRegistries?: ServiceRegistries;
      readonly desiredCount?: number;
      readonly clientToken?: string;
      readonly launchType?: string;
      readonly capacityProviderStrategy?: CapacityProviderStrategy;
      readonly platformVersion?: string;
      readonly role?: string;
      readonly deploymentConfiguration?: DeploymentConfiguration;
      readonly placementConstraints?: PlacementConstraints;
      readonly placementStrategy?: PlacementStrategies;
      readonly networkConfiguration?: NetworkConfiguration;
      readonly healthCheckGracePeriodSeconds?: number;
      readonly schedulingStrategy?: string;
      readonly deploymentController?: DeploymentController;
      readonly tags?: Tags;
      readonly enableECSManagedTags?: boolean;
      readonly propagateTags?: string;
      readonly enableExecuteCommand?: boolean;
      readonly serviceConnectConfiguration?: ServiceConnectConfiguration;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly service?: Service }> {
    return this.request("CreateService", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.CreateTaskSet`. */
  async createTaskSet(
    input: ServiceRef & {
      readonly taskDefinition: string;
      readonly externalId?: string;
      readonly networkConfiguration?: NetworkConfiguration;
      readonly loadBalancers?: LoadBalancers;
      readonly serviceRegistries?: ServiceRegistries;
      readonly launchType?: string;
      readonly capacityProviderStrategy?: CapacityProviderStrategy;
      readonly platformVersion?: string;
      readonly scale?: Scale;
      readonly clientToken?: string;
      readonly tags?: Tags;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly taskSet?: TaskSet }> {
    return this.request("CreateTaskSet", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DeleteAccountSetting`. */
  async deleteAccountSetting(
    input: { readonly name: string; readonly principalArn?: string },
    options: RequestOptions = {}
  ): Promise<{ readonly setting?: Setting }> {
    return this.request("DeleteAccountSetting", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DeleteAttributes`. */
  async deleteAttributes(
    input: ClusterRef & { readonly attributes: Attributes },
    options: RequestOptions = {}
  ): Promise<{ readonly attributes?: Attributes }> {
    return this.request("DeleteAttributes", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DeleteCapacityProvider`. */
  async deleteCapacityProvider(
    input: { readonly capacityProvider: string },
    options: RequestOptions = {}
  ): Promise<{ readonly capacityProvider?: CapacityProvider }> {
    return this.request("DeleteCapacityProvider", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DeleteCluster`. */
  async deleteCluster(
    input: { readonly cluster: string },
    options: RequestOptions = {}
  ): Promise<{ readonly cluster?: Cluster }> {
    return this.request("DeleteCluster", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DeleteService`. */
  async deleteService(
    input: ServiceRef & { readonly force?: boolean },
    options: RequestOptions = {}
  ): Promise<{ readonly service?: Service }> {
    return this.request("DeleteService", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DeleteTaskDefinitions`. */
  async deleteTaskDefinitions(
    input: { readonly taskDefinitions: StringList },
    options: RequestOptions = {}
  ): Promise<{ readonly taskDefinitions?: TaskDefinitionList; readonly failures?: Failures }> {
    return this.request("DeleteTaskDefinitions", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DeleteTaskSet`. */
  async deleteTaskSet(
    input: ServiceRef & { readonly taskSet: string; readonly force?: boolean },
    options: RequestOptions = {}
  ): Promise<{ readonly taskSet?: TaskSet }> {
    return this.request("DeleteTaskSet", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DeregisterContainerInstance`. */
  async deregisterContainerInstance(
    input: ClusterRef & { readonly containerInstance: string; readonly force?: boolean },
    options: RequestOptions = {}
  ): Promise<{ readonly containerInstance?: ContainerInstance }> {
    return this.request("DeregisterContainerInstance", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DeregisterTaskDefinition`. */
  async deregisterTaskDefinition(
    input: { readonly taskDefinition: string },
    options: RequestOptions = {}
  ): Promise<{ readonly taskDefinition?: TaskDefinition }> {
    return this.request("DeregisterTaskDefinition", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DescribeCapacityProviders`. */
  async describeCapacityProviders(
    input: Pagination & {
      readonly capacityProviders?: StringList;
      readonly include?: StringList;
    } = {},
    options: RequestOptions = {}
  ): Promise<{
    readonly capacityProviders?: CapacityProviders;
    readonly failures?: Failures;
    readonly nextToken?: string;
  }> {
    const query: Record<string, QueryValue> = {
      maxResults: input.maxResults,
      nextToken: input.nextToken,
    };
    return this.request("DescribeCapacityProviders", input, options, query);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DescribeClusters`. */
  async describeClusters(
    input: { readonly clusters?: StringList; readonly include?: StringList } = {},
    options: RequestOptions = {}
  ): Promise<{ readonly clusters?: Clusters; readonly failures?: Failures }> {
    return this.request("DescribeClusters", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DescribeContainerInstances`. */
  async describeContainerInstances(
    input: ClusterRef & { readonly containerInstances: StringList; readonly include?: StringList },
    options: RequestOptions = {}
  ): Promise<{ readonly containerInstances?: ContainerInstances; readonly failures?: Failures }> {
    return this.request("DescribeContainerInstances", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DescribeServices`. */
  async describeServices(
    input: ClusterRef & { readonly services: StringList; readonly include?: StringList },
    options: RequestOptions = {}
  ): Promise<{ readonly services?: Services; readonly failures?: Failures }> {
    return this.request("DescribeServices", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DescribeTaskDefinition`. */
  async describeTaskDefinition(
    input: { readonly taskDefinition: string; readonly include?: StringList },
    options: RequestOptions = {}
  ): Promise<{ readonly taskDefinition?: TaskDefinition; readonly tags?: Tags }> {
    return this.request("DescribeTaskDefinition", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DescribeTaskSets`. */
  async describeTaskSets(
    input: ServiceRef & { readonly taskSets?: StringList; readonly include?: StringList },
    options: RequestOptions = {}
  ): Promise<{ readonly taskSets?: TaskSets; readonly failures?: Failures }> {
    return this.request("DescribeTaskSets", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DescribeTasks`. */
  async describeTasks(
    input: ClusterRef & { readonly tasks: StringList; readonly include?: StringList },
    options: RequestOptions = {}
  ): Promise<{ readonly tasks?: Tasks; readonly failures?: Failures }> {
    return this.request("DescribeTasks", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.DiscoverPollEndpoint`. */
  async discoverPollEndpoint(
    input: ClusterRef & { readonly containerInstance?: string } = {},
    options: RequestOptions = {}
  ): Promise<{
    readonly endpoint?: string;
    readonly telemetryEndpoint?: string;
    readonly serviceConnectEndpoint?: string;
  }> {
    return this.request("DiscoverPollEndpoint", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.ExecuteCommand`. */
  async executeCommand(
    input: ClusterRef & {
      readonly container?: string;
      readonly command: string;
      readonly interactive: boolean;
      readonly task: string;
    },
    options: RequestOptions = {}
  ): Promise<{
    readonly clusterArn?: string;
    readonly containerArn?: string;
    readonly containerName?: string;
    readonly interactive?: boolean;
    readonly session?: Session;
    readonly taskArn?: string;
  }> {
    return this.request("ExecuteCommand", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.GetTaskProtection`. */
  async getTaskProtection(
    input: { readonly cluster: string; readonly tasks?: StringList },
    options: RequestOptions = {}
  ): Promise<{ readonly protectedTasks?: ProtectedTasks; readonly failures?: Failures }> {
    return this.request("GetTaskProtection", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.ListAccountSettings`. */
  async listAccountSettings(
    input: Pagination & {
      readonly name?: string;
      readonly value?: string;
      readonly principalArn?: string;
      readonly effectiveSettings?: boolean;
    } = {},
    options: RequestOptions = {}
  ): Promise<{ readonly settings?: Settings; readonly nextToken?: string }> {
    const query: Record<string, QueryValue> = {
      maxResults: input.maxResults,
      nextToken: input.nextToken,
    };
    return this.request("ListAccountSettings", input, options, query);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.ListAttributes`. */
  async listAttributes(
    input: ClusterRef &
      Pagination & {
        readonly targetType: string;
        readonly attributeName?: string;
        readonly attributeValue?: string;
      },
    options: RequestOptions = {}
  ): Promise<{ readonly attributes?: Attributes; readonly nextToken?: string }> {
    const query: Record<string, QueryValue> = {
      maxResults: input.maxResults,
      nextToken: input.nextToken,
    };
    return this.request("ListAttributes", input, options, query);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.ListClusters`. */
  async listClusters(
    input: Pagination = {},
    options: RequestOptions = {}
  ): Promise<{ readonly clusterArns?: StringList; readonly nextToken?: string }> {
    const query: Record<string, QueryValue> = {
      maxResults: input.maxResults,
      nextToken: input.nextToken,
    };
    return this.request("ListClusters", input, options, query);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.ListContainerInstances`. */
  async listContainerInstances(
    input: ClusterRef &
      Pagination & { readonly filter?: string; readonly status?: string } = {},
    options: RequestOptions = {}
  ): Promise<{ readonly containerInstanceArns?: StringList; readonly nextToken?: string }> {
    const query: Record<string, QueryValue> = {
      maxResults: input.maxResults,
      nextToken: input.nextToken,
    };
    return this.request("ListContainerInstances", input, options, query);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.ListServices`. */
  async listServices(
    input: ClusterRef &
      Pagination & { readonly launchType?: string; readonly schedulingStrategy?: string } = {},
    options: RequestOptions = {}
  ): Promise<{ readonly serviceArns?: StringList; readonly nextToken?: string }> {
    const query: Record<string, QueryValue> = {
      maxResults: input.maxResults,
      nextToken: input.nextToken,
    };
    return this.request("ListServices", input, options, query);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.ListServicesByNamespace`. */
  async listServicesByNamespace(
    input: { readonly namespace: string } & Pagination,
    options: RequestOptions = {}
  ): Promise<{ readonly serviceArns?: StringList; readonly nextToken?: string }> {
    const query: Record<string, QueryValue> = {
      maxResults: input.maxResults,
      nextToken: input.nextToken,
    };
    return this.request("ListServicesByNamespace", input, options, query);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.ListTagsForResource`. */
  async listTagsForResource(
    input: { readonly resourceArn: string },
    options: RequestOptions = {}
  ): Promise<{ readonly tags?: Tags }> {
    return this.request("ListTagsForResource", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.ListTaskDefinitionFamilies`. */
  async listTaskDefinitionFamilies(
    input: Pagination & { readonly familyPrefix?: string; readonly status?: string } = {},
    options: RequestOptions = {}
  ): Promise<{ readonly families?: StringList; readonly nextToken?: string }> {
    const query: Record<string, QueryValue> = {
      maxResults: input.maxResults,
      nextToken: input.nextToken,
    };
    return this.request("ListTaskDefinitionFamilies", input, options, query);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.ListTaskDefinitions`. */
  async listTaskDefinitions(
    input: Pagination & {
      readonly familyPrefix?: string;
      readonly status?: string;
      readonly sort?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<{ readonly taskDefinitionArns?: StringList; readonly nextToken?: string }> {
    const query: Record<string, QueryValue> = {
      maxResults: input.maxResults,
      nextToken: input.nextToken,
    };
    return this.request("ListTaskDefinitions", input, options, query);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.ListTasks`. */
  async listTasks(
    input: ClusterRef &
      Pagination & {
        readonly containerInstance?: string;
        readonly family?: string;
        readonly startedBy?: string;
        readonly serviceName?: string;
        readonly desiredStatus?: string;
        readonly launchType?: string;
      } = {},
    options: RequestOptions = {}
  ): Promise<{ readonly taskArns?: StringList; readonly nextToken?: string }> {
    const query: Record<string, QueryValue> = {
      maxResults: input.maxResults,
      nextToken: input.nextToken,
    };
    return this.request("ListTasks", input, options, query);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.PutAccountSetting`. */
  async putAccountSetting(
    input: { readonly name: string; readonly value: string; readonly principalArn?: string },
    options: RequestOptions = {}
  ): Promise<{ readonly setting?: Setting }> {
    return this.request("PutAccountSetting", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.PutAccountSettingDefault`. */
  async putAccountSettingDefault(
    input: { readonly name: string; readonly value: string },
    options: RequestOptions = {}
  ): Promise<{ readonly setting?: Setting }> {
    return this.request("PutAccountSettingDefault", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.PutAttributes`. */
  async putAttributes(
    input: ClusterRef & { readonly attributes: Attributes },
    options: RequestOptions = {}
  ): Promise<{ readonly attributes?: Attributes }> {
    return this.request("PutAttributes", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.PutClusterCapacityProviders`. */
  async putClusterCapacityProviders(
    input: {
      readonly cluster: string;
      readonly capacityProviders: StringList;
      readonly defaultCapacityProviderStrategy: CapacityProviderStrategy;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly cluster?: Cluster }> {
    return this.request("PutClusterCapacityProviders", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.RegisterContainerInstance`. */
  async registerContainerInstance(
    input: ClusterRef & {
      readonly instanceIdentityDocument?: string;
      readonly instanceIdentityDocumentSignature?: string;
      readonly totalResources?: Resources;
      readonly versionInfo?: VersionInfo;
      readonly containerInstanceArn?: string;
      readonly attributes?: Attributes;
      readonly platformDevices?: PlatformDevices;
      readonly tags?: Tags;
    } = {},
    options: RequestOptions = {}
  ): Promise<{ readonly containerInstance?: ContainerInstance }> {
    return this.request("RegisterContainerInstance", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.RegisterTaskDefinition`. */
  async registerTaskDefinition(
    input: {
      readonly family: string;
      readonly taskRoleArn?: string;
      readonly executionRoleArn?: string;
      readonly networkMode?: string;
      readonly containerDefinitions: ContainerDefinitions;
      readonly volumes?: Volumes;
      readonly placementConstraints?: PlacementConstraints;
      readonly requiresCompatibilities?: StringList;
      readonly cpu?: string;
      readonly memory?: string;
      readonly tags?: Tags;
      readonly pidMode?: string;
      readonly ipcMode?: string;
      readonly proxyConfiguration?: ProxyConfiguration;
      readonly inferenceAccelerators?: InferenceAccelerators;
      readonly ephemeralStorage?: EphemeralStorage;
      readonly runtimePlatform?: RuntimePlatform;
    },
    options: RequestOptions = {}
  ): Promise<{ taskDefinition?: TaskDefinition; tags?: Tags }> {
    return this.request("RegisterTaskDefinition", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.RunTask`. */
  async runTask(
    input: ClusterRef & {
      readonly taskDefinition: string;
      readonly overrides?: TaskOverride;
      readonly count?: number;
      readonly startedBy?: string;
      readonly group?: string;
      readonly launchType?: string;
      readonly capacityProviderStrategy?: CapacityProviderStrategy;
      readonly platformVersion?: string;
      readonly enableECSManagedTags?: boolean;
      readonly enableExecuteCommand?: boolean;
      readonly networkConfiguration?: NetworkConfiguration;
      readonly placementConstraints?: PlacementConstraints;
      readonly placementStrategy?: PlacementStrategies;
      readonly propagateTags?: string;
      readonly referenceId?: string;
      readonly tags?: Tags;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly tasks?: Tasks; readonly failures?: Failures }> {
    return this.request("RunTask", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.StartTask`. */
  async startTask(
    input: ClusterRef & {
      readonly taskDefinition: string;
      readonly containerInstances: StringList;
      readonly overrides?: TaskOverride;
      readonly startedBy?: string;
      readonly group?: string;
      readonly networkConfiguration?: NetworkConfiguration;
      readonly enableECSManagedTags?: boolean;
      readonly propagateTags?: string;
      readonly referenceId?: string;
      readonly tags?: Tags;
      readonly enableExecuteCommand?: boolean;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly tasks?: Tasks; readonly failures?: Failures }> {
    return this.request("StartTask", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.StopTask`. */
  async stopTask(
    input: TaskRef & { readonly reason?: string },
    options: RequestOptions = {}
  ): Promise<{ readonly task?: Task }> {
    return this.request("StopTask", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.SubmitAttachmentStateChanges`. */
  async submitAttachmentStateChanges(
    input: ClusterRef & { readonly attachments: Attachments },
    options: RequestOptions = {}
  ): Promise<{ readonly acknowledgment?: string }> {
    return this.request("SubmitAttachmentStateChanges", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.SubmitContainerStateChange`. */
  async submitContainerStateChange(
    input: {
      readonly cluster?: string;
      readonly task?: string;
      readonly containerName?: string;
      readonly runtimeId?: string;
      readonly status?: string;
      readonly exitCode?: number;
      readonly reason?: string;
      readonly networkBindings?: NetworkBindings;
    } = {},
    options: RequestOptions = {}
  ): Promise<{ readonly acknowledgment?: string }> {
    return this.request("SubmitContainerStateChange", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.SubmitTaskStateChange`. */
  async submitTaskStateChange(
    input: {
      readonly cluster?: string;
      readonly task?: string;
      readonly status?: string;
      readonly reason?: string;
      readonly containers?: Containers;
      readonly attachments?: Attachments;
      readonly managedAgents?: ManagedAgentStateChanges;
      readonly pullStartedAt?: string;
      readonly pullStoppedAt?: string;
      readonly executionStoppedAt?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<{ readonly acknowledgment?: string }> {
    return this.request("SubmitTaskStateChange", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.TagResource`. */
  async tagResource(
    input: { readonly resourceArn: string; readonly tags: Tags },
    options: RequestOptions = {}
  ): Promise<Record<string, never>> {
    return this.request("TagResource", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.UntagResource`. */
  async untagResource(
    input: { readonly resourceArn: string; readonly tagKeys: StringList },
    options: RequestOptions = {}
  ): Promise<Record<string, never>> {
    return this.request("UntagResource", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.UpdateCapacityProvider`. */
  async updateCapacityProvider(
    input: {
      readonly name: string;
      readonly autoScalingGroupProvider?: AutoScalingGroupProvider;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly capacityProvider?: CapacityProvider }> {
    return this.request("UpdateCapacityProvider", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.UpdateCluster`. */
  async updateCluster(
    input: { readonly cluster: string; readonly settings?: ClusterSettings; readonly configuration?: ClusterConfiguration },
    options: RequestOptions = {}
  ): Promise<{ readonly cluster?: Cluster }> {
    return this.request("UpdateCluster", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.UpdateClusterSettings`. */
  async updateClusterSettings(
    input: { readonly cluster: string; readonly settings: ClusterSettings },
    options: RequestOptions = {}
  ): Promise<{ readonly cluster?: Cluster }> {
    return this.request("UpdateClusterSettings", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.UpdateContainerAgent`. */
  async updateContainerAgent(
    input: ClusterRef & { readonly containerInstance: string },
    options: RequestOptions = {}
  ): Promise<{ readonly containerInstance?: ContainerInstance }> {
    return this.request("UpdateContainerAgent", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.UpdateContainerInstancesState`. */
  async updateContainerInstancesState(
    input: ClusterRef & {
      readonly containerInstances: StringList;
      readonly status: string;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly containerInstances?: ContainerInstances; readonly failures?: Failures }> {
    return this.request("UpdateContainerInstancesState", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.UpdateService`. */
  async updateService(
    input: ServiceRef & {
      readonly desiredCount?: number;
      readonly taskDefinition?: string;
      readonly capacityProviderStrategy?: CapacityProviderStrategy;
      readonly deploymentConfiguration?: DeploymentConfiguration;
      readonly availabilityZoneRebalancing?: string;
      readonly networkConfiguration?: NetworkConfiguration;
      readonly placementConstraints?: PlacementConstraints;
      readonly placementStrategy?: PlacementStrategies;
      readonly platformVersion?: string;
      readonly forceNewDeployment?: boolean;
      readonly healthCheckGracePeriodSeconds?: number;
      readonly enableExecuteCommand?: boolean;
      readonly enableECSManagedTags?: boolean;
      readonly loadBalancers?: LoadBalancers;
      readonly propagateTags?: string;
      readonly serviceRegistries?: ServiceRegistries;
      readonly serviceConnectConfiguration?: ServiceConnectConfiguration;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly service?: Service }> {
    return this.request("UpdateService", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.UpdateServicePrimaryTaskSet`. */
  async updateServicePrimaryTaskSet(
    input: ServiceRef & { readonly primaryTaskSet: string },
    options: RequestOptions = {}
  ): Promise<{ readonly taskSet?: TaskSet }> {
    return this.request("UpdateServicePrimaryTaskSet", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.UpdateTaskProtection`. */
  async updateTaskProtection(
    input: {
      readonly cluster: string;
      readonly tasks: StringList;
      readonly protectionEnabled: boolean;
      readonly expiresInMinutes?: number;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly protectedTasks?: ProtectedTasks; readonly failures?: Failures }> {
    return this.request("UpdateTaskProtection", input, options);
  }

  /** `POST /#X-Amz-Target=AmazonEC2ContainerServiceV20141113.UpdateTaskSet`. */
  async updateTaskSet(
    input: {
      readonly cluster: string;
      readonly service: string;
      readonly taskSet: string;
      readonly scale: Scale;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly taskSet?: TaskSet }> {
    return this.request("UpdateTaskSet", input, options);
  }

  private async call(args: CallArgs): Promise<unknown> {
    const path = targetPath(args.operationId);
    const url = this.buildUrl(path, args.query);
    const payload = JSON.stringify(args.body ?? {});
    const extraHeaders = args.headers ?? {};
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      args.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...extraHeaders })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Content-Type", "application/x-amz-json-1.1");
        headers.set("Accept", "application/json");
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${args.operationId}`);

        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for POST ${TARGET_PREFIX}.${args.operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        args.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: POST ${TARGET_PREFIX}.${args.operationId}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new EcsClient(options)`. */
export function createClient(options: ClientOptions = {}): EcsClient {
  return new EcsClient(options);
}
