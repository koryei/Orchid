/**
 * Row table of the MCP tool catalogue.
 *
 * One row per OpenAPI operation: `[operationId, description, fields]`, where
 * `fields` is the compact field list understood by `schemaOf` (see
 * `schema.ts`). Keeping the rows as data is what lets the catalogue cover all
 * 56 operations without hand-writing 56 schemas.
 */
export type ToolRow = readonly [operationId: string, description: string, fields: string];

const CLUSTER = "cluster:id?";

/** Every tool row, in OpenAPI document order. */
export const TOOL_ROWS: readonly ToolRow[] = [
  ["CreateCapacityProvider", "Create a capacity provider backed by an Auto Scaling group.", "name:name,autoScalingGroupProvider:nested,tags:tags?"],
  ["CreateCluster", "Create a new Amazon ECS cluster.", "clusterName:name?,tags:tags?,settings:nested?,configuration:nested?,capacityProviders:list?,defaultCapacityProviderStrategy:nested?,serviceConnectDefaults:nested?"],
  ["CreateService", "Run and maintain a desired number of tasks from a task definition.", `${CLUSTER},serviceName:name,taskDefinition:id?,loadBalancers:nested?,serviceRegistries:nested?,desiredCount:int?,clientToken:str32?,launchType:launch?,capacityProviderStrategy:nested?,platformVersion:str64?,role:arn?,deploymentConfiguration:nested?,placementConstraints:nested?,placementStrategy:nested?,networkConfiguration:nested?,healthCheckGracePeriodSeconds:int?,schedulingStrategy:sched?,deploymentController:nested?,tags:tags?,enableECSManagedTags:bool?,propagateTags:propagate?,enableExecuteCommand:bool?,serviceConnectConfiguration:nested?`],
  ["CreateTaskSet", "Create a task set in a service that uses an external deployment controller.", "service:id,cluster:id,externalId:str64?,taskDefinition:id,networkConfiguration:nested?,loadBalancers:nested?,serviceRegistries:nested?,launchType:launch?,capacityProviderStrategy:nested?,platformVersion:str64?,scale:nested?,clientToken:str32?,tags:tags?"],
  ["DeleteAccountSetting", "Disable an account setting for a principal.", "name:str64,principalArn:arn?"],
  ["DeleteAttributes", "Delete custom attributes from an ECS resource.", `${CLUSTER},attributes:nested1`],
  ["DeleteCapacityProvider", "Delete a capacity provider.", "capacityProvider:id"],
  ["DeleteCluster", "Delete a cluster and mark it INACTIVE.", "cluster:id"],
  ["DeleteService", "Delete a service from a cluster.", `${CLUSTER},service:id,force:bool?`],
  ["DeleteTaskDefinitions", "Delete one or more deregistered task definitions.", "taskDefinitions:list1"],
  ["DeleteTaskSet", "Delete a task set from a service.", "cluster:id,service:id,taskSet:id,force:bool?"],
  ["DeregisterContainerInstance", "Deregister a container instance from a cluster.", `${CLUSTER},containerInstance:id,force:bool?`],
  ["DeregisterTaskDefinition", "Deregister a task definition revision.", "taskDefinition:id"],
  ["DescribeCapacityProviders", "Describe one or more capacity providers.", "capacityProviders:list?,include:list?,maxResults:maxResults?,nextToken:nextToken?"],
  ["DescribeClusters", "Describe one or more clusters.", "clusters:list?,include:include?"],
  ["DescribeContainerInstances", "Describe one or more container instances.", `${CLUSTER},containerInstances:list1,include:include?`],
  ["DescribeServices", "Describe services running in a cluster.", `${CLUSTER},services:list1,include:include?`],
  ["DescribeTaskDefinition", "Describe a task definition by family and revision or ARN.", "taskDefinition:id,include:include?"],
  ["DescribeTaskSets", "Describe the task sets of a service.", "cluster:id,service:id,taskSets:list?,include:include?"],
  ["DescribeTasks", "Describe one or more tasks.", `${CLUSTER},tasks:list1,include:include?`],
  ["DiscoverPollEndpoint", "Return the endpoint the ECS agent polls for updates.", `${CLUSTER},containerInstance:id?`],
  ["ExecuteCommand", "Run a command remotely on a container within a task.", `${CLUSTER},container:name?,command:str8192,interactive:bool,task:id`],
  ["GetTaskProtection", "Retrieve the scale-in protection status of tasks.", "cluster:id,tasks:list?"],
  ["ListAccountSettings", "List the account settings for a principal.", "name:str64?,value:str512?,principalArn:arn?,effectiveSettings:bool?,nextToken:nextToken?,maxResults:maxResults?"],
  ["ListAttributes", "List the attributes of ECS resources of a given target type.", `${CLUSTER},targetType:targetType,attributeName:str128?,attributeValue:str256?,nextToken:nextToken?,maxResults:maxResults?`],
  ["ListClusters", "List the clusters registered to the account.", "nextToken:nextToken?,maxResults:maxResults?"],
  ["ListContainerInstances", "List the container instances of a cluster.", `${CLUSTER},filter:str256?,nextToken:nextToken?,maxResults:maxResults?,status:ciStatus?`],
  ["ListServices", "List the services of a cluster.", `${CLUSTER},nextToken:nextToken?,maxResults:maxResults?,launchType:launch?,schedulingStrategy:sched?`],
  ["ListServicesByNamespace", "List the services associated with a Cloud Map namespace.", "namespace:id,nextToken:nextToken?,maxResults:maxResults?"],
  ["ListTagsForResource", "List the tags of an ECS resource.", "resourceArn:arn"],
  ["ListTaskDefinitionFamilies", "List the task definition families registered to the account.", "familyPrefix:str255?,status:familyStatus?,nextToken:nextToken?,maxResults:maxResults?"],
  ["ListTaskDefinitions", "List the task definitions registered to the account.", "familyPrefix:str255?,status:tdStatus?,sort:sort?,nextToken:nextToken?,maxResults:maxResults?"],
  ["ListTasks", "List the tasks running on a cluster, optionally filtered.", `${CLUSTER},containerInstance:id?,family:str255?,nextToken:nextToken?,maxResults:maxResults?,startedBy:str128?,serviceName:str255?,desiredStatus:desiredStatus?,launchType:launch?`],
  ["PutAccountSetting", "Modify an account setting for a principal.", "name:str64,value:str512,principalArn:arn?"],
  ["PutAccountSettingDefault", "Modify the default account setting for all principals.", "name:str64,value:str512"],
  ["PutAttributes", "Create or update attributes on an ECS resource.", `${CLUSTER},attributes:nested1`],
  ["PutClusterCapacityProviders", "Set the capacity providers and default strategy of a cluster.", "cluster:id,capacityProviders:list,defaultCapacityProviderStrategy:nested"],
  ["RegisterContainerInstance", "Register an EC2 instance as a container instance in a cluster.", `${CLUSTER},instanceIdentityDocument:str16384?,instanceIdentityDocumentSignature:str2048?,totalResources:nested?,versionInfo:nested?,containerInstanceArn:id?,attributes:nested*,platformDevices:nested*,tags:tags?`],
  ["RegisterTaskDefinition", "Register a new task definition revision.", "family:str255,taskRoleArn:arn?,executionRoleArn:arn?,networkMode:networkMode?,containerDefinitions:nested1,volumes:nested*,placementConstraints:nested?,requiresCompatibilities:list?,cpu:str32?,memory:str32?,tags:tags?,pidMode:pidMode?,ipcMode:ipcMode?,proxyConfiguration:nested?,inferenceAccelerators:nested*,ephemeralStorage:nested?,runtimePlatform:nested?"],
  ["RunTask", "Start a new task using the specified task definition.", `${CLUSTER},taskDefinition:id,overrides:nested?,count:pos?,startedBy:str128?,group:str255?,launchType:launch?,capacityProviderStrategy:nested?,platformVersion:str64?,enableECSManagedTags:bool?,enableExecuteCommand:bool?,networkConfiguration:nested?,placementConstraints:nested?,placementStrategy:nested?,propagateTags:propagate?,referenceId:str64?,tags:tags?`],
  ["StartTask", "Start a task on specific container instances.", `${CLUSTER},taskDefinition:id,containerInstances:list1,overrides:nested?,startedBy:str128?,group:str255?,networkConfiguration:nested?,enableECSManagedTags:bool?,propagateTags:propagate?,referenceId:str64?,tags:tags?,enableExecuteCommand:bool?`],
  ["StopTask", "Stop a running task.", `${CLUSTER},task:id,reason:str1024?`],
  ["SubmitAttachmentStateChanges", "Acknowledge that an attachment changed states (agent only).", `${CLUSTER},attachments:nested1`],
  ["SubmitContainerStateChange", "Acknowledge that a container changed states (agent only).", `${CLUSTER},task:id?,containerName:str255?,runtimeId:str255?,status:str64?,exitCode:intSigned?,reason:str1024?,networkBindings:nested*`],
  ["SubmitTaskStateChange", "Acknowledge that a task changed states (agent only).", `${CLUSTER},task:id?,status:str64?,reason:str1024?,containers:nested*,attachments:nested*,managedAgents:nested*,pullStartedAt:str64?,pullStoppedAt:str64?,executionStoppedAt:str64?`],
  ["TagResource", "Associate tags with an ECS resource.", "resourceArn:arn,tags:tags1"],
  ["UntagResource", "Delete tags from an ECS resource.", "resourceArn:arn,tagKeys:tagKeys"],
  ["UpdateCapacityProvider", "Modify the parameters of a capacity provider.", "name:name,autoScalingGroupProvider:nested?"],
  ["UpdateCluster", "Update the settings and configuration of a cluster.", "cluster:id,settings:nested?,configuration:nested?"],
  ["UpdateClusterSettings", "Modify the settings of a cluster.", "cluster:id,settings:nested1"],
  ["UpdateContainerAgent", "Update the ECS container agent on a container instance.", `${CLUSTER},containerInstance:id`],
  ["UpdateContainerInstancesState", "Change the status of container instances (ACTIVE or DRAINING).", `${CLUSTER},containerInstances:list1,status:ciUpdateStatus`],
  ["UpdateService", "Modify the parameters of a service.", `${CLUSTER},service:id,desiredCount:int?,taskDefinition:id?,capacityProviderStrategy:nested?,deploymentConfiguration:nested?,availabilityZoneRebalancing:azr?,networkConfiguration:nested?,placementConstraints:nested?,placementStrategy:nested?,platformVersion:str64?,forceNewDeployment:bool?,healthCheckGracePeriodSeconds:int?,enableExecuteCommand:bool?,enableECSManagedTags:bool?,loadBalancers:nested?,propagateTags:propagate?,serviceRegistries:nested?,serviceConnectConfiguration:nested?`],
  ["UpdateServicePrimaryTaskSet", "Set the primary task set of a service.", "cluster:id,service:id,primaryTaskSet:id"],
  ["UpdateTaskProtection", "Update the scale-in protection status of tasks.", "cluster:id,tasks:list1,protectionEnabled:bool,expiresInMinutes:intMax2880?"],
  ["UpdateTaskSet", "Modify a task set of a service.", "cluster:id,service:id,taskSet:id,scale:nested"],
];
