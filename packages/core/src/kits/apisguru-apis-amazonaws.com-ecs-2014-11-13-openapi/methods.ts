/**
 * Typed surface of the Amazon ECS client: one signature per operation.
 *
 * The implementations are installed on the prototype from the operation table;
 * this interface is erased at compile time and only provides editor and type
 * information for callers.
 */
import type {
  Attachments,
  Attributes,
  AutoScalingGroupProvider,
  CapacityProvider,
  CapacityProviderStrategy,
  Cluster,
  ClusterConfiguration,
  ClusterSettings,
  ClusterServiceConnectDefaultsRequest,
  Clusters,
  CapacityProviders,
  ContainerDefinitions,
  ContainerInstance,
  ContainerInstances,
  Containers,
  DeploymentConfiguration,
  DeploymentController,
  EphemeralStorage,
  Failures,
  InferenceAccelerators,
  LoadBalancers,
  ManagedAgentStateChanges,
  NetworkBindings,
  NetworkConfiguration,
  PlacementConstraints,
  PlacementStrategies,
  PlatformDevices,
  ProtectedTasks,
  ProxyConfiguration,
  Resources,
  RuntimePlatform,
  Scale,
  Service,
  ServiceConnectConfiguration,
  ServiceRegistries,
  Services,
  Session,
  Setting,
  Settings,
  StringList,
  Tags,
  Task,
  TaskDefinition,
  TaskDefinitionList,
  TaskOverride,
  TaskSet,
  TaskSets,
  Tasks,
  VersionInfo,
  Volumes,
} from "./models";
import type { ClusterRef, Pagination, RequestOptions, ServiceRef, TaskRef } from "./types";

/** Typed convenience methods, one per operation. */
export interface OperationMethods {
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
