/**
 * Zero-dependency TypeScript SDK for the Azure API Management
 * `ProductsByTag` preview API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-10`).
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
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/productsByTags",
    operationId: "Product_ListByTags",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters shared by the Azure API Management resource endpoints. */
export interface ResourcePathParams {
  /** Azure subscription identifier. */
  subscriptionId: string;
  /** Azure resource group name. */
  resourceGroupName: string;
  /** API Management service name. */
  serviceName: string;
}

/** A single product entity returned by the collection endpoint. */
export interface ProductContract {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
  readonly properties?: {
    readonly displayName?: string;
    readonly description?: string;
    readonly terms?: string;
    readonly subscriptionRequired?: boolean;
    readonly approvalRequired?: boolean;
    readonly state?: string;
    readonly subscriptionCount?: number;
  };
}

/** A tag resource paired with the products carrying it. */
export interface TagResourceContract {
  readonly tag?: { readonly name?: string };
  readonly product?: ProductContract;
}

/** Paged collection of tag/product pairs. */
export interface TagResourceCollection {
  readonly value: readonly TagResourceContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Parameters accepted by {@link OrchidClient.productListByTags}. */
export interface ProductListByTagsParams extends ResourcePathParams {
  /** OData filter expression. */
  filter?: string;
  /** Number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
  /** Include products that are not tagged. */
  includeNotTaggedProducts?: boolean;
  /** API version, defaults to the version in the OpenAPI document. */
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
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
const DEFAULT_API_VERSION = "2021-04-01-preview";
const PRODUCTS_BY_TAGS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/productsByTags";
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

function requireSegment(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (value.includes("/") || value.includes("..")) {
    throw new Error(`Invalid path parameter ${name} (path traversal blocked)`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure API Management ProductsByTag API.
 *
 * @example
 * const client = new OrchidClient({ headers: { Authorization: `Bearer ${token}` } });
 * const page = await client.productListByTags({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** Render the ProductsByTag path for concrete resource identifiers. */
  productListByTagsPath(params: ResourcePathParams): string {
    return PRODUCTS_BY_TAGS_PATH.replace("{subscriptionId}", requireSegment("subscriptionId", params.subscriptionId))
      .replace("{resourceGroupName}", requireSegment("resourceGroupName", params.resourceGroupName))
      .replace("{serviceName}", requireSegment("serviceName", params.serviceName));
  }

  /** `GET .../productsByTags` — lists products associated with tags. */
  async productListByTags(
    params: ProductListByTagsParams,
    options: RequestOptions = {}
  ): Promise<TagResourceCollection> {
    return this.request<TagResourceCollection>(PRODUCTS_BY_TAGS_PATH, params, options);
  }

  private async request<T>(
    pathTemplate: string,
    params: ProductListByTagsParams,
    options: RequestOptions
  ): Promise<T> {
    const path = this.productListByTagsPath(params);
    const url = this.buildUrl(path, {
      "$filter": params.filter,
      "$top": params.top,
      "$skip": params.skip,
      includeNotTaggedProducts: params.includeNotTaggedProducts,
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
    });
    const label = pathTemplate.split("{")[0] ?? pathTemplate;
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

        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for GET ${label}`, response.status, parsed);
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
    throw new Error(`Request failed: GET ${label}`);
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
