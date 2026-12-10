/**
 * Zero-dependency TypeScript SDK for the Azure API Management service API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-31`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Collection path for the ApiVersionSet resource. */
export const VERSION_SETS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets";

/** Item path for a single ApiVersionSet resource. */
export const VERSION_SET_PATH = `${VERSION_SETS_PATH}/{versionSetId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: VERSION_SETS_PATH, operationId: "ApiVersionSet_ListByService" },
  { method: "HEAD", path: VERSION_SET_PATH, operationId: "ApiVersionSet_GetEntityTag" },
  { method: "GET", path: VERSION_SET_PATH, operationId: "ApiVersionSet_Get" },
  { method: "PUT", path: VERSION_SET_PATH, operationId: "ApiVersionSet_CreateOrUpdate" },
  { method: "PATCH", path: VERSION_SET_PATH, operationId: "ApiVersionSet_Update" },
  { method: "DELETE", path: VERSION_SET_PATH, operationId: "ApiVersionSet_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object exchanged with the Azure Resource Manager API. */
export type JsonObject = Record<string, unknown>;

/** Paged ApiVersionSet collection returned by the list operation. */
export interface ApiVersionSetCollection {
  readonly value?: readonly JsonObject[];
  readonly nextLink?: string;
}

/** Addressing information shared by every operation of the service. */
export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Addressing information for a single ApiVersionSet resource. */
export interface VersionSetScope extends ServiceScope {
  versionSetId: string;
}

/** Parameters of `GET /apiVersionSets`. */
export interface ListParams extends ServiceScope {
  filter?: string;
  top?: number;
  skip?: number;
  apiVersion?: string;
}

/** Parameters of a read operation (`GET` / `HEAD`). */
export interface ReadParams extends VersionSetScope {
  apiVersion?: string;
}

/** Parameters of a mutating operation (`PUT` / `PATCH` / `DELETE`). */
export interface WriteParams extends VersionSetScope {
  apiVersion?: string;
  ifMatch?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2019-12-01-preview`). */
  apiVersion?: string;
  /** Subscription key sent as `Ocp-Apim-Subscription-Key`. */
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

interface RawResult {
  readonly status: number;
  readonly etag: string | undefined;
  readonly data: unknown;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-12-01-preview";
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

/** Replace `{name}` placeholders with URI-encoded path parameter values. */
export function fillPath(template: string, params: object): string {
  const values: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string") {
      values[key] = value;
    }
  }
  return template.replace(/\{(\w+)\}/g, (match: string, key: string): string => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure API Management ApiVersionSet API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.APIM_KEY });
 * const sets = await client.listApiVersionSets({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.apiKey = options.apiKey;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /apiVersionSets` — lists the API version sets of a service instance. */
  async listApiVersionSets(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<ApiVersionSetCollection> {
    const result = await this.send(
      "GET",
      fillPath(VERSION_SETS_PATH, params),
      {
        $filter: params.filter,
        $top: params.top,
        $skip: params.skip,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      {},
      options
    );
    return (result.data ?? {}) as ApiVersionSetCollection;
  }

  /** `HEAD /apiVersionSets/{versionSetId}` — returns the current ETag of a version set. */
  async getApiVersionSetEntityTag(
    params: ReadParams,
    options: RequestOptions = {}
  ): Promise<string | undefined> {
    const result = await this.send(
      "HEAD",
      fillPath(VERSION_SET_PATH, params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      {},
      options
    );
    return result.etag;
  }

  /** `GET /apiVersionSets/{versionSetId}` — gets the details of a version set. */
  async getApiVersionSet(params: ReadParams, options: RequestOptions = {}): Promise<JsonObject> {
    const result = await this.send(
      "GET",
      fillPath(VERSION_SET_PATH, params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      {},
      options
    );
    return (result.data ?? {}) as JsonObject;
  }

  /** `PUT /apiVersionSets/{versionSetId}` — creates or updates a version set. */
  async createOrUpdateApiVersionSet(
    params: WriteParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const result = await this.send(
      "PUT",
      fillPath(VERSION_SET_PATH, params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      { body, ifMatch: params.ifMatch },
      options
    );
    return (result.data ?? {}) as JsonObject;
  }

  /** `PATCH /apiVersionSets/{versionSetId}` — updates an existing version set. */
  async updateApiVersionSet(
    params: WriteParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send(
      "PATCH",
      fillPath(VERSION_SET_PATH, params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      { body, ifMatch: params.ifMatch },
      options
    );
  }

  /** `DELETE /apiVersionSets/{versionSetId}` — deletes a version set. */
  async deleteApiVersionSet(params: WriteParams, options: RequestOptions = {}): Promise<void> {
    await this.send(
      "DELETE",
      fillPath(VERSION_SET_PATH, params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      { ifMatch: params.ifMatch },
      options
    );
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    init: { body?: JsonObject; ifMatch?: string },
    options: RequestOptions
  ): Promise<RawResult> {
    const url = this.buildUrl(path, query);
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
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
        if (this.apiKey !== undefined) {
          headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.apiKey));
        }
        if (init.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(init.ifMatch));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, etag: response.headers.get("ETag") ?? undefined, data: parsed };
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
