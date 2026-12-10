/**
 * Zero-dependency TypeScript SDK for the Google Cloud Data Fusion API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-googleapis.com-datafusion-v1-openapi.json`.
 */
import type {
  CancelOperationRequest,
  DnsPeering,
  Empty,
  Instance,
  ListAvailableVersionsResponse,
  ListDnsPeeringsResponse,
  ListInstancesResponse,
  ListLocationsResponse,
  ListOperationsResponse,
  Operation,
  Policy,
  RestartInstanceRequest,
  SetIamPolicyRequest,
  TestIamPermissionsRequest,
  TestIamPermissionsResponse,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link DataFusionClient}. */
export interface DataFusionClientOptions {
  /** API root, defaults to `https://datafusion.googleapis.com`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link DataFusionClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: BodyInit | unknown;
  headers?: Record<string, string>;
}

/** Pagination and filtering knobs shared by the list operations. */
export interface ListParams {
  pageSize?: number;
  pageToken?: string;
  filter?: string;
  orderBy?: string;
}

/** Error thrown for any non-2xx response or transport failure. */
export class DataFusionApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "DataFusionApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://datafusion.googleapis.com";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes a resource name for use in a path template.
 *
 * Google resource names are slash separated (`projects/p/locations/l`), so each
 * segment is encoded individually while traversal segments are rejected.
 */
function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw) || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const segments = raw.split("/");
  const encoded: string[] = [];
  for (const segment of segments) {
    if (segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof DataFusionApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Cloud Data Fusion API v1. */
export class DataFusionClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: DataFusionClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof DataFusionApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (opts.body instanceof FormData || typeof opts.body === "string") {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new DataFusionApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- operations ---------------------------------------------------------

  /** `DELETE /v1/{name}` - Deletes a long-running operation. */
  deleteOperation(name: string): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1/{name}", { pathParams: { name } });
  }

  /** `GET /v1/{name}` - Gets the latest state of a long-running operation. */
  getOperation(name: string): Promise<Operation> {
    return this.request<Operation>("GET", "/v1/{name}", { pathParams: { name } });
  }

  /** `POST /v1/{name}:cancel` - Starts asynchronous cancellation of an operation. */
  cancelOperation(name: string, body: CancelOperationRequest = {}): Promise<Empty> {
    return this.request<Empty>("POST", "/v1/{name}:cancel", { pathParams: { name }, body });
  }

  // ---- instances ----------------------------------------------------------

  /** `PATCH /v1/{name}` - Updates a single Data Fusion instance. */
  updateInstance(name: string, body: Instance, updateMask?: string): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v1/{name}", {
      pathParams: { name },
      query: { updateMask },
      body,
    });
  }

  /** `POST /v1/{name}:restart` - Restarts a single Data Fusion instance. */
  restartInstance(name: string, body: RestartInstanceRequest = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:restart", { pathParams: { name }, body });
  }

  /** `GET /v1/{parent}/instances` - Lists Data Fusion instances in a project and location. */
  listInstances(parent: string, params: ListParams = {}): Promise<ListInstancesResponse> {
    return this.request<ListInstancesResponse>("GET", "/v1/{parent}/instances", {
      pathParams: { parent },
      query: {
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        filter: params.filter,
        orderBy: params.orderBy,
      },
    });
  }

  /** `POST /v1/{parent}/instances` - Creates a new Data Fusion instance. */
  createInstance(parent: string, body: Instance, instanceId?: string): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/instances", {
      pathParams: { parent },
      query: { instanceId },
      body,
    });
  }

  // ---- locations and versions --------------------------------------------

  /** `GET /v1/{name}/locations` - Lists information about the supported locations. */
  listLocations(
    name: string,
    params: ListParams & { includeUnrevealedLocations?: boolean } = {}
  ): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>("GET", "/v1/{name}/locations", {
      pathParams: { name },
      query: {
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        filter: params.filter,
        includeUnrevealedLocations: params.includeUnrevealedLocations,
      },
    });
  }

  /** `GET /v1/{parent}/versions` - Lists possible versions for Data Fusion instances. */
  listAvailableVersions(
    parent: string,
    params: ListParams & { latestPatchOnly?: boolean } = {}
  ): Promise<ListAvailableVersionsResponse> {
    return this.request<ListAvailableVersionsResponse>("GET", "/v1/{parent}/versions", {
      pathParams: { parent },
      query: {
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        latestPatchOnly: params.latestPatchOnly,
      },
    });
  }

  // ---- operations list ----------------------------------------------------

  /** `GET /v1/{name}/operations` - Lists operations that match a filter. */
  listOperations(name: string, params: ListParams = {}): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>("GET", "/v1/{name}/operations", {
      pathParams: { name },
      query: { pageSize: params.pageSize, pageToken: params.pageToken, filter: params.filter },
    });
  }

  // ---- DNS peerings -------------------------------------------------------

  /** `GET /v1/{parent}/dnsPeerings` - Lists DNS peerings for a given resource. */
  listDnsPeerings(parent: string, params: ListParams = {}): Promise<ListDnsPeeringsResponse> {
    return this.request<ListDnsPeeringsResponse>("GET", "/v1/{parent}/dnsPeerings", {
      pathParams: { parent },
      query: { pageSize: params.pageSize, pageToken: params.pageToken },
    });
  }

  /** `POST /v1/{parent}/dnsPeerings` - Creates DNS peering on the given resource. */
  createDnsPeering(parent: string, body: DnsPeering, dnsPeeringId?: string): Promise<DnsPeering> {
    return this.request<DnsPeering>("POST", "/v1/{parent}/dnsPeerings", {
      pathParams: { parent },
      query: { dnsPeeringId },
      body,
    });
  }

  // ---- IAM ----------------------------------------------------------------

  /** `GET /v1/{resource}:getIamPolicy` - Gets the access control policy for a resource. */
  getIamPolicy(resource: string, requestedPolicyVersion?: number): Promise<Policy> {
    return this.request<Policy>("GET", "/v1/{resource}:getIamPolicy", {
      pathParams: { resource },
      query: { "options.requestedPolicyVersion": requestedPolicyVersion },
    });
  }

  /** `POST /v1/{resource}:setIamPolicy` - Sets the access control policy on a resource. */
  setIamPolicy(resource: string, body: SetIamPolicyRequest): Promise<Policy> {
    return this.request<Policy>("POST", "/v1/{resource}:setIamPolicy", { pathParams: { resource }, body });
  }

  /** `POST /v1/{resource}:testIamPermissions` - Returns the caller's permissions on a resource. */
  testIamPermissions(resource: string, body: TestIamPermissionsRequest): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>("POST", "/v1/{resource}:testIamPermissions", {
      pathParams: { resource },
      body,
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "datafusion.projects.locations.operations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "datafusion.projects.locations.operations.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "datafusion.projects.locations.instances.patch" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "datafusion.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "datafusion.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "datafusion.projects.locations.operations.cancel" },
  { method: "POST", path: "/v1/{name}:restart", operationId: "datafusion.projects.locations.instances.restart" },
  { method: "GET", path: "/v1/{parent}/dnsPeerings", operationId: "datafusion.projects.locations.instances.dnsPeerings.list" },
  {
    method: "POST",
    path: "/v1/{parent}/dnsPeerings",
    operationId: "datafusion.projects.locations.instances.dnsPeerings.create",
  },
  { method: "GET", path: "/v1/{parent}/instances", operationId: "datafusion.projects.locations.instances.list" },
  { method: "POST", path: "/v1/{parent}/instances", operationId: "datafusion.projects.locations.instances.create" },
  {
    method: "GET",
    path: "/v1/{parent}/versions",
    operationId: "datafusion.projects.locations.versions.list",
  },
  {
    method: "GET",
    path: "/v1/{resource}:getIamPolicy",
    operationId: "datafusion.projects.locations.instances.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    operationId: "datafusion.projects.locations.instances.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "datafusion.projects.locations.instances.testIamPermissions",
  },
];
