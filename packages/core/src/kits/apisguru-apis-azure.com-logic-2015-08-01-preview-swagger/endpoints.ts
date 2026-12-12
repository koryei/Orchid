/**
 * Endpoint table of the Azure Logic Apps Resource Provider integration account
 * surface: one `[method, path, operationId]` row per OpenAPI operation.
 */
import type { EndpointSpec } from "./types";

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const ACCOUNT = `${RG}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}`;
const ACCOUNTS = `${RG}/providers/Microsoft.Logic/integrationAccounts`;

/** One table row: `[method, path, operationId]`. */
export type Row = readonly [method: string, path: string, operationId: string];

/** 100% of the operations defined in the OpenAPI document. */
export const ROWS: readonly Row[] = [
  ["GET", `${SUB}/providers/Microsoft.Logic/integrationAccounts`, "IntegrationAccounts_ListBySubscription"],
  ["GET", ACCOUNTS, "IntegrationAccounts_ListByResourceGroup"],
  ["DELETE", ACCOUNT, "IntegrationAccounts_Delete"],
  ["GET", ACCOUNT, "IntegrationAccounts_Get"],
  ["PATCH", ACCOUNT, "IntegrationAccounts_Update"],
  ["PUT", ACCOUNT, "IntegrationAccounts_CreateOrUpdate"],
  ["GET", `${ACCOUNT}/agreements`, "IntegrationAccountAgreements_List"],
  ["DELETE", `${ACCOUNT}/agreements/{agreementName}`, "IntegrationAccountAgreements_Delete"],
  ["GET", `${ACCOUNT}/agreements/{agreementName}`, "IntegrationAccountAgreements_Get"],
  ["PUT", `${ACCOUNT}/agreements/{agreementName}`, "IntegrationAccountAgreements_CreateOrUpdate"],
  ["GET", `${ACCOUNT}/certificates`, "IntegrationAccountCertificates_List"],
  ["DELETE", `${ACCOUNT}/certificates/{certificateName}`, "IntegrationAccountCertificates_Delete"],
  ["GET", `${ACCOUNT}/certificates/{certificateName}`, "IntegrationAccountCertificates_Get"],
  ["PUT", `${ACCOUNT}/certificates/{certificateName}`, "IntegrationAccountCertificates_CreateOrUpdate"],
  ["POST", `${ACCOUNT}/listCallbackUrl`, "IntegrationAccounts_ListCallbackUrl"],
  ["GET", `${ACCOUNT}/maps`, "IntegrationAccountMaps_List"],
  ["DELETE", `${ACCOUNT}/maps/{mapName}`, "IntegrationAccountMaps_Delete"],
  ["GET", `${ACCOUNT}/maps/{mapName}`, "IntegrationAccountMaps_Get"],
  ["PUT", `${ACCOUNT}/maps/{mapName}`, "IntegrationAccountMaps_CreateOrUpdate"],
  ["GET", `${ACCOUNT}/partners`, "IntegrationAccountPartners_List"],
  ["DELETE", `${ACCOUNT}/partners/{partnerName}`, "IntegrationAccountPartners_Delete"],
  ["GET", `${ACCOUNT}/partners/{partnerName}`, "IntegrationAccountPartners_Get"],
  ["PUT", `${ACCOUNT}/partners/{partnerName}`, "IntegrationAccountPartners_CreateOrUpdate"],
  ["GET", `${ACCOUNT}/schemas`, "IntegrationAccountSchemas_List"],
  ["DELETE", `${ACCOUNT}/schemas/{schemaName}`, "IntegrationAccountSchemas_Delete"],
  ["GET", `${ACCOUNT}/schemas/{schemaName}`, "IntegrationAccountSchemas_Get"],
  ["PUT", `${ACCOUNT}/schemas/{schemaName}`, "IntegrationAccountSchemas_CreateOrUpdate"],
];

/** The rows as typed endpoint specs (the `SDK_ENDPOINTS` manifest). */
export const ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Operation rows indexed by operation id. */
export const BY_ID: ReadonlyMap<string, Row> = new Map(ROWS.map((row) => [row[2], row]));
