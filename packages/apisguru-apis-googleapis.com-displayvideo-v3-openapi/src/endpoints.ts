/** OpenAPI operation manifest for the Display & Video 360 API (v3). */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Every (METHOD, path) pair declared by the OpenAPI document, in spec order. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/download/{resourceName}", operationId: "displayvideo.media.download" },
  { method: "POST", path: "/media/{resourceName}", operationId: "displayvideo.media.upload" },
  { method: "GET", path: "/v3/advertisers", operationId: "displayvideo.advertisers.list" },
  { method: "POST", path: "/v3/advertisers", operationId: "displayvideo.advertisers.create" },
  { method: "GET", path: "/v3/advertisers/{advertiserId}", operationId: "displayvideo.advertisers.get" },
  { method: "PATCH", path: "/v3/advertisers/{advertiserId}", operationId: "displayvideo.advertisers.patch" },
  { method: "DELETE", path: "/v3/advertisers/{advertiserId}", operationId: "displayvideo.advertisers.delete" },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/adGroupAds",
    operationId: "displayvideo.advertisers.adGroupAds.list",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/adGroupAds/{adGroupAdId}",
    operationId: "displayvideo.advertisers.adGroupAds.get",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/adGroups",
    operationId: "displayvideo.advertisers.adGroups.list",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/adGroups/{adGroupId}",
    operationId: "displayvideo.advertisers.adGroups.get",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/adGroups/{adGroupId}/targetingTypes/{targetingType}/assignedTargetingOptions",
    operationId: "displayvideo.advertisers.adGroups.targetingTypes.assignedTargetingOptions.list",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/adGroups/{adGroupId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}",
    operationId: "displayvideo.advertisers.adGroups.targetingTypes.assignedTargetingOptions.get",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/adGroups:bulkListAdGroupAssignedTargetingOptions",
    operationId: "displayvideo.advertisers.adGroups.bulkListAdGroupAssignedTargetingOptions",
  },
  {
    method: "POST",
    path: "/v3/advertisers/{advertiserId}/assets",
    operationId: "displayvideo.advertisers.assets.upload",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/campaigns",
    operationId: "displayvideo.advertisers.campaigns.list",
  },
  {
    method: "POST",
    path: "/v3/advertisers/{advertiserId}/campaigns",
    operationId: "displayvideo.advertisers.campaigns.create",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/campaigns/{campaignId}",
    operationId: "displayvideo.advertisers.campaigns.get",
  },
  {
    method: "PATCH",
    path: "/v3/advertisers/{advertiserId}/campaigns/{campaignId}",
    operationId: "displayvideo.advertisers.campaigns.patch",
  },
  {
    method: "DELETE",
    path: "/v3/advertisers/{advertiserId}/campaigns/{campaignId}",
    operationId: "displayvideo.advertisers.campaigns.delete",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/campaigns/{campaignId}/targetingTypes/{targetingType}/assignedTargetingOptions",
    operationId: "displayvideo.advertisers.campaigns.targetingTypes.assignedTargetingOptions.list",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/campaigns/{campaignId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}",
    operationId: "displayvideo.advertisers.campaigns.targetingTypes.assignedTargetingOptions.get",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/campaigns/{campaignId}:listAssignedTargetingOptions",
    operationId: "displayvideo.advertisers.campaigns.listAssignedTargetingOptions",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/channels",
    operationId: "displayvideo.advertisers.channels.list",
  },
  {
    method: "POST",
    path: "/v3/advertisers/{advertiserId}/channels",
    operationId: "displayvideo.advertisers.channels.create",
  },
  {
    method: "PATCH",
    path: "/v3/advertisers/{advertiserId}/channels/{channelId}",
    operationId: "displayvideo.advertisers.channels.patch",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/channels/{channelId}/sites",
    operationId: "displayvideo.advertisers.channels.sites.list",
  },
  {
    method: "DELETE",
    path: "/v3/advertisers/{advertiserId}/channels/{channelId}/sites/{urlOrAppId}",
    operationId: "displayvideo.advertisers.channels.sites.delete",
  },
  {
    method: "POST",
    path: "/v3/advertisers/{advertiserId}/channels/{channelId}/sites:bulkEdit",
    operationId: "displayvideo.advertisers.channels.sites.bulkEdit",
  },
  {
    method: "POST",
    path: "/v3/advertisers/{advertiserId}/channels/{channelId}/sites:replace",
    operationId: "displayvideo.advertisers.channels.sites.replace",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/creatives",
    operationId: "displayvideo.advertisers.creatives.list",
  },
  {
    method: "POST",
    path: "/v3/advertisers/{advertiserId}/creatives",
    operationId: "displayvideo.advertisers.creatives.create",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/creatives/{creativeId}",
    operationId: "displayvideo.advertisers.creatives.get",
  },
  {
    method: "PATCH",
    path: "/v3/advertisers/{advertiserId}/creatives/{creativeId}",
    operationId: "displayvideo.advertisers.creatives.patch",
  },
  {
    method: "DELETE",
    path: "/v3/advertisers/{advertiserId}/creatives/{creativeId}",
    operationId: "displayvideo.advertisers.creatives.delete",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/insertionOrders",
    operationId: "displayvideo.advertisers.insertionOrders.list",
  },
  {
    method: "POST",
    path: "/v3/advertisers/{advertiserId}/insertionOrders",
    operationId: "displayvideo.advertisers.insertionOrders.create",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/insertionOrders/{insertionOrderId}",
    operationId: "displayvideo.advertisers.insertionOrders.get",
  },
  {
    method: "PATCH",
    path: "/v3/advertisers/{advertiserId}/insertionOrders/{insertionOrderId}",
    operationId: "displayvideo.advertisers.insertionOrders.patch",
  },
  {
    method: "DELETE",
    path: "/v3/advertisers/{advertiserId}/insertionOrders/{insertionOrderId}",
    operationId: "displayvideo.advertisers.insertionOrders.delete",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/insertionOrders/{insertionOrderId}/targetingTypes/{targetingType}/assignedTargetingOptions",
    operationId: "displayvideo.advertisers.insertionOrders.targetingTypes.assignedTargetingOptions.list",
  },
  {
    method: "POST",
    path: "/v3/advertisers/{advertiserId}/insertionOrders/{insertionOrderId}/targetingTypes/{targetingType}/assignedTargetingOptions",
    operationId: "displayvideo.advertisers.insertionOrders.targetingTypes.assignedTargetingOptions.create",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/insertionOrders/{insertionOrderId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}",
    operationId: "displayvideo.advertisers.insertionOrders.targetingTypes.assignedTargetingOptions.get",
  },
  {
    method: "DELETE",
    path: "/v3/advertisers/{advertiserId}/insertionOrders/{insertionOrderId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}",
    operationId: "displayvideo.advertisers.insertionOrders.targetingTypes.assignedTargetingOptions.delete",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/insertionOrders/{insertionOrderId}:listAssignedTargetingOptions",
    operationId: "displayvideo.advertisers.insertionOrders.listAssignedTargetingOptions",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/invoices",
    operationId: "displayvideo.advertisers.invoices.list",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/invoices:lookupInvoiceCurrency",
    operationId: "displayvideo.advertisers.invoices.lookupInvoiceCurrency",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/lineItems",
    operationId: "displayvideo.advertisers.lineItems.list",
  },
  {
    method: "POST",
    path: "/v3/advertisers/{advertiserId}/lineItems",
    operationId: "displayvideo.advertisers.lineItems.create",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/lineItems/{lineItemId}",
    operationId: "displayvideo.advertisers.lineItems.get",
  },
  {
    method: "PATCH",
    path: "/v3/advertisers/{advertiserId}/lineItems/{lineItemId}",
    operationId: "displayvideo.advertisers.lineItems.patch",
  },
  {
    method: "DELETE",
    path: "/v3/advertisers/{advertiserId}/lineItems/{lineItemId}",
    operationId: "displayvideo.advertisers.lineItems.delete",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/lineItems/{lineItemId}/targetingTypes/{targetingType}/assignedTargetingOptions",
    operationId: "displayvideo.advertisers.lineItems.targetingTypes.assignedTargetingOptions.list",
  },
  {
    method: "POST",
    path: "/v3/advertisers/{advertiserId}/lineItems/{lineItemId}/targetingTypes/{targetingType}/assignedTargetingOptions",
    operationId: "displayvideo.advertisers.lineItems.targetingTypes.assignedTargetingOptions.create",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/lineItems/{lineItemId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}",
    operationId: "displayvideo.advertisers.lineItems.targetingTypes.assignedTargetingOptions.get",
  },
  {
    method: "DELETE",
    path: "/v3/advertisers/{advertiserId}/lineItems/{lineItemId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}",
    operationId: "displayvideo.advertisers.lineItems.targetingTypes.assignedTargetingOptions.delete",
  },
  {
    method: "POST",
    path: "/v3/advertisers/{advertiserId}/lineItems/{lineItemId}:duplicate",
    operationId: "displayvideo.advertisers.lineItems.duplicate",
  },
  {
    method: "POST",
    path: "/v3/advertisers/{advertiserId}/lineItems:bulkEditAssignedTargetingOptions",
    operationId: "displayvideo.advertisers.lineItems.bulkEditAssignedTargetingOptions",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/lineItems:bulkListAssignedTargetingOptions",
    operationId: "displayvideo.advertisers.lineItems.bulkListAssignedTargetingOptions",
  },
  {
    method: "POST",
    path: "/v3/advertisers/{advertiserId}/lineItems:bulkUpdate",
    operationId: "displayvideo.advertisers.lineItems.bulkUpdate",
  },
  {
    method: "POST",
    path: "/v3/advertisers/{advertiserId}/lineItems:generateDefault",
    operationId: "displayvideo.advertisers.lineItems.generateDefault",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/locationLists",
    operationId: "displayvideo.advertisers.locationLists.list",
  },
  {
    method: "POST",
    path: "/v3/advertisers/{advertiserId}/locationLists",
    operationId: "displayvideo.advertisers.locationLists.create",
  },
  {
    method: "PATCH",
    path: "/v3/advertisers/{advertiserId}/locationLists/{locationListId}",
    operationId: "displayvideo.advertisers.locationLists.patch",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/locationLists/{locationListId}/assignedLocations",
    operationId: "displayvideo.advertisers.locationLists.assignedLocations.list",
  },
  {
    method: "POST",
    path: "/v3/advertisers/{advertiserId}/locationLists/{locationListId}/assignedLocations",
    operationId: "displayvideo.advertisers.locationLists.assignedLocations.create",
  },
  {
    method: "DELETE",
    path: "/v3/advertisers/{advertiserId}/locationLists/{locationListId}/assignedLocations/{assignedLocationId}",
    operationId: "displayvideo.advertisers.locationLists.assignedLocations.delete",
  },
  {
    method: "POST",
    path: "/v3/advertisers/{advertiserId}/locationLists/{locationListId}/assignedLocations:bulkEdit",
    operationId: "displayvideo.advertisers.locationLists.assignedLocations.bulkEdit",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/negativeKeywordLists",
    operationId: "displayvideo.advertisers.negativeKeywordLists.list",
  },
  {
    method: "POST",
    path: "/v3/advertisers/{advertiserId}/negativeKeywordLists",
    operationId: "displayvideo.advertisers.negativeKeywordLists.create",
  },
  {
    method: "PATCH",
    path: "/v3/advertisers/{advertiserId}/negativeKeywordLists/{negativeKeywordListId}",
    operationId: "displayvideo.advertisers.negativeKeywordLists.patch",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/negativeKeywordLists/{negativeKeywordListId}/negativeKeywords",
    operationId: "displayvideo.advertisers.negativeKeywordLists.negativeKeywords.list",
  },
  {
    method: "DELETE",
    path: "/v3/advertisers/{advertiserId}/negativeKeywordLists/{negativeKeywordListId}/negativeKeywords/{keywordValue}",
    operationId: "displayvideo.advertisers.negativeKeywordLists.negativeKeywords.delete",
  },
  {
    method: "POST",
    path: "/v3/advertisers/{advertiserId}/negativeKeywordLists/{negativeKeywordListId}/negativeKeywords:bulkEdit",
    operationId: "displayvideo.advertisers.negativeKeywordLists.negativeKeywords.bulkEdit",
  },
  {
    method: "POST",
    path: "/v3/advertisers/{advertiserId}/negativeKeywordLists/{negativeKeywordListId}/negativeKeywords:replace",
    operationId: "displayvideo.advertisers.negativeKeywordLists.negativeKeywords.replace",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/targetingTypes/{targetingType}/assignedTargetingOptions",
    operationId: "displayvideo.advertisers.targetingTypes.assignedTargetingOptions.list",
  },
  {
    method: "POST",
    path: "/v3/advertisers/{advertiserId}/targetingTypes/{targetingType}/assignedTargetingOptions",
    operationId: "displayvideo.advertisers.targetingTypes.assignedTargetingOptions.create",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}",
    operationId: "displayvideo.advertisers.targetingTypes.assignedTargetingOptions.get",
  },
  {
    method: "DELETE",
    path: "/v3/advertisers/{advertiserId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}",
    operationId: "displayvideo.advertisers.targetingTypes.assignedTargetingOptions.delete",
  },
  { method: "GET", path: "/v3/advertisers/{advertiserId}:audit", operationId: "displayvideo.advertisers.audit" },
  {
    method: "POST",
    path: "/v3/advertisers/{advertiserId}:editAssignedTargetingOptions",
    operationId: "displayvideo.advertisers.editAssignedTargetingOptions",
  },
  {
    method: "GET",
    path: "/v3/advertisers/{advertiserId}:listAssignedTargetingOptions",
    operationId: "displayvideo.advertisers.listAssignedTargetingOptions",
  },
  { method: "GET", path: "/v3/combinedAudiences", operationId: "displayvideo.combinedAudiences.list" },
  {
    method: "GET",
    path: "/v3/combinedAudiences/{combinedAudienceId}",
    operationId: "displayvideo.combinedAudiences.get",
  },
  { method: "GET", path: "/v3/customBiddingAlgorithms", operationId: "displayvideo.customBiddingAlgorithms.list" },
  { method: "POST", path: "/v3/customBiddingAlgorithms", operationId: "displayvideo.customBiddingAlgorithms.create" },
  {
    method: "GET",
    path: "/v3/customBiddingAlgorithms/{customBiddingAlgorithmId}",
    operationId: "displayvideo.customBiddingAlgorithms.get",
  },
  {
    method: "PATCH",
    path: "/v3/customBiddingAlgorithms/{customBiddingAlgorithmId}",
    operationId: "displayvideo.customBiddingAlgorithms.patch",
  },
  {
    method: "GET",
    path: "/v3/customBiddingAlgorithms/{customBiddingAlgorithmId}/rules",
    operationId: "displayvideo.customBiddingAlgorithms.rules.list",
  },
  {
    method: "POST",
    path: "/v3/customBiddingAlgorithms/{customBiddingAlgorithmId}/rules",
    operationId: "displayvideo.customBiddingAlgorithms.rules.create",
  },
  {
    method: "GET",
    path: "/v3/customBiddingAlgorithms/{customBiddingAlgorithmId}/rules/{customBiddingAlgorithmRulesId}",
    operationId: "displayvideo.customBiddingAlgorithms.rules.get",
  },
  {
    method: "GET",
    path: "/v3/customBiddingAlgorithms/{customBiddingAlgorithmId}/scripts",
    operationId: "displayvideo.customBiddingAlgorithms.scripts.list",
  },
  {
    method: "POST",
    path: "/v3/customBiddingAlgorithms/{customBiddingAlgorithmId}/scripts",
    operationId: "displayvideo.customBiddingAlgorithms.scripts.create",
  },
  {
    method: "GET",
    path: "/v3/customBiddingAlgorithms/{customBiddingAlgorithmId}/scripts/{customBiddingScriptId}",
    operationId: "displayvideo.customBiddingAlgorithms.scripts.get",
  },
  {
    method: "GET",
    path: "/v3/customBiddingAlgorithms/{customBiddingAlgorithmId}:uploadRules",
    operationId: "displayvideo.customBiddingAlgorithms.uploadRules",
  },
  {
    method: "GET",
    path: "/v3/customBiddingAlgorithms/{customBiddingAlgorithmId}:uploadScript",
    operationId: "displayvideo.customBiddingAlgorithms.uploadScript",
  },
  { method: "GET", path: "/v3/customLists", operationId: "displayvideo.customLists.list" },
  { method: "GET", path: "/v3/customLists/{customListId}", operationId: "displayvideo.customLists.get" },
  {
    method: "GET",
    path: "/v3/firstAndThirdPartyAudiences",
    operationId: "displayvideo.firstAndThirdPartyAudiences.list",
  },
  {
    method: "POST",
    path: "/v3/firstAndThirdPartyAudiences",
    operationId: "displayvideo.firstAndThirdPartyAudiences.create",
  },
  {
    method: "GET",
    path: "/v3/firstAndThirdPartyAudiences/{firstAndThirdPartyAudienceId}",
    operationId: "displayvideo.firstAndThirdPartyAudiences.get",
  },
  {
    method: "PATCH",
    path: "/v3/firstAndThirdPartyAudiences/{firstAndThirdPartyAudienceId}",
    operationId: "displayvideo.firstAndThirdPartyAudiences.patch",
  },
  {
    method: "POST",
    path: "/v3/firstAndThirdPartyAudiences/{firstAndThirdPartyAudienceId}:editCustomerMatchMembers",
    operationId: "displayvideo.firstAndThirdPartyAudiences.editCustomerMatchMembers",
  },
  {
    method: "GET",
    path: "/v3/floodlightGroups/{floodlightGroupId}",
    operationId: "displayvideo.floodlightGroups.get",
  },
  {
    method: "GET",
    path: "/v3/floodlightGroups/{floodlightGroupId}/floodlightActivities",
    operationId: "displayvideo.floodlightGroups.floodlightActivities.list",
  },
  {
    method: "GET",
    path: "/v3/floodlightGroups/{floodlightGroupId}/floodlightActivities/{floodlightActivityId}",
    operationId: "displayvideo.floodlightGroups.floodlightActivities.get",
  },
  { method: "GET", path: "/v3/googleAudiences", operationId: "displayvideo.googleAudiences.list" },
  { method: "GET", path: "/v3/googleAudiences/{googleAudienceId}", operationId: "displayvideo.googleAudiences.get" },
  { method: "GET", path: "/v3/guaranteedOrders", operationId: "displayvideo.guaranteedOrders.list" },
  { method: "POST", path: "/v3/guaranteedOrders", operationId: "displayvideo.guaranteedOrders.create" },
  {
    method: "GET",
    path: "/v3/guaranteedOrders/{guaranteedOrderId}",
    operationId: "displayvideo.guaranteedOrders.get",
  },
  {
    method: "PATCH",
    path: "/v3/guaranteedOrders/{guaranteedOrderId}",
    operationId: "displayvideo.guaranteedOrders.patch",
  },
  {
    method: "POST",
    path: "/v3/guaranteedOrders/{guaranteedOrderId}:editGuaranteedOrderReadAccessors",
    operationId: "displayvideo.guaranteedOrders.editGuaranteedOrderReadAccessors",
  },
  { method: "GET", path: "/v3/inventorySourceGroups", operationId: "displayvideo.inventorySourceGroups.list" },
  { method: "POST", path: "/v3/inventorySourceGroups", operationId: "displayvideo.inventorySourceGroups.create" },
  {
    method: "GET",
    path: "/v3/inventorySourceGroups/{inventorySourceGroupId}",
    operationId: "displayvideo.inventorySourceGroups.get",
  },
  {
    method: "DELETE",
    path: "/v3/inventorySourceGroups/{inventorySourceGroupId}",
    operationId: "displayvideo.inventorySourceGroups.delete",
  },
  {
    method: "GET",
    path: "/v3/inventorySourceGroups/{inventorySourceGroupId}/assignedInventorySources",
    operationId: "displayvideo.inventorySourceGroups.assignedInventorySources.list",
  },
  {
    method: "POST",
    path: "/v3/inventorySourceGroups/{inventorySourceGroupId}/assignedInventorySources",
    operationId: "displayvideo.inventorySourceGroups.assignedInventorySources.create",
  },
  {
    method: "DELETE",
    path: "/v3/inventorySourceGroups/{inventorySourceGroupId}/assignedInventorySources/{assignedInventorySourceId}",
    operationId: "displayvideo.inventorySourceGroups.assignedInventorySources.delete",
  },
  {
    method: "POST",
    path: "/v3/inventorySourceGroups/{inventorySourceGroupId}/assignedInventorySources:bulkEdit",
    operationId: "displayvideo.inventorySourceGroups.assignedInventorySources.bulkEdit",
  },
  { method: "GET", path: "/v3/inventorySources", operationId: "displayvideo.inventorySources.list" },
  { method: "POST", path: "/v3/inventorySources", operationId: "displayvideo.inventorySources.create" },
  {
    method: "GET",
    path: "/v3/inventorySources/{inventorySourceId}",
    operationId: "displayvideo.inventorySources.get",
  },
  {
    method: "PATCH",
    path: "/v3/inventorySources/{inventorySourceId}",
    operationId: "displayvideo.inventorySources.patch",
  },
  {
    method: "POST",
    path: "/v3/inventorySources/{inventorySourceId}:editInventorySourceReadWriteAccessors",
    operationId: "displayvideo.inventorySources.editInventorySourceReadWriteAccessors",
  },
  { method: "GET", path: "/v3/partners", operationId: "displayvideo.partners.list" },
  { method: "GET", path: "/v3/partners/{partnerId}", operationId: "displayvideo.partners.get" },
  {
    method: "GET",
    path: "/v3/partners/{partnerId}/channels",
    operationId: "displayvideo.partners.channels.list",
  },
  {
    method: "POST",
    path: "/v3/partners/{partnerId}/channels",
    operationId: "displayvideo.partners.channels.create",
  },
  {
    method: "PATCH",
    path: "/v3/partners/{partnerId}/channels/{channelId}",
    operationId: "displayvideo.partners.channels.patch",
  },
  {
    method: "GET",
    path: "/v3/partners/{partnerId}/channels/{channelId}/sites",
    operationId: "displayvideo.partners.channels.sites.list",
  },
  {
    method: "DELETE",
    path: "/v3/partners/{partnerId}/channels/{channelId}/sites/{urlOrAppId}",
    operationId: "displayvideo.partners.channels.sites.delete",
  },
  {
    method: "POST",
    path: "/v3/partners/{partnerId}/channels/{channelId}/sites:bulkEdit",
    operationId: "displayvideo.partners.channels.sites.bulkEdit",
  },
  {
    method: "POST",
    path: "/v3/partners/{partnerId}/channels/{channelId}/sites:replace",
    operationId: "displayvideo.partners.channels.sites.replace",
  },
  {
    method: "GET",
    path: "/v3/partners/{partnerId}/targetingTypes/{targetingType}/assignedTargetingOptions",
    operationId: "displayvideo.partners.targetingTypes.assignedTargetingOptions.list",
  },
  {
    method: "POST",
    path: "/v3/partners/{partnerId}/targetingTypes/{targetingType}/assignedTargetingOptions",
    operationId: "displayvideo.partners.targetingTypes.assignedTargetingOptions.create",
  },
  {
    method: "GET",
    path: "/v3/partners/{partnerId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}",
    operationId: "displayvideo.partners.targetingTypes.assignedTargetingOptions.get",
  },
  {
    method: "DELETE",
    path: "/v3/partners/{partnerId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}",
    operationId: "displayvideo.partners.targetingTypes.assignedTargetingOptions.delete",
  },
  {
    method: "POST",
    path: "/v3/partners/{partnerId}:editAssignedTargetingOptions",
    operationId: "displayvideo.partners.editAssignedTargetingOptions",
  },
  { method: "POST", path: "/v3/sdfdownloadtasks", operationId: "displayvideo.sdfdownloadtasks.create" },
  {
    method: "GET",
    path: "/v3/targetingTypes/{targetingType}/targetingOptions",
    operationId: "displayvideo.targetingTypes.targetingOptions.list",
  },
  {
    method: "GET",
    path: "/v3/targetingTypes/{targetingType}/targetingOptions/{targetingOptionId}",
    operationId: "displayvideo.targetingTypes.targetingOptions.get",
  },
  {
    method: "POST",
    path: "/v3/targetingTypes/{targetingType}/targetingOptions:search",
    operationId: "displayvideo.targetingTypes.targetingOptions.search",
  },
  { method: "GET", path: "/v3/users", operationId: "displayvideo.users.list" },
  { method: "POST", path: "/v3/users", operationId: "displayvideo.users.create" },
  { method: "GET", path: "/v3/users/{userId}", operationId: "displayvideo.users.get" },
  { method: "PATCH", path: "/v3/users/{userId}", operationId: "displayvideo.users.patch" },
  { method: "DELETE", path: "/v3/users/{userId}", operationId: "displayvideo.users.delete" },
  {
    method: "POST",
    path: "/v3/users/{userId}:bulkEditAssignedUserRoles",
    operationId: "displayvideo.users.bulkEditAssignedUserRoles",
  },
  { method: "GET", path: "/v3/{name}", operationId: "displayvideo.sdfdownloadtasks.operations.get" },
];
