/**
 * Zero-dependency TypeScript SDK for Amazon Import/Export Snowball
 * (API version 2016-06-30).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport that sends the AWS JSON 1.1 protocol request (`X-Amz-Target`
 * header plus a JSON body) and parses the JSON response.
 */
import { parseTemplate, resolveSameOrigin, type QueryParams } from "./url";

/** Scalar values that can appear in a Snowball JSON document. */
export type JsonScalar = string | number | boolean | null;

/** Arbitrary JSON object accepted as an operation payload. */
export interface SnowballPayload {
  [key: string]: SnowballValue | undefined;
}

/** Any JSON value exchanged with the Snowball API. */
export type SnowballValue = JsonScalar | SnowballValue[] | SnowballPayload;

/** Parsed JSON response object. */
export type SnowballResponse = { [key: string]: SnowballValue };

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  query?: QueryParams;
  signal?: AbortSignal;
}

/** Configuration for {@link SnowballClient}. */
export interface SnowballClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Outcome of a successful Snowball operation. */
export interface SnowballResult {
  readonly status: number;
  readonly data: SnowballResponse;
  readonly requestId: string | undefined;
}

/** Error thrown for every non-2xx response after retries are exhausted. */
export class SnowballApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;
  readonly body: SnowballResponse;

  constructor(message: string, status: number, code: string | undefined, body: SnowballResponse) {
    super(message);
    this.name = "SnowballApiError";
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

/** Region used when none is configured. */
export const DEFAULT_REGION = "us-east-1";
/** Endpoint used when no base URL is configured for the default region. */
export const DEFAULT_BASE_URL = `https://snowball.${DEFAULT_REGION}.amazonaws.com`;
/** API version implemented by this SDK. */
export const API_VERSION = "2016-06-30";
/** Media type of the AWS JSON 1.1 protocol. */
export const CONTENT_TYPE = "application/x-amz-json-1.1";
/** Prefix shared by every Snowball JSON target. */
export const TARGET_PREFIX = "/#X-Amz-Target=AWSIESnowballJobManagementService.";
/** Header carrying the operation target. */
export const TARGET_HEADER = "X-Amz-Target";
/** Query keys the OpenAPI document declares as pagination parameters. */
export const PAGINATION_KEYS = ["MaxResults", "NextToken"] as const;

/** Job direction: import, export or local use. */
export type JobType = "IMPORT" | "EXPORT" | "LOCAL_USE";
/** Snow Family device type. */
export type SnowballType =
  | "STANDARD"
  | "EDGE"
  | "EDGE_C"
  | "EDGE_CG"
  | "EDGE_S"
  | "SNC1_HDD"
  | "SNC1_SSD"
  | "V3_5C"
  | "V3_5S"
  | "RACK_5U_C";
/** Capacity preference of a Snow device. */
export type SnowballCapacity =
  | "T50"
  | "T80"
  | "T100"
  | "T42"
  | "T98"
  | "T8"
  | "T14"
  | "T32"
  | "NoPreference"
  | "T240"
  | "T13";
/** Shipping speed for a job or cluster. */
export type ShippingOption = "SECOND_DAY" | "NEXT_DAY" | "EXPRESS" | "STANDARD";
/** Lifecycle state of a job. */
export type JobState =
  | "New"
  | "PreparingAppliance"
  | "PreparingShipment"
  | "InTransitToCustomer"
  | "WithCustomer"
  | "InTransitToAWS"
  | "WithAWSSortingFacility"
  | "WithAWS"
  | "InProgress"
  | "Complete"
  | "Cancelled"
  | "Listing"
  | "Pending";
/** Lifecycle state of a cluster. */
export type ClusterState = "AwaitingQuorum" | "Pending" | "InUse" | "Complete" | "Cancelled";
/** Long-term pricing plan length. */
export type LongTermPricingType = "OneYear" | "ThreeYear" | "OneMonth";
/** Shipment direction state. */
export type ShipmentState = "RECEIVED" | "RETURNED";
/** Remote management installation mode. */
export type RemoteManagement = "INSTALLED_ONLY" | "INSTALLED_AUTOSTART" | "NOT_INSTALLED";
/** Service offered on the Snow Family device. */
export type ServiceName = "KUBERNETES" | "EKS_ANYWHERE";
/** Address usage: delivery or customer pickup. */
export type AddressType = "CUST_PICKUP" | "AWS_SHIP";
/** Storage scale unit. */
export type StorageUnit = "TB";
/** Highest impact level of the data stored on the device. */
export type ImpactLevel = "IL2" | "IL4" | "IL5" | "IL6" | "IL99";

/** Shipping address for a Snow device. */
export interface Address extends SnowballPayload {
  Name?: string;
  Company?: string;
  Street1?: string;
  Street2?: string;
  Street3?: string;
  City?: string;
  StateOrProvince?: string;
  Country?: string;
  PostalCode?: string;
  PhoneNumber?: string;
  IsRestricted?: boolean;
  Type?: AddressType;
}

/** Input of CancelCluster. */
export type CancelClusterInput = SnowballPayload & { ClusterId: string };
/** Input of CancelJob. */
export type CancelJobInput = SnowballPayload & { JobId: string };
/** Input of CreateAddress. */
export type CreateAddressInput = SnowballPayload & { Address: Address };
/** Input of CreateCluster. */
export type CreateClusterInput = SnowballPayload & {
  JobType: JobType;
  AddressId: string;
  SnowballType: SnowballType;
  ShippingOption: ShippingOption;
};
/** Input of CreateJob. */
export type CreateJobInput = SnowballPayload;
/** Input of CreateLongTermPricing. */
export type CreateLongTermPricingInput = SnowballPayload & {
  LongTermPricingType: LongTermPricingType;
  SnowballType: SnowballType;
};
/** Input of CreateReturnShippingLabel. */
export type CreateReturnShippingLabelInput = SnowballPayload & { JobId: string };
/** Input of DescribeAddress. */
export type DescribeAddressInput = SnowballPayload & { AddressId: string };
/** Input of DescribeAddresses. */
export type DescribeAddressesInput = SnowballPayload;
/** Input of DescribeCluster. */
export type DescribeClusterInput = SnowballPayload & { ClusterId: string };
/** Input of DescribeJob. */
export type DescribeJobInput = SnowballPayload & { JobId: string };
/** Input of DescribeReturnShippingLabel. */
export type DescribeReturnShippingLabelInput = SnowballPayload & { JobId: string };
/** Input of GetJobManifest. */
export type GetJobManifestInput = SnowballPayload & { JobId: string };
/** Input of GetJobUnlockCode. */
export type GetJobUnlockCodeInput = SnowballPayload & { JobId: string };
/** Input of GetSnowballUsage. */
export type GetSnowballUsageInput = SnowballPayload;
/** Input of GetSoftwareUpdates. */
export type GetSoftwareUpdatesInput = SnowballPayload & { JobId: string };
/** Input of ListClusterJobs. */
export type ListClusterJobsInput = SnowballPayload & { ClusterId: string };
/** Input of ListClusters. */
export type ListClustersInput = SnowballPayload;
/** Input of ListCompatibleImages. */
export type ListCompatibleImagesInput = SnowballPayload;
/** Input of ListJobs. */
export type ListJobsInput = SnowballPayload;
/** Input of ListLongTermPricing. */
export type ListLongTermPricingInput = SnowballPayload;
/** Input of ListPickupLocations. */
export type ListPickupLocationsInput = SnowballPayload;
/** Input of ListServiceVersions. */
export type ListServiceVersionsInput = SnowballPayload & { ServiceName: ServiceName };
/** Input of UpdateCluster. */
export type UpdateClusterInput = SnowballPayload & { ClusterId: string };
/** Input of UpdateJob. */
export type UpdateJobInput = SnowballPayload & { JobId: string };
/** Input of UpdateJobShipmentState. */
export type UpdateJobShipmentStateInput = SnowballPayload & {
  JobId: string;
  ShipmentState: ShipmentState;
};
/** Input of UpdateLongTermPricing. */
export type UpdateLongTermPricingInput = SnowballPayload & { LongTermPricingId: string };

/** Every Snowball operation implemented by this SDK, in document order. */
export const OPERATION_IDS = [
  "CancelCluster",
  "CancelJob",
  "CreateAddress",
  "CreateCluster",
  "CreateJob",
  "CreateLongTermPricing",
  "CreateReturnShippingLabel",
  "DescribeAddress",
  "DescribeAddresses",
  "DescribeCluster",
  "DescribeJob",
  "DescribeReturnShippingLabel",
  "GetJobManifest",
  "GetJobUnlockCode",
  "GetSnowballUsage",
  "GetSoftwareUpdates",
  "ListClusterJobs",
  "ListClusters",
  "ListCompatibleImages",
  "ListJobs",
  "ListLongTermPricing",
  "ListPickupLocations",
  "ListServiceVersions",
  "UpdateCluster",
  "UpdateJob",
  "UpdateJobShipmentState",
  "UpdateLongTermPricing",
] as const;

/** Identifier of one Snowball operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Builds the documented path for a Snowball operation target. */
export function targetPath(operation: string): string {
  return `${TARGET_PREFIX}${operation}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: targetPath(operationId),
  operationId,
}));

/** One declared endpoint. */
export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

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

function asResponse(parsed: unknown): SnowballResponse {
  if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
    return parsed as SnowballResponse;
  }
  return { value: parsed as SnowballValue };
}

function parseBody(text: string): SnowballResponse {
  if (text.length === 0) {
    return {};
  }
  try {
    return asResponse(JSON.parse(text));
  } catch {
    return { message: text };
  }
}

function errorCode(data: SnowballResponse): string | undefined {
  const code = data.code ?? data.__type;
  return typeof code === "string" ? code : undefined;
}

function paginationQuery(payload: SnowballPayload): QueryParams {
  const query: QueryParams = {};
  for (const key of PAGINATION_KEYS) {
    const value = payload[key];
    if (typeof value === "string" || typeof value === "number") {
      query[key] = value;
    }
  }
  return query;
}

/**
 * Client for the Amazon Import/Export Snowball API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper over {@link SnowballClient.call}.
 */
export class SnowballClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SnowballClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ??
      (region === DEFAULT_REGION ? DEFAULT_BASE_URL : `https://snowball.${region}.amazonaws.com`)
    ).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: CONTENT_TYPE, ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          search.append(key, String(item));
        }
        continue;
      }
      search.append(key, String(value));
    }
    const queryString = search.toString();
    const withQuery = queryString.length === 0 ? path : `${path}?${queryString}`;
    return resolveSameOrigin(this.baseUrl, withQuery);
  }

  /** Returns the base URL this client sends requests to. */
  get endpoint(): string {
    return this.baseUrl;
  }

  private async call(
    operation: string,
    payload: SnowballPayload,
    options: RequestOptions = {}
  ): Promise<SnowballResult> {
    const spec = parseTemplate(targetPath(operation));
    const query: QueryParams = { ...spec.fixed, ...paginationQuery(payload), ...options.query };
    const url = this.buildUrl(spec.path, query);
    const body = JSON.stringify(payload);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("Content-Type", CONTENT_TYPE);
        const target = spec.fixed[TARGET_HEADER];
        if (target !== undefined) {
          headers.set(TARGET_HEADER, target);
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body,
          signal: controller.signal,
        });
        const data = parseBody(await response.text());
        const requestId =
          typeof data.requestId === "string"
            ? data.requestId
            : (response.headers.get("x-amzn-RequestId") ?? undefined);
        if (response.ok) {
          return { status: response.status, data, requestId };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        const code = errorCode(data);
        throw new SnowballApiError(
          `HTTP ${response.status} for ${operation}${code === undefined ? "" : ` (${code})`}`,
          response.status,
          code,
          data
        );
      } catch (error) {
        lastError = error;
        if (error instanceof SnowballApiError) {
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

  /** Cancels a cluster job while it is still awaiting quorum. */
  async cancelCluster(input: CancelClusterInput, options?: RequestOptions): Promise<SnowballResult> {
    return this.call("CancelCluster", input, options);
  }

  /** Cancels a job before its state leaves the pre-appliance stage. */
  async cancelJob(input: CancelJobInput, options?: RequestOptions): Promise<SnowballResult> {
    return this.call("CancelJob", input, options);
  }

  /** Creates a shipping address for a Snow device. */
  async createAddress(input: CreateAddressInput, options?: RequestOptions): Promise<SnowballResult> {
    return this.call("CreateAddress", input, options);
  }

  /** Creates an empty cluster of up to five nodes. */
  async createCluster(input: CreateClusterInput, options?: RequestOptions): Promise<SnowballResult> {
    return this.call("CreateCluster", input, options);
  }

  /** Creates a job that imports or exports data between S3 and on-premises storage. */
  async createJob(input: CreateJobInput = {}, options?: RequestOptions): Promise<SnowballResult> {
    return this.call("CreateJob", input, options);
  }

  /** Creates a long-term pricing plan for a device. */
  async createLongTermPricing(
    input: CreateLongTermPricingInput,
    options?: RequestOptions
  ): Promise<SnowballResult> {
    return this.call("CreateLongTermPricing", input, options);
  }

  /** Creates the shipping label used to return a Snow device to AWS. */
  async createReturnShippingLabel(
    input: CreateReturnShippingLabelInput,
    options?: RequestOptions
  ): Promise<SnowballResult> {
    return this.call("CreateReturnShippingLabel", input, options);
  }

  /** Describes one address by ID. */
  async describeAddress(input: DescribeAddressInput, options?: RequestOptions): Promise<SnowballResult> {
    return this.call("DescribeAddress", input, options);
  }

  /** Lists the addresses associated with the account. */
  async describeAddresses(
    input: DescribeAddressesInput = {},
    options?: RequestOptions
  ): Promise<SnowballResult> {
    return this.call("DescribeAddresses", input, options);
  }

  /** Describes one cluster by ID. */
  async describeCluster(input: DescribeClusterInput, options?: RequestOptions): Promise<SnowballResult> {
    return this.call("DescribeCluster", input, options);
  }

  /** Describes one job by ID. */
  async describeJob(input: DescribeJobInput, options?: RequestOptions): Promise<SnowballResult> {
    return this.call("DescribeJob", input, options);
  }

  /** Describes the return shipping label of a job. */
  async describeReturnShippingLabel(
    input: DescribeReturnShippingLabelInput,
    options?: RequestOptions
  ): Promise<SnowballResult> {
    return this.call("DescribeReturnShippingLabel", input, options);
  }

  /** Returns a presigned S3 URL for a job manifest. */
  async getJobManifest(input: GetJobManifestInput, options?: RequestOptions): Promise<SnowballResult> {
    return this.call("GetJobManifest", input, options);
  }

  /** Returns the unlock code of a job. */
  async getJobUnlockCode(input: GetJobUnlockCodeInput, options?: RequestOptions): Promise<SnowballResult> {
    return this.call("GetJobUnlockCode", input, options);
  }

  /** Returns the Snow Family service limit and usage of the account. */
  async getSnowballUsage(
    input: GetSnowballUsageInput = {},
    options?: RequestOptions
  ): Promise<SnowballResult> {
    return this.call("GetSnowballUsage", input, options);
  }

  /** Returns a presigned S3 URL for the software update of a job. */
  async getSoftwareUpdates(input: GetSoftwareUpdatesInput, options?: RequestOptions): Promise<SnowballResult> {
    return this.call("GetSoftwareUpdates", input, options);
  }

  /** Lists the jobs that belong to a cluster. */
  async listClusterJobs(input: ListClusterJobsInput, options?: RequestOptions): Promise<SnowballResult> {
    return this.call("ListClusterJobs", input, options);
  }

  /** Lists the clusters of the account. */
  async listClusters(input: ListClustersInput = {}, options?: RequestOptions): Promise<SnowballResult> {
    return this.call("ListClusters", input, options);
  }

  /** Lists the EC2-compatible AMIs usable on a Snow device. */
  async listCompatibleImages(
    input: ListCompatibleImagesInput = {},
    options?: RequestOptions
  ): Promise<SnowballResult> {
    return this.call("ListCompatibleImages", input, options);
  }

  /** Lists the jobs of the account, newest first. */
  async listJobs(input: ListJobsInput = {}, options?: RequestOptions): Promise<SnowballResult> {
    return this.call("ListJobs", input, options);
  }

  /** Lists the long-term pricing plans of the account. */
  async listLongTermPricing(
    input: ListLongTermPricingInput = {},
    options?: RequestOptions
  ): Promise<SnowballResult> {
    return this.call("ListLongTermPricing", input, options);
  }

  /** Lists the locations where a device can be picked up. */
  async listPickupLocations(
    input: ListPickupLocationsInput = {},
    options?: RequestOptions
  ): Promise<SnowballResult> {
    return this.call("ListPickupLocations", input, options);
  }

  /** Lists the supported versions of an on-device service. */
  async listServiceVersions(
    input: ListServiceVersionsInput,
    options?: RequestOptions
  ): Promise<SnowballResult> {
    return this.call("ListServiceVersions", input, options);
  }

  /** Updates an awaiting-quorum cluster. */
  async updateCluster(input: UpdateClusterInput, options?: RequestOptions): Promise<SnowballResult> {
    return this.call("UpdateCluster", input, options);
  }

  /** Updates a job that is still in the New state. */
  async updateJob(input: UpdateJobInput, options?: RequestOptions): Promise<SnowballResult> {
    return this.call("UpdateJob", input, options);
  }

  /** Updates the shipment state of a job. */
  async updateJobShipmentState(
    input: UpdateJobShipmentStateInput,
    options?: RequestOptions
  ): Promise<SnowballResult> {
    return this.call("UpdateJobShipmentState", input, options);
  }

  /** Updates a long-term pricing plan. */
  async updateLongTermPricing(
    input: UpdateLongTermPricingInput,
    options?: RequestOptions
  ): Promise<SnowballResult> {
    return this.call("UpdateLongTermPricing", input, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SnowballClientConfig = {}): SnowballClient {
  return new SnowballClient(config);
}
