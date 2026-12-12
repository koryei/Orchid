/**
 * The endpoint table of the Azure Resource Management API (`Microsoft.Resources`
 * 2019-05-01): one row per OpenAPI operation as `[method, path, operationId]`.
 *
 * Keeping the surface as data (rather than one hand-written method per
 * endpoint) is what keeps the SDK small: `SDK_ENDPOINTS`, the client methods
 * and the MCP tools are all derived from these rows.
 */

/** One table row: `[method, path, operationId]` of an OpenAPI operation. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

export { AZURE_QUERY_WIRE } from "./query-wire";

const MG = "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments";
const SUB = "/subscriptions/{subscriptionId}";
const SUB_DEPLOY = `${SUB}/providers/Microsoft.Resources/deployments`;
const RG = `${SUB}/resourcegroups/{resourceGroupName}`;
const RG_DEPLOY = `${RG}/providers/Microsoft.Resources/deployments`;
const RES = `${RG}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}`;
const TAGS = `${SUB}/tagNames/{tagName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const ENDPOINT_ROWS = [
  ["GET", `${MG}/`, "Deployments_ListAtManagementGroupScope"],
  ["DELETE", `${MG}/{deploymentName}`, "Deployments_DeleteAtManagementGroupScope"],
  ["GET", `${MG}/{deploymentName}`, "Deployments_GetAtManagementGroupScope"],
  ["HEAD", `${MG}/{deploymentName}`, "Deployments_CheckExistenceAtManagementGroupScope"],
  ["PUT", `${MG}/{deploymentName}`, "Deployments_CreateOrUpdateAtManagementGroupScope"],
  ["POST", `${MG}/{deploymentName}/cancel`, "Deployments_CancelAtManagementGroupScope"],
  ["POST", `${MG}/{deploymentName}/exportTemplate`, "Deployments_ExportTemplateAtManagementGroupScope"],
  ["GET", `${MG}/{deploymentName}/operations`, "DeploymentOperations_ListAtManagementGroupScope"],
  ["GET", `${MG}/{deploymentName}/operations/{operationId}`, "DeploymentOperations_GetAtManagementGroupScope"],
  ["POST", `${MG}/{deploymentName}/validate`, "Deployments_ValidateAtManagementGroupScope"],
  ["POST", "/providers/Microsoft.Resources/calculateTemplateHash", "Deployments_CalculateTemplateHash"],
  ["GET", "/providers/Microsoft.Resources/operations", "Operations_List"],
  ["GET", `${SUB}/providers`, "Providers_List"],
  ["GET", `${SUB_DEPLOY}/`, "Deployments_ListAtSubscriptionScope"],
  ["DELETE", `${SUB_DEPLOY}/{deploymentName}`, "Deployments_DeleteAtSubscriptionScope"],
  ["GET", `${SUB_DEPLOY}/{deploymentName}`, "Deployments_GetAtSubscriptionScope"],
  ["HEAD", `${SUB_DEPLOY}/{deploymentName}`, "Deployments_CheckExistenceAtSubscriptionScope"],
  ["PUT", `${SUB_DEPLOY}/{deploymentName}`, "Deployments_CreateOrUpdateAtSubscriptionScope"],
  ["POST", `${SUB_DEPLOY}/{deploymentName}/cancel`, "Deployments_CancelAtSubscriptionScope"],
  ["POST", `${SUB_DEPLOY}/{deploymentName}/exportTemplate`, "Deployments_ExportTemplateAtSubscriptionScope"],
  ["GET", `${SUB_DEPLOY}/{deploymentName}/operations`, "DeploymentOperations_ListAtSubscriptionScope"],
  ["GET", `${SUB_DEPLOY}/{deploymentName}/operations/{operationId}`, "DeploymentOperations_GetAtSubscriptionScope"],
  ["POST", `${SUB_DEPLOY}/{deploymentName}/validate`, "Deployments_ValidateAtSubscriptionScope"],
  ["GET", `${SUB}/providers/{resourceProviderNamespace}`, "Providers_Get"],
  ["POST", `${SUB}/providers/{resourceProviderNamespace}/register`, "Providers_Register"],
  ["POST", `${SUB}/providers/{resourceProviderNamespace}/unregister`, "Providers_Unregister"],
  ["GET", `${SUB}/resourceGroups/{resourceGroupName}/resources`, "Resources_ListByResourceGroup"],
  ["POST", `${SUB}/resourceGroups/{sourceResourceGroupName}/moveResources`, "Resources_MoveResources"],
  ["POST", `${SUB}/resourceGroups/{sourceResourceGroupName}/validateMoveResources`, "Resources_ValidateMoveResources"],
  ["GET", `${SUB}/resourcegroups`, "ResourceGroups_List"],
  ["DELETE", RG, "ResourceGroups_Delete"],
  ["GET", RG, "ResourceGroups_Get"],
  ["HEAD", RG, "ResourceGroups_CheckExistence"],
  ["PATCH", RG, "ResourceGroups_Update"],
  ["PUT", RG, "ResourceGroups_CreateOrUpdate"],
  ["GET", `${RG}/deployments/{deploymentName}/operations`, "DeploymentOperations_List"],
  ["GET", `${RG}/deployments/{deploymentName}/operations/{operationId}`, "DeploymentOperations_Get"],
  ["POST", `${RG}/exportTemplate`, "ResourceGroups_ExportTemplate"],
  ["GET", `${RG_DEPLOY}/`, "Deployments_ListByResourceGroup"],
  ["DELETE", `${RG_DEPLOY}/{deploymentName}`, "Deployments_Delete"],
  ["GET", `${RG_DEPLOY}/{deploymentName}`, "Deployments_Get"],
  ["HEAD", `${RG_DEPLOY}/{deploymentName}`, "Deployments_CheckExistence"],
  ["PUT", `${RG_DEPLOY}/{deploymentName}`, "Deployments_CreateOrUpdate"],
  ["POST", `${RG_DEPLOY}/{deploymentName}/cancel`, "Deployments_Cancel"],
  ["POST", `${RG_DEPLOY}/{deploymentName}/exportTemplate`, "Deployments_ExportTemplate"],
  ["POST", `${RG_DEPLOY}/{deploymentName}/validate`, "Deployments_Validate"],
  ["DELETE", RES, "Resources_Delete"],
  ["GET", RES, "Resources_Get"],
  ["HEAD", RES, "Resources_CheckExistence"],
  ["PATCH", RES, "Resources_Update"],
  ["PUT", RES, "Resources_CreateOrUpdate"],
  ["GET", `${SUB}/resources`, "Resources_List"],
  ["GET", `${SUB}/tagNames`, "Tags_List"],
  ["DELETE", TAGS, "Tags_Delete"],
  ["PUT", TAGS, "Tags_CreateOrUpdate"],
  ["DELETE", `${TAGS}/tagValues/{tagValue}`, "Tags_DeleteValue"],
  ["PUT", `${TAGS}/tagValues/{tagValue}`, "Tags_CreateOrUpdateValue"],
  ["DELETE", "/{resourceId}", "Resources_DeleteById"],
  ["GET", "/{resourceId}", "Resources_GetById"],
  ["HEAD", "/{resourceId}", "Resources_CheckExistenceById"],
  ["PATCH", "/{resourceId}", "Resources_UpdateById"],
  ["PUT", "/{resourceId}", "Resources_CreateOrUpdateById"],
] as const;

/** Query parameter names accepted per operation id (OpenAPI optional params). */
export const QUERY_PARAMS: Readonly<Record<string, readonly string[]>> = {
  Deployments_ListAtManagementGroupScope: ["filter", "top"],
  DeploymentOperations_ListAtManagementGroupScope: ["top"],
  Providers_List: ["top", "expand"],
  Deployments_ListAtSubscriptionScope: ["filter", "top"],
  DeploymentOperations_ListAtSubscriptionScope: ["top"],
  Providers_Get: ["expand"],
  Resources_ListByResourceGroup: ["filter", "expand", "top"],
  ResourceGroups_List: ["filter", "top"],
  DeploymentOperations_List: ["top"],
  Deployments_ListByResourceGroup: ["filter", "top"],
  Resources_List: ["filter", "expand", "top"],
};

/** Operations whose OpenAPI description declares a JSON request body. */
export const BODY_OPERATIONS: ReadonlySet<string> = new Set<string>([
  "Deployments_CreateOrUpdateAtManagementGroupScope",
  "Deployments_ValidateAtManagementGroupScope",
  "Deployments_CalculateTemplateHash",
  "Deployments_CreateOrUpdateAtSubscriptionScope",
  "Deployments_ValidateAtSubscriptionScope",
  "Resources_MoveResources",
  "Resources_ValidateMoveResources",
  "ResourceGroups_Update",
  "ResourceGroups_CreateOrUpdate",
  "ResourceGroups_ExportTemplate",
  "Deployments_CreateOrUpdate",
  "Deployments_Validate",
  "Resources_Update",
  "Resources_CreateOrUpdate",
  "Resources_UpdateById",
  "Resources_CreateOrUpdateById",
]);
