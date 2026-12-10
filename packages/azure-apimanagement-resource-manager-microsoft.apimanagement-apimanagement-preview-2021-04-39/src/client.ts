/**
 * Zero-dependency TypeScript SDK for the Azure API Management ApiVersionSet
 * resource provider (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-39`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const VERSION_SET_PATH = `${SERVICE_PATH}/apiVersionSets`;
const VERSION_SET_ITEM_PATH = `${VERSION_SET_PATH}/{versionSetId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: VERSION_SET_PATH, operationId: "ApiVersionSet_ListByService" },
  { method: "HEAD", path: VERSION_SET_ITEM_PATH, operationId: "ApiVersionSet_GetEntityTag" },
  { method: "GET", path: VERSION_SET_ITEM_PATH, operationId: "ApiVersionSet_Get" },
  { method: "PUT", path: VERSION_SET_ITEM_PATH, operationId: "ApiVersionSet_CreateOrUpdate" },
  { method: "PATCH", path: VERSION_SET_ITEM_PATH, operationId: "ApiVersionSet_Update" },
  { method: "DELETE", path: VERSION_SET_ITEM_PATH, operationId: "ApiVersionSet_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Values substituted into `{placeholder}` path segments. */
export type PathParams = Record<string, string>;

/** API version used by every request unless overridden. */
export const DEFAULT_API_VERSION = "2021-04-01-preview";

/** Default ARM endpoint from the OpenAPI `servers` block. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Arm resource envelope for an API Version Set. */
export interface ApiVersionSetContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Record<string, unknown>;
}

/** Patch payload accepted by `PATCH .../apiVersionSets/{versionSetId}`. */
export interface ApiVersionSetUpdateParameters {
  readonly properties?: Record<string, unknown>;
}

/** Paged collection returned by `GET .../apiVersionSets`. */
export interface ApiVersionSetCollection {
  readonly value?: readonly ApiVersionSetContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** ARM root, defaults to the OpenAPI server URL. */
  baseUrl?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Default resource group used when a call omits it. */
  resourceGroupName?: string;
  /** Default API Management service name used when a call omits it. */
  serviceName?: string;
  /** `api-version` query value (default `2021-04-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Scope shared by every operation. */
export interface ScopeParams {
  subscriptionId?: string;
  resourceGroupName?: string;
  serviceName?: string;
  signal?: AbortSignal;
}

/** Scope of an operation targeting one API Version Set. */
export interface ItemParams extends ScopeParams {
  versionSetId: string;
}

/** Parameters of `GET .../apiVersionSets`. */
export interface ListParams extends ScopeParams {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Parameters of `PUT .../apiVersionSets/{versionSetId}`. */
export interface CreateOrUpdateParams extends ItemParams {
  body: ApiVersionSetContract;
  ifMatch?: string;
}

/** Parameters of `PATCH .../apiVersionSets/{versionSetId}`. */
export interface UpdateParams extends ItemParams {
  body: ApiVersionSetUpdateParameters;
  ifMatch: string;
}

/** Parameters of `HEAD`/`DELETE .../apiVersionSets/{versionSetId}`. */
export interface EntityTagParams extends ItemParams {
  ifMatch?: string;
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

const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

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

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function parseRetryAfter(header: string | null): number {
  if (!header) {
    return 0;
  }
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  const date = Date.parse(header);
  if (Number.isFinite(date)) {
    return Math.min(Math.max(date - Date.now(), 0), 2000);
  }
  return 0;
}

/**
 * Typed client for the Azure API Management ApiVersionSet resource provider.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "sub", resourceGroupName: "rg", serviceName: "apim" });
 * const sets = await client.listApiVersionSets();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly resourceGroupName: string | undefined;
  private readonly serviceName: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.serviceName = options.serviceName;
    this.token = options.token;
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

  /** Resolve the `{subscriptionId}`/`{resourceGroupName}`/`{serviceName}` path segments. */
  private resolveScope(params: ScopeParams): PathParams {
    const subscriptionId = params.subscriptionId ?? this.subscriptionId;
    const resourceGroupName = params.resourceGroupName ?? this.resourceGroupName;
    const serviceName = params.serviceName ?? this.serviceName;
    if (!subscriptionId || !resourceGroupName || !serviceName) {
      throw new Error("subscriptionId, resourceGroupName and serviceName are required");
    }
    return { subscriptionId, resourceGroupName, serviceName };
  }

  private resolveItem(params: ItemParams): PathParams {
    return { ...this.resolveScope(params), versionSetId: params.versionSetId };
  }

  /** `GET .../apiVersionSets` — list the API Version Sets of a service. */
  async listApiVersionSets(params: ListParams = {}): Promise<ApiVersionSetCollection> {
    const path = fillPath(VERSION_SET_PATH, this.resolveScope(params));
    const { data } = await this.send("GET", path, {
      signal: params.signal,
      query: { $filter: params.filter, $top: params.top, $skip: params.skip },
    });
    return data as ApiVersionSetCollection;
  }

  /** `HEAD .../apiVersionSets/{versionSetId}` — read the current ETag. */
  async getApiVersionSetEntityTag(params: ItemParams): Promise<string | undefined> {
    const path = fillPath(VERSION_SET_ITEM_PATH, this.resolveItem(params));
    const { response } = await this.send("HEAD", path, { signal: params.signal });
    return response.headers.get("etag") ?? undefined;
  }

  /** `GET .../apiVersionSets/{versionSetId}` — read one API Version Set. */
  async getApiVersionSet(params: ItemParams): Promise<ApiVersionSetContract> {
    const path = fillPath(VERSION_SET_ITEM_PATH, this.resolveItem(params));
    const { data } = await this.send("GET", path, { signal: params.signal });
    return data as ApiVersionSetContract;
  }

  /** `PUT .../apiVersionSets/{versionSetId}` — create or replace an API Version Set. */
  async createOrUpdateApiVersionSet(params: CreateOrUpdateParams): Promise<ApiVersionSetContract> {
    const path = fillPath(VERSION_SET_ITEM_PATH, this.resolveItem(params));
    const { data } = await this.send("PUT", path, {
      signal: params.signal,
      body: params.body,
      headers: params.ifMatch ? { "If-Match": params.ifMatch } : undefined,
    });
    return data as ApiVersionSetContract;
  }

  /** `PATCH .../apiVersionSets/{versionSetId}` — update an API Version Set. */
  async updateApiVersionSet(params: UpdateParams): Promise<ApiVersionSetContract> {
    const path = fillPath(VERSION_SET_ITEM_PATH, this.resolveItem(params));
    const { data } = await this.send("PATCH", path, {
      signal: params.signal,
      body: params.body,
      headers: { "If-Match": params.ifMatch },
    });
    return data as ApiVersionSetContract;
  }

  /** `DELETE .../apiVersionSets/{versionSetId}` — delete an API Version Set. */
  async deleteApiVersionSet(params: EntityTagParams): Promise<void> {
    const path = fillPath(VERSION_SET_ITEM_PATH, this.resolveItem(params));
    await this.send("DELETE", path, {
      signal: params.signal,
      headers: params.ifMatch ? { "If-Match": params.ifMatch } : undefined,
    });
  }

  private async send(
    method: string,
    path: string,
    options: RequestOptions = {}
  ): Promise<{ response: Response; data: unknown }> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...options.query });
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: payload,
        });
        const data = await this.readBody(response);

        if (response.ok) {
          return { response, data };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
          await sleep(retryAfter > 0 ? retryAfter : this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, data);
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

  private async readBody(response: Response): Promise<unknown> {
    const text = await response.text();
    if (text.length === 0) {
      return undefined;
    }
    try {
      return JSON.parse(text);
    } catch {
      if (response.ok) {
        throw new ApiError("Malformed JSON response", response.status, text);
      }
      return text;
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
