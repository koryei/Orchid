/**
 * Zero-dependency TypeScript SDK for the Google Cloud Healthcare API (v1beta1).
 *
 * Only Web Standards are used (`fetch`, `URL`, `Headers`, `AbortController`), so
 * the same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 * The request engine, guards and types live in `@factory/core`; this file keeps
 * the endpoint table and the ergonomic, API-specific method wrappers.
 */
import {
  TableClient,
  type CheckDataAccessResult,
  type ClientConfig,
  type ConsentResource,
  type EndpointSpec,
  type HttpBody,
  type HttpMethod,
  type JsonObject,
  type ListResponse,
  type OperationResult,
  type Opts,
  type Policy,
  type RequestBody,
  type RequestOptions,
  type StandardQuery,
} from "@factory/core/kits/apisguru-apis-googleapis.com-healthcare-v1beta1-openapi/client";

export * from "@factory/core/kits/apisguru-apis-googleapis.com-healthcare-v1beta1-openapi/types";
export {
  assertSafeJson,
  buildUrl,
  parseRetryAfter,
} from "@factory/core/kits/apisguru-apis-googleapis.com-healthcare-v1beta1-openapi/guards";

const B = "https://healthcare.googleapis.com";
const V = "/v1beta1";
/** Every Cloud Healthcare operation id shares this prefix. */
const P = "healthcare.projects.locations.";
const M = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;

/**
 * One row per OpenAPI operation: `<method index><path after /v1beta1>|<operation id after P>`.
 * The method index selects from {@link M}.
 */
const R: readonly string[] = [
  "1/{consentStore}:checkDataAccess|datasets.consentStores.checkDataAccess",
  "1/{consentStore}:evaluateUserConsents|datasets.consentStores.evaluateUserConsents",
  "1/{consentStore}:queryAccessibleData|datasets.consentStores.queryAccessibleData",
  "4/{name}|datasets.hl7V2Stores.messages.delete",
  "0/{name}|datasets.operations.get",
  "3/{name}|datasets.hl7V2Stores.messages.patch",
  "2/{name}|datasets.fhirStores.fhir.update",
  "0/{name}/$consent-enforcement-status|datasets.fhirStores.fhir.Patient-consent-enforcement-status",
  "0/{name}/$everything|datasets.fhirStores.fhir.Patient-everything",
  "4/{name}/$purge|datasets.fhirStores.fhir.Resource-purge",
  "0/{name}/$translate|datasets.fhirStores.fhir.ConceptMap-translate",
  "0/{name}/_history|datasets.fhirStores.fhir.history",
  "0/{name}/fhir/metadata|datasets.fhirStores.fhir.capabilities",
  "0/{name}/locations|list",
  "0/{name}/operations|datasets.operations.list",
  "1/{name}:activate|datasets.consentStores.consents.activate",
  "1/{name}:applyAdminConsents|datasets.fhirStores.applyAdminConsents",
  "1/{name}:applyConsents|datasets.fhirStores.applyConsents",
  "1/{name}:archive|datasets.consentStores.userDataMappings.archive",
  "1/{name}:cancel|datasets.operations.cancel",
  "1/{name}:configureSearch|datasets.fhirStores.configureSearch",
  "4/{name}:deleteRevision|datasets.consentStores.consents.deleteRevision",
  "1/{name}:evaluate|datasets.annotationStores.evaluate",
  "0/{name}:explainDataAccess|datasets.fhirStores.explainDataAccess",
  "1/{name}:export|datasets.hl7V2Stores.export",
  "0/{name}:getDICOMStoreMetrics|datasets.dicomStores.getDICOMStoreMetrics",
  "0/{name}:getFHIRStoreMetrics|datasets.fhirStores.getFHIRStoreMetrics",
  "0/{name}:getHL7v2StoreMetrics|datasets.hl7V2Stores.getHL7v2StoreMetrics",
  "1/{name}:import|datasets.hl7V2Stores.import",
  "0/{name}:listRevisions|datasets.consentStores.consents.listRevisions",
  "1/{name}:reject|datasets.consentStores.consents.reject",
  "1/{name}:revoke|datasets.consentStores.consents.revoke",
  "1/{name}:rollback|datasets.fhirStores.rollback",
  "1/{nlpService}:analyzeEntities|services.nlp.analyzeEntities",
  "0/{parent}/annotationStores|datasets.annotationStores.list",
  "1/{parent}/annotationStores|datasets.annotationStores.create",
  "0/{parent}/annotations|datasets.annotationStores.annotations.list",
  "1/{parent}/annotations|datasets.annotationStores.annotations.create",
  "0/{parent}/attributeDefinitions|datasets.consentStores.attributeDefinitions.list",
  "1/{parent}/attributeDefinitions|datasets.consentStores.attributeDefinitions.create",
  "0/{parent}/consentArtifacts|datasets.consentStores.consentArtifacts.list",
  "1/{parent}/consentArtifacts|datasets.consentStores.consentArtifacts.create",
  "0/{parent}/consentStores|datasets.consentStores.list",
  "1/{parent}/consentStores|datasets.consentStores.create",
  "0/{parent}/consents|datasets.consentStores.consents.list",
  "1/{parent}/consents|datasets.consentStores.consents.create",
  "0/{parent}/datasets|datasets.list",
  "1/{parent}/datasets|datasets.create",
  "0/{parent}/dicomStores|datasets.dicomStores.list",
  "1/{parent}/dicomStores|datasets.dicomStores.create",
  "4/{parent}/dicomWeb/{dicomWebPath}|datasets.dicomStores.studies.series.instances.delete",
  "0/{parent}/dicomWeb/{dicomWebPath}|datasets.dicomStores.studies.series.instances.frames.retrieveRendered",
  "1/{parent}/dicomWeb/{dicomWebPath}|datasets.dicomStores.dicomWeb.storeInstances",
  "1/{parent}/fhir|datasets.fhirStores.fhir.executeBundle",
  "0/{parent}/fhir/$references|datasets.fhirStores.fhir.Resource-incoming-references",
  "0/{parent}/fhir/ConceptMap/$translate|datasets.fhirStores.fhir.ConceptMap-search-translate",
  "0/{parent}/fhir/Observation/$lastn|datasets.fhirStores.fhir.Observation-lastn",
  "1/{parent}/fhir/_search|datasets.fhirStores.fhir.search",
  "1/{parent}/fhir/{resourceType}/_search|datasets.fhirStores.fhir.search-type",
  "4/{parent}/fhir/{type}|datasets.fhirStores.fhir.conditionalDelete",
  "3/{parent}/fhir/{type}|datasets.fhirStores.fhir.conditionalPatch",
  "1/{parent}/fhir/{type}|datasets.fhirStores.fhir.create",
  "2/{parent}/fhir/{type}|datasets.fhirStores.fhir.conditionalUpdate",
  "1/{parent}/fhir/{type}/$validate|datasets.fhirStores.fhir.Resource-validate",
  "0/{parent}/fhirStores|datasets.fhirStores.list",
  "1/{parent}/fhirStores|datasets.fhirStores.create",
  "0/{parent}/hl7V2Stores|datasets.hl7V2Stores.list",
  "1/{parent}/hl7V2Stores|datasets.hl7V2Stores.create",
  "0/{parent}/messages|datasets.hl7V2Stores.messages.list",
  "1/{parent}/messages|datasets.hl7V2Stores.messages.create",
  "0/{parent}/messages:batchGet|datasets.hl7V2Stores.messages.batchGet",
  "1/{parent}/messages:ingest|datasets.hl7V2Stores.messages.ingest",
  "0/{parent}/userDataMappings|datasets.consentStores.userDataMappings.list",
  "1/{parent}/userDataMappings|datasets.consentStores.userDataMappings.create",
  "0/{resource}:getIamPolicy|datasets.hl7V2Stores.getIamPolicy",
  "0/{resource}:getStorageInfo|datasets.dicomStores.dicomWeb.studies.series.instances.getStorageInfo",
  "1/{resource}:setBlobStorageSettings|datasets.dicomStores.dicomWeb.studies.setBlobStorageSettings",
  "1/{resource}:setIamPolicy|datasets.hl7V2Stores.setIamPolicy",
  "1/{resource}:testIamPermissions|datasets.hl7V2Stores.testIamPermissions",
  "0/{series}:getSeriesMetrics|datasets.dicomStores.dicomWeb.studies.series.getSeriesMetrics",
  "1/{sourceDataset}:deidentify|datasets.deidentify",
  "1/{sourceStore}:deidentify|datasets.fhirStores.deidentify",
  "0/{study}:getStudyMetrics|datasets.dicomStores.dicomWeb.studies.getStudyMetrics",
];

export const SDK_ENDPOINTS: readonly EndpointSpec[] = R.map((r) => {
  const i = r.indexOf("|");
  return {
    method: M[Number(r.charAt(0))] as HttpMethod,
    path: V + r.slice(1, i),
    operationId: P + r.slice(i + 1),
  };
});

export function findEndpoint(method: string, path: string): EndpointSpec | undefined {
  return TableClient.lookup(SDK_ENDPOINTS, method, path);
}

/** Cloud Healthcare client: the shared table engine plus typed conveniences. */
export class HealthcareClient extends TableClient {
  constructor(config: ClientConfig = {}) {
    super(SDK_ENDPOINTS, config, B);
  }

  datasetsList(parent: string, opts: Opts<{ pageSize?: number; pageToken?: string }> = {}): Promise<ListResponse> {
    return this.call(P + "datasets.list", { parent }, { query: opts });
  }

  datasetsCreate(parent: string, body: RequestBody, opts: Opts<{ datasetId?: string }> = {}): Promise<OperationResult> {
    return this.call(P + "datasets.create", { parent }, { body, query: opts });
  }

  locationsList(name: string, opts: Opts<{ filter?: string; pageSize?: number; pageToken?: string }> = {}): Promise<ListResponse> {
    return this.call(P + "list", { name }, { query: opts });
  }

  operationsGet(name: string, opts: Opts<{ view?: string }> = {}): Promise<OperationResult> {
    return this.call(P + "datasets.operations.get", { name }, { query: opts });
  }

  messagesDelete(name: string, std: StandardQuery = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call(P + "datasets.hl7V2Stores.messages.delete", { name }, { ...options, query: { ...std, ...options.query } });
  }

  fhirExecuteBundle(parent: string, body: RequestBody, std: StandardQuery = {}): Promise<HttpBody> {
    return this.call(P + "datasets.fhirStores.fhir.executeBundle", { parent }, { body, query: std });
  }

  fhirCapabilities(name: string, std: StandardQuery = {}): Promise<HttpBody> {
    return this.call(P + "datasets.fhirStores.fhir.capabilities", { name }, { query: std });
  }

  fhirStoresCreate(parent: string, body: RequestBody, opts: Opts<{ fhirStoreId?: string }> = {}): Promise<JsonObject> {
    return this.call(P + "datasets.fhirStores.create", { parent }, { body, query: opts });
  }

  hl7V2StoresGetMetrics(name: string, std: StandardQuery = {}): Promise<JsonObject> {
    return this.call(P + "datasets.hl7V2Stores.getHL7v2StoreMetrics", { name }, { query: std });
  }

  dicomStoresGetMetrics(name: string, std: StandardQuery = {}): Promise<JsonObject> {
    return this.call(P + "datasets.dicomStores.getDICOMStoreMetrics", { name }, { query: std });
  }

  dicomWebStoreInstances(parent: string, dicomWebPath: string, body: RequestBody, std: StandardQuery = {}): Promise<HttpBody> {
    return this.call(P + "datasets.dicomStores.dicomWeb.storeInstances", { parent, dicomWebPath }, { body, query: std });
  }

  messagesBatchGet(parent: string, opts: Opts<{ ids?: readonly string[]; view?: string }> = {}): Promise<JsonObject> {
    return this.call(P + "datasets.hl7V2Stores.messages.batchGet", { parent }, { query: opts });
  }

  iamGetPolicy(resource: string, opts: Opts<{ "options.requestedPolicyVersion"?: number }> = {}): Promise<Policy> {
    return this.call(P + "datasets.hl7V2Stores.getIamPolicy", { resource }, { query: opts });
  }

  consentsDeleteRevision(name: string, std: StandardQuery = {}): Promise<JsonObject> {
    return this.call(P + "datasets.consentStores.consents.deleteRevision", { name }, { query: std });
  }

  consentsActivate(name: string, body: RequestBody, std: StandardQuery = {}): Promise<ConsentResource> {
    return this.call(P + "datasets.consentStores.consents.activate", { name }, { body, query: std });
  }

  consentStoresCheckDataAccess(consentStore: string, body: RequestBody, std: StandardQuery = {}): Promise<CheckDataAccessResult> {
    return this.call(P + "datasets.consentStores.checkDataAccess", { consentStore }, { body, query: std });
  }
}

export const createClient = (config: ClientConfig = {}): HealthcareClient => new HealthcareClient(config);
