/**
 * Zero-dependency TypeScript SDK for the Apideck Connector API
 * (`apisguru-apis-apideck.com-connector-10.0.0-openapi`).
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
  { method: "GET", path: "/connector/apis", operationId: "apisAll" },
  { method: "GET", path: "/connector/apis/{id}", operationId: "apisOne" },
  {
    method: "GET",
    path: "/connector/apis/{id}/resources/{resource_id}",
    operationId: "apiResourcesOne",
  },
  {
    method: "GET",
    path: "/connector/apis/{id}/resources/{resource_id}/coverage",
    operationId: "apiResourceCoverageOne",
  },
  { method: "GET", path: "/connector/connectors", operationId: "connectorsAll" },
  { method: "GET", path: "/connector/connectors/{id}", operationId: "connectorsOne" },
  {
    method: "GET",
    path: "/connector/connectors/{id}/docs/{doc_id}",
    operationId: "connectorDocsOne",
  },
  {
    method: "GET",
    path: "/connector/connectors/{id}/resources/{resource_id}",
    operationId: "connectorResourcesOne",
  },
  {
    method: "GET",
    path: "/connector/connectors/{id}/resources/{resource_id}/unified_api/{api_id}/example",
    operationId: "connectorResourcesExample",
  },
  {
    method: "GET",
    path: "/connector/connectors/{id}/resources/{resource_id}/unified_api/{api_id}/schema",
    operationId: "connectorResourcesSchema",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query object: plain values plus `deepObject` style nested filters. */
export type QueryParams = Readonly<Record<string, QueryValue | Readonly<Record<string, QueryValue>>>>;

/** Path template values keyed by the OpenAPI template name. */
export type PathParams = Readonly<Record<string, string | number>>;

/** JSON object shape shared by the loosely typed OpenAPI payloads. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Filter accepted by `GET /connector/apis` (`filter` deepObject). */
export type ApisFilter = Readonly<Record<string, QueryValue>>;

/** Filter accepted by `GET /connector/connectors` (`filter` deepObject). */
export type ConnectorsFilter = Readonly<Record<string, QueryValue>>;

/** An Apideck API definition. */
export interface Api extends JsonObject {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string | null;
  readonly status?: string;
  readonly type?: string;
}

/** A downstream connector. */
export interface Connector extends JsonObject {
  readonly id?: string;
  readonly name?: string;
  readonly auth_type?: string;
  readonly status?: string;
}

/** A connector documentation entry. */
export interface ConnectorDoc extends JsonObject {
  readonly id?: string;
  readonly name?: string;
  readonly audience?: string;
  readonly format?: string;
  readonly url?: string;
}

/** A resource exposed by an API or connector. */
export interface Resource extends JsonObject {
  readonly id?: string;
  readonly name?: string;
  readonly status?: string;
}

/** Standard Apideck response envelope. */
export interface ApideckResponse<T> extends JsonObject {
  readonly status_code?: number;
  readonly status?: string;
  readonly data?: T;
  readonly meta?: JsonObject;
  readonly links?: JsonObject;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://unify.apideck.com`. */
  baseUrl?: string;
  /** Apideck application id sent as `x-apideck-app-id`. */
  appId?: string;
  /** Apideck API key sent as a bearer `Authorization` header. */
  apiKey?: string;
  /** Consumer id sent as `x-apideck-consumer-id`. */
  consumerId?: string;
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

/** Parameters shared by every single-record lookup. */
export interface IdParams {
  readonly id: string;
}

/** Parameters for `.../resources/{resource_id}` lookups. */
export interface IdResourceParams extends IdParams {
  readonly resourceId: string;
}

/** Parameters for connector doc lookups. */
export interface IdDocParams extends IdParams {
  readonly docId: string;
}

/** Parameters for connector resource lookups (optional unified API). */
export interface ResourceUnifiedParams extends IdResourceParams {
  readonly unifiedApi?: string;
}

/** Parameters for connector resource example/schema lookups. */
export interface ResourceApiParams extends IdResourceParams {
  readonly apiId: string;
}

/** Parameters for `GET /connector/apis`. */
export interface ApisAllParams {
  readonly cursor?: string | null;
  readonly limit?: number;
  readonly filter?: ApisFilter;
}

/** Parameters for `GET /connector/connectors`. */
export interface ConnectorsAllParams {
  readonly cursor?: string | null;
  readonly limit?: number;
  readonly filter?: ConnectorsFilter;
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

const DEFAULT_BASE_URL = "https://unify.apideck.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface CallParams {
  readonly path?: PathParams;
  readonly query?: QueryParams;
  readonly signal?: AbortSignal;
}

interface RawResponse {
  readonly text: string;
  readonly contentType: string;
}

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

function fillPath(template: string, params: PathParams | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params?.[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

function appendQuery(url: URL, query: QueryParams | undefined): void {
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (typeof value === "object") {
      for (const [subKey, subValue] of Object.entries(value)) {
        if (subValue === undefined || subValue === null || subValue === "") {
          continue;
        }
        url.searchParams.set(`${key}[${subKey}]`, String(subValue));
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

/**
 * Typed client for the Apideck Connector API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.APIDECK_KEY, appId: "app" });
 * const connectors = await client.connectorsAll({ limit: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly appId: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly consumerId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.appId = options.appId;
    this.apiKey = options.apiKey;
    this.consumerId = options.consumerId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams?: PathParams, query?: QueryParams): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = fillPath(path.startsWith("/") ? path : `/${path}`, pathParams);
    const url = new URL(`${base}${filled}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  /** `GET /connector/apis` — list APIs. */
  async apisAll(
    params: ApisAllParams = {},
    options: RequestOptions = {}
  ): Promise<ApideckResponse<readonly Api[]>> {
    return this.requestJson("GET", "/connector/apis", {
      query: { cursor: params.cursor, limit: params.limit, filter: params.filter },
      signal: options.signal,
    });
  }

  /** `GET /connector/apis/{id}` — get one API. */
  async apisOne(
    params: IdParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<Api>> {
    return this.requestJson("GET", "/connector/apis/{id}", {
      path: { id: params.id },
      signal: options.signal,
    });
  }

  /** `GET /connector/apis/{id}/resources/{resource_id}` — get one API resource. */
  async apiResourcesOne(
    params: IdResourceParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<Resource>> {
    return this.requestJson("GET", "/connector/apis/{id}/resources/{resource_id}", {
      path: { id: params.id, resource_id: params.resourceId },
      signal: options.signal,
    });
  }

  /** `GET /connector/apis/{id}/resources/{resource_id}/coverage` — resource mapping coverage. */
  async apiResourceCoverageOne(
    params: IdResourceParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<Resource>> {
    return this.requestJson(
      "GET",
      "/connector/apis/{id}/resources/{resource_id}/coverage",
      {
        path: { id: params.id, resource_id: params.resourceId },
        signal: options.signal,
      }
    );
  }

  /** `GET /connector/connectors` — list connectors. */
  async connectorsAll(
    params: ConnectorsAllParams = {},
    options: RequestOptions = {}
  ): Promise<ApideckResponse<readonly Connector[]>> {
    return this.requestJson("GET", "/connector/connectors", {
      query: { cursor: params.cursor, limit: params.limit, filter: params.filter },
      signal: options.signal,
    });
  }

  /** `GET /connector/connectors/{id}` — get one connector. */
  async connectorsOne(
    params: IdParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<Connector>> {
    return this.requestJson("GET", "/connector/connectors/{id}", {
      path: { id: params.id },
      signal: options.signal,
    });
  }

  /** `GET /connector/connectors/{id}/docs/{doc_id}` — connector doc as markdown. */
  async connectorDocsOne(params: IdDocParams, options: RequestOptions = {}): Promise<string> {
    const url = this.buildUrl("/connector/connectors/{id}/docs/{doc_id}", {
      id: params.id,
      doc_id: params.docId,
    });
    const response = await this.send("GET", url, "text/markdown", options.signal);
    return response.text;
  }

  /** `GET /connector/connectors/{id}/resources/{resource_id}` — get one connector resource. */
  async connectorResourcesOne(
    params: ResourceUnifiedParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<Resource>> {
    return this.requestJson("GET", "/connector/connectors/{id}/resources/{resource_id}", {
      path: { id: params.id, resource_id: params.resourceId },
      query: { unified_api: params.unifiedApi },
      signal: options.signal,
    });
  }

  /** `GET .../unified_api/{api_id}/example` — connector resource example payload. */
  async connectorResourcesExample(
    params: ResourceApiParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<JsonObject>> {
    return this.requestJson(
      "GET",
      "/connector/connectors/{id}/resources/{resource_id}/unified_api/{api_id}/example",
      {
        path: { id: params.id, resource_id: params.resourceId, api_id: params.apiId },
        signal: options.signal,
      }
    );
  }

  /** `GET .../unified_api/{api_id}/schema` — connector resource JSON schema. */
  async connectorResourcesSchema(
    params: ResourceApiParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<JsonObject>> {
    return this.requestJson(
      "GET",
      "/connector/connectors/{id}/resources/{resource_id}/unified_api/{api_id}/schema",
      {
        path: { id: params.id, resource_id: params.resourceId, api_id: params.apiId },
        signal: options.signal,
      }
    );
  }

  private buildHeaders(accept: string): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.appId !== undefined) {
      headers.set("x-apideck-app-id", sanitizeHeaderValue(this.appId));
    }
    if (this.consumerId !== undefined) {
      headers.set("x-apideck-consumer-id", sanitizeHeaderValue(this.consumerId));
    }
    if (this.apiKey !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.apiKey)}`);
    }
    headers.set("Accept", accept);
    return headers;
  }

  private async requestJson<T>(method: string, path: string, params: CallParams): Promise<T> {
    const url = this.buildUrl(path, params.path, params.query);
    const response = await this.send(method, url, "application/json", params.signal);
    let parsed: unknown;
    try {
      parsed = response.text.length === 0 ? undefined : JSON.parse(response.text);
    } catch {
      throw new ApiError("Malformed JSON response", 200, response.text);
    }
    return parsed as T;
  }

  private async send(
    method: string,
    url: URL,
    accept: string,
    signal: AbortSignal | undefined
  ): Promise<RawResponse> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders(accept);
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        if (response.ok) {
          return { text, contentType: response.headers.get("Content-Type") ?? "" };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${url.pathname}`,
          response.status,
          parseBody(text)
        );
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${url.pathname}`);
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
