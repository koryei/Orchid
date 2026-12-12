/**
 * Public types of the Azure Search Service data-plane SDK.
 *
 * These mirror the models of the SearchService OpenAPI document
 * (`2017-11-11-Preview`) and the constructor/per-call option bags of the
 * client. They are pure type declarations, so importing this module adds
 * nothing to the runtime bundle.
 */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The type of an Azure Search datasource. */
export type DataSourceType = "azuresql" | "cosmosdb" | "azureblob" | "azuretable";

/** The data type of a field in an Azure Search index. */
export type DataType =
  | "Edm.String"
  | "Edm.Int32"
  | "Edm.Int64"
  | "Edm.Double"
  | "Edm.Boolean"
  | "Edm.DateTimeOffset"
  | "Edm.GeographyPoint"
  | "Edm.ComplexType";

/** The overall indexer status. */
export type IndexerStatus = "unknown" | "error" | "running";

/** The status of an individual indexer execution. */
export type IndexerExecutionStatus = "transientFailure" | "success" | "inProgress" | "reset";

/** Represents information about the entity that will be indexed. */
export interface DataContainer {
  readonly name: string;
  readonly query?: string;
}

/** Credentials used to connect to a datasource. */
export interface DataSourceCredentials {
  readonly connectionString: string;
}

/** Base class for data change detection policies. */
export interface DataChangeDetectionPolicy {
  readonly "@odata.type": string;
  readonly [key: string]: unknown;
}

/** Base class for data deletion detection policies. */
export interface DataDeletionDetectionPolicy {
  readonly "@odata.type": string;
  readonly [key: string]: unknown;
}

/** A datasource definition in Azure Search. */
export interface DataSource {
  readonly "@odata.etag"?: string;
  readonly name: string;
  readonly description?: string;
  readonly type: DataSourceType;
  readonly credentials: DataSourceCredentials;
  readonly container: DataContainer;
  readonly dataChangeDetectionPolicy?: DataChangeDetectionPolicy;
  readonly dataDeletionDetectionPolicy?: DataDeletionDetectionPolicy;
}

/** Response from a List Datasources request. */
export interface DataSourceListResult {
  readonly value?: readonly DataSource[];
}

/** A function that transforms a value from a datasource before indexing. */
export interface FieldMappingFunction {
  readonly name: string;
  readonly parameters?: Record<string, unknown>;
}

/** A mapping between a datasource field and a target index field. */
export interface FieldMapping {
  readonly sourceFieldName: string;
  readonly targetFieldName?: string;
  readonly mappingFunction?: FieldMappingFunction;
}

/** A schedule for indexer execution. */
export interface IndexingSchedule {
  readonly interval: string;
  readonly startTime?: string;
}

/** Parameters for indexer execution. */
export interface IndexingParameters {
  readonly batchSize?: number;
  readonly maxFailedItems?: number;
  readonly maxFailedItemsPerBatch?: number;
  readonly base64EncodeKeys?: boolean;
  readonly configuration?: Record<string, unknown>;
}

/** An Azure Search indexer. */
export interface Indexer {
  readonly "@odata.etag"?: string;
  readonly name: string;
  readonly description?: string;
  readonly dataSourceName: string;
  readonly targetIndexName: string;
  readonly skillsetName?: string;
  readonly disabled?: boolean;
  readonly schedule?: IndexingSchedule;
  readonly parameters?: IndexingParameters;
  readonly fieldMappings?: readonly FieldMapping[];
  readonly outputFieldMappings?: readonly FieldMapping[];
}

/** Response from a List Indexers request. */
export interface IndexerListResult {
  readonly value?: readonly Indexer[];
}

/** An item- or document-level indexing error. */
export interface ItemError {
  readonly key?: string;
  readonly errorMessage?: string;
}

/** An item-level indexing warning. */
export interface ItemWarning {
  readonly key?: string;
  readonly message?: string;
}

/** The result of an individual indexer execution. */
export interface IndexerExecutionResult {
  readonly status?: IndexerExecutionStatus;
  readonly errorMessage?: string;
  readonly startTime?: string;
  readonly endTime?: string;
  readonly itemsProcessed?: number;
  readonly itemsFailed?: number;
  readonly initialTrackingState?: string;
  readonly finalTrackingState?: string;
  readonly errors?: readonly ItemError[];
  readonly warnings?: readonly ItemWarning[];
}

/** The current status and execution history of an indexer. */
export interface IndexerExecutionInfo {
  readonly status?: IndexerStatus;
  readonly lastResult?: IndexerExecutionResult;
  readonly executionHistory?: readonly IndexerExecutionResult[];
}

/** A field in an index definition. */
export interface Field {
  readonly name: string;
  readonly type: DataType;
  readonly key?: boolean;
  readonly searchable?: boolean;
  readonly filterable?: boolean;
  readonly sortable?: boolean;
  readonly facetable?: boolean;
  readonly retrievable?: boolean;
  readonly analyzer?: string;
  readonly searchAnalyzer?: string;
  readonly indexAnalyzer?: string;
  readonly synonymMaps?: readonly string[];
  readonly fields?: readonly Field[];
}

/** A suggester definition. */
export interface Suggester {
  readonly name: string;
  readonly searchMode: "analyzingInfixMatching";
  readonly sourceFields: readonly string[];
}

/** Cross-Origin Resource Sharing options for an index. */
export interface CorsOptions {
  readonly allowedOrigins: readonly string[];
  readonly maxAgeInSeconds?: number;
}

/** A scoring profile of an index. */
export interface ScoringProfile {
  readonly name: string;
  readonly text?: { readonly weights: Record<string, number> };
  readonly functions?: readonly Record<string, unknown>[];
  readonly functionAggregation?: string;
}

/** Credentials of a registered AAD application used to reach Key Vault. */
export interface AzureActiveDirectoryApplicationCredentials {
  readonly applicationId: string;
  readonly applicationSecret?: string;
}

/** A customer-managed encryption key in Azure Key Vault. */
export interface EncryptionKey {
  readonly keyVaultKeyName: string;
  readonly keyVaultKeyVersion: string;
  readonly keyVaultUri: string;
  readonly accessCredentials?: AzureActiveDirectoryApplicationCredentials;
}

/** An index definition in Azure Search. */
export interface Index {
  readonly "@odata.etag"?: string;
  readonly name: string;
  readonly fields: readonly Field[];
  readonly scoringProfiles?: readonly ScoringProfile[];
  readonly defaultScoringProfile?: string;
  readonly corsOptions?: CorsOptions;
  readonly suggesters?: readonly Suggester[];
  readonly analyzers?: readonly Record<string, unknown>[];
  readonly tokenizers?: readonly Record<string, unknown>[];
  readonly tokenFilters?: readonly Record<string, unknown>[];
  readonly charFilters?: readonly Record<string, unknown>[];
  readonly encryptionKey?: EncryptionKey;
}

/** Response from a List Indexes request. */
export interface IndexListResult {
  readonly value?: readonly Index[];
}

/** Statistics for a given index. */
export interface IndexGetStatisticsResult {
  readonly documentCount?: number;
  readonly storageSize?: number;
}

/** Some text and analysis components used to break that text into tokens. */
export interface AnalyzeRequest {
  readonly text: string;
  readonly analyzer?: string;
  readonly tokenizer?: string;
  readonly tokenFilters?: readonly string[];
  readonly charFilters?: readonly string[];
}

/** Information about a token returned by an analyzer. */
export interface TokenInfo {
  readonly token?: string;
  readonly startOffset?: number;
  readonly endOffset?: number;
  readonly position?: number;
}

/** The result of testing an analyzer on text. */
export interface AnalyzeResult {
  readonly tokens?: readonly TokenInfo[];
}

/** Usage and quota of one service resource. */
export interface ResourceCounter {
  readonly usage?: number;
  readonly quota?: number;
}

/** Service-level resource counters and quotas. */
export interface ServiceCounters {
  readonly documentCount?: ResourceCounter;
  readonly indexesCount?: ResourceCounter;
  readonly indexersCount?: ResourceCounter;
  readonly dataSourcesCount?: ResourceCounter;
  readonly storageSize?: ResourceCounter;
  readonly synonymMaps?: ResourceCounter;
}

/** Various service level limits. */
export interface ServiceLimits {
  readonly maxFieldsPerIndex?: number;
  readonly maxFieldNestingDepthPerIndex?: number;
  readonly maxComplexCollectionFieldsPerIndex?: number;
}

/** Response from a get service statistics request. */
export interface ServiceStatistics {
  readonly counters?: ServiceCounters;
  readonly limits?: ServiceLimits;
}

/** An input mapping for a skill. */
export interface InputFieldMappingEntry {
  readonly name: string;
  readonly source: string;
}

/** An output mapping for a skill. */
export interface OutputFieldMappingEntry {
  readonly name: string;
  readonly targetName?: string;
}

/** A cognitive skill of a skillset. */
export interface Skill {
  readonly "@odata.type": string;
  readonly description?: string;
  readonly context?: string;
  readonly inputs?: readonly InputFieldMappingEntry[];
  readonly outputs?: readonly OutputFieldMappingEntry[];
  readonly [key: string]: unknown;
}

/** A cognitive service resource attached to a skillset. */
export interface CognitiveServices {
  readonly "@odata.type": string;
  readonly description?: string;
  readonly key?: string;
}

/** A list of cognitive skills. */
export interface Skillset {
  readonly "@odata.etag"?: string;
  readonly name: string;
  readonly description: string;
  readonly skills: readonly Skill[];
  readonly cognitiveServices?: CognitiveServices;
}

/** Response from a list Skillset request. */
export interface SkillsetListResult {
  readonly value?: readonly Skillset[];
}

/** A synonym map definition in Azure Search. */
export interface SynonymMap {
  readonly "@odata.etag"?: string;
  readonly name: string;
  readonly format: "solr";
  readonly synonyms: string;
  readonly encryptionKey?: EncryptionKey;
}

/** Response from a List SynonymMaps request. */
export interface SynonymMapListResult {
  readonly value?: readonly SynonymMap[];
}

/** Constructor options for the Azure Search client. */
export interface ClientOptions {
  /** API root; defaults to `https://<serviceName>.<dnsSuffix>` or the spec server. */
  baseUrl?: string;
  /** Azure Search service name used to derive the default base URL. */
  serviceName?: string;
  /** DNS suffix used with `serviceName` (default `search.windows.net`). */
  dnsSuffix?: string;
  /** `api-version` query value, defaults to `2017-11-11-Preview`. */
  apiVersion?: string;
  /** API key sent as the `api-key` header. */
  apiKey?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Largest response body accepted, in bytes (default 8388608). */
  maxResponseBytes?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options shared by every operation. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  /** `client-request-id` header used for debugging. */
  clientRequestId?: string;
  /** `If-Match` header (ETag precondition). */
  ifMatch?: string;
  /** `If-None-Match` header (ETag precondition). */
  ifNoneMatch?: string;
  /** `Prefer` header; defaults to `return=representation` on PUT requests. */
  prefer?: string;
}

/** Options for the listIndexes operation. */
export interface ListIndexesOptions extends RequestOptions {
  /** Comma-separated list of index properties to retrieve, or `*`. */
  readonly select?: string;
}

/** Options for the createOrUpdateIndex operation. */
export interface UpdateIndexOptions extends RequestOptions {
  /** Take the index offline to add analyzers, tokenizers or filters. */
  readonly allowIndexDowntime?: boolean;
}
