/**
 * Zero-dependency TypeScript SDK for the Cloud Document AI API (v1beta3)
 * (`apisguru-apis-googleapis.com-documentai-v1beta3-openapi`).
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
  { method: "POST", path: "/v1beta3/{dataset}:batchDeleteDocuments", operationId: "documentai.projects.locations.processors.dataset.batchDeleteDocuments" },
  { method: "GET", path: "/v1beta3/{dataset}:getDocument", operationId: "documentai.projects.locations.processors.dataset.getDocument" },
  { method: "POST", path: "/v1beta3/{dataset}:importDocuments", operationId: "documentai.projects.locations.processors.dataset.importDocuments" },
  { method: "POST", path: "/v1beta3/{dataset}:listDocuments", operationId: "documentai.projects.locations.processors.dataset.listDocuments" },
  { method: "POST", path: "/v1beta3/{humanReviewConfig}:reviewDocument", operationId: "documentai.projects.locations.processors.humanReviewConfig.reviewDocument" },
  { method: "DELETE", path: "/v1beta3/{name}", operationId: "documentai.projects.locations.processors.processorVersions.delete" },
  { method: "GET", path: "/v1beta3/{name}", operationId: "documentai.projects.locations.processorTypes.get" },
  { method: "PATCH", path: "/v1beta3/{name}", operationId: "documentai.projects.locations.processors.dataset.updateDatasetSchema" },
  { method: "GET", path: "/v1beta3/{name}/locations", operationId: "documentai.projects.locations.list" },
  { method: "POST", path: "/v1beta3/{name}:batchProcess", operationId: "documentai.projects.locations.processors.processorVersions.batchProcess" },
  { method: "POST", path: "/v1beta3/{name}:cancel", operationId: "documentai.projects.locations.operations.cancel" },
  { method: "POST", path: "/v1beta3/{name}:deploy", operationId: "documentai.projects.locations.processors.processorVersions.deploy" },
  { method: "POST", path: "/v1beta3/{name}:disable", operationId: "documentai.projects.locations.processors.disable" },
  { method: "POST", path: "/v1beta3/{name}:enable", operationId: "documentai.projects.locations.processors.enable" },
  { method: "POST", path: "/v1beta3/{name}:process", operationId: "documentai.projects.locations.processors.processorVersions.process" },
  { method: "POST", path: "/v1beta3/{name}:undeploy", operationId: "documentai.projects.locations.processors.processorVersions.undeploy" },
  { method: "GET", path: "/v1beta3/{parent}/evaluations", operationId: "documentai.projects.locations.processors.processorVersions.evaluations.list" },
  { method: "GET", path: "/v1beta3/{parent}/processorTypes", operationId: "documentai.projects.locations.processorTypes.list" },
  { method: "GET", path: "/v1beta3/{parent}/processorVersions", operationId: "documentai.projects.locations.processors.processorVersions.list" },
  { method: "POST", path: "/v1beta3/{parent}/processorVersions:importProcessorVersion", operationId: "documentai.projects.locations.processors.processorVersions.importProcessorVersion" },
  { method: "POST", path: "/v1beta3/{parent}/processorVersions:train", operationId: "documentai.projects.locations.processors.processorVersions.train" },
  { method: "GET", path: "/v1beta3/{parent}/processors", operationId: "documentai.projects.locations.processors.list" },
  { method: "POST", path: "/v1beta3/{parent}/processors", operationId: "documentai.projects.locations.processors.create" },
  { method: "GET", path: "/v1beta3/{parent}:fetchProcessorTypes", operationId: "documentai.projects.locations.fetchProcessorTypes" },
  { method: "POST", path: "/v1beta3/{processorVersion}:evaluateProcessorVersion", operationId: "documentai.projects.locations.processors.processorVersions.evaluateProcessorVersion" },
  { method: "POST", path: "/v1beta3/{processor}:setDefaultProcessorVersion", operationId: "documentai.projects.locations.processors.setDefaultProcessorVersion" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object payload sent as a request body. */
export type JsonBody = Record<string, unknown>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

/** Path and query parameters of one operation. */
export interface CallParams {
  path?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: JsonBody;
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

const DEFAULT_BASE_URL = "https://documentai.googleapis.com";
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

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Cloud Document AI API (v1beta3).
 *
 * Every operation in {@link SDK_ENDPOINTS} is callable through {@link call},
 * and the high-traffic operations have dedicated typed methods.
 */
export class OrchidClient {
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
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
    const entries = Object.entries(query ?? {});
    for (const [key, value] of entries) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    if (this.apiKey !== undefined && !url.searchParams.has("key")) {
      url.searchParams.set("key", this.apiKey);
    }
    return url;
  }

  /** Execute any OpenAPI operation by its endpoint manifest entry. */
  async call(endpoint: EndpointSpec, params: CallParams = {}, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath(endpoint.path, params.path ?? {});
    return this.request(endpoint.method, path, params.query ?? {}, params.body, options);
  }

  /** `POST /v1beta3/{dataset}:batchDeleteDocuments` */
  batchDeleteDocuments(dataset: string, body?: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", `/v1beta3/${encodeURIComponent(dataset)}:batchDeleteDocuments`, {}, body, options);
  }

  /** `GET /v1beta3/{dataset}:getDocument` */
  getDocument(dataset: string, query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", `/v1beta3/${encodeURIComponent(dataset)}:getDocument`, query, undefined, options);
  }

  /** `POST /v1beta3/{dataset}:importDocuments` */
  importDocuments(dataset: string, body?: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", `/v1beta3/${encodeURIComponent(dataset)}:importDocuments`, {}, body, options);
  }

  /** `POST /v1beta3/{dataset}:listDocuments` */
  listDocuments(dataset: string, body?: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", `/v1beta3/${encodeURIComponent(dataset)}:listDocuments`, {}, body, options);
  }

  /** `POST /v1beta3/{humanReviewConfig}:reviewDocument` */
  reviewDocument(humanReviewConfig: string, body?: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", `/v1beta3/${encodeURIComponent(humanReviewConfig)}:reviewDocument`, {}, body, options);
  }

  /** `DELETE /v1beta3/{name}` */
  deleteResource(name: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", `/v1beta3/${encodeURIComponent(name)}`, {}, undefined, options);
  }

  /** `GET /v1beta3/{name}` */
  getResource(name: string, query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", `/v1beta3/${encodeURIComponent(name)}`, query, undefined, options);
  }

  /** `PATCH /v1beta3/{name}` */
  updateDatasetSchema(name: string, body?: JsonBody, query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PATCH", `/v1beta3/${encodeURIComponent(name)}`, query, body, options);
  }

  /** `GET /v1beta3/{name}/locations` */
  listLocations(name: string, query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", `/v1beta3/${encodeURIComponent(name)}/locations`, query, undefined, options);
  }

  /** `POST /v1beta3/{name}:batchProcess` */
  batchProcess(name: string, body?: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", `/v1beta3/${encodeURIComponent(name)}:batchProcess`, {}, body, options);
  }

  /** `POST /v1beta3/{name}:cancel` */
  cancelOperation(name: string, body?: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", `/v1beta3/${encodeURIComponent(name)}:cancel`, {}, body, options);
  }

  /** `POST /v1beta3/{name}:deploy` */
  deployProcessorVersion(name: string, body?: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", `/v1beta3/${encodeURIComponent(name)}:deploy`, {}, body, options);
  }

  /** `POST /v1beta3/{name}:disable` */
  disableProcessor(name: string, body?: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", `/v1beta3/${encodeURIComponent(name)}:disable`, {}, body, options);
  }

  /** `POST /v1beta3/{name}:enable` */
  enableProcessor(name: string, body?: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", `/v1beta3/${encodeURIComponent(name)}:enable`, {}, body, options);
  }

  /** `POST /v1beta3/{name}:process` */
  process(name: string, body?: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", `/v1beta3/${encodeURIComponent(name)}:process`, {}, body, options);
  }

  /** `POST /v1beta3/{name}:undeploy` */
  undeployProcessorVersion(name: string, body?: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", `/v1beta3/${encodeURIComponent(name)}:undeploy`, {}, body, options);
  }

  /** `GET /v1beta3/{parent}/evaluations` */
  listEvaluations(parent: string, query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", `/v1beta3/${encodeURIComponent(parent)}/evaluations`, query, undefined, options);
  }

  /** `GET /v1beta3/{parent}/processorTypes` */
  listProcessorTypes(parent: string, query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", `/v1beta3/${encodeURIComponent(parent)}/processorTypes`, query, undefined, options);
  }

  /** `GET /v1beta3/{parent}/processorVersions` */
  listProcessorVersions(parent: string, query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", `/v1beta3/${encodeURIComponent(parent)}/processorVersions`, query, undefined, options);
  }

  /** `POST /v1beta3/{parent}/processorVersions:importProcessorVersion` */
  importProcessorVersion(parent: string, body?: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", `/v1beta3/${encodeURIComponent(parent)}/processorVersions:importProcessorVersion`, {}, body, options);
  }

  /** `POST /v1beta3/{parent}/processorVersions:train` */
  trainProcessorVersion(parent: string, body?: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", `/v1beta3/${encodeURIComponent(parent)}/processorVersions:train`, {}, body, options);
  }

  /** `GET /v1beta3/{parent}/processors` */
  listProcessors(parent: string, query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", `/v1beta3/${encodeURIComponent(parent)}/processors`, query, undefined, options);
  }

  /** `POST /v1beta3/{parent}/processors` */
  createProcessor(parent: string, body?: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", `/v1beta3/${encodeURIComponent(parent)}/processors`, {}, body, options);
  }

  /** `GET /v1beta3/{parent}:fetchProcessorTypes` */
  fetchProcessorTypes(parent: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", `/v1beta3/${encodeURIComponent(parent)}:fetchProcessorTypes`, {}, undefined, options);
  }

  /** `POST /v1beta3/{processorVersion}:evaluateProcessorVersion` */
  evaluateProcessorVersion(processorVersion: string, body?: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", `/v1beta3/${encodeURIComponent(processorVersion)}:evaluateProcessorVersion`, {}, body, options);
  }

  /** `POST /v1beta3/{processor}:setDefaultProcessorVersion` */
  setDefaultProcessorVersion(processor: string, body?: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", `/v1beta3/${encodeURIComponent(processor)}:setDefaultProcessorVersion`, {}, body, options);
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: JsonBody | undefined,
    options: RequestOptions
  ): Promise<unknown> {
    if (options.signal?.aborted === true) {
      throw new Error("Request aborted");
    }
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        const entries = Object.entries(this.headers);
        for (const [key, value] of entries) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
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
