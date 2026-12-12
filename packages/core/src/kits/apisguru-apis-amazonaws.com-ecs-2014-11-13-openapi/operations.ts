/**
 * Operation table of the Amazon ECS JSON API.
 *
 * Every operation is a `POST /` with the operation carried in the
 * `X-Amz-Target` header, so one short row per operation is enough to describe
 * the whole API surface.
 */

/** Prefix of the `X-Amz-Target` selector of the Amazon ECS JSON protocol. */
export const TARGET_PREFIX = "AmazonEC2ContainerServiceV20141113";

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

/** Union of all operation identifiers of the API. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Request path of one operation, including its `X-Amz-Target` selector. */
export function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: targetPath(operationId),
  operationId,
}));

/** camelCase convenience-method name of an operation id. */
export function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

/** snake_case MCP tool name of an operation id. */
export function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}
