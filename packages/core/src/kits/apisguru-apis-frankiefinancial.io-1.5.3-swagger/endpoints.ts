/**
 * The endpoint table: every operation of the OpenAPI document as one short row.
 * `SDK_ENDPOINTS` and the MCP tool catalogue are both derived from it.
 */
import type { EndpointSpec } from "./types";

/** One row: HTTP method, path template and operation id. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

export const ENDPOINT_ROWS: readonly EndpointRow[] = [
  ["POST", "/business/international/profile", "InternationalBusinessProfile"],
  ["POST", "/business/international/search", "InternationalBusinessSearch"],
  ["POST", "/business/ownership/query", "BusinessOwnershipQuery"],
  ["POST", "/business/reports", "RunBusinessReports"],
  ["POST", "/business/{entityId}/verify", "CheckOrganisation"],
  ["POST", "/document", "CreateDocument"],
  ["POST", "/document/new/compare", "CompareDocument"],
  ["POST", "/document/new/scan", "CreateScanDocument"],
  ["POST", "/document/new/utility/process/compare", "CreateProcessIndustryUtilityDocument"],
  ["POST", "/document/new/verify", "VerifyDocument"],
  ["POST", "/document/search", "SearchDocument"],
  ["DELETE", "/document/{documentId}", "DeleteDocument"],
  ["GET", "/document/{documentId}", "QueryDocument"],
  ["POST", "/document/{documentId}", "UpdateDocument"],
  ["GET", "/document/{documentId}/checks", "QueryDocumentChecks"],
  ["POST", "/document/{documentId}/compare", "UpdateCompareDocument"],
  ["GET", "/document/{documentId}/full", "QueryDocumentFull"],
  ["POST", "/document/{documentId}/scan", "UpdateScanDocument"],
  ["POST", "/document/{documentId}/utility/process/compare", "UpdateProcessIndustryUtilityDocument"],
  ["POST", "/document/{documentId}/utility/process/consent", "UpdateProcessIndustryUtilityDocumentConsent"],
  ["POST", "/document/{documentId}/utility/process/switch", "UpdateProcessIndustryUtilityDocumentSwitch"],
  ["POST", "/document/{documentId}/verify", "UpdateVerifyDocument"],
  ["POST", "/entity", "CreateEntity"],
  ["POST", "/entity/new/idvalidate/getToken", "CreateEntityGetIDVToken"],
  ["POST", "/entity/new/verify/pushToMobile", "CreateCheckEntityPushToMobile"],
  ["POST", "/entity/new/verify/{checkType}/{resultLevel}", "CreateCheckEntity"],
  ["POST", "/entity/search", "SearchEntity"],
  ["DELETE", "/entity/{entityId}", "DeleteEntity"],
  ["GET", "/entity/{entityId}", "QueryEntity"],
  ["POST", "/entity/{entityId}", "UpdateEntity"],
  ["POST", "/entity/{entityId}/check/{checkId}/{checkClass}", "UpdateCheckClassResults"],
  [
    "POST",
    "/entity/{entityId}/check/{checkId}/{checkClass}/{checkClassId}",
    "UpdateCheckClassResult",
  ],
  ["GET", "/entity/{entityId}/checks", "QueryEntityChecks"],
  ["POST", "/entity/{entityId}/flag/blacklist", "BlacklistEntity"],
  ["POST", "/entity/{entityId}/flag/duplicate/{otherId}", "FlagDuplicateEntity"],
  ["POST", "/entity/{entityId}/flag/monitor", "EntityMonitoring"],
  ["POST", "/entity/{entityId}/flag/watchlist", "WatchlistEntity"],
  ["GET", "/entity/{entityId}/full", "QueryEntityFull"],
  ["POST", "/entity/{entityId}/idvalidate/getToken", "UpdateEntityGetIDVToken"],
  ["POST", "/entity/{entityId}/idvalidate/initProcess", "UpdateEntityInitIDVProcess"],
  ["POST", "/entity/{entityId}/status", "UpdateEntityState"],
  ["POST", "/entity/{entityId}/verify/pushToMobile", "UpdateCheckEntityPushToMobile"],
  ["POST", "/entity/{entityId}/verify/{checkType}/{resultLevel}", "UpdateCheckEntity"],
  ["GET", "/retrieve/response/{requestId}", "RetrieveResult"],
  ["GET", "/ruok", "StatusCheck"],
  ["POST", "/your/configured/path/{requestId}", "notifyResult"],
];

/** Expands the compact rows into the public endpoint manifest. */
export function buildEndpoints(rows: readonly EndpointRow[] = ENDPOINT_ROWS): readonly EndpointSpec[] {
  return rows.map(([method, path, operationId]) => ({ method, path, operationId }));
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = buildEndpoints();
