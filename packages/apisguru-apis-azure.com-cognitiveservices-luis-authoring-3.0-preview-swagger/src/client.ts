/**
 * Zero-dependency TypeScript SDK for the LUIS Authoring API
 * (`apisguru-apis-azure.com-cognitiveservices-luis-authoring-3.0-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/apps/", operationId: "Apps_List" },
  { method: "POST", path: "/apps/", operationId: "Apps_Add" },
  { method: "GET", path: "/apps/assistants", operationId: "Apps_ListCortanaEndpoints" },
  { method: "GET", path: "/apps/cultures", operationId: "Apps_ListSupportedCultures" },
  { method: "GET", path: "/apps/customprebuiltdomains", operationId: "Apps_ListAvailableCustomPrebuiltDomains" },
  { method: "POST", path: "/apps/customprebuiltdomains", operationId: "Apps_AddCustomPrebuiltDomain" },
  {
    method: "GET",
    path: "/apps/customprebuiltdomains/{culture}",
    operationId: "Apps_ListAvailableCustomPrebuiltDomainsForCulture",
  },
  { method: "GET", path: "/apps/domains", operationId: "Apps_ListDomains" },
  { method: "POST", path: "/apps/import", operationId: "Apps_Import" },
  { method: "GET", path: "/apps/usagescenarios", operationId: "Apps_ListUsageScenarios" },
  { method: "DELETE", path: "/apps/{appId}", operationId: "Apps_Delete" },
  { method: "GET", path: "/apps/{appId}", operationId: "Apps_Get" },
  { method: "PUT", path: "/apps/{appId}", operationId: "Apps_Update" },
  { method: "DELETE", path: "/apps/{appId}/azureaccounts", operationId: "AzureAccounts_RemoveFromApp" },
  { method: "GET", path: "/apps/{appId}/azureaccounts", operationId: "AzureAccounts_GetAssigned" },
  { method: "POST", path: "/apps/{appId}/azureaccounts", operationId: "AzureAccounts_AssignToApp" },
  { method: "GET", path: "/apps/{appId}/endpoints", operationId: "Apps_ListEndpoints" },
  { method: "DELETE", path: "/apps/{appId}/permissions", operationId: "Permissions_Delete" },
  { method: "GET", path: "/apps/{appId}/permissions", operationId: "Permissions_List" },
  { method: "POST", path: "/apps/{appId}/permissions", operationId: "Permissions_Add" },
  { method: "PUT", path: "/apps/{appId}/permissions", operationId: "Permissions_Update" },
  { method: "POST", path: "/apps/{appId}/publish", operationId: "Apps_Publish" },
  { method: "GET", path: "/apps/{appId}/publishsettings", operationId: "Apps_GetPublishSettings" },
  { method: "PUT", path: "/apps/{appId}/publishsettings", operationId: "Apps_UpdatePublishSettings" },
  { method: "GET", path: "/apps/{appId}/querylogs", operationId: "Apps_DownloadQueryLogs" },
  { method: "GET", path: "/apps/{appId}/settings", operationId: "Apps_GetSettings" },
  { method: "PUT", path: "/apps/{appId}/settings", operationId: "Apps_UpdateSettings" },
  { method: "GET", path: "/apps/{appId}/versions", operationId: "Versions_List" },
  { method: "POST", path: "/apps/{appId}/versions/import", operationId: "Versions_Import" },
  { method: "DELETE", path: "/apps/{appId}/versions/{versionId}/", operationId: "Versions_Delete" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/", operationId: "Versions_Get" },
  { method: "PUT", path: "/apps/{appId}/versions/{versionId}/", operationId: "Versions_Update" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/clone", operationId: "Versions_Clone" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/closedlists", operationId: "Model_ListClosedLists" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/closedlists", operationId: "Model_AddClosedList" },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/closedlists/{clEntityId}",
    operationId: "Model_DeleteClosedList",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/closedlists/{clEntityId}",
    operationId: "Model_GetClosedList",
  },
  {
    method: "PATCH",
    path: "/apps/{appId}/versions/{versionId}/closedlists/{clEntityId}",
    operationId: "Model_PatchClosedList",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/closedlists/{clEntityId}",
    operationId: "Model_UpdateClosedList",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/closedlists/{clEntityId}/sublists",
    operationId: "Model_AddSubList",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/closedlists/{clEntityId}/sublists/{subListId}",
    operationId: "Model_DeleteSubList",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/closedlists/{clEntityId}/sublists/{subListId}",
    operationId: "Model_UpdateSubList",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/closedlists/{entityId}/roles",
    operationId: "Model_ListClosedListEntityRoles",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/closedlists/{entityId}/roles",
    operationId: "Model_CreateClosedListEntityRole",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/closedlists/{entityId}/roles/{roleId}",
    operationId: "Model_DeleteClosedListEntityRole",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/closedlists/{entityId}/roles/{roleId}",
    operationId: "Model_GetClosedListEntityRole",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/closedlists/{entityId}/roles/{roleId}",
    operationId: "Model_UpdateClosedListEntityRole",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/compositeentities",
    operationId: "Model_ListCompositeEntities",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/compositeentities/{cEntityId}",
    operationId: "Model_DeleteCompositeEntity",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/compositeentities/{cEntityId}",
    operationId: "Model_GetCompositeEntity",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/compositeentities/{cEntityId}",
    operationId: "Model_UpdateCompositeEntity",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/compositeentities/{cEntityId}/children",
    operationId: "Model_AddCompositeEntityChild",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/compositeentities/{cEntityId}/children/{cChildId}",
    operationId: "Model_DeleteCompositeEntityChild",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/compositeentities/{cEntityId}/roles",
    operationId: "Model_ListCompositeEntityRoles",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/compositeentities/{cEntityId}/roles",
    operationId: "Model_CreateCompositeEntityRole",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/compositeentities/{cEntityId}/roles/{roleId}",
    operationId: "Model_DeleteCompositeEntityRole",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/compositeentities/{cEntityId}/roles/{roleId}",
    operationId: "Model_GetCompositeEntityRole",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/compositeentities/{cEntityId}/roles/{roleId}",
    operationId: "Model_UpdateCompositeEntityRole",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/customprebuiltdomains",
    operationId: "Model_AddCustomPrebuiltDomain",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/customprebuiltdomains/{domainName}",
    operationId: "Model_DeleteCustomPrebuiltDomain",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/customprebuiltentities",
    operationId: "Model_ListCustomPrebuiltEntities",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/customprebuiltentities",
    operationId: "Model_AddCustomPrebuiltEntity",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/customprebuiltentities/{entityId}/roles",
    operationId: "Model_ListCustomPrebuiltEntityRoles",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/customprebuiltentities/{entityId}/roles",
    operationId: "Model_CreateCustomPrebuiltEntityRole",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/customprebuiltentities/{entityId}/roles/{roleId}",
    operationId: "Model_DeleteCustomEntityRole",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/customprebuiltentities/{entityId}/roles/{roleId}",
    operationId: "Model_GetCustomEntityRole",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/customprebuiltentities/{entityId}/roles/{roleId}",
    operationId: "Model_UpdateCustomPrebuiltEntityRole",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/customprebuiltintents",
    operationId: "Model_ListCustomPrebuiltIntents",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/customprebuiltintents",
    operationId: "Model_AddCustomPrebuiltIntent",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/customprebuiltmodels",
    operationId: "Model_ListCustomPrebuiltModels",
  },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/entities", operationId: "Model_ListEntities" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/entities", operationId: "Model_AddEntity" },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/entities/{entityId}",
    operationId: "Model_DeleteEntity",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/entities/{entityId}",
    operationId: "Model_GetEntity",
  },
  {
    method: "PATCH",
    path: "/apps/{appId}/versions/{versionId}/entities/{entityId}",
    operationId: "Model_UpdateEntityChild",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/entities/{entityId}/children",
    operationId: "Model_AddEntityChild",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/entities/{entityId}/features",
    operationId: "Model_DeleteEntityFeature",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/entities/{entityId}/features",
    operationId: "Model_GetEntityFeatures",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/entities/{entityId}/features",
    operationId: "Features_AddEntityFeature",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/entities/{entityId}/features",
    operationId: "Model_ReplaceEntityFeatures",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/entities/{entityId}/roles",
    operationId: "Model_ListEntityRoles",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/entities/{entityId}/roles",
    operationId: "Model_CreateEntityRole",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/entities/{entityId}/roles/{roleId}",
    operationId: "Model_DeleteEntityRole",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/entities/{entityId}/roles/{roleId}",
    operationId: "Model_GetEntityRole",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/entities/{entityId}/roles/{roleId}",
    operationId: "Model_UpdateEntityRole",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/entities/{entityId}/suggest",
    operationId: "Model_ListEntitySuggestions",
  },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/example", operationId: "Examples_Add" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/examples", operationId: "Examples_List" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/examples", operationId: "Examples_Batch" },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/examples/{exampleId}",
    operationId: "Examples_Delete",
  },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/export", operationId: "Versions_Export" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/features", operationId: "Features_List" },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/hierarchicalentities",
    operationId: "Model_ListHierarchicalEntities",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}",
    operationId: "Model_DeleteHierarchicalEntity",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}",
    operationId: "Model_GetHierarchicalEntity",
  },
  {
    method: "PATCH",
    path: "/apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}",
    operationId: "Model_UpdateHierarchicalEntity",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}/children/{hChildId}",
    operationId: "Model_DeleteHierarchicalEntityChild",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}/children/{hChildId}",
    operationId: "Model_GetHierarchicalEntityChild",
  },
  {
    method: "PATCH",
    path: "/apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}/children/{hChildId}",
    operationId: "Model_UpdateHierarchicalEntityChild",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}/roles",
    operationId: "Model_ListHierarchicalEntityRoles",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}/roles",
    operationId: "Model_CreateHierarchicalEntityRole",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}/roles/{roleId}",
    operationId: "Model_DeleteHierarchicalEntityRole",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}/roles/{roleId}",
    operationId: "Model_GetHierarchicalEntityRole",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}/roles/{roleId}",
    operationId: "Model_UpdateHierarchicalEntityRole",
  },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/intents", operationId: "Model_ListIntents" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/intents", operationId: "Model_AddIntent" },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/intents/{intentId}",
    operationId: "Model_DeleteIntent",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/intents/{intentId}",
    operationId: "Model_GetIntent",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/intents/{intentId}",
    operationId: "Model_UpdateIntent",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/intents/{intentId}/features",
    operationId: "Model_DeleteIntentFeature",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/intents/{intentId}/features",
    operationId: "Model_GetIntentFeatures",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/intents/{intentId}/features",
    operationId: "Features_AddIntentFeature",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/intents/{intentId}/features",
    operationId: "Model_ReplaceIntentFeatures",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/intents/{intentId}/patternrules",
    operationId: "Pattern_ListIntentPatterns",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/intents/{intentId}/suggest",
    operationId: "Model_ListIntentSuggestions",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/listprebuilts",
    operationId: "Model_ListPrebuiltEntities",
  },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/models", operationId: "Model_ListModels" },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/models/{modelId}/examples",
    operationId: "Model_Examples",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/patternanyentities",
    operationId: "Model_ListPatternAnyEntityInfos",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/patternanyentities",
    operationId: "Model_CreatePatternAnyEntityModel",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/patternanyentities/{entityId}",
    operationId: "Model_DeletePatternAnyEntityModel",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/patternanyentities/{entityId}",
    operationId: "Model_GetPatternAnyEntityInfo",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/patternanyentities/{entityId}",
    operationId: "Model_UpdatePatternAnyEntityModel",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/patternanyentities/{entityId}/explicitlist",
    operationId: "Model_GetExplicitList",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/patternanyentities/{entityId}/explicitlist",
    operationId: "Model_AddExplicitListItem",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/patternanyentities/{entityId}/explicitlist/{itemId}",
    operationId: "Model_DeleteExplicitListItem",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/patternanyentities/{entityId}/explicitlist/{itemId}",
    operationId: "Model_GetExplicitListItem",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/patternanyentities/{entityId}/explicitlist/{itemId}",
    operationId: "Model_UpdateExplicitListItem",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/patternanyentities/{entityId}/roles",
    operationId: "Model_ListPatternAnyEntityRoles",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/patternanyentities/{entityId}/roles",
    operationId: "Model_CreatePatternAnyEntityRole",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/patternanyentities/{entityId}/roles/{roleId}",
    operationId: "Model_DeletePatternAnyEntityRole",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/patternanyentities/{entityId}/roles/{roleId}",
    operationId: "Model_GetPatternAnyEntityRole",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/patternanyentities/{entityId}/roles/{roleId}",
    operationId: "Model_UpdatePatternAnyEntityRole",
  },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/patternrule", operationId: "Pattern_AddPattern" },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/patternrules",
    operationId: "Pattern_DeletePatterns",
  },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/patternrules", operationId: "Pattern_ListPatterns" },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/patternrules",
    operationId: "Pattern_BatchAddPatterns",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/patternrules",
    operationId: "Pattern_UpdatePatterns",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/patternrules/{patternId}",
    operationId: "Pattern_DeletePattern",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/patternrules/{patternId}",
    operationId: "Pattern_UpdatePattern",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/phraselists",
    operationId: "Features_ListPhraseLists",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/phraselists",
    operationId: "Features_AddPhraseList",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/phraselists/{phraselistId}",
    operationId: "Features_DeletePhraseList",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/phraselists/{phraselistId}",
    operationId: "Features_GetPhraseList",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/phraselists/{phraselistId}",
    operationId: "Features_UpdatePhraseList",
  },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/prebuilts", operationId: "Model_ListPrebuilts" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/prebuilts", operationId: "Model_AddPrebuilt" },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/prebuilts/{entityId}/roles",
    operationId: "Model_ListPrebuiltEntityRoles",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/prebuilts/{entityId}/roles",
    operationId: "Model_CreatePrebuiltEntityRole",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/prebuilts/{entityId}/roles/{roleId}",
    operationId: "Model_DeletePrebuiltEntityRole",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/prebuilts/{entityId}/roles/{roleId}",
    operationId: "Model_GetPrebuiltEntityRole",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/prebuilts/{entityId}/roles/{roleId}",
    operationId: "Model_UpdatePrebuiltEntityRole",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/prebuilts/{prebuiltId}",
    operationId: "Model_DeletePrebuilt",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/prebuilts/{prebuiltId}",
    operationId: "Model_GetPrebuilt",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/regexentities",
    operationId: "Model_ListRegexEntityInfos",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/regexentities",
    operationId: "Model_CreateRegexEntityModel",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/regexentities/{entityId}/roles",
    operationId: "Model_ListRegexEntityRoles",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/regexentities/{entityId}/roles",
    operationId: "Model_CreateRegexEntityRole",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/regexentities/{entityId}/roles/{roleId}",
    operationId: "Model_DeleteRegexEntityRole",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/regexentities/{entityId}/roles/{roleId}",
    operationId: "Model_GetRegexEntityRole",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/regexentities/{entityId}/roles/{roleId}",
    operationId: "Model_UpdateRegexEntityRole",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/regexentities/{regexEntityId}",
    operationId: "Model_DeleteRegexEntityModel",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/regexentities/{regexEntityId}",
    operationId: "Model_GetRegexEntityEntityInfo",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/regexentities/{regexEntityId}",
    operationId: "Model_UpdateRegexEntityModel",
  },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/settings", operationId: "Settings_List" },
  { method: "PUT", path: "/apps/{appId}/versions/{versionId}/settings", operationId: "Settings_Update" },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/suggest",
    operationId: "Versions_DeleteUnlabelledUtterance",
  },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/train", operationId: "Train_GetStatus" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/train", operationId: "Train_TrainVersion" },
  { method: "GET", path: "/azureaccounts", operationId: "AzureAccounts_ListUserLUISAccounts" },
  { method: "GET", path: "/package/{appId}/slot/{slotName}/gzip", operationId: "Apps_PackagePublishedApplicationAsGzip" },
  {
    method: "GET",
    path: "/package/{appId}/versions/{versionId}/gzip",
    operationId: "Apps_PackageTrainedApplicationAsGzip",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted inside a JSON request body. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Path parameters substituted into `{placeholder}` segments. */
export type PathParams = Readonly<Record<string, string | number>>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the authoring endpoint of the OpenAPI document. */
  baseUrl?: string;
  /** Prediction/authoring subscription key sent as `Ocp-Apim-Subscription-Key`. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options accepted by {@link OrchidClient.call}. */
export interface CallOptions extends RequestOptions {
  /** Values substituted into `{placeholder}` path segments. */
  pathParams?: PathParams;
  /** Query-string parameters. */
  query?: Readonly<Record<string, QueryValue>>;
  /** JSON request body. */
  body?: JsonValue;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://westus.api.cognitive.microsoft.com/luis/authoring/v3.0-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ENDPOINT_BY_OPERATION: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, contentType: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (contentType.includes("json") || /^[[{"]/.test(text.trim())) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  return text;
}

/**
 * Typed client for the LUIS Authoring API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.LUIS_KEY });
 * const apps = await client.call("Apps_List", { query: { take: 10 } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Look up a manifest entry by its OpenAPI `operationId`. */
  static endpoint(operationId: string): EndpointSpec | undefined {
    return ENDPOINT_BY_OPERATION.get(operationId);
  }

  /** Substitute `{placeholder}` segments and build a same-origin URL. */
  buildUrl(path: string, pathParams: PathParams = {}, query: Readonly<Record<string, QueryValue>> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const resolved = path.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    const url = new URL(`${base}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute an operation by `operationId` covering 100% of the manifest. */
  async call<T = unknown>(operationId: string, options: CallOptions = {}): Promise<T> {
    const endpoint = ENDPOINT_BY_OPERATION.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, options);
  }

  /** Execute any `METHOD path` pair, e.g. `request("GET", "/apps/")`. */
  async request<T = unknown>(method: string, path: string, options: CallOptions = {}): Promise<T> {
    const { pathParams, query, body, signal } = options;
    const url = this.buildUrl(path, pathParams, query);
    const upperMethod = method.toUpperCase();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.apiKey) {
          headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.apiKey));
        }
        const init: RequestInit = { method: upperMethod, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.headers.get("Content-Type") ?? "");

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${upperMethod} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${upperMethod} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
