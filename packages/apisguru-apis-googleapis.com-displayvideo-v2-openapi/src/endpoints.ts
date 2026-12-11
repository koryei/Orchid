/**
 * Operation table of the Display & Video 360 API v2.
 *
 * Every `(METHOD, path)` pair of the OpenAPI document is one short row so the
 * SDK and the MCP server can both be built from the same source of truth.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type OperationRow = readonly [
  method: string,
  path: string,
  operationId: string,
  hasBody?: boolean
];

export const OPERATIONS: readonly OperationRow[] = [
  ["GET", "/download/{resourceName}", "displayvideo.media.download"],
  ["POST", "/media/{resourceName}", "displayvideo.media.upload", true],
  ["GET", "/v2/advertisers", "displayvideo.advertisers.list"],
  ["POST", "/v2/advertisers", "displayvideo.advertisers.create", true],
  ["DELETE", "/v2/advertisers/{advertiserId}", "displayvideo.advertisers.delete"],
  ["GET", "/v2/advertisers/{advertiserId}", "displayvideo.advertisers.get"],
  ["PATCH", "/v2/advertisers/{advertiserId}", "displayvideo.advertisers.patch", true],
  ["POST", "/v2/advertisers/{advertiserId}/assets", "displayvideo.advertisers.assets.upload", true],
  ["GET", "/v2/advertisers/{advertiserId}/campaigns", "displayvideo.advertisers.campaigns.list"],
  ["POST", "/v2/advertisers/{advertiserId}/campaigns", "displayvideo.advertisers.campaigns.create", true],
  ["DELETE", "/v2/advertisers/{advertiserId}/campaigns/{campaignId}", "displayvideo.advertisers.campaigns.delete"],
  ["GET", "/v2/advertisers/{advertiserId}/campaigns/{campaignId}", "displayvideo.advertisers.campaigns.get"],
  ["PATCH", "/v2/advertisers/{advertiserId}/campaigns/{campaignId}", "displayvideo.advertisers.campaigns.patch", true],
  ["GET", "/v2/advertisers/{advertiserId}/campaigns/{campaignId}/targetingTypes/{targetingType}/assignedTargetingOptions", "displayvideo.advertisers.campaigns.targetingTypes.assignedTargetingOptions.list"],
  ["GET", "/v2/advertisers/{advertiserId}/campaigns/{campaignId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}", "displayvideo.advertisers.campaigns.targetingTypes.assignedTargetingOptions.get"],
  ["GET", "/v2/advertisers/{advertiserId}/campaigns/{campaignId}:listAssignedTargetingOptions", "displayvideo.advertisers.campaigns.listAssignedTargetingOptions"],
  ["GET", "/v2/advertisers/{advertiserId}/channels", "displayvideo.advertisers.channels.list"],
  ["POST", "/v2/advertisers/{advertiserId}/channels", "displayvideo.advertisers.channels.create", true],
  ["PATCH", "/v2/advertisers/{advertiserId}/channels/{channelId}", "displayvideo.advertisers.channels.patch", true],
  ["GET", "/v2/advertisers/{advertiserId}/channels/{channelId}/sites", "displayvideo.advertisers.channels.sites.list"],
  ["DELETE", "/v2/advertisers/{advertiserId}/channels/{channelId}/sites/{urlOrAppId}", "displayvideo.advertisers.channels.sites.delete"],
  ["POST", "/v2/advertisers/{advertiserId}/channels/{channelId}/sites:bulkEdit", "displayvideo.advertisers.channels.sites.bulkEdit", true],
  ["POST", "/v2/advertisers/{advertiserId}/channels/{channelId}/sites:replace", "displayvideo.advertisers.channels.sites.replace", true],
  ["GET", "/v2/advertisers/{advertiserId}/creatives", "displayvideo.advertisers.creatives.list"],
  ["POST", "/v2/advertisers/{advertiserId}/creatives", "displayvideo.advertisers.creatives.create", true],
  ["DELETE", "/v2/advertisers/{advertiserId}/creatives/{creativeId}", "displayvideo.advertisers.creatives.delete"],
  ["GET", "/v2/advertisers/{advertiserId}/creatives/{creativeId}", "displayvideo.advertisers.creatives.get"],
  ["PATCH", "/v2/advertisers/{advertiserId}/creatives/{creativeId}", "displayvideo.advertisers.creatives.patch", true],
  ["GET", "/v2/advertisers/{advertiserId}/insertionOrders", "displayvideo.advertisers.insertionOrders.list"],
  ["POST", "/v2/advertisers/{advertiserId}/insertionOrders", "displayvideo.advertisers.insertionOrders.create", true],
  ["DELETE", "/v2/advertisers/{advertiserId}/insertionOrders/{insertionOrderId}", "displayvideo.advertisers.insertionOrders.delete"],
  ["GET", "/v2/advertisers/{advertiserId}/insertionOrders/{insertionOrderId}", "displayvideo.advertisers.insertionOrders.get"],
  ["PATCH", "/v2/advertisers/{advertiserId}/insertionOrders/{insertionOrderId}", "displayvideo.advertisers.insertionOrders.patch", true],
  ["GET", "/v2/advertisers/{advertiserId}/insertionOrders/{insertionOrderId}/targetingTypes/{targetingType}/assignedTargetingOptions", "displayvideo.advertisers.insertionOrders.targetingTypes.assignedTargetingOptions.list"],
  ["POST", "/v2/advertisers/{advertiserId}/insertionOrders/{insertionOrderId}/targetingTypes/{targetingType}/assignedTargetingOptions", "displayvideo.advertisers.insertionOrders.targetingTypes.assignedTargetingOptions.create", true],
  ["DELETE", "/v2/advertisers/{advertiserId}/insertionOrders/{insertionOrderId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}", "displayvideo.advertisers.insertionOrders.targetingTypes.assignedTargetingOptions.delete"],
  ["GET", "/v2/advertisers/{advertiserId}/insertionOrders/{insertionOrderId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}", "displayvideo.advertisers.insertionOrders.targetingTypes.assignedTargetingOptions.get"],
  ["GET", "/v2/advertisers/{advertiserId}/insertionOrders/{insertionOrderId}:listAssignedTargetingOptions", "displayvideo.advertisers.insertionOrders.listAssignedTargetingOptions"],
  ["GET", "/v2/advertisers/{advertiserId}/invoices", "displayvideo.advertisers.invoices.list"],
  ["GET", "/v2/advertisers/{advertiserId}/invoices:lookupInvoiceCurrency", "displayvideo.advertisers.invoices.lookupInvoiceCurrency"],
  ["GET", "/v2/advertisers/{advertiserId}/lineItems", "displayvideo.advertisers.lineItems.list"],
  ["POST", "/v2/advertisers/{advertiserId}/lineItems", "displayvideo.advertisers.lineItems.create", true],
  ["DELETE", "/v2/advertisers/{advertiserId}/lineItems/{lineItemId}", "displayvideo.advertisers.lineItems.delete"],
  ["GET", "/v2/advertisers/{advertiserId}/lineItems/{lineItemId}", "displayvideo.advertisers.lineItems.get"],
  ["PATCH", "/v2/advertisers/{advertiserId}/lineItems/{lineItemId}", "displayvideo.advertisers.lineItems.patch", true],
  ["GET", "/v2/advertisers/{advertiserId}/lineItems/{lineItemId}/targetingTypes/{targetingType}/assignedTargetingOptions", "displayvideo.advertisers.lineItems.targetingTypes.assignedTargetingOptions.list"],
  ["POST", "/v2/advertisers/{advertiserId}/lineItems/{lineItemId}/targetingTypes/{targetingType}/assignedTargetingOptions", "displayvideo.advertisers.lineItems.targetingTypes.assignedTargetingOptions.create", true],
  ["DELETE", "/v2/advertisers/{advertiserId}/lineItems/{lineItemId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}", "displayvideo.advertisers.lineItems.targetingTypes.assignedTargetingOptions.delete"],
  ["GET", "/v2/advertisers/{advertiserId}/lineItems/{lineItemId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}", "displayvideo.advertisers.lineItems.targetingTypes.assignedTargetingOptions.get"],
  ["POST", "/v2/advertisers/{advertiserId}/lineItems/{lineItemId}:duplicate", "displayvideo.advertisers.lineItems.duplicate", true],
  ["POST", "/v2/advertisers/{advertiserId}/lineItems:bulkEditAssignedTargetingOptions", "displayvideo.advertisers.lineItems.bulkEditAssignedTargetingOptions", true],
  ["GET", "/v2/advertisers/{advertiserId}/lineItems:bulkListAssignedTargetingOptions", "displayvideo.advertisers.lineItems.bulkListAssignedTargetingOptions"],
  ["POST", "/v2/advertisers/{advertiserId}/lineItems:bulkUpdate", "displayvideo.advertisers.lineItems.bulkUpdate", true],
  ["POST", "/v2/advertisers/{advertiserId}/lineItems:generateDefault", "displayvideo.advertisers.lineItems.generateDefault", true],
  ["GET", "/v2/advertisers/{advertiserId}/locationLists", "displayvideo.advertisers.locationLists.list"],
  ["POST", "/v2/advertisers/{advertiserId}/locationLists", "displayvideo.advertisers.locationLists.create", true],
  ["PATCH", "/v2/advertisers/{advertiserId}/locationLists/{locationListId}", "displayvideo.advertisers.locationLists.patch", true],
  ["GET", "/v2/advertisers/{advertiserId}/locationLists/{locationListId}/assignedLocations", "displayvideo.advertisers.locationLists.assignedLocations.list"],
  ["POST", "/v2/advertisers/{advertiserId}/locationLists/{locationListId}/assignedLocations", "displayvideo.advertisers.locationLists.assignedLocations.create", true],
  ["DELETE", "/v2/advertisers/{advertiserId}/locationLists/{locationListId}/assignedLocations/{assignedLocationId}", "displayvideo.advertisers.locationLists.assignedLocations.delete"],
  ["POST", "/v2/advertisers/{advertiserId}/locationLists/{locationListId}/assignedLocations:bulkEdit", "displayvideo.advertisers.locationLists.assignedLocations.bulkEdit", true],
  ["GET", "/v2/advertisers/{advertiserId}/manualTriggers", "displayvideo.advertisers.manualTriggers.list"],
  ["POST", "/v2/advertisers/{advertiserId}/manualTriggers", "displayvideo.advertisers.manualTriggers.create", true],
  ["GET", "/v2/advertisers/{advertiserId}/manualTriggers/{triggerId}", "displayvideo.advertisers.manualTriggers.get"],
  ["PATCH", "/v2/advertisers/{advertiserId}/manualTriggers/{triggerId}", "displayvideo.advertisers.manualTriggers.patch", true],
  ["POST", "/v2/advertisers/{advertiserId}/manualTriggers/{triggerId}:activate", "displayvideo.advertisers.manualTriggers.activate", true],
  ["POST", "/v2/advertisers/{advertiserId}/manualTriggers/{triggerId}:deactivate", "displayvideo.advertisers.manualTriggers.deactivate", true],
  ["GET", "/v2/advertisers/{advertiserId}/negativeKeywordLists", "displayvideo.advertisers.negativeKeywordLists.list"],
  ["POST", "/v2/advertisers/{advertiserId}/negativeKeywordLists", "displayvideo.advertisers.negativeKeywordLists.create", true],
  ["PATCH", "/v2/advertisers/{advertiserId}/negativeKeywordLists/{negativeKeywordListId}", "displayvideo.advertisers.negativeKeywordLists.patch", true],
  ["GET", "/v2/advertisers/{advertiserId}/negativeKeywordLists/{negativeKeywordListId}/negativeKeywords", "displayvideo.advertisers.negativeKeywordLists.negativeKeywords.list"],
  ["DELETE", "/v2/advertisers/{advertiserId}/negativeKeywordLists/{negativeKeywordListId}/negativeKeywords/{keywordValue}", "displayvideo.advertisers.negativeKeywordLists.negativeKeywords.delete"],
  ["POST", "/v2/advertisers/{advertiserId}/negativeKeywordLists/{negativeKeywordListId}/negativeKeywords:bulkEdit", "displayvideo.advertisers.negativeKeywordLists.negativeKeywords.bulkEdit", true],
  ["POST", "/v2/advertisers/{advertiserId}/negativeKeywordLists/{negativeKeywordListId}/negativeKeywords:replace", "displayvideo.advertisers.negativeKeywordLists.negativeKeywords.replace", true],
  ["GET", "/v2/advertisers/{advertiserId}/targetingTypes/{targetingType}/assignedTargetingOptions", "displayvideo.advertisers.targetingTypes.assignedTargetingOptions.list"],
  ["POST", "/v2/advertisers/{advertiserId}/targetingTypes/{targetingType}/assignedTargetingOptions", "displayvideo.advertisers.targetingTypes.assignedTargetingOptions.create", true],
  ["DELETE", "/v2/advertisers/{advertiserId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}", "displayvideo.advertisers.targetingTypes.assignedTargetingOptions.delete"],
  ["GET", "/v2/advertisers/{advertiserId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}", "displayvideo.advertisers.targetingTypes.assignedTargetingOptions.get"],
  ["GET", "/v2/advertisers/{advertiserId}/youtubeAdGroupAds", "displayvideo.advertisers.youtubeAdGroupAds.list"],
  ["GET", "/v2/advertisers/{advertiserId}/youtubeAdGroupAds/{youtubeAdGroupAdId}", "displayvideo.advertisers.youtubeAdGroupAds.get"],
  ["GET", "/v2/advertisers/{advertiserId}/youtubeAdGroups", "displayvideo.advertisers.youtubeAdGroups.list"],
  ["GET", "/v2/advertisers/{advertiserId}/youtubeAdGroups/{youtubeAdGroupId}", "displayvideo.advertisers.youtubeAdGroups.get"],
  ["GET", "/v2/advertisers/{advertiserId}/youtubeAdGroups/{youtubeAdGroupId}/targetingTypes/{targetingType}/assignedTargetingOptions", "displayvideo.advertisers.youtubeAdGroups.targetingTypes.assignedTargetingOptions.list"],
  ["GET", "/v2/advertisers/{advertiserId}/youtubeAdGroups/{youtubeAdGroupId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}", "displayvideo.advertisers.youtubeAdGroups.targetingTypes.assignedTargetingOptions.get"],
  ["GET", "/v2/advertisers/{advertiserId}/youtubeAdGroups:bulkListAdGroupAssignedTargetingOptions", "displayvideo.advertisers.youtubeAdGroups.bulkListAdGroupAssignedTargetingOptions"],
  ["GET", "/v2/advertisers/{advertiserId}:audit", "displayvideo.advertisers.audit"],
  ["POST", "/v2/advertisers/{advertiserId}:editAssignedTargetingOptions", "displayvideo.advertisers.editAssignedTargetingOptions", true],
  ["GET", "/v2/advertisers/{advertiserId}:listAssignedTargetingOptions", "displayvideo.advertisers.listAssignedTargetingOptions"],
  ["GET", "/v2/combinedAudiences", "displayvideo.combinedAudiences.list"],
  ["GET", "/v2/combinedAudiences/{combinedAudienceId}", "displayvideo.combinedAudiences.get"],
  ["GET", "/v2/customBiddingAlgorithms", "displayvideo.customBiddingAlgorithms.list"],
  ["POST", "/v2/customBiddingAlgorithms", "displayvideo.customBiddingAlgorithms.create", true],
  ["GET", "/v2/customBiddingAlgorithms/{customBiddingAlgorithmId}", "displayvideo.customBiddingAlgorithms.get"],
  ["PATCH", "/v2/customBiddingAlgorithms/{customBiddingAlgorithmId}", "displayvideo.customBiddingAlgorithms.patch", true],
  ["GET", "/v2/customBiddingAlgorithms/{customBiddingAlgorithmId}/scripts", "displayvideo.customBiddingAlgorithms.scripts.list"],
  ["POST", "/v2/customBiddingAlgorithms/{customBiddingAlgorithmId}/scripts", "displayvideo.customBiddingAlgorithms.scripts.create", true],
  ["GET", "/v2/customBiddingAlgorithms/{customBiddingAlgorithmId}/scripts/{customBiddingScriptId}", "displayvideo.customBiddingAlgorithms.scripts.get"],
  ["GET", "/v2/customBiddingAlgorithms/{customBiddingAlgorithmId}:uploadScript", "displayvideo.customBiddingAlgorithms.uploadScript"],
  ["GET", "/v2/customLists", "displayvideo.customLists.list"],
  ["GET", "/v2/customLists/{customListId}", "displayvideo.customLists.get"],
  ["GET", "/v2/firstAndThirdPartyAudiences", "displayvideo.firstAndThirdPartyAudiences.list"],
  ["POST", "/v2/firstAndThirdPartyAudiences", "displayvideo.firstAndThirdPartyAudiences.create", true],
  ["GET", "/v2/firstAndThirdPartyAudiences/{firstAndThirdPartyAudienceId}", "displayvideo.firstAndThirdPartyAudiences.get"],
  ["PATCH", "/v2/firstAndThirdPartyAudiences/{firstAndThirdPartyAudienceId}", "displayvideo.firstAndThirdPartyAudiences.patch", true],
  ["POST", "/v2/firstAndThirdPartyAudiences/{firstAndThirdPartyAudienceId}:editCustomerMatchMembers", "displayvideo.firstAndThirdPartyAudiences.editCustomerMatchMembers", true],
  ["GET", "/v2/floodlightGroups/{floodlightGroupId}", "displayvideo.floodlightGroups.get"],
  ["GET", "/v2/floodlightGroups/{floodlightGroupId}/floodlightActivities", "displayvideo.floodlightGroups.floodlightActivities.list"],
  ["GET", "/v2/floodlightGroups/{floodlightGroupId}/floodlightActivities/{floodlightActivityId}", "displayvideo.floodlightGroups.floodlightActivities.get"],
  ["GET", "/v2/googleAudiences", "displayvideo.googleAudiences.list"],
  ["GET", "/v2/googleAudiences/{googleAudienceId}", "displayvideo.googleAudiences.get"],
  ["GET", "/v2/guaranteedOrders", "displayvideo.guaranteedOrders.list"],
  ["POST", "/v2/guaranteedOrders", "displayvideo.guaranteedOrders.create", true],
  ["GET", "/v2/guaranteedOrders/{guaranteedOrderId}", "displayvideo.guaranteedOrders.get"],
  ["PATCH", "/v2/guaranteedOrders/{guaranteedOrderId}", "displayvideo.guaranteedOrders.patch", true],
  ["POST", "/v2/guaranteedOrders/{guaranteedOrderId}:editGuaranteedOrderReadAccessors", "displayvideo.guaranteedOrders.editGuaranteedOrderReadAccessors", true],
  ["GET", "/v2/inventorySourceGroups", "displayvideo.inventorySourceGroups.list"],
  ["POST", "/v2/inventorySourceGroups", "displayvideo.inventorySourceGroups.create", true],
  ["DELETE", "/v2/inventorySourceGroups/{inventorySourceGroupId}", "displayvideo.inventorySourceGroups.delete"],
  ["GET", "/v2/inventorySourceGroups/{inventorySourceGroupId}", "displayvideo.inventorySourceGroups.get"],
  ["GET", "/v2/inventorySourceGroups/{inventorySourceGroupId}/assignedInventorySources", "displayvideo.inventorySourceGroups.assignedInventorySources.list"],
  ["POST", "/v2/inventorySourceGroups/{inventorySourceGroupId}/assignedInventorySources", "displayvideo.inventorySourceGroups.assignedInventorySources.create", true],
  ["DELETE", "/v2/inventorySourceGroups/{inventorySourceGroupId}/assignedInventorySources/{assignedInventorySourceId}", "displayvideo.inventorySourceGroups.assignedInventorySources.delete"],
  ["POST", "/v2/inventorySourceGroups/{inventorySourceGroupId}/assignedInventorySources:bulkEdit", "displayvideo.inventorySourceGroups.assignedInventorySources.bulkEdit", true],
  ["GET", "/v2/inventorySources", "displayvideo.inventorySources.list"],
  ["POST", "/v2/inventorySources", "displayvideo.inventorySources.create", true],
  ["GET", "/v2/inventorySources/{inventorySourceId}", "displayvideo.inventorySources.get"],
  ["PATCH", "/v2/inventorySources/{inventorySourceId}", "displayvideo.inventorySources.patch", true],
  ["POST", "/v2/inventorySources/{inventorySourceId}:editInventorySourceReadWriteAccessors", "displayvideo.inventorySources.editInventorySourceReadWriteAccessors", true],
  ["GET", "/v2/partners", "displayvideo.partners.list"],
  ["GET", "/v2/partners/{partnerId}", "displayvideo.partners.get"],
  ["GET", "/v2/partners/{partnerId}/channels", "displayvideo.partners.channels.list"],
  ["POST", "/v2/partners/{partnerId}/channels", "displayvideo.partners.channels.create", true],
  ["PATCH", "/v2/partners/{partnerId}/channels/{channelId}", "displayvideo.partners.channels.patch", true],
  ["GET", "/v2/partners/{partnerId}/channels/{channelId}/sites", "displayvideo.partners.channels.sites.list"],
  ["DELETE", "/v2/partners/{partnerId}/channels/{channelId}/sites/{urlOrAppId}", "displayvideo.partners.channels.sites.delete"],
  ["POST", "/v2/partners/{partnerId}/channels/{channelId}/sites:bulkEdit", "displayvideo.partners.channels.sites.bulkEdit", true],
  ["POST", "/v2/partners/{partnerId}/channels/{channelId}/sites:replace", "displayvideo.partners.channels.sites.replace", true],
  ["GET", "/v2/partners/{partnerId}/targetingTypes/{targetingType}/assignedTargetingOptions", "displayvideo.partners.targetingTypes.assignedTargetingOptions.list"],
  ["POST", "/v2/partners/{partnerId}/targetingTypes/{targetingType}/assignedTargetingOptions", "displayvideo.partners.targetingTypes.assignedTargetingOptions.create", true],
  ["DELETE", "/v2/partners/{partnerId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}", "displayvideo.partners.targetingTypes.assignedTargetingOptions.delete"],
  ["GET", "/v2/partners/{partnerId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}", "displayvideo.partners.targetingTypes.assignedTargetingOptions.get"],
  ["POST", "/v2/partners/{partnerId}:editAssignedTargetingOptions", "displayvideo.partners.editAssignedTargetingOptions", true],
  ["POST", "/v2/sdfdownloadtasks", "displayvideo.sdfdownloadtasks.create", true],
  ["GET", "/v2/targetingTypes/{targetingType}/targetingOptions", "displayvideo.targetingTypes.targetingOptions.list"],
  ["GET", "/v2/targetingTypes/{targetingType}/targetingOptions/{targetingOptionId}", "displayvideo.targetingTypes.targetingOptions.get"],
  ["POST", "/v2/targetingTypes/{targetingType}/targetingOptions:search", "displayvideo.targetingTypes.targetingOptions.search", true],
  ["GET", "/v2/users", "displayvideo.users.list"],
  ["POST", "/v2/users", "displayvideo.users.create", true],
  ["DELETE", "/v2/users/{userId}", "displayvideo.users.delete"],
  ["GET", "/v2/users/{userId}", "displayvideo.users.get"],
  ["PATCH", "/v2/users/{userId}", "displayvideo.users.patch", true],
  ["POST", "/v2/users/{userId}:bulkEditAssignedUserRoles", "displayvideo.users.bulkEditAssignedUserRoles", true],
  ["GET", "/v2/{name}", "displayvideo.sdfdownloadtasks.operations.get"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(
  ([method, path, operationId]) => ({ method, path, operationId })
);

/** One operation plus the metadata the client needs to execute it. */
export interface OperationEntry {
  readonly spec: EndpointSpec;
  readonly hasBody: boolean;
}

export const OPERATION_INDEX: ReadonlyMap<string, OperationEntry> = new Map(
  OPERATIONS.map(([method, path, operationId, hasBody]) => [
    `${method} ${path}`,
    { spec: { method, path, operationId }, hasBody: hasBody === true },
  ])
);

export const OPERATION_ID_INDEX: ReadonlyMap<string, OperationEntry> = new Map(
  [...OPERATION_INDEX.values()].map((entry) => [entry.spec.operationId, entry])
);
