/**
 * Zero-dependency TypeScript SDK for the Azure Stack Admin AzureBridge
 * downloaded products API
 * (`apisguru-apis-azure.com-azsadmin-downloadedproduct-2016-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const DOWNLOADED_PRODUCTS_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroup}/providers/Microsoft.AzureBridge.Admin/activations/{activationName}/downloadedProducts";
const DOWNLOADED_PRODUCT_PATH = `${DOWNLOADED_PRODUCTS_PATH}/{productName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: DOWNLOADED_PRODUCTS_PATH,
    operationId: "DownloadedProducts_List",
  },
  {
    method: "DELETE",
    path: DOWNLOADED_PRODUCT_PATH,
    operationId: "DownloadedProducts_Delete",
  },
  {
    method: "GET",
    path: DOWNLOADED_PRODUCT_PATH,
    operationId: "DownloadedProducts_Get",
  },
  {
    method: "PUT",
    path: DOWNLOADED_PRODUCT_PATH,
    operationId: "DownloadedProducts_Create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base Azure resource shape. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** Compatibility issue reported for a downloaded product. */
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

/** Provisioning state of a downloaded product. */
export type ProvisioningState =
  | "Stopped"
  | "Starting"
  | "Running"
  | "Stopping"
  | "Succeeded"
  | "Downloading";

/** Product compatibility block. */
export interface Compatibility {
  readonly description?: string;
  readonly isCompatible?: boolean;
  readonly issues?: readonly CompatibilityIssue[];
  readonly message?: string;
}

/** Gallery icon relative paths. */
export interface IconUris {
  readonly hero?: string;
  readonly large?: string;
  readonly medium?: string;
  readonly small?: string;
  readonly wide?: string;
}

/** Link to a product. */
export interface ProductLink {
  readonly displayName?: string;
  readonly uri?: string;
}

/** Source blob descriptor. */
export interface SourceBlob {
  readonly uri?: string;
}

/** OS disk image descriptor. */
export interface OsDiskImage {
  readonly operatingSystem?: "None" | "Windows" | "Linux";
  readonly sourceBlobSasUri?: string;
}

/** Data disk image descriptor. */
export interface DataDiskImage {
  readonly lun?: number;
  readonly sourceBlobSasUri?: string;
}

/** Detailed product information. */
export interface ProductDetailsProperties {
  readonly computeRole?: "None" | "IaaS" | "PaaS";
  readonly isSystemExtension?: boolean;
  readonly sourceBlob?: SourceBlob;
  readonly supportMultipleExtensions?: boolean;
  readonly version?: string;
  readonly vmOsType?: "None" | "Windows" | "Linux";
  readonly vmScaleSetEnabled?: boolean;
  readonly dataDiskImages?: readonly DataDiskImage[];
  readonly osDiskImage?: OsDiskImage;
}

/** Properties of a downloaded product. */
export interface DownloadedProductProperties {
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
  readonly galleryPackageBlobSasUri?: string;
  readonly legalTerms?: string;
  readonly links?: readonly ProductLink[];
  readonly privacyPolicy?: string;
  readonly productDetailsProperties?: ProductDetailsProperties;
  readonly provisioningState?: ProvisioningState;
  readonly vmExtensionType?: string;
}

/** Downloaded product resource. */
export interface DownloadedProduct extends Resource {
  readonly properties?: DownloadedProductProperties;
}

/** Pageable list of downloaded products. */
export interface DownloadedProductResourcesPage {
  readonly nextLink?: string;
  readonly value?: readonly DownloadedProduct[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Client API version, defaults to `2016-01-01`. */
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

/** Path parameters shared by every operation of this API. */
export interface DownloadedProductsScopeParams {
  /** Subscription credentials that uniquely identify the Azure subscription. */
  subscriptionId: string;
  /** The resource group the resource is located under. */
  resourceGroup: string;
  /** Name of the activation. */
  activationName: string;
  /** Client API version overriding the client default. */
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.downloadedProductsList}. */
export type DownloadedProductsListParams = DownloadedProductsScopeParams;

/** Parameters accepted by {@link OrchidClient.downloadedProductsGet}. */
export interface DownloadedProductsGetParams extends DownloadedProductsScopeParams {
  /** Name of the product. */
  productName: string;
}

/** Parameters accepted by {@link OrchidClient.downloadedProductsDelete}. */
export type DownloadedProductsDeleteParams = DownloadedProductsGetParams;

/** Parameters accepted by {@link OrchidClient.downloadedProductsCreate}. */
export interface DownloadedProductsCreateParams extends DownloadedProductsGetParams {
  /** Downloaded product resource definition. */
  body: DownloadedProduct;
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

const DEFAULT_BASE_URL = "https://adminmanagement.local.azurestack.external";
const DEFAULT_API_VERSION = "2016-01-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string): string {
  const raw = String(value);
  const lowered = raw.toLowerCase();
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("/") ||
    raw.includes("\\") ||
    lowered.includes("%2e") ||
    lowered.includes("%2f") ||
    lowered.includes("%5c")
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Azure Stack Admin AzureBridge downloaded products API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const page = await client.downloadedProductsList({
 *   subscriptionId,
 *   resourceGroup: "azurestack",
 *   activationName: "default",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand a path template and build a same-origin URL. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${origin}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../downloadedProducts` — get a list of downloaded products. */
  async downloadedProductsList(
    params: DownloadedProductsListParams,
    options: RequestOptions = {}
  ): Promise<DownloadedProductResourcesPage> {
    return this.request<DownloadedProductResourcesPage>(
      "GET",
      DOWNLOADED_PRODUCTS_PATH,
      {
        subscriptionId: params.subscriptionId,
        resourceGroup: params.resourceGroup,
        activationName: params.activationName,
      },
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET .../downloadedProducts/{productName}` — get a downloaded product. */
  async downloadedProductsGet(
    params: DownloadedProductsGetParams,
    options: RequestOptions = {}
  ): Promise<DownloadedProduct> {
    return this.request<DownloadedProduct>(
      "GET",
      DOWNLOADED_PRODUCT_PATH,
      this.scopePathParams(params, params.productName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `DELETE .../downloadedProducts/{productName}` — delete a downloaded product. */
  async downloadedProductsDelete(
    params: DownloadedProductsDeleteParams,
    options: RequestOptions = {}
  ): Promise<DownloadedProduct> {
    return this.request<DownloadedProduct>(
      "DELETE",
      DOWNLOADED_PRODUCT_PATH,
      this.scopePathParams(params, params.productName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `PUT .../downloadedProducts/{productName}` — creates a downloaded product. */
  async downloadedProductsCreate(
    params: DownloadedProductsCreateParams,
    options: RequestOptions = {}
  ): Promise<DownloadedProduct> {
    return this.request<DownloadedProduct>(
      "PUT",
      DOWNLOADED_PRODUCT_PATH,
      this.scopePathParams(params, params.productName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options,
      params.body
    );
  }

  private scopePathParams(
    params: DownloadedProductsScopeParams,
    productName: string
  ): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroup: params.resourceGroup,
      activationName: params.activationName,
      productName,
    };
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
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
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${url.pathname}`);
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
