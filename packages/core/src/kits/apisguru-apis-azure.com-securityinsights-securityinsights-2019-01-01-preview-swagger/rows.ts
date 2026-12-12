/**
 * Operations table for the Azure Security Insights API: the shared workspace
 * path prefix plus one short row per OpenAPI operation.
 */

/** Workspace-scoped path prefix shared by every operation but `Operations_List`. */
export const P =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{operationalInsightsResourceProvider}" +
  "/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights";

/** One parsed endpoint row. */
export interface Row {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Split one `"METHOD suffix Operation_Id"` line (a leading `~` marks an absolute path). */
export function parseRow(line: string): Row {
  const [method, suffix, operationId] = line.split(" ") as [string, string, string];
  return { method, path: suffix.startsWith("~") ? suffix.slice(1) : P + suffix, operationId };
}

/**
 * Operations table, part 1: operations, aggregations, alert rules, actions,
 * bookmarks, cases, comments and relations.
 */
export const PART_1: readonly string[] = [
  "GET ~/providers/Microsoft.SecurityInsights/operations Operations_List",
  "GET /aggregations/{aggregationsName} CasesAggregations_Get",
  "GET /alertRuleTemplates AlertRuleTemplates_List",
  "GET /alertRuleTemplates/{alertRuleTemplateId} AlertRuleTemplates_Get",
  "GET /alertRules AlertRules_List",
  "DELETE /alertRules/{ruleId} AlertRules_Delete",
  "GET /alertRules/{ruleId} AlertRules_Get",
  "PUT /alertRules/{ruleId} AlertRules_CreateOrUpdate",
  "GET /alertRules/{ruleId}/actions Actions_ListByAlertRule",
  "DELETE /alertRules/{ruleId}/actions/{actionId} AlertRules_DeleteAction",
  "GET /alertRules/{ruleId}/actions/{actionId} AlertRules_GetAction",
  "PUT /alertRules/{ruleId}/actions/{actionId} AlertRules_CreateOrUpdateAction",
  "GET /bookmarks Bookmarks_List",
  "DELETE /bookmarks/{bookmarkId} Bookmarks_Delete",
  "GET /bookmarks/{bookmarkId} Bookmarks_Get",
  "PUT /bookmarks/{bookmarkId} Bookmarks_CreateOrUpdate",
  "GET /bookmarks/{bookmarkId}/relations BookmarkRelations_List",
  "DELETE /bookmarks/{bookmarkId}/relations/{relationName} BookmarkRelations_DeleteRelation",
  "GET /bookmarks/{bookmarkId}/relations/{relationName} BookmarkRelations_GetRelation",
  "PUT /bookmarks/{bookmarkId}/relations/{relationName} BookmarkRelations_CreateOrUpdateRelation",
  "GET /cases Cases_List",
  "DELETE /cases/{caseId} Cases_Delete",
  "GET /cases/{caseId} Cases_Get",
  "PUT /cases/{caseId} Cases_CreateOrUpdate",
  "GET /cases/{caseId}/comments Comments_ListByCase",
  "GET /cases/{caseId}/comments/{caseCommentId} Cases_GetComment",
  "PUT /cases/{caseId}/comments/{caseCommentId} CaseComments_CreateComment",
  "GET /cases/{caseId}/relations CaseRelations_List",
  "DELETE /cases/{caseId}/relations/{relationName} CaseRelations_DeleteRelation",
  "GET /cases/{caseId}/relations/{relationName} CaseRelations_GetRelation",
  "PUT /cases/{caseId}/relations/{relationName} CaseRelations_CreateOrUpdateRelation",
];

/**
 * Operations table, part 2: data connectors, entities, entity queries, office
 * consents and product settings.
 */
export const PART_2: readonly string[] = [
  "GET /dataConnectors DataConnectors_List",
  "DELETE /dataConnectors/{dataConnectorId} DataConnectors_Delete",
  "GET /dataConnectors/{dataConnectorId} DataConnectors_Get",
  "PUT /dataConnectors/{dataConnectorId} DataConnectors_CreateOrUpdate",
  "GET /entities Entities_List",
  "GET /entities/{entityId} Entities_Get",
  "POST /entities/{entityId}/expand Entities_Expand",
  "GET /entityQueries EntityQueries_List",
  "GET /entityQueries/{entityQueryId} EntityQueries_Get",
  "GET /officeConsents OfficeConsents_List",
  "DELETE /officeConsents/{consentId} OfficeConsents_Delete",
  "GET /officeConsents/{consentId} OfficeConsents_Get",
  "GET /settings/{settingsName} ProductSettings_Get",
  "PUT /settings/{settingsName} ProductSettings_Update",
];

/** 100% of the operations defined in the OpenAPI document, one row each. */
export const ROWS: readonly Row[] = [...PART_1, ...PART_2].map(parseRow);
