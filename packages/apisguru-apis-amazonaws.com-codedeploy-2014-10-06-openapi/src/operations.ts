/**
 * Declarative catalogue of the AWS CodeDeploy (2014-10-06) operations.
 *
 * Shared by the zero-dependency SDK client and the semantic MCP server so both
 * stay in 100% parity with the OpenAPI document.
 */

/** Prefix of the `X-Amz-Target` header used by the AWS JSON 1.1 protocol. */
export const SERVICE_TARGET_PREFIX = "CodeDeploy_20141006";

/** Media type of AWS JSON 1.1 request and response bodies. */
export const CONTENT_TYPE = "application/x-amz-json-1.1";

/** One CodeDeploy operation as described by the OpenAPI document. */
export interface OperationSpec {
  readonly operationId: string;
  readonly description: string;
  readonly required: readonly string[];
  readonly optional: readonly string[];
  readonly pagination?: boolean;
}

/** Builds the OpenAPI path of an operation. */
export function operationPath(operationId: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
}

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATIONS: readonly OperationSpec[] = [
  {
    operationId: "AddTagsToOnPremisesInstances",
    description: "Adds tags to on-premises instances.",
    required: ["tags", "instanceNames"],
    optional: [],
  },
  {
    operationId: "BatchGetApplicationRevisions",
    description: "Gets information about one or more application revisions (maximum 25).",
    required: ["applicationName", "revisions"],
    optional: [],
  },
  {
    operationId: "BatchGetApplications",
    description: "Gets information about one or more applications (maximum 100).",
    required: ["applicationNames"],
    optional: [],
  },
  {
    operationId: "BatchGetDeploymentGroups",
    description: "Gets information about one or more deployment groups.",
    required: ["applicationName", "deploymentGroupNames"],
    optional: [],
  },
  {
    operationId: "BatchGetDeploymentInstances",
    description: "Returns instances for a deployment (deprecated; use BatchGetDeploymentTargets).",
    required: ["deploymentId", "instanceIds"],
    optional: [],
  },
  {
    operationId: "BatchGetDeploymentTargets",
    description: "Returns targets associated with a deployment across all compute platforms.",
    required: [],
    optional: ["deploymentId", "targetIds"],
  },
  {
    operationId: "BatchGetDeployments",
    description: "Gets information about one or more deployments (maximum 25).",
    required: ["deploymentIds"],
    optional: [],
  },
  {
    operationId: "BatchGetOnPremisesInstances",
    description: "Gets information about one or more on-premises instances (maximum 25).",
    required: ["instanceNames"],
    optional: [],
  },
  {
    operationId: "ContinueDeployment",
    description: "Starts rerouting traffic for a blue/green deployment without waiting.",
    required: [],
    optional: ["deploymentId", "deploymentWaitType"],
  },
  {
    operationId: "CreateApplication",
    description: "Creates an application.",
    required: ["applicationName"],
    optional: ["computePlatform", "tags"],
  },
  {
    operationId: "CreateDeployment",
    description: "Deploys an application revision through a deployment group.",
    required: ["applicationName"],
    optional: [
      "deploymentGroupName",
      "revision",
      "deploymentConfigName",
      "description",
      "ignoreApplicationStopFailures",
      "targetInstances",
      "autoRollbackConfiguration",
      "updateOutdatedInstancesOnly",
      "fileExistsBehavior",
      "overrideAlarmConfiguration",
    ],
  },
  {
    operationId: "CreateDeploymentConfig",
    description: "Creates a deployment configuration.",
    required: ["deploymentConfigName"],
    optional: ["minimumHealthyHosts", "trafficRoutingConfig", "computePlatform"],
  },
  {
    operationId: "CreateDeploymentGroup",
    description: "Creates a deployment group for an application.",
    required: ["applicationName", "deploymentGroupName", "serviceRoleArn"],
    optional: [
      "deploymentConfigName",
      "ec2TagFilters",
      "onPremisesInstanceTagFilters",
      "autoScalingGroups",
      "triggerConfigurations",
      "alarmConfiguration",
      "autoRollbackConfiguration",
      "outdatedInstancesStrategy",
      "deploymentStyle",
      "blueGreenDeploymentConfiguration",
      "loadBalancerInfo",
      "ec2TagSet",
      "ecsServices",
      "onPremisesTagSet",
      "tags",
    ],
  },
  {
    operationId: "DeleteApplication",
    description: "Deletes an application.",
    required: ["applicationName"],
    optional: [],
  },
  {
    operationId: "DeleteDeploymentConfig",
    description: "Deletes a deployment configuration that is not in use.",
    required: ["deploymentConfigName"],
    optional: [],
  },
  {
    operationId: "DeleteDeploymentGroup",
    description: "Deletes a deployment group.",
    required: ["applicationName", "deploymentGroupName"],
    optional: [],
  },
  {
    operationId: "DeleteGitHubAccountToken",
    description: "Deletes a GitHub account connection.",
    required: [],
    optional: ["tokenName"],
  },
  {
    operationId: "DeleteResourcesByExternalId",
    description: "Deletes resources linked to an external ID.",
    required: [],
    optional: ["externalId"],
  },
  {
    operationId: "DeregisterOnPremisesInstance",
    description: "Deregisters an on-premises instance.",
    required: ["instanceName"],
    optional: [],
  },
  {
    operationId: "GetApplication",
    description: "Gets information about an application.",
    required: ["applicationName"],
    optional: [],
  },
  {
    operationId: "GetApplicationRevision",
    description: "Gets information about an application revision.",
    required: ["applicationName", "revision"],
    optional: [],
  },
  {
    operationId: "GetDeployment",
    description: "Gets information about a deployment.",
    required: ["deploymentId"],
    optional: [],
  },
  {
    operationId: "GetDeploymentConfig",
    description: "Gets information about a deployment configuration.",
    required: ["deploymentConfigName"],
    optional: [],
  },
  {
    operationId: "GetDeploymentGroup",
    description: "Gets information about a deployment group.",
    required: ["applicationName", "deploymentGroupName"],
    optional: [],
  },
  {
    operationId: "GetDeploymentInstance",
    description: "Gets information about an instance as part of a deployment (deprecated).",
    required: ["deploymentId", "instanceId"],
    optional: [],
  },
  {
    operationId: "GetDeploymentTarget",
    description: "Returns information about a deployment target.",
    required: [],
    optional: ["deploymentId", "targetId"],
  },
  {
    operationId: "GetOnPremisesInstance",
    description: "Gets information about an on-premises instance.",
    required: ["instanceName"],
    optional: [],
  },
  {
    operationId: "ListApplicationRevisions",
    description: "Lists information about revisions for an application.",
    required: ["applicationName"],
    optional: ["sortBy", "sortOrder", "s3Bucket", "s3KeyPrefix", "deployed", "nextToken"],
    pagination: true,
  },
  {
    operationId: "ListApplications",
    description: "Lists the applications registered with the account.",
    required: [],
    optional: ["nextToken"],
    pagination: true,
  },
  {
    operationId: "ListDeploymentConfigs",
    description: "Lists the deployment configurations for the account.",
    required: [],
    optional: ["nextToken"],
    pagination: true,
  },
  {
    operationId: "ListDeploymentGroups",
    description: "Lists the deployment groups for an application.",
    required: ["applicationName"],
    optional: ["nextToken"],
    pagination: true,
  },
  {
    operationId: "ListDeploymentInstances",
    description: "Lists the instances for a deployment (deprecated).",
    required: ["deploymentId"],
    optional: ["nextToken", "instanceStatusFilter", "instanceTypeFilter"],
    pagination: true,
  },
  {
    operationId: "ListDeploymentTargets",
    description: "Returns target IDs associated with a deployment.",
    required: [],
    optional: ["deploymentId", "nextToken", "targetFilters"],
  },
  {
    operationId: "ListDeployments",
    description: "Lists the deployments in a deployment group for an application.",
    required: [],
    optional: [
      "applicationName",
      "deploymentGroupName",
      "externalId",
      "includeOnlyStatuses",
      "createTimeRange",
      "nextToken",
    ],
    pagination: true,
  },
  {
    operationId: "ListGitHubAccountTokenNames",
    description: "Lists the names of stored GitHub account connections.",
    required: [],
    optional: ["nextToken"],
  },
  {
    operationId: "ListOnPremisesInstances",
    description: "Gets a list of on-premises instance names.",
    required: [],
    optional: ["registrationStatus", "tagFilters", "nextToken"],
  },
  {
    operationId: "ListTagsForResource",
    description: "Returns the tags for the resource identified by an ARN.",
    required: ["ResourceArn"],
    optional: ["NextToken"],
  },
  {
    operationId: "PutLifecycleEventHookExecutionStatus",
    description: "Sets the result of a Lambda validation function for a lifecycle hook.",
    required: [],
    optional: ["deploymentId", "lifecycleEventHookExecutionId", "status"],
  },
  {
    operationId: "RegisterApplicationRevision",
    description: "Registers a revision for an application.",
    required: ["applicationName", "revision"],
    optional: ["description"],
  },
  {
    operationId: "RegisterOnPremisesInstance",
    description: "Registers an on-premises instance.",
    required: ["instanceName"],
    optional: ["iamSessionArn", "iamUserArn"],
  },
  {
    operationId: "RemoveTagsFromOnPremisesInstances",
    description: "Removes tags from on-premises instances.",
    required: ["tags", "instanceNames"],
    optional: [],
  },
  {
    operationId: "SkipWaitTimeForInstanceTermination",
    description: "Skips the wait time before terminating blue/green instances (deprecated).",
    required: [],
    optional: ["deploymentId"],
  },
  {
    operationId: "StopDeployment",
    description: "Attempts to stop an ongoing deployment.",
    required: ["deploymentId"],
    optional: ["autoRollbackEnabled"],
  },
  {
    operationId: "TagResource",
    description: "Associates tags with the resource identified by an ARN.",
    required: ["ResourceArn", "Tags"],
    optional: [],
  },
  {
    operationId: "UntagResource",
    description: "Disassociates tags from the resource identified by an ARN.",
    required: ["ResourceArn", "TagKeys"],
    optional: [],
  },
  {
    operationId: "UpdateApplication",
    description: "Changes the name of an application.",
    required: [],
    optional: ["applicationName", "newApplicationName"],
  },
  {
    operationId: "UpdateDeploymentGroup",
    description: "Changes information about a deployment group.",
    required: ["applicationName", "currentDeploymentGroupName"],
    optional: [
      "newDeploymentGroupName",
      "deploymentConfigName",
      "ec2TagFilters",
      "onPremisesInstanceTagFilters",
      "autoScalingGroups",
      "serviceRoleArn",
      "triggerConfigurations",
      "alarmConfiguration",
      "autoRollbackConfiguration",
      "outdatedInstancesStrategy",
      "deploymentStyle",
      "blueGreenDeploymentConfiguration",
      "loadBalancerInfo",
      "ec2TagSet",
      "ecsServices",
      "onPremisesTagSet",
    ],
  },
];

/** Identifier of one operation. */
export type OperationId = string;

/** Every operation identifier, in specification order. */
export const OPERATION_IDS: readonly OperationId[] = OPERATIONS.map((op) => op.operationId);

/** Looks an operation up by identifier. */
export function findOperation(operationId: OperationId): OperationSpec | undefined {
  return OPERATIONS.find((op) => op.operationId === operationId);
}

/** Builds the `X-Amz-Target` header value of an operation. */
export function operationTarget(operationId: OperationId): string {
  return `${SERVICE_TARGET_PREFIX}.${operationId}`;
}
