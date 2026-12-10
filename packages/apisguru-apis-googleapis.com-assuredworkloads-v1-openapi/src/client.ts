/**
 * Zero-dependency TypeScript SDK for the Google Assured Workloads API
 * (`apisguru-apis-googleapis.com-assuredworkloads-v1-openapi`).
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
  { method: "DELETE", path: "/v1/{name}", operationId: "assuredworkloads.organizations.locations.workloads.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "assuredworkloads.organizations.locations.workloads.violations.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "assuredworkloads.organizations.locations.workloads.patch" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "assuredworkloads.organizations.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:acknowledge", operationId: "assuredworkloads.organizations.locations.workloads.violations.acknowledge" },
  { method: "POST", path: "/v1/{name}:enableResourceMonitoring", operationId: "assuredworkloads.organizations.locations.workloads.enableResourceMonitoring" },
  { method: "PATCH", path: "/v1/{name}:mutatePartnerPermissions", operationId: "assuredworkloads.organizations.locations.workloads.mutatePartnerPermissions" },
  { method: "POST", path: "/v1/{name}:restrictAllowedResources", operationId: "assuredworkloads.organizations.locations.workloads.restrictAllowedResources" },
  { method: "GET", path: "/v1/{parent}/violations", operationId: "assuredworkloads.organizations.locations.workloads.violations.list" },
  { method: "GET", path: "/v1/{parent}/workloads", operationId: "assuredworkloads.organizations.locations.workloads.list" },
  { method: "POST", path: "/v1/{parent}/workloads", operationId: "assuredworkloads.organizations.locations.workloads.create" },
  { method: "GET", path: "/v1/{target}:analyzeWorkloadMove", operationId: "assuredworkloads.organizations.locations.workloads.analyzeWorkloadMove" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly string[];

/** Loosely typed JSON object returned by the Google API surface. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Empty protobuf response (`google.protobuf.Empty`). */
export interface EmptyResponse extends JsonObject {}

/** A long-running operation (`google.longrunning.Operation`). */
export interface Operation extends JsonObject {
  readonly name?: string;
  readonly done?: boolean;
  readonly metadata?: unknown;
  readonly response?: unknown;
  readonly error?: unknown;
}

/** A Workload resource. */
export interface Workload extends JsonObject {
  readonly name?: string;
  readonly displayName?: string;
  readonly complianceRegime?: string;
  readonly billingAccount?: string;
  readonly etag?: string;
  readonly labels?: Readonly<Record<string, string>>;
  readonly partner?: string;
  readonly violationNotificationsEnabled?: boolean;
}

/** A Workload monitoring Violation. */
export interface Violation extends JsonObject {
  readonly name?: string;
  readonly state?: string;
  readonly violationType?: string;
  readonly category?: string;
  readonly description?: string;
  readonly acknowledged?: boolean;
  readonly nonCompliantOrgPolicy?: string;
  readonly resourceName?: string;
  readonly resourceType?: string;
}

/** Page of Workloads. */
export interface WorkloadList extends JsonObject {
  readonly workloads?: readonly Workload[];
  readonly nextPageToken?: string;
}

/** Page of Violations. */
export interface ViolationList extends JsonObject {
  readonly violations?: readonly Violation[];
  readonly nextPageToken?: string;
}

/** Page of long-running operations. */
export interface OperationList extends JsonObject {
  readonly operations?: readonly Operation[];
  readonly nextPageToken?: string;
}

/** Response of the violation acknowledgement call. */
export interface AcknowledgeViolationResponse extends JsonObject {}

/** Response of the hypothetical workload move analysis. */
export interface AnalyzeWorkloadMoveResponse extends JsonObject {
  readonly assetMoveAnalyses?: readonly JsonObject[];
  readonly nextPageToken?: string;
}

/** Query parameters shared by every operation of the API. */
export interface CommonParams {
  /** V1 error format (`$.xgafv`). */
  xgafv?: "1" | "2";
  /** OAuth access token (`access_token`). */
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user (`oauth_token`). */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary string assigned to a user for quota purposes. */
  quotaUser?: string;
  /** Upload protocol for media. */
  uploadProtocol?: string;
  /** Legacy upload protocol for media. */
  uploadType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth access token sent as the `access_token` query parameter. */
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

const DEFAULT_BASE_URL = "https://assuredworkloads.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(key: string, value: string): string {
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error(`Invalid path segment for "${key}"`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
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

function commonQuery(params: CommonParams | undefined): Record<string, QueryValue> {
  if (!params) {
    return {};
  }
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/** Parameters of `DELETE /v1/{name}`. */
export interface DeleteWorkloadParams extends CommonParams {
  /** `organizations/{org}/locations/{location}/workloads/{workload}`. */
  name: string;
  /** Optional etag that must match the server's etag. */
  etag?: string;
}

/** Parameters of `GET /v1/{name}` (violation lookup). */
export interface GetViolationParams extends CommonParams {
  /** Resource name of the Violation. */
  name: string;
}

/** Parameters of `PATCH /v1/{name}`. */
export interface PatchWorkloadParams extends CommonParams {
  name: string;
  /** Required field mask of the update. */
  updateMask?: string;
  /** Partial Workload to merge into the existing one. */
  body: JsonObject;
}

/** Parameters of `GET /v1/{name}/operations`. */
export interface ListOperationsParams extends CommonParams {
  /** Parent resource name of the operations. */
  name: string;
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters of `POST /v1/{name}:acknowledge`. */
export interface AcknowledgeViolationParams extends CommonParams {
  name: string;
  /** Acknowledge payload (`comment`, `acknowledgeType`, ...). */
  body: JsonObject;
}

/** Parameters of `POST /v1/{name}:enableResourceMonitoring`. */
export interface EnableResourceMonitoringParams extends CommonParams {
  name: string;
}

/** Parameters of `PATCH /v1/{name}:mutatePartnerPermissions`. */
export interface MutatePartnerPermissionsParams extends CommonParams {
  name: string;
  body: JsonObject;
}

/** Parameters of `POST /v1/{name}:restrictAllowedResources`. */
export interface RestrictAllowedResourcesParams extends CommonParams {
  name: string;
  body: JsonObject;
}

/** Parameters of `GET /v1/{parent}/violations`. */
export interface ListViolationsParams extends CommonParams {
  parent: string;
  filter?: string;
  intervalEndTime?: string;
  intervalStartTime?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters of `GET /v1/{parent}/workloads`. */
export interface ListWorkloadsParams extends CommonParams {
  parent: string;
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters of `POST /v1/{parent}/workloads`. */
export interface CreateWorkloadParams extends CommonParams {
  parent: string;
  externalId?: string;
  body: JsonObject;
}

/** Parameters of `GET /v1/{target}:analyzeWorkloadMove`. */
export interface AnalyzeWorkloadMoveParams extends CommonParams {
  target: string;
  assetTypes?: readonly string[];
  pageSize?: number;
  pageToken?: string;
  project?: string;
}

/**
 * Typed client for the Assured Workloads API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const page = await client.listWorkloads({ parent: "organizations/123/locations/us-east1" });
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
  buildUrl(
    path: string,
    pathParams: Readonly<Record<string, string>> = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const resolved = relative.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodePathValue(key, value);
    });
    const url = new URL(`${base}${resolved}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, item);
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v1/{name}` — deletes a workload. */
  async deleteWorkload(params: DeleteWorkloadParams, options: RequestOptions = {}): Promise<EmptyResponse> {
    return this.send<EmptyResponse>("DELETE", "/v1/{name}", { name: params.name }, { ...commonQuery(params), etag: params.etag }, undefined, options);
  }

  /** `GET /v1/{name}` — retrieves a violation by resource name. */
  async getViolation(params: GetViolationParams, options: RequestOptions = {}): Promise<Violation> {
    return this.send<Violation>("GET", "/v1/{name}", { name: params.name }, commonQuery(params), undefined, options);
  }

  /** `PATCH /v1/{name}` — updates an existing workload. */
  async patchWorkload(params: PatchWorkloadParams, options: RequestOptions = {}): Promise<Workload> {
    return this.send<Workload>("PATCH", "/v1/{name}", { name: params.name }, { ...commonQuery(params), updateMask: params.updateMask }, params.body, options);
  }

  /** `GET /v1/{name}/operations` — lists long-running operations. */
  async listOperations(params: ListOperationsParams, options: RequestOptions = {}): Promise<OperationList> {
    return this.send<OperationList>(
      "GET",
      "/v1/{name}/operations",
      { name: params.name },
      { ...commonQuery(params), filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:acknowledge` — acknowledges an existing violation. */
  async acknowledgeViolation(params: AcknowledgeViolationParams, options: RequestOptions = {}): Promise<AcknowledgeViolationResponse> {
    return this.send<AcknowledgeViolationResponse>("POST", "/v1/{name}:acknowledge", { name: params.name }, commonQuery(params), params.body, options);
  }

  /** `POST /v1/{name}:enableResourceMonitoring` — enables violation monitoring. */
  async enableResourceMonitoring(params: EnableResourceMonitoringParams, options: RequestOptions = {}): Promise<EmptyResponse> {
    return this.send<EmptyResponse>("POST", "/v1/{name}:enableResourceMonitoring", { name: params.name }, commonQuery(params), undefined, options);
  }

  /** `PATCH /v1/{name}:mutatePartnerPermissions` — updates partner permissions. */
  async mutatePartnerPermissions(params: MutatePartnerPermissionsParams, options: RequestOptions = {}): Promise<Workload> {
    return this.send<Workload>("PATCH", "/v1/{name}:mutatePartnerPermissions", { name: params.name }, commonQuery(params), params.body, options);
  }

  /** `POST /v1/{name}:restrictAllowedResources` — restricts allowed resources. */
  async restrictAllowedResources(params: RestrictAllowedResourcesParams, options: RequestOptions = {}): Promise<EmptyResponse> {
    return this.send<EmptyResponse>("POST", "/v1/{name}:restrictAllowedResources", { name: params.name }, commonQuery(params), params.body, options);
  }

  /** `GET /v1/{parent}/violations` — lists violations of a workload. */
  async listViolations(params: ListViolationsParams, options: RequestOptions = {}): Promise<ViolationList> {
    return this.send<ViolationList>(
      "GET",
      "/v1/{parent}/violations",
      { parent: params.parent },
      {
        ...commonQuery(params),
        filter: params.filter,
        "interval.endTime": params.intervalEndTime,
        "interval.startTime": params.intervalStartTime,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      undefined,
      options
    );
  }

  /** `GET /v1/{parent}/workloads` — lists workloads under a CRM node. */
  async listWorkloads(params: ListWorkloadsParams, options: RequestOptions = {}): Promise<WorkloadList> {
    return this.send<WorkloadList>(
      "GET",
      "/v1/{parent}/workloads",
      { parent: params.parent },
      { ...commonQuery(params), filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/workloads` — creates a workload. */
  async createWorkload(params: CreateWorkloadParams, options: RequestOptions = {}): Promise<Operation> {
    return this.send<Operation>(
      "POST",
      "/v1/{parent}/workloads",
      { parent: params.parent },
      { ...commonQuery(params), externalId: params.externalId },
      params.body,
      options
    );
  }

  /** `GET /v1/{target}:analyzeWorkloadMove` — analyzes a hypothetical resource move. */
  async analyzeWorkloadMove(params: AnalyzeWorkloadMoveParams, options: RequestOptions = {}): Promise<AnalyzeWorkloadMoveResponse> {
    return this.send<AnalyzeWorkloadMoveResponse>(
      "GET",
      "/v1/{target}:analyzeWorkloadMove",
      { target: params.target },
      {
        ...commonQuery(params),
        assetTypes: params.assetTypes,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        project: params.project,
      },
      undefined,
      options
    );
  }

  private async send<T>(
    method: string,
    path: string,
    pathParams: Readonly<Record<string, string>>,
    query: Readonly<Record<string, QueryValue>>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const effectiveQuery: Record<string, QueryValue> = { ...query };
    if (effectiveQuery.key === undefined && this.apiKey !== undefined) {
      effectiveQuery.key = this.apiKey;
    }
    if (effectiveQuery.access_token === undefined && this.accessToken !== undefined) {
      effectiveQuery.access_token = this.accessToken;
    }
    const url = this.buildUrl(path, pathParams, effectiveQuery);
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

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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
