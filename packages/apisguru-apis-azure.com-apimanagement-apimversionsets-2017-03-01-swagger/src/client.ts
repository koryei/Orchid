/**
 * Zero-dependency TypeScript SDK for the Azure API Management Api Version Set
 * REST API (`apisguru-apis-azure.com-apimanagement-apimversionsets-2017-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import type { ServicePathParams, VersionSetPathParams } from "./service-path-params";

export type { ServicePathParams, VersionSetPathParams };

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/api-version-sets",
    operationId: "ApiVersionSet_ListByService",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/api-version-sets/{versionSetId}",
    operationId: "ApiVersionSet_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/api-version-sets/{versionSetId}",
    operationId: "ApiVersionSet_Get",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/api-version-sets/{versionSetId}",
    operationId: "ApiVersionSet_GetEntityTag",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/api-version-sets/{versionSetId}",
    operationId: "ApiVersionSet_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/api-version-sets/{versionSetId}",
    operationId: "ApiVersionSet_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Where the API version identifier is located in a HTTP request. */
export type VersioningScheme = "Segment" | "Query" | "Header";

/** Resource envelope of an Api Management entity. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Base properties shared by Api Version Set contracts. */
export interface ApiVersionSetEntityBase {
  readonly description?: string;
  readonly versionHeaderName?: string;
  readonly versionQueryName?: string;
}

/** Properties of an API Version Set. */
export interface ApiVersionSetContractProperties extends ApiVersionSetEntityBase {
  readonly displayName: string;
  readonly versioningScheme: VersioningScheme;
}

/** Api Version Set Contract details. */
export interface ApiVersionSetContract extends Resource {
  readonly properties?: ApiVersionSetContractProperties;
}

/** Paged Api Version Set list representation. */
export interface ApiVersionSetCollection {
  readonly nextLink?: string;
  readonly value?: readonly ApiVersionSetContract[];
}

/** Properties used to create or update an API Version Set. */
export interface ApiVersionSetUpdateParametersProperties extends ApiVersionSetEntityBase {
  readonly displayName?: string;
  readonly versioningScheme?: VersioningScheme;
}

/** Parameters to update or create an Api Version Set Contract. */
export interface ApiVersionSetUpdateParameters {
  readonly properties?: ApiVersionSetUpdateParametersProperties;
}

/** Property-level error contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorResponse {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Parameters of the Api Version Set list operation. */
export interface VersionSetListParams extends ServicePathParams {
  /** OData filter expression. */
  filter?: string;
  /** Number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
}

/** Parameters of the Api Version Set read/delete operations. */
export interface VersionSetIdParams extends VersionSetPathParams {
  /** Entity state (Etag) version, `*` applies the operation unconditionally. */
  ifMatch?: string;
}

/** Parameters of the Api Version Set update operation. */
export interface VersionSetUpdateParams extends VersionSetPathParams {
  body: ApiVersionSetUpdateParameters;
  /** Entity state (Etag) version, `*` applies the operation unconditionally. */
  ifMatch: string;
}

/** Parameters of the Api Version Set create/update operation. */
export interface VersionSetCreateOrUpdateParams extends VersionSetPathParams {
  body: ApiVersionSetContract;
  ifMatch?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query parameter value. */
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
const DEFAULT_API_VERSION = "2017-03-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const VERSION_SET_PATH = `${SERVICE_PREFIX}/api-version-sets`;
const VERSION_SET_ITEM_PATH = `${SERVICE_PREFIX}/api-version-sets/{versionSetId}`;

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
 * Typed client for the Azure API Management Api Version Set REST API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "subid", accessToken: token });
 * const sets = await client.apiVersionSetList({ resourceGroupName: "rg1", serviceName: "apim1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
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

  /** Expand `{param}` placeholders of an endpoint path. */
  expandPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** `GET .../api-version-sets` — lists the Api Version Sets of the service. */
  async apiVersionSetList(
    params: VersionSetListParams,
    options: RequestOptions = {}
  ): Promise<ApiVersionSetCollection> {
    return this.request<ApiVersionSetCollection>(
      "GET",
      VERSION_SET_PATH,
      this.servicePath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      undefined,
      options
    );
  }

  /** `GET .../api-version-sets/{versionSetId}` — reads one Api Version Set. */
  async apiVersionSetGet(
    params: VersionSetPathParams,
    options: RequestOptions = {}
  ): Promise<ApiVersionSetContract> {
    return this.request<ApiVersionSetContract>(
      "GET",
      VERSION_SET_ITEM_PATH,
      this.versionSetPath(params),
      {},
      undefined,
      options
    );
  }

  /** `HEAD .../api-version-sets/{versionSetId}` — reads the entity ETag. */
  async apiVersionSetGetEntityTag(
    params: VersionSetPathParams,
    options: RequestOptions = {}
  ): Promise<string | undefined> {
    const response = await this.requestRaw(
      "HEAD",
      VERSION_SET_ITEM_PATH,
      this.versionSetPath(params),
      {},
      undefined,
      options
    );
    return response.headers.get("ETag") ?? undefined;
  }

  /** `DELETE .../api-version-sets/{versionSetId}` — deletes an Api Version Set. */
  async apiVersionSetDelete(params: VersionSetIdParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      VERSION_SET_ITEM_PATH,
      this.versionSetPath(params),
      {},
      undefined,
      options,
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch }
    );
  }

  /** `PATCH .../api-version-sets/{versionSetId}` — updates an Api Version Set. */
  async apiVersionSetUpdate(
    params: VersionSetUpdateParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "PATCH",
      VERSION_SET_ITEM_PATH,
      this.versionSetPath(params),
      {},
      params.body,
      options,
      { "If-Match": params.ifMatch }
    );
  }

  /** `PUT .../api-version-sets/{versionSetId}` — creates or updates an Api Version Set. */
  async apiVersionSetCreateOrUpdate(
    params: VersionSetCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<ApiVersionSetContract> {
    return this.request<ApiVersionSetContract>(
      "PUT",
      VERSION_SET_ITEM_PATH,
      this.versionSetPath(params),
      {},
      params.body,
      options,
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch }
    );
  }

  private servicePath(params: ServicePathParams): Record<string, string> {
    const subscriptionId = params.subscriptionId ?? this.subscriptionId;
    if (subscriptionId === undefined || subscriptionId.length === 0) {
      throw new Error("Missing path parameter: subscriptionId");
    }
    return {
      subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private versionSetPath(params: VersionSetPathParams): Record<string, string> {
    return { ...this.servicePath(params), versionSetId: params.versionSetId };
  }

  private async requestRaw(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<Response> {
    const path = this.expandPath(template, pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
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
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
          if (!headers.has("Content-Type")) {
            headers.set("Content-Type", "application/json");
          }
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parseBody(text, false)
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
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const response = await this.requestRaw(
      method,
      template,
      pathParams,
      query,
      body,
      options,
      extraHeaders
    );
    const text = await response.text();
    return parseBody(text, true) as T;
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
