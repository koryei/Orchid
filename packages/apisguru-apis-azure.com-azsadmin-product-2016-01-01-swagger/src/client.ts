/**
 * Zero-dependency TypeScript SDK for the Azure Stack AzureBridge Admin
 * Product client (`apisguru-apis-azure.com-azsadmin-product-2016-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Collection path template shared by every product operation. */
export const PRODUCTS_PATH_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroup}/providers/Microsoft.AzureBridge.Admin/activations/{activationName}/products";

/** Item path template for a single product. */
export const PRODUCT_PATH_TEMPLATE = `${PRODUCTS_PATH_TEMPLATE}/{productName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: PRODUCTS_PATH_TEMPLATE,
    operationId: "Products_List",
  },
  {
    method: "GET",
    path: PRODUCT_PATH_TEMPLATE,
    operationId: "Products_Get",
  },
  {
    method: "POST",
    path: `${PRODUCT_PATH_TEMPLATE}/download`,
    operationId: "Products_Download",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state of a product resource. */
export type ProvisioningState =
  | "Stopped"
  | "Starting"
  | "Running"
  | "Stopping"
  | "Succeeded"
  | "Downloading";

/** Operating system type of a product image. */
export type OperatingSystem = "None" | "Windows" | "Linux";

/** Compute role of a product. */
export type ComputeRole = "None" | "IaaS" | "PaaS";

/** Compatibility issue raised when a product cannot be installed. */
export type CompatibilityIssue =
  | "HigherDeviceVersionRequired"
  | "LowerDeviceVersionRequired"
  | "CapacityBillingModelRequired"
  | "PayAsYouGoBillingModelRequired"
  | "DevelopmentBillingModelRequired"
  | "AzureADIdentitySystemRequired"
  | "ADFSIdentitySystemRequired"
  | "ConnectionToInternetRequired"
  | "ConnectionToAzureRequired"
  | "DisconnectedEnvironmentRequired";

/** Base Azure resource envelope. */
export interface ResourceBase {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Link to a product page. */
export interface ProductLink {
  readonly displayName?: string;
  readonly uri?: string;
}

/** Icons for a gallery item. */
export interface IconUris {
  readonly hero?: string;
  readonly large?: string;
  readonly medium?: string;
  readonly small?: string;
  readonly wide?: string;
}

/** Product compatibility information. */
export interface Compatibility {
  readonly description?: string;
  readonly isCompatible?: boolean;
  readonly issues?: readonly CompatibilityIssue[];
  readonly message?: string;
}

/** OS disk image of a product. */
export interface OsDiskImage {
  readonly operatingSystem?: OperatingSystem;
  readonly sourceBlobSasUri?: string;
}

/** Data disk image of a product. */
export interface DataDiskImage {
  readonly lun?: number;
  readonly sourceBlobSasUri?: string;
}

/** Source blob of a product. */
export interface SourceBlob {
  readonly uri?: string;
}

/** Base object for all product classes. */
export interface ProductBase {
  readonly billingPartNumber?: string;
  readonly compatibility?: Compatibility;
  readonly description?: string;
  readonly displayName?: string;
  readonly galleryItemIdentity?: string;
  readonly iconUris?: IconUris;
  readonly offer?: string;
  readonly offerVersion?: string;
  readonly payloadLength?: number;
  readonly productKind?: string;
  readonly productProperties?: { readonly version?: string };
  readonly publisherDisplayName?: string;
  readonly publisherIdentifier?: string;
  readonly sku?: string;
}

/** Product information details. */
export interface ProductDetailsProperties {
  readonly computeRole?: ComputeRole;
  readonly isSystemExtension?: boolean;
  readonly sourceBlob?: SourceBlob;
  readonly supportMultipleExtensions?: boolean;
  readonly version?: string;
  readonly vmOsType?: OperatingSystem;
  readonly vmScaleSetEnabled?: boolean;
  readonly dataDiskImages?: readonly DataDiskImage[];
  readonly osDiskImage?: OsDiskImage;
}

/** Properties of a product. */
export interface Product extends ProductBase {
  readonly legalTerms?: string;
  readonly links?: readonly ProductLink[];
  readonly privacyPolicy?: string;
  readonly productDetailsProperties?: ProductDetailsProperties;
  readonly provisioningState?: ProvisioningState;
  readonly vmExtensionType?: string;
}

/** Product resource. */
export interface ProductResource extends ResourceBase {
  readonly properties?: Product;
}

/** Holds an array of products and the next link. */
export interface ProductResourcesPage {
  readonly nextLink?: string;
  readonly value?: readonly ProductResource[];
}

/** Downloaded product resource returned by the download operation. */
export interface DownloadedProductResource extends ResourceBase {
  readonly properties?: Product & {
    readonly galleryPackageBlobSasUri?: string;
  };
}

/** Constructor options for {@link OrchidClient}. */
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
  signal?: AbortSignal;
}

/** Options accepted by `Products_List`. */
export interface ProductsListParams {
  subscriptionId: string;
  resourceGroup: string;
  activationName: string;
  apiVersion?: string;
  /** Opaque continuation link returned as `nextLink` by a previous page. */
  nextLink?: string;
  /** OData filter forwarded to the list operation. */
  filter?: string;
}

/** Options accepted by `Products_Get`. */
export interface ProductParams {
  subscriptionId: string;
  resourceGroup: string;
  activationName: string;
  productName: string;
  apiVersion?: string;
}

/** Options accepted by `Products_Download`. */
export type ProductDownloadParams = ProductParams;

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

const DEFAULT_BASE_URL = "https://adminmanagement.local.azurestack.external";
const DEFAULT_API_VERSION = "2016-01-01";
const COLLECTION_SUFFIX = "/providers/Microsoft.AzureBridge.Admin/activations";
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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Stack AzureBridge Admin Product API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.productsList({ subscriptionId: sub, resourceGroup: rg, activationName: "default" });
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

  /** Build a same-origin URL for a known endpoint path (relative or absolute). */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const absolute = /^https?:\/\//i.test(path);
    const url = absolute
      ? new URL(path)
      : new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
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

  /** `GET .../products` — return product name. */
  async productsList(
    params: ProductsListParams,
    options: RequestOptions = {}
  ): Promise<ProductResourcesPage> {
    const target =
      params.nextLink !== undefined && params.nextLink.length > 0
        ? params.nextLink
        : this.collectionPath(params);
    return this.request<ProductResourcesPage>(
      "GET",
      target,
      { "api-version": params.apiVersion ?? this.apiVersion, $filter: params.filter },
      undefined,
      options
    );
  }

  /** `GET .../products/{productName}` — return product name. */
  async productsGet(params: ProductParams, options: RequestOptions = {}): Promise<ProductResource> {
    return this.request<ProductResource>(
      "GET",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../products/{productName}/download` — downloads a product from azure marketplace. */
  async productsDownload(
    params: ProductDownloadParams,
    options: RequestOptions = {}
  ): Promise<DownloadedProductResource> {
    return this.request<DownloadedProductResource>(
      "POST",
      `${this.itemPath(params)}/download`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private collectionPath(params: {
    subscriptionId: string;
    resourceGroup: string;
    activationName: string;
  }): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourcegroups/${encodeSegment(params.resourceGroup, "resourceGroup")}` +
      `${COLLECTION_SUFFIX}/${encodeSegment(params.activationName, "activationName")}/products`
    );
  }

  private itemPath(params: ProductParams): string {
    return `${this.collectionPath(params)}/${encodeSegment(params.productName, "productName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
