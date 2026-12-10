/**
 * Zero-dependency TypeScript SDK for the Firebase ML API v1beta2
 * (`apisguru-apis-googleapis.com-firebaseml-v1beta2-openapi`).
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
  { method: "DELETE", path: "/v1beta2/{name}", operationId: "firebaseml.projects.models.delete" },
  { method: "GET", path: "/v1beta2/{name}", operationId: "firebaseml.projects.operations.get" },
  { method: "PATCH", path: "/v1beta2/{name}", operationId: "firebaseml.projects.models.patch" },
  {
    method: "GET",
    path: "/v1beta2/{name}:download",
    operationId: "firebaseml.projects.models.download",
  },
  {
    method: "GET",
    path: "/v1beta2/{parent}/models",
    operationId: "firebaseml.projects.models.list",
  },
  {
    method: "POST",
    path: "/v1beta2/{parent}/models",
    operationId: "firebaseml.projects.models.create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** `$.xgafv` error format selector. */
export type ErrorFormat = "1" | "2";

/** `alt` response data format. */
export type AltFormat = "json" | "media" | "proto";

/** Model file format reported by the download endpoint. */
export type ModelFormat = "MODEL_FORMAT_UNSPECIFIED" | "TFLITE";

/** Basic status of a model operation. */
export type BasicOperationStatus =
  | "BASIC_OPERATION_STATUS_UNSPECIFIED"
  | "BASIC_OPERATION_STATUS_UPLOADING"
  | "BASIC_OPERATION_STATUS_VERIFYING";

/** Common Google API system parameters (`$.xgafv`, `key`, `alt`, ...). */
export interface SystemParams {
  readonly xgafv?: ErrorFormat;
  readonly accessToken?: string;
  readonly alt?: AltFormat;
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauthToken?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly uploadProtocol?: string;
  readonly uploadType?: string;
}

/** A generic empty message. */
export interface Empty {
  readonly [key: string]: unknown;
}

/** The `Status` error model shared by operations and models. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly Record<string, unknown>[];
}

/** A long-running operation returned by create/update calls. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly error?: Status;
  readonly metadata?: Record<string, unknown>;
  readonly response?: Record<string, unknown>;
}

/** State common to all model types. */
export interface ModelState {
  readonly published?: boolean;
  readonly validationError?: Status;
}

/** Information specific to TfLite models. */
export interface TfLiteModel {
  readonly automlModel?: string;
  readonly gcsTfliteUri?: string;
  readonly sizeBytes?: string;
}

/** An ML model hosted in Firebase ML. */
export interface Model {
  readonly activeOperations?: readonly Operation[];
  readonly createTime?: string;
  readonly displayName?: string;
  readonly etag?: string;
  readonly modelHash?: string;
  readonly name?: string;
  readonly state?: ModelState;
  readonly tags?: readonly string[];
  readonly tfliteModel?: TfLiteModel;
  readonly updateTime?: string;
}

/** The response for listing models. */
export interface ListModelsResponse {
  readonly models?: readonly Model[];
  readonly nextPageToken?: string;
}

/** The response for downloading a model to a device. */
export interface DownloadModelResponse {
  readonly downloadUri?: string;
  readonly expireTime?: string;
  readonly modelFormat?: ModelFormat;
  readonly sizeBytes?: string;
}

/** Constructor options for {@link FirebaseMlClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Google API key sent as the `key` query parameter. */
  apiKey?: string;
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
  readonly signal?: AbortSignal;
  readonly system?: SystemParams;
}

/** Parameters of `PATCH /v1beta2/{name}`. */
export interface UpdateModelParams extends RequestOptions {
  readonly updateMask?: string;
}

/** Parameters of `GET /v1beta2/{parent}/models`. */
export interface ListModelsParams extends RequestOptions {
  readonly filter?: string;
  readonly pageSize?: number;
  readonly pageToken?: string;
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

const DEFAULT_BASE_URL = "https://firebaseml.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Percent-encode a path parameter one segment at a time so that Google
 * hierarchical resource names (`projects/p/models/m`) stay addressable while
 * traversal, encoded separators and empty segments are rejected.
 */
function sanitizePathParam(value: PathValue): string {
  const raw = String(value).trim();
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (
    raw.includes("\\") ||
    raw.includes("..") ||
    /%2e|%2f|%5c/i.test(raw) ||
    raw.startsWith("/") ||
    raw.endsWith("/")
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => {
      if (segment.length === 0 || segment === "." || segment === "..") {
        throw new Error(`Unsafe path parameter: ${raw}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function systemToQuery(system: SystemParams | undefined): Record<string, QueryValue> {
  if (!system) {
    return {};
  }
  return {
    "$.xgafv": system.xgafv,
    access_token: system.accessToken,
    alt: system.alt,
    callback: system.callback,
    fields: system.fields,
    key: system.key,
    oauth_token: system.oauthToken,
    prettyPrint: system.prettyPrint,
    quotaUser: system.quotaUser,
    upload_protocol: system.uploadProtocol,
    uploadType: system.uploadType,
  };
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
 * Typed client for the Firebase ML API v1beta2.
 *
 * @example
 * const client = new FirebaseMlClient({ accessToken: token });
 * const models = await client.listModels("projects/demo");
 */
export class FirebaseMlClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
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
      return sanitizePathParam(value);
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

  /** Resolve the system parameters of one call, applying the client API key. */
  private systemQuery(options: RequestOptions): Record<string, QueryValue> {
    const query = systemToQuery(options.system);
    if (this.apiKey !== undefined && query.key === undefined) {
      query.key = this.apiKey;
    }
    return query;
  }

  /** `DELETE /v1beta2/{name}` — deletes a model. */
  async deleteModel(name: string, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>(
      "DELETE",
      "/v1beta2/{name}",
      { name },
      this.systemQuery(options),
      undefined,
      options
    );
  }

  /** `GET /v1beta2/{name}` — gets the latest state of a long-running operation. */
  async getOperation(name: string, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>(
      "GET",
      "/v1beta2/{name}",
      { name },
      this.systemQuery(options),
      undefined,
      options
    );
  }

  /** `PATCH /v1beta2/{name}` — updates a model. */
  async updateModel(
    name: string,
    model: Model,
    params: UpdateModelParams = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "PATCH",
      "/v1beta2/{name}",
      { name },
      { ...this.systemQuery(params), updateMask: params.updateMask },
      model,
      params
    );
  }

  /** `GET /v1beta2/{name}:download` — gets download information for a model. */
  async downloadModel(name: string, options: RequestOptions = {}): Promise<DownloadModelResponse> {
    return this.request<DownloadModelResponse>(
      "GET",
      "/v1beta2/{name}:download",
      { name },
      this.systemQuery(options),
      undefined,
      options
    );
  }

  /** `GET /v1beta2/{parent}/models` — lists the models of a parent project. */
  async listModels(parent: string, params: ListModelsParams = {}): Promise<ListModelsResponse> {
    return this.request<ListModelsResponse>(
      "GET",
      "/v1beta2/{parent}/models",
      { parent },
      {
        ...this.systemQuery(params),
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      undefined,
      params
    );
  }

  /** `POST /v1beta2/{parent}/models` — creates a model in Firebase ML. */
  async createModel(
    parent: string,
    model: Model,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1beta2/{parent}/models",
      { parent },
      this.systemQuery(options),
      model,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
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

/** Convenience factory mirroring `new FirebaseMlClient(options)`. */
export function createClient(options: ClientOptions = {}): FirebaseMlClient {
  return new FirebaseMlClient(options);
}
