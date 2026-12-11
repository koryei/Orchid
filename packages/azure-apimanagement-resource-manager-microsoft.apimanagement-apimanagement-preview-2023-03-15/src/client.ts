/**
 * Zero-dependency TypeScript SDK for the Azure API Management Documentation
 * resource (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-15`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/documentations";
const DOCUMENTATION_PATH = `${SERVICE_PATH}/{documentationId}`;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SERVICE_PATH, operationId: "Documentation_ListByService" },
  { method: "HEAD", path: DOCUMENTATION_PATH, operationId: "Documentation_GetEntityTag" },
  { method: "GET", path: DOCUMENTATION_PATH, operationId: "Documentation_Get" },
  { method: "PUT", path: DOCUMENTATION_PATH, operationId: "Documentation_CreateOrUpdate" },
  { method: "PATCH", path: DOCUMENTATION_PATH, operationId: "Documentation_Update" },
  { method: "DELETE", path: DOCUMENTATION_PATH, operationId: "Documentation_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Editable properties of a documentation entity. */
export interface DocumentationProperties {
  readonly title?: string;
  readonly content?: string;
}

/** A documentation entity as returned by the service. */
export interface DocumentationContract {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
  readonly properties?: DocumentationProperties;
}

/** Update payload for `PATCH` operations. */
export interface DocumentationUpdateContract {
  readonly properties?: DocumentationProperties;
}

/** Paged result envelope returned by the list operation. */
export interface DocumentationCollection {
  readonly value?: readonly DocumentationContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Parameters identifying the API Management service instance. */
export interface ServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Parameters identifying one documentation entity. */
export interface DocumentationIdParams extends ServiceParams {
  documentationId: string;
}

/** Query options accepted by the list operation. */
export interface ListByServiceParams extends ServiceParams {
  /** OData filter, e.g. `name eq 'docs'`. */
  filter?: string;
  /** Maximum number of entries to return. */
  top?: number;
  /** Number of entries to skip. */
  skip?: number;
  /** API version override (default `2023-03-01-preview`). */
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Service root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value. */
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

/** Per-call options for conditional writes. */
export interface ConditionalRequestOptions extends RequestOptions {
  /** Entity tag for optimistic concurrency (`If-Match` header). */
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
const DEFAULT_API_VERSION = "2023-03-01-preview";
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

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure API Management Documentation resource.
 *
 * @example
 * const client = new OrchidClient();
 * const documentations = await client.listByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  /** `GET /documentations` — lists all documentations of the service instance. */
  async listByService(
    params: ListByServiceParams,
    options: RequestOptions = {}
  ): Promise<DocumentationCollection> {
    return this.requestJson<DocumentationCollection>(
      "GET",
      SERVICE_PATH,
      this.servicePathParams(params),
      {
        "$filter": params.filter,
        $top: params.top,
        $skip: params.skip,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
  }

  /** `HEAD /documentations/{documentationId}` — entity tag of a documentation. */
  async getEntityTag(
    params: DocumentationIdParams,
    options: RequestOptions = {}
  ): Promise<string | undefined> {
    const response = await this.requestRaw(
      "HEAD",
      DOCUMENTATION_PATH,
      this.docPathParams(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
    return response.headers.get("ETag") ?? undefined;
  }

  /** `GET /documentations/{documentationId}` — returns one documentation entity. */
  async get(
    params: DocumentationIdParams,
    options: RequestOptions = {}
  ): Promise<DocumentationContract> {
    return this.requestJson<DocumentationContract>(
      "GET",
      DOCUMENTATION_PATH,
      this.docPathParams(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT /documentations/{documentationId}` — creates or replaces a documentation. */
  async createOrUpdate(
    params: DocumentationIdParams,
    body: DocumentationContract,
    options: ConditionalRequestOptions = {}
  ): Promise<DocumentationContract> {
    return this.requestJson<DocumentationContract>(
      "PUT",
      DOCUMENTATION_PATH,
      this.docPathParams(params),
      { "api-version": this.apiVersion },
      body,
      options,
      conditionalHeaders(options.ifMatch)
    );
  }

  /** `PATCH /documentations/{documentationId}` — updates an existing documentation. */
  async update(
    params: DocumentationIdParams,
    body: DocumentationUpdateContract,
    options: ConditionalRequestOptions = {}
  ): Promise<DocumentationContract> {
    return this.requestJson<DocumentationContract>(
      "PATCH",
      DOCUMENTATION_PATH,
      this.docPathParams(params),
      { "api-version": this.apiVersion },
      body,
      options,
      conditionalHeaders(options.ifMatch)
    );
  }

  /** `DELETE /documentations/{documentationId}` — deletes a documentation. */
  async delete(params: DocumentationIdParams, options: ConditionalRequestOptions = {}): Promise<void> {
    await this.requestRaw(
      "DELETE",
      DOCUMENTATION_PATH,
      this.docPathParams(params),
      { "api-version": this.apiVersion },
      undefined,
      options,
      conditionalHeaders(options.ifMatch)
    );
  }

  private servicePathParams(params: ServiceParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private docPathParams(params: DocumentationIdParams): Record<string, string> {
    return { ...this.servicePathParams(params), documentationId: params.documentationId };
  }

  private async requestJson<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders?: Record<string, string>
  ): Promise<T> {
    const response = await this.requestRaw(
      method,
      pathTemplate,
      pathParams,
      query,
      body,
      options,
      extraHeaders
    );
    const text = await response.text();
    return parseBody(text, true) as T;
  }

  private async requestRaw(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders?: Record<string, string>
  ): Promise<Response> {
    const path = fillPath(pathTemplate, pathParams);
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
        for (const [key, value] of Object.entries(extraHeaders ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        const parsed = parseBody(text, false);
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

function conditionalHeaders(ifMatch: string | undefined): Record<string, string> | undefined {
  return ifMatch ? { "If-Match": ifMatch } : undefined;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
