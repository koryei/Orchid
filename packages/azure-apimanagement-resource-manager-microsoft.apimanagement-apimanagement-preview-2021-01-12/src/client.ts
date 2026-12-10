/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource manager
 * API (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-12`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** The shared collection path of the portal revision resource. */
const PORTAL_REVISIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions";

/** The single portal revision resource path. */
const PORTAL_REVISION_PATH = `${PORTAL_REVISIONS_PATH}/{portalRevisionId}`;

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

/** Path parameters identifying the API Management service. */
export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Path parameters identifying one portal revision. */
export interface PortalRevisionScope extends ServiceScope {
  portalRevisionId: string;
}

/** Properties of a developer portal revision. */
export interface PortalRevisionProperties {
  readonly description?: string;
  readonly status?: string;
  readonly isCurrent?: boolean;
  readonly createdDateTime?: string;
  readonly updatedDateTime?: string;
}

/** A developer portal revision contract. */
export interface PortalRevisionContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: PortalRevisionProperties;
}

/** A pageable collection of portal revisions. */
export interface PortalRevisionCollection {
  readonly value?: readonly PortalRevisionContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Request body accepted by `PUT`/`PATCH` on a portal revision. */
export interface PortalRevisionContractBody {
  properties?: PortalRevisionProperties;
}

/** Query parameters for `PortalRevision_ListByService`. */
export interface ListPortalRevisionsParams extends ServiceScope {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Result of a `HEAD` request: the entity tag plus the raw response. */
export interface EntityTagResult {
  etag: string | null;
  status: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default Azure API version query value. */
  apiVersion?: string;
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  /** Overrides `ClientOptions.apiVersion` for this call. */
  apiVersion?: string;
}

/** Extra request metadata: conditional headers and abort signal. */
export interface MutationOptions extends RequestOptions {
  /** Value for the `If-Match` header (required by `PATCH`). */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2021-01-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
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

/**
 * Typed client for the Azure API Management resource manager API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const revisions = await client.listPortalRevisions({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path, expanding `{param}` placeholders. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const expanded = path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeSegment(value);
    });
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = expanded.startsWith("/") ? expanded : `/${expanded}`;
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

  /** `GET /portalRevisions` — lists the developer portal revisions of a service. */
  async listPortalRevisions(
    params: ListPortalRevisionsParams,
    options: RequestOptions = {}
  ): Promise<PortalRevisionCollection> {
    return this.request<PortalRevisionCollection>(
      "GET",
      PORTAL_REVISIONS_PATH,
      this.scopeParams(params),
      { "$filter": params.filter, "$top": params.top, "$skip": params.skip },
      undefined,
      {},
      options
    );
  }

  /** `HEAD /portalRevisions/{portalRevisionId}` — reads the current entity tag. */
  async getPortalRevisionEntityTag(
    params: PortalRevisionScope,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const response = await this.rawRequest(
      "HEAD",
      PORTAL_REVISION_PATH,
      this.revisionParams(params),
      {},
      undefined,
      {},
      options
    );
    return { etag: response.response.headers.get("ETag"), status: response.response.status };
  }

  /** `GET /portalRevisions/{portalRevisionId}` — gets one portal revision. */
  async getPortalRevision(
    params: PortalRevisionScope,
    options: RequestOptions = {}
  ): Promise<PortalRevisionContract> {
    return this.request<PortalRevisionContract>(
      "GET",
      PORTAL_REVISION_PATH,
      this.revisionParams(params),
      {},
      undefined,
      {},
      options
    );
  }

  /** `PUT /portalRevisions/{portalRevisionId}` — creates or updates a portal revision. */
  async createOrUpdatePortalRevision(
    params: PortalRevisionScope,
    body: PortalRevisionContractBody,
    options: MutationOptions = {}
  ): Promise<PortalRevisionContract> {
    return this.request<PortalRevisionContract>(
      "PUT",
      PORTAL_REVISION_PATH,
      this.revisionParams(params),
      {},
      body,
      this.conditionalHeaders(options),
      options
    );
  }

  /** `PATCH /portalRevisions/{portalRevisionId}` — updates the description or makes it current. */
  async updatePortalRevision(
    params: PortalRevisionScope,
    body: PortalRevisionContractBody,
    options: MutationOptions = {}
  ): Promise<PortalRevisionContract> {
    return this.request<PortalRevisionContract>(
      "PATCH",
      PORTAL_REVISION_PATH,
      this.revisionParams(params),
      {},
      body,
      this.conditionalHeaders(options),
      options
    );
  }

  private scopeParams(params: ServiceScope): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private revisionParams(params: PortalRevisionScope): Record<string, string> {
    return { ...this.scopeParams(params), portalRevisionId: params.portalRevisionId };
  }

  private conditionalHeaders(options: MutationOptions): Record<string, string> {
    return options.ifMatch ? { "If-Match": options.ifMatch } : {};
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    extraHeaders: Record<string, string>,
    options: RequestOptions
  ): Promise<T> {
    const result = await this.rawRequest(
      method,
      path,
      pathParams,
      query,
      body,
      extraHeaders,
      options
    );
    return result.parsed as T;
  }

  private async rawRequest(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    extraHeaders: Record<string, string>,
    options: RequestOptions
  ): Promise<{ response: Response; parsed: unknown }> {
    const url = this.buildUrl(path, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        headers.set("Accept", "application/json");
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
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
          return { response, parsed };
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
