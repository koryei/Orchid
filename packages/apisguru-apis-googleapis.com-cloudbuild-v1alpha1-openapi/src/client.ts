/**
 * Zero-dependency TypeScript SDK for the Google Cloud Build API (v1alpha1).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Network {
  network?: string;
  projectId?: string;
  subnetwork?: string;
}

export interface WorkerConfig {
  diskSizeGb?: string;
  machineType?: string;
  network?: Network;
  tag?: string;
}

export interface WorkerPool {
  createTime?: string;
  deleteTime?: string;
  name?: string;
  projectId?: string;
  regions?: string[];
  serviceAccountEmail?: string;
  status?: string;
  updateTime?: string;
  workerConfig?: WorkerConfig;
  workerCount?: string;
}

export interface ListWorkerPoolsResponse {
  workerPools?: WorkerPool[];
}

export interface Empty {
  [field: string]: unknown;
}

export interface CancelOperationRequest {
  [field: string]: unknown;
}

export interface Status {
  code?: number;
  details?: unknown[];
  message?: string;
}

/** Common Google API query parameters shared by every operation. */
export interface CommonQuery {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadType?: string;
  upload_protocol?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  accessToken?: string;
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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "DELETE", path: "/v1alpha1/{name}", operationId: "cloudbuild.projects.workerPools.delete" },
  { method: "GET", path: "/v1alpha1/{name}", operationId: "cloudbuild.projects.workerPools.get" },
  { method: "PATCH", path: "/v1alpha1/{name}", operationId: "cloudbuild.projects.workerPools.patch" },
  { method: "POST", path: "/v1alpha1/{name}:cancel", operationId: "cloudbuild.projects.locations.operations.cancel" },
  { method: "GET", path: "/v1alpha1/{parent}/workerPools", operationId: "cloudbuild.projects.workerPools.list" },
  { method: "POST", path: "/v1alpha1/{parent}/workerPools", operationId: "cloudbuild.projects.workerPools.create" },
];

const DEFAULT_BASE_URL = "https://cloudbuild.googleapis.com";

function parseBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodePathValue(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathValue(value);
  });
}

function buildUrl(baseUrl: string, path: string, query: CommonQuery): string {
  const base = parseBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class CloudBuildClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = { ...(options.headers ?? {}) };
    if (options.accessToken) {
      this.headers["Authorization"] = `Bearer ${options.accessToken}`;
    }
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: CommonQuery = {},
    body?: unknown
  ): Promise<T> {
    const path = fillPath(pathTemplate, pathParams);
    const url = buildUrl(this.baseUrl, path, query);

    for (let attempt = 0; ; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      let payload: string | undefined;
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return (parsed ?? {}) as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (!retryable || attempt >= this.maxRetries) {
          throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
        }
        const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
        const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
        await delay(wait);
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await delay(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
      }
    }
  }

  /** Deletes a `WorkerPool` (DELETE /v1alpha1/{name}). */
  deleteWorkerPool(name: string, query: CommonQuery = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1alpha1/{name}", { name }, query);
  }

  /** Returns information about a `WorkerPool` (GET /v1alpha1/{name}). */
  getWorkerPool(name: string, query: CommonQuery = {}): Promise<WorkerPool> {
    return this.request<WorkerPool>("GET", "/v1alpha1/{name}", { name }, query);
  }

  /** Updates a `WorkerPool` (PATCH /v1alpha1/{name}). */
  patchWorkerPool(name: string, body: WorkerPool, query: CommonQuery = {}): Promise<WorkerPool> {
    return this.request<WorkerPool>("PATCH", "/v1alpha1/{name}", { name }, query, body);
  }

  /** Starts asynchronous cancellation of a long-running operation (POST /v1alpha1/{name}:cancel). */
  cancelOperation(
    name: string,
    body: CancelOperationRequest = {},
    query: CommonQuery = {}
  ): Promise<Empty> {
    return this.request<Empty>("POST", "/v1alpha1/{name}:cancel", { name }, query, body);
  }

  /** Lists a project's `WorkerPool`s (GET /v1alpha1/{parent}/workerPools). */
  listWorkerPools(parent: string, query: CommonQuery = {}): Promise<ListWorkerPoolsResponse> {
    return this.request<ListWorkerPoolsResponse>(
      "GET",
      "/v1alpha1/{parent}/workerPools",
      { parent },
      query
    );
  }

  /** Creates a `WorkerPool` (POST /v1alpha1/{parent}/workerPools). */
  createWorkerPool(parent: string, body: WorkerPool, query: CommonQuery = {}): Promise<WorkerPool> {
    return this.request<WorkerPool>(
      "POST",
      "/v1alpha1/{parent}/workerPools",
      { parent },
      query,
      body
    );
  }
}

export function createClient(options: ClientOptions = {}): CloudBuildClient {
  return new CloudBuildClient(options);
}
