/**
 * Zero-dependency TypeScript SDK for the Data Lineage API.
 *
 * Only Web Standards are used (`fetch`, `URL`, `Headers`, `AbortController`), so
 * the same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** Google API v1 system parameters shared by every operation. */
export interface SystemParams {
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

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export interface EntityReference {
  readonly fullyQualifiedName?: string;
}

export interface EventLink {
  readonly source?: EntityReference;
  readonly target?: EntityReference;
}

export interface LineageEvent {
  readonly name?: string;
  readonly startTime?: string;
  readonly endTime?: string;
  readonly links?: readonly EventLink[];
}

export interface Link {
  readonly name?: string;
  readonly startTime?: string;
  readonly endTime?: string;
  readonly source?: EntityReference;
  readonly target?: EntityReference;
}

export interface Origin {
  readonly name?: string;
  readonly sourceType?:
    | "SOURCE_TYPE_UNSPECIFIED"
    | "CUSTOM"
    | "BIGQUERY"
    | "DATA_FUSION"
    | "COMPOSER"
    | "LOOKER_STUDIO"
    | "DATAPROC";
}

export interface Process {
  readonly name?: string;
  readonly displayName?: string;
  readonly attributes?: { readonly [key: string]: Json };
  readonly origin?: Origin;
}

export interface Run {
  readonly name?: string;
  readonly displayName?: string;
  readonly startTime?: string;
  readonly endTime?: string;
  readonly state?: "UNKNOWN" | "STARTED" | "COMPLETED" | "FAILED" | "ABORTED";
  readonly attributes?: { readonly [key: string]: Json };
}

export interface ProcessLinkInfo {
  readonly link?: string;
  readonly startTime?: string;
  readonly endTime?: string;
}

export interface ProcessLinks {
  readonly process?: string;
  readonly links?: readonly ProcessLinkInfo[];
}

export interface BatchSearchLinkProcessesRequest {
  readonly links?: readonly string[];
  readonly pageSize?: number;
  readonly pageToken?: string;
}

export interface BatchSearchLinkProcessesResponse {
  readonly processLinks?: readonly ProcessLinks[];
  readonly nextPageToken?: string;
}

export interface SearchLinksRequest {
  readonly source?: EntityReference;
  readonly target?: EntityReference;
  readonly pageSize?: number;
  readonly pageToken?: string;
}

export interface SearchLinksResponse {
  readonly links?: readonly Link[];
  readonly nextPageToken?: string;
}

export interface ListLineageEventsResponse {
  readonly lineageEvents?: readonly LineageEvent[];
  readonly nextPageToken?: string;
}

export interface ListProcessesResponse {
  readonly processes?: readonly Process[];
  readonly nextPageToken?: string;
}

export interface ListRunsResponse {
  readonly runs?: readonly Run[];
  readonly nextPageToken?: string;
}

export interface OperationMetadata {
  readonly state?: "STATE_UNSPECIFIED" | "PENDING" | "RUNNING" | "SUCCEEDED" | "FAILED";
  readonly operationType?: "TYPE_UNSPECIFIED" | "DELETE" | "CREATE";
  readonly resource?: string;
  readonly resourceUuid?: string;
  readonly createTime?: string;
  readonly endTime?: string;
}

export interface RpcStatus {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly { readonly [key: string]: Json }[];
}

export interface Operation {
  readonly name?: string;
  readonly metadata?: { readonly [key: string]: Json };
  readonly done?: boolean;
  readonly error?: RpcStatus;
  readonly response?: { readonly [key: string]: Json };
}

export interface ListOperationsResponse {
  readonly operations?: readonly Operation[];
  readonly nextPageToken?: string;
}

export interface CancelOperationRequest {
  readonly [key: string]: never;
}

export type Empty = { readonly [key: string]: never };

export interface MutationOptions extends SystemParams {
  readonly body?: unknown;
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

const DEFAULT_BASE_URL = "https://datalineage.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) throw new Error(`Unsafe characters in header ${name}`);
  return value;
}

/**
 * Encodes a Google resource name used as a path parameter. Slash separated
 * segments are preserved, while traversal, control characters and empty
 * segments are rejected.
 */
function encodeResourceName(value: string): string {
  if (value.length === 0 || UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  const segments = value.split("/");
  const encoded: string[] = [];
  for (const segment of segments) {
    if (segment.length === 0 || segment === "." || segment === ".." || segment.includes("\\")) {
      throw new Error(`Unsafe path parameter: ${value}`);
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
}

function toQuery(params: SystemParams | undefined): Record<string, string> {
  const query: Record<string, string> = {};
  if (!params) return query;
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || key === "body") continue;
    query[key] = String(value);
  }
  return query;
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
  query?: { readonly [key: string]: string | number | boolean | undefined | null }
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodeResourceName(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) throw new Error("Resolved URL escaped the configured origin");
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
  }
  return url;
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "DELETE",
    path: "/v1/{name}",
    operationId: "datalineage.projects.locations.processes.runs.lineageEvents.delete",
  },
  {
    method: "GET",
    path: "/v1/{name}",
    operationId: "datalineage.projects.locations.processes.runs.lineageEvents.get",
  },
  {
    method: "PATCH",
    path: "/v1/{name}",
    operationId: "datalineage.projects.locations.processes.runs.patch",
  },
  {
    method: "GET",
    path: "/v1/{name}/operations",
    operationId: "datalineage.projects.locations.operations.list",
  },
  {
    method: "POST",
    path: "/v1/{name}:cancel",
    operationId: "datalineage.projects.locations.operations.cancel",
  },
  {
    method: "GET",
    path: "/v1/{parent}/lineageEvents",
    operationId: "datalineage.projects.locations.processes.runs.lineageEvents.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/lineageEvents",
    operationId: "datalineage.projects.locations.processes.runs.lineageEvents.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/processes",
    operationId: "datalineage.projects.locations.processes.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/processes",
    operationId: "datalineage.projects.locations.processes.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/runs",
    operationId: "datalineage.projects.locations.processes.runs.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/runs",
    operationId: "datalineage.projects.locations.processes.runs.create",
  },
  {
    method: "POST",
    path: "/v1/{parent}:batchSearchLinkProcesses",
    operationId: "datalineage.projects.locations.batchSearchLinkProcesses",
  },
  {
    method: "POST",
    path: "/v1/{parent}:searchLinks",
    operationId: "datalineage.projects.locations.searchLinks",
  },
];

export class DataLineageClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 15_000;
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
    pathParams: { readonly [key: string]: string } | undefined,
    params: MutationOptions | undefined
  ): Promise<unknown> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, toQuery(params));
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      let body: string | undefined;
      if (params?.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(params.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchImpl(url.toString(), {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) return parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(`Data Lineage request failed with status ${response.status}`, response.status, parseBody(text));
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
    params?: MutationOptions
  ): Promise<T> {
    const payload = await this.send(method, pathTemplate, pathParams, params);
    return payload as T;
  }

  /** `datalineage.projects.locations.processes.runs.lineageEvents.delete` */
  deleteLineageEvent(name: string, params: { readonly allowMissing?: boolean } & SystemParams = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1/{name}", { name }, { ...params });
  }

  /** `datalineage.projects.locations.processes.runs.lineageEvents.get` */
  getLineageEvent(name: string, params: SystemParams = {}): Promise<LineageEvent> {
    return this.request<LineageEvent>("GET", "/v1/{name}", { name }, { ...params });
  }

  /** `datalineage.projects.locations.processes.runs.patch` */
  patchRun(
    name: string,
    run: Run,
    params: { readonly allowMissing?: boolean; readonly updateMask?: string } & SystemParams = {}
  ): Promise<Run> {
    return this.request<Run>("PATCH", "/v1/{name}", { name }, { ...params, body: run });
  }

  /** `datalineage.projects.locations.operations.list` */
  listOperations(
    name: string,
    params: { readonly filter?: string; readonly pageSize?: number; readonly pageToken?: string } & SystemParams = {}
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>("GET", "/v1/{name}/operations", { name }, { ...params });
  }

  /** `datalineage.projects.locations.operations.cancel` */
  cancelOperation(
    name: string,
    request: CancelOperationRequest,
    params: SystemParams = {}
  ): Promise<Empty> {
    return this.request<Empty>("POST", "/v1/{name}:cancel", { name }, { ...params, body: request });
  }

  /** `datalineage.projects.locations.processes.runs.lineageEvents.list` */
  listLineageEvents(
    parent: string,
    params: { readonly pageSize?: number; readonly pageToken?: string } & SystemParams = {}
  ): Promise<ListLineageEventsResponse> {
    return this.request<ListLineageEventsResponse>("GET", "/v1/{parent}/lineageEvents", { parent }, { ...params });
  }

  /** `datalineage.projects.locations.processes.runs.lineageEvents.create` */
  createLineageEvent(
    parent: string,
    event: LineageEvent,
    params: { readonly requestId?: string } & SystemParams = {}
  ): Promise<LineageEvent> {
    return this.request<LineageEvent>("POST", "/v1/{parent}/lineageEvents", { parent }, { ...params, body: event });
  }

  /** `datalineage.projects.locations.processes.list` */
  listProcesses(
    parent: string,
    params: { readonly pageSize?: number; readonly pageToken?: string } & SystemParams = {}
  ): Promise<ListProcessesResponse> {
    return this.request<ListProcessesResponse>("GET", "/v1/{parent}/processes", { parent }, { ...params });
  }

  /** `datalineage.projects.locations.processes.create` */
  createProcess(
    parent: string,
    process: Process,
    params: { readonly requestId?: string } & SystemParams = {}
  ): Promise<Process> {
    return this.request<Process>("POST", "/v1/{parent}/processes", { parent }, { ...params, body: process });
  }

  /** `datalineage.projects.locations.processes.runs.list` */
  listRuns(
    parent: string,
    params: { readonly pageSize?: number; readonly pageToken?: string } & SystemParams = {}
  ): Promise<ListRunsResponse> {
    return this.request<ListRunsResponse>("GET", "/v1/{parent}/runs", { parent }, { ...params });
  }

  /** `datalineage.projects.locations.processes.runs.create` */
  createRun(
    parent: string,
    run: Run,
    params: { readonly requestId?: string } & SystemParams = {}
  ): Promise<Run> {
    return this.request<Run>("POST", "/v1/{parent}/runs", { parent }, { ...params, body: run });
  }

  /** `datalineage.projects.locations.batchSearchLinkProcesses` */
  batchSearchLinkProcesses(
    parent: string,
    request: BatchSearchLinkProcessesRequest,
    params: SystemParams = {}
  ): Promise<BatchSearchLinkProcessesResponse> {
    return this.request<BatchSearchLinkProcessesResponse>(
      "POST",
      "/v1/{parent}:batchSearchLinkProcesses",
      { parent },
      { ...params, body: request }
    );
  }

  /** `datalineage.projects.locations.searchLinks` */
  searchLinks(
    parent: string,
    request: SearchLinksRequest,
    params: SystemParams = {}
  ): Promise<SearchLinksResponse> {
    return this.request<SearchLinksResponse>("POST", "/v1/{parent}:searchLinks", { parent }, { ...params, body: request });
  }
}

export function createClient(config: ClientConfig = {}): DataLineageClient {
  return new DataLineageClient(config);
}
