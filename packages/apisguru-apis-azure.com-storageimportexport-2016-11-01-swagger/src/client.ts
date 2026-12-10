/**
 * Zero-dependency TypeScript SDK for the Azure Storage Import/Export Resource
 * Provider (`apisguru-apis-azure.com-storageimportexport-2016-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.ImportExport/locations", operationId: "Locations_List" },
  {
    method: "GET",
    path: "/providers/Microsoft.ImportExport/locations/{locationName}",
    operationId: "Locations_Get",
  },
  { method: "GET", path: "/providers/Microsoft.ImportExport/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ImportExport/jobs",
    operationId: "Jobs_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ImportExport/jobs",
    operationId: "Jobs_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ImportExport/jobs/{jobName}",
    operationId: "Jobs_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ImportExport/jobs/{jobName}",
    operationId: "Jobs_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ImportExport/jobs/{jobName}",
    operationId: "Jobs_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ImportExport/jobs/{jobName}",
    operationId: "Jobs_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ImportExport/jobs/{jobName}/listBitLockerKeys",
    operationId: "BitLockerKeys_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Flat record of arbitrary JSON properties returned by the service. */
export type JsonRecord = Record<string, unknown>;

/** BitLocker recovery key or password for one drive. */
export interface DriveBitLockerKey {
  readonly bitLockerKey?: string;
  readonly driveId?: string;
}

/** GetBitLockerKeys response payload. */
export interface GetBitLockerKeysResponse {
  readonly value?: readonly DriveBitLockerKey[];
}

/** Provides information about the status of one drive in a job. */
export interface DriveStatus {
  readonly bitLockerKey?: string;
  readonly bytesSucceeded?: number;
  readonly copyStatus?: string;
  readonly driveHeaderHash?: string;
  readonly driveId?: string;
  readonly errorLogUri?: string;
  readonly manifestFile?: string;
  readonly manifestHash?: string;
  readonly manifestUri?: string;
  readonly percentComplete?: number;
  readonly state?: string;
  readonly verboseLogUri?: string;
}

/** Package shipped between the customer and the Microsoft data center. */
export interface PackageInformation {
  readonly carrierName: string;
  readonly trackingNumber: string;
  readonly driveCount: number;
  readonly shipDate: string;
}

/** Return address information for a job. */
export interface ReturnAddress {
  readonly recipientName: string;
  readonly streetAddress1: string;
  readonly streetAddress2?: string;
  readonly city: string;
  readonly stateOrProvince?: string;
  readonly postalCode: string;
  readonly countryOrRegion: string;
  readonly phone: string;
  readonly email: string;
}

/** Return carrier and the customer's account with that carrier. */
export interface ReturnShipping {
  readonly carrierName: string;
  readonly carrierAccountNumber: string;
}

/** Microsoft data-center address the drives are shipped to. */
export interface ShippingInformation {
  readonly recipientName: string;
  readonly streetAddress1: string;
  readonly streetAddress2?: string;
  readonly city: string;
  readonly stateOrProvince: string;
  readonly postalCode: string;
  readonly countryOrRegion: string;
  readonly phone?: string;
}

/** Blob selection for an export job. */
export interface ExportOptions {
  readonly blobList?: {
    readonly blobPath?: readonly string[];
    readonly blobPathPrefix?: readonly string[];
  };
  readonly blobListblobPath?: string;
}

/** Job properties returned by the service. */
export interface JobDetails {
  readonly backupDriveManifest?: boolean;
  readonly cancelRequested?: boolean;
  readonly deliveryPackage?: PackageInformation;
  readonly diagnosticsPath?: string;
  readonly driveList?: readonly DriveStatus[];
  readonly export?: ExportOptions;
  readonly incompleteBlobListUri?: string;
  readonly jobType?: string;
  readonly logLevel?: string;
  readonly percentComplete?: number;
  readonly provisioningState?: string;
  readonly returnAddress?: ReturnAddress;
  readonly returnPackage?: PackageInformation;
  readonly returnShipping?: ReturnShipping;
  readonly shippingInformation?: ShippingInformation;
  readonly state?: string;
  readonly storageAccountId?: string;
}

/** Contains the job information. */
export interface JobResponse {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: JobDetails;
  readonly tags?: JsonRecord;
  readonly type?: string;
}

/** List jobs response. */
export interface ListJobsResponse {
  readonly nextLink?: string;
  readonly value?: readonly JobResponse[];
}

/** Display properties of one supported operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One operation supported by the Import/Export RP. */
export interface Operation {
  readonly name: string;
  readonly display: OperationDisplay;
}

/** List operations response. */
export interface ListOperationsResponse {
  readonly value?: readonly Operation[];
}

/** Address and capabilities of one Azure data-center location. */
export interface LocationProperties {
  readonly alternateLocations?: readonly string[];
  readonly city?: string;
  readonly countryOrRegion?: string;
  readonly phone?: string;
  readonly postalCode?: string;
  readonly recipientName?: string;
  readonly stateOrProvince?: string;
  readonly streetAddress1?: string;
  readonly streetAddress2?: string;
  readonly supportedCarriers?: readonly string[];
}

/** Provides information about an Azure data-center location. */
export interface Location {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: LocationProperties;
  readonly type?: string;
}

/** Locations response. */
export interface LocationsResponse {
  readonly value?: readonly Location[];
}

/** One nested error detail. */
export interface ErrorDetail {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Describes the error information returned by the service. */
export interface ErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly ErrorDetail[];
  readonly innererror?: JsonRecord;
}

/** Response when errors occurred. */
export interface ErrorResponse {
  readonly error?: ErrorBody;
}

/** Job properties accepted when creating a job. */
export interface PutJobDetails {
  readonly backupDriveManifest?: boolean;
  readonly cancelRequested?: boolean;
  readonly deliveryPackage?: PackageInformation;
  readonly diagnosticsPath?: string;
  readonly driveList?: readonly DriveStatus[];
  readonly export?: ExportOptions;
  readonly jobType?: string;
  readonly logLevel?: string;
  readonly returnAddress?: ReturnAddress;
  readonly returnPackage?: PackageInformation;
  readonly returnShipping?: ReturnShipping;
  readonly shippingInformation?: ShippingInformation;
  readonly storageAccountId?: string;
}

/** Put Job parameters. */
export interface PutJobParameters {
  readonly location?: string;
  readonly properties?: PutJobDetails;
  readonly tags?: JsonRecord;
}

/** Job properties that can be patched. */
export interface UpdateJobDetails {
  readonly backupDriveManifest?: boolean;
  readonly cancelRequested?: boolean;
  readonly deliveryPackage?: PackageInformation;
  readonly driveList?: readonly DriveStatus[];
  readonly logLevel?: string;
  readonly returnAddress?: ReturnAddress;
  readonly returnShipping?: ReturnShipping;
  readonly state?: string;
}

/** Update Job parameters. */
export interface UpdateJobParameters {
  readonly properties?: UpdateJobDetails;
  readonly tags?: JsonRecord;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Common client-level query/header options (`api-version`, `Accept-Language`). */
export interface ClientQueryOptions {
  apiVersion?: string;
  acceptLanguage?: string;
}

/** Options accepted by `Locations_List` and `Operations_List`. */
export interface ListParams extends ClientQueryOptions {}

/** Options accepted by `Locations_Get`. */
export interface LocationsGetParams extends ClientQueryOptions {
  locationName: string;
}

/** Options accepted by `Jobs_ListBySubscription`. */
export interface JobsListBySubscriptionParams extends ClientQueryOptions {
  subscriptionId: string;
  top?: number;
  filter?: string;
}

/** Options accepted by `Jobs_ListByResourceGroup`. */
export interface JobsListByResourceGroupParams extends JobsListBySubscriptionParams {
  resourceGroupName: string;
}

/** Options accepted by the per-job operations. */
export interface JobParams extends ClientQueryOptions {
  subscriptionId: string;
  resourceGroupName: string;
  jobName: string;
}

/** Options accepted by `Jobs_Create`. */
export interface JobsCreateParams extends JobParams {
  body: PutJobParameters;
  clientTenantId?: string;
}

/** Options accepted by `Jobs_Update`. */
export interface JobsUpdateParams extends JobParams {
  body: UpdateJobParameters;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2016-11-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Storage Import/Export Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const locations = await client.locationsList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.ImportExport/locations` — list supported locations. */
  async locationsList(params: ListParams = {}, options: RequestOptions = {}): Promise<LocationsResponse> {
    return this.request<LocationsResponse>(
      "GET",
      "/providers/Microsoft.ImportExport/locations",
      this.commonQuery(params),
      this.commonHeaders(params),
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.ImportExport/locations/{locationName}` — one location. */
  async locationsGet(params: LocationsGetParams, options: RequestOptions = {}): Promise<Location> {
    return this.request<Location>(
      "GET",
      `/providers/Microsoft.ImportExport/locations/${encodeSegment(params.locationName, "locationName")}`,
      this.commonQuery(params),
      this.commonHeaders(params),
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.ImportExport/operations` — supported operations. */
  async operationsList(
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(
      "GET",
      "/providers/Microsoft.ImportExport/operations",
      this.commonQuery(params),
      this.commonHeaders(params),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ImportExport/jobs`. */
  async jobsListBySubscription(
    params: JobsListBySubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ListJobsResponse> {
    return this.request<ListJobsResponse>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.ImportExport/jobs",
      this.jobsQuery(params),
      this.commonHeaders(params),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ImportExport/jobs`. */
  async jobsListByResourceGroup(
    params: JobsListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ListJobsResponse> {
    return this.request<ListJobsResponse>(
      "GET",
      this.collectionPath(params),
      this.jobsQuery(params),
      this.commonHeaders(params),
      undefined,
      options
    );
  }

  /** `GET .../jobs/{jobName}` — get one job. */
  async jobsGet(params: JobParams, options: RequestOptions = {}): Promise<JobResponse> {
    return this.request<JobResponse>(
      "GET",
      this.jobPath(params),
      this.commonQuery(params),
      this.commonHeaders(params),
      undefined,
      options
    );
  }

  /** `PUT .../jobs/{jobName}` — create or update a job. */
  async jobsCreate(params: JobsCreateParams, options: RequestOptions = {}): Promise<JobResponse> {
    const headers = this.commonHeaders(params);
    if (params.clientTenantId !== undefined) {
      headers["x-ms-client-tenant-id"] = params.clientTenantId;
    }
    return this.request<JobResponse>(
      "PUT",
      this.jobPath(params),
      this.commonQuery(params),
      headers,
      params.body,
      options
    );
  }

  /** `PATCH .../jobs/{jobName}` — update job properties or cancel it. */
  async jobsUpdate(params: JobsUpdateParams, options: RequestOptions = {}): Promise<JobResponse> {
    return this.request<JobResponse>(
      "PATCH",
      this.jobPath(params),
      this.commonQuery(params),
      this.commonHeaders(params),
      params.body,
      options
    );
  }

  /** `DELETE .../jobs/{jobName}` — delete a job. */
  async jobsDelete(params: JobParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.jobPath(params),
      this.commonQuery(params),
      this.commonHeaders(params),
      undefined,
      options
    );
  }

  /** `POST .../jobs/{jobName}/listBitLockerKeys` — BitLocker keys of all drives. */
  async bitLockerKeysList(
    params: JobParams,
    options: RequestOptions = {}
  ): Promise<GetBitLockerKeysResponse> {
    return this.request<GetBitLockerKeysResponse>(
      "POST",
      `${this.jobPath(params)}/listBitLockerKeys`,
      this.commonQuery(params),
      this.commonHeaders(params),
      undefined,
      options
    );
  }

  private commonQuery(params: ClientQueryOptions): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private jobsQuery(params: JobsListBySubscriptionParams): Record<string, QueryValue> {
    return {
      "$top": params.top,
      "$filter": params.filter,
      "api-version": params.apiVersion ?? this.apiVersion,
    };
  }

  private commonHeaders(params: ClientQueryOptions): Record<string, string> {
    const headers: Record<string, string> = {};
    if (params.acceptLanguage !== undefined) {
      headers["Accept-Language"] = params.acceptLanguage;
    }
    return headers;
  }

  private collectionPath(params: CollectionPathSegments): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.ImportExport/jobs"
    );
  }

  private jobPath(params: JobPathSegments): string {
    return `${this.collectionPath(params)}/${encodeSegment(params.jobName, "jobName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    headersIn: Record<string, string>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(headersIn)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Path segments identifying a job collection. */
interface CollectionPathSegments {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
}

/** Path segments identifying a single job. */
interface JobPathSegments extends CollectionPathSegments {
  readonly jobName: string;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
