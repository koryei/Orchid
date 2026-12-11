/**
 * Zero-dependency TypeScript SDK for the Azure API Management ApiVersionSet
 * resource API (`Microsoft.ApiManagement`, api-version `2023-03-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const VERSION_SET_PATH = `${SERVICE_PREFIX}/apiVersionSets`;
const VERSION_SET_ID_PATH = `${VERSION_SET_PATH}/{versionSetId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: VERSION_SET_PATH, operationId: "ApiVersionSet_ListByService" },
  { method: "HEAD", path: VERSION_SET_ID_PATH, operationId: "ApiVersionSet_GetEntityTag" },
  { method: "GET", path: VERSION_SET_ID_PATH, operationId: "ApiVersionSet_Get" },
  { method: "PUT", path: VERSION_SET_ID_PATH, operationId: "ApiVersionSet_CreateOrUpdate" },
  { method: "PATCH", path: VERSION_SET_ID_PATH, operationId: "ApiVersionSet_Update" },
  { method: "DELETE", path: VERSION_SET_ID_PATH, operationId: "ApiVersionSet_Delete" },
];

/** Default API version required by every Azure Resource Manager request. */
export const API_VERSION = "2023-03-01-preview";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Property bag carried by an API version set contract. */
export interface ApiVersionSetContractProperties {
  readonly displayName?: string;
  readonly description?: string;
  readonly versioningScheme: string;
  readonly versionQueryName?: string;
  readonly versionHeaderName?: string;
}

/** An API version set returned by the service. */
export interface ApiVersionSetContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: ApiVersionSetContractProperties;
}

/** Paged collection of API version sets. */
export interface ApiVersionSetCollection {
  readonly value?: readonly ApiVersionSetContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Update payload for `PATCH`. */
export interface ApiVersionSetUpdateParameters {
  readonly properties?: Partial<ApiVersionSetContractProperties>;
}

/** Resource identifiers shared by every operation. */
export interface ResourceIds {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Parameters accepted by {@link OrchidClient.listByService}. */
export interface ListByServiceParams extends ResourceIds {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Parameters accepted by {@link OrchidClient.getEntityTag}. */
export type VersionSetIdParams = ResourceIds & { versionSetId: string };

/** Parameters accepted by {@link OrchidClient.createOrUpdate}. */
export interface CreateOrUpdateParams extends VersionSetIdParams {
  body: ApiVersionSetContract;
  ifMatch?: string;
}

/** Parameters accepted by {@link OrchidClient.update}. */
export interface UpdateParams extends VersionSetIdParams {
  body: ApiVersionSetUpdateParameters;
  ifMatch: string;
}

/** Parameters accepted by {@link OrchidClient.remove}. */
export interface DeleteParams extends VersionSetIdParams {
  ifMatch: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** ARM endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Overrides the `api-version` query parameter. */
  apiVersion?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathSegment(value: string, name: string): string {
  if (value.length === 0 || /[/\\?#\s]/.test(value) || value === "." || value === "..") {
    throw new Error(`Invalid path parameter ${name}: ${JSON.stringify(value)}`);
  }
  return encodeURIComponent(value);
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

/** Result of a request with no JSON payload (HEAD / DELETE). */
export interface EmptyResult {
  readonly status: number;
  readonly etag: string | null;
}

/**
 * Typed client for the Azure API Management API version set resource.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ARM_TOKEN });
 * const sets = await client.listByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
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

  /** Expand a templated path with validated, encoded segments. */
  expandPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([a-zA-Z]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return sanitizePathSegment(value, name);
    });
  }

  /** `GET .../apiVersionSets` — lists the API version sets of a service. */
  async listByService(
    params: ListByServiceParams,
    options: RequestOptions = {}
  ): Promise<ApiVersionSetCollection> {
    const path = this.expandPath(VERSION_SET_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
    const result = await this.request<ApiVersionSetCollection>(
      "GET",
      path,
      {
        "$filter": params.filter,
        "$top": params.top,
        "$skip": params.skip,
        "api-version": this.apiVersion,
      },
      undefined,
      options
    );
    return result.body ?? {};
  }

  /** `HEAD .../apiVersionSets/{versionSetId}` — entity tag of a version set. */
  async getEntityTag(params: VersionSetIdParams, options: RequestOptions = {}): Promise<EmptyResult> {
    const path = this.expandPath(VERSION_SET_ID_PATH, this.pathIds(params));
    const result = await this.request<unknown>(
      "HEAD",
      path,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
    return { status: result.status, etag: result.etag };
  }

  /** `GET .../apiVersionSets/{versionSetId}` — details of one version set. */
  async get(params: VersionSetIdParams, options: RequestOptions = {}): Promise<ApiVersionSetContract> {
    const path = this.expandPath(VERSION_SET_ID_PATH, this.pathIds(params));
    const result = await this.request<ApiVersionSetContract>(
      "GET",
      path,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
    return result.body ?? {};
  }

  /** `PUT .../apiVersionSets/{versionSetId}` — creates or updates a version set. */
  async createOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<ApiVersionSetContract> {
    const path = this.expandPath(VERSION_SET_ID_PATH, this.pathIds(params));
    const result = await this.request<ApiVersionSetContract>(
      "PUT",
      path,
      { "api-version": this.apiVersion },
      params.body,
      options,
      { "If-Match": params.ifMatch }
    );
    return result.body ?? {};
  }

  /** `PATCH .../apiVersionSets/{versionSetId}` — updates a version set. */
  async update(params: UpdateParams, options: RequestOptions = {}): Promise<ApiVersionSetContract> {
    const path = this.expandPath(VERSION_SET_ID_PATH, this.pathIds(params));
    const result = await this.request<ApiVersionSetContract>(
      "PATCH",
      path,
      { "api-version": this.apiVersion },
      params.body,
      options,
      { "If-Match": params.ifMatch }
    );
    return result.body ?? {};
  }

  /** `DELETE .../apiVersionSets/{versionSetId}` — deletes a version set. */
  async remove(params: DeleteParams, options: RequestOptions = {}): Promise<EmptyResult> {
    const path = this.expandPath(VERSION_SET_ID_PATH, this.pathIds(params));
    const result = await this.request<unknown>(
      "DELETE",
      path,
      { "api-version": this.apiVersion },
      undefined,
      options,
      { "If-Match": params.ifMatch }
    );
    return { status: result.status, etag: result.etag };
  }

  private pathIds(params: VersionSetIdParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      versionSetId: params.versionSetId,
    };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string | undefined> = {}
  ): Promise<{ body: T | undefined; status: number; etag: string | null }> {
    const url = this.buildUrl(path, query);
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          if (value !== undefined && value !== "") {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return {
            body: parsed as T | undefined,
            status: response.status,
            etag: response.headers.get("ETag"),
          };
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
