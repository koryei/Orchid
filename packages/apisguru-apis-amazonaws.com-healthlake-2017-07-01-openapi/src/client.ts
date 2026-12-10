/**
 * Zero-dependency TypeScript SDK for the Amazon HealthLake API (2017-07-01).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation maps 1:1 to the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-healthlake-2017-07-01-openapi.json`.
 *
 * HealthLake speaks the AWS JSON 1.1 protocol: every operation is a POST to
 * `/` whose action is selected by the `X-Amz-Target` header.
 */
import { appendQuery, resolveSameOrigin, splitTarget } from "./url";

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

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link HealthLakeClient}. */
export interface HealthLakeClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class HealthLakeApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "HealthLakeApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default AWS region used when none is configured. */
export const DEFAULT_REGION = "us-east-1";
/** Default HealthLake endpoint for {@link DEFAULT_REGION}. */
export const DEFAULT_BASE_URL = `https://healthlake.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** AWS JSON protocol content type. */
const JSON_CONTENT_TYPE = "application/x-amz-json-1.1";

/** Timestamp serialized as an ISO-8601 date-time string. */
export type Timestamp = string;
/** Lifecycle status of a FHIR data store. */
export type DatastoreStatus = "CREATING" | "ACTIVE" | "DELETING" | "DELETED";
/** Lifecycle status of a FHIR import/export job. */
export type JobStatus =
  | "SUBMITTED"
  | "IN_PROGRESS"
  | "COMPLETED_WITH_ERRORS"
  | "COMPLETED"
  | "FAILED"
  | "CANCEL_SUBMITTED"
  | "CANCEL_IN_PROGRESS"
  | "CANCEL_COMPLETED"
  | "CANCEL_FAILED";
/** Supported FHIR release. */
export type FHIRVersion = "R4";
/** Encryption key ownership model. */
export type CmkType = "CUSTOMER_MANAGED_KMS_KEY" | "AWS_OWNED_KMS_KEY";
/** Identity provider authorization strategy. */
export type AuthorizationStrategy = "SMART_ON_FHIR_V1" | "AWS_AUTH";

/** A user-defined key/value label. */
export interface Tag {
  Key: string;
  Value: string;
}

/** Server-side encryption configuration. */
export interface SseConfiguration {
  KmsEncryptionConfig: { CmkType: CmkType; KmsKeyId?: string };
}

/** Optional data preloaded when a data store is created. */
export interface PreloadDataConfig {
  PreloadDataType: "SYNTHEA";
}

/** Identity provider configuration for a data store. */
export interface IdentityProviderConfiguration {
  AuthorizationStrategy: AuthorizationStrategy;
  FineGrainedAuthorizationEnabled?: boolean;
  Metadata?: string;
  IdpLambdaArn?: string;
}

/** S3 destination for export output or import job output. */
export interface OutputDataConfig {
  S3Configuration?: { S3Uri: string; KmsKeyId: string };
}

/** S3 source for import input. */
export interface InputDataConfig {
  S3Uri?: string;
}

/** Properties of a FHIR data store. */
export interface DatastoreProperties {
  DatastoreId: string;
  DatastoreArn: string;
  DatastoreStatus: DatastoreStatus;
  DatastoreTypeVersion: FHIRVersion;
  DatastoreEndpoint: string;
  DatastoreName?: string;
  CreatedAt?: Timestamp;
  SseConfiguration?: SseConfiguration;
  PreloadDataConfig?: PreloadDataConfig;
  IdentityProviderConfiguration?: IdentityProviderConfiguration;
}

/** Properties of a FHIR export job. */
export interface ExportJobProperties {
  JobId: string;
  JobStatus: JobStatus;
  SubmitTime: Timestamp;
  DatastoreId: string;
  OutputDataConfig: OutputDataConfig;
  JobName?: string;
  EndTime?: Timestamp;
  DataAccessRoleArn?: string;
  Message?: string;
}

/** Properties of a FHIR import job. */
export interface ImportJobProperties {
  JobId: string;
  JobStatus: JobStatus;
  SubmitTime: Timestamp;
  DatastoreId: string;
  InputDataConfig: InputDataConfig;
  JobName?: string;
  EndTime?: Timestamp;
  JobOutputDataConfig?: OutputDataConfig;
  DataAccessRoleArn?: string;
  Message?: string;
}

/** Filters applied when listing data stores. */
export interface DatastoreFilter {
  DatastoreName?: string;
  DatastoreStatus?: DatastoreStatus;
  CreatedBefore?: Timestamp;
  CreatedAfter?: Timestamp;
}

export interface CreateFHIRDatastoreRequest {
  DatastoreTypeVersion: FHIRVersion;
  DatastoreName?: string;
  SseConfiguration?: SseConfiguration;
  PreloadDataConfig?: PreloadDataConfig;
  ClientToken?: string;
  Tags?: Tag[];
  IdentityProviderConfiguration?: IdentityProviderConfiguration;
}

export interface CreateFHIRDatastoreResponse {
  DatastoreId: string;
  DatastoreArn: string;
  DatastoreStatus: DatastoreStatus;
  DatastoreEndpoint: string;
}

export interface DeleteFHIRDatastoreRequest {
  DatastoreId: string;
}

export interface DeleteFHIRDatastoreResponse {
  DatastoreId: string;
  DatastoreArn: string;
  DatastoreStatus: DatastoreStatus;
  DatastoreEndpoint: string;
}

export interface DescribeFHIRDatastoreRequest {
  DatastoreId: string;
}

export interface DescribeFHIRDatastoreResponse {
  DatastoreProperties: DatastoreProperties;
}

export interface DescribeFHIRExportJobRequest {
  DatastoreId: string;
  JobId: string;
}

export interface DescribeFHIRExportJobResponse {
  ExportJobProperties: ExportJobProperties;
}

export interface DescribeFHIRImportJobRequest {
  DatastoreId: string;
  JobId: string;
}

export interface DescribeFHIRImportJobResponse {
  ImportJobProperties: ImportJobProperties;
}

export interface ListFHIRDatastoresRequest {
  Filter?: DatastoreFilter;
  NextToken?: string;
  MaxResults?: number;
}

export interface ListFHIRDatastoresResponse {
  DatastorePropertiesList: DatastoreProperties[];
  NextToken?: string;
}

export interface ListFHIRExportJobsRequest {
  DatastoreId: string;
  NextToken?: string;
  MaxResults?: number;
  JobName?: string;
  JobStatus?: JobStatus;
  SubmittedBefore?: Timestamp;
  SubmittedAfter?: Timestamp;
}

export interface ListFHIRExportJobsResponse {
  ExportJobPropertiesList: ExportJobProperties[];
  NextToken?: string;
}

export interface ListFHIRImportJobsRequest {
  DatastoreId: string;
  NextToken?: string;
  MaxResults?: number;
  JobName?: string;
  JobStatus?: JobStatus;
  SubmittedBefore?: Timestamp;
  SubmittedAfter?: Timestamp;
}

export interface ListFHIRImportJobsResponse {
  ImportJobPropertiesList: ImportJobProperties[];
  NextToken?: string;
}

export interface ListTagsForResourceRequest {
  ResourceARN: string;
}

export interface ListTagsForResourceResponse {
  Tags?: Tag[];
}

export interface StartFHIRExportJobRequest {
  OutputDataConfig: OutputDataConfig;
  DatastoreId: string;
  DataAccessRoleArn: string;
  ClientToken: string;
  JobName?: string;
}

export interface StartFHIRExportJobResponse {
  JobId: string;
  JobStatus: JobStatus;
  DatastoreId?: string;
}

export interface StartFHIRImportJobRequest {
  InputDataConfig: InputDataConfig;
  JobOutputDataConfig: OutputDataConfig;
  DatastoreId: string;
  DataAccessRoleArn: string;
  ClientToken: string;
  JobName?: string;
}

export interface StartFHIRImportJobResponse {
  JobId: string;
  JobStatus: JobStatus;
  DatastoreId?: string;
}

export interface TagResourceRequest {
  ResourceARN: string;
  Tags: Tag[];
}

export interface TagResourceResponse extends JsonObject {
  readonly _tag: "TagResource";
}

export interface UntagResourceRequest {
  ResourceARN: string;
  TagKeys: string[];
}

export interface UntagResourceResponse extends JsonObject {
  readonly _tag: "UntagResource";
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = [
  {
    method: "POST",
    path: "/#X-Amz-Target=HealthLake.CreateFHIRDatastore",
    operationId: "CreateFHIRDatastore",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=HealthLake.DeleteFHIRDatastore",
    operationId: "DeleteFHIRDatastore",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=HealthLake.DescribeFHIRDatastore",
    operationId: "DescribeFHIRDatastore",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=HealthLake.DescribeFHIRExportJob",
    operationId: "DescribeFHIRExportJob",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=HealthLake.DescribeFHIRImportJob",
    operationId: "DescribeFHIRImportJob",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=HealthLake.ListFHIRDatastores",
    operationId: "ListFHIRDatastores",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=HealthLake.ListFHIRExportJobs",
    operationId: "ListFHIRExportJobs",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=HealthLake.ListFHIRImportJobs",
    operationId: "ListFHIRImportJobs",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=HealthLake.ListTagsForResource",
    operationId: "ListTagsForResource",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=HealthLake.StartFHIRExportJob",
    operationId: "StartFHIRExportJob",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=HealthLake.StartFHIRImportJob",
    operationId: "StartFHIRImportJob",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=HealthLake.TagResource",
    operationId: "TagResource",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=HealthLake.UntagResource",
    operationId: "UntagResource",
  },
];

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

/**
 * Client for the Amazon HealthLake API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class HealthLakeClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: HealthLakeClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://healthlake.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    const { pathname } = splitTarget(path);
    return resolveSameOrigin(this.baseUrl, pathname);
  }

  private async request<T>(
    operationId: string,
    path: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const { pathname, target } = splitTarget(path);
    const url = resolveSameOrigin(this.baseUrl, pathname);
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("Content-Type", JSON_CONTENT_TYPE);
        if (target !== undefined) {
          headers.set("X-Amz-Target", target);
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new HealthLakeApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof HealthLakeApiError) {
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

  /** Creates a data store that can ingest and export FHIR formatted data. */
  createFHIRDatastore(
    input: CreateFHIRDatastoreRequest,
    options?: RequestOptions
  ): Promise<CreateFHIRDatastoreResponse> {
    return this.request<CreateFHIRDatastoreResponse>(
      "CreateFHIRDatastore",
      "/#X-Amz-Target=HealthLake.CreateFHIRDatastore",
      { ...input },
      options
    );
  }

  /** Deletes a data store. */
  deleteFHIRDatastore(
    input: DeleteFHIRDatastoreRequest,
    options?: RequestOptions
  ): Promise<DeleteFHIRDatastoreResponse> {
    return this.request<DeleteFHIRDatastoreResponse>(
      "DeleteFHIRDatastore",
      "/#X-Amz-Target=HealthLake.DeleteFHIRDatastore",
      { ...input },
      options
    );
  }

  /** Gets the properties associated with a FHIR data store. */
  describeFHIRDatastore(
    input: DescribeFHIRDatastoreRequest,
    options?: RequestOptions
  ): Promise<DescribeFHIRDatastoreResponse> {
    return this.request<DescribeFHIRDatastoreResponse>(
      "DescribeFHIRDatastore",
      "/#X-Amz-Target=HealthLake.DescribeFHIRDatastore",
      { ...input },
      options
    );
  }

  /** Displays the properties of a FHIR export job. */
  describeFHIRExportJob(
    input: DescribeFHIRExportJobRequest,
    options?: RequestOptions
  ): Promise<DescribeFHIRExportJobResponse> {
    return this.request<DescribeFHIRExportJobResponse>(
      "DescribeFHIRExportJob",
      "/#X-Amz-Target=HealthLake.DescribeFHIRExportJob",
      { ...input },
      options
    );
  }

  /** Displays the properties of a FHIR import job. */
  describeFHIRImportJob(
    input: DescribeFHIRImportJobRequest,
    options?: RequestOptions
  ): Promise<DescribeFHIRImportJobResponse> {
    return this.request<DescribeFHIRImportJobResponse>(
      "DescribeFHIRImportJob",
      "/#X-Amz-Target=HealthLake.DescribeFHIRImportJob",
      { ...input },
      options
    );
  }

  /** Lists all FHIR data stores in the account, regardless of status. */
  listFHIRDatastores(
    input: ListFHIRDatastoresRequest = {},
    options?: RequestOptions
  ): Promise<ListFHIRDatastoresResponse> {
    return this.request<ListFHIRDatastoresResponse>(
      "ListFHIRDatastores",
      appendQuery("/#X-Amz-Target=HealthLake.ListFHIRDatastores", {
        MaxResults: input.MaxResults,
        NextToken: input.NextToken,
      }),
      { Filter: input.Filter, NextToken: input.NextToken, MaxResults: input.MaxResults },
      options
    );
  }

  /** Lists all FHIR export jobs associated with an account and their statuses. */
  listFHIRExportJobs(
    input: ListFHIRExportJobsRequest,
    options?: RequestOptions
  ): Promise<ListFHIRExportJobsResponse> {
    return this.request<ListFHIRExportJobsResponse>(
      "ListFHIRExportJobs",
      appendQuery("/#X-Amz-Target=HealthLake.ListFHIRExportJobs", {
        MaxResults: input.MaxResults,
        NextToken: input.NextToken,
      }),
      { ...input },
      options
    );
  }

  /** Lists all FHIR import jobs associated with an account and their statuses. */
  listFHIRImportJobs(
    input: ListFHIRImportJobsRequest,
    options?: RequestOptions
  ): Promise<ListFHIRImportJobsResponse> {
    return this.request<ListFHIRImportJobsResponse>(
      "ListFHIRImportJobs",
      appendQuery("/#X-Amz-Target=HealthLake.ListFHIRImportJobs", {
        MaxResults: input.MaxResults,
        NextToken: input.NextToken,
      }),
      { ...input },
      options
    );
  }

  /** Returns a list of all existing tags associated with a data store. */
  listTagsForResource(
    input: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>(
      "ListTagsForResource",
      "/#X-Amz-Target=HealthLake.ListTagsForResource",
      { ...input },
      options
    );
  }

  /** Begins a FHIR export job. */
  startFHIRExportJob(
    input: StartFHIRExportJobRequest,
    options?: RequestOptions
  ): Promise<StartFHIRExportJobResponse> {
    return this.request<StartFHIRExportJobResponse>(
      "StartFHIRExportJob",
      "/#X-Amz-Target=HealthLake.StartFHIRExportJob",
      { ...input },
      options
    );
  }

  /** Begins a FHIR import job. */
  startFHIRImportJob(
    input: StartFHIRImportJobRequest,
    options?: RequestOptions
  ): Promise<StartFHIRImportJobResponse> {
    return this.request<StartFHIRImportJobResponse>(
      "StartFHIRImportJob",
      "/#X-Amz-Target=HealthLake.StartFHIRImportJob",
      { ...input },
      options
    );
  }

  /** Adds a user specified key and value tag to a data store. */
  tagResource(
    input: TagResourceRequest,
    options?: RequestOptions
  ): Promise<TagResourceResponse> {
    return this.request<TagResourceResponse>(
      "TagResource",
      "/#X-Amz-Target=HealthLake.TagResource",
      { ...input },
      options
    );
  }

  /** Removes tags from a data store. */
  untagResource(
    input: UntagResourceRequest,
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    return this.request<UntagResourceResponse>(
      "UntagResource",
      "/#X-Amz-Target=HealthLake.UntagResource",
      { ...input },
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: HealthLakeClientConfig = {}): HealthLakeClient {
  return new HealthLakeClient(config);
}
