/**
 * Zero-dependency TypeScript SDK for the OS Config API (`v1beta`).
 *
 * Patch management, patch compliance and configuration management for VM
 * instances. Uses only Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path templates shared by the endpoint manifest and the typed methods. */
const P = {
  effectiveGuestPolicy: "/v1beta/{instance}:lookupEffectiveGuestPolicy",
  byName: "/v1beta/{name}",
  cancel: "/v1beta/{name}:cancel",
  pause: "/v1beta/{name}:pause",
  resume: "/v1beta/{name}:resume",
  guestPolicies: "/v1beta/{parent}/guestPolicies",
  instanceDetails: "/v1beta/{parent}/instanceDetails",
  patchDeployments: "/v1beta/{parent}/patchDeployments",
  patchJobs: "/v1beta/{parent}/patchJobs",
  executePatchJobs: "/v1beta/{parent}/patchJobs:execute",
} as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: P.effectiveGuestPolicy,
    operationId: "osconfig.projects.zones.instances.lookupEffectiveGuestPolicy",
  },
  { method: "DELETE", path: P.byName, operationId: "osconfig.projects.patchDeployments.delete" },
  { method: "GET", path: P.byName, operationId: "osconfig.projects.patchJobs.get" },
  { method: "PATCH", path: P.byName, operationId: "osconfig.projects.patchDeployments.patch" },
  { method: "POST", path: P.cancel, operationId: "osconfig.projects.patchJobs.cancel" },
  { method: "POST", path: P.pause, operationId: "osconfig.projects.patchDeployments.pause" },
  { method: "POST", path: P.resume, operationId: "osconfig.projects.patchDeployments.resume" },
  { method: "GET", path: P.guestPolicies, operationId: "osconfig.projects.guestPolicies.list" },
  { method: "POST", path: P.guestPolicies, operationId: "osconfig.projects.guestPolicies.create" },
  {
    method: "GET",
    path: P.instanceDetails,
    operationId: "osconfig.projects.patchJobs.instanceDetails.list",
  },
  { method: "GET", path: P.patchDeployments, operationId: "osconfig.projects.patchDeployments.list" },
  { method: "POST", path: P.patchDeployments, operationId: "osconfig.projects.patchDeployments.create" },
  { method: "GET", path: P.patchJobs, operationId: "osconfig.projects.patchJobs.list" },
  { method: "POST", path: P.executePatchJobs, operationId: "osconfig.projects.patchJobs.execute" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Decoded JSON object returned by the API. */
export type JsonObject = Record<string, unknown>;

/** A guest configuration policy. */
export interface GuestPolicy {
  readonly name?: string;
  readonly description?: string;
  readonly etag?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly packages?: readonly JsonObject[];
  readonly recipes?: readonly JsonObject[];
  readonly packageRepositories?: readonly JsonObject[];
  readonly assignment?: JsonObject;
}

/** A patch deployment configuration. */
export interface PatchDeployment {
  readonly name?: string;
  readonly description?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly lastExecuteTime?: string;
  readonly duration?: string;
  readonly state?: string;
  readonly instanceFilter?: JsonObject;
  readonly patchConfig?: JsonObject;
  readonly rollout?: JsonObject;
  readonly oneTimeSchedule?: JsonObject;
  readonly recurringSchedule?: JsonObject;
}

/** A patch job, in progress or completed. */
export interface PatchJob {
  readonly name?: string;
  readonly displayName?: string;
  readonly description?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly state?: string;
  readonly dryRun?: boolean;
  readonly percentComplete?: number;
  readonly errorMessage?: string;
  readonly duration?: string;
  readonly instanceDetailsSummary?: JsonObject;
}

/** Per-instance patch details for a patch job. */
export interface PatchJobInstanceDetails {
  readonly name?: string;
  readonly instanceSystemId?: string;
  readonly state?: string;
  readonly failureReason?: string;
  readonly attemptCount?: string;
}

/** The effective guest policy that applies to a VM instance. */
export interface EffectiveGuestPolicy {
  readonly packages?: readonly JsonObject[];
  readonly packageRepositories?: readonly JsonObject[];
  readonly softwareRecipes?: readonly JsonObject[];
}

/** Response of `GET /v1beta/{parent}/guestPolicies`. */
export interface ListGuestPoliciesResponse {
  readonly guestPolicies?: readonly GuestPolicy[];
  readonly nextPageToken?: string;
}

/** Response of `GET /v1beta/{parent}/patchDeployments`. */
export interface ListPatchDeploymentsResponse {
  readonly patchDeployments?: readonly PatchDeployment[];
  readonly nextPageToken?: string;
}

/** Response of `GET /v1beta/{parent}/patchJobs`. */
export interface ListPatchJobsResponse {
  readonly patchJobs?: readonly PatchJob[];
  readonly nextPageToken?: string;
}

/** Response of `GET /v1beta/{parent}/instanceDetails`. */
export interface ListPatchJobInstanceDetailsResponse {
  readonly patchJobInstanceDetails?: readonly PatchJobInstanceDetails[];
  readonly nextPageToken?: string;
}

/** Request body for looking up the effective guest policy. */
export interface LookupEffectiveGuestPolicyRequest {
  readonly osArchitecture?: string;
  readonly osShortName?: string;
  readonly osVersion?: string;
}

/** Request body for executing a patch job. */
export interface ExecutePatchJobRequest {
  readonly description?: string;
  readonly displayName?: string;
  readonly dryRun?: boolean;
  readonly duration?: string;
  readonly instanceFilter?: JsonObject;
  readonly patchConfig?: JsonObject;
  readonly rollout?: JsonObject;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth 2.0 access token sent as a bearer header. */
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

/** Per-call options shared by every typed method. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly query?: Record<string, QueryValue>;
}

/** Options of the low-level {@link OrchidClient.call} dispatcher. */
export interface CallOptions extends RequestOptions {
  readonly pathParams?: Record<string, string>;
  readonly body?: unknown;
}

/** Pagination and filtering parameters accepted by list methods. */
export interface PageParams {
  readonly pageSize?: number;
  readonly pageToken?: string;
  readonly filter?: string;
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

/**
 * Encode a resource name for a path segment while keeping its `/` separators.
 * Rejects `.` and `..` segments so the resolved path can never escape the
 * template prefix (path traversal).
 */
function encodeResourceName(value: string): string {
  const segments = value.split("/");
  return segments
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Path traversal segment rejected");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/** Substitute `{param}` placeholders of a path template with encoded values. */
function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeResourceName(value);
  });
}

/**
 * Typed client for the OS Config API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const policies = await client.listGuestPolicies("projects/123");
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
    const url = new URL(`${base}${fillPath(path, pathParams)}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    if (this.apiKey !== undefined && !url.searchParams.has("key")) {
      url.searchParams.set("key", this.apiKey);
    }
    return url;
  }

  /** Dispatch any OpenAPI operation by method and path template. */
  async call<T = unknown>(method: string, path: string, options: CallOptions = {}): Promise<T> {
    const url = this.buildUrl(path, options.pathParams, options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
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

  /** `POST /v1beta/{instance}:lookupEffectiveGuestPolicy` */
  lookupEffectiveGuestPolicy(
    instance: string,
    body?: LookupEffectiveGuestPolicyRequest,
    options: RequestOptions = {}
  ): Promise<EffectiveGuestPolicy> {
    return this.call<EffectiveGuestPolicy>("POST", P.effectiveGuestPolicy, {
      ...options,
      pathParams: { instance },
      body,
    });
  }

  /** `DELETE /v1beta/{name}` */
  deletePatchDeployment(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("DELETE", P.byName, { ...options, pathParams: { name } });
  }

  /** `GET /v1beta/{name}` */
  getPatchJob(name: string, options: RequestOptions = {}): Promise<PatchJob> {
    return this.call<PatchJob>("GET", P.byName, { ...options, pathParams: { name } });
  }

  /** `PATCH /v1beta/{name}` */
  patchPatchDeployment(
    name: string,
    body: PatchDeployment,
    options: RequestOptions = {}
  ): Promise<PatchDeployment> {
    return this.call<PatchDeployment>("PATCH", P.byName, { ...options, pathParams: { name }, body });
  }

  /** `POST /v1beta/{name}:cancel` */
  cancelPatchJob(name: string, body?: JsonObject, options: RequestOptions = {}): Promise<PatchJob> {
    return this.call<PatchJob>("POST", P.cancel, { ...options, pathParams: { name }, body });
  }

  /** `POST /v1beta/{name}:pause` */
  pausePatchDeployment(
    name: string,
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<PatchDeployment> {
    return this.call<PatchDeployment>("POST", P.pause, { ...options, pathParams: { name }, body });
  }

  /** `POST /v1beta/{name}:resume` */
  resumePatchDeployment(
    name: string,
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<PatchDeployment> {
    return this.call<PatchDeployment>("POST", P.resume, { ...options, pathParams: { name }, body });
  }

  /** `GET /v1beta/{parent}/guestPolicies` */
  listGuestPolicies(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListGuestPoliciesResponse> {
    return this.call<ListGuestPoliciesResponse>("GET", P.guestPolicies, {
      ...options,
      pathParams: { parent },
      query: { ...params, ...options.query },
    });
  }

  /** `POST /v1beta/{parent}/guestPolicies` */
  createGuestPolicy(
    parent: string,
    body: GuestPolicy,
    options: RequestOptions = {}
  ): Promise<GuestPolicy> {
    return this.call<GuestPolicy>("POST", P.guestPolicies, {
      ...options,
      pathParams: { parent },
      body,
    });
  }

  /** `GET /v1beta/{parent}/instanceDetails` */
  listPatchJobInstanceDetails(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListPatchJobInstanceDetailsResponse> {
    return this.call<ListPatchJobInstanceDetailsResponse>("GET", P.instanceDetails, {
      ...options,
      pathParams: { parent },
      query: { ...params, ...options.query },
    });
  }

  /** `GET /v1beta/{parent}/patchDeployments` */
  listPatchDeployments(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListPatchDeploymentsResponse> {
    return this.call<ListPatchDeploymentsResponse>("GET", P.patchDeployments, {
      ...options,
      pathParams: { parent },
      query: { ...params, ...options.query },
    });
  }

  /** `POST /v1beta/{parent}/patchDeployments` */
  createPatchDeployment(
    parent: string,
    body: PatchDeployment,
    options: RequestOptions = {}
  ): Promise<PatchDeployment> {
    return this.call<PatchDeployment>("POST", P.patchDeployments, {
      ...options,
      pathParams: { parent },
      body,
    });
  }

  /** `GET /v1beta/{parent}/patchJobs` */
  listPatchJobs(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListPatchJobsResponse> {
    return this.call<ListPatchJobsResponse>("GET", P.patchJobs, {
      ...options,
      pathParams: { parent },
      query: { ...params, ...options.query },
    });
  }

  /** `POST /v1beta/{parent}/patchJobs:execute` */
  executePatchJob(
    parent: string,
    body: ExecutePatchJobRequest,
    options: RequestOptions = {}
  ): Promise<PatchJob> {
    return this.call<PatchJob>("POST", P.executePatchJobs, {
      ...options,
      pathParams: { parent },
      body,
    });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
