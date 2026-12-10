/**
 * Zero-dependency TypeScript SDK for the Azure Stack Admin Deployment Admin
 * product package client
 * (`apisguru-apis-azure.com-azsadmin-productpackage-2019-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Collection path of the product package resource. */
export const PRODUCT_PACKAGES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productPackages";

/** Item path of a single product package resource. */
export const PRODUCT_PACKAGE_PATH = `${PRODUCT_PACKAGES_PATH}/{productId}`;

/** Default API version of the OpenAPI document. */
export const API_VERSION = "2019-01-01";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PRODUCT_PACKAGES_PATH, operationId: "ProductPackages_List" },
  { method: "DELETE", path: PRODUCT_PACKAGE_PATH, operationId: "ProductPackages_Delete" },
  { method: "GET", path: PRODUCT_PACKAGE_PATH, operationId: "ProductPackages_Get" },
  { method: "PUT", path: PRODUCT_PACKAGE_PATH, operationId: "ProductPackages_Create" },
];

/** Fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Identifier of the file container holding the product manifest. */
export type FileContainerId = string;

/** Object model of the Azure resource manager base resource. */
export interface ResourceBase {
  /** ID of the resource. */
  readonly id?: string;
  /** Location of the resource. */
  readonly location?: string;
  /** Name of the resource. */
  readonly name?: string;
  /** Type of resource. */
  readonly type?: string;
}

/** Link to a product. */
export interface ProductLink {
  /** Displayed name of product. */
  readonly displayName?: string;
  /** URI to product. */
  readonly uri?: string;
}

/** List of product links. */
export type ProductLinks = readonly ProductLink[];

/** Properties for a product package. */
export interface ProductPackageProperties {
  /** File container resource identifier containing product manifest. */
  readonly fileContainerId?: FileContainerId;
  /** Value indicating whether the package is applicable for deployment. */
  readonly isDeployable?: boolean;
  /** Value indicating whether the package is applicable for update. */
  readonly isUpdatable?: boolean;
  /** Identifier of product deployment; null if this version is not installed. */
  readonly productDeploymentId?: string;
  /** Provisioning state of the resource. */
  readonly provisioningState?: string;
}

/** Properties for a product package resource. */
export interface ProductPackage extends ResourceBase {
  /** Product package properties. */
  readonly properties?: ProductPackageProperties;
}

/** List of product packages. */
export interface ProductPackagesList {
  /** Continuation token. */
  readonly nextLink?: string;
  /** List of product packages. */
  readonly value?: readonly ProductPackage[];
}

/** Additional properties of the product. */
export interface ProductProperties {
  /** The version of the product. */
  readonly version?: string;
}

/** Constructor options for {@link ProductPackageClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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
  readonly signal?: AbortSignal;
}

/** Parameters shared by every product package call. */
export interface SubscriptionParams {
  /** Subscription credentials that uniquely identify the Azure subscription. */
  readonly subscriptionId: string;
}

/** Parameters of the single product package calls. */
export interface ProductPackageParams extends SubscriptionParams {
  /** The product identifier. */
  readonly productId: string;
}

/** Optional parameters common to all calls. */
export interface CommonParams {
  /** Client API version, defaults to `2019-01-01`. */
  readonly apiVersion?: string;
}

/** Optional parameters of the product packages list call. */
export type ProductPackagesListParams = SubscriptionParams & CommonParams;

/** Optional parameters of the product package get call. */
export type ProductPackagesGetParams = ProductPackageParams & CommonParams;

/** Optional parameters of the product package create call. */
export type ProductPackagesCreateParams = ProductPackageParams & CommonParams;

/** Optional parameters of the product package delete call. */
export type ProductPackagesDeleteParams = ProductPackageParams & CommonParams;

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

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${label}`);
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

interface ApiResponse<T> {
  readonly data: T;
  readonly headers: Headers;
  readonly status: number;
}

interface RequestSpec {
  readonly pathParams: Record<string, string>;
  readonly query: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
  readonly options: RequestOptions;
}

/**
 * Typed client for the Azure Stack Admin Deployment Admin product package API.
 *
 * @example
 * const client = new ProductPackageClient({ accessToken: token });
 * const packages = await client.productPackagesList({ subscriptionId });
 */
export class ProductPackageClient {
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
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a concrete endpoint path. */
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

  /** Interpolate `{name}` placeholders of a path template with encoded values. */
  buildPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string): string => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeSegment(value, key);
    });
  }

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productPackages`
   * (ProductPackages_List) — returns an array of product packages.
   */
  async productPackagesList(
    params: ProductPackagesListParams,
    options: RequestOptions = {}
  ): Promise<ProductPackagesList> {
    const response = await this.request<ProductPackagesList>("GET", PRODUCT_PACKAGES_PATH, {
      pathParams: { subscriptionId: params.subscriptionId },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
    return response.data;
  }

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productPackages/{productId}`
   * (ProductPackages_Get) — retrieves the specific product package details.
   */
  async productPackagesGet(
    params: ProductPackagesGetParams,
    options: RequestOptions = {}
  ): Promise<ProductPackage> {
    const response = await this.request<ProductPackage>("GET", PRODUCT_PACKAGE_PATH, {
      pathParams: { subscriptionId: params.subscriptionId, productId: params.productId },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
    return response.data;
  }

  /**
   * `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productPackages/{productId}`
   * (ProductPackages_Create) — creates a new product package.
   */
  async productPackagesCreate(
    params: ProductPackagesCreateParams,
    body?: ProductPackage,
    options: RequestOptions = {}
  ): Promise<ProductPackage> {
    const response = await this.request<ProductPackage>("PUT", PRODUCT_PACKAGE_PATH, {
      pathParams: { subscriptionId: params.subscriptionId, productId: params.productId },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options,
    });
    return response.data;
  }

  /**
   * `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productPackages/{productId}`
   * (ProductPackages_Delete) — deletes a product package.
   */
  async productPackagesDelete(
    params: ProductPackagesDeleteParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("DELETE", PRODUCT_PACKAGE_PATH, {
      pathParams: { subscriptionId: params.subscriptionId, productId: params.productId },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  private prepareHeaders(extra?: Record<string, string>): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
    }
    for (const [key, value] of Object.entries(extra ?? {})) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    return headers;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    spec: RequestSpec
  ): Promise<ApiResponse<T>> {
    const path = this.buildPath(pathTemplate, spec.pathParams);
    const url = this.buildUrl(path, spec.query);
    const preparedHeaders = this.prepareHeaders(spec.headers);
    let bodyStr: string | undefined;
    if (spec.body !== undefined) {
      preparedHeaders.set("Content-Type", "application/json");
      bodyStr = JSON.stringify(spec.body);
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers(preparedHeaders);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (bodyStr !== undefined) {
          init.body = bodyStr;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return { data: parsed as T, headers: response.headers, status: response.status };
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
        if (attempt >= this.maxRetries) {
          throw error instanceof Error ? error : new Error(`Request failed: ${method} ${path}`);
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        spec.options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new ProductPackageClient(options)`. */
export function createClient(options: ClientOptions = {}): ProductPackageClient {
  return new ProductPackageClient(options);
}
