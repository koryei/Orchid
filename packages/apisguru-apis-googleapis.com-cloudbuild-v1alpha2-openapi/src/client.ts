/**
 * Zero-dependency TypeScript SDK for the Google Cloud Build API (v1alpha2).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type QueryValue = string | number | boolean | undefined;

export type QueryParams = Record<string, QueryValue>;

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  getAccessToken?: () => Promise<string | undefined> | string | undefined;
}

export interface CommonParams {
  accessToken?: string;
  apiKey?: string;
  xgafv?: string;
  alt?: string;
  callback?: string;
  fields?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

export interface WorkerPoolNetworkConfig {
  peeredNetwork?: string;
}

export interface WorkerPoolWorkerConfig {
  diskSizeGb?: string;
  machineType?: string;
}

export interface WorkerPool {
  name?: string;
  region?: string;
  state?: string;
  createTime?: string;
  updateTime?: string;
  deleteTime?: string;
  networkConfig?: WorkerPoolNetworkConfig;
  workerConfig?: WorkerPoolWorkerConfig;
}

export interface ListWorkerPoolsResponse {
  workerPools?: WorkerPool[];
}

export interface CancelOperationRequest {
  [field: string]: unknown;
}

export interface EmptyResponse {
  [field: string]: unknown;
}

export interface GetWorkerPoolParams extends CommonParams {
  name: string;
}

export interface DeleteWorkerPoolParams extends CommonParams {
  name: string;
}

export interface UpdateWorkerPoolParams extends CommonParams {
  name: string;
  updateMask?: string;
  body?: WorkerPool;
}

export interface ListWorkerPoolsParams extends CommonParams {
  parent: string;
}

export interface CreateWorkerPoolParams extends CommonParams {
  parent: string;
  workerPoolId?: string;
  body?: WorkerPool;
}

export interface CancelOperationParams extends CommonParams {
  name: string;
  body?: CancelOperationRequest;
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
  { method: "DELETE", path: "/v1alpha2/{name}", operationId: "cloudbuild.projects.workerPools.delete" },
  { method: "GET", path: "/v1alpha2/{name}", operationId: "cloudbuild.projects.workerPools.get" },
  { method: "PATCH", path: "/v1alpha2/{name}", operationId: "cloudbuild.projects.workerPools.patch" },
  { method: "POST", path: "/v1alpha2/{name}:cancel", operationId: "cloudbuild.projects.locations.operations.cancel" },
  { method: "GET", path: "/v1alpha2/{parent}/workerPools", operationId: "cloudbuild.projects.workerPools.list" },
  { method: "POST", path: "/v1alpha2/{parent}/workerPools", operationId: "cloudbuild.projects.workerPools.create" },
];

const DEFAULT_BASE_URL = "https://cloudbuild.googleapis.com";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: string): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("\\") || raw.includes("%2e") || raw.includes("%2E")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function buildUrl(baseUrl: string, pathTemplate: string, pathParams: Record<string, string>, query: QueryParams): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function commonQuery(params: CommonParams): QueryParams {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.apiKey,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class CloudBuildClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly getAccessToken: (() => Promise<string | undefined> | string | undefined) | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.getAccessToken = options.getAccessToken;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: QueryParams,
    body?: unknown,
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.getAccessToken) {
        const token = await this.getAccessToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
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
        let parsed: unknown = undefined;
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
          return parsed as T;
        }
        const retryable =
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Deletes a `WorkerPool`. (DELETE /v1alpha2/{name}) */
  async deleteWorkerPool(params: DeleteWorkerPoolParams): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DELETE", "/v1alpha2/{name}", { name: params.name }, commonQuery(params));
  }

  /** Returns details of a `WorkerPool`. (GET /v1alpha2/{name}) */
  async getWorkerPool(params: GetWorkerPoolParams): Promise<WorkerPool> {
    return this.request<WorkerPool>("GET", "/v1alpha2/{name}", { name: params.name }, commonQuery(params));
  }

  /** Updates a `WorkerPool`. (PATCH /v1alpha2/{name}) */
  async updateWorkerPool(params: UpdateWorkerPoolParams): Promise<WorkerPool> {
    return this.request<WorkerPool>(
      "PATCH",
      "/v1alpha2/{name}",
      { name: params.name },
      { ...commonQuery(params), updateMask: params.updateMask },
      params.body,
    );
  }

  /** Starts asynchronous cancellation on a long-running operation. (POST /v1alpha2/{name}:cancel) */
  async cancelOperation(params: CancelOperationParams): Promise<EmptyResponse> {
    return this.request<EmptyResponse>(
      "POST",
      "/v1alpha2/{name}:cancel",
      { name: params.name },
      commonQuery(params),
      params.body,
    );
  }

  /** Lists `WorkerPool`s by project. (GET /v1alpha2/{parent}/workerPools) */
  async listWorkerPools(params: ListWorkerPoolsParams): Promise<ListWorkerPoolsResponse> {
    return this.request<ListWorkerPoolsResponse>(
      "GET",
      "/v1alpha2/{parent}/workerPools",
      { parent: params.parent },
      commonQuery(params),
    );
  }

  /** Creates a `WorkerPool` to run the builds. (POST /v1alpha2/{parent}/workerPools) */
  async createWorkerPool(params: CreateWorkerPoolParams): Promise<WorkerPool> {
    return this.request<WorkerPool>(
      "POST",
      "/v1alpha2/{parent}/workerPools",
      { parent: params.parent },
      { ...commonQuery(params), workerPoolId: params.workerPoolId },
      params.body,
    );
  }
}

export function createClient(options: ClientOptions = {}): CloudBuildClient {
  return new CloudBuildClient(options);
}
