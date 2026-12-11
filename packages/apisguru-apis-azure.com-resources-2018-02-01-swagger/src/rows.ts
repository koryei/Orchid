/**
 * The compact route table. One line per OpenAPI operation:
 * `<METHOD> <path> <methodName>`.
 *
 * Keeping every endpoint as a single short string is what lets the SDK expose
 * 41 typed methods from one generic request implementation instead of 41
 * hand-written wrappers.
 */
const TABLE = `POST /providers/Microsoft.Resources/calculateTemplateHash calculateTemplateHash
GET /subscriptions/{subscriptionId}/providers listProviders
GET /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace} getProvider
POST /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/register registerProvider
POST /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/unregister unregisterProvider
GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/resources listResourcesByResourceGroup
POST /subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/moveResources moveResources
POST /subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/validateMoveResources validateMoveResources
GET /subscriptions/{subscriptionId}/resourcegroups listResourceGroups
DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName} deleteResourceGroup
GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName} getResourceGroup
HEAD /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName} checkResourceGroupExistence
PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName} updateResourceGroup
PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName} createOrUpdateResourceGroup
GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations listDeploymentOperations
GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations/{operationId} getDeploymentOperation
POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/exportTemplate exportResourceGroupTemplate
GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/ listDeploymentsByResourceGroup
DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName} deleteDeployment
GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName} getDeployment
HEAD /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName} checkDeploymentExistence
PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName} createOrUpdateDeployment
POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel cancelDeployment
POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate exportDeploymentTemplate
POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/validate validateDeployment
DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName} deleteResource
GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName} getResource
HEAD /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName} checkResourceExistence
PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName} updateResource
PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName} createOrUpdateResource
GET /subscriptions/{subscriptionId}/resources listResources
GET /subscriptions/{subscriptionId}/tagNames listTags
DELETE /subscriptions/{subscriptionId}/tagNames/{tagName} deleteTag
PUT /subscriptions/{subscriptionId}/tagNames/{tagName} createOrUpdateTag
DELETE /subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue} deleteTagValue
PUT /subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue} createOrUpdateTagValue
DELETE /{resourceId} deleteResourceById
GET /{resourceId} getResourceById
HEAD /{resourceId} checkResourceExistenceById
PATCH /{resourceId} updateResourceById
PUT /{resourceId} createOrUpdateResourceById`;

/** One parsed endpoint: HTTP method, path template and generated method name. */
export interface RouteRow {
  readonly method: string;
  readonly path: string;
  readonly name: string;
}

/** Parsed route table: one row per OpenAPI operation, in spec order. */
export const ROWS: readonly RouteRow[] = TABLE.split("\n").map((line) => {
  const [method, path, name] = line.split(" ") as [string, string, string];
  return { method, path, name };
});
