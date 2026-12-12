/**
 * The semantic MCP catalogue: one declarative entry per OpenAPI operation.
 * Tool names are derived from the operation id, schemas from the declared
 * path and query shapes, so no tool is hand written twice.
 */
import { z } from "zod";
import {
  backgroundField,
  boundedText,
  checkClassIdParam,
  checkClassParam,
  checkIdParam,
  checkStatusQuery,
  checkTypeParam,
  checkTypeQuery,
  documentIdParam,
  entityCategoriesQuery,
  entityIdParam,
  jsonObject,
  otherIdParam,
  phaseQuery,
  pushToMobileQuery,
  requestIdParam,
  resultLevelParam,
  summaryFullLevelQuery,
  updateFlagsQuery,
  utilityCompareQuery,
  type Shape,
} from "./mcp-schemas";

/** One operation plus the input shape its MCP tool exposes. */
export interface OperationDef {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly pathParams?: Shape;
  readonly queryParams?: Shape;
  readonly body?: z.ZodTypeAny;
  readonly bodyRequired?: boolean;
}

/** Fields beyond the identity of an operation. */
type Extras = Omit<OperationDef, "name" | "description" | "method" | "path" | "operationId">;

/** `CreateEntityGetIDVToken` becomes `create_entity_get_idv_token`. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function op(operationId: string, description: string, method: string, path: string, extras: Extras = {}): OperationDef {
  return { name: toolName(operationId), description, method, path, operationId, ...extras };
}

const entityPath = { entityId: entityIdParam };
const documentPath = { documentId: documentIdParam };
const requestPath = { requestId: requestIdParam };

/** Every tool of the Frankie Financial MCP server, in OpenAPI order. */
export const OPERATIONS: readonly OperationDef[] = [
  op("InternationalBusinessProfile", "Retrieve a business profile from any country (AUS included) using a company code from a previous search.", "POST", "/business/international/profile", {
    body: z.object({ country: z.string().min(1).max(64), company_code: boundedText("company_code").optional() }).passthrough(),
    bodyRequired: true,
  }),
  op("InternationalBusinessSearch", "Search international business registers by name or number and return matching companies.", "POST", "/business/international/search", {
    body: z
      .object({
        country: z.string().min(1).max(64),
        organisation_name: boundedText("organisation_name").optional(),
        organisation_number: boundedText("organisation_number").optional(),
      })
      .passthrough(),
    bodyRequired: true,
  }),
  op("BusinessOwnershipQuery", "Create an ORGANISATION entity and run a UBO ownership query for it (AUS only). Always asynchronous.", "POST", "/business/ownership/query", {
    queryParams: {
      checkType: checkTypeQuery,
      entityCategories: entityCategoriesQuery,
      resultLevel: summaryFullLevelQuery,
      validation: z.enum(["on", "off", "only", "acn"]).optional().describe("Pre-query ACN validation mode."),
      generateReport: boundedText("generateReport").optional().describe("Human readable report type to generate."),
      includeHistorical: z.boolean().optional().describe("Include historical ownership data."),
      onlyProfile: z.boolean().optional().describe("Request the profile only, not the full UBO report."),
    },
    body: z.object({ organisation: jsonObject }).passthrough(),
    bodyRequired: true,
  }),
  op("RunBusinessReports", "Run credit score / credit report against a new or existing organisation entity (AUS only).", "POST", "/business/reports", {
    queryParams: {
      reportTypes: z
        .string()
        .min(1)
        .max(256)
        .regex(/^[a-z0-9_]+(,[a-z0-9_]+)*$/, { message: "reportTypes must be comma separated report names" })
        .describe("Comma separated report types, e.g. creditScore,creditReport."),
    },
    body: jsonObject,
    bodyRequired: true,
  }),
  op("CheckOrganisation", "Run KYC/AML checks on an organisation and/or the individuals associated with it.", "POST", "/business/{entityId}/verify", {
    pathParams: entityPath,
    queryParams: {
      checkType: checkTypeQuery,
      entityCategories: entityCategoriesQuery,
      resultLevel: summaryFullLevelQuery,
      generateReport: boundedText("generateReport").optional().describe("Human readable report type to generate."),
    },
  }),
  op("CreateDocument", "Create a new document object that can hold identity data and scans.", "POST", "/document", { body: jsonObject }),
  op("CompareDocument", "Create a document and compare it against another document, e.g. a selfie against a licence photo.", "POST", "/document/new/compare", {
    body: jsonObject,
    bodyRequired: true,
  }),
  op("CreateScanDocument", "Create a document and run OCR extraction over the uploaded scans.", "POST", "/document/new/scan", { body: jsonObject }),
  op("CreateProcessIndustryUtilityDocument", "Create a utility bill document, extract its data and run the electricity plan comparison.", "POST", "/document/new/utility/process/compare", {
    queryParams: utilityCompareQuery,
    body: jsonObject,
  }),
  op("VerifyDocument", "Create a document and send it for verification against national databases.", "POST", "/document/new/verify", {
    body: jsonObject,
    bodyRequired: true,
  }),
  op("SearchDocument", "Search for an existing document by idType, country and idNumber (experimental).", "POST", "/document/search", {
    body: jsonObject,
    bodyRequired: true,
  }),
  op("DeleteDocument", "Mark a document as deleted so it becomes invisible to further queries.", "DELETE", "/document/{documentId}", {
    pathParams: documentPath,
  }),
  op("QueryDocument", "Query the current status and details of a document.", "GET", "/document/{documentId}", { pathParams: documentPath }),
  op("UpdateDocument", "Update an existing document with corrected details or additional scans.", "POST", "/document/{documentId}", {
    pathParams: documentPath,
    queryParams: updateFlagsQuery,
    body: jsonObject,
    bodyRequired: true,
  }),
  op("QueryDocumentChecks", "Retrieve every check performed on a document, including checks run by other institutions.", "GET", "/document/{documentId}/checks", {
    pathParams: documentPath,
  }),
  op("UpdateCompareDocument", "Run the comparison process against the scans already attached to a document.", "POST", "/document/{documentId}/compare", {
    pathParams: documentPath,
    body: jsonObject,
    bodyRequired: true,
  }),
  op("QueryDocumentFull", "Query a document including all attached scan file data, not just the metadata.", "GET", "/document/{documentId}/full", {
    pathParams: documentPath,
  }),
  op("UpdateScanDocument", "Update a document with additional scans and immediately run OCR extraction.", "POST", "/document/{documentId}/scan", {
    pathParams: documentPath,
    body: jsonObject,
    bodyRequired: true,
  }),
  op("UpdateProcessIndustryUtilityDocument", "Update a utility document and re-run the electricity plan comparison.", "POST", "/document/{documentId}/utility/process/compare", {
    pathParams: documentPath,
    queryParams: utilityCompareQuery,
    body: jsonObject,
  }),
  op("UpdateProcessIndustryUtilityDocumentConsent", "Capture explicit informed consent for a utility plan switch, returning the EIC statement.", "POST", "/document/{documentId}/utility/process/consent", {
    pathParams: documentPath,
    body: z.object({ correlationId: boundedText("correlationId"), planId: boundedText("planId") }).passthrough(),
  }),
  op("UpdateProcessIndustryUtilityDocumentSwitch", "Finalise a utility plan switch request and send it to the selected retailer.", "POST", "/document/{documentId}/utility/process/switch", {
    pathParams: documentPath,
    body: z.object({ correlationId: boundedText("correlationId"), details: jsonObject }).passthrough(),
  }),
  op("UpdateVerifyDocument", "Update a document and immediately run the verification process against it.", "POST", "/document/{documentId}/verify", {
    pathParams: documentPath,
    body: jsonObject,
    bodyRequired: true,
  }),
  op("CreateEntity", "Create a new entity object holding identity data and attached documents.", "POST", "/entity", { body: jsonObject }),
  op("CreateEntityGetIDVToken", "Create an entity and obtain a token for the ID Validation SDK.", "POST", "/entity/new/idvalidate/getToken", {
    body: jsonObject,
    bodyRequired: true,
  }),
  op("CreateCheckEntityPushToMobile", "Create an entity and push a self-verification link to a mobile number.", "POST", "/entity/new/verify/pushToMobile", {
    queryParams: pushToMobileQuery,
    body: jsonObject,
    bodyRequired: true,
  }),
  op("CreateCheckEntity", "Create an entity and verify its details and documents with the requested check types.", "POST", "/entity/new/verify/{checkType}/{resultLevel}", {
    pathParams: { checkType: checkTypeParam, resultLevel: resultLevelParam },
    body: jsonObject,
    bodyRequired: true,
  }),
  op("SearchEntity", "Search for an existing entity by name, address, date of birth or attached documents.", "POST", "/entity/search", {
    body: jsonObject,
    bodyRequired: true,
  }),
  op("DeleteEntity", "Mark an entity as deleted for this customer.", "DELETE", "/entity/{entityId}", { pathParams: entityPath }),
  op("QueryEntity", "Query the current status and details of an entity.", "GET", "/entity/{entityId}", { pathParams: entityPath }),
  op("UpdateEntity", "Update an existing entity with corrected details or additional documents.", "POST", "/entity/{entityId}", {
    pathParams: entityPath,
    queryParams: updateFlagsQuery,
    body: jsonObject,
    bodyRequired: true,
  }),
  op("UpdateCheckClassResults", "Batch update the manual status of KYC/AML check class results to force a re-evaluation.", "POST", "/entity/{entityId}/check/{checkId}/{checkClass}", {
    pathParams: { entityId: entityIdParam, checkId: checkIdParam, checkClass: checkClassParam },
    body: jsonObject,
    bodyRequired: true,
  }),
  op("UpdateCheckClassResult", "Update the manual status of a single KYC/AML check class result.", "POST", "/entity/{entityId}/check/{checkId}/{checkClass}/{checkClassId}", {
    pathParams: { entityId: entityIdParam, checkId: checkIdParam, checkClass: checkClassParam, checkClassId: checkClassIdParam },
    queryParams: { status: checkStatusQuery, undo: z.boolean().optional().describe("Undo a prior operation.") },
  }),
  op("QueryEntityChecks", "Retrieve every verification check performed on an entity and its documents.", "GET", "/entity/{entityId}/checks", {
    pathParams: entityPath,
    queryParams: { alldata: z.boolean().optional().describe("Include expired results as well as the filtered view.") },
  }),
  op("BlacklistEntity", "Set or clear the blacklist flag on an entity with an optional reason and attribute.", "POST", "/entity/{entityId}/flag/blacklist", {
    pathParams: entityPath,
    queryParams: {
      set: z.boolean().describe("True to blacklist, false to remove the blacklist."),
      reason: boundedText("reason").optional().describe("Reason for blacklisting, e.g. IDENTITY_TAKEOVER."),
      blockedBy: boundedText("blockedBy").optional().describe("Who is setting the blacklist."),
      attribute: boundedText("attribute").optional().describe("The blacklisted attribute, e.g. ENTIRE_PROFILE."),
      originalId: boundedText("originalId").optional().describe("ID of the matching blacklisted entity."),
    },
  }),
  op("FlagDuplicateEntity", "Resolve the duplicate state between two entities.", "POST", "/entity/{entityId}/flag/duplicate/{otherId}", {
    pathParams: { entityId: entityIdParam, otherId: otherIdParam },
    queryParams: { set: z.boolean().describe("True if the entities are duplicates, false if they are distinct.") },
  }),
  op("EntityMonitoring", "Set or clear the ongoing AML monitoring flag on an entity.", "POST", "/entity/{entityId}/flag/monitor", {
    pathParams: entityPath,
    queryParams: { set: z.boolean().describe("True to enable monitoring, false to disable it.") },
  }),
  op("WatchlistEntity", "Set or clear the watchlist flag on an entity with an optional reason and comment.", "POST", "/entity/{entityId}/flag/watchlist", {
    pathParams: entityPath,
    queryParams: {
      set: z.boolean().describe("True to watchlist, false to remove from the watchlist."),
      reason: boundedText("reason").optional().describe("Reason for watchlisting, e.g. WAS_BLACKLISTED."),
      comment: boundedText("comment").optional().describe("Free text comment describing the request."),
    },
  }),
  op("QueryEntityFull", "Query an entity including all attached document file data.", "GET", "/entity/{entityId}/full", { pathParams: entityPath }),
  op("UpdateEntityGetIDVToken", "Update an entity and obtain a token for the ID Validation SDK.", "POST", "/entity/{entityId}/idvalidate/getToken", {
    pathParams: entityPath,
    body: jsonObject,
    bodyRequired: true,
  }),
  op("UpdateEntityInitIDVProcess", "Update an entity and start processing captured IDV data and reports.", "POST", "/entity/{entityId}/idvalidate/initProcess", {
    pathParams: entityPath,
    body: jsonObject,
    bodyRequired: true,
  }),
  op("UpdateEntityState", "Update the manual state, risk override and comment of an entity.", "POST", "/entity/{entityId}/status", {
    pathParams: entityPath,
    queryParams: {
      set: z.enum(["wait", "fail", "archived", "clear", "inactive"]).optional().describe("The manual entity status to apply."),
      risk: z.enum(["low", "medium", "high", "unacceptable", "significant"]).optional().describe("Manual risk override until a real risk factor is computed."),
      comment: boundedText("comment").optional().describe("Free text comment describing the request."),
    },
  }),
  op("UpdateCheckEntityPushToMobile", "Update an entity and push a self-verification link to a mobile number.", "POST", "/entity/{entityId}/verify/pushToMobile", {
    pathParams: entityPath,
    queryParams: { ...pushToMobileQuery, phase: phaseQuery },
    body: jsonObject,
    bodyRequired: true,
  }),
  op("UpdateCheckEntity", "Update an entity and verify it with the requested check types and result level.", "POST", "/entity/{entityId}/verify/{checkType}/{resultLevel}", {
    pathParams: { entityId: entityIdParam, checkType: checkTypeParam, resultLevel: resultLevelParam },
    queryParams: {
      force: z.boolean().optional().describe("Force the verification, ignoring data aging or past checks."),
      noInvalidate: z.boolean().optional().describe("Disable check result invalidation for this request."),
    },
    body: jsonObject,
    bodyRequired: true,
  }),
  op("RetrieveResult", "Re-retrieve a previous response, e.g. after a background notification, from the encrypted cache.", "GET", "/retrieve/response/{requestId}", {
    pathParams: requestPath,
    queryParams: { payload: z.enum(["string", "object"]).optional().describe("Encoding of the returned payload field.") },
  }),
  op("StatusCheck", "Simple health check of the Frankie Financial service.", "GET", "/ruok", {
    queryParams: { askingNicely: z.boolean().optional().describe("If true, the request is being made politely.") },
  }),
  op("notifyResult", "Receive a push notification payload for a backgrounded request.", "POST", "/your/configured/path/{requestId}", {
    pathParams: requestPath,
    body: jsonObject,
  }),
];

/** Strict Zod object schema of one tool's input. */
export function buildSchema(def: OperationDef): z.ZodObject<Shape> {
  const shape: Shape = {
    ...(def.pathParams ?? {}),
    ...(def.queryParams ?? {}),
    background: backgroundField,
  };
  if (def.body) {
    shape.body = def.bodyRequired === true ? def.body : def.body.optional();
  }
  return z.object(shape).strict();
}
