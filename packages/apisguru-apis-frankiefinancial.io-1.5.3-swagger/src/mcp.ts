import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type QueryValue } from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Frankie Financial API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-frankiefinancial.io-1.5.3-swagger";
const SERVER_VERSION = "1.5.3";

const MAX_TEXT = 512;
const MAX_BODY_DEPTH = 12;
const MAX_BODY_NODES = 2_000;
const MAX_BODY_KEYS = 200;
const MAX_BODY_BYTES = 262_144;
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/;
const PRINTABLE_RE = /^[^\u0000-\u001f\u007f]*$/;
const PATH_ID_RE = /^[A-Za-z0-9 _:@+=.,-]+$/;
const CHECK_TYPE_RE = /^[a-z0-9_]+(,[a-z0-9_]+)*$/;

type Shape = Record<string, z.ZodTypeAny>;

interface OperationDef {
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

function bodyIssues(value: unknown): string[] {
  const issues: string[] = [];
  let nodes = 0;
  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_BODY_NODES) {
      issues.push("body has too many values");
      return;
    }
    if (depth > MAX_BODY_DEPTH) {
      issues.push("body is nested too deeply");
      return;
    }
    if (node === null || typeof node !== "object") {
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        walk(item, depth + 1);
      }
      return;
    }
    const entries = Object.entries(node as Record<string, unknown>);
    if (entries.length > MAX_BODY_KEYS) {
      issues.push("body object has too many keys");
    }
    for (const [key, entry] of entries) {
      if (UNSAFE_KEYS.has(key)) {
        issues.push("body contains a forbidden prototype key");
      }
      walk(entry, depth + 1);
    }
  };
  walk(value, 0);
  if (issues.length === 0 && JSON.stringify(value).length > MAX_BODY_BYTES) {
    issues.push("body is too large");
  }
  return issues;
}

const jsonObject: z.ZodTypeAny = z.record(z.unknown()).superRefine((value, ctx) => {
  for (const message of bodyIssues(value)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message });
  }
});

const boundedText = (label: string): z.ZodString =>
  z
    .string()
    .max(MAX_TEXT)
    .regex(PRINTABLE_RE, { message: `${label} must not contain control characters` })
    .describe(label);

const backgroundField = z
  .boolean()
  .optional()
  .describe("Run the call in the background and return a 202 acceptance with a requestId.");

function pathId(label: string, description: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(128)
    .regex(PATH_ID_RE, { message: `${label} contains an unsafe path sequence` })
    .refine((value) => !value.includes("..") && value !== ".", {
      message: `${label} contains an unsafe path sequence`,
    })
    .describe(description);
}

const entityIdParam = pathId("entityId", "The entityId returned by an earlier /entity call.");
const documentIdParam = pathId("documentId", "The documentId returned by an earlier /document call.");
const requestIdParam = pathId("requestId", "The requestId returned in a 202 acceptance response.");
const checkIdParam = pathId("checkId", "The checkId returned from an earlier verify call.");
const checkClassParam = z.enum(["pro", "bcro", "fraudlist"]).describe("The check class the action applies to.");
const checkClassIdParam = pathId("checkClassId", "A PRO/BCRO class ID or a fraudlist source name.");
const otherIdParam = pathId("otherId", "A second entityId used for duplicate resolution.");
const checkTypeParam = z
  .string()
  .min(1)
  .max(256)
  .regex(CHECK_TYPE_RE, { message: "checkType must be comma separated lowercase check names" })
  .describe("Comma separated check types, e.g. profile or two_plus,id.");
const resultLevelParam = z.enum(["simple", "summary", "full"]).describe("How much detail to return.");

const checkTypeQuery = z
  .union([z.string().min(1).max(256).regex(CHECK_TYPE_RE), z.array(z.string().min(1).max(64)).max(32).min(1)])
  .optional()
  .describe("Comma separated (or array of) check types to run.");
const entityCategoriesQuery = z
  .array(z.string().min(1).max(64))
  .max(32)
  .optional()
  .describe("Entity categories to check, e.g. organisation, ubos, officers, all.");
const summaryFullLevelQuery = z.enum(["summary", "full"]).optional().describe("Result detail level.");

const updateFlagsQuery: Shape = {
  noInvalidate: z.boolean().optional().describe("Disable check result invalidation for this update."),
};

const utilityCompareQuery: Shape = {
  planLimit: z.number().int().positive().max(1_000).optional().describe("Maximum number of plans to return."),
};

const pushToMobileQuery: Shape = {
  nopush: z.boolean().optional().describe("Do not send the SMS/email link; the caller delivers it."),
};

const operations: readonly OperationDef[] = [
  {
    name: "international_business_profile",
    description:
      "Retrieve a business profile from any country (AUS included) using a company code from a previous search.",
    method: "POST",
    path: "/business/international/profile",
    operationId: "InternationalBusinessProfile",
    body: z
      .object({ country: z.string().min(1).max(64), company_code: boundedText("company_code").optional() })
      .passthrough(),
    bodyRequired: true,
  },
  {
    name: "international_business_search",
    description: "Search international business registers by name or number and return matching companies.",
    method: "POST",
    path: "/business/international/search",
    operationId: "InternationalBusinessSearch",
    body: z
      .object({
        country: z.string().min(1).max(64),
        organisation_name: boundedText("organisation_name").optional(),
        organisation_number: boundedText("organisation_number").optional(),
      })
      .passthrough(),
    bodyRequired: true,
  },
  {
    name: "business_ownership_query",
    description:
      "Create an ORGANISATION entity and run a UBO ownership query for it (AUS only). Always asynchronous.",
    method: "POST",
    path: "/business/ownership/query",
    operationId: "BusinessOwnershipQuery",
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
  },
  {
    name: "run_business_reports",
    description: "Run credit score / credit report against a new or existing organisation entity (AUS only).",
    method: "POST",
    path: "/business/reports",
    operationId: "RunBusinessReports",
    queryParams: {
      reportTypes: z
        .string()
        .min(1)
        .max(256)
        .regex(CHECK_TYPE_RE, { message: "reportTypes must be comma separated report names" })
        .describe("Comma separated report types, e.g. creditScore,creditReport."),
    },
    body: jsonObject,
    bodyRequired: true,
  },
  {
    name: "check_organisation",
    description: "Run KYC/AML checks on an organisation and/or the individuals associated with it.",
    method: "POST",
    path: "/business/{entityId}/verify",
    operationId: "CheckOrganisation",
    pathParams: { entityId: entityIdParam },
    queryParams: {
      checkType: checkTypeQuery,
      entityCategories: entityCategoriesQuery,
      resultLevel: summaryFullLevelQuery,
      generateReport: boundedText("generateReport").optional().describe("Human readable report type to generate."),
    },
  },
  {
    name: "create_document",
    description: "Create a new document object that can hold identity data and scans.",
    method: "POST",
    path: "/document",
    operationId: "CreateDocument",
    body: jsonObject,
  },
  {
    name: "compare_document",
    description: "Create a document and compare it against another document, e.g. a selfie against a licence photo.",
    method: "POST",
    path: "/document/new/compare",
    operationId: "CompareDocument",
    body: jsonObject,
    bodyRequired: true,
  },
  {
    name: "create_scan_document",
    description: "Create a document and run OCR extraction over the uploaded scans.",
    method: "POST",
    path: "/document/new/scan",
    operationId: "CreateScanDocument",
    body: jsonObject,
  },
  {
    name: "create_process_industry_utility_document",
    description: "Create a utility bill document, extract its data and run the electricity plan comparison.",
    method: "POST",
    path: "/document/new/utility/process/compare",
    operationId: "CreateProcessIndustryUtilityDocument",
    queryParams: utilityCompareQuery,
    body: jsonObject,
  },
  {
    name: "verify_document",
    description: "Create a document and send it for verification against national databases.",
    method: "POST",
    path: "/document/new/verify",
    operationId: "VerifyDocument",
    body: jsonObject,
    bodyRequired: true,
  },
  {
    name: "search_document",
    description: "Search for an existing document by idType, country and idNumber (experimental).",
    method: "POST",
    path: "/document/search",
    operationId: "SearchDocument",
    body: jsonObject,
    bodyRequired: true,
  },
  {
    name: "delete_document",
    description: "Mark a document as deleted so it becomes invisible to further queries.",
    method: "DELETE",
    path: "/document/{documentId}",
    operationId: "DeleteDocument",
    pathParams: { documentId: documentIdParam },
  },
  {
    name: "query_document",
    description: "Query the current status and details of a document.",
    method: "GET",
    path: "/document/{documentId}",
    operationId: "QueryDocument",
    pathParams: { documentId: documentIdParam },
  },
  {
    name: "update_document",
    description: "Update an existing document with corrected details or additional scans.",
    method: "POST",
    path: "/document/{documentId}",
    operationId: "UpdateDocument",
    pathParams: { documentId: documentIdParam },
    queryParams: updateFlagsQuery,
    body: jsonObject,
    bodyRequired: true,
  },
  {
    name: "query_document_checks",
    description: "Retrieve every check performed on a document, including checks run by other institutions.",
    method: "GET",
    path: "/document/{documentId}/checks",
    operationId: "QueryDocumentChecks",
    pathParams: { documentId: documentIdParam },
  },
  {
    name: "update_compare_document",
    description: "Run the comparison process against the scans already attached to a document.",
    method: "POST",
    path: "/document/{documentId}/compare",
    operationId: "UpdateCompareDocument",
    pathParams: { documentId: documentIdParam },
    body: jsonObject,
    bodyRequired: true,
  },
  {
    name: "query_document_full",
    description: "Query a document including all attached scan file data, not just the metadata.",
    method: "GET",
    path: "/document/{documentId}/full",
    operationId: "QueryDocumentFull",
    pathParams: { documentId: documentIdParam },
  },
  {
    name: "update_scan_document",
    description: "Update a document with additional scans and immediately run OCR extraction.",
    method: "POST",
    path: "/document/{documentId}/scan",
    operationId: "UpdateScanDocument",
    pathParams: { documentId: documentIdParam },
    body: jsonObject,
    bodyRequired: true,
  },
  {
    name: "update_process_industry_utility_document",
    description: "Update a utility document and re-run the electricity plan comparison.",
    method: "POST",
    path: "/document/{documentId}/utility/process/compare",
    operationId: "UpdateProcessIndustryUtilityDocument",
    pathParams: { documentId: documentIdParam },
    queryParams: utilityCompareQuery,
    body: jsonObject,
  },
  {
    name: "update_process_industry_utility_document_consent",
    description: "Capture explicit informed consent for a utility plan switch, returning the EIC statement.",
    method: "POST",
    path: "/document/{documentId}/utility/process/consent",
    operationId: "UpdateProcessIndustryUtilityDocumentConsent",
    pathParams: { documentId: documentIdParam },
    body: z.object({ correlationId: boundedText("correlationId"), planId: boundedText("planId") }).passthrough(),
  },
  {
    name: "update_process_industry_utility_document_switch",
    description: "Finalise a utility plan switch request and send it to the selected retailer.",
    method: "POST",
    path: "/document/{documentId}/utility/process/switch",
    operationId: "UpdateProcessIndustryUtilityDocumentSwitch",
    pathParams: { documentId: documentIdParam },
    body: z.object({ correlationId: boundedText("correlationId"), details: jsonObject }).passthrough(),
  },
  {
    name: "update_verify_document",
    description: "Update a document and immediately run the verification process against it.",
    method: "POST",
    path: "/document/{documentId}/verify",
    operationId: "UpdateVerifyDocument",
    pathParams: { documentId: documentIdParam },
    body: jsonObject,
    bodyRequired: true,
  },
  {
    name: "create_entity",
    description: "Create a new entity object holding identity data and attached documents.",
    method: "POST",
    path: "/entity",
    operationId: "CreateEntity",
    body: jsonObject,
  },
  {
    name: "create_entity_get_idv_token",
    description: "Create an entity and obtain a token for the ID Validation SDK.",
    method: "POST",
    path: "/entity/new/idvalidate/getToken",
    operationId: "CreateEntityGetIDVToken",
    body: jsonObject,
    bodyRequired: true,
  },
  {
    name: "create_check_entity_push_to_mobile",
    description: "Create an entity and push a self-verification link to a mobile number.",
    method: "POST",
    path: "/entity/new/verify/pushToMobile",
    operationId: "CreateCheckEntityPushToMobile",
    queryParams: pushToMobileQuery,
    body: jsonObject,
    bodyRequired: true,
  },
  {
    name: "create_check_entity",
    description: "Create an entity and verify its details and documents with the requested check types.",
    method: "POST",
    path: "/entity/new/verify/{checkType}/{resultLevel}",
    operationId: "CreateCheckEntity",
    pathParams: { checkType: checkTypeParam, resultLevel: resultLevelParam },
    body: jsonObject,
    bodyRequired: true,
  },
  {
    name: "search_entity",
    description: "Search for an existing entity by name, address, date of birth or attached documents.",
    method: "POST",
    path: "/entity/search",
    operationId: "SearchEntity",
    body: jsonObject,
    bodyRequired: true,
  },
  {
    name: "delete_entity",
    description: "Mark an entity as deleted for this customer.",
    method: "DELETE",
    path: "/entity/{entityId}",
    operationId: "DeleteEntity",
    pathParams: { entityId: entityIdParam },
  },
  {
    name: "query_entity",
    description: "Query the current status and details of an entity.",
    method: "GET",
    path: "/entity/{entityId}",
    operationId: "QueryEntity",
    pathParams: { entityId: entityIdParam },
  },
  {
    name: "update_entity",
    description: "Update an existing entity with corrected details or additional documents.",
    method: "POST",
    path: "/entity/{entityId}",
    operationId: "UpdateEntity",
    pathParams: { entityId: entityIdParam },
    queryParams: updateFlagsQuery,
    body: jsonObject,
    bodyRequired: true,
  },
  {
    name: "update_check_class_results",
    description: "Batch update the manual status of KYC/AML check class results to force a re-evaluation.",
    method: "POST",
    path: "/entity/{entityId}/check/{checkId}/{checkClass}",
    operationId: "UpdateCheckClassResults",
    pathParams: { entityId: entityIdParam, checkId: checkIdParam, checkClass: checkClassParam },
    body: jsonObject,
    bodyRequired: true,
  },
  {
    name: "update_check_class_result",
    description: "Update the manual status of a single KYC/AML check class result.",
    method: "POST",
    path: "/entity/{entityId}/check/{checkId}/{checkClass}/{checkClassId}",
    operationId: "UpdateCheckClassResult",
    pathParams: {
      entityId: entityIdParam,
      checkId: checkIdParam,
      checkClass: checkClassParam,
      checkClassId: checkClassIdParam,
    },
    queryParams: {
      status: z
        .string()
        .min(1)
        .max(64)
        .regex(/^[a-z_]+$/, { message: "status must be a lowercase status name" })
        .describe("The new status, e.g. true_positive, false_positive or stale."),
      undo: z.boolean().optional().describe("Undo a prior operation."),
    },
  },
  {
    name: "query_entity_checks",
    description: "Retrieve every verification check performed on an entity and its documents.",
    method: "GET",
    path: "/entity/{entityId}/checks",
    operationId: "QueryEntityChecks",
    pathParams: { entityId: entityIdParam },
    queryParams: {
      alldata: z.boolean().optional().describe("Include expired results as well as the filtered view."),
    },
  },
  {
    name: "blacklist_entity",
    description: "Set or clear the blacklist flag on an entity with an optional reason and attribute.",
    method: "POST",
    path: "/entity/{entityId}/flag/blacklist",
    operationId: "BlacklistEntity",
    pathParams: { entityId: entityIdParam },
    queryParams: {
      set: z.boolean().describe("True to blacklist, false to remove the blacklist."),
      reason: boundedText("reason").optional().describe("Reason for blacklisting, e.g. IDENTITY_TAKEOVER."),
      blockedBy: boundedText("blockedBy").optional().describe("Who is setting the blacklist."),
      attribute: boundedText("attribute").optional().describe("The blacklisted attribute, e.g. ENTIRE_PROFILE."),
      originalId: boundedText("originalId").optional().describe("ID of the matching blacklisted entity."),
    },
  },
  {
    name: "flag_duplicate_entity",
    description: "Resolve the duplicate state between two entities.",
    method: "POST",
    path: "/entity/{entityId}/flag/duplicate/{otherId}",
    operationId: "FlagDuplicateEntity",
    pathParams: { entityId: entityIdParam, otherId: otherIdParam },
    queryParams: {
      set: z.boolean().describe("True if the entities are duplicates, false if they are distinct."),
    },
  },
  {
    name: "entity_monitoring",
    description: "Set or clear the ongoing AML monitoring flag on an entity.",
    method: "POST",
    path: "/entity/{entityId}/flag/monitor",
    operationId: "EntityMonitoring",
    pathParams: { entityId: entityIdParam },
    queryParams: { set: z.boolean().describe("True to enable monitoring, false to disable it.") },
  },
  {
    name: "watchlist_entity",
    description: "Set or clear the watchlist flag on an entity with an optional reason and comment.",
    method: "POST",
    path: "/entity/{entityId}/flag/watchlist",
    operationId: "WatchlistEntity",
    pathParams: { entityId: entityIdParam },
    queryParams: {
      set: z.boolean().describe("True to watchlist, false to remove from the watchlist."),
      reason: boundedText("reason").optional().describe("Reason for watchlisting, e.g. WAS_BLACKLISTED."),
      comment: boundedText("comment").optional().describe("Free text comment describing the request."),
    },
  },
  {
    name: "query_entity_full",
    description: "Query an entity including all attached document file data.",
    method: "GET",
    path: "/entity/{entityId}/full",
    operationId: "QueryEntityFull",
    pathParams: { entityId: entityIdParam },
  },
  {
    name: "update_entity_get_idv_token",
    description: "Update an entity and obtain a token for the ID Validation SDK.",
    method: "POST",
    path: "/entity/{entityId}/idvalidate/getToken",
    operationId: "UpdateEntityGetIDVToken",
    pathParams: { entityId: entityIdParam },
    body: jsonObject,
    bodyRequired: true,
  },
  {
    name: "update_entity_init_idv_process",
    description: "Update an entity and start processing captured IDV data and reports.",
    method: "POST",
    path: "/entity/{entityId}/idvalidate/initProcess",
    operationId: "UpdateEntityInitIDVProcess",
    pathParams: { entityId: entityIdParam },
    body: jsonObject,
    bodyRequired: true,
  },
  {
    name: "update_entity_state",
    description: "Update the manual state, risk override and comment of an entity.",
    method: "POST",
    path: "/entity/{entityId}/status",
    operationId: "UpdateEntityState",
    pathParams: { entityId: entityIdParam },
    queryParams: {
      set: z
        .enum(["wait", "fail", "archived", "clear", "inactive"])
        .optional()
        .describe("The manual entity status to apply."),
      risk: z
        .enum(["low", "medium", "high", "unacceptable", "significant"])
        .optional()
        .describe("Manual risk override until a real risk factor is computed."),
      comment: boundedText("comment").optional().describe("Free text comment describing the request."),
    },
  },
  {
    name: "update_check_entity_push_to_mobile",
    description: "Update an entity and push a self-verification link to a mobile number.",
    method: "POST",
    path: "/entity/{entityId}/verify/pushToMobile",
    operationId: "UpdateCheckEntityPushToMobile",
    pathParams: { entityId: entityIdParam },
    queryParams: {
      ...pushToMobileQuery,
      phase: z.number().int().min(0).max(10).optional().describe("Push to mobile phase; 2 skips detail capture."),
    },
    body: jsonObject,
    bodyRequired: true,
  },
  {
    name: "update_check_entity",
    description: "Update an entity and verify it with the requested check types and result level.",
    method: "POST",
    path: "/entity/{entityId}/verify/{checkType}/{resultLevel}",
    operationId: "UpdateCheckEntity",
    pathParams: { entityId: entityIdParam, checkType: checkTypeParam, resultLevel: resultLevelParam },
    queryParams: {
      force: z.boolean().optional().describe("Force the verification, ignoring data aging or past checks."),
      noInvalidate: z.boolean().optional().describe("Disable check result invalidation for this request."),
    },
    body: jsonObject,
    bodyRequired: true,
  },
  {
    name: "retrieve_result",
    description: "Re-retrieve a previous response, e.g. after a background notification, from the encrypted cache.",
    method: "GET",
    path: "/retrieve/response/{requestId}",
    operationId: "RetrieveResult",
    pathParams: { requestId: requestIdParam },
    queryParams: {
      payload: z.enum(["string", "object"]).optional().describe("Encoding of the returned payload field."),
    },
  },
  {
    name: "status_check",
    description: "Simple health check of the Frankie Financial service.",
    method: "GET",
    path: "/ruok",
    operationId: "StatusCheck",
    queryParams: {
      askingNicely: z.boolean().optional().describe("If true, the request is being made politely."),
    },
  },
  {
    name: "notify_result",
    description: "Receive a push notification payload for a backgrounded request.",
    method: "POST",
    path: "/your/configured/path/{requestId}",
    operationId: "notifyResult",
    pathParams: { requestId: requestIdParam },
    body: jsonObject,
  },
];

function buildSchema(def: OperationDef): z.ZodObject<Shape> {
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

const SECRET_PATTERNS: readonly (readonly [RegExp, string])[] = [
  [/(api[_-]?key["']?\s*[:=]\s*)["']?[^\s"',;]+/gi, "$1[REDACTED]"],
  [/(bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]"],
  [/((?:access|refresh|idv)[_-]?token["']?\s*[:=]\s*)["']?[^\s"',;]+/gi, "$1[REDACTED]"],
  [/(authorization["']?\s*[:=]\s*)["']?[^\s"',;]+/gi, "$1[REDACTED]"],
  [/(\b(?:sk|pk)_(?:live|test)_)[A-Za-z0-9]+/g, "$1[REDACTED]"],
];

function redact(text: string): string {
  let output = text;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    output = output.replace(pattern, replacement);
  }
  return output;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const issues = error.issues.map((issue) => issue.message).join("; ");
    return { content: [{ type: "text", text: redact(issues) }], isError: true };
  }
  const message = redact(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  const result = schema.safeParse(input);
  if (!result.success) {
    return errorResult(result.error);
  }
  const parsed = result.data as Record<string, unknown>;
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function makeTool(client: OrchidClient, def: OperationDef): McpTool {
  const schema = buildSchema(def);
  const pathKeys = Object.keys(def.pathParams ?? {});
  const queryKeys = Object.keys(def.queryParams ?? {});
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, async (values) => {
        const path: Record<string, string | number> = {};
        for (const key of pathKeys) {
          path[key] = String(values[key]);
        }
        const query: Record<string, QueryValue> = {};
        for (const key of queryKeys) {
          const value = values[key];
          query[key] = Array.isArray(value) ? (value as (string | number)[]).join(",") : (value as QueryValue);
        }
        return client.call(def.method, def.path, { path, query, body: values.body }, {
          background: values.background === true,
        });
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return operations.map((def) => makeTool(client, def));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
