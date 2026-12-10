/**
 * Zero-dependency TypeScript SDK for the AWS Entity Resolution API
 * (2018-05-10).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport that resolves the path template, query parameters and optional
 * JSON body described by
 * `specs/valid/apisguru-apis-amazonaws.com-entityresolution-2018-05-10-openapi.json`.
 */
import { appendQuery, fillPath, resolveSameOrigin } from "./url";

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

/** Configuration for {@link EntityResolutionClient}. */
export interface EntityResolutionClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class EntityResolutionApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "EntityResolutionApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://entityresolution.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Resource name matching `^[a-zA-Z_0-9-]*$`. */
export type EntityName = string;
/** Amazon Resource Name of a matching workflow. */
export type MatchingWorkflowArn = string;
/** Amazon Resource Name of a schema mapping. */
export type SchemaMappingArn = string;
/** Tag value, at most 256 characters. */
export type TagValue = string;
/** Map of tag key to tag value. */
export type TagMap = Record<string, string>;
/** Tag key, between 1 and 128 characters. */
export type TagKey = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Identifier of a matching job. */
export type JobId = string;
/** Value of one record attribute. */
export type RecordAttributeMapValueString = string;
/** Map of record attribute name to value. */
export type RecordAttributeMap = Record<string, RecordAttributeMapValueString>;

/** Matching technique applied by a workflow. */
export type ResolutionType = "RULE_MATCHING" | "ML_MATCHING";
/** How attribute sub-types are compared. */
export type AttributeMatchingModel = "ONE_TO_ONE" | "MANY_TO_MANY";
/** Incremental run mode. */
export type IncrementalRunType = "IMMEDIATE";
/** Status of a matching job. */
export type JobStatus = "RUNNING" | "SUCCEEDED" | "FAILED" | "QUEUED";
/** Type of one schema attribute. */
export type SchemaAttributeType =
  | "NAME"
  | "NAME_FIRST"
  | "NAME_MIDDLE"
  | "NAME_LAST"
  | "ADDRESS"
  | "ADDRESS_STREET1"
  | "ADDRESS_STREET2"
  | "ADDRESS_STREET3"
  | "ADDRESS_CITY"
  | "ADDRESS_STATE"
  | "ADDRESS_COUNTRY"
  | "ADDRESS_POSTALCODE"
  | "PHONE"
  | "PHONE_NUMBER"
  | "PHONE_COUNTRYCODE"
  | "EMAIL_ADDRESS"
  | "UNIQUE_ID"
  | "DATE"
  | "STRING";

/** One column of the source table plus its matching metadata. */
export interface SchemaInputAttribute {
  fieldName: string;
  groupName?: string;
  matchKey?: string;
  type: SchemaAttributeType;
}

/** One input source of a matching workflow. */
export interface InputSource {
  applyNormalization?: boolean;
  inputSourceARN: string;
  schemaName: EntityName;
}

/** One column written to the output table. */
export interface OutputAttribute {
  hashed?: boolean;
  name: string;
}

/** One output destination of a matching workflow. */
export interface OutputSource {
  KMSArn?: string;
  applyNormalization?: boolean;
  output: OutputAttribute[];
  outputS3Path: string;
}

/** One rule of a rule-based matching workflow. */
export interface Rule {
  matchingKeys: string[];
  ruleName: string;
}

/** Rule-based matching configuration. */
export interface RuleBasedProperties {
  attributeMatchingModel: AttributeMatchingModel;
  rules: Rule[];
}

/** Resolution technique configuration. */
export interface ResolutionTechniques {
  resolutionType?: ResolutionType;
  ruleBasedProperties?: RuleBasedProperties;
}

/** Incremental run configuration. */
export interface IncrementalRunConfig {
  incrementalRunType?: IncrementalRunType;
}

/** Job metrics reported by Entity Resolution. */
export interface JobMetrics {
  inputRecords?: number;
  matchIDs?: number;
  recordsNotProcessed?: number;
  totalRecordsProcessed?: number;
}

/** Error details of a failed job. */
export interface ErrorDetails {
  errorMessage?: string;
}

/** Summary of one matching job. */
export interface JobSummary {
  endTime?: Timestamp;
  jobId: JobId;
  startTime: Timestamp;
  status: JobStatus;
}

/** Summary of one matching workflow. */
export interface MatchingWorkflowSummary {
  createdAt: Timestamp;
  updatedAt: Timestamp;
  workflowArn: MatchingWorkflowArn;
  workflowName: EntityName;
}

/** Summary of one schema mapping. */
export interface SchemaMappingSummary {
  createdAt: Timestamp;
  schemaArn: SchemaMappingArn;
  schemaName: EntityName;
  updatedAt: Timestamp;
}

/** Fields shared by every matching workflow write operation. */
export interface MatchingWorkflowBody {
  description?: string;
  incrementalRunConfig?: IncrementalRunConfig;
  inputSourceConfig: InputSource[];
  outputSourceConfig: OutputSource[];
  resolutionTechniques: ResolutionTechniques;
  roleArn: string;
}

/** Request body of `CreateMatchingWorkflow`. */
export interface CreateMatchingWorkflowInput extends MatchingWorkflowBody {
  tags?: TagMap;
  workflowName: EntityName;
}

/** Response of `CreateMatchingWorkflow`. */
export interface CreateMatchingWorkflowOutput extends MatchingWorkflowBody {
  description: string;
  workflowArn: MatchingWorkflowArn;
  workflowName: EntityName;
}

/** Response of `UpdateMatchingWorkflow`. */
export interface UpdateMatchingWorkflowOutput extends MatchingWorkflowBody {
  description: string;
  workflowName: EntityName;
}

/** Response of `GetMatchingWorkflow`. */
export interface GetMatchingWorkflowOutput extends MatchingWorkflowBody {
  createdAt: Timestamp;
  description: string;
  tags?: TagMap;
  updatedAt: Timestamp;
  workflowArn: MatchingWorkflowArn;
  workflowName: EntityName;
}

/** Request body of `CreateSchemaMapping`. */
export interface CreateSchemaMappingInput {
  description?: string;
  mappedInputFields?: SchemaInputAttribute[];
  schemaName: EntityName;
  tags?: TagMap;
}

/** Response of `CreateSchemaMapping`. */
export interface CreateSchemaMappingOutput {
  description: string;
  mappedInputFields: SchemaInputAttribute[];
  schemaArn: SchemaMappingArn;
  schemaName: EntityName;
}

/** Response of `GetSchemaMapping`. */
export interface GetSchemaMappingOutput {
  createdAt: Timestamp;
  description: string;
  mappedInputFields: SchemaInputAttribute[];
  schemaArn: SchemaMappingArn;
  schemaName: EntityName;
  tags?: TagMap;
  updatedAt: Timestamp;
}

/** Response of `GetMatchId`. */
export interface GetMatchIdOutput {
  matchId?: string;
}

/** Response of `GetMatchingJob`. */
export interface GetMatchingJobOutput {
  endTime?: Timestamp;
  errorDetails?: ErrorDetails;
  jobId: JobId;
  metrics?: JobMetrics;
  startTime: Timestamp;
  status: JobStatus;
}

/** Response of `ListMatchingJobs`. */
export interface ListMatchingJobsOutput {
  jobs?: JobSummary[];
  nextToken?: NextToken;
}

/** Response of `ListMatchingWorkflows`. */
export interface ListMatchingWorkflowsOutput {
  nextToken?: NextToken;
  workflowSummaries?: MatchingWorkflowSummary[];
}

/** Response of `ListSchemaMappings`. */
export interface ListSchemaMappingsOutput {
  nextToken?: NextToken;
  schemaList?: SchemaMappingSummary[];
}

/** Response of `ListTagsForResource`. */
export interface ListTagsForResourceOutput {
  tags: TagMap;
}

/** Response of `StartMatchingJob`. */
export interface StartMatchingJobOutput {
  jobId: JobId;
}

/** Pagination inputs shared by list operations. */
export interface PaginationInput {
  maxResults?: number;
  nextToken?: NextToken;
}

interface CallOptions {
  pathParams?: Record<string, unknown>;
  query?: object;
  body?: object;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/**
 * Splits an OpenAPI path template such as `/tags/{resourceArn}#tagKeys` into
 * the wire path and the query keys named by the fragment.
 */
export function splitTemplate(template: string): { path: string; fragmentKeys: string[] } {
  const hashAt = template.indexOf("#");
  if (hashAt < 0) {
    return { path: template, fragmentKeys: [] };
  }
  const fragmentKeys = template
    .slice(hashAt + 1)
    .split("&")
    .map((key) => key.trim())
    .filter((key) => key.length > 0);
  return { path: template.slice(0, hashAt), fragmentKeys };
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/matchingworkflows", operationId: "CreateMatchingWorkflow" },
  { method: "GET", path: "/matchingworkflows", operationId: "ListMatchingWorkflows" },
  { method: "POST", path: "/schemas", operationId: "CreateSchemaMapping" },
  { method: "GET", path: "/schemas", operationId: "ListSchemaMappings" },
  {
    method: "DELETE",
    path: "/matchingworkflows/{workflowName}",
    operationId: "DeleteMatchingWorkflow",
  },
  { method: "GET", path: "/matchingworkflows/{workflowName}", operationId: "GetMatchingWorkflow" },
  {
    method: "PUT",
    path: "/matchingworkflows/{workflowName}",
    operationId: "UpdateMatchingWorkflow",
  },
  { method: "DELETE", path: "/schemas/{schemaName}", operationId: "DeleteSchemaMapping" },
  { method: "GET", path: "/schemas/{schemaName}", operationId: "GetSchemaMapping" },
  { method: "POST", path: "/matchingworkflows/{workflowName}/matches", operationId: "GetMatchId" },
  {
    method: "GET",
    path: "/matchingworkflows/{workflowName}/jobs/{jobId}",
    operationId: "GetMatchingJob",
  },
  { method: "GET", path: "/matchingworkflows/{workflowName}/jobs", operationId: "ListMatchingJobs" },
  { method: "POST", path: "/matchingworkflows/{workflowName}/jobs", operationId: "StartMatchingJob" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
];

/** Union of every declared endpoint spec. */
export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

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

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

/**
 * Client for the AWS Entity Resolution API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper.
 */
export class EntityResolutionClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: EntityResolutionClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://entityresolution.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: object): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const parts = splitTemplate(template);
    const query: Record<string, unknown> = { ...options.query };
    for (const key of parts.fragmentKeys) {
      const value = query[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    const url = this.buildUrl(fillPath(parts.path, options.pathParams ?? {}), query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;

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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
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
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new EntityResolutionApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof EntityResolutionApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw new Error(`Request for ${operationId} exhausted all retries`);
  }

  /** Creates a matching workflow that stores the configuration of the job to run. */
  createMatchingWorkflow(
    input: CreateMatchingWorkflowInput,
    options?: RequestOptions
  ): Promise<CreateMatchingWorkflowOutput> {
    return this.request("POST", "CreateMatchingWorkflow", "/matchingworkflows", {
      body: input,
      ...options,
    });
  }

  /** Returns a list of all matching workflows created for an AWS account. */
  listMatchingWorkflows(
    input: PaginationInput = {},
    options?: RequestOptions
  ): Promise<ListMatchingWorkflowsOutput> {
    return this.request("GET", "ListMatchingWorkflows", "/matchingworkflows", {
      query: input,
      ...options,
    });
  }

  /** Creates a schema mapping describing the input records table. */
  createSchemaMapping(
    input: CreateSchemaMappingInput,
    options?: RequestOptions
  ): Promise<CreateSchemaMappingOutput> {
    return this.request("POST", "CreateSchemaMapping", "/schemas", { body: input, ...options });
  }

  /** Returns a list of all schema mappings created for an AWS account. */
  listSchemaMappings(
    input: PaginationInput = {},
    options?: RequestOptions
  ): Promise<ListSchemaMappingsOutput> {
    return this.request("GET", "ListSchemaMappings", "/schemas", { query: input, ...options });
  }

  /** Deletes the matching workflow with a given name. */
  deleteMatchingWorkflow(
    input: { workflowName: EntityName },
    options?: RequestOptions
  ): Promise<{ message: string }> {
    return this.request("DELETE", "DeleteMatchingWorkflow", "/matchingworkflows/{workflowName}", {
      pathParams: input,
      ...options,
    });
  }

  /** Returns the matching workflow with a given name, if it exists. */
  getMatchingWorkflow(
    input: { workflowName: EntityName },
    options?: RequestOptions
  ): Promise<GetMatchingWorkflowOutput> {
    return this.request("GET", "GetMatchingWorkflow", "/matchingworkflows/{workflowName}", {
      pathParams: input,
      ...options,
    });
  }

  /** Updates an existing matching workflow. */
  updateMatchingWorkflow(
    input: MatchingWorkflowBody & { workflowName: EntityName },
    options?: RequestOptions
  ): Promise<UpdateMatchingWorkflowOutput> {
    const { workflowName, ...body } = input;
    return this.request("PUT", "UpdateMatchingWorkflow", "/matchingworkflows/{workflowName}", {
      pathParams: { workflowName },
      body,
      ...options,
    });
  }

  /** Deletes the schema mapping with a given name. */
  deleteSchemaMapping(
    input: { schemaName: EntityName },
    options?: RequestOptions
  ): Promise<{ message: string }> {
    return this.request("DELETE", "DeleteSchemaMapping", "/schemas/{schemaName}", {
      pathParams: input,
      ...options,
    });
  }

  /** Returns the schema mapping of a given name. */
  getSchemaMapping(
    input: { schemaName: EntityName },
    options?: RequestOptions
  ): Promise<GetSchemaMappingOutput> {
    return this.request("GET", "GetSchemaMapping", "/schemas/{schemaName}", {
      pathParams: input,
      ...options,
    });
  }

  /** Returns the match ID of a record if the record has been processed. */
  getMatchId(
    input: { workflowName: EntityName; record: RecordAttributeMap },
    options?: RequestOptions
  ): Promise<GetMatchIdOutput> {
    const { workflowName, ...body } = input;
    return this.request("POST", "GetMatchId", "/matchingworkflows/{workflowName}/matches", {
      pathParams: { workflowName },
      body,
      ...options,
    });
  }

  /** Gets the status, metrics, and errors associated with one job. */
  getMatchingJob(
    input: { workflowName: EntityName; jobId: JobId },
    options?: RequestOptions
  ): Promise<GetMatchingJobOutput> {
    return this.request("GET", "GetMatchingJob", "/matchingworkflows/{workflowName}/jobs/{jobId}", {
      pathParams: input,
      ...options,
    });
  }

  /** Lists all jobs for a given workflow. */
  listMatchingJobs(
    input: { workflowName: EntityName } & PaginationInput,
    options?: RequestOptions
  ): Promise<ListMatchingJobsOutput> {
    const { workflowName, ...query } = input;
    return this.request("GET", "ListMatchingJobs", "/matchingworkflows/{workflowName}/jobs", {
      pathParams: { workflowName },
      query,
      ...options,
    });
  }

  /** Starts the matching job of a workflow. */
  startMatchingJob(
    input: { workflowName: EntityName },
    options?: RequestOptions
  ): Promise<StartMatchingJobOutput> {
    return this.request("POST", "StartMatchingJob", "/matchingworkflows/{workflowName}/jobs", {
      pathParams: input,
      ...options,
    });
  }

  /** Displays the tags associated with an Entity Resolution resource. */
  listTagsForResource(
    input: { resourceArn: string },
    options?: RequestOptions
  ): Promise<ListTagsForResourceOutput> {
    return this.request("GET", "ListTagsForResource", "/tags/{resourceArn}", {
      pathParams: input,
      ...options,
    });
  }

  /** Assigns one or more tags to the specified resource. */
  tagResource(
    input: { resourceArn: string; tags: TagMap },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { resourceArn, ...body } = input;
    return this.request("POST", "TagResource", "/tags/{resourceArn}", {
      pathParams: { resourceArn },
      body,
      ...options,
    });
  }

  /** Removes one or more tags from the specified resource. */
  untagResource(
    input: { resourceArn: string; tagKeys: TagKey[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("DELETE", "UntagResource", "/tags/{resourceArn}#tagKeys", {
      pathParams: { resourceArn: input.resourceArn },
      query: { tagKeys: input.tagKeys },
      ...options,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: EntityResolutionClientConfig = {}): EntityResolutionClient {
  return new EntityResolutionClient(config);
}
