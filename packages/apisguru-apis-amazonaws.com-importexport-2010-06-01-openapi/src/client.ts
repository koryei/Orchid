/**
 * Zero-dependency TypeScript SDK for the AWS Import/Export API (2010-06-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport that fills the OpenAPI path template, sends the AWS query-protocol
 * parameters and parses the XML response.
 */
import { appendQuery, fillPath, parseTemplate, resolveSameOrigin, type QueryParams } from "./url";
import {
  asArray,
  asBoolean,
  asNumber,
  asObject,
  asString,
  buildXmlRequest,
  parseXml,
  unwrapRoot,
  type XmlFields,
  type XmlObject,
  type XmlScalar,
  type XmlValue,
} from "./xml";

/** Loose XML object shape used for free-form payloads. */
export type JsonObject = XmlObject;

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

/** Optional request-signing parameters described by the OpenAPI document. */
export interface AuthParams {
  AWSAccessKeyId?: string;
  SignatureMethod?: string;
  SignatureVersion?: string;
  Timestamp?: string;
  Signature?: string;
  APIVersion?: string;
}

/** Configuration for {@link ImportExportClient}. */
export interface ImportExportClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ImportExportApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ImportExportApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = "https://importexport.amazonaws.com";
export const API_VERSION = "2010-06-01";

/** Unique identifier of a job. */
export type JobId = string;
/** Direction of a job. */
export type JobType = "Import" | "Export";
/** Encrypted request and response signature. */
export type Signature = string;
/** Text of the SIGNATURE file written to disk. */
export type SignatureFileContents = string;
/** Non-fatal message attached to a job result. */
export type WarningMessage = string;
/** UTF-8 encoded manifest file contents. */
export type Manifest = string;
/** Internal manifest addendum. */
export type ManifestAddendum = string;
/** Whether to only validate the manifest instead of creating a job. */
export type ValidateOnly = boolean;
/** Version of the client tool. */
export type APIVersion = string;
/** Whether AWS Import/Export updated the job. */
export type Success = boolean;
/** Human readable error description. */
export type ErrorMessage = string;
/** Token representing the location of the storage device. */
export type LocationCode = string;
/** Human readable form of the storage device location. */
export type LocationMessage = string;
/** Token representing the state of the job. */
export type ProgressCode = string;
/** Human readable form of the job status. */
export type ProgressMessage = string;
/** Shipping company name. */
export type Carrier = string;
/** Shipping tracking number. */
export type TrackingNumber = string;
/** Amazon S3 bucket holding user logs. */
export type LogBucket = string;
/** Key where user logs were stored. */
export type LogKey = string;
/** Number of errors reported by the job. */
export type ErrorCount = number;
/** ISO-8601 creation timestamp. */
export type CreationDate = string;
/** Last submitted manifest. */
export type CurrentManifest = string;
/** Whether the job list was truncated. */
export type IsTruncated = boolean;
/** Pagination limit for ListJobs. */
export type MaxJobs = number;
/** Pagination marker for ListJobs. */
export type Marker = string;
/** Plain string value. */
export type GenericString = string;
/** List of job identifiers. */
export type JobIdList = string[];

/** A discrete artifact produced by a job, such as a PDF. */
export interface Artifact {
  Description?: string;
  URL?: string;
}

/** Collection of artifacts. */
export type ArtifactList = Artifact[];

/** One job returned by ListJobs. */
export interface Job {
  JobId?: JobId;
  CreationDate?: CreationDate;
  IsCanceled?: boolean;
  JobType?: JobType;
}

/** Output of the CancelJob operation. */
export interface CancelJobOutput {
  Success?: Success;
}

/** Output of the CreateJob operation. */
export interface CreateJobOutput {
  JobId?: JobId;
  JobType?: JobType;
  Signature?: Signature;
  SignatureFileContents?: SignatureFileContents;
  WarningMessage?: WarningMessage;
  ArtifactList?: ArtifactList;
}

/** Output of the GetShippingLabel operation. */
export interface GetShippingLabelOutput {
  ShippingLabelURL?: GenericString;
  Warning?: GenericString;
}

/** Output of the GetStatus operation. */
export interface GetStatusOutput {
  JobId?: JobId;
  JobType?: JobType;
  LocationCode?: LocationCode;
  LocationMessage?: LocationMessage;
  ProgressCode?: ProgressCode;
  ProgressMessage?: ProgressMessage;
  Carrier?: Carrier;
  TrackingNumber?: TrackingNumber;
  LogBucket?: LogBucket;
  LogKey?: LogKey;
  ErrorCount?: ErrorCount;
  Signature?: Signature;
  SignatureFileContents?: SignatureFileContents;
  CurrentManifest?: CurrentManifest;
  CreationDate?: CreationDate;
  ArtifactList?: ArtifactList;
}

/** Output of the ListJobs operation. */
export interface ListJobsOutput {
  Jobs?: Job[];
  IsTruncated?: IsTruncated;
}

/** Output of the UpdateJob operation. */
export interface UpdateJobOutput {
  Success?: Success;
  WarningMessage?: WarningMessage;
  ArtifactList?: ArtifactList;
}

/** Input of the CancelJob operation. */
export interface CancelJobInput extends AuthParams {
  JobId: JobId;
}

/** Input of the CreateJob operation. */
export interface CreateJobInput extends AuthParams {
  JobType: JobType;
  Manifest: Manifest;
  ManifestAddendum?: ManifestAddendum;
  ValidateOnly: ValidateOnly;
}

/** Input of the GetShippingLabel operation. */
export interface GetShippingLabelInput extends AuthParams {
  jobIds: JobIdList;
  name?: string;
  company?: string;
  phoneNumber?: string;
  country?: string;
  stateOrProvince?: string;
  city?: string;
  postalCode?: string;
  street1?: string;
  street2?: string;
  street3?: string;
}

/** Input of the GetStatus operation. */
export interface GetStatusInput extends AuthParams {
  JobId: JobId;
}

/** Input of the ListJobs operation. */
export interface ListJobsInput extends AuthParams {
  MaxJobs?: MaxJobs;
  Marker?: Marker;
}

/** Input of the UpdateJob operation. */
export interface UpdateJobInput extends AuthParams {
  JobId: JobId;
  Manifest: Manifest;
  JobType: JobType;
  ValidateOnly: ValidateOnly;
}

interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  params?: XmlFields;
  auth?: AuthParams;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/#Operation=CancelJob&Action=CancelJob", operationId: "GET_CancelJob" },
  { method: "POST", path: "/#Operation=CancelJob&Action=CancelJob", operationId: "POST_CancelJob" },
  { method: "GET", path: "/#Operation=CreateJob&Action=CreateJob", operationId: "GET_CreateJob" },
  { method: "POST", path: "/#Operation=CreateJob&Action=CreateJob", operationId: "POST_CreateJob" },
  {
    method: "GET",
    path: "/#Operation=GetShippingLabel&Action=GetShippingLabel",
    operationId: "GET_GetShippingLabel",
  },
  {
    method: "POST",
    path: "/#Operation=GetShippingLabel&Action=GetShippingLabel",
    operationId: "POST_GetShippingLabel",
  },
  { method: "GET", path: "/#Operation=GetStatus&Action=GetStatus", operationId: "GET_GetStatus" },
  { method: "POST", path: "/#Operation=GetStatus&Action=GetStatus", operationId: "POST_GetStatus" },
  { method: "GET", path: "/#Operation=ListJobs&Action=ListJobs", operationId: "GET_ListJobs" },
  { method: "POST", path: "/#Operation=ListJobs&Action=ListJobs", operationId: "POST_ListJobs" },
  { method: "GET", path: "/#Operation=UpdateJob&Action=UpdateJob", operationId: "GET_UpdateJob" },
  { method: "POST", path: "/#Operation=UpdateJob&Action=UpdateJob", operationId: "POST_UpdateJob" },
];

/** One declared endpoint. */
export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const AUTH_KEYS: ReadonlyArray<keyof AuthParams> = [
  "AWSAccessKeyId",
  "SignatureMethod",
  "SignatureVersion",
  "Timestamp",
  "Signature",
];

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

function readList(value: XmlValue | undefined, itemKey: string): XmlValue[] {
  const holder = asObject(value);
  if (holder === undefined) {
    return asArray(value);
  }
  return asArray(holder[itemKey]);
}

function readArtifacts(value: XmlValue | undefined): ArtifactList | undefined {
  const entries = readList(value, "member");
  if (entries.length === 0) {
    return undefined;
  }
  return entries.map((entry) => {
    const obj = asObject(entry) ?? {};
    return { Description: asString(obj.Description), URL: asString(obj.URL) };
  });
}

function readJobs(value: XmlValue | undefined): Job[] | undefined {
  const entries = readList(value, "member");
  if (entries.length === 0) {
    return undefined;
  }
  return entries.map((entry) => {
    const obj = asObject(entry) ?? {};
    return {
      JobId: asString(obj.JobId),
      CreationDate: asString(obj.CreationDate),
      IsCanceled: asBoolean(obj.IsCanceled),
      JobType: asJobType(obj.JobType),
    };
  });
}

function asJobType(value: XmlValue | undefined): JobType | undefined {
  const text = asString(value);
  return text === "Import" || text === "Export" ? text : undefined;
}

function toFields(params: XmlFields | undefined): XmlFields {
  const out: XmlFields = {};
  for (const [key, value] of Object.entries(params ?? {})) {
    const scalar: XmlScalar = value;
    if (scalar === undefined || scalar === null || scalar === "") {
      continue;
    }
    out[key] = scalar;
  }
  return out;
}

/**
 * Client for the AWS Import/Export API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper.
 */
export class ImportExportClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ImportExportClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ??
      (region === DEFAULT_REGION
        ? DEFAULT_BASE_URL
        : `https://importexport.${region}.amazonaws.com`)
    ).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "text/xml", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  /** Returns the base URL this client sends requests to. */
  get endpoint(): string {
    return this.baseUrl;
  }

  private async request(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<XmlObject | undefined> {
    const spec = parseTemplate(template);
    const auth: QueryParams = {};
    for (const key of AUTH_KEYS) {
      const value = options.auth?.[key];
      if (value !== undefined) {
        auth[key] = value;
      }
    }
    const fields = toFields(options.params);
    const query: QueryParams = { ...spec.fixed };
    for (const [key, value] of Object.entries(fields)) {
      if (query[key] === undefined) {
        query[key] = value;
      }
    }
    for (const [key, value] of Object.entries(auth)) {
      query[key] = value;
    }
    for (const key of spec.requiredKeys) {
      const value = fields[key];
      if (value === undefined || Array.isArray(value)) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
      query[key] = value;
    }
    const sendsBody = method !== "GET" && method !== "HEAD";
    const url = this.buildUrl(fillPath(spec.path, options.pathParams ?? {}), query);
    const operation = operationId.split("_")[1] ?? operationId;
    const payload = sendsBody ? buildXmlRequest(operation, fields) : undefined;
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
          headers.set("Content-Type", "text/xml");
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
        const text = await response.text();
        const parsed = text.length === 0 ? undefined : unwrapRoot(parseXml(text));
        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new ImportExportApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed ?? text
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ImportExportApiError) {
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

  /** Cancels a job over POST. Only the job owner can cancel it. */
  async cancelJob(input: CancelJobInput, options?: RequestOptions): Promise<CancelJobOutput> {
    const { AWSAccessKeyId, SignatureMethod, SignatureVersion, Timestamp, Signature, APIVersion, JobId } = input;
    const root = await this.request("POST", "POST_CancelJob", "/#Operation=CancelJob&Action=CancelJob", {
      params: { JobId, APIVersion },
      auth: { AWSAccessKeyId, SignatureMethod, SignatureVersion, Timestamp, Signature },
      ...options,
    });
    return { Success: asBoolean(root?.Success) };
  }

  /** Cancels a job over GET, sending the parameters in the query string. */
  async cancelJobQuery(input: CancelJobInput, options?: RequestOptions): Promise<CancelJobOutput> {
    const { AWSAccessKeyId, SignatureMethod, SignatureVersion, Timestamp, Signature, APIVersion, JobId } = input;
    const root = await this.request("GET", "GET_CancelJob", "/#Operation=CancelJob&Action=CancelJob", {
      params: { JobId, APIVersion },
      auth: { AWSAccessKeyId, SignatureMethod, SignatureVersion, Timestamp, Signature },
      ...options,
    });
    return { Success: asBoolean(root?.Success) };
  }

  /** Initiates the scheduling of an upload or download over POST. */
  async createJob(input: CreateJobInput, options?: RequestOptions): Promise<CreateJobOutput> {
    const { AWSAccessKeyId, SignatureMethod, SignatureVersion, Timestamp, Signature, APIVersion, ...params } = input;
    const root = await this.request("POST", "POST_CreateJob", "/#Operation=CreateJob&Action=CreateJob", {
      params: { ...params, APIVersion },
      auth: { AWSAccessKeyId, SignatureMethod, SignatureVersion, Timestamp, Signature },
      ...options,
    });
    return {
      JobId: asString(root?.JobId),
      JobType: asJobType(root?.JobType),
      Signature: asString(root?.Signature),
      SignatureFileContents: asString(root?.SignatureFileContents),
      WarningMessage: asString(root?.WarningMessage),
      ArtifactList: readArtifacts(root?.ArtifactList),
    };
  }

  /** Initiates the scheduling of an upload or download over GET. */
  async createJobQuery(input: CreateJobInput, options?: RequestOptions): Promise<CreateJobOutput> {
    const { AWSAccessKeyId, SignatureMethod, SignatureVersion, Timestamp, Signature, APIVersion, ...params } = input;
    const root = await this.request("GET", "GET_CreateJob", "/#Operation=CreateJob&Action=CreateJob", {
      params: { ...params, APIVersion },
      auth: { AWSAccessKeyId, SignatureMethod, SignatureVersion, Timestamp, Signature },
      ...options,
    });
    return {
      JobId: asString(root?.JobId),
      JobType: asJobType(root?.JobType),
      Signature: asString(root?.Signature),
      SignatureFileContents: asString(root?.SignatureFileContents),
      WarningMessage: asString(root?.WarningMessage),
      ArtifactList: readArtifacts(root?.ArtifactList),
    };
  }

  /** Generates a pre-paid shipping label over POST. */
  async getShippingLabel(
    input: GetShippingLabelInput,
    options?: RequestOptions
  ): Promise<GetShippingLabelOutput> {
    const { AWSAccessKeyId, SignatureMethod, SignatureVersion, Timestamp, Signature, APIVersion, ...params } = input;
    const root = await this.request(
      "POST",
      "POST_GetShippingLabel",
      "/#Operation=GetShippingLabel&Action=GetShippingLabel",
      {
        params: { ...params, APIVersion },
        auth: { AWSAccessKeyId, SignatureMethod, SignatureVersion, Timestamp, Signature },
        ...options,
      }
    );
    return { ShippingLabelURL: asString(root?.ShippingLabelURL), Warning: asString(root?.Warning) };
  }

  /** Generates a pre-paid shipping label over GET. */
  async getShippingLabelQuery(
    input: GetShippingLabelInput,
    options?: RequestOptions
  ): Promise<GetShippingLabelOutput> {
    const { AWSAccessKeyId, SignatureMethod, SignatureVersion, Timestamp, Signature, APIVersion, ...params } = input;
    const root = await this.request(
      "GET",
      "GET_GetShippingLabel",
      "/#Operation=GetShippingLabel&Action=GetShippingLabel",
      {
        params: { ...params, APIVersion },
        auth: { AWSAccessKeyId, SignatureMethod, SignatureVersion, Timestamp, Signature },
        ...options,
      }
    );
    return { ShippingLabelURL: asString(root?.ShippingLabelURL), Warning: asString(root?.Warning) };
  }

  /** Returns information about a job over POST. */
  async getStatus(input: GetStatusInput, options?: RequestOptions): Promise<GetStatusOutput> {
    const { AWSAccessKeyId, SignatureMethod, SignatureVersion, Timestamp, Signature, APIVersion, JobId } = input;
    const root = await this.request("POST", "POST_GetStatus", "/#Operation=GetStatus&Action=GetStatus", {
      params: { JobId, APIVersion },
      auth: { AWSAccessKeyId, SignatureMethod, SignatureVersion, Timestamp, Signature },
      ...options,
    });
    return {
      JobId: asString(root?.JobId),
      JobType: asJobType(root?.JobType),
      LocationCode: asString(root?.LocationCode),
      LocationMessage: asString(root?.LocationMessage),
      ProgressCode: asString(root?.ProgressCode),
      ProgressMessage: asString(root?.ProgressMessage),
      Carrier: asString(root?.Carrier),
      TrackingNumber: asString(root?.TrackingNumber),
      LogBucket: asString(root?.LogBucket),
      LogKey: asString(root?.LogKey),
      ErrorCount: asNumber(root?.ErrorCount),
      Signature: asString(root?.Signature),
      SignatureFileContents: asString(root?.SignatureFileContents),
      CurrentManifest: asString(root?.CurrentManifest),
      CreationDate: asString(root?.CreationDate),
      ArtifactList: readArtifacts(root?.ArtifactList),
    };
  }

  /** Returns information about a job over GET. */
  async getStatusQuery(input: GetStatusInput, options?: RequestOptions): Promise<GetStatusOutput> {
    const { AWSAccessKeyId, SignatureMethod, SignatureVersion, Timestamp, Signature, APIVersion, JobId } = input;
    const root = await this.request("GET", "GET_GetStatus", "/#Operation=GetStatus&Action=GetStatus", {
      params: { JobId, APIVersion },
      auth: { AWSAccessKeyId, SignatureMethod, SignatureVersion, Timestamp, Signature },
      ...options,
    });
    return {
      JobId: asString(root?.JobId),
      JobType: asJobType(root?.JobType),
      LocationCode: asString(root?.LocationCode),
      LocationMessage: asString(root?.LocationMessage),
      ProgressCode: asString(root?.ProgressCode),
      ProgressMessage: asString(root?.ProgressMessage),
      Carrier: asString(root?.Carrier),
      TrackingNumber: asString(root?.TrackingNumber),
      LogBucket: asString(root?.LogBucket),
      LogKey: asString(root?.LogKey),
      ErrorCount: asNumber(root?.ErrorCount),
      Signature: asString(root?.Signature),
      SignatureFileContents: asString(root?.SignatureFileContents),
      CurrentManifest: asString(root?.CurrentManifest),
      CreationDate: asString(root?.CreationDate),
      ArtifactList: readArtifacts(root?.ArtifactList),
    };
  }

  /** Lists the requester's jobs over POST, newest first. */
  async listJobs(input: ListJobsInput = {}, options?: RequestOptions): Promise<ListJobsOutput> {
    const { AWSAccessKeyId, SignatureMethod, SignatureVersion, Timestamp, Signature, APIVersion, MaxJobs, Marker } = input;
    const root = await this.request("POST", "POST_ListJobs", "/#Operation=ListJobs&Action=ListJobs", {
      params: { MaxJobs, Marker, APIVersion },
      auth: { AWSAccessKeyId, SignatureMethod, SignatureVersion, Timestamp, Signature },
      ...options,
    });
    return { Jobs: readJobs(root?.Jobs), IsTruncated: asBoolean(root?.IsTruncated) };
  }

  /** Lists the requester's jobs over GET. */
  async listJobsQuery(input: ListJobsInput = {}, options?: RequestOptions): Promise<ListJobsOutput> {
    const { AWSAccessKeyId, SignatureMethod, SignatureVersion, Timestamp, Signature, APIVersion, MaxJobs, Marker } = input;
    const root = await this.request("GET", "GET_ListJobs", "/#Operation=ListJobs&Action=ListJobs", {
      params: { MaxJobs, Marker, APIVersion },
      auth: { AWSAccessKeyId, SignatureMethod, SignatureVersion, Timestamp, Signature },
      ...options,
    });
    return { Jobs: readJobs(root?.Jobs), IsTruncated: asBoolean(root?.IsTruncated) };
  }

  /** Replaces the manifest of an existing job over POST. */
  async updateJob(input: UpdateJobInput, options?: RequestOptions): Promise<UpdateJobOutput> {
    const { AWSAccessKeyId, SignatureMethod, SignatureVersion, Timestamp, Signature, APIVersion, ...params } = input;
    const root = await this.request("POST", "POST_UpdateJob", "/#Operation=UpdateJob&Action=UpdateJob", {
      params: { ...params, APIVersion },
      auth: { AWSAccessKeyId, SignatureMethod, SignatureVersion, Timestamp, Signature },
      ...options,
    });
    return {
      Success: asBoolean(root?.Success),
      WarningMessage: asString(root?.WarningMessage),
      ArtifactList: readArtifacts(root?.ArtifactList),
    };
  }

  /** Replaces the manifest of an existing job over GET. */
  async updateJobQuery(input: UpdateJobInput, options?: RequestOptions): Promise<UpdateJobOutput> {
    const { AWSAccessKeyId, SignatureMethod, SignatureVersion, Timestamp, Signature, APIVersion, ...params } = input;
    const root = await this.request("GET", "GET_UpdateJob", "/#Operation=UpdateJob&Action=UpdateJob", {
      params: { ...params, APIVersion },
      auth: { AWSAccessKeyId, SignatureMethod, SignatureVersion, Timestamp, Signature },
      ...options,
    });
    return {
      Success: asBoolean(root?.Success),
      WarningMessage: asString(root?.WarningMessage),
      ArtifactList: readArtifacts(root?.ArtifactList),
    };
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ImportExportClientConfig = {}): ImportExportClient {
  return new ImportExportClient(config);
}
