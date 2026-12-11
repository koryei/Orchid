import type { Row } from "./types";

/** Generic resources, tags and resource-by-id operations. */
export const PART_3: readonly Row[] = [
  [
    "DELETE",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
    "Resources_Delete",
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
    "Resources_Get",
  ],
  [
    "HEAD",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
    "Resources_CheckExistence",
  ],
  [
    "PATCH",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
    "Resources_Update",
  ],
  [
    "PUT",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
    "Resources_CreateOrUpdate",
  ],
  ["GET", "/subscriptions/{subscriptionId}/resources", "Resources_List"],
  ["GET", "/subscriptions/{subscriptionId}/tagNames", "Tags_List"],
  ["DELETE", "/subscriptions/{subscriptionId}/tagNames/{tagName}", "Tags_Delete"],
  ["PUT", "/subscriptions/{subscriptionId}/tagNames/{tagName}", "Tags_CreateOrUpdate"],
  [
    "DELETE",
    "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}",
    "Tags_DeleteValue",
  ],
  [
    "PUT",
    "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}",
    "Tags_CreateOrUpdateValue",
  ],
  ["DELETE", "/{resourceId}", "Resources_DeleteById"],
  ["GET", "/{resourceId}", "Resources_GetById"],
  ["HEAD", "/{resourceId}", "Resources_CheckExistenceById"],
  ["PATCH", "/{resourceId}", "Resources_UpdateById"],
  ["PUT", "/{resourceId}", "Resources_CreateOrUpdateById"],
];
