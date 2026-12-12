/**
 * Operations table, part 2: data connectors, entities, entity queries, office
 * consents and product settings. Paths are suffixes of the shared workspace
 * prefix (see `row.ts`).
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
