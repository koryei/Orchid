/**
 * Zero-dependency TypeScript SDK for the AWS HealthImaging service
 * (medical-imaging, 2023-07-19).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation declared in
 * `specs/valid/apisguru-apis-amazonaws.com-medical-imaging-2023-07-19-openapi.json`
 * is exposed as a typed method and listed in {@link SDK_ENDPOINTS}.
 */
import { appendQuery, fillPath, resolveSameOrigin, type QueryParams } from "./url";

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
  query?: QueryParams;
}

/** Configuration for {@link MedicalImagingClient}. */
export interface MedicalImagingClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class MedicalImagingApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "MedicalImagingApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const SERVICE_NAME = "medical-imaging";

/** Builds the regional service endpoint for `region`. */
export function regionalEndpoint(region: string = DEFAULT_REGION): string {
  return `https://${SERVICE_NAME}.${region}.amazonaws.com`;
}

export const DEFAULT_BASE_URL = regionalEndpoint();

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Identifier of a data store. */
export type DatastoreId = string;
/** Identifier of an image set. */
export type ImageSetId = string;
/** External (numeric string) image set version identifier. */
export type ImageSetExternalVersionId = string;
/** Identifier of a DICOM import job. */
export type JobId = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Map of user tags. */
export type TagMap = Record<string, string>;

export type DatastoreStatus = "CREATING" | "CREATE_FAILED" | "ACTIVE" | "DELETING" | "DELETED";
export type ImageSetState = "ACTIVE" | "LOCKED" | "DELETED";
export type ImageSetWorkflowStatus =
  | "CREATED"
  | "COPIED"
  | "COPYING"
  | "COPYING_WITH_READ_ONLY_ACCESS"
  | "COPY_FAILED"
  | "UPDATING"
  | "UPDATED"
  | "UPDATE_FAILED"
  | "DELETING"
  | "DELETED";
export type JobStatus = "SUBMITTED" | "IN_PROGRESS" | "COMPLETED" | "FAILED";
export type SearchOperator = "EQUAL" | "BETWEEN";

/** Properties of a data store. */
export interface DatastoreProperties {
  datastoreId: DatastoreId;
  datastoreName: string;
  datastoreStatus: DatastoreStatus;
  kmsKeyArn?: string;
  datastoreArn?: string;
  createdAt?: string;
  updatedAt?: string;
}

/** Summary of a data store returned by ListDatastores. */
export interface DatastoreSummary {
  datastoreId: DatastoreId;
  datastoreName: string;
  datastoreStatus: DatastoreStatus;
  datastoreArn?: string;
  createdAt?: string;
  updatedAt?: string;
}

/** Properties of a DICOM import job. */
export interface DICOMImportJobProperties {
  jobId: JobId;
  jobName: string;
  jobStatus: JobStatus;
  datastoreId: DatastoreId;
  dataAccessRoleArn: string;
  inputS3Uri: string;
  outputS3Uri: string;
  endedAt?: string;
  submittedAt?: string;
  message?: string;
}

/** Summary of a DICOM import job. */
export interface DICOMImportJobSummary {
  jobId: JobId;
  jobName: string;
  jobStatus: JobStatus;
  datastoreId: DatastoreId;
  dataAccessRoleArn?: string;
  endedAt?: string;
  submittedAt?: string;
  message?: string;
}

/** DICOM attributes attached to an image set. */
export interface DicomTags {
  DICOMPatientId?: string;
  DICOMPatientName?: string;
  DICOMPatientBirthDate?: string;
  DICOMPatientSex?: string;
  DICOMStudyInstanceUID?: string;
  DICOMStudyId?: string;
  DICOMStudyDescription?: string;
  DICOMNumberOfStudyRelatedSeries?: number;
  DICOMNumberOfStudyRelatedInstances?: number;
  DICOMAccessionNumber?: string;
  DICOMStudyDate?: string;
  DICOMStudyTime?: string;
}

/** One version of an image set. */
export interface ImageSetProperties {
  imageSetId: ImageSetId;
  versionId: ImageSetExternalVersionId;
  imageSetState: ImageSetState;
  ImageSetWorkflowStatus?: ImageSetWorkflowStatus;
  createdAt?: string;
  updatedAt?: string;
  deletedAt?: string;
  message?: string;
}

/** Summary of an image set returned by SearchImageSets. */
export interface ImageSetsMetadataSummary {
  imageSetId: ImageSetId;
  version?: number;
  createdAt?: string;
  updatedAt?: string;
  DICOMTags?: DicomTags;
}

/** Source image set properties returned by CopyImageSet. */
export interface CopySourceImageSetProperties {
  imageSetId: ImageSetId;
  latestVersionId: ImageSetExternalVersionId;
  imageSetState?: ImageSetState;
  imageSetWorkflowStatus?: ImageSetWorkflowStatus;
  createdAt?: string;
  updatedAt?: string;
  imageSetArn?: string;
}

/** Destination image set properties returned by CopyImageSet. */
export interface CopyDestinationImageSetProperties {
  imageSetId: ImageSetId;
  latestVersionId: ImageSetExternalVersionId;
  imageSetState?: ImageSetState;
  imageSetWorkflowStatus?: ImageSetWorkflowStatus;
  createdAt?: string;
  updatedAt?: string;
  imageSetArn?: string;
}

/** Copy source image set information. */
export interface CopySourceImageSetInformation {
  latestVersionId: ImageSetExternalVersionId;
}

/** Copy destination image set information. */
export interface CopyDestinationImageSet {
  imageSetId: ImageSetId;
  latestVersionId: ImageSetExternalVersionId;
}

/** Copy image set information. */
export interface CopyImageSetInformation {
  sourceImageSet: CopySourceImageSetInformation;
  destinationImageSet?: CopyDestinationImageSet;
}

/** DICOM attributes to remove or update. */
export interface DICOMUpdates {
  removableAttributes?: string;
  updatableAttributes?: string;
}

/** Metadata updates applied by UpdateImageSetMetadata. */
export interface MetadataUpdates {
  DICOMUpdates?: DICOMUpdates;
}

/** Attribute value used by a search filter. */
export interface SearchByAttributeValue {
  DICOMPatientId?: string;
  DICOMAccessionNumber?: string;
  DICOMStudyId?: string;
  DICOMStudyInstanceUID?: string;
  createdAt?: string;
  DICOMStudyDateAndTime?: { DICOMStudyDate: string; DICOMStudyTime?: string };
}

/** One search filter. */
export interface SearchFilter {
  values: SearchByAttributeValue[];
  operator: SearchOperator;
}

/** Search criteria for SearchImageSets. */
export interface SearchCriteria {
  filters?: SearchFilter[];
}

/** Returned by CreateDatastore. */
export interface CreateDatastoreResponse extends JsonObject {
  datastoreId?: DatastoreId;
  datastoreStatus?: DatastoreStatus;
}

/** Returned by DeleteDatastore. */
export interface DeleteDatastoreResponse extends JsonObject {
  datastoreId?: DatastoreId;
  datastoreStatus?: DatastoreStatus;
}

/** Returned by GetDatastore. */
export interface GetDatastoreResponse extends JsonObject {
  datastoreProperties?: DatastoreProperties;
}

/** Returned by ListDatastores. */
export interface ListDatastoresResponse extends JsonObject {
  datastoreSummaries?: DatastoreSummary[];
  nextToken?: NextToken;
}

/** Returned by StartDICOMImportJob. */
export interface StartDICOMImportJobResponse extends JsonObject {
  datastoreId?: DatastoreId;
  jobId?: JobId;
  jobStatus?: JobStatus;
  submittedAt?: string;
}

/** Returned by GetDICOMImportJob. */
export interface GetDICOMImportJobResponse extends JsonObject {
  jobProperties?: DICOMImportJobProperties;
}

/** Returned by ListDICOMImportJobs. */
export interface ListDICOMImportJobsResponse extends JsonObject {
  jobSummaries?: DICOMImportJobSummary[];
  nextToken?: NextToken;
}

/** Returned by SearchImageSets. */
export interface SearchImageSetsResponse extends JsonObject {
  imageSetsMetadataSummaries?: ImageSetsMetadataSummary[];
  nextToken?: NextToken;
}

/** Returned by GetImageSet. */
export interface GetImageSetResponse extends JsonObject {
  datastoreId?: DatastoreId;
  imageSetId?: ImageSetId;
  versionId?: ImageSetExternalVersionId;
  imageSetState?: ImageSetState;
  imageSetWorkflowStatus?: ImageSetWorkflowStatus;
  createdAt?: string;
  updatedAt?: string;
  deletedAt?: string;
  message?: string;
  imageSetArn?: string;
}

/** Returned by GetImageSetMetadata. */
export interface GetImageSetMetadataResponse extends JsonObject {
  imageSetMetadataBlob?: string;
}

/** Returned by GetImageFrame. */
export interface GetImageFrameResponse extends JsonObject {
  imageFrameBlob?: string;
}

/** Returned by ListImageSetVersions. */
export interface ListImageSetVersionsResponse extends JsonObject {
  imageSetPropertiesList?: ImageSetProperties[];
  nextToken?: NextToken;
}

/** Returned by UpdateImageSetMetadata. */
export interface UpdateImageSetMetadataResponse extends JsonObject {
  datastoreId?: DatastoreId;
  imageSetId?: ImageSetId;
  latestVersionId?: ImageSetExternalVersionId;
  imageSetState?: ImageSetState;
  imageSetWorkflowStatus?: ImageSetWorkflowStatus;
  createdAt?: string;
  updatedAt?: string;
  message?: string;
}

/** Returned by CopyImageSet. */
export interface CopyImageSetResponse extends JsonObject {
  datastoreId?: DatastoreId;
  sourceImageSetProperties?: CopySourceImageSetProperties;
  destinationImageSetProperties?: CopyDestinationImageSetProperties;
}

/** Returned by DeleteImageSet. */
export interface DeleteImageSetResponse extends JsonObject {
  datastoreId?: DatastoreId;
  imageSetId?: ImageSetId;
  imageSetState?: ImageSetState;
  imageSetWorkflowStatus?: ImageSetWorkflowStatus;
}

/** Returned by ListTagsForResource. */
export interface ListTagsForResourceResponse extends JsonObject {
  tags?: TagMap;
}

/** Returned by TagResource. */
export type TagResourceResponse = JsonObject;

/** Returned by UntagResource. */
export type UntagResourceResponse = JsonObject;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/datastore/{datastoreId}/imageSet/{sourceImageSetId}/copyImageSet",
    operationId: "CopyImageSet",
  },
  { method: "POST", path: "/datastore", operationId: "CreateDatastore" },
  { method: "GET", path: "/datastore", operationId: "ListDatastores" },
  { method: "DELETE", path: "/datastore/{datastoreId}", operationId: "DeleteDatastore" },
  { method: "GET", path: "/datastore/{datastoreId}", operationId: "GetDatastore" },
  {
    method: "POST",
    path: "/datastore/{datastoreId}/imageSet/{imageSetId}/deleteImageSet",
    operationId: "DeleteImageSet",
  },
  {
    method: "GET",
    path: "/getDICOMImportJob/datastore/{datastoreId}/job/{jobId}",
    operationId: "GetDICOMImportJob",
  },
  {
    method: "POST",
    path: "/datastore/{datastoreId}/imageSet/{imageSetId}/getImageFrame",
    operationId: "GetImageFrame",
  },
  {
    method: "POST",
    path: "/datastore/{datastoreId}/imageSet/{imageSetId}/getImageSet",
    operationId: "GetImageSet",
  },
  {
    method: "POST",
    path: "/datastore/{datastoreId}/imageSet/{imageSetId}/getImageSetMetadata",
    operationId: "GetImageSetMetadata",
  },
  {
    method: "GET",
    path: "/listDICOMImportJobs/datastore/{datastoreId}",
    operationId: "ListDICOMImportJobs",
  },
  {
    method: "POST",
    path: "/datastore/{datastoreId}/imageSet/{imageSetId}/listImageSetVersions",
    operationId: "ListImageSetVersions",
  },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  {
    method: "POST",
    path: "/datastore/{datastoreId}/searchImageSets",
    operationId: "SearchImageSets",
  },
  {
    method: "POST",
    path: "/startDICOMImportJob/datastore/{datastoreId}",
    operationId: "StartDICOMImportJob",
  },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  {
    method: "POST",
    path: "/datastore/{datastoreId}/imageSet/{imageSetId}/updateImageSetMetadata#latestVersion",
    operationId: "UpdateImageSetMetadata",
  },
] as const;

/** Union of the declared endpoint entries. */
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
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * 2 ** attempt;
}

/**
 * Client for AWS HealthImaging.
 *
 * Transport concerns (timeouts, abort signals, retries with exponential
 * backoff honouring `Retry-After`) live in {@link MedicalImagingClient.request}
 * so that each operation stays a thin, typed wrapper.
 */
export class MedicalImagingClient {
  private readonly baseUrl: string;
  private readonly region: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: MedicalImagingClientConfig = {}) {
    this.region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? regionalEndpoint(this.region)).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** The region this client targets. */
  getRegion(): string {
    return this.region;
  }

  /** Resolves an endpoint path (and optional query) against the base origin. */
  buildUrl(path: string, query?: QueryParams): string {
    const withQuery = query === undefined ? path : appendQuery(path, query);
    return resolveSameOrigin(this.baseUrl, withQuery);
  }

  /**
   * Performs one API call: fills path parameters, appends query parameters,
   * sends JSON when a body is provided, and retries retryable failures.
   */
  async request<T>(
    method: string,
    pathTemplate: string,
    init: {
      pathParams?: Record<string, string>;
      query?: QueryParams;
      body?: JsonObject;
      options?: RequestOptions;
    } = {}
  ): Promise<T> {
    const path = fillPath(pathTemplate, init.pathParams);
    const query = init.query ?? init.options?.query;
    const url = this.buildUrl(path, query);
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
    const external = init.options?.signal ?? this.signal;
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
        for (const [key, value] of Object.entries(init.options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          ...(payload === undefined ? {} : { body: payload }),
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
        throw new MedicalImagingApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof MedicalImagingApiError) {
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
    throw lastError;
  }

  /** Copy an image set. */
  copyImageSet(
    params: { datastoreId: DatastoreId; sourceImageSetId: ImageSetId },
    body: { copyImageSetInformation: CopyImageSetInformation },
    options?: RequestOptions
  ): Promise<CopyImageSetResponse> {
    return this.request<CopyImageSetResponse>(
      "POST",
      "/datastore/{datastoreId}/imageSet/{sourceImageSetId}/copyImageSet",
      { pathParams: params, body, options }
    );
  }

  /** Create a data store. */
  createDatastore(
    body: { clientToken: string; datastoreName?: string; tags?: TagMap; kmsKeyArn?: string },
    options?: RequestOptions
  ): Promise<CreateDatastoreResponse> {
    return this.request<CreateDatastoreResponse>("POST", "/datastore", { body, options });
  }

  /** List data stores created by this account. */
  listDatastores(
    params: { datastoreStatus?: DatastoreStatus; nextToken?: NextToken; maxResults?: number } = {},
    options?: RequestOptions
  ): Promise<ListDatastoresResponse> {
    return this.request<ListDatastoresResponse>("GET", "/datastore", {
      query: { ...params },
      options,
    });
  }

  /** Delete a data store. */
  deleteDatastore(
    params: { datastoreId: DatastoreId },
    options?: RequestOptions
  ): Promise<DeleteDatastoreResponse> {
    return this.request<DeleteDatastoreResponse>("DELETE", "/datastore/{datastoreId}", {
      pathParams: params,
      options,
    });
  }

  /** Get data store properties. */
  getDatastore(
    params: { datastoreId: DatastoreId },
    options?: RequestOptions
  ): Promise<GetDatastoreResponse> {
    return this.request<GetDatastoreResponse>("GET", "/datastore/{datastoreId}", {
      pathParams: params,
      options,
    });
  }

  /** Delete an image set. */
  deleteImageSet(
    params: { datastoreId: DatastoreId; imageSetId: ImageSetId },
    options?: RequestOptions
  ): Promise<DeleteImageSetResponse> {
    return this.request<DeleteImageSetResponse>(
      "POST",
      "/datastore/{datastoreId}/imageSet/{imageSetId}/deleteImageSet",
      { pathParams: params, options }
    );
  }

  /** Get the import job properties. */
  getDicomImportJob(
    params: { datastoreId: DatastoreId; jobId: JobId },
    options?: RequestOptions
  ): Promise<GetDICOMImportJobResponse> {
    return this.request<GetDICOMImportJobResponse>(
      "GET",
      "/getDICOMImportJob/datastore/{datastoreId}/job/{jobId}",
      { pathParams: params, options }
    );
  }

  /** Get an image frame (pixel data) for an image set. */
  getImageFrame(
    params: { datastoreId: DatastoreId; imageSetId: ImageSetId },
    body: { imageFrameInformation: { imageFrameId: string } },
    options?: RequestOptions
  ): Promise<GetImageFrameResponse> {
    return this.request<GetImageFrameResponse>(
      "POST",
      "/datastore/{datastoreId}/imageSet/{imageSetId}/getImageFrame",
      { pathParams: params, body, options }
    );
  }

  /** Get image set properties. */
  getImageSet(
    params: { datastoreId: DatastoreId; imageSetId: ImageSetId; version?: string },
    options?: RequestOptions
  ): Promise<GetImageSetResponse> {
    const { datastoreId, imageSetId, version } = params;
    return this.request<GetImageSetResponse>(
      "POST",
      "/datastore/{datastoreId}/imageSet/{imageSetId}/getImageSet",
      { pathParams: { datastoreId, imageSetId }, query: { version }, options }
    );
  }

  /** Get metadata attributes for an image set. */
  getImageSetMetadata(
    params: { datastoreId: DatastoreId; imageSetId: ImageSetId; version?: string },
    options?: RequestOptions
  ): Promise<GetImageSetMetadataResponse> {
    const { datastoreId, imageSetId, version } = params;
    return this.request<GetImageSetMetadataResponse>(
      "POST",
      "/datastore/{datastoreId}/imageSet/{imageSetId}/getImageSetMetadata",
      { pathParams: { datastoreId, imageSetId }, query: { version }, options }
    );
  }

  /** List import jobs for a data store. */
  listDicomImportJobs(
    params: {
      datastoreId: DatastoreId;
      jobStatus?: JobStatus;
      nextToken?: NextToken;
      maxResults?: number;
    },
    options?: RequestOptions
  ): Promise<ListDICOMImportJobsResponse> {
    const { datastoreId, ...query } = params;
    return this.request<ListDICOMImportJobsResponse>(
      "GET",
      "/listDICOMImportJobs/datastore/{datastoreId}",
      { pathParams: { datastoreId }, query, options }
    );
  }

  /** List image set versions. */
  listImageSetVersions(
    params: { datastoreId: DatastoreId; imageSetId: ImageSetId; nextToken?: NextToken; maxResults?: number },
    options?: RequestOptions
  ): Promise<ListImageSetVersionsResponse> {
    const { datastoreId, imageSetId, ...query } = params;
    return this.request<ListImageSetVersionsResponse>(
      "POST",
      "/datastore/{datastoreId}/imageSet/{imageSetId}/listImageSetVersions",
      { pathParams: { datastoreId, imageSetId }, query, options }
    );
  }

  /** List all tags associated with a medical imaging resource. */
  listTagsForResource(
    params: { resourceArn: string },
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>("GET", "/tags/{resourceArn}", {
      pathParams: params,
      options,
    });
  }

  /** Add a user-specified key and value tag to a medical imaging resource. */
  tagResource(
    params: { resourceArn: string },
    body: { tags: TagMap },
    options?: RequestOptions
  ): Promise<TagResourceResponse> {
    return this.request<TagResourceResponse>("POST", "/tags/{resourceArn}", {
      pathParams: params,
      body,
      options,
    });
  }

  /** Search image sets based on defined input attributes. */
  searchImageSets(
    params: { datastoreId: DatastoreId; maxResults?: number; nextToken?: NextToken },
    body: { searchCriteria?: SearchCriteria },
    options?: RequestOptions
  ): Promise<SearchImageSetsResponse> {
    const { datastoreId, ...query } = params;
    return this.request<SearchImageSetsResponse>(
      "POST",
      "/datastore/{datastoreId}/searchImageSets",
      { pathParams: { datastoreId }, query, body, options }
    );
  }

  /** Start importing bulk DICOM data into an ACTIVE data store. */
  startDicomImportJob(
    params: { datastoreId: DatastoreId },
    body: {
      dataAccessRoleArn: string;
      clientToken: string;
      inputS3Uri: string;
      outputS3Uri: string;
      jobName?: string;
    },
    options?: RequestOptions
  ): Promise<StartDICOMImportJobResponse> {
    return this.request<StartDICOMImportJobResponse>(
      "POST",
      "/startDICOMImportJob/datastore/{datastoreId}",
      { pathParams: params, body, options }
    );
  }

  /** Remove tags from a medical imaging resource. */
  untagResource(
    params: { resourceArn: string; tagKeys: string[] },
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    const { resourceArn, tagKeys } = params;
    return this.request<UntagResourceResponse>("DELETE", "/tags/{resourceArn}#tagKeys", {
      pathParams: { resourceArn },
      query: { tagKeys },
      options,
    });
  }

  /** Update image set metadata attributes. */
  updateImageSetMetadata(
    params: { datastoreId: DatastoreId; imageSetId: ImageSetId; latestVersion: string },
    body: { updateImageSetMetadataUpdates: MetadataUpdates },
    options?: RequestOptions
  ): Promise<UpdateImageSetMetadataResponse> {
    const { datastoreId, imageSetId, latestVersion } = params;
    return this.request<UpdateImageSetMetadataResponse>(
      "POST",
      "/datastore/{datastoreId}/imageSet/{imageSetId}/updateImageSetMetadata#latestVersion",
      { pathParams: { datastoreId, imageSetId }, query: { latestVersion }, body, options }
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: MedicalImagingClientConfig = {}): MedicalImagingClient {
  return new MedicalImagingClient(config);
}
