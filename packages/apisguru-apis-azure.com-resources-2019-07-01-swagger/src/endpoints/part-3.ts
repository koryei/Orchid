import type { EndpointRow } from "./types";

const SCOPE = "/{scope}/providers/Microsoft.Resources/deployments";

/** Subscription-wide resources, tags, resource-id and scope operations. */
export const ENDPOINT_ROWS_3: readonly EndpointRow[] = [
  ["GET", "/subscriptions/{subscriptionId}/resources", "Resources_List"],
  ["GET", "/subscriptions/{subscriptionId}/tagNames", "Tags_List"],
  ["DELETE", "/subscriptions/{subscriptionId}/tagNames/{tagName}", "Tags_Delete"],
  ["PUT", "/subscriptions/{subscriptionId}/tagNames/{tagName}", "Tags_CreateOrUpdate"],
  ["DELETE", "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}", "Tags_DeleteValue"],
  ["PUT", "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}", "Tags_CreateOrUpdateValue"],
  ["DELETE", "/{resourceId}", "Resources_DeleteById"],
  ["GET", "/{resourceId}", "Resources_GetById"],
  ["HEAD", "/{resourceId}", "Resources_CheckExistenceById"],
  ["PATCH", "/{resourceId}", "Resources_UpdateById"],
  ["PUT", "/{resourceId}", "Resources_CreateOrUpdateById"],
  ["GET", `${SCOPE}/`, "Deployments_ListAtScope"],
  ["DELETE", `${SCOPE}/{deploymentName}`, "Deployments_DeleteAtScope"],
  ["GET", `${SCOPE}/{deploymentName}`, "Deployments_GetAtScope"],
  ["HEAD", `${SCOPE}/{deploymentName}`, "Deployments_CheckExistenceAtScope"],
  ["PUT", `${SCOPE}/{deploymentName}`, "Deployments_CreateOrUpdateAtScope"],
  ["POST", `${SCOPE}/{deploymentName}/cancel`, "Deployments_CancelAtScope"],
  ["POST", `${SCOPE}/{deploymentName}/exportTemplate`, "Deployments_ExportTemplateAtScope"],
  ["GET", `${SCOPE}/{deploymentName}/operations`, "DeploymentOperations_ListAtScope"],
  ["GET", `${SCOPE}/{deploymentName}/operations/{operationId}`, "DeploymentOperations_GetAtScope"],
  ["POST", `${SCOPE}/{deploymentName}/validate`, "Deployments_ValidateAtScope"],
];
