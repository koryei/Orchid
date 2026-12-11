import type { EndpointRow } from "./types";

const IA = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}";

/** Integration account callback, key vault, tracking, maps, partners, schemas and sessions. */
export const PART_2: readonly EndpointRow[] = [
  ["POST", `${IA}/listCallbackUrl`, "IntegrationAccounts_ListCallbackUrl"],
  ["POST", `${IA}/listKeyVaultKeys`, "IntegrationAccounts_ListKeyVaultKeys"],
  ["POST", `${IA}/logTrackingEvents`, "IntegrationAccounts_LogTrackingEvents"],
  ["GET", `${IA}/maps`, "IntegrationAccountMaps_List"],
  ["DELETE", `${IA}/maps/{mapName}`, "IntegrationAccountMaps_Delete"],
  ["GET", `${IA}/maps/{mapName}`, "IntegrationAccountMaps_Get"],
  ["PUT", `${IA}/maps/{mapName}`, "IntegrationAccountMaps_CreateOrUpdate"],
  ["POST", `${IA}/maps/{mapName}/listContentCallbackUrl`, "IntegrationAccountMaps_ListContentCallbackUrl"],
  ["GET", `${IA}/partners`, "IntegrationAccountPartners_List"],
  ["DELETE", `${IA}/partners/{partnerName}`, "IntegrationAccountPartners_Delete"],
  ["GET", `${IA}/partners/{partnerName}`, "IntegrationAccountPartners_Get"],
  ["PUT", `${IA}/partners/{partnerName}`, "IntegrationAccountPartners_CreateOrUpdate"],
  ["POST", `${IA}/partners/{partnerName}/listContentCallbackUrl`, "IntegrationAccountPartners_ListContentCallbackUrl"],
  ["POST", `${IA}/regenerateAccessKey`, "IntegrationAccounts_RegenerateAccessKey"],
  ["GET", `${IA}/schemas`, "IntegrationAccountSchemas_List"],
  ["DELETE", `${IA}/schemas/{schemaName}`, "IntegrationAccountSchemas_Delete"],
  ["GET", `${IA}/schemas/{schemaName}`, "IntegrationAccountSchemas_Get"],
  ["PUT", `${IA}/schemas/{schemaName}`, "IntegrationAccountSchemas_CreateOrUpdate"],
  ["POST", `${IA}/schemas/{schemaName}/listContentCallbackUrl`, "IntegrationAccountSchemas_ListContentCallbackUrl"],
  ["GET", `${IA}/sessions`, "IntegrationAccountSessions_List"],
  ["DELETE", `${IA}/sessions/{sessionName}`, "IntegrationAccountSessions_Delete"],
  ["GET", `${IA}/sessions/{sessionName}`, "IntegrationAccountSessions_Get"],
  ["PUT", `${IA}/sessions/{sessionName}`, "IntegrationAccountSessions_CreateOrUpdate"],
  ["POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/locations/{location}/workflows/{workflowName}/validate", "Workflows_ValidateByLocation"],
  ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows", "Workflows_ListByResourceGroup"],
];
