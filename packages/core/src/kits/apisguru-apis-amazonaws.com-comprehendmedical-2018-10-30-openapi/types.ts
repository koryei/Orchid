/**
 * Domain types of the AWS Comprehend Medical API (2018-10-30).
 *
 * These interfaces mirror the shapes of the OpenAPI document: entity and
 * attribute trees, asynchronous job descriptions, the ontology concept types
 * and the request/response envelopes of every operation.
 */
import type { AwsCredentials } from "../../aws-sigv4";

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
  | "SYSTEM_OR_SITE"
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
  | "SYSTEM_OR_SITE"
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
    | "SYSTEM_OR_SITE"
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
  RelationshipType?: "OVERLAP" | "SYSTEM_OR_SITE" | "QUALITY";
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
  Type?: "ACUITY" | "QUALITY" | "DIRECTION" | "SYSTEM_OR_SITE" | "TEST_VALUE" | "TEST_UNIT";
  Score?: number;
  RelationshipScore?: number;
  RelationshipType?:
    | "ACUITY"
    | "QUALITY"
    | "TEST_VALUE"
    | "TEST_UNITS"
    | "DIRECTION"
    | "SYSTEM_OR_SITE"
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
