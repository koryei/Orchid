/**
 * Zero-dependency TypeScript SDK for the Cloud Build API (v1beta1)
 * (`apisguru-apis-googleapis.com-cloudbuild-v1beta1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { fillPath } from "./paths";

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
    path: "/v1beta1/{name}",
    operationId: "cloudbuild.projects.locations.workerPools.delete",
  },
  {
    method: "GET",
    path: "/v1beta1/{name}",
    operationId: "cloudbuild.projects.locations.workerPools.get",
  },
  {
    method: "PATCH",
    path: "/v1beta1/{name}",
    operationId: "cloudbuild.projects.locations.workerPools.patch",
  },
  {
    method: "POST",
    path: "/v1beta1/{name}:cancel",
    operationId: "cloudbuild.projects.locations.operations.cancel",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/workerPools",
    operationId: "cloudbuild.projects.locations.workerPools.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/workerPools",
    operationId: "cloudbuild.projects.locations.workerPools.create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The `Status` error model shared by every Google API response. */
export interface Status {
  code?: number;
  message?: string;
  details?: readonly Record<string, unknown>[];
}

/** A long-running operation returned by mutating calls. */
export interface Operation {
  name?: string;
  done?: boolean;
  error?: Status;
  metadata?: Record<string, unknown>;
  response?: Record<string, unknown>;
}

/** A generic empty message used as the response of `cancel`. */
export interface Empty {
  readonly [key: string]: never;
}

/** Request payload for cancelling an operation. */
export interface CancelOperationRequest {
  [key: string]: never;
}

/** Network configuration for a `WorkerPool`. */
export interface NetworkConfig {
  peeredNetwork?: string;
}

/** Worker configuration for a `WorkerPool`. */
export interface WorkerConfig {
  diskSizeGb?: string;
  machineType?: string;
  noExternalIp?: boolean;
}

/** Configuration for a `WorkerPool` that runs builds. */
export interface WorkerPool {
  annotations?: Record<string, string>;
  createTime?: string;
  deleteTime?: string;
  displayName?: string;
  etag?: string;
  name?: string;
  networkConfig?: NetworkConfig;
  state?: "STATE_UNSPECIFIED" | "CREATING" | "RUNNING" | "DELETING" | "DELETED" | string;
  uid?: string;
  updateTime?: string;
  workerConfig?: WorkerConfig;
}

/** Response containing existing `WorkerPool`s. */
export interface ListWorkerPoolsResponse {
  workerPools?: readonly WorkerPool[];
}

/**
 * The common Google API system parameters accepted by every operation.
 * `xgafv` is sent on the wire as `$.xgafv`.
 */
export interface GlobalParams {
  xgafv?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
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

/** Parameters for `DELETE /v1beta1/{name}` (delete a `WorkerPool`). */
export interface DeleteWorkerPoolParams extends GlobalParams {
  name: string;
  etag?: string;
}

/** Parameters for `GET /v1beta1/{name}` (get a `WorkerPool`). */
export interface GetWorkerPoolParams extends GlobalParams {
  name: string;
}

/** Parameters for `PATCH /v1beta1/{name}` (update a `WorkerPool`). */
export interface PatchWorkerPoolParams extends GlobalParams {
  name: string;
  updateMask?: string;
  body?: WorkerPool;
}

/** Parameters for `POST /v1beta1/{name}:cancel` (cancel an operation). */
export interface CancelOperationParams extends GlobalParams {
  name: string;
  body?: CancelOperationRequest;
}

/** Parameters for `GET /v1beta1/{parent}/workerPools` (list pools). */
export interface ListWorkerPoolsParams extends GlobalParams {
  parent: string;
}

/** Parameters for `POST /v1beta1/{parent}/workerPools` (create a pool). */
export interface CreateWorkerPoolParams extends GlobalParams {
  parent: string;
  workerPoolId?: string;
  body?: WorkerPool;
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

const DEFAULT_BASE_URL = "https://cloudbuild.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const GLOBAL_QUERY_KEYS: readonly (keyof GlobalParams)[] = [
  "xgafv",
  "access_token",
  "alt",
  "callback",
  "fields",
  "key",
  "oauth_token",
  "prettyPrint",
  "quotaUser",
  "upload_protocol",
  "uploadType",
];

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
 * Typed client for the Cloud Build API (v1beta1).
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.TOKEN });
 * const pools = await client.listWorkerPools({ parent: "projects/p/locations/l" });
 */
export class OrchidClient {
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

  /** `DELETE /v1beta1/{name}` — deletes a `WorkerPool`. */
  async deleteWorkerPool(params: DeleteWorkerPoolParams, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("DELETE", "/v1beta1/{name}", {
      pathParams: { name: params.name },
      query: { etag: params.etag, ...this.globalQuery(params) },
      options,
    });
  }

  /** `GET /v1beta1/{name}` — returns details of a `WorkerPool`. */
  async getWorkerPool(params: GetWorkerPoolParams, options: RequestOptions = {}): Promise<WorkerPool> {
    return this.request<WorkerPool>("GET", "/v1beta1/{name}", {
      pathParams: { name: params.name },
      query: this.globalQuery(params),
      options,
    });
  }

  /** `PATCH /v1beta1/{name}` — updates a `WorkerPool`. */
  async patchWorkerPool(params: PatchWorkerPoolParams, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v1beta1/{name}", {
      pathParams: { name: params.name },
      query: { updateMask: params.updateMask, ...this.globalQuery(params) },
      body: params.body,
      options,
    });
  }

  /** `POST /v1beta1/{name}:cancel` — starts asynchronous cancellation of an operation. */
  async cancelOperation(params: CancelOperationParams, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("POST", "/v1beta1/{name}:cancel", {
      pathParams: { name: params.name },
      query: this.globalQuery(params),
      body: params.body ?? {},
      options,
    });
  }

  /** `GET /v1beta1/{parent}/workerPools` — lists `WorkerPool`s in a project. */
  async listWorkerPools(
    params: ListWorkerPoolsParams,
    options: RequestOptions = {}
  ): Promise<ListWorkerPoolsResponse> {
    return this.request<ListWorkerPoolsResponse>("GET", "/v1beta1/{parent}/workerPools", {
      pathParams: { parent: params.parent },
      query: this.globalQuery(params),
      options,
    });
  }

  /** `POST /v1beta1/{parent}/workerPools` — creates a `WorkerPool`. */
  async createWorkerPool(
    params: CreateWorkerPoolParams,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta1/{parent}/workerPools", {
      pathParams: { parent: params.parent },
      query: { workerPoolId: params.workerPoolId, ...this.globalQuery(params) },
      body: params.body,
      options,
    });
  }

  private globalQuery(params: GlobalParams): Record<string, QueryValue> {
    const query: Record<string, QueryValue> = {};
    for (const key of GLOBAL_QUERY_KEYS) {
      const value = params[key];
      if (value !== undefined) {
        query[key === "xgafv" ? "$.xgafv" : key] = value as QueryValue;
      }
    }
    return query;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    init: {
      pathParams: Record<string, string>;
      query: Record<string, QueryValue>;
      body?: unknown;
      options: RequestOptions;
    }
  ): Promise<T> {
    const path = fillPath(pathTemplate, init.pathParams);
    const url = this.buildUrl(path, init.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(init.body);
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
        init.options.signal?.removeEventListener("abort", forwardAbort);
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
