/**
 * Zero-dependency TypeScript SDK for the Azure API Management Documentation
 * API (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-15`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const DOCUMENTATIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/documentations";
const DOCUMENTATION_PATH = `${DOCUMENTATIONS_PATH}/{documentationId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: DOCUMENTATIONS_PATH, operationId: "Documentation_ListByService" },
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

/** A documentation entity returned by the API Management service. */
export interface DocumentationContract {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
  readonly properties?: {
    readonly title?: string;
    readonly content?: string;
  };
}

/** Request payload for creating or updating a documentation. */
export interface DocumentationUpdateContract {
  readonly properties?: {
    readonly title?: string;
    readonly content?: string;
  };
}

/** Paged result envelope returned by the list operation. */
export interface DocumentationCollection {
  readonly value?: readonly DocumentationContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Resource coordinates shared by every operation of this API. */
export interface ResourcePathParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Coordinates plus the documentation identifier. */
export interface DocumentationPathParams extends ResourcePathParams {
  documentationId: string;
}

/** Parameters accepted by {@link OrchidClient.listDocumentations}. */
export interface ListDocumentationsParams extends ResourcePathParams {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API version sent as the `api-version` query parameter. */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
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
const DEFAULT_API_VERSION = "2022-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Path parameter "${name}" must not be empty`);
  }
  if (/[./\\]/.test(value)) {
    throw new Error(`Path parameter "${name}" contains a forbidden path separator`);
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

/**
 * Typed client for the Azure API Management Documentation API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.listDocumentations({
 *   subscriptionId: "00000000-0000-0000-0000-000000000000",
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
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Expand `{name}` placeholders in an OpenAPI path template. */
  expandPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter "${name}"`);
      }
      return encodePathParam(name, value);
    });
  }

  /** `GET /.../documentations` — lists all Documentations of the service. */
  async listDocumentations(
    params: ListDocumentationsParams,
    options: RequestOptions = {}
  ): Promise<DocumentationCollection> {
    const path = this.expandPath(DOCUMENTATIONS_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
    return this.request<DocumentationCollection>(
      "GET",
      path,
      { "$filter": params.filter, "$top": params.top, "$skip": params.skip },
      undefined,
      options
    );
  }

  /** `HEAD /.../documentations/{documentationId}` — entity tag of a Documentation. */
  async getDocumentationEntityTag(
    params: DocumentationPathParams,
    options: RequestOptions = {}
  ): Promise<string | undefined> {
    const path = this.expandPath(DOCUMENTATION_PATH, { ...params });
    const response = await this.rawRequest("HEAD", path, {}, undefined, options);
    return response.headers.get("ETag") ?? undefined;
  }

  /** `GET /.../documentations/{documentationId}` — details of a Documentation. */
  async getDocumentation(
    params: DocumentationPathParams,
    options: RequestOptions = {}
  ): Promise<DocumentationContract> {
    const path = this.expandPath(DOCUMENTATION_PATH, { ...params });
    return this.request<DocumentationContract>("GET", path, {}, undefined, options);
  }

  /** `PUT /.../documentations/{documentationId}` — creates or updates a Documentation. */
  async createOrUpdateDocumentation(
    params: DocumentationPathParams,
    body: DocumentationContract,
    options: RequestOptions & { ifMatch?: string } = {}
  ): Promise<DocumentationContract> {
    const path = this.expandPath(DOCUMENTATION_PATH, { ...params });
    return this.request<DocumentationContract>(
      "PUT",
      path,
      {},
      { body, ifMatch: options.ifMatch },
      options
    );
  }

  /** `PATCH /.../documentations/{documentationId}` — updates a Documentation. */
  async updateDocumentation(
    params: DocumentationPathParams,
    body: DocumentationUpdateContract,
    options: RequestOptions & { ifMatch: string }
  ): Promise<DocumentationContract> {
    const path = this.expandPath(DOCUMENTATION_PATH, { ...params });
    return this.request<DocumentationContract>(
      "PATCH",
      path,
      {},
      { body, ifMatch: options.ifMatch },
      options
    );
  }

  /** `DELETE /.../documentations/{documentationId}` — deletes a Documentation. */
  async deleteDocumentation(
    params: DocumentationPathParams,
    options: RequestOptions & { ifMatch: string }
  ): Promise<void> {
    const path = this.expandPath(DOCUMENTATION_PATH, { ...params });
    await this.request<undefined>("DELETE", path, {}, { ifMatch: options.ifMatch }, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    payload: { body?: unknown; ifMatch?: string } | undefined,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.rawRequest(method, path, query, payload, options);
    const text = await response.text();
    return parseBody(text, true) as T;
  }

  private async rawRequest(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    payload: { body?: unknown; ifMatch?: string } | undefined,
    options: RequestOptions
  ): Promise<Response> {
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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (payload?.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(payload.ifMatch));
        }
        let body: string | undefined;
        if (payload?.body !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(payload.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });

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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
