/**
 * Zero-dependency TypeScript SDK for the Azure API Management service
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-13`,
 * API version `2020-06-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PORTAL_REVISIONS_PATH = `${SERVICE_PATH}/portalRevisions`;
const PORTAL_REVISION_PATH = `${PORTAL_REVISIONS_PATH}/{portalRevisionId}`;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PORTAL_REVISIONS_PATH, operationId: "PortalRevision_ListByService" },
  { method: "HEAD", path: PORTAL_REVISION_PATH, operationId: "PortalRevision_GetEntityTag" },
  { method: "GET", path: PORTAL_REVISION_PATH, operationId: "PortalRevision_Get" },
  { method: "PUT", path: PORTAL_REVISION_PATH, operationId: "PortalRevision_CreateOrUpdate" },
  { method: "PATCH", path: PORTAL_REVISION_PATH, operationId: "PortalRevision_Update" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path template variables. */
export type PathParams = Readonly<Record<string, string>>;

/** Properties of a developer portal revision. */
export interface PortalRevisionContractProperties {
  readonly description?: string;
  readonly statusDetails?: string;
  readonly status?: string;
  readonly isCurrent?: boolean;
  readonly createdDateTime?: string;
  readonly updatedDateTime?: string;
}

/** Developer portal revision entity. */
export interface PortalRevisionContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: PortalRevisionContractProperties;
}

/** Paged collection of developer portal revisions. */
export interface PortalRevisionCollection {
  readonly value?: readonly PortalRevisionContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Path parameters addressing an API Management service. */
export interface ServicePathParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Path parameters addressing a single portal revision. */
export interface PortalRevisionPathParams extends ServicePathParams {
  portalRevisionId: string;
}

/** Query parameters for the portal revision list operation. */
export interface ListPortalRevisionsQuery {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Optional headers for the portal revision update operation. */
export interface UpdatePortalRevisionOptions {
  ifMatch?: string;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure API version, defaults to `2020-06-01-preview`. */
  apiVersion?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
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
const DEFAULT_API_VERSION = "2020-06-01-preview";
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

function expandPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure API Management portal revision endpoints.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const revisions = await client.listPortalRevisions({
 *   subscriptionId: "0000",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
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

  /** `GET /portalRevisions` — lists developer portal revisions. */
  async listPortalRevisions(
    params: ServicePathParams & ListPortalRevisionsQuery,
    options: RequestOptions = {}
  ): Promise<PortalRevisionCollection> {
    return this.request<PortalRevisionCollection>("GET", PORTAL_REVISIONS_PATH, {
      path: this.servicePath(params),
      query: { "$filter": params.filter, "$top": params.top, "$skip": params.skip },
      signal: options.signal,
    });
  }

  /** `HEAD /portalRevisions/{portalRevisionId}` — reads the entity tag. */
  async getPortalRevisionEntityTag(
    params: PortalRevisionPathParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("HEAD", PORTAL_REVISION_PATH, {
      path: this.revisionPath(params),
      signal: options.signal,
    });
  }

  /** `GET /portalRevisions/{portalRevisionId}` — reads one revision. */
  async getPortalRevision(
    params: PortalRevisionPathParams,
    options: RequestOptions = {}
  ): Promise<PortalRevisionContract> {
    return this.request<PortalRevisionContract>("GET", PORTAL_REVISION_PATH, {
      path: this.revisionPath(params),
      signal: options.signal,
    });
  }

  /** `PUT /portalRevisions/{portalRevisionId}` — creates or replaces a revision. */
  async createOrUpdatePortalRevision(
    params: PortalRevisionPathParams,
    body: PortalRevisionContract,
    options: RequestOptions = {}
  ): Promise<PortalRevisionContract> {
    return this.request<PortalRevisionContract>("PUT", PORTAL_REVISION_PATH, {
      path: this.revisionPath(params),
      body,
      signal: options.signal,
    });
  }

  /** `PATCH /portalRevisions/{portalRevisionId}` — updates a revision. */
  async updatePortalRevision(
    params: PortalRevisionPathParams,
    body: PortalRevisionContract,
    updateOptions: UpdatePortalRevisionOptions = {},
    options: RequestOptions = {}
  ): Promise<PortalRevisionContract> {
    return this.request<PortalRevisionContract>("PATCH", PORTAL_REVISION_PATH, {
      path: this.revisionPath(params),
      body,
      headers: updateOptions.ifMatch === undefined ? {} : { "If-Match": updateOptions.ifMatch },
      signal: options.signal,
    });
  }

  private servicePath(params: ServicePathParams): PathParams {
    return {
      subscriptionId: params.subscriptionId ?? this.subscriptionId ?? "",
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private revisionPath(params: PortalRevisionPathParams): PathParams {
    return { ...this.servicePath(params), portalRevisionId: params.portalRevisionId };
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    call: {
      path?: PathParams;
      query?: Record<string, QueryValue>;
      body?: unknown;
      headers?: Record<string, string>;
      signal?: AbortSignal;
    } = {}
  ): Promise<T> {
    const path = expandPath(pathTemplate, call.path ?? {});
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...call.query });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      call.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(call.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (call.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(call.body);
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
        call.signal?.removeEventListener("abort", forwardAbort);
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
