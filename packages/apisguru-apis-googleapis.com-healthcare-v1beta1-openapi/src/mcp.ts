/**
 * Semantic MCP server for the Google Cloud Healthcare API (v1beta1).
 *
 * Every OpenAPI operation is exposed as a single MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link HealthcareClient}.
 */
import { z } from "zod";
import { HealthcareClient, findEndpoint, type ClientConfig, type HttpMethod } from "./client.js";

const name = z
  .string()
  .min(1)
  .describe(
    "Resource name, e.g. 'projects/p/locations/l/datasets/d/fhirStores/s/fhir/Patient/1' or 'projects/p/locations/l/datasets/d/operations/o'."
  );
const parent = z
  .string()
  .min(1)
  .describe("Parent resource name, e.g. 'projects/p/locations/l/datasets/d'.");
const resource = z
  .string()
  .min(1)
  .describe("Resource whose IAM policy or storage info is addressed.");
const body = z
  .record(z.unknown())
  .describe("Request body as a JSON object matching the operation's OpenAPI schema.");

/** Standard Cloud Healthcare query parameters accepted by every tool. */
const standard = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Quota identifier for server-side applications."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media."),
  upload_protocol: z.string().optional().describe("Upload protocol for media."),
};

const page = {
  pageSize: z.number().int().positive().max(1000).optional().describe("Maximum number of items to return."),
  pageToken: z.string().optional().describe("Token for the next page of results."),
};

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: HealthcareClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
  const registered = findEndpoint(definition.method, definition.path);
  if (!registered) {
    throw new Error(`MCP tool ${definition.name} does not map to a declared SDK endpoint`);
  }
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      const parsed = definition.inputSchema.parse(input);
      return definition.handler(parsed, context);
    },
  };
}

/** Splits an input bag into the operation body, its path params and its query. */
function split(input: { readonly [key: string]: unknown }, pathKeys: readonly string[]): {
  body: { readonly [key: string]: unknown };
  path: { readonly [key: string]: string };
  query: { readonly [key: string]: unknown };
} {
  const path: { [key: string]: string } = {};
  const query: { [key: string]: unknown } = {};
  const requestBody: { [key: string]: unknown } = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) continue;
    if (pathKeys.includes(key)) path[key] = String(value);
    else if (key === "body") requestBody.body = value;
    else query[key] = value;
  }
  return { body: requestBody, path, query };
}

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "healthcare_checkDataAccess",
    description: "Checks whether a data_id in a consent store is consented for a given use.",
    method: "POST",
    path: "/v1beta1/{consentStore}:checkDataAccess",
    operationId: "healthcare.projects.locations.datasets.consentStores.checkDataAccess",
    inputSchema: z
      .object({
        consentStore: z.string().min(1).describe("Consent store name."),
        body: z.record(z.unknown()).describe("CheckDataAccessRequest."),
        ...standard,
      })
      .strict(),
    handler: (input: { consentStore: string; body: { [key: string]: unknown } }, { client }) =>
      client.consentStoresCheckDataAccess(input.consentStore, input.body),
  }),
  defineTool({
    name: "healthcare_evaluateUserConsents",
    description: "Evaluates the user's Consents for all matching User data mappings.",
    method: "POST",
    path: "/v1beta1/{consentStore}:evaluateUserConsents",
    operationId: "healthcare.projects.locations.datasets.consentStores.evaluateUserConsents",
    inputSchema: z
      .object({
        consentStore: z.string().min(1).describe("Consent store name."),
        body: z.record(z.unknown()).describe("EvaluateUserConsentsRequest."),
        ...standard,
      })
      .strict(),
    handler: (input: { consentStore: string; body: { [key: string]: unknown } }, { client }) =>
      client.consentStoresEvaluateUserConsents(input.consentStore, input.body),
  }),
  defineTool({
    name: "healthcare_queryAccessibleData",
    description: "Queries all data_ids consented for a use in a consent store and writes them to a destination.",
    method: "POST",
    path: "/v1beta1/{consentStore}:queryAccessibleData",
    operationId: "healthcare.projects.locations.datasets.consentStores.queryAccessibleData",
    inputSchema: z
      .object({
        consentStore: z.string().min(1).describe("Consent store name."),
        body: z.record(z.unknown()).describe("QueryAccessibleDataRequest."),
        ...standard,
      })
      .strict(),
    handler: (input: { consentStore: string; body: { [key: string]: unknown } }, { client }) =>
      client.consentStoresQueryAccessibleData(input.consentStore, input.body),
  }),
  defineTool({
    name: "healthcare_messagesDelete",
    description: "Deletes an HL7v2 message.",
    method: "DELETE",
    path: "/v1beta1/{name}",
    operationId: "healthcare.projects.locations.datasets.hl7V2Stores.messages.delete",
    inputSchema: z.object({ name, ...standard }).strict(),
    handler: (input: { name: string }, { client }) => client.messagesDelete(input.name),
  }),
  defineTool({
    name: "healthcare_operationsGet",
    description: "Gets the latest state of a long-running operation.",
    method: "GET",
    path: "/v1beta1/{name}",
    operationId: "healthcare.projects.locations.datasets.operations.get",
    inputSchema: z
      .object({
        name,
        view: z
          .enum(["MESSAGE_VIEW_UNSPECIFIED", "RAW_ONLY", "PARSED_ONLY", "FULL", "SCHEMATIZED_ONLY", "BASIC"])
          .optional()
          .describe("Specifies which parts of the Message resource to return in the response."),
        ...standard,
      })
      .strict(),
    handler: (input: { name: string; view?: string }, { client }) =>
      client.operationsGet(input.name, { view: input.view }),
  }),
  defineTool({
    name: "healthcare_messagesPatch",
    description: "Updates the labels of an HL7v2 message.",
    method: "PATCH",
    path: "/v1beta1/{name}",
    operationId: "healthcare.projects.locations.datasets.hl7V2Stores.messages.patch",
    inputSchema: z
      .object({
        name,
        body: z.record(z.unknown()).describe("Message with the labels to merge."),
        updateMask: z.string().optional().describe("Field mask applied to the resource."),
        ...standard,
      })
      .strict(),
    handler: (input: { name: string; body: { [key: string]: unknown }; updateMask?: string }, { client }) =>
      client.messagesPatch(input.name, input.body, { updateMask: input.updateMask }),
  }),
  defineTool({
    name: "healthcare_fhirUpdate",
    description: "Updates the entire contents of a FHIR resource.",
    method: "PUT",
    path: "/v1beta1/{name}",
    operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.update",
    inputSchema: z.object({ name, body: z.record(z.unknown()).describe("HttpBody with the FHIR resource."), ...standard }).strict(),
    handler: (input: { name: string; body: { [key: string]: unknown } }, { client }) =>
      client.fhirUpdate(input.name, input.body),
  }),
  defineTool({
    name: "healthcare_fhirPatientConsentEnforcementStatus",
    description: "Returns the consent enforcement status of all consent resources for a patient.",
    method: "GET",
    path: "/v1beta1/{name}/$consent-enforcement-status",
    operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.Patient-consent-enforcement-status",
    inputSchema: z
      .object({
        name,
        _count: z.number().int().positive().optional().describe("Maximum number of results on a page."),
        _page_token: z.string().optional().describe("Pagination token from a previous response."),
        ...standard,
      })
      .strict(),
    handler: (input: { name: string; _count?: number; _page_token?: string }, { client }) =>
      client.fhirPatientConsentEnforcementStatus(input.name, { _count: input._count, _page_token: input._page_token }),
  }),
  defineTool({
    name: "healthcare_fhirPatientEverything",
    description: "Retrieves a Patient resource and all resources related to that patient.",
    method: "GET",
    path: "/v1beta1/{name}/$everything",
    operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.Patient-everything",
    inputSchema: z
      .object({
        name,
        _count: z.number().int().positive().optional().describe("Maximum number of resources in a page."),
        _page_token: z.string().optional().describe("Pagination token from a previous response."),
        _since: z.string().optional().describe("Only resources updated after this time are returned."),
        _type: z.string().optional().describe("Comma-delimited FHIR resource types."),
        end: z.string().optional().describe("End date (YYYY-MM-DD)."),
        start: z.string().optional().describe("Start date (YYYY-MM-DD)."),
        ...standard,
      })
      .strict(),
    handler: (
      input: { name: string; _count?: number; _page_token?: string; _since?: string; _type?: string; end?: string; start?: string },
      { client }
    ) =>
      client.fhirPatientEverything(input.name, {
        _count: input._count,
        _page_token: input._page_token,
        _since: input._since,
        _type: input._type,
        end: input.end,
        start: input.start,
      }),
  }),
  defineTool({
    name: "healthcare_fhirResourcePurge",
    description: "Deletes all historical versions of a FHIR resource, excluding the current version.",
    method: "DELETE",
    path: "/v1beta1/{name}/$purge",
    operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.Resource-purge",
    inputSchema: z.object({ name, ...standard }).strict(),
    handler: (input: { name: string }, { client }) => client.fhirResourcePurge(input.name),
  }),
  defineTool({
    name: "healthcare_fhirConceptMapTranslate",
    description: "Translates a code from one value set to another using a concept map.",
    method: "GET",
    path: "/v1beta1/{name}/$translate",
    operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.ConceptMap-translate",
    inputSchema: z
      .object({
        name,
        code: z.string().optional().describe("The code to translate."),
        conceptMapVersion: z.string().optional().describe("Version of the concept map to use."),
        system: z.string().optional().describe("The system for the code to be translated."),
        ...standard,
      })
      .strict(),
    handler: (input: { name: string; code?: string; conceptMapVersion?: string; system?: string }, { client }) =>
      client.fhirConceptMapTranslate(input.name, {
        code: input.code,
        conceptMapVersion: input.conceptMapVersion,
        system: input.system,
      }),
  }),
  defineTool({
    name: "healthcare_fhirHistory",
    description: "Lists all versions of a FHIR resource, including the current and deleted versions.",
    method: "GET",
    path: "/v1beta1/{name}/_history",
    operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.history",
    inputSchema: z
      .object({
        name,
        _at: z.string().optional().describe("Only include versions current at this time."),
        _count: z.number().int().positive().optional().describe("Maximum number of search results on a page."),
        _page_token: z.string().optional().describe("Pagination token from a previous response."),
        _since: z.string().optional().describe("Only include versions created at or after this instant."),
        ...standard,
      })
      .strict(),
    handler: (input: { name: string; _at?: string; _count?: number; _page_token?: string; _since?: string }, { client }) =>
      client.fhirHistory(input.name, {
        _at: input._at,
        _count: input._count,
        _page_token: input._page_token,
        _since: input._since,
      }),
  }),
  defineTool({
    name: "healthcare_fhirCapabilities",
    description: "Gets the FHIR capability statement of a FHIR store.",
    method: "GET",
    path: "/v1beta1/{name}/fhir/metadata",
    operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.capabilities",
    inputSchema: z.object({ name, ...standard }).strict(),
    handler: (input: { name: string }, { client }) => client.fhirCapabilities(input.name),
  }),
  defineTool({
    name: "healthcare_locationsList",
    description: "Lists the supported locations for the service.",
    method: "GET",
    path: "/v1beta1/{name}/locations",
    operationId: "healthcare.projects.locations.list",
    inputSchema: z
      .object({
        name,
        filter: z.string().optional().describe("A filter to narrow results to a preferred subset."),
        pageSize: z.number().int().positive().optional().describe("Maximum number of results to return."),
        pageToken: z.string().optional().describe("Page token from a previous response."),
        ...standard,
      })
      .strict(),
    handler: (input: { name: string; filter?: string; pageSize?: number; pageToken?: string }, { client }) =>
      client.locationsList(input.name, { filter: input.filter, pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "healthcare_operationsList",
    description: "Lists operations matching a filter.",
    method: "GET",
    path: "/v1beta1/{name}/operations",
    operationId: "healthcare.projects.locations.datasets.operations.list",
    inputSchema: z
      .object({
        name,
        filter: z.string().optional().describe("The standard list filter."),
        pageSize: z.number().int().positive().optional().describe("The standard list page size."),
        pageToken: z.string().optional().describe("The standard list page token."),
        ...standard,
      })
      .strict(),
    handler: (input: { name: string; filter?: string; pageSize?: number; pageToken?: string }, { client }) =>
      client.operationsList(input.name, { filter: input.filter, pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "healthcare_consentsActivate",
    description: "Activates the latest revision of a Consent.",
    method: "POST",
    path: "/v1beta1/{name}:activate",
    operationId: "healthcare.projects.locations.datasets.consentStores.consents.activate",
    inputSchema: z
      .object({ name, body: z.record(z.unknown()).describe("ActivateConsentRequest."), ...standard })
      .strict(),
    handler: (input: { name: string; body: { [key: string]: unknown } }, { client }) =>
      client.consentsActivate(input.name, input.body),
  }),
  defineTool({
    name: "healthcare_fhirStoresApplyAdminConsents",
    description: "Applies the admin Consent resources for a FHIR store.",
    method: "POST",
    path: "/v1beta1/{name}:applyAdminConsents",
    operationId: "healthcare.projects.locations.datasets.fhirStores.applyAdminConsents",
    inputSchema: z
      .object({ name, body: z.record(z.unknown()).describe("ApplyAdminConsentsRequest."), ...standard })
      .strict(),
    handler: (input: { name: string; body: { [key: string]: unknown } }, { client }) =>
      client.fhirStoresApplyAdminConsents(input.name, input.body),
  }),
  defineTool({
    name: "healthcare_fhirStoresApplyConsents",
    description: "Applies the Consent resources for a FHIR store and reindexes resources.",
    method: "POST",
    path: "/v1beta1/{name}:applyConsents",
    operationId: "healthcare.projects.locations.datasets.fhirStores.applyConsents",
    inputSchema: z
      .object({ name, body: z.record(z.unknown()).describe("ApplyConsentsRequest."), ...standard })
      .strict(),
    handler: (input: { name: string; body: { [key: string]: unknown } }, { client }) =>
      client.fhirStoresApplyConsents(input.name, input.body),
  }),
  defineTool({
    name: "healthcare_userDataMappingsArchive",
    description: "Archives the specified User data mapping.",
    method: "POST",
    path: "/v1beta1/{name}:archive",
    operationId: "healthcare.projects.locations.datasets.consentStores.userDataMappings.archive",
    inputSchema: z.object({ name, body: z.record(z.unknown()).describe("ArchiveUserDataMappingRequest."), ...standard }).strict(),
    handler: (input: { name: string; body: { [key: string]: unknown } }, { client }) =>
      client.userDataMappingsArchive(input.name, input.body),
  }),
  defineTool({
    name: "healthcare_operationsCancel",
    description: "Starts asynchronous cancellation on a long-running operation.",
    method: "POST",
    path: "/v1beta1/{name}:cancel",
    operationId: "healthcare.projects.locations.datasets.operations.cancel",
    inputSchema: z.object({ name, body: z.record(z.unknown()).describe("CancelOperationRequest."), ...standard }).strict(),
    handler: (input: { name: string; body: { [key: string]: unknown } }, { client }) =>
      client.operationsCancel(input.name, input.body),
  }),
  defineTool({
    name: "healthcare_fhirStoresConfigureSearch",
    description: "Configures the search parameters for a FHIR store and reindexes resources.",
    method: "POST",
    path: "/v1beta1/{name}:configureSearch",
    operationId: "healthcare.projects.locations.datasets.fhirStores.configureSearch",
    inputSchema: z
      .object({ name, body: z.record(z.unknown()).describe("ConfigureSearchRequest."), ...standard })
      .strict(),
    handler: (input: { name: string; body: { [key: string]: unknown } }, { client }) =>
      client.fhirStoresConfigureSearch(input.name, input.body),
  }),
  defineTool({
    name: "healthcare_consentsDeleteRevision",
    description: "Deletes the specified revision of a Consent.",
    method: "DELETE",
    path: "/v1beta1/{name}:deleteRevision",
    operationId: "healthcare.projects.locations.datasets.consentStores.consents.deleteRevision",
    inputSchema: z.object({ name, ...standard }).strict(),
    handler: (input: { name: string }, { client }) => client.consentsDeleteRevision(input.name),
  }),
  defineTool({
    name: "healthcare_annotationStoresEvaluate",
    description: "Evaluates an Annotation store against a ground truth Annotation store.",
    method: "POST",
    path: "/v1beta1/{name}:evaluate",
    operationId: "healthcare.projects.locations.datasets.annotationStores.evaluate",
    inputSchema: z
      .object({ name, body: z.record(z.unknown()).describe("EvaluateAnnotationStoreRequest."), ...standard })
      .strict(),
    handler: (input: { name: string; body: { [key: string]: unknown } }, { client }) =>
      client.annotationStoresEvaluate(input.name, input.body),
  }),
  defineTool({
    name: "healthcare_fhirStoresExplainDataAccess",
    description: "Explains all permitted and denied actors, purposes and environments for a resource.",
    method: "GET",
    path: "/v1beta1/{name}:explainDataAccess",
    operationId: "healthcare.projects.locations.datasets.fhirStores.explainDataAccess",
    inputSchema: z
      .object({
        name,
        resourceId: z.string().optional().describe("The ID ({resourceType}/{id}) of the resource to explain."),
        ...standard,
      })
      .strict(),
    handler: (input: { name: string; resourceId?: string }, { client }) =>
      client.fhirStoresExplainDataAccess(input.name, { resourceId: input.resourceId }),
  }),
  defineTool({
    name: "healthcare_hl7V2StoresExport",
    description: "Exports HL7v2 messages to a destination.",
    method: "POST",
    path: "/v1beta1/{name}:export",
    operationId: "healthcare.projects.locations.datasets.hl7V2Stores.export",
    inputSchema: z.object({ name, body: z.record(z.unknown()).describe("ExportMessagesRequest."), ...standard }).strict(),
    handler: (input: { name: string; body: { [key: string]: unknown } }, { client }) =>
      client.hl7V2StoresExport(input.name, input.body),
  }),
  defineTool({
    name: "healthcare_dicomStoresGetMetrics",
    description: "Gets metrics associated with a DICOM store.",
    method: "GET",
    path: "/v1beta1/{name}:getDICOMStoreMetrics",
    operationId: "healthcare.projects.locations.datasets.dicomStores.getDICOMStoreMetrics",
    inputSchema: z.object({ name, ...standard }).strict(),
    handler: (input: { name: string }, { client }) => client.dicomStoresGetMetrics(input.name),
  }),
  defineTool({
    name: "healthcare_fhirStoresGetMetrics",
    description: "Gets metrics associated with a FHIR store.",
    method: "GET",
    path: "/v1beta1/{name}:getFHIRStoreMetrics",
    operationId: "healthcare.projects.locations.datasets.fhirStores.getFHIRStoreMetrics",
    inputSchema: z.object({ name, ...standard }).strict(),
    handler: (input: { name: string }, { client }) => client.fhirStoresGetMetrics(input.name),
  }),
  defineTool({
    name: "healthcare_hl7V2StoresGetMetrics",
    description: "Gets metrics associated with an HL7v2 store.",
    method: "GET",
    path: "/v1beta1/{name}:getHL7v2StoreMetrics",
    operationId: "healthcare.projects.locations.datasets.hl7V2Stores.getHL7v2StoreMetrics",
    inputSchema: z.object({ name, ...standard }).strict(),
    handler: (input: { name: string }, { client }) => client.hl7V2StoresGetMetrics(input.name),
  }),
  defineTool({
    name: "healthcare_hl7V2StoresImport",
    description: "Imports messages into an HL7v2 store from the specified sources.",
    method: "POST",
    path: "/v1beta1/{name}:import",
    operationId: "healthcare.projects.locations.datasets.hl7V2Stores.import",
    inputSchema: z.object({ name, body: z.record(z.unknown()).describe("ImportMessagesRequest."), ...standard }).strict(),
    handler: (input: { name: string; body: { [key: string]: unknown } }, { client }) =>
      client.hl7V2StoresImport(input.name, input.body),
  }),
  defineTool({
    name: "healthcare_consentsListRevisions",
    description: "Lists the revisions of a Consent in reverse chronological order.",
    method: "GET",
    path: "/v1beta1/{name}:listRevisions",
    operationId: "healthcare.projects.locations.datasets.consentStores.consents.listRevisions",
    inputSchema: z
      .object({
        name,
        filter: z.string().optional().describe("Restricts the revisions returned to those matching a filter."),
        pageSize: z.number().int().positive().max(1000).optional().describe("Maximum number of revisions per page."),
        pageToken: z.string().optional().describe("Token for the next page of results."),
        ...standard,
      })
      .strict(),
    handler: (input: { name: string; filter?: string; pageSize?: number; pageToken?: string }, { client }) =>
      client.consentsListRevisions(input.name, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "healthcare_consentsReject",
    description: "Rejects the latest revision of a Consent.",
    method: "POST",
    path: "/v1beta1/{name}:reject",
    operationId: "healthcare.projects.locations.datasets.consentStores.consents.reject",
    inputSchema: z.object({ name, body: z.record(z.unknown()).describe("RejectConsentRequest."), ...standard }).strict(),
    handler: (input: { name: string; body: { [key: string]: unknown } }, { client }) =>
      client.consentsReject(input.name, input.body),
  }),
  defineTool({
    name: "healthcare_consentsRevoke",
    description: "Revokes the latest revision of a Consent.",
    method: "POST",
    path: "/v1beta1/{name}:revoke",
    operationId: "healthcare.projects.locations.datasets.consentStores.consents.revoke",
    inputSchema: z.object({ name, body: z.record(z.unknown()).describe("RevokeConsentRequest."), ...standard }).strict(),
    handler: (input: { name: string; body: { [key: string]: unknown } }, { client }) =>
      client.consentsRevoke(input.name, input.body),
  }),
  defineTool({
    name: "healthcare_fhirStoresRollback",
    description: "Rolls back FHIR store resources to a specified time.",
    method: "POST",
    path: "/v1beta1/{name}:rollback",
    operationId: "healthcare.projects.locations.datasets.fhirStores.rollback",
    inputSchema: z
      .object({ name, body: z.record(z.unknown()).describe("RollbackFhirResourcesRequest."), ...standard })
      .strict(),
    handler: (input: { name: string; body: { [key: string]: unknown } }, { client }) =>
      client.fhirStoresRollback(input.name, input.body),
  }),
  defineTool({
    name: "healthcare_nlpAnalyzeEntities",
    description: "Analyzes healthcare entities in a document using the NLP service.",
    method: "POST",
    path: "/v1beta1/{nlpService}:analyzeEntities",
    operationId: "healthcare.projects.locations.services.nlp.analyzeEntities",
    inputSchema: z
      .object({
        nlpService: z.string().min(1).describe("NLP service name: 'projects/{p}/locations/{l}/services/nlp'."),
        body: z.record(z.unknown()).describe("AnalyzeEntitiesRequest."),
        ...standard,
      })
      .strict(),
    handler: (input: { nlpService: string; body: { [key: string]: unknown } }, { client }) =>
      client.nlpAnalyzeEntities(input.nlpService, input.body),
  }),
  defineTool({
    name: "healthcare_annotationStoresList",
    description: "Lists the Annotation stores in a dataset.",
    method: "GET",
    path: "/v1beta1/{parent}/annotationStores",
    operationId: "healthcare.projects.locations.datasets.annotationStores.list",
    inputSchema: z
      .object({
        parent,
        filter: z.string().optional().describe("Restricts stores to those matching a filter."),
        ...page,
        ...standard,
      })
      .strict(),
    handler: (input: { parent: string; filter?: string; pageSize?: number; pageToken?: string }, { client }) =>
      client.annotationStoresList(input.parent, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "healthcare_annotationStoresCreate",
    description: "Creates a new Annotation store within a dataset.",
    method: "POST",
    path: "/v1beta1/{parent}/annotationStores",
    operationId: "healthcare.projects.locations.datasets.annotationStores.create",
    inputSchema: z
      .object({
        parent,
        body: z.record(z.unknown()).describe("AnnotationStore resource."),
        annotationStoreId: z.string().optional().describe("ID of the Annotation store being created."),
        ...standard,
      })
      .strict(),
    handler: (input: { parent: string; body: { [key: string]: unknown }; annotationStoreId?: string }, { client }) =>
      client.annotationStoresCreate(input.parent, input.body, { annotationStoreId: input.annotationStoreId }),
  }),
  defineTool({
    name: "healthcare_annotationsList",
    description: "Lists Annotations in an Annotation store.",
    method: "GET",
    path: "/v1beta1/{parent}/annotations",
    operationId: "healthcare.projects.locations.datasets.annotationStores.annotations.list",
    inputSchema: z
      .object({
        parent,
        filter: z.string().optional().describe("Restricts Annotations to those matching a filter."),
        ...page,
        view: z
          .enum(["ANNOTATION_VIEW_UNSPECIFIED", "ANNOTATION_VIEW_BASIC", "ANNOTATION_VIEW_FULL"])
          .optional()
          .describe("Controls which fields are populated in the response."),
        ...standard,
      })
      .strict(),
    handler: (
      input: { parent: string; filter?: string; pageSize?: number; pageToken?: string; view?: string },
      { client }
    ) =>
      client.annotationsList(input.parent, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        view: input.view,
      }),
  }),
  defineTool({
    name: "healthcare_annotationsCreate",
    description: "Creates a new Annotation record.",
    method: "POST",
    path: "/v1beta1/{parent}/annotations",
    operationId: "healthcare.projects.locations.datasets.annotationStores.annotations.create",
    inputSchema: z
      .object({ parent, body: z.record(z.unknown()).describe("Annotation resource."), ...standard })
      .strict(),
    handler: (input: { parent: string; body: { [key: string]: unknown } }, { client }) =>
      client.annotationsCreate(input.parent, input.body),
  }),
  defineTool({
    name: "healthcare_attributeDefinitionsList",
    description: "Lists the Attribute definitions in a consent store.",
    method: "GET",
    path: "/v1beta1/{parent}/attributeDefinitions",
    operationId: "healthcare.projects.locations.datasets.consentStores.attributeDefinitions.list",
    inputSchema: z
      .object({
        parent,
        filter: z.string().optional().describe("Restricts attributes to those matching a filter."),
        ...page,
        ...standard,
      })
      .strict(),
    handler: (input: { parent: string; filter?: string; pageSize?: number; pageToken?: string }, { client }) =>
      client.attributeDefinitionsList(input.parent, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "healthcare_attributeDefinitionsCreate",
    description: "Creates a new Attribute definition in a consent store.",
    method: "POST",
    path: "/v1beta1/{parent}/attributeDefinitions",
    operationId: "healthcare.projects.locations.datasets.consentStores.attributeDefinitions.create",
    inputSchema: z
      .object({
        parent,
        body: z.record(z.unknown()).describe("AttributeDefinition resource."),
        attributeDefinitionId: z.string().optional().describe("ID of the Attribute definition to create."),
        ...standard,
      })
      .strict(),
    handler: (
      input: { parent: string; body: { [key: string]: unknown }; attributeDefinitionId?: string },
      { client }
    ) =>
      client.attributeDefinitionsCreate(input.parent, input.body, {
        attributeDefinitionId: input.attributeDefinitionId,
      }),
  }),
  defineTool({
    name: "healthcare_consentArtifactsList",
    description: "Lists the Consent artifacts in a consent store.",
    method: "GET",
    path: "/v1beta1/{parent}/consentArtifacts",
    operationId: "healthcare.projects.locations.datasets.consentStores.consentArtifacts.list",
    inputSchema: z
      .object({
        parent,
        filter: z.string().optional().describe("Restricts artifacts to those matching a filter."),
        ...page,
        ...standard,
      })
      .strict(),
    handler: (input: { parent: string; filter?: string; pageSize?: number; pageToken?: string }, { client }) =>
      client.consentArtifactsList(input.parent, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "healthcare_consentArtifactsCreate",
    description: "Creates a new Consent artifact in a consent store.",
    method: "POST",
    path: "/v1beta1/{parent}/consentArtifacts",
    operationId: "healthcare.projects.locations.datasets.consentStores.consentArtifacts.create",
    inputSchema: z
      .object({ parent, body: z.record(z.unknown()).describe("ConsentArtifact resource."), ...standard })
      .strict(),
    handler: (input: { parent: string; body: { [key: string]: unknown } }, { client }) =>
      client.consentArtifactsCreate(input.parent, input.body),
  }),
  defineTool({
    name: "healthcare_consentStoresList",
    description: "Lists the consent stores in a dataset.",
    method: "GET",
    path: "/v1beta1/{parent}/consentStores",
    operationId: "healthcare.projects.locations.datasets.consentStores.list",
    inputSchema: z
      .object({
        parent,
        filter: z.string().optional().describe("Restricts stores to those matching a filter."),
        ...page,
        ...standard,
      })
      .strict(),
    handler: (input: { parent: string; filter?: string; pageSize?: number; pageToken?: string }, { client }) =>
      client.consentStoresList(input.parent, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "healthcare_consentStoresCreate",
    description: "Creates a new consent store in a dataset.",
    method: "POST",
    path: "/v1beta1/{parent}/consentStores",
    operationId: "healthcare.projects.locations.datasets.consentStores.create",
    inputSchema: z
      .object({
        parent,
        body: z.record(z.unknown()).describe("ConsentStore resource."),
        consentStoreId: z.string().optional().describe("ID of the consent store to create."),
        ...standard,
      })
      .strict(),
    handler: (input: { parent: string; body: { [key: string]: unknown }; consentStoreId?: string }, { client }) =>
      client.consentStoresCreate(input.parent, input.body, { consentStoreId: input.consentStoreId }),
  }),
  defineTool({
    name: "healthcare_consentsList",
    description: "Lists the Consents in a consent store, returning each latest revision.",
    method: "GET",
    path: "/v1beta1/{parent}/consents",
    operationId: "healthcare.projects.locations.datasets.consentStores.consents.list",
    inputSchema: z
      .object({
        parent,
        filter: z.string().optional().describe("Restricts consents to those matching a filter."),
        ...page,
        ...standard,
      })
      .strict(),
    handler: (input: { parent: string; filter?: string; pageSize?: number; pageToken?: string }, { client }) =>
      client.consentsList(input.parent, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "healthcare_consentsCreate",
    description: "Creates a new Consent in a consent store.",
    method: "POST",
    path: "/v1beta1/{parent}/consents",
    operationId: "healthcare.projects.locations.datasets.consentStores.consents.create",
    inputSchema: z.object({ parent, body: z.record(z.unknown()).describe("Consent resource."), ...standard }).strict(),
    handler: (input: { parent: string; body: { [key: string]: unknown } }, { client }) =>
      client.consentsCreate(input.parent, input.body),
  }),
  defineTool({
    name: "healthcare_datasetsList",
    description: "Lists the health datasets in the current project.",
    method: "GET",
    path: "/v1beta1/{parent}/datasets",
    operationId: "healthcare.projects.locations.datasets.list",
    inputSchema: z.object({ parent, ...page, ...standard }).strict(),
    handler: (input: { parent: string; pageSize?: number; pageToken?: string }, { client }) =>
      client.datasetsList(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "healthcare_datasetsCreate",
    description: "Creates a new health dataset.",
    method: "POST",
    path: "/v1beta1/{parent}/datasets",
    operationId: "healthcare.projects.locations.datasets.create",
    inputSchema: z
      .object({
        parent,
        body: z.record(z.unknown()).describe("Dataset resource."),
        datasetId: z.string().optional().describe("ID of the dataset being created."),
        ...standard,
      })
      .strict(),
    handler: (input: { parent: string; body: { [key: string]: unknown }; datasetId?: string }, { client }) =>
      client.datasetsCreate(input.parent, input.body, { datasetId: input.datasetId }),
  }),
  defineTool({
    name: "healthcare_dicomStoresList",
    description: "Lists the DICOM stores in a dataset.",
    method: "GET",
    path: "/v1beta1/{parent}/dicomStores",
    operationId: "healthcare.projects.locations.datasets.dicomStores.list",
    inputSchema: z
      .object({
        parent,
        filter: z.string().optional().describe("Restricts stores to those matching a filter."),
        ...page,
        ...standard,
      })
      .strict(),
    handler: (input: { parent: string; filter?: string; pageSize?: number; pageToken?: string }, { client }) =>
      client.dicomStoresList(input.parent, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "healthcare_dicomStoresCreate",
    description: "Creates a new DICOM store within a dataset.",
    method: "POST",
    path: "/v1beta1/{parent}/dicomStores",
    operationId: "healthcare.projects.locations.datasets.dicomStores.create",
    inputSchema: z
      .object({
        parent,
        body: z.record(z.unknown()).describe("DicomStore resource."),
        dicomStoreId: z.string().optional().describe("ID of the DICOM store being created."),
        ...standard,
      })
      .strict(),
    handler: (input: { parent: string; body: { [key: string]: unknown }; dicomStoreId?: string }, { client }) =>
      client.dicomStoresCreate(input.parent, input.body, { dicomStoreId: input.dicomStoreId }),
  }),
  defineTool({
    name: "healthcare_dicomWebInstancesDelete",
    description: "Deletes a DICOM instance from a study, series and SOP instance UID.",
    method: "DELETE",
    path: "/v1beta1/{parent}/dicomWeb/{dicomWebPath}",
    operationId: "healthcare.projects.locations.datasets.dicomStores.studies.series.instances.delete",
    inputSchema: z
      .object({
        parent: z.string().min(1).describe("DICOM store name."),
        dicomWebPath: z
          .string()
          .min(1)
          .describe("Path of the request, e.g. 'studies/{study}/series/{series}/instances/{instance}'."),
        ...standard,
      })
      .strict(),
    handler: (input: { parent: string; dicomWebPath: string }, { client }) =>
      client.dicomWebInstancesDelete(input.parent, input.dicomWebPath),
  }),
  defineTool({
    name: "healthcare_dicomWebFramesRetrieveRendered",
    description: "Retrieves rendered frames for a DICOM instance.",
    method: "GET",
    path: "/v1beta1/{parent}/dicomWeb/{dicomWebPath}",
    operationId: "healthcare.projects.locations.datasets.dicomStores.studies.series.instances.frames.retrieveRendered",
    inputSchema: z
      .object({
        parent: z.string().min(1).describe("DICOM store name."),
        dicomWebPath: z.string().min(1).describe("Path of the request including the frame list and 'rendered'."),
        ...standard,
      })
      .strict(),
    handler: (input: { parent: string; dicomWebPath: string }, { client }) =>
      client.dicomWebFramesRetrieveRendered(input.parent, input.dicomWebPath),
  }),
  defineTool({
    name: "healthcare_dicomWebStoreInstances",
    description: "Stores DICOM instances in a study.",
    method: "POST",
    path: "/v1beta1/{parent}/dicomWeb/{dicomWebPath}",
    operationId: "healthcare.projects.locations.datasets.dicomStores.studies.storeInstances",
    inputSchema: z
      .object({
        parent: z.string().min(1).describe("DICOM store name."),
        dicomWebPath: z.string().min(1).describe("Path of the request, e.g. 'studies/{study}'."),
        body: z.record(z.unknown()).describe("HttpBody containing the DICOM payload."),
        ...standard,
      })
      .strict(),
    handler: (input: { parent: string; dicomWebPath: string; body: { [key: string]: unknown } }, { client }) =>
      client.dicomWebStoreInstances(input.parent, input.dicomWebPath, input.body),
  }),
  defineTool({
    name: "healthcare_fhirExecuteBundle",
    description: "Executes all requests in a FHIR Bundle.",
    method: "POST",
    path: "/v1beta1/{parent}/fhir",
    operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.executeBundle",
    inputSchema: z
      .object({ parent, body: z.record(z.unknown()).describe("HttpBody wrapping the FHIR Bundle."), ...standard })
      .strict(),
    handler: (input: { parent: string; body: { [key: string]: unknown } }, { client }) =>
      client.fhirExecuteBundle(input.parent, input.body),
  }),
  defineTool({
    name: "healthcare_fhirIncomingReferences",
    description: "Lists all resources that directly refer to the given target FHIR resource.",
    method: "GET",
    path: "/v1beta1/{parent}/fhir/$references",
    operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.Resource-incoming-references",
    inputSchema: z
      .object({
        parent,
        _count: z.number().int().positive().optional().describe("Maximum number of resources in a page."),
        _page_token: z.string().optional().describe("Pagination token from a previous response."),
        _summary: z.string().optional().describe("Simplifies the representation of the returned resources."),
        _type: z.string().optional().describe("Comma-delimited FHIR resource types."),
        target: z.string().optional().describe("Target resource in 'ResourceType/ResourceID' format."),
        ...standard,
      })
      .strict(),
    handler: (
      input: { parent: string; _count?: number; _page_token?: string; _summary?: string; _type?: string; target?: string },
      { client }
    ) =>
      client.fhirIncomingReferences(input.parent, {
        _count: input._count,
        _page_token: input._page_token,
        _summary: input._summary,
        _type: input._type,
        target: input.target,
      }),
  }),
  defineTool({
    name: "healthcare_fhirConceptMapSearchTranslate",
    description: "Translates a code by searching for appropriate concept maps.",
    method: "GET",
    path: "/v1beta1/{parent}/fhir/ConceptMap/$translate",
    operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.ConceptMap-search-translate",
    inputSchema: z
      .object({
        parent,
        code: z.string().optional().describe("The code to translate."),
        conceptMapVersion: z.string().optional().describe("Version of the concept map to use."),
        source: z.string().optional().describe("Source value set of the concept map."),
        system: z.string().optional().describe("The system for the code to be translated."),
        target: z.string().optional().describe("Target value set of the concept map."),
        url: z.string().optional().describe("Canonical url of the concept map to use."),
        ...standard,
      })
      .strict(),
    handler: (
      input: {
        parent: string;
        code?: string;
        conceptMapVersion?: string;
        source?: string;
        system?: string;
        target?: string;
        url?: string;
      },
      { client }
    ) =>
      client.fhirConceptMapSearchTranslate(input.parent, {
        code: input.code,
        conceptMapVersion: input.conceptMapVersion,
        source: input.source,
        system: input.system,
        target: input.target,
        url: input.url,
      }),
  }),
  defineTool({
    name: "healthcare_fhirObservationLastn",
    description: "Retrieves the N most recent Observation resources grouped by code.",
    method: "GET",
    path: "/v1beta1/{parent}/fhir/Observation/$lastn",
    operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.Observation-lastn",
    inputSchema: z.object({ parent, ...standard }).strict(),
    handler: (input: { parent: string }, { client }) => client.fhirObservationLastn(input.parent),
  }),
  defineTool({
    name: "healthcare_fhirSearch",
    description: "Searches resources in a FHIR store using POST search semantics.",
    method: "POST",
    path: "/v1beta1/{parent}/fhir/_search",
    operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.search",
    inputSchema: z
      .object({ parent, body: z.record(z.unknown()).describe("SearchResourcesRequest."), ...standard })
      .strict(),
    handler: (input: { parent: string; body: { [key: string]: unknown } }, { client }) =>
      client.fhirSearch(input.parent, input.body),
  }),
  defineTool({
    name: "healthcare_fhirSearchType",
    description: "Searches resources of a single type in a FHIR store using POST semantics.",
    method: "POST",
    path: "/v1beta1/{parent}/fhir/{resourceType}/_search",
    operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.search-type",
    inputSchema: z
      .object({
        parent,
        resourceType: z.string().min(1).describe("FHIR resource type, e.g. 'Patient'."),
        body: z.record(z.unknown()).describe("SearchResourcesRequest."),
        ...standard,
      })
      .strict(),
    handler: (input: { parent: string; resourceType: string; body: { [key: string]: unknown } }, { client }) =>
      client.fhirSearchType(input.parent, input.resourceType, input.body),
  }),
  defineTool({
    name: "healthcare_fhirConditionalDelete",
    description: "Deletes FHIR resources matching a search query.",
    method: "DELETE",
    path: "/v1beta1/{parent}/fhir/{type}",
    operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.conditionalDelete",
    inputSchema: z
      .object({
        parent,
        type: z.string().min(1).describe("FHIR resource type to delete."),
        ...standard,
      })
      .strict(),
    handler: (input: { parent: string; type: string }, { client }) =>
      client.fhirConditionalDelete(input.parent, input.type),
  }),
  defineTool({
    name: "healthcare_fhirConditionalPatch",
    description: "Patches a FHIR resource found by search criteria with a JSON Patch document.",
    method: "PATCH",
    path: "/v1beta1/{parent}/fhir/{type}",
    operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.conditionalPatch",
    inputSchema: z
      .object({
        parent,
        type: z.string().min(1).describe("FHIR resource type to update."),
        body: z.record(z.unknown()).describe("HttpBody wrapping the JSON Patch document."),
        ...standard,
      })
      .strict(),
    handler: (input: { parent: string; type: string; body: { [key: string]: unknown } }, { client }) =>
      client.fhirConditionalPatch(input.parent, input.type, input.body),
  }),
  defineTool({
    name: "healthcare_fhirCreate",
    description: "Creates a FHIR resource with a server-assigned ID.",
    method: "POST",
    path: "/v1beta1/{parent}/fhir/{type}",
    operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.create",
    inputSchema: z
      .object({
        parent,
        type: z.string().min(1).describe("FHIR resource type to create."),
        body: z.record(z.unknown()).describe("HttpBody wrapping the FHIR resource."),
        ...standard,
      })
      .strict(),
    handler: (input: { parent: string; type: string; body: { [key: string]: unknown } }, { client }) =>
      client.fhirCreate(input.parent, input.type, input.body),
  }),
  defineTool({
    name: "healthcare_fhirConditionalUpdate",
    description: "Updates a FHIR resource found by search criteria.",
    method: "PUT",
    path: "/v1beta1/{parent}/fhir/{type}",
    operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.conditionalUpdate",
    inputSchema: z
      .object({
        parent,
        type: z.string().min(1).describe("FHIR resource type to update."),
        body: z.record(z.unknown()).describe("HttpBody wrapping the FHIR resource."),
        ...standard,
      })
      .strict(),
    handler: (input: { parent: string; type: string; body: { [key: string]: unknown } }, { client }) =>
      client.fhirConditionalUpdate(input.parent, input.type, input.body),
  }),
  defineTool({
    name: "healthcare_fhirResourceValidate",
    description: "Validates a FHIR resource against its profiles and the store configuration.",
    method: "POST",
    path: "/v1beta1/{parent}/fhir/{type}/$validate",
    operationId: "healthcare.projects.locations.datasets.fhirStores.fhir.Resource-validate",
    inputSchema: z
      .object({
        parent,
        type: z.string().min(1).describe("FHIR resource type being validated."),
        body: z.record(z.unknown()).describe("HttpBody wrapping the FHIR resource."),
        profile: z.string().optional().describe("Canonical URL of the profile to validate against."),
        ...standard,
      })
      .strict(),
    handler: (input: { parent: string; type: string; body: { [key: string]: unknown }; profile?: string }, { client }) =>
      client.fhirResourceValidate(input.parent, input.type, input.body, { profile: input.profile }),
  }),
  defineTool({
    name: "healthcare_fhirStoresList",
    description: "Lists the FHIR stores in a dataset.",
    method: "GET",
    path: "/v1beta1/{parent}/fhirStores",
    operationId: "healthcare.projects.locations.datasets.fhirStores.list",
    inputSchema: z
      .object({
        parent,
        filter: z.string().optional().describe("Restricts stores to those matching a filter."),
        ...page,
        ...standard,
      })
      .strict(),
    handler: (input: { parent: string; filter?: string; pageSize?: number; pageToken?: string }, { client }) =>
      client.fhirStoresList(input.parent, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "healthcare_fhirStoresCreate",
    description: "Creates a new FHIR store within a dataset.",
    method: "POST",
    path: "/v1beta1/{parent}/fhirStores",
    operationId: "healthcare.projects.locations.datasets.fhirStores.create",
    inputSchema: z
      .object({
        parent,
        body: z.record(z.unknown()).describe("FhirStore resource."),
        fhirStoreId: z.string().optional().describe("ID of the FHIR store being created."),
        ...standard,
      })
      .strict(),
    handler: (input: { parent: string; body: { [key: string]: unknown }; fhirStoreId?: string }, { client }) =>
      client.fhirStoresCreate(input.parent, input.body, { fhirStoreId: input.fhirStoreId }),
  }),
  defineTool({
    name: "healthcare_hl7V2StoresList",
    description: "Lists the HL7v2 stores in a dataset.",
    method: "GET",
    path: "/v1beta1/{parent}/hl7V2Stores",
    operationId: "healthcare.projects.locations.datasets.hl7V2Stores.list",
    inputSchema: z
      .object({
        parent,
        filter: z.string().optional().describe("Restricts stores to those matching a filter."),
        ...page,
        ...standard,
      })
      .strict(),
    handler: (input: { parent: string; filter?: string; pageSize?: number; pageToken?: string }, { client }) =>
      client.hl7V2StoresList(input.parent, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "healthcare_hl7V2StoresCreate",
    description: "Creates a new HL7v2 store within a dataset.",
    method: "POST",
    path: "/v1beta1/{parent}/hl7V2Stores",
    operationId: "healthcare.projects.locations.datasets.hl7V2Stores.create",
    inputSchema: z
      .object({
        parent,
        body: z.record(z.unknown()).describe("Hl7V2Store resource."),
        hl7V2StoreId: z.string().optional().describe("ID of the HL7v2 store being created."),
        ...standard,
      })
      .strict(),
    handler: (input: { parent: string; body: { [key: string]: unknown }; hl7V2StoreId?: string }, { client }) =>
      client.hl7V2StoresCreate(input.parent, input.body, { hl7V2StoreId: input.hl7V2StoreId }),
  }),
  defineTool({
    name: "healthcare_messagesList",
    description: "Lists all messages in an HL7v2 store with filtering support.",
    method: "GET",
    path: "/v1beta1/{parent}/messages",
    operationId: "healthcare.projects.locations.datasets.hl7V2Stores.messages.list",
    inputSchema: z
      .object({
        parent,
        filter: z.string().optional().describe("Restricts messages to those matching a filter."),
        orderBy: z.string().optional().describe("Orders messages by the specified clause."),
        ...page,
        view: z
          .enum(["MESSAGE_VIEW_UNSPECIFIED", "RAW_ONLY", "PARSED_ONLY", "FULL", "SCHEMATIZED_ONLY", "BASIC"])
          .optional()
          .describe("Specifies the parts of the Message to return."),
        ...standard,
      })
      .strict(),
    handler: (
      input: { parent: string; filter?: string; orderBy?: string; pageSize?: number; pageToken?: string; view?: string },
      { client }
    ) =>
      client.messagesList(input.parent, {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        view: input.view,
      }),
  }),
  defineTool({
    name: "healthcare_messagesCreate",
    description: "Parses and stores an HL7v2 message.",
    method: "POST",
    path: "/v1beta1/{parent}/messages",
    operationId: "healthcare.projects.locations.datasets.hl7V2Stores.messages.create",
    inputSchema: z
      .object({ parent, body: z.record(z.unknown()).describe("CreateMessageRequest."), ...standard })
      .strict(),
    handler: (input: { parent: string; body: { [key: string]: unknown } }, { client }) =>
      client.messagesCreate(input.parent, input.body),
  }),
  defineTool({
    name: "healthcare_messagesBatchGet",
    description: "Gets multiple messages from an HL7v2 store.",
    method: "GET",
    path: "/v1beta1/{parent}/messages:batchGet",
    operationId: "healthcare.projects.locations.datasets.hl7V2Stores.messages.batchGet",
    inputSchema: z
      .object({
        parent,
        ids: z.array(z.string().min(1)).max(100).optional().describe("Resource ids of the messages to retrieve."),
        view: z
          .enum(["MESSAGE_VIEW_UNSPECIFIED", "RAW_ONLY", "PARSED_ONLY", "FULL", "SCHEMATIZED_ONLY", "BASIC"])
          .optional()
          .describe("Specifies the parts of the Messages resource to return."),
        ...standard,
      })
      .strict(),
    handler: (input: { parent: string; ids?: readonly string[]; view?: string }, { client }) =>
      client.messagesBatchGet(input.parent, { ids: input.ids, view: input.view }),
  }),
  defineTool({
    name: "healthcare_messagesIngest",
    description: "Parses and stores an HL7v2 message, returning an HL7v2 acknowledgment.",
    method: "POST",
    path: "/v1beta1/{parent}/messages:ingest",
    operationId: "healthcare.projects.locations.datasets.hl7V2Stores.messages.ingest",
    inputSchema: z.object({ parent, body: z.record(z.unknown()).describe("IngestMessageRequest."), ...standard }).strict(),
    handler: (input: { parent: string; body: { [key: string]: unknown } }, { client }) =>
      client.messagesIngest(input.parent, input.body),
  }),
  defineTool({
    name: "healthcare_userDataMappingsList",
    description: "Lists the User data mappings in a consent store.",
    method: "GET",
    path: "/v1beta1/{parent}/userDataMappings",
    operationId: "healthcare.projects.locations.datasets.consentStores.userDataMappings.list",
    inputSchema: z
      .object({
        parent,
        filter: z.string().optional().describe("Restricts mappings to those matching a filter."),
        ...page,
        ...standard,
      })
      .strict(),
    handler: (input: { parent: string; filter?: string; pageSize?: number; pageToken?: string }, { client }) =>
      client.userDataMappingsList(input.parent, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "healthcare_userDataMappingsCreate",
    description: "Creates a new User data mapping in a consent store.",
    method: "POST",
    path: "/v1beta1/{parent}/userDataMappings",
    operationId: "healthcare.projects.locations.datasets.consentStores.userDataMappings.create",
    inputSchema: z
      .object({ parent, body: z.record(z.unknown()).describe("UserDataMapping resource."), ...standard })
      .strict(),
    handler: (input: { parent: string; body: { [key: string]: unknown } }, { client }) =>
      client.userDataMappingsCreate(input.parent, input.body),
  }),
  defineTool({
    name: "healthcare_iamGetPolicy",
    description: "Gets the IAM access control policy for a resource.",
    method: "GET",
    path: "/v1beta1/{resource}:getIamPolicy",
    operationId: "healthcare.projects.locations.datasets.hl7V2Stores.getIamPolicy",
    inputSchema: z
      .object({
        resource,
        "options.requestedPolicyVersion": z
          .number()
          .int()
          .min(0)
          .max(3)
          .optional()
          .describe("Maximum policy version used to format the policy."),
        ...standard,
      })
      .strict(),
    handler: (input: { resource: string; "options.requestedPolicyVersion"?: number }, { client }) =>
      client.iamGetPolicy(input.resource, {
        "options.requestedPolicyVersion": input["options.requestedPolicyVersion"],
      }),
  }),
  defineTool({
    name: "healthcare_dicomWebGetStorageInfo",
    description: "Returns the storage info of a DICOM resource.",
    method: "GET",
    path: "/v1beta1/{resource}:getStorageInfo",
    operationId: "healthcare.projects.locations.datasets.dicomStores.dicomWeb.studies.series.instances.getStorageInfo",
    inputSchema: z.object({ resource, ...standard }).strict(),
    handler: (input: { resource: string }, { client }) => client.dicomWebGetStorageInfo(input.resource),
  }),
  defineTool({
    name: "healthcare_dicomWebSetBlobStorageSettings",
    description: "Sets the blob storage settings of DICOM resources.",
    method: "POST",
    path: "/v1beta1/{resource}:setBlobStorageSettings",
    operationId: "healthcare.projects.locations.datasets.dicomStores.dicomWeb.studies.setBlobStorageSettings",
    inputSchema: z
      .object({ resource, body: z.record(z.unknown()).describe("SetBlobStorageSettingsRequest."), ...standard })
      .strict(),
    handler: (input: { resource: string; body: { [key: string]: unknown } }, { client }) =>
      client.dicomWebSetBlobStorageSettings(input.resource, input.body),
  }),
  defineTool({
    name: "healthcare_iamSetPolicy",
    description: "Sets the IAM access control policy on a resource, replacing any existing policy.",
    method: "POST",
    path: "/v1beta1/{resource}:setIamPolicy",
    operationId: "healthcare.projects.locations.datasets.hl7V2Stores.setIamPolicy",
    inputSchema: z.object({ resource, body: z.record(z.unknown()).describe("SetIamPolicyRequest."), ...standard }).strict(),
    handler: (input: { resource: string; body: { [key: string]: unknown } }, { client }) =>
      client.iamSetPolicy(input.resource, input.body),
  }),
  defineTool({
    name: "healthcare_iamTestPermissions",
    description: "Returns the permissions a caller has on a resource.",
    method: "POST",
    path: "/v1beta1/{resource}:testIamPermissions",
    operationId: "healthcare.projects.locations.datasets.hl7V2Stores.testIamPermissions",
    inputSchema: z
      .object({ resource, body: z.record(z.unknown()).describe("TestIamPermissionsRequest."), ...standard })
      .strict(),
    handler: (input: { resource: string; body: { [key: string]: unknown } }, { client }) =>
      client.iamTestPermissions(input.resource, input.body),
  }),
  defineTool({
    name: "healthcare_dicomWebGetSeriesMetrics",
    description: "Returns metrics for a DICOM series.",
    method: "GET",
    path: "/v1beta1/{series}:getSeriesMetrics",
    operationId: "healthcare.projects.locations.datasets.dicomStores.dicomWeb.studies.series.getSeriesMetrics",
    inputSchema: z.object({ series: z.string().min(1).describe("Series resource path."), ...standard }).strict(),
    handler: (input: { series: string }, { client }) => client.dicomWebGetSeriesMetrics(input.series),
  }),
  defineTool({
    name: "healthcare_datasetsDeidentify",
    description: "Creates a new dataset containing de-identified data from a source dataset.",
    method: "POST",
    path: "/v1beta1/{sourceDataset}:deidentify",
    operationId: "healthcare.projects.locations.datasets.deidentify",
    inputSchema: z
      .object({
        sourceDataset: z.string().min(1).describe("Source dataset resource name."),
        body: z.record(z.unknown()).describe("DeidentifyDatasetRequest."),
        ...standard,
      })
      .strict(),
    handler: (input: { sourceDataset: string; body: { [key: string]: unknown } }, { client }) =>
      client.datasetsDeidentify(input.sourceDataset, input.body),
  }),
  defineTool({
    name: "healthcare_fhirStoresDeidentify",
    description: "De-identifies data from a FHIR store into a destination store.",
    method: "POST",
    path: "/v1beta1/{sourceStore}:deidentify",
    operationId: "healthcare.projects.locations.datasets.fhirStores.deidentify",
    inputSchema: z
      .object({
        sourceStore: z.string().min(1).describe("Source FHIR store resource name."),
        body: z.record(z.unknown()).describe("DeidentifyFhirStoreRequest."),
        ...standard,
      })
      .strict(),
    handler: (input: { sourceStore: string; body: { [key: string]: unknown } }, { client }) =>
      client.fhirStoresDeidentify(input.sourceStore, input.body),
  }),
  defineTool({
    name: "healthcare_dicomWebGetStudyMetrics",
    description: "Returns metrics for a DICOM study.",
    method: "GET",
    path: "/v1beta1/{study}:getStudyMetrics",
    operationId: "healthcare.projects.locations.datasets.dicomStores.dicomWeb.studies.getStudyMetrics",
    inputSchema: z.object({ study: z.string().min(1).describe("Study resource path."), ...standard }).strict(),
    handler: (input: { study: string }, { client }) => client.dicomWebGetStudyMetrics(input.study),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new HealthcareClient(config) };
}

export async function callTool(toolName: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === toolName);
  if (!tool) throw new Error(`Unknown MCP tool: ${toolName}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

export { split };
