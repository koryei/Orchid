import type { EndpointRow } from "./types";

const MG = "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments";
const TENANT = "/providers/Microsoft.Resources/deployments";

/** Management-group and tenant-scope operations. */
export const ENDPOINT_ROWS_1: readonly EndpointRow[] = [
  ["GET", "/providers", "Providers_ListAtTenantScope"],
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
  ["GET", `${TENANT}/`, "Deployments_ListAtTenantScope"],
  ["DELETE", `${TENANT}/{deploymentName}`, "Deployments_DeleteAtTenantScope"],
  ["GET", `${TENANT}/{deploymentName}`, "Deployments_GetAtTenantScope"],
  ["HEAD", `${TENANT}/{deploymentName}`, "Deployments_CheckExistenceAtTenantScope"],
  ["PUT", `${TENANT}/{deploymentName}`, "Deployments_CreateOrUpdateAtTenantScope"],
  ["POST", `${TENANT}/{deploymentName}/cancel`, "Deployments_CancelAtTenantScope"],
  ["POST", `${TENANT}/{deploymentName}/exportTemplate`, "Deployments_ExportTemplateAtTenantScope"],
  ["GET", `${TENANT}/{deploymentName}/operations`, "DeploymentOperations_ListAtTenantScope"],
  ["GET", `${TENANT}/{deploymentName}/operations/{operationId}`, "DeploymentOperations_GetAtTenantScope"],
  ["POST", `${TENANT}/{deploymentName}/validate`, "Deployments_ValidateAtTenantScope"],
  ["GET", "/providers/Microsoft.Resources/operations", "Operations_List"],
  ["GET", "/providers/{resourceProviderNamespace}", "Providers_GetAtTenantScope"],
];
