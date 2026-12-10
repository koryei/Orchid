/**
 * Zero-dependency TypeScript SDK for the Anthos On-Prem API (gkeonprem v1).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { SDK_ENDPOINTS, type EndpointSpec } from "./endpoints";

export { SDK_ENDPOINTS, type EndpointSpec };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A loose JSON object as returned by Google APIs. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link GkeOnPremClient}. */
export interface ClientOptions {
  /** API root; defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  /** Query parameters appended to the request URL. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Caller cancellation signal. */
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

/** Default API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://gkeonprem.googleapis.com";

const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function decodeOnce(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/**
 * Encode a path parameter that may be a multi-segment resource name such as
 * `projects/demo/locations/us-east1`. Each segment is validated (no `.`, `..`,
 * no encoded separators, no control characters) and percent-encoded, so
 * traversal and origin-confusion payloads are rejected.
 */
function sanitizePathParam(name: string, value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (CONTROL_CHARS.test(raw) || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const encoded: string[] = [];
  for (const segment of raw.split("/")) {
    const decoded = decodeOnce(segment);
    if (
      segment.length === 0 ||
      decoded === "." ||
      decoded === ".." ||
      decoded.includes("/") ||
      decoded.includes("\\") ||
      CONTROL_CHARS.test(decoded)
    ) {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (status >= 200 && status < 300) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Anthos On-Prem API.
 *
 * @example
 * const client = new GkeOnPremClient({ accessToken });
 * const locations = await client.listLocations("projects/demo");
 */
export class GkeOnPremClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(key, value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Look up the manifest entry for an operation id. */
  endpoint(operationId: string): EndpointSpec {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return found;
  }

  /** Execute any operation of the API by id with path, query and body inputs. */
  async call<T = JsonObject>(
    operationId: string,
    params: {
      path?: Record<string, PathValue>;
      query?: Record<string, QueryValue>;
      body?: unknown;
      signal?: AbortSignal;
    } = {}
  ): Promise<T> {
    const endpoint = this.endpoint(operationId);
    return this.request<T>(endpoint.method, endpoint.path, params.path ?? {}, {
      query: params.query,
      body: params.body,
      signal: params.signal,
    });
  }

  /** Low-level request helper used by {@link call} and every typed method. */
  async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, options.query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.status);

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

  /** `GET /v1/{name}/locations` (`gkeonprem.projects.locations.list`). */
  listLocations(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{name}/locations", { name }, options);
  }

  /** `GET /v1/{name}/operations` (`...operations.list`). */
  listOperations(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{name}/operations", { name }, options);
  }

  /** `GET /v1/{name}` (`...operations.get`). */
  getOperation(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{name}", { name }, options);
  }

  /** `POST /v1/{name}:cancel` (`gkeonprem.projects.locations.operations.cancel`). */
  cancelOperation(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{name}:cancel", { name }, options);
  }

  /** `DELETE /v1/{name}` (`...vmwareNodePools.delete`). */
  deleteVmwareNodePool(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v1/{name}", { name }, options);
  }

  /** `PATCH /v1/{name}` (`...vmwareNodePools.patch`). */
  patchVmwareNodePool(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", "/v1/{name}", { name }, options);
  }

  /** `DELETE /v1/{name}:unenroll` (`...vmwareNodePools.unenroll`). */
  unenrollVmwareNodePool(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v1/{name}:unenroll", { name }, options);
  }

  /** `GET /v1/{resource}:getIamPolicy` (`...vmwareNodePools.getIamPolicy`). */
  getIamPolicy(resource: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{resource}:getIamPolicy", { resource }, options);
  }

  /** `POST /v1/{resource}:setIamPolicy` (`...vmwareNodePools.setIamPolicy`). */
  setIamPolicy(resource: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{resource}:setIamPolicy", { resource }, options);
  }

  /** `POST /v1/{resource}:testIamPermissions` (`...vmwareNodePools.testIamPermissions`). */
  testIamPermissions(resource: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{resource}:testIamPermissions", { resource }, options);
  }

  /** `GET /v1/{parent}/vmwareClusters` (`...vmwareClusters.list`). */
  listVmwareClusters(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/vmwareClusters", { parent }, options);
  }

  /** `POST /v1/{parent}/vmwareClusters` (`...vmwareClusters.create`). */
  createVmwareCluster(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/vmwareClusters", { parent }, options);
  }

  /** `POST /v1/{parent}/vmwareClusters:enroll` (`...vmwareClusters.enroll`). */
  enrollVmwareCluster(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/vmwareClusters:enroll", { parent }, options);
  }

  /** `POST /v1/{parent}/vmwareClusters:queryVersionConfig` (`...vmwareClusters.queryVersionConfig`). */
  queryVmwareVersionConfig(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/vmwareClusters:queryVersionConfig", { parent }, options);
  }

  /** `GET /v1/{parent}/vmwareNodePools` (`...vmwareNodePools.list`). */
  listVmwareNodePools(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/vmwareNodePools", { parent }, options);
  }

  /** `POST /v1/{parent}/vmwareNodePools` (`...vmwareNodePools.create`). */
  createVmwareNodePool(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/vmwareNodePools", { parent }, options);
  }

  /** `POST /v1/{parent}/vmwareNodePools:enroll` (`...vmwareNodePools.enroll`). */
  enrollVmwareNodePool(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/vmwareNodePools:enroll", { parent }, options);
  }

  /** `GET /v1/{parent}/vmwareAdminClusters` (`...vmwareAdminClusters.list`). */
  listVmwareAdminClusters(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/vmwareAdminClusters", { parent }, options);
  }

  /** `POST /v1/{parent}/vmwareAdminClusters:enroll` (`...vmwareAdminClusters.enroll`). */
  enrollVmwareAdminCluster(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/vmwareAdminClusters:enroll", { parent }, options);
  }

  /** `GET /v1/{parent}/bareMetalClusters` (`...bareMetalClusters.list`). */
  listBareMetalClusters(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/bareMetalClusters", { parent }, options);
  }

  /** `POST /v1/{parent}/bareMetalClusters` (`...bareMetalClusters.create`). */
  createBareMetalCluster(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/bareMetalClusters", { parent }, options);
  }

  /** `POST /v1/{parent}/bareMetalClusters:enroll` (`...bareMetalClusters.enroll`). */
  enrollBareMetalCluster(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/bareMetalClusters:enroll", { parent }, options);
  }

  /** `POST /v1/{parent}/bareMetalClusters:queryVersionConfig` (`...bareMetalClusters.queryVersionConfig`). */
  queryBareMetalVersionConfig(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/bareMetalClusters:queryVersionConfig", { parent }, options);
  }

  /** `GET /v1/{parent}/bareMetalNodePools` (`...bareMetalNodePools.list`). */
  listBareMetalNodePools(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/bareMetalNodePools", { parent }, options);
  }

  /** `POST /v1/{parent}/bareMetalNodePools` (`...bareMetalNodePools.create`). */
  createBareMetalNodePool(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/bareMetalNodePools", { parent }, options);
  }

  /** `POST /v1/{parent}/bareMetalNodePools:enroll` (`...bareMetalNodePools.enroll`). */
  enrollBareMetalNodePool(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/bareMetalNodePools:enroll", { parent }, options);
  }

  /** `GET /v1/{parent}/bareMetalAdminClusters` (`...bareMetalAdminClusters.list`). */
  listBareMetalAdminClusters(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/bareMetalAdminClusters", { parent }, options);
  }

  /** `POST /v1/{parent}/bareMetalAdminClusters` (`...bareMetalAdminClusters.create`). */
  createBareMetalAdminCluster(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/bareMetalAdminClusters", { parent }, options);
  }

  /** `POST /v1/{parent}/bareMetalAdminClusters:enroll` (`...bareMetalAdminClusters.enroll`). */
  enrollBareMetalAdminCluster(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/bareMetalAdminClusters:enroll", { parent }, options);
  }

  /** `POST /v1/{parent}/bareMetalAdminClusters:queryVersionConfig` (`...queryVersionConfig`). */
  queryBareMetalAdminVersionConfig(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1/{parent}/bareMetalAdminClusters:queryVersionConfig",
      { parent },
      options
    );
  }
}

/** Convenience factory mirroring `new GkeOnPremClient(options)`. */
export function createClient(options: ClientOptions = {}): GkeOnPremClient {
  return new GkeOnPremClient(options);
}
