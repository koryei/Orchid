/**
 * Zero-dependency TypeScript SDK for the Azure API Management developer
 * portal revisions API (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-13`).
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
const REVISIONS_PATH = `${SERVICE_PATH}/portalRevisions`;
const REVISION_PATH = `${REVISIONS_PATH}/{portalRevisionId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: REVISIONS_PATH, operationId: "PortalRevision_ListByService" },
  { method: "HEAD", path: REVISION_PATH, operationId: "PortalRevision_GetEntityTag" },
  { method: "GET", path: REVISION_PATH, operationId: "PortalRevision_Get" },
  { method: "PUT", path: REVISION_PATH, operationId: "PortalRevision_CreateOrUpdate" },
  { method: "PATCH", path: REVISION_PATH, operationId: "PortalRevision_Update" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters shared by every operation of the service. */
export interface ServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Path parameters addressing one portal revision. */
export interface RevisionParams extends ServiceParams {
  portalRevisionId: string;
}

/** Desired state of a developer portal revision. */
export interface PortalRevisionContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly description?: string;
    readonly status?: string;
    readonly isCurrent?: boolean;
    readonly createdDateTime?: string;
    readonly updatedDateTime?: string;
  };
}

/** Paged collection of portal revisions returned by the list operation. */
export interface PortalRevisionCollection {
  readonly value?: readonly PortalRevisionContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** OData query parameters accepted by the list operation. */
export interface ListRevisionsQuery {
  /** OData filter, e.g. `isCurrent eq true`. */
  $filter?: string;
  /** Maximum number of entries to return. */
  $top?: number;
  /** Number of entries to skip. */
  $skip?: number;
}

/** Constructor options for {@link ApiManagementClient}. */
export interface ClientOptions {
  /** Management endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** API version sent as `api-version` (default `2023-09-01-preview`). */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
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

/** Options for conditional writes. */
export interface WriteOptions extends RequestOptions {
  /** `If-Match` value; defaults to `*` for update operations. */
  ifMatch?: string;
}

/** Result of a HEAD request: the entity tag plus status. */
export interface EntityTagResult {
  readonly etag: string | null;
  readonly status: number;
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
const DEFAULT_API_VERSION = "2023-09-01-preview";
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

function fillPath(template: string, params: object): string {
  const bag = params as unknown as Record<string, string | undefined>;
  return template.replace(/\{([^}]+)\}/g, (match: string, key: string): string => {
    const value = bag[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure API Management portal revisions API.
 *
 * @example
 * const client = new ApiManagementClient({ accessToken: process.env.AZURE_TOKEN });
 * const revisions = await client.listByService({ subscriptionId: "s", resourceGroupName: "rg", serviceName: "apim" });
 */
export class ApiManagementClient {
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
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /portalRevisions` - lists the developer portal revisions of a service. */
  async listByService(
    params: ServiceParams,
    query: ListRevisionsQuery = {},
    options: RequestOptions = {}
  ): Promise<PortalRevisionCollection> {
    const odata: Record<string, QueryValue> = {
      $filter: query.$filter,
      $top: query.$top,
      $skip: query.$skip,
    };
    return this.request<PortalRevisionCollection>("GET", REVISIONS_PATH, params, odata, undefined, options);
  }

  /** `HEAD /portalRevisions/{portalRevisionId}` - reads the entity tag of a revision. */
  async getEntityTag(params: RevisionParams, options: RequestOptions = {}): Promise<EntityTagResult> {
    const response = await this.send("HEAD", REVISION_PATH, params, {}, undefined, options);
    return { etag: response.headers.get("ETag"), status: response.status };
  }

  /** `GET /portalRevisions/{portalRevisionId}` - fetches one revision. */
  async get(params: RevisionParams, options: RequestOptions = {}): Promise<PortalRevisionContract> {
    return this.request<PortalRevisionContract>("GET", REVISION_PATH, params, {}, undefined, options);
  }

  /** `PUT /portalRevisions/{portalRevisionId}` - creates or updates a revision. */
  async createOrUpdate(
    params: RevisionParams,
    body: PortalRevisionContract,
    options: RequestOptions = {}
  ): Promise<PortalRevisionContract> {
    return this.request<PortalRevisionContract>("PUT", REVISION_PATH, params, {}, body, options);
  }

  /** `PATCH /portalRevisions/{portalRevisionId}` - updates the description or makes it current. */
  async update(
    params: RevisionParams,
    body: PortalRevisionContract,
    options: WriteOptions = {}
  ): Promise<PortalRevisionContract> {
    return this.request<PortalRevisionContract>("PATCH", REVISION_PATH, params, {}, body, {
      signal: options.signal,
      ifMatch: options.ifMatch ?? "*",
    });
  }

  private async request<T>(
    method: string,
    path: string,
    params: object,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions & { ifMatch?: string }
  ): Promise<T> {
    const response = await this.send(method, path, params, query, body, options);
    const text = await response.text();
    return parseBody(text, response.ok) as T;
  }

  private async send(
    method: string,
    path: string,
    params: object,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions & { ifMatch?: string }
  ): Promise<Response> {
    const url = this.buildUrl(fillPath(path, params), { ...query, "api-version": this.apiVersion });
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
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

        if (response.ok) {
          return response;
        }
        const text = await response.text();
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parseBody(text, false));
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

/** Convenience factory mirroring `new ApiManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): ApiManagementClient {
  return new ApiManagementClient(options);
}
