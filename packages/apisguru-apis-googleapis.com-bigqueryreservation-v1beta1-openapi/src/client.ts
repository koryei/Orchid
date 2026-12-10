/**
 * Zero-dependency TypeScript SDK for the BigQuery Reservation API (v1beta1).
 *
 * Uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`), so it
 * runs unchanged in browsers, Bun, Deno and Node 18+.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** Query parameters shared by every BigQuery Reservation operation. */
export interface CommonQuery {
  readonly "$.xgafv"?: "1" | "2";
  readonly access_token?: string;
  readonly alt?: "json" | "media" | "proto";
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauth_token?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly upload_protocol?: string;
  readonly uploadType?: string;
}

export type QueryValue = string | number | boolean | undefined | null;
export type QueryParams = { readonly [key: string]: QueryValue };

export interface Assignment {
  readonly assignee?: string;
  readonly jobType?: "JOB_TYPE_UNSPECIFIED" | "PIPELINE" | "QUERY" | "ML_EXTERNAL";
  readonly name?: string;
  readonly state?: "STATE_UNSPECIFIED" | "PENDING" | "ACTIVE";
}

export interface CapacityCommitment {
  readonly commitmentEndTime?: string;
  readonly commitmentStartTime?: string;
  readonly failureStatus?: Status;
  readonly multiRegionAuxiliary?: boolean;
  readonly name?: string;
  readonly plan?: "COMMITMENT_PLAN_UNSPECIFIED" | "FLEX" | "TRIAL" | "MONTHLY" | "ANNUAL";
  readonly renewalPlan?: "COMMITMENT_PLAN_UNSPECIFIED" | "FLEX" | "TRIAL" | "MONTHLY" | "ANNUAL";
  readonly slotCount?: string;
  readonly state?: "STATE_UNSPECIFIED" | "PENDING" | "ACTIVE" | "FAILED";
}

export interface Reservation {
  readonly concurrency?: string;
  readonly creationTime?: string;
  readonly ignoreIdleSlots?: boolean;
  readonly multiRegionAuxiliary?: boolean;
  readonly name?: string;
  readonly slotCapacity?: string;
  readonly updateTime?: string;
}

export interface TableReference {
  readonly datasetId?: string;
  readonly projectId?: string;
  readonly tableId?: string;
}

export interface BiReservation {
  readonly name?: string;
  readonly preferredTables?: TableReference[];
  readonly size?: string;
  readonly updateTime?: string;
}

export interface Status {
  readonly code?: number;
  readonly details?: Array<{ readonly [key: string]: Json }>;
  readonly message?: string;
}

export interface EmptyMessage {
  readonly [key: string]: never;
}

export interface ListAssignmentsResponse {
  readonly assignments?: Assignment[];
  readonly nextPageToken?: string;
}

export interface ListCapacityCommitmentsResponse {
  readonly capacityCommitments?: CapacityCommitment[];
  readonly nextPageToken?: string;
}

export interface ListReservationsResponse {
  readonly nextPageToken?: string;
  readonly reservations?: Reservation[];
}

export interface SearchAssignmentsResponse {
  readonly assignments?: Assignment[];
  readonly nextPageToken?: string;
}

export interface MergeCapacityCommitmentsRequest {
  readonly capacityCommitmentIds?: string[];
}

export interface MoveAssignmentRequest {
  readonly destinationId?: string;
}

export interface SplitCapacityCommitmentRequest {
  readonly slotCount?: string;
}

export interface SplitCapacityCommitmentResponse {
  readonly first?: CapacityCommitment;
  readonly second?: CapacityCommitment;
}

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly apiKey?: string;
  readonly token?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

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
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) throw new Error(`Unsafe characters in header ${name}`);
  return value;
}

function encodePathSegment(value: string): string {
  if (value.length === 0 || value.includes("..") || value.includes("\\") || UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: { readonly [key: string]: string },
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodePathSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) throw new Error("Resolved URL escaped the configured origin");
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "DELETE",
    path: "/v1beta1/{name}",
    operationId: "bigqueryreservation.projects.locations.reservations.assignments.delete",
  },
  {
    method: "GET",
    path: "/v1beta1/{name}",
    operationId: "bigqueryreservation.projects.locations.reservations.get",
  },
  {
    method: "PATCH",
    path: "/v1beta1/{name}",
    operationId: "bigqueryreservation.projects.locations.reservations.assignments.patch",
  },
  {
    method: "POST",
    path: "/v1beta1/{name}:move",
    operationId: "bigqueryreservation.projects.locations.reservations.assignments.move",
  },
  {
    method: "POST",
    path: "/v1beta1/{name}:split",
    operationId: "bigqueryreservation.projects.locations.capacityCommitments.split",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/assignments",
    operationId: "bigqueryreservation.projects.locations.reservations.assignments.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/assignments",
    operationId: "bigqueryreservation.projects.locations.reservations.assignments.create",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/capacityCommitments",
    operationId: "bigqueryreservation.projects.locations.capacityCommitments.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/capacityCommitments",
    operationId: "bigqueryreservation.projects.locations.capacityCommitments.create",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/capacityCommitments:merge",
    operationId: "bigqueryreservation.projects.locations.capacityCommitments.merge",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/reservations",
    operationId: "bigqueryreservation.projects.locations.reservations.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/reservations",
    operationId: "bigqueryreservation.projects.locations.reservations.create",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}:searchAssignments",
    operationId: "bigqueryreservation.projects.locations.searchAssignments",
  },
];

export class BigQueryReservationClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.apiKey) headers["X-Goog-Api-Key"] = assertSafeHeader("X-Goog-Api-Key", config.apiKey);
    if (config.token) headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.token)}`;
    this.defaultHeaders = headers;
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<unknown> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, options?.query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      let body: string | undefined;
      if (options?.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), { method, headers, body, signal: controller.signal });
        const text = await response.text();
        if (response.ok) return parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(`BigQuery Reservation request failed with status ${response.status}`, response.status, parseBody(text));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  private async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<T> {
    const payload = await this.send(method, pathTemplate, pathParams, options);
    return payload as T;
  }

  /** Deletes an assignment. */
  deleteAssignment(name: string, params?: { readonly force?: boolean } & CommonQuery): Promise<EmptyMessage> {
    return this.request<EmptyMessage>("DELETE", "/v1beta1/{name}", { name }, { query: { ...params } });
  }

  /** Returns information about the reservation. */
  getReservation(name: string, params?: CommonQuery): Promise<Reservation> {
    return this.request<Reservation>("GET", "/v1beta1/{name}", { name }, { query: { ...params } });
  }

  /** Updates an existing assignment (only `priority` is mutable). */
  patchAssignment(
    name: string,
    assignment: Assignment,
    params?: { readonly updateMask?: string } & CommonQuery
  ): Promise<Assignment> {
    return this.request<Assignment>("PATCH", "/v1beta1/{name}", { name }, { body: assignment, query: { ...params } });
  }

  /** Moves an assignment under a new reservation. */
  moveAssignment(name: string, move: MoveAssignmentRequest, params?: CommonQuery): Promise<Assignment> {
    return this.request<Assignment>("POST", "/v1beta1/{name}:move", { name }, { body: move, query: { ...params } });
  }

  /** Splits a capacity commitment into two commitments. */
  splitCapacityCommitment(
    name: string,
    split: SplitCapacityCommitmentRequest,
    params?: CommonQuery
  ): Promise<SplitCapacityCommitmentResponse> {
    return this.request<SplitCapacityCommitmentResponse>("POST", "/v1beta1/{name}:split", { name }, {
      body: split,
      query: { ...params },
    });
  }

  /** Lists assignments under a reservation. */
  listAssignments(
    parent: string,
    params?: { readonly pageSize?: number; readonly pageToken?: string } & CommonQuery
  ): Promise<ListAssignmentsResponse> {
    return this.request<ListAssignmentsResponse>("GET", "/v1beta1/{parent}/assignments", { parent }, {
      query: { ...params },
    });
  }

  /** Creates an assignment. */
  createAssignment(
    parent: string,
    assignment: Assignment,
    params?: { readonly assignmentId?: string } & CommonQuery
  ): Promise<Assignment> {
    return this.request<Assignment>("POST", "/v1beta1/{parent}/assignments", { parent }, {
      body: assignment,
      query: { ...params },
    });
  }

  /** Lists capacity commitments for the admin project. */
  listCapacityCommitments(
    parent: string,
    params?: { readonly pageSize?: number; readonly pageToken?: string } & CommonQuery
  ): Promise<ListCapacityCommitmentsResponse> {
    return this.request<ListCapacityCommitmentsResponse>("GET", "/v1beta1/{parent}/capacityCommitments", { parent }, {
      query: { ...params },
    });
  }

  /** Creates a capacity commitment. */
  createCapacityCommitment(
    parent: string,
    commitment: CapacityCommitment,
    params?: {
      readonly capacityCommitmentId?: string;
      readonly enforceSingleAdminProjectPerOrg?: boolean;
    } & CommonQuery
  ): Promise<CapacityCommitment> {
    return this.request<CapacityCommitment>("POST", "/v1beta1/{parent}/capacityCommitments", { parent }, {
      body: commitment,
      query: { ...params },
    });
  }

  /** Merges capacity commitments of the same plan. */
  mergeCapacityCommitments(
    parent: string,
    merge: MergeCapacityCommitmentsRequest,
    params?: CommonQuery
  ): Promise<CapacityCommitment> {
    return this.request<CapacityCommitment>("POST", "/v1beta1/{parent}/capacityCommitments:merge", { parent }, {
      body: merge,
      query: { ...params },
    });
  }

  /** Lists reservations for a project and location. */
  listReservations(
    parent: string,
    params?: { readonly filter?: string; readonly pageSize?: number; readonly pageToken?: string } & CommonQuery
  ): Promise<ListReservationsResponse> {
    return this.request<ListReservationsResponse>("GET", "/v1beta1/{parent}/reservations", { parent }, {
      query: { ...params },
    });
  }

  /** Creates a reservation. */
  createReservation(
    parent: string,
    reservation: Reservation,
    params?: { readonly reservationId?: string } & CommonQuery
  ): Promise<Reservation> {
    return this.request<Reservation>("POST", "/v1beta1/{parent}/reservations", { parent }, {
      body: reservation,
      query: { ...params },
    });
  }

  /** Looks up assignments for a resource in a region. */
  searchAssignments(
    parent: string,
    params?: { readonly pageSize?: number; readonly pageToken?: string; readonly query?: string } & CommonQuery
  ): Promise<SearchAssignmentsResponse> {
    return this.request<SearchAssignmentsResponse>("GET", "/v1beta1/{parent}:searchAssignments", { parent }, {
      query: { ...params },
    });
  }
}

export function createClient(config: ClientConfig = {}): BigQueryReservationClient {
  return new BigQueryReservationClient(config);
}
