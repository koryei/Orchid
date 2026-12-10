/**
 * Zero-dependency TypeScript SDK for the Google OS Config API
 * (`apisguru-apis-googleapis.com-osconfig-v1alpha-openapi`, v1alpha).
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
  { method: "DELETE", path: "/v1alpha/{name}", operationId: "osconfig.projects.locations.osPolicyAssignments.delete" },
  { method: "GET", path: "/v1alpha/{name}", operationId: "osconfig.projects.locations.osPolicyAssignments.operations.get" },
  { method: "PATCH", path: "/v1alpha/{name}", operationId: "osconfig.projects.locations.osPolicyAssignments.patch" },
  { method: "POST", path: "/v1alpha/{name}:cancel", operationId: "osconfig.projects.locations.osPolicyAssignments.operations.cancel" },
  { method: "GET", path: "/v1alpha/{name}:listRevisions", operationId: "osconfig.projects.locations.osPolicyAssignments.listRevisions" },
  { method: "GET", path: "/v1alpha/{parent}/instanceOSPoliciesCompliances", operationId: "osconfig.projects.locations.instanceOSPoliciesCompliances.list" },
  { method: "GET", path: "/v1alpha/{parent}/inventories", operationId: "osconfig.projects.locations.instances.inventories.list" },
  { method: "GET", path: "/v1alpha/{parent}/osPolicyAssignments", operationId: "osconfig.projects.locations.osPolicyAssignments.list" },
  { method: "POST", path: "/v1alpha/{parent}/osPolicyAssignments", operationId: "osconfig.projects.locations.osPolicyAssignments.create" },
  { method: "GET", path: "/v1alpha/{parent}/reports", operationId: "osconfig.projects.locations.instances.osPolicyAssignments.reports.list" },
  { method: "GET", path: "/v1alpha/{parent}/vulnerabilityReports", operationId: "osconfig.projects.locations.instances.vulnerabilityReports.list" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generic JSON object payload. */
export interface JsonMap {
  readonly [key: string]: unknown;
}

/** Google error status embedded in an operation. */
export interface Status extends JsonMap {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly JsonMap[];
}

/** A long-running operation returned by the OS Config API. */
export interface Operation extends JsonMap {
  readonly name?: string;
  readonly done?: boolean;
  readonly error?: Status;
  readonly metadata?: JsonMap;
  readonly response?: JsonMap;
}

/** Empty response body (`google.protobuf.Empty`). */
export interface Empty extends JsonMap {
  readonly [key: string]: unknown;
}

/** Request body for cancelling an operation. */
export interface CancelOperationRequest extends JsonMap {
  readonly [key: string]: unknown;
}

/** Fixed or percentage disruption value. */
export interface FixedOrPercent extends JsonMap {
  readonly fixed?: number;
  readonly percent?: number;
}

/** Rollout configuration of an OS policy assignment. */
export interface OSPolicyAssignmentRollout extends JsonMap {
  readonly disruptionBudget?: FixedOrPercent;
  readonly minWaitDuration?: string;
}

/** An OS policy assignment resource. */
export interface OSPolicyAssignment extends JsonMap {
  readonly name?: string;
  readonly description?: string;
  readonly etag?: string;
  readonly osPolicies?: readonly JsonMap[];
  readonly rollout?: OSPolicyAssignmentRollout;
  readonly revisionId?: string;
  readonly rolloutState?: string;
  readonly baseline?: boolean;
  readonly deleted?: boolean;
  readonly reconciling?: boolean;
}

/** Inventory of a VM instance. */
export interface Inventory extends JsonMap {
  readonly name?: string;
  readonly osInfo?: JsonMap;
  readonly items?: Record<string, JsonMap>;
  readonly updateTime?: string;
}

/** OS policies compliance data for a VM instance. */
export interface InstanceOSPoliciesCompliance extends JsonMap {
  readonly name?: string;
  readonly instance?: string;
  readonly state?: string;
  readonly detailedState?: string;
}

/** OS policy assignment report for a VM instance. */
export interface OSPolicyAssignmentReport extends JsonMap {
  readonly name?: string;
  readonly instance?: string;
  readonly osPolicyAssignment?: string;
  readonly updateTime?: string;
}

/** Vulnerability report for a VM instance. */
export interface VulnerabilityReport extends JsonMap {
  readonly name?: string;
  readonly updateTime?: string;
  readonly vulnerabilities?: readonly JsonMap[];
}

/** Paged response of instance OS policies compliances. */
export interface ListInstanceOSPoliciesCompliancesResponse extends JsonMap {
  readonly instanceOsPoliciesCompliances?: readonly InstanceOSPoliciesCompliance[];
  readonly nextPageToken?: string;
}

/** Paged response of inventories. */
export interface ListInventoriesResponse extends JsonMap {
  readonly inventories?: readonly Inventory[];
  readonly nextPageToken?: string;
}

/** Paged response of OS policy assignments. */
export interface ListOSPolicyAssignmentsResponse extends JsonMap {
  readonly osPolicyAssignments?: readonly OSPolicyAssignment[];
  readonly nextPageToken?: string;
}

/** Paged response of OS policy assignment revisions. */
export interface ListOSPolicyAssignmentRevisionsResponse extends JsonMap {
  readonly osPolicyAssignments?: readonly OSPolicyAssignment[];
  readonly nextPageToken?: string;
}

/** Paged response of OS policy assignment reports. */
export interface ListOSPolicyAssignmentReportsResponse extends JsonMap {
  readonly osPolicyAssignmentReports?: readonly OSPolicyAssignmentReport[];
  readonly nextPageToken?: string;
}

/** Paged response of vulnerability reports. */
export interface ListVulnerabilityReportsResponse extends JsonMap {
  readonly vulnerabilityReports?: readonly VulnerabilityReport[];
  readonly nextPageToken?: string;
}

/** Inventory detail level accepted by `view` query parameters. */
export type InventoryView = "INVENTORY_VIEW_UNSPECIFIED" | "BASIC" | "FULL";

/** Common Google API query parameters shared by every operation. */
export interface GoogleQueryParams {
  /** V1 error format (`$.xgafv`). */
  xgafv?: "1" | "2";
  /** OAuth access token query parameter. */
  access_token?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota purposes identifier. */
  quotaUser?: string;
  /** Legacy upload protocol. */
  uploadType?: string;
  /** Upload protocol. */
  uploadProtocol?: string;
}

/** Parameters addressing a single resource by `name`. */
export interface NameParams extends GoogleQueryParams {
  /** Resource name, e.g. `projects/p/locations/l/osPolicyAssignments/a`. */
  name: string;
}

/** Parameters addressing a collection by `parent`. */
export interface ParentParams extends GoogleQueryParams {
  /** Parent resource name, e.g. `projects/p/locations/l`. */
  parent: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth 2.0 bearer token. */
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

const DEFAULT_BASE_URL = "https://osconfig.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function expandPath(template: string, vars: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const value = vars[rawKey];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${rawKey}`);
    }
    return value
      .split("/")
      .map((segment) => {
        if (segment === "." || segment === "..") {
          throw new Error(`Invalid path segment: ${segment}`);
        }
        return encodeURIComponent(segment);
      })
      .join("/");
  });
}

function queryOf(params: GoogleQueryParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.access_token,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauth_token,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    uploadType: params.uploadType,
    uploadProtocol: params.uploadProtocol,
  };
}

/**
 * Typed client for the Google OS Config API (v1alpha).
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const inventories = await client.listInventories({ parent: "projects/p/locations/l" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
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

  /** `DELETE /v1alpha/{name}` — delete an OS policy assignment. */
  deleteOSPolicyAssignment(params: NameParams, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>(
      "DELETE",
      expandPath("/v1alpha/{name}", { name: params.name }),
      queryOf(params),
      undefined,
      options
    );
  }

  /** `GET /v1alpha/{name}` — get the latest state of a long-running operation. */
  getOperation(
    params: NameParams & { view?: InventoryView },
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "GET",
      expandPath("/v1alpha/{name}", { name: params.name }),
      { ...queryOf(params), view: params.view },
      undefined,
      options
    );
  }

  /** `PATCH /v1alpha/{name}` — update an existing OS policy assignment. */
  patchOSPolicyAssignment(
    params: NameParams & { updateMask?: string; body?: OSPolicyAssignment },
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "PATCH",
      expandPath("/v1alpha/{name}", { name: params.name }),
      { ...queryOf(params), updateMask: params.updateMask },
      params.body,
      options
    );
  }

  /** `POST /v1alpha/{name}:cancel` — cancel a long-running operation. */
  cancelOperation(
    params: NameParams & { body?: CancelOperationRequest },
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "POST",
      expandPath("/v1alpha/{name}:cancel", { name: params.name }),
      queryOf(params),
      params.body,
      options
    );
  }

  /** `GET /v1alpha/{name}:listRevisions` — list OS policy assignment revisions. */
  listOSPolicyAssignmentRevisions(
    params: NameParams & { pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<ListOSPolicyAssignmentRevisionsResponse> {
    return this.request<ListOSPolicyAssignmentRevisionsResponse>(
      "GET",
      expandPath("/v1alpha/{name}:listRevisions", { name: params.name }),
      { ...queryOf(params), pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `GET /v1alpha/{parent}/instanceOSPoliciesCompliances` — list OS policies compliance data. */
  listInstanceOSPoliciesCompliances(
    params: ParentParams & { filter?: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<ListInstanceOSPoliciesCompliancesResponse> {
    return this.request<ListInstanceOSPoliciesCompliancesResponse>(
      "GET",
      expandPath("/v1alpha/{parent}/instanceOSPoliciesCompliances", { parent: params.parent }),
      { ...queryOf(params), filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `GET /v1alpha/{parent}/inventories` — list inventory data for all VM instances. */
  listInventories(
    params: ParentParams & { filter?: string; pageSize?: number; pageToken?: string; view?: InventoryView },
    options: RequestOptions = {}
  ): Promise<ListInventoriesResponse> {
    return this.request<ListInventoriesResponse>(
      "GET",
      expandPath("/v1alpha/{parent}/inventories", { parent: params.parent }),
      {
        ...queryOf(params),
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        view: params.view,
      },
      undefined,
      options
    );
  }

  /** `GET /v1alpha/{parent}/osPolicyAssignments` — list OS policy assignments. */
  listOSPolicyAssignments(
    params: ParentParams & { pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<ListOSPolicyAssignmentsResponse> {
    return this.request<ListOSPolicyAssignmentsResponse>(
      "GET",
      expandPath("/v1alpha/{parent}/osPolicyAssignments", { parent: params.parent }),
      { ...queryOf(params), pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1alpha/{parent}/osPolicyAssignments` — create an OS policy assignment. */
  createOSPolicyAssignment(
    params: ParentParams & { osPolicyAssignmentId?: string; body?: OSPolicyAssignment },
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      expandPath("/v1alpha/{parent}/osPolicyAssignments", { parent: params.parent }),
      { ...queryOf(params), osPolicyAssignmentId: params.osPolicyAssignmentId },
      params.body,
      options
    );
  }

  /** `GET /v1alpha/{parent}/reports` — list OS policy assignment reports. */
  listOSPolicyAssignmentReports(
    params: ParentParams & { filter?: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<ListOSPolicyAssignmentReportsResponse> {
    return this.request<ListOSPolicyAssignmentReportsResponse>(
      "GET",
      expandPath("/v1alpha/{parent}/reports", { parent: params.parent }),
      { ...queryOf(params), filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `GET /v1alpha/{parent}/vulnerabilityReports` — list vulnerability reports. */
  listVulnerabilityReports(
    params: ParentParams & { filter?: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<ListVulnerabilityReportsResponse> {
    return this.request<ListVulnerabilityReportsResponse>(
      "GET",
      expandPath("/v1alpha/{parent}/vulnerabilityReports", { parent: params.parent }),
      { ...queryOf(params), filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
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
    const effectiveQuery: Record<string, QueryValue> = { ...query };
    if (this.apiKey !== undefined && effectiveQuery.key === undefined) {
      effectiveQuery.key = this.apiKey;
    }
    const url = this.buildUrl(path, effectiveQuery);
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
