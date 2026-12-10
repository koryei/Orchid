/**
 * Zero-dependency TypeScript SDK for the AWS Comprehend Medical API
 * (2018-10-30).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport that resolves the OpenAPI path template, query parameters and
 * optional JSON body described by
 * `specs/valid/apisguru-apis-amazonaws.com-comprehendmedical-2018-10-30-openapi.json`.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link ComprehendMedicalClient}. */
export interface ComprehendMedicalClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  credentials?: AwsCredentials;
}

/** Static AWS credentials used for SigV4 request signing. */
export interface AwsCredentials {
  accessKeyId: string;
  secretAccessKey: string;
  sessionToken?: string;
}

/** Error thrown for every non-2xx response. */
export class ComprehendMedicalApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ComprehendMedicalApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://comprehendmedical.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_NAME = "comprehendmedical";
export const SERVICE_TARGET_PREFIX = "ComprehendMedical_20181030";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Opaque identifier of an asynchronous job, 1-32 characters. */
export type JobId = string;
/** Opaque pagination token returned by a truncated response. */
export type PaginationToken = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Model version string, formatted `n.n.n`. */
export type ModelVersion = string;
/** Free-form string returned by the service. */
export type TextString = string;
/** Clinical text of at most 20,000 characters. */
export type BoundedLengthString = string;
/** Clinical text of at most 10,000 characters, used by the ontology linking operations. */
export type OntologyLinkingBoundedLengthString = string;
/** Language of the input documents; Comprehend Medical only supports US English. */
export type LanguageCode = "en";

/** Status of an asynchronous detection or inference job. */
export type JobStatus =
  | "SUBMITTED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "PARTIAL_SUCCESS"
  | "FAILED"
  | "STOP_REQUESTED"
  | "STOPPED";

/** Category of an extracted entity. */
export type EntityType =
  | "MEDICATION"
  | "MEDICAL_CONDITION"
  | "PROTECTED_HEALTH_INFORMATION"
  | "TEST_TREATMENT_PROCEDURE"
  | "ANATOMY"
  | "TIME_EXPRESSION"
  | "BEHAVIORAL_ENVIRONMENTAL_SOCIAL";

/** Fine grained subtype of an extracted entity or attribute. */
export type EntitySubType =
  | "NAME"
  | "DX_NAME"
  | "DOSAGE"
  | "ROUTE_OR_MODE"
  | "FORM"
  | "FREQUENCY"
  | "DURATION"
  | "GENERIC_NAME"
  | "BRAND_NAME"
  | "STRENGTH"
  | "RATE"
  | "ACUITY"
  | "TEST_NAME"
  | "TEST_VALUE"
  | "TEST_UNITS"
  | "TEST_UNIT"
  | "PROCEDURE_NAME"
  | "TREATMENT_NAME"
  | "DATE"
  | "AGE"
  | "CONTACT_POINT"
  | "PHONE_OR_FAX"
  | "EMAIL"
  | "IDENTIFIER"
  | "ID"
  | "URL"
  | "ADDRESS"
  | "PROFESSION"
  | "SYSTEM_ORGAN_SITE"
  | "DIRECTION"
  | "QUALITY"
  | "QUANTITY"
  | "TIME_EXPRESSION"
  | "TIME_TO_MEDICATION_NAME"
  | "TIME_TO_DX_NAME"
  | "TIME_TO_TEST_NAME"
  | "TIME_TO_PROCEDURE_NAME"
  | "TIME_TO_TREATMENT_NAME"
  | "AMOUNT"
  | "GENDER"
  | "RACE_ETHNICITY"
  | "ALLERGIES"
  | "TOBACCO_USE"
  | "ALCOHOL_CONSUMPTION"
  | "REC_DRUG_USE";

/** Contextual trait name attached to an entity or attribute. */
export type AttributeName =
  | "SIGN"
  | "SYMPTOM"
  | "DIAGNOSIS"
  | "NEGATION"
  | "PERTAINS_TO_FAMILY"
  | "HYPOTHETICAL"
  | "LOW_CONFIDENCE"
  | "PAST_HISTORY"
  | "FUTURE";

/** Relationship between an entity and one of its attributes. */
export type RelationshipType =
  | "EVERY"
  | "WITH_DOSAGE"
  | "ADMINISTERED_VIA"
  | "FOR"
  | "NEGATIVE"
  | "OVERLAP"
  | "DOSAGE"
  | "ROUTE_OR_MODE"
  | "FORM"
  | "FREQUENCY"
  | "DURATION"
  | "STRENGTH"
  | "RATE"
  | "ACUITY"
  | "TEST_VALUE"
  | "TEST_UNITS"
  | "TEST_UNIT"
  | "DIRECTION"
  | "SYSTEM_ORGAN_SITE"
  | "AMOUNT"
  | "USAGE"
  | "QUALITY";

/** Contextual information about an extracted entity. */
export interface Trait {
  Name?: AttributeName;
  Score?: number;
}

/** An extracted segment of text that relates to an entity. */
export interface Attribute {
  Type?: EntitySubType;
  Score?: number;
  RelationshipScore?: number;
  RelationshipType?: RelationshipType;
  Id?: number;
  BeginOffset?: number;
  EndOffset?: number;
  Text?: string;
  Category?: EntityType;
  Traits?: Trait[];
}

/** An attribute that could not be related to any entity. */
export interface UnmappedAttribute {
  Type?: EntityType;
  Attribute?: Attribute;
}

/** An extracted medical entity. */
export interface Entity {
  Id?: number;
  BeginOffset?: number;
  EndOffset?: number;
  Score?: number;
  Text?: string;
  Category?: EntityType;
  Type?: EntitySubType;
  Traits?: Trait[];
  Attributes?: Attribute[];
}

/** Input location of an asynchronous job. */
export interface InputDataConfig {
  S3Bucket: string;
  S3Key?: string;
}

/** Output location of an asynchronous job. */
export interface OutputDataConfig {
  S3Bucket: string;
  S3Key?: string;
}

/** Filter applied when listing asynchronous jobs. */
export interface ComprehendMedicalAsyncJobFilter {
  JobName?: string;
  JobStatus?: JobStatus;
  SubmitTimeBefore?: Timestamp;
  SubmitTimeAfter?: Timestamp;
}

/** Properties of an asynchronous detection or inference job. */
export interface ComprehendMedicalAsyncJobProperties {
  JobId?: JobId;
  JobName?: string;
  JobStatus?: JobStatus;
  Message?: string;
  SubmitTime?: Timestamp;
  EndTime?: Timestamp;
  ExpirationTime?: Timestamp;
  InputDataConfig?: InputDataConfig;
  OutputDataConfig?: OutputDataConfig;
  LanguageCode?: LanguageCode;
  DataAccessRoleArn?: string;
  ManifestFilePath?: string;
  KMSKey?: string;
  ModelVersion?: ModelVersion;
}

/** Character counts for a SNOMED-CT inference response. */
export interface Characters {
  OriginalTextCharacters?: number;
}

/** Revision details of the SNOMED-CT ontology used for inference. */
export interface SNOMEDCTDetails {
  Edition?: string;
  Language?: string;
  VersionDate?: string;
}

/** A concept from the ICD-10-CM ontology linked to an entity. */
export interface ICD10CMConcept {
  Description?: string;
  Code?: string;
  Score?: number;
}

/** A concept from the RxNorm ontology linked to an entity. */
export interface RxNormConcept {
  Description?: string;
  Code?: string;
  Score?: number;
}

/** A concept from the SNOMED-CT ontology linked to an entity. */
export interface SNOMEDCTConcept {
  Description?: string;
  Code?: string;
  Score?: number;
}

/** Trait attached to an ICD-10-CM entity or attribute. */
export interface ICD10CMTrait {
  Name?:
    | "NEGATION"
    | "DIAGNOSIS"
    | "SIGN"
    | "SYMPTOM"
    | "PERTAINS_TO_FAMILY"
    | "HYPOTHETICAL"
    | "LOW_CONFIDENCE";
  Score?: number;
}

/** Attribute of an ICD-10-CM entity. */
export interface ICD10CMAttribute {
  Type?:
    | "ACUITY"
    | "DIRECTION"
    | "SYSTEM_ORGAN_SITE"
    | "QUALITY"
    | "QUANTITY"
    | "TIME_TO_DX_NAME"
    | "TIME_EXPRESSION";
  Score?: number;
  RelationshipScore?: number;
  Id?: number;
  BeginOffset?: number;
  EndOffset?: number;
  Text?: string;
  Traits?: ICD10CMTrait[];
  Category?: "DX_NAME" | "TIME_EXPRESSION";
  RelationshipType?: "OVERLAP" | "SYSTEM_ORGAN_SITE" | "QUALITY";
}

/** Entity extracted by InferICD10CM. */
export interface ICD10CMEntity {
  Id?: number;
  Text?: string;
  Category?: "MEDICAL_CONDITION";
  Type?: "DX_NAME" | "TIME_EXPRESSION";
  Score?: number;
  BeginOffset?: number;
  EndOffset?: number;
  Attributes?: ICD10CMAttribute[];
  Traits?: ICD10CMTrait[];
  ICD10CMConcepts?: ICD10CMConcept[];
}

/** Trait attached to an RxNorm entity or attribute. */
export interface RxNormTrait {
  Name?: "NEGATION" | "PAST_HISTORY";
  Score?: number;
}

/** Attribute of an RxNorm entity. */
export interface RxNormAttribute {
  Type?: "DOSAGE" | "DURATION" | "FORM" | "FREQUENCY" | "RATE" | "ROUTE_OR_MODE" | "STRENGTH";
  Score?: number;
  RelationshipScore?: number;
  Id?: number;
  BeginOffset?: number;
  EndOffset?: number;
  Text?: string;
  Traits?: RxNormTrait[];
}

/** Entity extracted by InferRxNorm. */
export interface RxNormEntity {
  Id?: number;
  Text?: string;
  Category?: "MEDICATION";
  Type?: "BRAND_NAME" | "GENERIC_NAME";
  Score?: number;
  BeginOffset?: number;
  EndOffset?: number;
  Attributes?: RxNormAttribute[];
  Traits?: RxNormTrait[];
  RxNormConcepts?: RxNormConcept[];
}

/** Trait attached to a SNOMED-CT entity or attribute. */
export interface SNOMEDCTTrait {
  Name?:
    | "NEGATION"
    | "DIAGNOSIS"
    | "SIGN"
    | "SYMPTOM"
    | "PERTAINS_TO_FAMILY"
    | "HYPOTHETICAL"
    | "LOW_CONFIDENCE"
    | "PAST_HISTORY"
    | "FUTURE";
  Score?: number;
}

/** Attribute of a SNOMED-CT entity. */
export interface SNOMEDCTAttribute {
  Category?: "MEDICAL_CONDITION" | "ANATOMY" | "TEST_TREATMENT_PROCEDURE";
  Type?: "ACUITY" | "QUALITY" | "DIRECTION" | "SYSTEM_ORGAN_SITE" | "TEST_VALUE" | "TEST_UNIT";
  Score?: number;
  RelationshipScore?: number;
  RelationshipType?:
    | "ACUITY"
    | "QUALITY"
    | "TEST_VALUE"
    | "TEST_UNITS"
    | "DIRECTION"
    | "SYSTEM_ORGAN_SITE"
    | "TEST_UNIT";
  Id?: number;
  BeginOffset?: number;
  EndOffset?: number;
  Text?: string;
  Traits?: SNOMEDCTTrait[];
  SNOMEDCTConcepts?: SNOMEDCTConcept[];
}

/** Entity extracted by InferSNOMEDCT. */
export interface SNOMEDCTEntity {
  Id?: number;
  Text?: string;
  Category?: "MEDICAL_CONDITION" | "ANATOMY" | "TEST_TREATMENT_PROCEDURE";
  Type?: "DX_NAME" | "TEST_NAME" | "PROCEDURE_NAME" | "TREATMENT_NAME";
  Score?: number;
  BeginOffset?: number;
  EndOffset?: number;
  Attributes?: SNOMEDCTAttribute[];
  Traits?: SNOMEDCTTrait[];
  SNOMEDCTConcepts?: SNOMEDCTConcept[];
}

/** Request body of DetectEntities. */
export interface DetectEntitiesRequest {
  Text: BoundedLengthString;
}

/** Response body of DetectEntities. */
export interface DetectEntitiesResponse {
  Entities: Entity[];
  UnmappedAttributes?: UnmappedAttribute[];
  PaginationToken?: PaginationToken;
  ModelVersion: ModelVersion;
}

/** Request body of DetectEntitiesV2. */
export interface DetectEntitiesV2Request {
  Text: BoundedLengthString;
}

/** Response body of DetectEntitiesV2. */
export interface DetectEntitiesV2Response {
  Entities: Entity[];
  UnmappedAttributes?: UnmappedAttribute[];
  PaginationToken?: PaginationToken;
  ModelVersion: ModelVersion;
}

/** Request body of DetectPHI. */
export interface DetectPHIRequest {
  Text: BoundedLengthString;
}

/** Response body of DetectPHI. */
export interface DetectPHIResponse {
  Entities: Entity[];
  PaginationToken?: PaginationToken;
  ModelVersion: ModelVersion;
}

/** Request body of InferICD10CM. */
export interface InferICD10CMRequest {
  Text: OntologyLinkingBoundedLengthString;
}

/** Response body of InferICD10CM. */
export interface InferICD10CMResponse {
  Entities: ICD10CMEntity[];
  PaginationToken?: PaginationToken;
  ModelVersion?: ModelVersion;
}

/** Request body of InferRxNorm. */
export interface InferRxNormRequest {
  Text: OntologyLinkingBoundedLengthString;
}

/** Response body of InferRxNorm. */
export interface InferRxNormResponse {
  Entities: RxNormEntity[];
  PaginationToken?: PaginationToken;
  ModelVersion?: ModelVersion;
}

/** Request body of InferSNOMEDCT. */
export interface InferSNOMEDCTRequest {
  Text: OntologyLinkingBoundedLengthString;
}

/** Response body of InferSNOMEDCT. */
export interface InferSNOMEDCTResponse {
  Entities: SNOMEDCTEntity[];
  PaginationToken?: PaginationToken;
  ModelVersion?: ModelVersion;
  SNOMEDCTDetails?: SNOMEDCTDetails;
  Characters?: Characters;
}

/** Shared shape of the Start*Job request bodies. */
export interface StartJobRequest {
  InputDataConfig: InputDataConfig;
  OutputDataConfig: OutputDataConfig;
  DataAccessRoleArn: string;
  JobName?: string;
  ClientRequestToken?: string;
  KMSKey?: string;
  LanguageCode: LanguageCode;
}

/** Shared shape of the Start*Job response bodies. */
export interface StartJobResponse {
  JobId?: JobId;
}

/** Shared shape of the Stop*Job request bodies. */
export interface StopJobRequest {
  JobId: JobId;
}

/** Shared shape of the Stop*Job response bodies. */
export interface StopJobResponse {
  JobId?: JobId;
}

/** Shared shape of the List*Jobs request bodies. */
export interface ListJobsRequest {
  Filter?: ComprehendMedicalAsyncJobFilter;
  NextToken?: PaginationToken;
  MaxResults?: number;
}

/** Shared shape of the List*Jobs response bodies. */
export interface ListJobsResponse {
  ComprehendMedicalAsyncJobPropertiesList?: ComprehendMedicalAsyncJobProperties[];
  NextToken?: PaginationToken;
}

/** Request body of Describe*Job operations. */
export interface DescribeJobRequest {
  JobId: JobId;
}

/** Response body of Describe*Job operations. */
export interface DescribeJobResponse {
  ComprehendMedicalAsyncJobProperties?: ComprehendMedicalAsyncJobProperties;
}

/** Query value types accepted by {@link appendQuery}. */
export type QueryValue =
  | string
  | number
  | boolean
  | undefined
  | null
  | ReadonlyArray<string | number>;

/** Query parameter bag accepted by {@link appendQuery}. */
export type QueryParams = Record<string, QueryValue>;

/** Result of splitting an OpenAPI path template on its `#` fragment marker. */
export interface TemplateParts {
  /** The concrete HTTP path portion of the template. */
  readonly path: string;
  /** Query parameter names encoded in the fragment. */
  readonly fragmentKeys: string[];
}

/**
 * Splits an OpenAPI path template such as `/finding/{id}#analyzerArn` into the
 * HTTP path and the query keys named by the fragment.
 *
 * Comprehend Medical paths embed `#X-Amz-Target=...` as a literal part of the
 * path, so the transport never calls this helper for them; it is exported for
 * specs that do document query parameters in a fragment.
 */
export function splitTemplate(template: string): TemplateParts {
  const hashAt = template.indexOf("#");
  if (hashAt < 0) {
    return { path: template, fragmentKeys: [] };
  }
  const path = template.slice(0, hashAt);
  const fragmentKeys = template
    .slice(hashAt + 1)
    .split("&")
    .map((key) => key.trim())
    .filter((key) => key.length > 0);
  return { path, fragmentKeys };
}

/**
 * Percent-encodes one path parameter, rejecting traversal and
 * control-character payloads.
 */
export function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[\r\n\t\\]/.test(raw) || /(^|[/\\])\.\.?([/\\]|$)/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Substitutes `{name}` placeholders in a path template with encoded values.
 *
 * @throws Error when a placeholder has no value or a value is unsafe.
 */
export function fillPath(
  path: string,
  params: Record<string, string | number | boolean | undefined>
): string {
  return path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Appends query parameters to `path`, preserving any existing query and
 * fragment. `undefined`, `null` and empty string values are dropped; array
 * values are appended once per element.
 */
export function appendQuery(path: string, params: QueryParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, String(item));
      }
      continue;
    }
    search.append(key, String(value));
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const separator = head.includes("?") ? "&" : "?";
  return `${head}${separator}${qs}${tail}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/#X-Amz-Target=ComprehendMedical_20181030.DescribeEntitiesDetectionV2Job",
    operationId: "DescribeEntitiesDetectionV2Job",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComprehendMedical_20181030.DescribeICD10CMInferenceJob",
    operationId: "DescribeICD10CMInferenceJob",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComprehendMedical_20181030.DescribePHIDetectionJob",
    operationId: "DescribePHIDetectionJob",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComprehendMedical_20181030.DescribeRxNormInferenceJob",
    operationId: "DescribeRxNormInferenceJob",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComprehendMedical_20181030.DescribeSNOMEDCTInferenceJob",
    operationId: "DescribeSNOMEDCTInferenceJob",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComprehendMedical_20181030.DetectEntities",
    operationId: "DetectEntities",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComprehendMedical_20181030.DetectEntitiesV2",
    operationId: "DetectEntitiesV2",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComprehendMedical_20181030.DetectPHI",
    operationId: "DetectPHI",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComprehendMedical_20181030.InferICD10CM",
    operationId: "InferICD10CM",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComprehendMedical_20181030.InferRxNorm",
    operationId: "InferRxNorm",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComprehendMedical_20181030.InferSNOMEDCT",
    operationId: "InferSNOMEDCT",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComprehendMedical_20181030.ListEntitiesDetectionV2Jobs",
    operationId: "ListEntitiesDetectionV2Jobs",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComprehendMedical_20181030.ListICD10CMInferenceJobs",
    operationId: "ListICD10CMInferenceJobs",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComprehendMedical_20181030.ListPHIDetectionJobs",
    operationId: "ListPHIDetectionJobs",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComprehendMedical_20181030.ListRxNormInferenceJobs",
    operationId: "ListRxNormInferenceJobs",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComprehendMedical_20181030.ListSNOMEDCTInferenceJobs",
    operationId: "ListSNOMEDCTInferenceJobs",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComprehendMedical_20181030.StartEntitiesDetectionV2Job",
    operationId: "StartEntitiesDetectionV2Job",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComprehendMedical_20181030.StartICD10CMInferenceJob",
    operationId: "StartICD10CMInferenceJob",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComprehendMedical_20181030.StartPHIDetectionJob",
    operationId: "StartPHIDetectionJob",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComprehendMedical_20181030.StartRxNormInferenceJob",
    operationId: "StartRxNormInferenceJob",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComprehendMedical_20181030.StartSNOMEDCTInferenceJob",
    operationId: "StartSNOMEDCTInferenceJob",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComprehendMedical_20181030.StopEntitiesDetectionV2Job",
    operationId: "StopEntitiesDetectionV2Job",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComprehendMedical_20181030.StopICD10CMInferenceJob",
    operationId: "StopICD10CMInferenceJob",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComprehendMedical_20181030.StopPHIDetectionJob",
    operationId: "StopPHIDetectionJob",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComprehendMedical_20181030.StopRxNormInferenceJob",
    operationId: "StopRxNormInferenceJob",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ComprehendMedical_20181030.StopSNOMEDCTInferenceJob",
    operationId: "StopSNOMEDCTInferenceJob",
  },
];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Request payloads are plain JSON objects; the exact shape is per operation. */
type JsonBody = object;

interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: QueryParams;
  body?: JsonBody;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return toHex(digest);
}

async function hmac(key: ArrayBuffer | Uint8Array, value: string): Promise<ArrayBuffer> {
  const raw =
    key instanceof Uint8Array
      ? (key.buffer.slice(key.byteOffset, key.byteOffset + key.byteLength) as ArrayBuffer)
      : key;
  const cryptoKey = await globalThis.crypto.subtle.importKey(
    "raw",
    raw,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return globalThis.crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(value));
}

/** Compact ISO-8601 basic-format timestamp used by SigV4, e.g. `20150830T123600Z`. */
function amzDate(now: Date): { amzDate: string; dateStamp: string } {
  const stamp = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  return { amzDate: stamp, dateStamp: stamp.slice(0, 8) };
}

/**
 * Signs a request with AWS Signature Version 4.
 *
 * Only the headers that are always present (`host`, `x-amz-date`,
 * `x-amz-target`, `x-amz-content-sha256` and the optional session token) are
 * signed, so callers may add further headers without invalidating the
 * signature.
 */
export async function signRequest(options: {
  method: string;
  url: string;
  region: string;
  service?: string;
  target?: string;
  body?: string;
  credentials: AwsCredentials;
  now?: Date;
}): Promise<Record<string, string>> {
  const service = options.service ?? SERVICE_NAME;
  const { amzDate: date, dateStamp } = amzDate(options.now ?? new Date());
  const url = new URL(options.url);
  const payload = options.body ?? "";
  const payloadHash = await sha256Hex(payload);
  const headers: Record<string, string> = {
    host: url.host,
    "x-amz-date": date,
    "x-amz-content-sha256": payloadHash,
  };
  if (options.target !== undefined) {
    headers["x-amz-target"] = options.target;
  }
  if (options.credentials.sessionToken !== undefined) {
    headers["x-amz-security-token"] = options.credentials.sessionToken;
  }
  const signedHeaderNames = Object.keys(headers).sort();
  const canonicalHeaders = signedHeaderNames
    .map((name) => `${name}:${(headers[name] ?? "").trim()}\n`)
    .join("");
  const signedHeaders = signedHeaderNames.join(";");
  const canonicalRequest = [
    options.method.toUpperCase(),
    url.pathname,
    url.search.replace(/^\?/, ""),
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");
  const credentialScope = `${dateStamp}/${options.region}/${service}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    date,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join("\n");
  const kDate = await hmac(
    new TextEncoder().encode(`AWS4${options.credentials.secretAccessKey}`),
    dateStamp
  );
  const kRegion = await hmac(kDate, options.region);
  const kService = await hmac(kRegion, service);
  const kSigning = await hmac(kService, "aws4_request");
  const signature = toHex(await hmac(kSigning, stringToSign));
  return {
    ...headers,
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${options.credentials.accessKeyId}/${credentialScope}`,
    "X-Amz-Date": date,
    "X-Amz-SignedHeaders": signedHeaders,
    "X-Amz-Signature": signature,
    Authorization: `AWS4-HMAC-SHA256 Credential=${options.credentials.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
}

/**
 * Client for the AWS Comprehend Medical API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff, SigV4 signing) live in one place so each endpoint method stays a
 * thin, typed wrapper.
 */
export class ComprehendMedicalClient {
  private readonly baseUrl: string;
  private readonly region: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly credentials: AwsCredentials | undefined;

  constructor(config: ComprehendMedicalClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.region = region;
    this.baseUrl = (config.baseUrl ?? `https://comprehendmedical.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.credentials = config.credentials;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(fillPath(template, options.pathParams ?? {}), options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        if (this.credentials !== undefined) {
          const signed = await signRequest({
            method,
            url,
            region: this.region,
            target: `${SERVICE_TARGET_PREFIX}.${operationId}`,
            body: payload ?? "",
            credentials: this.credentials,
          });
          for (const [key, value] of Object.entries(signed)) {
            headers.set(key, value);
          }
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new ComprehendMedicalApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ComprehendMedicalApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Gets the properties of a medical entities detection job. */
  describeEntitiesDetectionV2Job(
    input: DescribeJobRequest,
    options?: RequestOptions
  ): Promise<DescribeJobResponse> {
    return this.request(
      "POST",
      "DescribeEntitiesDetectionV2Job",
      "/#X-Amz-Target=ComprehendMedical_20181030.DescribeEntitiesDetectionV2Job",
      { body: input, ...options }
    );
  }

  /** Gets the properties of an InferICD10CM job. */
  describeICD10CMInferenceJob(
    input: DescribeJobRequest,
    options?: RequestOptions
  ): Promise<DescribeJobResponse> {
    return this.request(
      "POST",
      "DescribeICD10CMInferenceJob",
      "/#X-Amz-Target=ComprehendMedical_20181030.DescribeICD10CMInferenceJob",
      { body: input, ...options }
    );
  }

  /** Gets the properties of a PHI detection job. */
  describePHIDetectionJob(
    input: DescribeJobRequest,
    options?: RequestOptions
  ): Promise<DescribeJobResponse> {
    return this.request(
      "POST",
      "DescribePHIDetectionJob",
      "/#X-Amz-Target=ComprehendMedical_20181030.DescribePHIDetectionJob",
      { body: input, ...options }
    );
  }

  /** Gets the properties of an InferRxNorm job. */
  describeRxNormInferenceJob(
    input: DescribeJobRequest,
    options?: RequestOptions
  ): Promise<DescribeJobResponse> {
    return this.request(
      "POST",
      "DescribeRxNormInferenceJob",
      "/#X-Amz-Target=ComprehendMedical_20181030.DescribeRxNormInferenceJob",
      { body: input, ...options }
    );
  }

  /** Gets the properties of an InferSNOMEDCT job. */
  describeSNOMEDCTInferenceJob(
    input: DescribeJobRequest,
    options?: RequestOptions
  ): Promise<DescribeJobResponse> {
    return this.request(
      "POST",
      "DescribeSNOMEDCTInferenceJob",
      "/#X-Amz-Target=ComprehendMedical_20181030.DescribeSNOMEDCTInferenceJob",
      { body: input, ...options }
    );
  }

  /** Inspects clinical text for medical entities. Deprecated: prefer {@link detectEntitiesV2}. */
  detectEntities(
    input: DetectEntitiesRequest,
    options?: RequestOptions
  ): Promise<DetectEntitiesResponse> {
    return this.request(
      "POST",
      "DetectEntities",
      "/#X-Amz-Target=ComprehendMedical_20181030.DetectEntities",
      { body: input, ...options }
    );
  }

  /** Inspects clinical text for medical entities using the current model. */
  detectEntitiesV2(
    input: DetectEntitiesV2Request,
    options?: RequestOptions
  ): Promise<DetectEntitiesV2Response> {
    return this.request(
      "POST",
      "DetectEntitiesV2",
      "/#X-Amz-Target=ComprehendMedical_20181030.DetectEntitiesV2",
      { body: input, ...options }
    );
  }

  /** Inspects clinical text for protected health information entities. */
  detectPHI(input: DetectPHIRequest, options?: RequestOptions): Promise<DetectPHIResponse> {
    return this.request("POST", "DetectPHI", "/#X-Amz-Target=ComprehendMedical_20181030.DetectPHI", {
      body: input,
      ...options,
    });
  }

  /** Detects medical conditions and links them to ICD-10-CM concepts. */
  inferICD10CM(input: InferICD10CMRequest, options?: RequestOptions): Promise<InferICD10CMResponse> {
    return this.request(
      "POST",
      "InferICD10CM",
      "/#X-Amz-Target=ComprehendMedical_20181030.InferICD10CM",
      { body: input, ...options }
    );
  }

  /** Detects medication entities and links them to RxNorm concepts. */
  inferRxNorm(input: InferRxNormRequest, options?: RequestOptions): Promise<InferRxNormResponse> {
    return this.request(
      "POST",
      "InferRxNorm",
      "/#X-Amz-Target=ComprehendMedical_20181030.InferRxNorm",
      { body: input, ...options }
    );
  }

  /** Detects medical concepts and links them to the SNOMED-CT ontology. */
  inferSNOMEDCT(
    input: InferSNOMEDCTRequest,
    options?: RequestOptions
  ): Promise<InferSNOMEDCTResponse> {
    return this.request(
      "POST",
      "InferSNOMEDCT",
      "/#X-Amz-Target=ComprehendMedical_20181030.InferSNOMEDCT",
      { body: input, ...options }
    );
  }

  /** Lists medical entity detection jobs. */
  listEntitiesDetectionV2Jobs(
    input: ListJobsRequest = {},
    options?: RequestOptions
  ): Promise<ListJobsResponse> {
    return this.request(
      "POST",
      "ListEntitiesDetectionV2Jobs",
      "/#X-Amz-Target=ComprehendMedical_20181030.ListEntitiesDetectionV2Jobs",
      { body: input, ...options }
    );
  }

  /** Lists InferICD10CM jobs. */
  listICD10CMInferenceJobs(
    input: ListJobsRequest = {},
    options?: RequestOptions
  ): Promise<ListJobsResponse> {
    return this.request(
      "POST",
      "ListICD10CMInferenceJobs",
      "/#X-Amz-Target=ComprehendMedical_20181030.ListICD10CMInferenceJobs",
      { body: input, ...options }
    );
  }

  /** Lists PHI detection jobs. */
  listPHIDetectionJobs(
    input: ListJobsRequest = {},
    options?: RequestOptions
  ): Promise<ListJobsResponse> {
    return this.request(
      "POST",
      "ListPHIDetectionJobs",
      "/#X-Amz-Target=ComprehendMedical_20181030.ListPHIDetectionJobs",
      { body: input, ...options }
    );
  }

  /** Lists InferRxNorm jobs. */
  listRxNormInferenceJobs(
    input: ListJobsRequest = {},
    options?: RequestOptions
  ): Promise<ListJobsResponse> {
    return this.request(
      "POST",
      "ListRxNormInferenceJobs",
      "/#X-Amz-Target=ComprehendMedical_20181030.ListRxNormInferenceJobs",
      { body: input, ...options }
    );
  }

  /** Lists InferSNOMEDCT jobs. */
  listSNOMEDCTInferenceJobs(
    input: ListJobsRequest = {},
    options?: RequestOptions
  ): Promise<ListJobsResponse> {
    return this.request(
      "POST",
      "ListSNOMEDCTInferenceJobs",
      "/#X-Amz-Target=ComprehendMedical_20181030.ListSNOMEDCTInferenceJobs",
      { body: input, ...options }
    );
  }

  /** Starts an asynchronous medical entities detection job. */
  startEntitiesDetectionV2Job(
    input: StartJobRequest,
    options?: RequestOptions
  ): Promise<StartJobResponse> {
    return this.request(
      "POST",
      "StartEntitiesDetectionV2Job",
      "/#X-Amz-Target=ComprehendMedical_20181030.StartEntitiesDetectionV2Job",
      { body: input, ...options }
    );
  }

  /** Starts an asynchronous ICD-10-CM inference job. */
  startICD10CMInferenceJob(
    input: StartJobRequest,
    options?: RequestOptions
  ): Promise<StartJobResponse> {
    return this.request(
      "POST",
      "StartICD10CMInferenceJob",
      "/#X-Amz-Target=ComprehendMedical_20181030.StartICD10CMInferenceJob",
      { body: input, ...options }
    );
  }

  /** Starts an asynchronous PHI detection job. */
  startPHIDetectionJob(input: StartJobRequest, options?: RequestOptions): Promise<StartJobResponse> {
    return this.request(
      "POST",
      "StartPHIDetectionJob",
      "/#X-Amz-Target=ComprehendMedical_20181030.StartPHIDetectionJob",
      { body: input, ...options }
    );
  }

  /** Starts an asynchronous RxNorm inference job. */
  startRxNormInferenceJob(
    input: StartJobRequest,
    options?: RequestOptions
  ): Promise<StartJobResponse> {
    return this.request(
      "POST",
      "StartRxNormInferenceJob",
      "/#X-Amz-Target=ComprehendMedical_20181030.StartRxNormInferenceJob",
      { body: input, ...options }
    );
  }

  /** Starts an asynchronous SNOMED-CT inference job. */
  startSNOMEDCTInferenceJob(
    input: StartJobRequest,
    options?: RequestOptions
  ): Promise<StartJobResponse> {
    return this.request(
      "POST",
      "StartSNOMEDCTInferenceJob",
      "/#X-Amz-Target=ComprehendMedical_20181030.StartSNOMEDCTInferenceJob",
      { body: input, ...options }
    );
  }

  /** Stops a medical entities detection job in progress. */
  stopEntitiesDetectionV2Job(
    input: StopJobRequest,
    options?: RequestOptions
  ): Promise<StopJobResponse> {
    return this.request(
      "POST",
      "StopEntitiesDetectionV2Job",
      "/#X-Amz-Target=ComprehendMedical_20181030.StopEntitiesDetectionV2Job",
      { body: input, ...options }
    );
  }

  /** Stops an InferICD10CM inference job in progress. */
  stopICD10CMInferenceJob(input: StopJobRequest, options?: RequestOptions): Promise<StopJobResponse> {
    return this.request(
      "POST",
      "StopICD10CMInferenceJob",
      "/#X-Amz-Target=ComprehendMedical_20181030.StopICD10CMInferenceJob",
      { body: input, ...options }
    );
  }

  /** Stops a PHI detection job in progress. */
  stopPHIDetectionJob(input: StopJobRequest, options?: RequestOptions): Promise<StopJobResponse> {
    return this.request(
      "POST",
      "StopPHIDetectionJob",
      "/#X-Amz-Target=ComprehendMedical_20181030.StopPHIDetectionJob",
      { body: input, ...options }
    );
  }

  /** Stops an InferRxNorm inference job in progress. */
  stopRxNormInferenceJob(input: StopJobRequest, options?: RequestOptions): Promise<StopJobResponse> {
    return this.request(
      "POST",
      "StopRxNormInferenceJob",
      "/#X-Amz-Target=ComprehendMedical_20181030.StopRxNormInferenceJob",
      { body: input, ...options }
    );
  }

  /** Stops an InferSNOMEDCT inference job in progress. */
  stopSNOMEDCTInferenceJob(
    input: StopJobRequest,
    options?: RequestOptions
  ): Promise<StopJobResponse> {
    return this.request(
      "POST",
      "StopSNOMEDCTInferenceJob",
      "/#X-Amz-Target=ComprehendMedical_20181030.StopSNOMEDCTInferenceJob",
      { body: input, ...options }
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ComprehendMedicalClientConfig = {}): ComprehendMedicalClient {
  return new ComprehendMedicalClient(config);
}
