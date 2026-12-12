/** Domain types of the Amazon ECS API, as used by the SDK and the MCP server. */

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
