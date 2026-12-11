/**
 * Operation table: one short row per OpenAPI operation, plus the derived
 * `SDK_ENDPOINTS` manifest and pagination metadata.
 */

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Prefix of every `X-Amz-Target` value for this service. */
export const TARGET_PREFIX = "Transcribe";

/** Every operation posts to the service root; the operation is in the header. */
export const ROOT_PATH = "/";

/** One row of the operation table: operation id and whether it paginates. */
type Row = readonly [operationId: string, paginated: boolean];

const ROWS: ReadonlyArray<Row> = [
  ["CreateCallAnalyticsCategory", false],
  ["CreateLanguageModel", false],
  ["CreateMedicalVocabulary", false],
  ["CreateVocabulary", false],
  ["CreateVocabularyFilter", false],
  ["DeleteCallAnalyticsCategory", false],
  ["DeleteCallAnalyticsJob", false],
  ["DeleteLanguageModel", false],
  ["DeleteMedicalTranscriptionJob", false],
  ["DeleteMedicalVocabulary", false],
  ["DeleteTranscriptionJob", false],
  ["DeleteVocabulary", false],
  ["DeleteVocabularyFilter", false],
  ["DescribeLanguageModel", false],
  ["GetCallAnalyticsCategory", false],
  ["GetCallAnalyticsJob", false],
  ["GetMedicalTranscriptionJob", false],
  ["GetMedicalVocabulary", false],
  ["GetTranscriptionJob", false],
  ["GetVocabulary", false],
  ["GetVocabularyFilter", false],
  ["ListCallAnalyticsCategories", true],
  ["ListCallAnalyticsJobs", true],
  ["ListLanguageModels", true],
  ["ListMedicalTranscriptionJobs", true],
  ["ListMedicalVocabularies", true],
  ["ListTagsForResource", false],
  ["ListTranscriptionJobs", true],
  ["ListVocabularies", true],
  ["ListVocabularyFilters", true],
  ["StartCallAnalyticsJob", false],
  ["StartMedicalTranscriptionJob", false],
  ["StartTranscriptionJob", false],
  ["TagResource", false],
  ["UntagResource", false],
  ["UpdateCallAnalyticsCategory", false],
  ["UpdateMedicalVocabulary", false],
  ["UpdateVocabulary", false],
  ["UpdateVocabularyFilter", false],
];

/** Operation ids in OpenAPI document order. */
export const OPERATION_IDS: ReadonlyArray<string> = ROWS.map((row) => row[0]);

const KNOWN: ReadonlySet<string> = new Set(OPERATION_IDS);

/** An operation id supported by this SDK. */
export type TranscribeOperation = string;

/** Builds the single endpoint row for one operation (AWS JSON protocol). */
export function endpointFor(operationId: TranscribeOperation): EndpointSpec {
  if (!KNOWN.has(operationId)) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return {
    method: "POST",
    path: `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`,
    operationId,
  };
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: ReadonlyArray<EndpointSpec> = OPERATION_IDS.map(endpointFor);

export type SdkEndpoint = EndpointSpec;

/** Operations whose `MaxResults`/`NextToken` are declared as query parameters. */
export const PAGINATED: ReadonlySet<string> = new Set(
  ROWS.filter((row) => row[1]).map((row) => row[0])
);
