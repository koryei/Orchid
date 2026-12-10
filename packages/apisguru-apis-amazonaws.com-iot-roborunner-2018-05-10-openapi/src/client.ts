/**
 * Zero-dependency TypeScript SDK for the AWS IoT RoboRunner API
 * (iot-roborunner, 2018-05-10).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation declared in
 * `specs/valid/apisguru-apis-amazonaws.com-iot-roborunner-2018-05-10-openapi.json`
 * is exposed as a typed method and listed in {@link SDK_ENDPOINTS}.
 */
import { appendQuery, resolveSameOrigin } from "./url";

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

/** Configuration for {@link RoboRunnerClient}. */
export interface RoboRunnerClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class RoboRunnerApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "RoboRunnerApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://iotroborunner.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** A resource ARN identifying a site, worker fleet, worker or destination. */
export type ResourceIdentifier = string;
/** Human friendly name of the resource. */
export type Name = string;
/** Token used for detecting replayed requests. */
export type IdempotencyToken = string;
/** Pagination token returned when another page of data exists. */
export type PaginationToken = string;
/** Maximum number of results to retrieve in a single call. */
export type PageSize = number;
/** Timestamp at which the resource was created or last updated. */
export type Timestamp = string;
/** A decimal coordinate or orientation value. */
export type Double = number;
/** A JSON blob of unstructured properties. */
export type PropertiesJson = string;

/** State of a destination. */
export type DestinationState = "ENABLED" | "DISABLED" | "DECOMMISSIONED";

/** A valid ISO 3166-1 alpha-2 site country code. */
export type SiteCountryCode = string;

/** Cartesian coordinates in 3D space relative to the RoboRunner origin. */
export interface CartesianCoordinates {
  x: Double;
  y: Double;
  z?: Double;
}

/** Supported coordinates for worker position. */
export interface PositionCoordinates {
  cartesianCoordinates?: CartesianCoordinates;
}

/** Worker orientation measured in units clockwise from north. */
export interface Orientation {
  degrees?: Double;
}

/** Properties of the worker that are provided by the vendor FMS. */
export interface VendorProperties {
  vendorWorkerId: string;
  vendorWorkerIpAddress?: string;
  vendorAdditionalTransientProperties?: PropertiesJson;
  vendorAdditionalFixedProperties?: PropertiesJson;
}

/** Body of CreateDestination. */
export interface CreateDestinationRequest extends JsonObject {
  name: Name;
  site: ResourceIdentifier;
  clientToken?: IdempotencyToken;
  state?: DestinationState;
  additionalFixedProperties?: PropertiesJson;
}

/** Body of CreateSite. */
export interface CreateSiteRequest extends JsonObject {
  name: Name;
  countryCode: SiteCountryCode;
  clientToken?: IdempotencyToken;
  description?: string;
}

/** Body of CreateWorker. */
export interface CreateWorkerRequest extends JsonObject {
  name: Name;
  fleet: ResourceIdentifier;
  clientToken?: IdempotencyToken;
  additionalTransientProperties?: PropertiesJson;
  additionalFixedProperties?: PropertiesJson;
  vendorProperties?: VendorProperties;
  position?: PositionCoordinates;
  orientation?: Orientation;
}

/** Body of CreateWorkerFleet. */
export interface CreateWorkerFleetRequest extends JsonObject {
  name: Name;
  site: ResourceIdentifier;
  clientToken?: IdempotencyToken;
  additionalFixedProperties?: PropertiesJson;
}

/** Body of the delete operations. */
export interface DeleteRequest extends JsonObject {
  id: ResourceIdentifier;
}

/** Body of UpdateDestination. */
export interface UpdateDestinationRequest extends DeleteRequest {
  name?: Name;
  state?: DestinationState;
  additionalFixedProperties?: PropertiesJson;
}

/** Body of UpdateSite. */
export interface UpdateSiteRequest extends DeleteRequest {
  name?: Name;
  countryCode?: SiteCountryCode;
  description?: string;
}

/** Body of UpdateWorker. */
export interface UpdateWorkerRequest extends DeleteRequest {
  name?: Name;
  additionalTransientProperties?: PropertiesJson;
  additionalFixedProperties?: PropertiesJson;
  vendorProperties?: VendorProperties;
  position?: PositionCoordinates;
  orientation?: Orientation;
}

/** Body of UpdateWorkerFleet. */
export interface UpdateWorkerFleetRequest extends DeleteRequest {
  name?: Name;
  additionalFixedProperties?: PropertiesJson;
}

/** Query parameters of ListDestinations. */
export interface ListDestinationsQuery {
  site: ResourceIdentifier;
  maxResults?: PageSize;
  nextToken?: PaginationToken;
  state?: DestinationState;
}

/** Query parameters shared by the site-scoped list operations. */
export interface ListBySiteQuery {
  site: ResourceIdentifier;
  maxResults?: PageSize;
  nextToken?: PaginationToken;
}

/** Query parameters of ListWorkers. */
export interface ListWorkersQuery extends ListBySiteQuery {
  fleet?: ResourceIdentifier;
}

/** Query parameters of ListSites. */
export interface ListSitesQuery {
  maxResults?: PageSize;
  nextToken?: PaginationToken;
}

/** Common identity fields returned by the mutating operations. */
export interface ResourceIdentity extends JsonObject {
  arn: string;
  id: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

/** Response of CreateDestination. */
export interface CreateDestinationResponse extends ResourceIdentity {
  state: DestinationState;
}

/** Response of CreateSite. */
export interface CreateSiteResponse extends ResourceIdentity {
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/** Response of CreateWorker. */
export interface CreateWorkerResponse extends ResourceIdentity {
  site: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/** Response of CreateWorkerFleet. */
export interface CreateWorkerFleetResponse extends ResourceIdentity {
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/** Response of GetDestination. */
export interface GetDestinationResponse extends ResourceIdentity {
  name: Name;
  site: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  state: DestinationState;
  additionalFixedProperties?: PropertiesJson;
}

/** Response of GetSite. */
export interface GetSiteResponse extends ResourceIdentity {
  name: Name;
  countryCode: SiteCountryCode;
  description?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/** Response of GetWorker. */
export interface GetWorkerResponse extends ResourceIdentity {
  name: Name;
  fleet: string;
  site: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  additionalTransientProperties?: PropertiesJson;
  additionalFixedProperties?: PropertiesJson;
  vendorProperties?: VendorProperties;
  position?: PositionCoordinates;
  orientation?: Orientation;
}

/** Response of GetWorkerFleet. */
export interface GetWorkerFleetResponse extends ResourceIdentity {
  name: Name;
  site: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  additionalFixedProperties?: PropertiesJson;
}

/** A destination as returned by ListDestinations. */
export type Destination = GetDestinationResponse;

/** A site as returned by ListSites. */
export interface Site extends ResourceIdentity {
  name: Name;
  countryCode: SiteCountryCode;
  createdAt: Timestamp;
}

/** A worker fleet as returned by ListWorkerFleets. */
export type WorkerFleet = GetWorkerFleetResponse;

/** A worker as returned by ListWorkers. */
export type Worker = GetWorkerResponse;

/** Response of ListDestinations. */
export interface ListDestinationsResponse extends JsonObject {
  nextToken?: PaginationToken;
  destinations?: Destination[];
}

/** Response of ListSites. */
export interface ListSitesResponse extends JsonObject {
  nextToken?: PaginationToken;
  sites?: Site[];
}

/** Response of ListWorkerFleets. */
export interface ListWorkerFleetsResponse extends JsonObject {
  nextToken?: PaginationToken;
  workerFleets?: WorkerFleet[];
}

/** Response of ListWorkers. */
export interface ListWorkersResponse extends JsonObject {
  nextToken?: PaginationToken;
  workers?: Worker[];
}

/** Response of UpdateDestination. */
export interface UpdateDestinationResponse extends ResourceIdentity {
  name: Name;
  updatedAt: Timestamp;
  state: DestinationState;
  additionalFixedProperties?: PropertiesJson;
}

/** Response of UpdateSite. */
export interface UpdateSiteResponse extends ResourceIdentity {
  name: Name;
  countryCode?: SiteCountryCode;
  description?: string;
  updatedAt: Timestamp;
}

/** Response of UpdateWorker. */
export interface UpdateWorkerResponse extends ResourceIdentity {
  name: Name;
  fleet: string;
  updatedAt: Timestamp;
  additionalTransientProperties?: PropertiesJson;
  additionalFixedProperties?: PropertiesJson;
  orientation?: Orientation;
  vendorProperties?: VendorProperties;
  position?: PositionCoordinates;
}

/** Response of UpdateWorkerFleet. */
export interface UpdateWorkerFleetResponse extends ResourceIdentity {
  name: Name;
  updatedAt: Timestamp;
  additionalFixedProperties?: PropertiesJson;
}

/** Response of the delete operations, which return an empty body. */
export type EmptyResponse = undefined;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/createDestination", operationId: "CreateDestination" },
  { method: "POST", path: "/createSite", operationId: "CreateSite" },
  { method: "POST", path: "/createWorker", operationId: "CreateWorker" },
  { method: "POST", path: "/createWorkerFleet", operationId: "CreateWorkerFleet" },
  { method: "POST", path: "/deleteDestination", operationId: "DeleteDestination" },
  { method: "POST", path: "/deleteSite", operationId: "DeleteSite" },
  { method: "POST", path: "/deleteWorker", operationId: "DeleteWorker" },
  { method: "POST", path: "/deleteWorkerFleet", operationId: "DeleteWorkerFleet" },
  { method: "GET", path: "/getDestination#id", operationId: "GetDestination" },
  { method: "GET", path: "/getSite#id", operationId: "GetSite" },
  { method: "GET", path: "/getWorker#id", operationId: "GetWorker" },
  { method: "GET", path: "/getWorkerFleet#id", operationId: "GetWorkerFleet" },
  { method: "GET", path: "/listDestinations#site", operationId: "ListDestinations" },
  { method: "GET", path: "/listSites", operationId: "ListSites" },
  { method: "GET", path: "/listWorkerFleets#site", operationId: "ListWorkerFleets" },
  { method: "GET", path: "/listWorkers#site", operationId: "ListWorkers" },
  { method: "POST", path: "/updateDestination", operationId: "UpdateDestination" },
  { method: "POST", path: "/updateSite", operationId: "UpdateSite" },
  { method: "POST", path: "/updateWorker", operationId: "UpdateWorker" },
  { method: "POST", path: "/updateWorkerFleet", operationId: "UpdateWorkerFleet" },
] as const satisfies readonly EndpointSpec[];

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

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the AWS IoT RoboRunner API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class RoboRunnerClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: RoboRunnerClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://iotroborunner.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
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

  /** The configured service origin, without a trailing slash. */
  get origin(): string {
    return this.baseUrl;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `IoTRoboRunner.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new RoboRunnerApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof RoboRunnerApiError) {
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

  /** Grants permission to create a destination. */
  createDestination(
    body: CreateDestinationRequest,
    options?: RequestOptions
  ): Promise<CreateDestinationResponse> {
    return this.request<CreateDestinationResponse>(
      "CreateDestination",
      "POST",
      "/createDestination",
      body,
      options
    );
  }

  /** Grants permission to create a site. */
  createSite(body: CreateSiteRequest, options?: RequestOptions): Promise<CreateSiteResponse> {
    return this.request<CreateSiteResponse>("CreateSite", "POST", "/createSite", body, options);
  }

  /** Grants permission to create a worker. */
  createWorker(body: CreateWorkerRequest, options?: RequestOptions): Promise<CreateWorkerResponse> {
    return this.request<CreateWorkerResponse>("CreateWorker", "POST", "/createWorker", body, options);
  }

  /** Grants permission to create a worker fleet. */
  createWorkerFleet(
    body: CreateWorkerFleetRequest,
    options?: RequestOptions
  ): Promise<CreateWorkerFleetResponse> {
    return this.request<CreateWorkerFleetResponse>(
      "CreateWorkerFleet",
      "POST",
      "/createWorkerFleet",
      body,
      options
    );
  }

  /** Grants permission to delete a destination. */
  deleteDestination(body: DeleteRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>(
      "DeleteDestination",
      "POST",
      "/deleteDestination",
      body,
      options
    );
  }

  /** Grants permission to delete a site. */
  deleteSite(body: DeleteRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DeleteSite", "POST", "/deleteSite", body, options);
  }

  /** Grants permission to delete a worker. */
  deleteWorker(body: DeleteRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DeleteWorker", "POST", "/deleteWorker", body, options);
  }

  /** Grants permission to delete a worker fleet. */
  deleteWorkerFleet(body: DeleteRequest, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>(
      "DeleteWorkerFleet",
      "POST",
      "/deleteWorkerFleet",
      body,
      options
    );
  }

  /** Grants permission to get a destination. */
  getDestination(id: ResourceIdentifier, options?: RequestOptions): Promise<GetDestinationResponse> {
    return this.request<GetDestinationResponse>(
      "GetDestination",
      "GET",
      appendQuery("/getDestination#id", { id }),
      undefined,
      options
    );
  }

  /** Grants permission to get a site. */
  getSite(id: ResourceIdentifier, options?: RequestOptions): Promise<GetSiteResponse> {
    return this.request<GetSiteResponse>(
      "GetSite",
      "GET",
      appendQuery("/getSite#id", { id }),
      undefined,
      options
    );
  }

  /** Grants permission to get a worker. */
  getWorker(id: ResourceIdentifier, options?: RequestOptions): Promise<GetWorkerResponse> {
    return this.request<GetWorkerResponse>(
      "GetWorker",
      "GET",
      appendQuery("/getWorker#id", { id }),
      undefined,
      options
    );
  }

  /** Grants permission to get a worker fleet. */
  getWorkerFleet(id: ResourceIdentifier, options?: RequestOptions): Promise<GetWorkerFleetResponse> {
    return this.request<GetWorkerFleetResponse>(
      "GetWorkerFleet",
      "GET",
      appendQuery("/getWorkerFleet#id", { id }),
      undefined,
      options
    );
  }

  /** Grants permission to list destinations. */
  listDestinations(
    query: ListDestinationsQuery,
    options?: RequestOptions
  ): Promise<ListDestinationsResponse> {
    const path = appendQuery("/listDestinations#site", {
      site: query.site,
      maxResults: query.maxResults,
      nextToken: query.nextToken,
      state: query.state,
    });
    return this.request<ListDestinationsResponse>(
      "ListDestinations",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** Grants permission to list sites. */
  listSites(query: ListSitesQuery = {}, options?: RequestOptions): Promise<ListSitesResponse> {
    const path = appendQuery("/listSites", {
      maxResults: query.maxResults,
      nextToken: query.nextToken,
    });
    return this.request<ListSitesResponse>("ListSites", "GET", path, undefined, options);
  }

  /** Grants permission to list worker fleets. */
  listWorkerFleets(
    query: ListBySiteQuery,
    options?: RequestOptions
  ): Promise<ListWorkerFleetsResponse> {
    const path = appendQuery("/listWorkerFleets#site", {
      site: query.site,
      maxResults: query.maxResults,
      nextToken: query.nextToken,
    });
    return this.request<ListWorkerFleetsResponse>(
      "ListWorkerFleets",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** Grants permission to list workers. */
  listWorkers(query: ListWorkersQuery, options?: RequestOptions): Promise<ListWorkersResponse> {
    const path = appendQuery("/listWorkers#site", {
      site: query.site,
      maxResults: query.maxResults,
      nextToken: query.nextToken,
      fleet: query.fleet,
    });
    return this.request<ListWorkersResponse>("ListWorkers", "GET", path, undefined, options);
  }

  /** Grants permission to update a destination. */
  updateDestination(
    body: UpdateDestinationRequest,
    options?: RequestOptions
  ): Promise<UpdateDestinationResponse> {
    return this.request<UpdateDestinationResponse>(
      "UpdateDestination",
      "POST",
      "/updateDestination",
      body,
      options
    );
  }

  /** Grants permission to update a site. */
  updateSite(body: UpdateSiteRequest, options?: RequestOptions): Promise<UpdateSiteResponse> {
    return this.request<UpdateSiteResponse>("UpdateSite", "POST", "/updateSite", body, options);
  }

  /** Grants permission to update a worker. */
  updateWorker(body: UpdateWorkerRequest, options?: RequestOptions): Promise<UpdateWorkerResponse> {
    return this.request<UpdateWorkerResponse>("UpdateWorker", "POST", "/updateWorker", body, options);
  }

  /** Grants permission to update a worker fleet. */
  updateWorkerFleet(
    body: UpdateWorkerFleetRequest,
    options?: RequestOptions
  ): Promise<UpdateWorkerFleetResponse> {
    return this.request<UpdateWorkerFleetResponse>(
      "UpdateWorkerFleet",
      "POST",
      "/updateWorkerFleet",
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: RoboRunnerClientConfig = {}): RoboRunnerClient {
  return new RoboRunnerClient(config);
}
