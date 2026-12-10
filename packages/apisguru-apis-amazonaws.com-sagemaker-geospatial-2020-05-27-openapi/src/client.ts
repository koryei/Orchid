/**
 * Zero-dependency TypeScript SDK for Amazon SageMaker geospatial capabilities
 * (2020-05-27).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation of the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-sagemaker-geospatial-2020-05-27-openapi.json`
 * is exposed both as a typed method and as one entry of {@link SDK_ENDPOINTS}.
 */
import { appendQuery, encodeSegment, resolveSameOrigin } from "./url";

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

/** Configuration for {@link SageMakerGeospatialClient}. */
export interface SageMakerGeospatialClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class SageMakerGeospatialApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SageMakerGeospatialApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://sagemaker-geospatial.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Generic string value. */
export type StringValue = string;
/** Integer value. */
export type Integer = number;
/** Floating point value. */
export type Float = number;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Amazon Resource Name. */
export type Arn = string;
/** S3 URI, e.g. `s3://bucket/prefix`. */
export type S3Uri = string;
/** KMS key id or ARN. */
export type KmsKey = string;
/** IAM execution role ARN. */
export type ExecutionRoleArn = string;
/** Pagination token. */
export type NextToken = string;
/** Earth Observation job ARN. */
export type EarthObservationJobArn = string;
/** Vector Enrichment job ARN. */
export type VectorEnrichmentJobArn = string;
/** Raster data collection ARN. */
export type DataCollectionArn = string;
/** Status of an Earth Observation job. */
export type EarthObservationJobStatus =
  | "INITIALIZING"
  | "IN_PROGRESS"
  | "STOPPING"
  | "COMPLETED"
  | "STOPPED"
  | "FAILED"
  | "DELETING"
  | "DELETED";
/** Status of a Vector Enrichment job. */
export type VectorEnrichmentJobStatus =
  | "INITIALIZING"
  | "IN_PROGRESS"
  | "STOPPING"
  | "STOPPED"
  | "COMPLETED"
  | "FAILED"
  | "DELETING"
  | "DELETED";
/** Export status shared by both job families. */
export type ExportStatus = "IN_PROGRESS" | "SUCCEEDED" | "FAILED";
/** Sort order for list operations. */
export type SortOrder = "ASCENDING" | "DESCENDING";
/** Output data type of a tile. */
export type OutputType = "INT32" | "FLOAT32" | "INT16" | "FLOAT64" | "UINT16";
/** Which part of an Earth Observation job to tile. */
export type TargetOptions = "INPUT" | "OUTPUT";

/** Key/value tag map. */
export type Tags = Record<string, string>;

/** A single output band of an Earth Observation job. */
export interface OutputBand {
  BandName: StringValue;
  OutputDataType: OutputType;
}

/** Filter supported by a raster data collection. */
export interface Filter {
  Name: StringValue;
  Type: StringValue;
  Minimum?: Float;
  Maximum?: Float;
}

/** Summary metadata for one raster data collection. */
export interface RasterDataCollectionMetadata {
  Arn: DataCollectionArn;
  Description: StringValue;
  DescriptionPageUrl?: StringValue;
  Name: StringValue;
  SupportedFilters: Filter[];
  Tags?: Tags;
  Type: "PUBLIC" | "PREMIUM" | "USER";
}

/** Summary of one Earth Observation job. */
export interface ListEarthObservationJobOutputConfig {
  Arn: StringValue;
  CreationTime: Timestamp;
  DurationInSeconds: Integer;
  Name: StringValue;
  OperationType: StringValue;
  Status: EarthObservationJobStatus;
  Tags?: Tags;
}

/** Summary of one Vector Enrichment job. */
export interface ListVectorEnrichmentJobOutputConfig {
  Arn: VectorEnrichmentJobArn;
  CreationTime: Timestamp;
  DurationInSeconds: Integer;
  Name: StringValue;
  Status: VectorEnrichmentJobStatus;
  Tags?: Tags;
  Type: "REVERSE_GEOCODING" | "MAP_MATCHING";
}

/** Amazon S3 location used as export target. */
export interface ExportS3DataInput {
  KmsKeyId?: KmsKey;
  S3Uri: S3Uri;
}

/** Output configuration for an Earth Observation export. */
export interface OutputConfigInput {
  S3Data: ExportS3DataInput;
}

/** Amazon S3 location used as Vector Enrichment export target. */
export interface VectorEnrichmentJobS3Data {
  KmsKeyId?: KmsKey;
  S3Uri: S3Uri;
}

/** Output configuration for a Vector Enrichment export. */
export interface ExportVectorEnrichmentJobOutputConfig {
  S3Data: VectorEnrichmentJobS3Data;
}

/** Time range filter, inclusive of both bounds. */
export interface TimeRangeFilterInput {
  EndTime: Timestamp;
  StartTime: Timestamp;
}

/** Position in a linear ring, `[longitude, latitude]`. */
export type Position = [number, number];

/** One linear ring of a polygon. */
export type LinearRing = Position[];

/** Polygon coordinates. */
export type LinearRings = LinearRing[];

/** Multi-polygon coordinates. */
export type LinearRingsList = LinearRings[];

/** GeoJSON polygon geometry. */
export interface PolygonGeometryInput {
  Coordinates: LinearRings;
}

/** GeoJSON multi-polygon geometry. */
export interface MultiPolygonGeometryInput {
  Coordinates: LinearRingsList;
}

/** GeoJSON geometry of the area of interest. */
export interface AreaOfInterestGeometry {
  MultiPolygonGeometry?: MultiPolygonGeometryInput;
  PolygonGeometry?: PolygonGeometryInput;
}

/** Geographic extent of a query. */
export interface AreaOfInterest {
  AreaOfInterestGeometry?: AreaOfInterestGeometry;
}

/** Property filter list with a logical operator. */
export interface PropertyFilters {
  LogicalOperator?: "AND";
  Properties?: PropertyFilter[];
}

/** One searchable property filter. */
export interface PropertyFilter {
  Property: Property;
}

/** Searchable properties of an item. */
export interface Property {
  EoCloudCover?: EoCloudCoverInput;
  LandsatCloudCoverLand?: LandsatCloudCoverLandInput;
  Platform?: PlatformInput;
  ViewOffNadir?: ViewOffNadirInput;
  ViewSunAzimuth?: ViewSunAzimuthInput;
  ViewSunElevation?: ViewSunElevationInput;
}

/** Bounded numeric filter. */
export interface BoundedFilter {
  LowerBound: Float;
  UpperBound: Float;
}

export type EoCloudCoverInput = BoundedFilter;
export type LandsatCloudCoverLandInput = BoundedFilter;
export type ViewOffNadirInput = BoundedFilter;
export type ViewSunAzimuthInput = BoundedFilter;
export type ViewSunElevationInput = BoundedFilter;

/** Platform filter with a comparison operator. */
export interface PlatformInput {
  ComparisonOperator?: "EQUALS" | "NOT_EQUALS" | "STARTS_WITH";
  Value: StringValue;
}

/** Raster data collection query used by search and job start. */
export interface RasterDataCollectionQueryWithBandFilterInput {
  AreaOfInterest?: AreaOfInterest;
  BandFilter?: StringValue[];
  PropertyFilters?: PropertyFilters;
  TimeRangeFilter: TimeRangeFilterInput;
}

/** Raster data collection query including the target collection ARN. */
export interface RasterDataCollectionQueryInput {
  AreaOfInterest?: AreaOfInterest;
  PropertyFilters?: PropertyFilters;
  RasterDataCollectionArn: DataCollectionArn;
  TimeRangeFilter: TimeRangeFilterInput;
}

/** Input configuration of an Earth Observation job. */
export interface InputConfigInput {
  PreviousEarthObservationJobArn?: EarthObservationJobArn;
  RasterDataCollectionQuery?: RasterDataCollectionQueryInput;
}

/** Custom BandMath index operation. */
export interface Operation {
  Equation: StringValue;
  Name: StringValue;
  OutputType?: OutputType;
}

/** Custom indices to compute. */
export interface CustomIndicesInput {
  Operations?: Operation[];
}

/** BandMath operation configuration. */
export interface BandMathConfigInput {
  CustomIndices?: CustomIndicesInput;
  PredefinedIndices?: StringValue[];
}

/** Cloud removal operation configuration. */
export interface CloudRemovalConfigInput {
  AlgorithmName?: "INTERPOLATION";
  InterpolationValue?: StringValue;
  TargetBands?: StringValue[];
}

/** Geo mosaic operation configuration. */
export interface GeoMosaicConfigInput {
  AlgorithmName?:
    | "NEAR"
    | "BILINEAR"
    | "CUBIC"
    | "CUBICSPLINE"
    | "LANCZOS"
    | "AVERAGE"
    | "RMS"
    | "MODE"
    | "MAX"
    | "MIN"
    | "MED"
    | "Q1"
    | "Q3"
    | "SUM";
  TargetBands?: StringValue[];
}

/** User defined output resolution. */
export interface UserDefined {
  Unit: "METERS";
  Value: Float;
}

/** Resampling output resolution. */
export interface OutputResolutionResamplingInput {
  UserDefined: UserDefined;
}

/** Resampling operation configuration. */
export interface ResamplingConfigInput {
  AlgorithmName?:
    | "NEAR"
    | "BILINEAR"
    | "CUBIC"
    | "CUBICSPLINE"
    | "LANCZOS"
    | "AVERAGE"
    | "RMS"
    | "MODE"
    | "MAX"
    | "MIN"
    | "MED"
    | "Q1"
    | "Q3"
    | "SUM";
  OutputResolution: OutputResolutionResamplingInput;
  TargetBands?: StringValue[];
}

/** Stacking output resolution. */
export interface OutputResolutionStackInput {
  Predefined?: "HIGHEST" | "LOWEST" | "AVERAGE";
  UserDefined?: UserDefined;
}

/** Stacking operation configuration. */
export interface StackConfigInput {
  OutputResolution?: OutputResolutionStackInput;
  TargetBands?: StringValue[];
}

/** Temporal statistics operation configuration. */
export interface TemporalStatisticsConfigInput {
  GroupBy?: "ALL" | "YEARLY";
  Statistics: Array<"MEAN" | "MEDIAN" | "STANDARD_DEVIATION">;
  TargetBands?: StringValue[];
}

/** Zonal statistics operation configuration. */
export interface ZonalStatisticsConfigInput {
  Statistics: Array<"MEAN" | "MEDIAN" | "STANDARD_DEVIATION" | "MAX" | "MIN" | "SUM">;
  TargetBands?: StringValue[];
  ZoneS3Path: S3Uri;
  ZoneS3PathKmsKeyId?: KmsKey;
}

/** Job configuration of an Earth Observation job. */
export interface JobConfigInput {
  BandMathConfig?: BandMathConfigInput;
  CloudMaskingConfig?: JsonObject;
  CloudRemovalConfig?: CloudRemovalConfigInput;
  GeoMosaicConfig?: GeoMosaicConfigInput;
  LandCoverSegmentationConfig?: JsonObject;
  ResamplingConfig?: ResamplingConfigInput;
  StackConfig?: StackConfigInput;
  TemporalStatisticsConfig?: TemporalStatisticsConfigInput;
  ZonalStatisticsConfig?: ZonalStatisticsConfigInput;
}

/** Map matching operation configuration. */
export interface MapMatchingConfig {
  IdAttributeName: StringValue;
  TimestampAttributeName: StringValue;
  XAttributeName: StringValue;
  YAttributeName: StringValue;
}

/** Reverse geocoding operation configuration. */
export interface ReverseGeocodingConfig {
  XAttributeName: StringValue;
  YAttributeName: StringValue;
}

/** Job configuration of a Vector Enrichment job. */
export interface VectorEnrichmentJobConfig {
  MapMatchingConfig?: MapMatchingConfig;
  ReverseGeocodingConfig?: ReverseGeocodingConfig;
}

/** Data source of a Vector Enrichment job. */
export interface VectorEnrichmentJobDataSourceConfigInput {
  S3Data?: VectorEnrichmentJobS3Data;
}

/** Input configuration of a Vector Enrichment job. */
export interface VectorEnrichmentJobInputConfig {
  DataSourceConfig: VectorEnrichmentJobDataSourceConfigInput;
  DocumentType: "CSV";
}

/** Earth Observation job start request body. */
export interface StartEarthObservationJobRequest extends JsonObject {
  ClientToken?: string;
  ExecutionRoleArn: ExecutionRoleArn;
  InputConfig: InputConfigInput;
  JobConfig: JobConfigInput;
  KmsKeyId?: KmsKey;
  Name: string;
  Tags?: Tags;
}

/** Vector Enrichment job start request body. */
export interface StartVectorEnrichmentJobRequest extends JsonObject {
  ClientToken?: string;
  ExecutionRoleArn: ExecutionRoleArn;
  InputConfig: VectorEnrichmentJobInputConfig;
  JobConfig: VectorEnrichmentJobConfig;
  KmsKeyId?: KmsKey;
  Name: string;
  Tags?: Tags;
}

/** Earth Observation export request body. */
export interface ExportEarthObservationJobRequest extends JsonObject {
  Arn: EarthObservationJobArn;
  ClientToken?: string;
  ExecutionRoleArn: ExecutionRoleArn;
  ExportSourceImages?: boolean;
  OutputConfig: OutputConfigInput;
}

/** Vector Enrichment export request body. */
export interface ExportVectorEnrichmentJobRequest extends JsonObject {
  Arn: VectorEnrichmentJobArn;
  ClientToken?: string;
  ExecutionRoleArn: ExecutionRoleArn;
  OutputConfig: ExportVectorEnrichmentJobOutputConfig;
}

/** Request body shared by the two list-jobs operations. */
export interface ListJobsRequest extends JsonObject {
  MaxResults?: number;
  NextToken?: NextToken;
  SortBy?: StringValue;
  SortOrder?: SortOrder;
  StatusEquals?: StringValue;
}

/** Search request body. */
export interface SearchRasterDataCollectionRequest extends JsonObject {
  Arn: DataCollectionArn;
  NextToken?: NextToken;
  RasterDataCollectionQuery: RasterDataCollectionQueryWithBandFilterInput;
}

/** Tag request body. */
export interface TagResourceRequest extends JsonObject {
  Tags: Tags;
}

/** Parameters of {@link SageMakerGeospatialClient.getTile}. */
export interface GetTileParams {
  z: number;
  x: number;
  y: number;
  Arn: EarthObservationJobArn;
  ExecutionRoleArn?: ExecutionRoleArn;
  ImageAssets: StringValue[];
  ImageMask?: boolean;
  OutputDataType?: OutputType;
  OutputFormat?: StringValue;
  PropertyFilters?: StringValue;
  Target: TargetOptions;
  TimeRangeFilter?: StringValue;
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

/**
 * Client for the Amazon SageMaker geospatial capabilities API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class SageMakerGeospatialClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SageMakerGeospatialClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://sagemaker-geospatial.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const hasBody = body !== undefined;
    const payload = hasBody ? JSON.stringify(body) : undefined;
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `SageMakerGeospatial.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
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
        throw new SageMakerGeospatialApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof SageMakerGeospatialApiError) {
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
    throw new SageMakerGeospatialApiError(`Retries exhausted for ${operationId}`, 0, undefined);
  }

  /** Use this operation to delete an Earth Observation job. */
  deleteEarthObservationJob(arn: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DeleteEarthObservationJob",
      "DELETE",
      `/earth-observation-jobs/${encodeSegment(arn)}`,
      undefined,
      options
    );
  }

  /** Get the details for a previously initiated Earth Observation job. */
  getEarthObservationJob(arn: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GetEarthObservationJob",
      "GET",
      `/earth-observation-jobs/${encodeSegment(arn)}`,
      undefined,
      options
    );
  }

  /** Use this operation to delete a Vector Enrichment job. */
  deleteVectorEnrichmentJob(arn: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DeleteVectorEnrichmentJob",
      "DELETE",
      `/vector-enrichment-jobs/${encodeSegment(arn)}`,
      undefined,
      options
    );
  }

  /** Retrieves details of a Vector Enrichment Job for a given job ARN. */
  getVectorEnrichmentJob(arn: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GetVectorEnrichmentJob",
      "GET",
      `/vector-enrichment-jobs/${encodeSegment(arn)}`,
      undefined,
      options
    );
  }

  /** Export results of an Earth Observation job to an Amazon S3 location. */
  exportEarthObservationJob(
    body: ExportEarthObservationJobRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "ExportEarthObservationJob",
      "POST",
      "/export-earth-observation-job",
      body,
      options
    );
  }

  /** Copy results of a Vector Enrichment job to an Amazon S3 location. */
  exportVectorEnrichmentJob(
    body: ExportVectorEnrichmentJobRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "ExportVectorEnrichmentJob",
      "POST",
      "/export-vector-enrichment-jobs",
      body,
      options
    );
  }

  /** Get details of a specific raster data collection. */
  getRasterDataCollection(arn: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GetRasterDataCollection",
      "GET",
      `/raster-data-collection/${encodeSegment(arn)}`,
      undefined,
      options
    );
  }

  /** Gets a web mercator tile for the given Earth Observation job. */
  getTile(params: GetTileParams, options?: RequestOptions): Promise<JsonObject> {
    const path = appendQuery(
      `/tile/${encodeSegment(String(params.z))}/${encodeSegment(String(params.x))}/${encodeSegment(String(params.y))}`,
      {
        Arn: params.Arn,
        ExecutionRoleArn: params.ExecutionRoleArn,
        ImageAssets: params.ImageAssets,
        ImageMask: params.ImageMask,
        OutputDataType: params.OutputDataType,
        OutputFormat: params.OutputFormat,
        PropertyFilters: params.PropertyFilters,
        Target: params.Target,
        TimeRangeFilter: params.TimeRangeFilter,
      }
    );
    return this.request<JsonObject>("GetTile", "GET", path, undefined, options);
  }

  /** Get a list of Earth Observation jobs for the calling account. */
  listEarthObservationJobs(
    body: ListJobsRequest = {},
    query: { MaxResults?: string; NextToken?: string } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = appendQuery("/list-earth-observation-jobs", {
      MaxResults: query.MaxResults,
      NextToken: query.NextToken,
    });
    return this.request<JsonObject>(
      "ListEarthObservationJobs",
      "POST",
      path,
      body,
      options
    );
  }

  /** Get raster data collections. */
  listRasterDataCollections(
    query: { MaxResults?: number; NextToken?: string } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = appendQuery("/raster-data-collections", {
      MaxResults: query.MaxResults,
      NextToken: query.NextToken,
    });
    return this.request<JsonObject>(
      "ListRasterDataCollections",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** Lists the tags attached to the resource. */
  listTagsForResource(resourceArn: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "ListTagsForResource",
      "GET",
      `/tags/${encodeSegment(resourceArn)}`,
      undefined,
      options
    );
  }

  /** The resource you want to tag. */
  tagResource(
    resourceArn: string,
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "TagResource",
      "PUT",
      `/tags/${encodeSegment(resourceArn)}`,
      body,
      options
    );
  }

  /** Retrieves a list of vector enrichment jobs. */
  listVectorEnrichmentJobs(
    body: ListJobsRequest = {},
    query: { MaxResults?: string; NextToken?: string } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = appendQuery("/list-vector-enrichment-jobs", {
      MaxResults: query.MaxResults,
      NextToken: query.NextToken,
    });
    return this.request<JsonObject>(
      "ListVectorEnrichmentJobs",
      "POST",
      path,
      body,
      options
    );
  }

  /** Runs an image query on a raster data collection. */
  searchRasterDataCollection(
    body: SearchRasterDataCollectionRequest,
    query: { NextToken?: string } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = appendQuery("/search-raster-data-collection", {
      NextToken: query.NextToken,
    });
    return this.request<JsonObject>(
      "SearchRasterDataCollection",
      "POST",
      path,
      body,
      options
    );
  }

  /** Use this operation to create an Earth observation job. */
  startEarthObservationJob(
    body: StartEarthObservationJobRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "StartEarthObservationJob",
      "POST",
      "/earth-observation-jobs",
      body,
      options
    );
  }

  /** Creates a Vector Enrichment job for the supplied job type. */
  startVectorEnrichmentJob(
    body: StartVectorEnrichmentJobRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "StartVectorEnrichmentJob",
      "POST",
      "/vector-enrichment-jobs",
      body,
      options
    );
  }

  /** Use this operation to stop an existing earth observation job. */
  stopEarthObservationJob(
    body: { Arn: EarthObservationJobArn } & JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "StopEarthObservationJob",
      "POST",
      "/earth-observation-jobs/stop",
      body,
      options
    );
  }

  /** Stops the Vector Enrichment job for a given job ARN. */
  stopVectorEnrichmentJob(
    body: { Arn: VectorEnrichmentJobArn } & JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "StopVectorEnrichmentJob",
      "POST",
      "/vector-enrichment-jobs/stop",
      body,
      options
    );
  }

  /** The resource you want to untag. */
  untagResource(
    resourceArn: string,
    tagKeys: string[],
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = appendQuery(`/tags/${encodeSegment(resourceArn)}`, { tagKeys });
    return this.request<JsonObject>(
      "UntagResource",
      "DELETE",
      path,
      undefined,
      options
    );
  }
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = [
  { method: "DELETE", path: "/earth-observation-jobs/{Arn}", operationId: "DeleteEarthObservationJob" },
  { method: "GET", path: "/earth-observation-jobs/{Arn}", operationId: "GetEarthObservationJob" },
  { method: "DELETE", path: "/vector-enrichment-jobs/{Arn}", operationId: "DeleteVectorEnrichmentJob" },
  { method: "GET", path: "/vector-enrichment-jobs/{Arn}", operationId: "GetVectorEnrichmentJob" },
  { method: "POST", path: "/export-earth-observation-job", operationId: "ExportEarthObservationJob" },
  { method: "POST", path: "/export-vector-enrichment-jobs", operationId: "ExportVectorEnrichmentJob" },
  { method: "GET", path: "/raster-data-collection/{Arn}", operationId: "GetRasterDataCollection" },
  { method: "GET", path: "/tile/{z}/{x}/{y}#Arn&ImageAssets&Target", operationId: "GetTile" },
  { method: "POST", path: "/list-earth-observation-jobs", operationId: "ListEarthObservationJobs" },
  { method: "GET", path: "/raster-data-collections", operationId: "ListRasterDataCollections" },
  { method: "GET", path: "/tags/{ResourceArn}", operationId: "ListTagsForResource" },
  { method: "PUT", path: "/tags/{ResourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/list-vector-enrichment-jobs", operationId: "ListVectorEnrichmentJobs" },
  { method: "POST", path: "/search-raster-data-collection", operationId: "SearchRasterDataCollection" },
  { method: "POST", path: "/earth-observation-jobs", operationId: "StartEarthObservationJob" },
  { method: "POST", path: "/vector-enrichment-jobs", operationId: "StartVectorEnrichmentJob" },
  { method: "POST", path: "/earth-observation-jobs/stop", operationId: "StopEarthObservationJob" },
  { method: "POST", path: "/vector-enrichment-jobs/stop", operationId: "StopVectorEnrichmentJob" },
  { method: "DELETE", path: "/tags/{ResourceArn}#tagKeys", operationId: "UntagResource" },
];

/** Creates a client with the given configuration. */
export function createClient(
  config: SageMakerGeospatialClientConfig = {}
): SageMakerGeospatialClient {
  return new SageMakerGeospatialClient(config);
}
