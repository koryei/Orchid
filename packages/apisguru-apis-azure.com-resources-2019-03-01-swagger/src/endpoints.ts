/**
 * Operation table of the Azure Resource Management SDK.
 *
 * Every OpenAPI operation is one short row: operations are grouped by path
 * template so a path is written once, and path parameters are read from the
 * template itself instead of being repeated per row.
 */
import { MOVE_GROUPS } from "./groups-patch";

const SUB = "/subscriptions/{subscriptionId}";
const PROVIDERS = `${SUB}/providers`;
const RG = `${SUB}/resourcegroups/{resourceGroupName}`;
const DEP = `${RG}/providers/Microsoft.Resources/deployments/{deploymentName}`;
const SUB_DEP = `${PROVIDERS}/Microsoft.Resources/deployments/{deploymentName}`;
const NESTED = `${RG}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}`;
const TAG = `${SUB}/tagNames/{tagName}`;
const TAG_VALUE = `${TAG}/tagValues/{tagValue}`;
const RESOURCE_ID = "/{resourceId}";

/** One operation inside a path group: HTTP method, operation id, body flag. */
export type Op = readonly [string, string, (1 | undefined)?];

/** A path template followed by every operation served on it. */
export type Group = readonly [string, readonly Op[]];

/** 100% of the operations defined in the OpenAPI document. */
export const GROUPS: readonly Group[] = [
  ["/providers/Microsoft.Resources/calculateTemplateHash", [["POST", "Deployments_CalculateTemplateHash", 1]]],
  ["/providers/Microsoft.Resources/operations", [["GET", "Operations_List"]]],
  [PROVIDERS, [["GET", "Providers_List"]]],
  [`${PROVIDERS}/Microsoft.Resources/deployments/`, [["GET", "Deployments_ListAtSubscriptionScope"]]],
  [
    SUB_DEP,
    [
      ["DELETE", "Deployments_DeleteAtSubscriptionScope"],
      ["GET", "Deployments_GetAtSubscriptionScope"],
      ["HEAD", "Deployments_CheckExistenceAtSubscriptionScope"],
      ["PUT", "Deployments_CreateOrUpdateAtSubscriptionScope", 1],
    ],
  ],
  [`${SUB_DEP}/cancel`, [["POST", "Deployments_CancelAtSubscriptionScope"]]],
  [`${SUB_DEP}/exportTemplate`, [["POST", "Deployments_ExportTemplateAtSubscriptionScope"]]],
  [`${SUB_DEP}/operations`, [["GET", "DeploymentOperations_ListAtSubscriptionScope"]]],
  [`${SUB_DEP}/operations/{operationId}`, [["GET", "DeploymentOperations_GetAtSubscriptionScope"]]],
  [`${SUB_DEP}/validate`, [["POST", "Deployments_ValidateAtSubscriptionScope", 1]]],
  [`${PROVIDERS}/{resourceProviderNamespace}`, [["GET", "Providers_Get"]]],
  [`${PROVIDERS}/{resourceProviderNamespace}/register`, [["POST", "Providers_Register"]]],
  [`${PROVIDERS}/{resourceProviderNamespace}/unregister`, [["POST", "Providers_Unregister"]]],
  [`${SUB}/resourceGroups/{resourceGroupName}/resources`, [["GET", "Resources_ListByResourceGroup"]]],
  [`${SUB}/resourcegroups`, [["GET", "ResourceGroups_List"]]],
  [
    RG,
    [
      ["DELETE", "ResourceGroups_Delete"],
      ["GET", "ResourceGroups_Get"],
      ["HEAD", "ResourceGroups_CheckExistence"],
      ["PATCH", "ResourceGroups_Update", 1],
      ["PUT", "ResourceGroups_CreateOrUpdate", 1],
    ],
  ],
  [`${RG}/deployments/{deploymentName}/operations`, [["GET", "DeploymentOperations_List"]]],
  [`${RG}/deployments/{deploymentName}/operations/{operationId}`, [["GET", "DeploymentOperations_Get"]]],
  [`${RG}/exportTemplate`, [["POST", "ResourceGroups_ExportTemplate", 1]]],
  [`${RG}/providers/Microsoft.Resources/deployments/`, [["GET", "Deployments_ListByResourceGroup"]]],
  [
    DEP,
    [
      ["DELETE", "Deployments_Delete"],
      ["GET", "Deployments_Get"],
      ["HEAD", "Deployments_CheckExistence"],
      ["PUT", "Deployments_CreateOrUpdate", 1],
    ],
  ],
  [`${DEP}/cancel`, [["POST", "Deployments_Cancel"]]],
  [`${DEP}/exportTemplate`, [["POST", "Deployments_ExportTemplate"]]],
  [`${DEP}/validate`, [["POST", "Deployments_Validate", 1]]],
  [
    NESTED,
    [
      ["DELETE", "Resources_Delete"],
      ["GET", "Resources_Get"],
      ["HEAD", "Resources_CheckExistence"],
      ["PATCH", "Resources_Update", 1],
      ["PUT", "Resources_CreateOrUpdate", 1],
    ],
  ],
  [`${SUB}/resources`, [["GET", "Resources_List"]]],
  [`${SUB}/tagNames`, [["GET", "Tags_List"]]],
  [
    TAG,
    [
      ["DELETE", "Tags_Delete"],
      ["PUT", "Tags_CreateOrUpdate"],
    ],
  ],
  [
    TAG_VALUE,
    [
      ["DELETE", "Tags_DeleteValue"],
      ["PUT", "Tags_CreateOrUpdateValue"],
    ],
  ],
  [
    RESOURCE_ID,
    [
      ["DELETE", "Resources_DeleteById"],
      ["GET", "Resources_GetById"],
      ["HEAD", "Resources_CheckExistenceById"],
      ["PATCH", "Resources_UpdateById", 1],
      ["PUT", "Resources_CreateOrUpdateById", 1],
    ],
  ],
  ...MOVE_GROUPS,
];
