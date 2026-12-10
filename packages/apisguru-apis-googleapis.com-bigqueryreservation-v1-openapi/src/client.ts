/**
 * Zero-dependency TypeScript SDK for the BigQuery Reservation API
 * (`apisguru-apis-googleapis.com-bigqueryreservation-v1-openapi`).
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
  {
    method: "DELETE",
    path: "/v1/{name}",
    operationId: "bigqueryreservation.projects.locations.reservations.assignments.delete",
  },
  {
    method: "GET",
    path: "/v1/{name}",
    operationId: "bigqueryreservation.projects.locations.reservations.get",
  },
  {
    method: "PATCH",
    path: "/v1/{name}",
    operationId: "bigqueryreservation.projects.locations.reservations.assignments.patch",
  },
  {
    method: "POST",
    path: "/v1/{name}:move",
    operationId: "bigqueryreservation.projects.locations.reservations.assignments.move",
  },
  {
    method: "POST",
    path: "/v1/{name}:split",
    operationId: "bigqueryreservation.projects.locations.capacityCommitments.split",
  },
  {
    method: "GET",
    path: "/v1/{parent}/assignments",
    operationId: "bigqueryreservation.projects.locations.reservations.assignments.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/assignments",
    operationId: "bigqueryreservation.projects.locations.reservations.assignments.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/capacityCommitments",
    operationId: "bigqueryreservation.projects.locations.capacityCommitments.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/capacityCommitments",
    operationId: "bigqueryreservation.projects.locations.capacityCommitments.create",
  },
  {
    method: "POST",
    path: "/v1/{parent}/capacityCommitments:merge",
    operationId: "bigqueryreservation.projects.locations.capacityCommitments.merge",
  },
  {
    method: "GET",
    path: "/v1/{parent}/reservations",
    operationId: "bigqueryreservation.projects.locations.reservations.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/reservations",
    operationId: "bigqueryreservation.projects.locations.reservations.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}:searchAllAssignments",
    operationId: "bigqueryreservation.projects.locations.searchAllAssignments",
  },
  {
    method: "GET",
    path: "/v1/{parent}:searchAssignments",
    operationId: "bigqueryreservation.projects.locations.searchAssignments",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A generic empty message returned by delete-style operations. */
export type Empty = Record<string, never>;

/** An assignment allows a project to submit jobs using a reservation's slots. */
export interface Assignment {
  /** The resource which will use the reservation. */
  assignee?: string;
  /** Which type of jobs will use the reservation. */
  jobType?: "JOB_TYPE_UNSPECIFIED" | "PIPELINE" | "QUERY" | "ML_EXTERNAL" | "BACKGROUND" | string;
  /** Output only. Name of the resource. */
  name?: string;
  /** Output only. State of the assignment. */
  state?: "STATE_UNSPECIFIED" | "PENDING" | "ACTIVE" | string;
}

/** Auto scaling settings of a reservation. */
export interface Autoscale {
  /** Output only. The slot capacity added when autoscale happens. */
  currentSlots?: string;
  /** Number of slots to be scaled when needed. */
  maxSlots?: string;
}

/** Fully qualified reference to a BigQuery table. */
export interface TableReference {
  datasetId?: string;
  projectId?: string;
  tableId?: string;
}

/** Represents a BI Reservation. */
export interface BiReservation {
  name?: string;
  preferredTables?: TableReference[];
  size?: string;
  updateTime?: string;
}

/** A logical error model used by Google APIs. */
export interface Status {
  code?: number;
  details?: Record<string, unknown>[];
  message?: string;
}

/** Capacity commitment: purchased compute capacity with a committed period. */
export interface CapacityCommitment {
  commitmentEndTime?: string;
  commitmentStartTime?: string;
  edition?: "EDITION_UNSPECIFIED" | "STANDARD" | "ENTERPRISE" | "ENTERPRISE_PLUS" | string;
  failureStatus?: Status;
  isFlatRate?: boolean;
  multiRegionAuxiliary?: boolean;
  name?: string;
  plan?: string;
  renewalPlan?: string;
  slotCount?: string;
  state?: "STATE_UNSPECIFIED" | "PENDING" | "ACTIVE" | "FAILED" | string;
}

/** A reservation is a mechanism used to guarantee slots to users. */
export interface Reservation {
  autoscale?: Autoscale;
  concurrency?: string;
  creationTime?: string;
  edition?: "EDITION_UNSPECIFIED" | "STANDARD" | "ENTERPRISE" | "ENTERPRISE_PLUS" | string;
  ignoreIdleSlots?: boolean;
  multiRegionAuxiliary?: boolean;
  name?: string;
  slotCapacity?: string;
  updateTime?: string;
}

/** The response for `ListAssignments`. */
export interface ListAssignmentsResponse {
  assignments?: Assignment[];
  nextPageToken?: string;
}

/** The response for `ListCapacityCommitments`. */
export interface ListCapacityCommitmentsResponse {
  capacityCommitments?: CapacityCommitment[];
  nextPageToken?: string;
}

/** The response for `ListReservations`. */
export interface ListReservationsResponse {
  nextPageToken?: string;
  reservations?: Reservation[];
}

/** The request for `MergeCapacityCommitments`. */
export interface MergeCapacityCommitmentsRequest {
  capacityCommitmentIds?: string[];
}

/** The request for `MoveAssignment`. */
export interface MoveAssignmentRequest {
  assignmentId?: string;
  destinationId?: string;
}

/** The request for `SplitCapacityCommitment`. */
export interface SplitCapacityCommitmentRequest {
  slotCount?: string;
}

/** The response for `SplitCapacityCommitment`. */
export interface SplitCapacityCommitmentResponse {
  first?: CapacityCommitment;
  second?: CapacityCommitment;
}

/** The response for `SearchAllAssignments`. */
export interface SearchAllAssignmentsResponse {
  assignments?: Assignment[];
  nextPageToken?: string;
}

/** The response for `SearchAssignments`. */
export interface SearchAssignmentsResponse {
  assignments?: Assignment[];
  nextPageToken?: string;
}

/** Legacy Google query parameters accepted by every operation. */
export interface CommonQuery {
  /** V1 error format (`1` or `2`). */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota quotaUser. */
  quotaUser?: string;
  /** Upload protocol for media (`raw`, `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (`media`, `multipart`). */
  uploadType?: string;
}

/** Shared paging parameters. */
export interface PageQuery {
  /** The maximum number of items to return. */
  pageSize?: number;
  /** The `next_page_token` value from a previous List request. */
  pageToken?: string;
}

/** Parameters for `deleteAssignment`. */
export interface DeleteAssignmentParams extends CommonQuery {
  /** Required. Resource name, e.g. `projects/p/locations/US/reservations/r/assignments/1`. */
  name: string;
  /** Force delete commitments even if assignments exist. */
  force?: boolean;
}

/** Parameters for `getReservation`. */
export interface GetReservationParams extends CommonQuery {
  /** Required. Resource name of the reservation to retrieve. */
  name: string;
}

/** Parameters for `patchAssignment`. */
export interface PatchAssignmentParams extends CommonQuery {
  /** Output only. Name of the resource. */
  name: string;
  /** Standard field mask for the set of fields to be updated. */
  updateMask?: string;
  /** The assignment payload (only `priority` is updatable). */
  body?: Assignment;
}

/** Parameters for `moveAssignment`. */
export interface MoveAssignmentParams extends CommonQuery {
  /** Required. Resource name of the assignment. */
  name: string;
  /** The move payload. */
  body?: MoveAssignmentRequest;
}

/** Parameters for `splitCapacityCommitment`. */
export interface SplitCapacityCommitmentParams extends CommonQuery {
  /** Required. Resource name of the capacity commitment. */
  name: string;
  /** The split payload. */
  body?: SplitCapacityCommitmentRequest;
}

/** Parameters for `listAssignments`. */
export interface ListAssignmentsParams extends CommonQuery, PageQuery {
  /** Required. Parent resource name of the reservation. */
  parent: string;
}

/** Parameters for `createAssignment`. */
export interface CreateAssignmentParams extends CommonQuery {
  /** Required. Parent resource name of the assignment. */
  parent: string;
  /** The optional assignment ID. */
  assignmentId?: string;
  /** The assignment payload. */
  body?: Assignment;
}

/** Parameters for `listCapacityCommitments`. */
export interface ListCapacityCommitmentsParams extends CommonQuery, PageQuery {
  /** Required. Resource name of the parent reservation. */
  parent: string;
}

/** Parameters for `createCapacityCommitment`. */
export interface CreateCapacityCommitmentParams extends CommonQuery {
  /** Required. Resource name of the parent reservation. */
  parent: string;
  /** The optional capacity commitment ID. */
  capacityCommitmentId?: string;
  /** Fail if another project in the org has a capacity commitment. */
  enforceSingleAdminProjectPerOrg?: boolean;
  /** The capacity commitment payload. */
  body?: CapacityCommitment;
}

/** Parameters for `mergeCapacityCommitments`. */
export interface MergeCapacityCommitmentsParams extends CommonQuery {
  /** Parent that identifies admin project and location. */
  parent: string;
  /** The merge payload. */
  body?: MergeCapacityCommitmentsRequest;
}

/** Parameters for `listReservations`. */
export interface ListReservationsParams extends CommonQuery, PageQuery {
  /** Required. Parent containing project and location. */
  parent: string;
}

/** Parameters for `createReservation`. */
export interface CreateReservationParams extends CommonQuery {
  /** Required. Project and location, e.g. `projects/myproject/locations/US`. */
  parent: string;
  /** The reservation ID. */
  reservationId?: string;
  /** The reservation payload. */
  body?: Reservation;
}

/** Parameters for `searchAllAssignments`. */
export interface SearchAllAssignmentsParams extends CommonQuery, PageQuery {
  /** Required. Resource name with location, e.g. `projects/-/locations/US`. */
  parent: string;
  /** Resource name of the assignee, e.g. `projects/myproject`. */
  query?: string;
}

/** Parameters for `searchAssignments` (deprecated). */
export interface SearchAssignmentsParams extends CommonQuery, PageQuery {
  /** Required. Resource name of the admin project and location. */
  parent: string;
  /** Resource name of the assignee, e.g. `projects/myproject`. */
  query?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Bearer token sent as `Authorization` when provided. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://bigqueryreservation.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([^}]+)\}/g;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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

/** Expand `{name}` style path templates, encoding each segment but keeping slashes. */
export function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(PATH_PARAM, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return value
      .split("/")
      .map((segment) => encodeURIComponent(segment))
      .join("/");
  });
}

function toQuery(common: CommonQuery, extra: Record<string, QueryValue> = {}): Record<string, QueryValue> {
  return {
    "$.xgafv": common.xgafv,
    access_token: common.accessToken,
    alt: common.alt,
    callback: common.callback,
    fields: common.fields,
    key: common.key,
    oauth_token: common.oauthToken,
    prettyPrint: common.prettyPrint,
    quotaUser: common.quotaUser,
    uploadType: common.uploadType,
    upload_protocol: common.uploadProtocol,
    ...extra,
  };
}

function paging(params: PageQuery): Record<string, QueryValue> {
  return { pageSize: params.pageSize, pageToken: params.pageToken };
}

/**
 * Typed client for the BigQuery Reservation API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const reservation = await client.getReservation({ name: "projects/p/locations/US/reservations/r" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly accessToken: string | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.accessToken = options.accessToken;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v1/{name}` — deletes an assignment. */
  async deleteAssignment(params: DeleteAssignmentParams, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>(
      "DELETE",
      expandPath("/v1/{name}", { name: params.name }),
      toQuery(params, { force: params.force }),
      undefined,
      options
    );
  }

  /** `GET /v1/{name}` — returns information about the reservation. */
  async getReservation(params: GetReservationParams, options: RequestOptions = {}): Promise<Reservation> {
    return this.request<Reservation>(
      "GET",
      expandPath("/v1/{name}", { name: params.name }),
      toQuery(params),
      undefined,
      options
    );
  }

  /** `PATCH /v1/{name}` — updates an existing assignment. */
  async patchAssignment(params: PatchAssignmentParams, options: RequestOptions = {}): Promise<Assignment> {
    return this.request<Assignment>(
      "PATCH",
      expandPath("/v1/{name}", { name: params.name }),
      toQuery(params, { updateMask: params.updateMask }),
      params.body,
      options
    );
  }

  /** `POST /v1/{name}:move` — moves an assignment under a new reservation. */
  async moveAssignment(params: MoveAssignmentParams, options: RequestOptions = {}): Promise<Assignment> {
    return this.request<Assignment>(
      "POST",
      expandPath("/v1/{name}:move", { name: params.name }),
      toQuery(params),
      params.body,
      options
    );
  }

  /** `POST /v1/{name}:split` — splits a capacity commitment in two. */
  async splitCapacityCommitment(
    params: SplitCapacityCommitmentParams,
    options: RequestOptions = {}
  ): Promise<SplitCapacityCommitmentResponse> {
    return this.request<SplitCapacityCommitmentResponse>(
      "POST",
      expandPath("/v1/{name}:split", { name: params.name }),
      toQuery(params),
      params.body,
      options
    );
  }

  /** `GET /v1/{parent}/assignments` — lists assignments. */
  async listAssignments(
    params: ListAssignmentsParams,
    options: RequestOptions = {}
  ): Promise<ListAssignmentsResponse> {
    return this.request<ListAssignmentsResponse>(
      "GET",
      expandPath("/v1/{parent}/assignments", { parent: params.parent }),
      toQuery(params, paging(params)),
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/assignments` — creates an assignment. */
  async createAssignment(params: CreateAssignmentParams, options: RequestOptions = {}): Promise<Assignment> {
    return this.request<Assignment>(
      "POST",
      expandPath("/v1/{parent}/assignments", { parent: params.parent }),
      toQuery(params, { assignmentId: params.assignmentId }),
      params.body,
      options
    );
  }

  /** `GET /v1/{parent}/capacityCommitments` — lists capacity commitments. */
  async listCapacityCommitments(
    params: ListCapacityCommitmentsParams,
    options: RequestOptions = {}
  ): Promise<ListCapacityCommitmentsResponse> {
    return this.request<ListCapacityCommitmentsResponse>(
      "GET",
      expandPath("/v1/{parent}/capacityCommitments", { parent: params.parent }),
      toQuery(params, paging(params)),
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/capacityCommitments` — creates a capacity commitment. */
  async createCapacityCommitment(
    params: CreateCapacityCommitmentParams,
    options: RequestOptions = {}
  ): Promise<CapacityCommitment> {
    return this.request<CapacityCommitment>(
      "POST",
      expandPath("/v1/{parent}/capacityCommitments", { parent: params.parent }),
      toQuery(params, {
        capacityCommitmentId: params.capacityCommitmentId,
        enforceSingleAdminProjectPerOrg: params.enforceSingleAdminProjectPerOrg,
      }),
      params.body,
      options
    );
  }

  /** `POST /v1/{parent}/capacityCommitments:merge` — merges capacity commitments. */
  async mergeCapacityCommitments(
    params: MergeCapacityCommitmentsParams,
    options: RequestOptions = {}
  ): Promise<CapacityCommitment> {
    return this.request<CapacityCommitment>(
      "POST",
      expandPath("/v1/{parent}/capacityCommitments:merge", { parent: params.parent }),
      toQuery(params),
      params.body,
      options
    );
  }

  /** `GET /v1/{parent}/reservations` — lists reservations. */
  async listReservations(
    params: ListReservationsParams,
    options: RequestOptions = {}
  ): Promise<ListReservationsResponse> {
    return this.request<ListReservationsResponse>(
      "GET",
      expandPath("/v1/{parent}/reservations", { parent: params.parent }),
      toQuery(params, paging(params)),
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/reservations` — creates a reservation. */
  async createReservation(
    params: CreateReservationParams,
    options: RequestOptions = {}
  ): Promise<Reservation> {
    return this.request<Reservation>(
      "POST",
      expandPath("/v1/{parent}/reservations", { parent: params.parent }),
      toQuery(params, { reservationId: params.reservationId }),
      params.body,
      options
    );
  }

  /** `GET /v1/{parent}:searchAllAssignments` — searches assignments across a hierarchy. */
  async searchAllAssignments(
    params: SearchAllAssignmentsParams,
    options: RequestOptions = {}
  ): Promise<SearchAllAssignmentsResponse> {
    return this.request<SearchAllAssignmentsResponse>(
      "GET",
      expandPath("/v1/{parent}:searchAllAssignments", { parent: params.parent }),
      toQuery(params, { ...paging(params), query: params.query }),
      undefined,
      options
    );
  }

  /** `GET /v1/{parent}:searchAssignments` — deprecated assignment search. */
  async searchAssignments(
    params: SearchAssignmentsParams,
    options: RequestOptions = {}
  ): Promise<SearchAssignmentsResponse> {
    return this.request<SearchAssignmentsResponse>(
      "GET",
      expandPath("/v1/{parent}:searchAssignments", { parent: params.parent }),
      toQuery(params, { ...paging(params), query: params.query }),
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined && this.accessToken !== "") {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const payload = body === undefined ? undefined : JSON.stringify(body);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
