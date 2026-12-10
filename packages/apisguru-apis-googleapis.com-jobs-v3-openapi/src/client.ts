/**
 * Zero-dependency TypeScript SDK for the Cloud Talent Solution API (Google Jobs v3).
 * Transport uses pure Web Standards only: fetch, URL, Headers and AbortController.
 */

/** Arbitrary JSON object shape used for OpenAPI payloads that are not fully modelled. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Represents an amount of money with its currency type. */
export interface Money {
  currencyCode?: string;
  nanos?: number;
  units?: string;
  [key: string]: unknown;
}

/** An object that represents a latitude/longitude pair. */
export interface LatLng {
  latitude?: number;
  longitude?: number;
  [key: string]: unknown;
}

/** Represents a postal address. */
export interface PostalAddress {
  addressLines?: string[];
  administrativeArea?: string;
  languageCode?: string;
  locality?: string;
  organization?: string;
  postalCode?: string;
  recipients?: string[];
  regionCode?: string;
  revision?: number;
  sortingCode?: string;
  sublocality?: string;
  [key: string]: unknown;
}

/** Represents a time of day. */
export interface TimeOfDay {
  hours?: number;
  minutes?: number;
  nanos?: number;
  seconds?: number;
  [key: string]: unknown;
}

/** A resource that represents a location with full geographic information. */
export interface Location {
  latLng?: LatLng;
  locationType?: string;
  postalAddress?: PostalAddress;
  radiusInMiles?: number;
  [key: string]: unknown;
}

/** Additional information returned to the client, such as debugging information. */
export interface ResponseMetadata {
  requestId?: string;
  [key: string]: unknown;
}

/** Application related details of a job posting. */
export interface ApplicationInfo {
  emails?: string[];
  instruction?: string;
  uris?: string[];
  [key: string]: unknown;
}

/** Custom attribute values that are either filterable or non-filterable. */
export interface CustomAttribute {
  filterable?: boolean;
  longValues?: string[];
  stringValues?: string[];
  [key: string]: unknown;
}

/** One component of a compensation package. */
export interface CompensationEntry {
  amount?: Money;
  description?: string;
  expectedUnitsPerYear?: number;
  range?: CompensationRange;
  type?: string;
  unit?: string;
  [key: string]: unknown;
}

/** Compensation range. */
export interface CompensationRange {
  maxCompensation?: Money;
  minCompensation?: Money;
  [key: string]: unknown;
}

/** Job compensation details. */
export interface CompensationInfo {
  annualizedBaseCompensationRange?: CompensationRange;
  annualizedTotalCompensationRange?: CompensationRange;
  entries?: CompensationEntry[];
  [key: string]: unknown;
}

/** Input only. Options for job processing. */
export interface ProcessingOptions {
  disableStreetAddressResolution?: boolean;
  htmlSanitization?: string;
  [key: string]: unknown;
}

/** Derived details about the job posting. */
export interface JobDerivedInfo {
  jobCategories?: string[];
  locations?: Location[];
  [key: string]: unknown;
}

/** A Job resource represents a job posting. */
export interface Job {
  addresses?: string[];
  applicationInfo?: ApplicationInfo;
  companyDisplayName?: string;
  companyName?: string;
  compensationInfo?: CompensationInfo;
  customAttributes?: Record<string, CustomAttribute>;
  degreeTypes?: string[];
  department?: string;
  derivedInfo?: JobDerivedInfo;
  description?: string;
  employmentTypes?: string[];
  incentives?: string;
  jobBenefits?: string[];
  jobEndTime?: string;
  jobLevel?: string;
  jobStartTime?: string;
  languageCode?: string;
  name?: string;
  postingCreateTime?: string;
  postingExpireTime?: string;
  postingPublishTime?: string;
  postingRegion?: string;
  postingUpdateTime?: string;
  processingOptions?: ProcessingOptions;
  promotionValue?: number;
  qualifications?: string;
  requisitionId?: string;
  responsibilities?: string;
  title?: string;
  visibility?: string;
  [key: string]: unknown;
}

/** Derived details about a company. */
export interface CompanyDerivedInfo {
  headquartersLocation?: Location;
  [key: string]: unknown;
}

/** A Company resource represents a company in the service. */
export interface Company {
  careerSiteUri?: string;
  derivedInfo?: CompanyDerivedInfo;
  displayName?: string;
  eeoText?: string;
  externalId?: string;
  headquartersAddress?: string;
  hiringAgency?: boolean;
  imageUri?: string;
  keywordSearchableJobCustomAttributes?: string[];
  name?: string;
  size?: string;
  suspended?: boolean;
  websiteUri?: string;
  [key: string]: unknown;
}

/** An event issued when a job seeker interacts with the application. */
export interface JobEvent {
  jobs?: string[];
  type?: string;
  [key: string]: unknown;
}

/** An event issued when an end user interacts with the application. */
export interface ClientEvent {
  createTime?: string;
  eventId?: string;
  extraInfo?: Record<string, string>;
  jobEvent?: JobEvent;
  parentEventId?: string;
  requestId?: string;
  [key: string]: unknown;
}

/** Resource that represents completion results. */
export interface CompletionResult {
  imageUri?: string;
  suggestion?: string;
  type?: string;
  [key: string]: unknown;
}

/** Response of the auto-complete query. */
export interface CompleteQueryResponse {
  completionResults?: CompletionResult[];
  metadata?: ResponseMetadata;
  [key: string]: unknown;
}

/** The List companies response object. */
export interface ListCompaniesResponse {
  companies?: Company[];
  metadata?: ResponseMetadata;
  nextPageToken?: string;
  [key: string]: unknown;
}

/** List jobs response. */
export interface ListJobsResponse {
  jobs?: Job[];
  metadata?: ResponseMetadata;
  nextPageToken?: string;
  [key: string]: unknown;
}

/** Job entry with metadata inside SearchJobsResponse. */
export interface MatchingJob {
  commuteInfo?: JsonObject;
  job?: Job;
  jobSummary?: string;
  jobTitleSnippet?: string;
  searchTextSnippet?: string;
  [key: string]: unknown;
}

/** Result of a histogram call. */
export interface HistogramResult {
  searchType?: string;
  values?: Record<string, number>;
  [key: string]: unknown;
}

/** Histogram results that match the requested facets. */
export interface HistogramResults {
  compensationHistogramResults?: JsonObject[];
  customAttributeHistogramResults?: JsonObject[];
  simpleHistogramResults?: HistogramResult[];
  [key: string]: unknown;
}

/** Spell check result. */
export interface SpellingCorrection {
  corrected?: boolean;
  correctedText?: string;
  [key: string]: unknown;
}

/** Response for the search jobs method. */
export interface SearchJobsResponse {
  broadenedQueryJobsCount?: number;
  estimatedTotalSize?: number;
  histogramResults?: HistogramResults;
  locationFilters?: Location[];
  matchingJobs?: MatchingJob[];
  metadata?: ResponseMetadata;
  nextPageToken?: string;
  spellCorrection?: SpellingCorrection;
  totalSize?: number;
  [key: string]: unknown;
}

/** Device information collected from the job seeker. */
export interface DeviceInfo {
  deviceType?: string;
  id?: string;
  [key: string]: unknown;
}

/** Meta information related to the job searcher or entity conducting the search. */
export interface RequestMetadata {
  deviceInfo?: DeviceInfo;
  domain?: string;
  sessionId?: string;
  userId?: string;
  [key: string]: unknown;
}

/** Geographic region of the search. */
export interface LocationFilter {
  address?: string;
  distanceInMiles?: number;
  latLng?: LatLng;
  regionCode?: string;
  telecommutePreference?: string;
  [key: string]: unknown;
}

/** Message representing a period of time between two timestamps. */
export interface TimestampRange {
  endTime?: string;
  startTime?: string;
  [key: string]: unknown;
}

/** The query required to perform a search query. */
export interface JobQuery {
  commuteFilter?: JsonObject;
  companyDisplayNames?: string[];
  companyNames?: string[];
  compensationFilter?: JsonObject;
  customAttributeFilter?: string;
  disableSpellCheck?: boolean;
  employmentTypes?: string[];
  jobCategories?: string[];
  languageCodes?: string[];
  locationFilters?: LocationFilter[];
  publishTimeRange?: TimestampRange;
  query?: string;
  queryLanguageCode?: string;
  [key: string]: unknown;
}

/** Histogram facets to be specified in SearchJobsRequest. */
export interface HistogramFacets {
  compensationHistogramFacets?: JsonObject[];
  customAttributeHistogramFacets?: JsonObject[];
  simpleHistogramFacets?: string[];
  [key: string]: unknown;
}

/** The Request body of the SearchJobs call. */
export interface SearchJobsRequest {
  disableKeywordMatch?: boolean;
  diversificationLevel?: string;
  enableBroadening?: boolean;
  histogramFacets?: HistogramFacets;
  jobQuery?: JobQuery;
  jobView?: string;
  offset?: number;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
  requestMetadata?: RequestMetadata;
  requirePreciseResultSize?: boolean;
  searchMode?: string;
  [key: string]: unknown;
}

/** Input only. Update job request. */
export interface UpdateJobRequest {
  job?: Job;
  updateMask?: string;
  [key: string]: unknown;
}

/** Input only. Create job request. */
export interface CreateJobRequest {
  job?: Job;
  [key: string]: unknown;
}

/** Input only. The Request of the CreateCompany method. */
export interface CreateCompanyRequest {
  company?: Company;
  updateMask?: string;
  [key: string]: unknown;
}

/** The report event request. */
export interface CreateClientEventRequest {
  clientEvent?: ClientEvent;
  [key: string]: unknown;
}

/** Input only. Batch delete jobs request. */
export interface BatchDeleteJobsRequest {
  filter?: string;
  [key: string]: unknown;
}

/** A generic empty message. */
export interface Empty {
  [key: string]: unknown;
}

/** Google API system parameters accepted by every operation. */
export interface GlobalQueryParams {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

/** Query parameters of `GET /v3/{name}:complete`. */
export interface CompleteQueryParams extends GlobalQueryParams {
  companyName?: string;
  languageCode?: string;
  languageCodes?: string[];
  pageSize?: number;
  query: string;
  scope?: "COMPLETION_SCOPE_UNSPECIFIED" | "TENANT" | "PUBLIC";
  type?: "COMPLETION_TYPE_UNSPECIFIED" | "JOB_TITLE" | "COMPANY_NAME" | "COMBINED";
}

/** Query parameters of `GET /v3/{parent}/companies`. */
export interface ListCompaniesParams extends GlobalQueryParams {
  pageSize?: number;
  pageToken?: string;
  requireOpenJobs?: boolean;
}

/** Query parameters of `GET /v3/{parent}/jobs`. */
export interface ListJobsParams extends GlobalQueryParams {
  filter?: string;
  jobView?: "JOB_VIEW_UNSPECIFIED" | "JOB_VIEW_ID_ONLY" | "JOB_VIEW_MINIMAL" | "JOB_VIEW_SMALL" | "JOB_VIEW_FULL";
  pageSize?: number;
  pageToken?: string;
}

/** One OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  method: string;
  path: string;
  operationId: string;
}

/** Full manifest of OpenAPI operations implemented by this SDK. */
export const SDK_ENDPOINTS: SdkEndpoint[] = [
  { method: "DELETE", path: "/v3/{name}", operationId: "jobs.projects.jobs.delete" },
  { method: "GET", path: "/v3/{name}", operationId: "jobs.projects.jobs.get" },
  { method: "PATCH", path: "/v3/{name}", operationId: "jobs.projects.jobs.patch" },
  { method: "GET", path: "/v3/{name}:complete", operationId: "jobs.projects.complete" },
  { method: "POST", path: "/v3/{parent}/clientEvents", operationId: "jobs.projects.clientEvents.create" },
  { method: "GET", path: "/v3/{parent}/companies", operationId: "jobs.projects.companies.list" },
  { method: "POST", path: "/v3/{parent}/companies", operationId: "jobs.projects.companies.create" },
  { method: "GET", path: "/v3/{parent}/jobs", operationId: "jobs.projects.jobs.list" },
  { method: "POST", path: "/v3/{parent}/jobs", operationId: "jobs.projects.jobs.create" },
  { method: "POST", path: "/v3/{parent}/jobs:batchDelete", operationId: "jobs.projects.jobs.batchDelete" },
  { method: "POST", path: "/v3/{parent}/jobs:search", operationId: "jobs.projects.jobs.search" },
  { method: "POST", path: "/v3/{parent}/jobs:searchForAlert", operationId: "jobs.projects.jobs.searchForAlert" },
];

/** Default API origin taken from the OpenAPI server definition. */
export const DEFAULT_BASE_URL = "https://jobs.googleapis.com";

/** Per-call options shared by every SDK method. */
export interface CallOptions {
  /** Extra headers merged over the client defaults. */
  headers?: Record<string, string>;
  /** Signal that aborts the underlying request. */
  signal?: AbortSignal;
  /** Global Google API system parameters appended to the query string. */
  params?: GlobalQueryParams;
}

/** Configuration for {@link JobsClient}. */
export interface JobsClientConfig {
  baseUrl?: string;
  accessToken?: string;
  apiKey?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
}

/** Error payload returned by the Cloud Talent Solution API. */
export interface ServiceError {
  error?: {
    code?: number;
    message?: string;
    status?: string;
    details?: unknown[];
  };
}

/** Error thrown for non-successful HTTP responses and transport failures. */
export class JobsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "JobsApiError";
    this.status = status;
    this.body = body;
  }
}

/** Query parameter values accepted by the SDK. */
export type QueryValue = string | number | boolean | string[] | undefined;

interface SendOptions {
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  call?: CallOptions;
}

function sanitizeHeader(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new JobsApiError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function isRetryable(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryAfter(value: string | null, fallbackMs: number): number {
  if (!value) return fallbackMs;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds * 1000, 2000);
  return fallbackMs;
}

function encodePathValue(value: string): string {
  if (value.length === 0) {
    throw new JobsApiError("Empty path parameter", 0, undefined);
  }
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new JobsApiError("Path traversal segment rejected", 0, undefined);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function fillPath(template: string, params?: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params?.[name];
    if (value === undefined) {
      throw new JobsApiError(`Missing path parameter: ${name}`, 0, undefined);
    }
    return encodePathValue(value);
  });
}

function appendQueryValue(url: URL, key: string, value: QueryValue): void {
  if (value === undefined) return;
  if (Array.isArray(value)) {
    for (const item of value) url.searchParams.append(key, item);
    return;
  }
  url.searchParams.set(key, String(value));
}

/**
 * Client for the Cloud Talent Solution API v3.
 * Every OpenAPI operation is exposed as a typed method.
 */
export class JobsClient {
  private readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: JobsClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.accessToken = config.accessToken;
    this.apiKey = config.apiKey;
    this.headers = config.headers ?? {};
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
  }

  /** Deletes the specified job. `DELETE /v3/{name}` */
  async deleteJob(name: string, call?: CallOptions): Promise<Empty> {
    return this.send<Empty>("DELETE", "/v3/{name}", { pathParams: { name }, query: call?.params, call });
  }

  /** Retrieves the specified job. `GET /v3/{name}` */
  async getJob(name: string, call?: CallOptions): Promise<Job> {
    return this.send<Job>("GET", "/v3/{name}", { pathParams: { name }, query: call?.params, call });
  }

  /** Updates the specified job. `PATCH /v3/{name}` */
  async patchJob(name: string, body: UpdateJobRequest, call?: CallOptions): Promise<Job> {
    return this.send<Job>("PATCH", "/v3/{name}", { pathParams: { name }, query: call?.params, body, call });
  }

  /** Completes the specified prefix with keyword suggestions. `GET /v3/{name}:complete` */
  async completeQuery(name: string, params: CompleteQueryParams, call?: CallOptions): Promise<CompleteQueryResponse> {
    return this.send<CompleteQueryResponse>("GET", "/v3/{name}:complete", {
      pathParams: { name },
      query: { ...params },
      call,
    });
  }

  /** Reports an event issued by an end user. `POST /v3/{parent}/clientEvents` */
  async createClientEvent(parent: string, body: CreateClientEventRequest, call?: CallOptions): Promise<ClientEvent> {
    return this.send<ClientEvent>("POST", "/v3/{parent}/clientEvents", {
      pathParams: { parent },
      query: call?.params,
      body,
      call,
    });
  }

  /** Lists all companies associated with the service account. `GET /v3/{parent}/companies` */
  async listCompanies(
    parent: string,
    params: ListCompaniesParams = {},
    call?: CallOptions
  ): Promise<ListCompaniesResponse> {
    return this.send<ListCompaniesResponse>("GET", "/v3/{parent}/companies", {
      pathParams: { parent },
      query: { ...params, ...call?.params },
      call,
    });
  }

  /** Creates a new company entity. `POST /v3/{parent}/companies` */
  async createCompany(parent: string, body: CreateCompanyRequest, call?: CallOptions): Promise<Company> {
    return this.send<Company>("POST", "/v3/{parent}/companies", {
      pathParams: { parent },
      query: call?.params,
      body,
      call,
    });
  }

  /** Lists jobs by filter. `GET /v3/{parent}/jobs` */
  async listJobs(parent: string, params: ListJobsParams = {}, call?: CallOptions): Promise<ListJobsResponse> {
    return this.send<ListJobsResponse>("GET", "/v3/{parent}/jobs", {
      pathParams: { parent },
      query: { ...params, ...call?.params },
      call,
    });
  }

  /** Creates a new job. `POST /v3/{parent}/jobs` */
  async createJob(parent: string, body: CreateJobRequest, call?: CallOptions): Promise<Job> {
    return this.send<Job>("POST", "/v3/{parent}/jobs", {
      pathParams: { parent },
      query: call?.params,
      body,
      call,
    });
  }

  /** Deletes a list of jobs by filter. `POST /v3/{parent}/jobs:batchDelete` */
  async batchDeleteJobs(parent: string, body: BatchDeleteJobsRequest, call?: CallOptions): Promise<Empty> {
    return this.send<Empty>("POST", "/v3/{parent}/jobs:batchDelete", {
      pathParams: { parent },
      query: call?.params,
      body,
      call,
    });
  }

  /** Searches for jobs using the provided SearchJobsRequest. `POST /v3/{parent}/jobs:search` */
  async searchJobs(parent: string, body: SearchJobsRequest, call?: CallOptions): Promise<SearchJobsResponse> {
    return this.send<SearchJobsResponse>("POST", "/v3/{parent}/jobs:search", {
      pathParams: { parent },
      query: call?.params,
      body,
      call,
    });
  }

  /** Searches for jobs targeting passive job seekers. `POST /v3/{parent}/jobs:searchForAlert` */
  async searchJobsForAlert(parent: string, body: SearchJobsRequest, call?: CallOptions): Promise<SearchJobsResponse> {
    return this.send<SearchJobsResponse>("POST", "/v3/{parent}/jobs:searchForAlert", {
      pathParams: { parent },
      query: call?.params,
      body,
      call,
    });
  }

  private buildUrl(template: string, pathParams?: Record<string, string>, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new JobsApiError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
    }
    const path = fillPath(template, pathParams);
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${path}`);
    if (url.origin !== base.origin) {
      throw new JobsApiError("URL origin mismatch (SSRF blocked)", 0, undefined);
    }
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        appendQueryValue(url, key, value);
      }
    }
    if (this.apiKey !== undefined && !url.searchParams.has("key")) {
      url.searchParams.set("key", this.apiKey);
    }
    return url;
  }

  private buildHeaders(call?: CallOptions, hasBody = false): Headers {
    const headers = new Headers();
    headers.set("Accept", "application/json");
    for (const [name, value] of Object.entries(this.headers)) {
      headers.set(name, sanitizeHeader(name, value));
    }
    for (const [name, value] of Object.entries(call?.headers ?? {})) {
      headers.set(name, sanitizeHeader(name, value));
    }
    if (this.accessToken !== undefined) {
      headers.set("Authorization", sanitizeHeader("Authorization", `Bearer ${this.accessToken}`));
    }
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private async send<T>(method: string, template: string, options: SendOptions = {}): Promise<T> {
    const url = this.buildUrl(template, options.pathParams, options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);

    for (let attempt = 0; ; attempt++) {
      const headers = this.buildHeaders(options.call, payload !== undefined);
      const controller = options.call?.signal ? undefined : new AbortController();
      const timer = controller ? setTimeout(() => controller.abort(), this.timeoutMs) : undefined;
      const signal = options.call?.signal ?? controller?.signal;

      try {
        const response = await this.fetchImpl(url.toString(), { method, headers, body: payload, signal });
        if (timer !== undefined) clearTimeout(timer);
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new JobsApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (isRetryable(response.status) && attempt < this.maxRetries) {
          const backoff = this.baseDelayMs * (attempt + 1);
          await delay(parseRetryAfter(response.headers.get("Retry-After"), backoff));
          continue;
        }
        throw new JobsApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        if (timer !== undefined) clearTimeout(timer);
        if (error instanceof JobsApiError && error.status >= 400 && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      }
    }
  }
}

/**
 * System parameters are plain query-string entries, so this merged declaration
 * adds the index signature the generic transport layer relies on.
 */
export interface GlobalQueryParams {
  [key: string]: QueryValue;
}
