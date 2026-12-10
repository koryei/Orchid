/**
 * Zero-dependency TypeScript SDK for the Google Manufacturer Center API
 * (`apisguru-apis-googleapis.com-manufacturers-v1-openapi`).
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
    method: "DELETE",
    path: "/v1/{name}",
    operationId: "manufacturers.accounts.languages.productCertifications.delete",
  },
  {
    method: "GET",
    path: "/v1/{name}",
    operationId: "manufacturers.accounts.languages.productCertifications.get",
  },
  {
    method: "PATCH",
    path: "/v1/{name}",
    operationId: "manufacturers.accounts.languages.productCertifications.patch",
  },
  {
    method: "GET",
    path: "/v1/{parent}/productCertifications",
    operationId: "manufacturers.accounts.languages.productCertifications.list",
  },
  {
    method: "GET",
    path: "/v1/{parent}/products",
    operationId: "manufacturers.accounts.products.list",
  },
  {
    method: "DELETE",
    path: "/v1/{parent}/products/{name}",
    operationId: "manufacturers.accounts.products.delete",
  },
  {
    method: "GET",
    path: "/v1/{parent}/products/{name}",
    operationId: "manufacturers.accounts.products.get",
  },
  {
    method: "PUT",
    path: "/v1/{parent}/products/{name}",
    operationId: "manufacturers.accounts.products.update",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Sections that can be requested when reading products. */
export type IncludeSection = "UNKNOWN" | "ATTRIBUTES" | "ISSUES" | "DESTINATION_STATUSES";

/** Query parameters shared by every Google API operation. */
export interface CommonQuery {
  /** V1 error format. */
  dollarXgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for server-side applications. */
  quotaUser?: string;
  /** Upload protocol for media (e.g. "raw", "multipart"). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (e.g. "media", "multipart"). */
  uploadType?: string;
}

/** A generic empty message. */
export type EmptyMessage = Record<string, unknown>;

/** An image attached to a product attribute. */
export interface Image {
  imageUrl?: string;
  status?: string;
  type?: string;
}

/** Combination of a float amount and a unit. */
export interface FloatUnit {
  amount?: number;
  unit?: string;
}

/** The capacity of a product. */
export interface Capacity {
  unit?: string;
  value?: string;
}

/** The number of products in a single package. */
export interface Count {
  unit?: string;
  value?: string;
}

/** A price. */
export interface Price {
  amount?: string;
  currency?: string;
}

/** Grocery specific attributes. */
export interface Grocery {
  activeIngredients?: string;
  alcoholByVolume?: number;
  allergens?: string;
  derivedNutritionClaim?: readonly string[];
  directions?: string;
  indications?: string;
  ingredients?: string;
  nutritionClaim?: readonly string[];
  storageInstructions?: string;
}

/** A voluntary nutrition fact entry. */
export interface VoluntaryNutritionFact {
  dailyPercentage?: number;
  name?: string;
  value?: FloatUnit;
}

/** Nutrition attributes of a product. */
export interface Nutrition {
  addedSugars?: FloatUnit;
  addedSugarsDailyPercentage?: number;
  calcium?: FloatUnit;
  calciumDailyPercentage?: number;
  cholesterol?: FloatUnit;
  cholesterolDailyPercentage?: number;
  dietaryFiber?: FloatUnit;
  dietaryFiberDailyPercentage?: number;
  energy?: FloatUnit;
  energyFromFat?: FloatUnit;
  folateDailyPercentage?: number;
  folateFolicAcid?: FloatUnit;
  folateMcgDfe?: number;
  iron?: FloatUnit;
  ironDailyPercentage?: number;
  monounsaturatedFat?: FloatUnit;
  nutritionFactMeasure?: string;
  polyols?: FloatUnit;
  polyunsaturatedFat?: FloatUnit;
  potassium?: FloatUnit;
  potassiumDailyPercentage?: number;
  preparedSizeDescription?: string;
  protein?: FloatUnit;
  proteinDailyPercentage?: number;
  saturatedFat?: FloatUnit;
  saturatedFatDailyPercentage?: number;
  servingSizeDescription?: string;
  servingSizeMeasure?: FloatUnit;
  servingsPerContainer?: string;
  sodium?: FloatUnit;
  sodiumDailyPercentage?: number;
  starch?: FloatUnit;
  totalCarbohydrate?: FloatUnit;
  totalCarbohydrateDailyPercentage?: number;
  totalFat?: FloatUnit;
  totalFatDailyPercentage?: number;
  totalSugars?: FloatUnit;
  totalSugarsDailyPercentage?: number;
  transFat?: FloatUnit;
  transFatDailyPercentage?: number;
  vitaminD?: FloatUnit;
  vitaminDDailyPercentage?: number;
  voluntaryNutritionFact?: readonly VoluntaryNutritionFact[];
}

/** A feature description of the product. */
export interface FeatureDescription {
  headline?: string;
  image?: Image;
  text?: string;
}

/** A product detail entry. */
export interface ProductDetail {
  attributeName?: string;
  attributeValue?: string;
  sectionName?: string;
}

/** Description of a certification claimed by a product. */
export interface GoogleShoppingManufacturersV1ProductCertification {
  authority?: string;
  code?: string;
  name?: string;
}

/** Attributes of a product. */
export interface Attributes {
  additionalImageLink?: readonly Image[];
  ageGroup?: string;
  brand?: string;
  capacity?: Capacity;
  certification?: readonly GoogleShoppingManufacturersV1ProductCertification[];
  color?: string;
  count?: Count;
  description?: string;
  disclosureDate?: string;
  excludedDestination?: readonly string[];
  featureDescription?: readonly FeatureDescription[];
  flavor?: string;
  format?: string;
  gender?: string;
  grocery?: Grocery;
  gtin?: readonly string[];
  imageLink?: Image;
  includedDestination?: readonly string[];
  itemGroupId?: string;
  material?: string;
  mpn?: string;
  nutrition?: Nutrition;
  pattern?: string;
  productDetail?: readonly ProductDetail[];
  productHighlight?: readonly string[];
  productLine?: string;
  productName?: string;
  productPageUrl?: string;
  productType?: readonly string[];
  releaseDate?: string;
  richProductContent?: readonly string[];
  scent?: string;
  size?: string;
  sizeSystem?: string;
  sizeType?: readonly string[];
  suggestedRetailPrice?: Price;
  targetClientId?: string;
  theme?: string;
  title?: string;
  videoLink?: readonly string[];
  virtualModelLink?: string;
}

/** The status of a destination. */
export interface DestinationStatus {
  destination?: string;
  status?: "UNKNOWN" | "ACTIVE" | "PENDING" | "DISAPPROVED";
}

/** A product issue. */
export interface Issue {
  attribute?: string;
  description?: string;
  destination?: string;
  resolution?: "RESOLUTION_UNSPECIFIED" | "USER_ACTION" | "PENDING_PROCESSING";
  severity?: "SEVERITY_UNSPECIFIED" | "ERROR" | "WARNING" | "INFO";
  timestamp?: string;
  title?: string;
  type?: string;
}

/** Product data. */
export interface Product {
  attributes?: Attributes;
  contentLanguage?: string;
  destinationStatuses?: readonly DestinationStatus[];
  issues?: readonly Issue[];
  name?: string;
  parent?: string;
  productId?: string;
  targetCountry?: string;
}

/** Description of a certification. */
export interface Certification {
  authority?: string;
  code?: string;
  link?: string;
  logo?: string;
  name?: string;
  validUntil?: string;
  value?: string;
}

/** Product certification data. */
export interface ProductCertification {
  brand?: string;
  certification?: readonly Certification[];
  countryCode?: readonly string[];
  destinationStatuses?: readonly DestinationStatus[];
  issues?: readonly Issue[];
  mpn?: readonly string[];
  name?: string;
  productCode?: readonly string[];
  productType?: readonly string[];
  title?: string;
}

/** Response for the product certifications list method. */
export interface ListProductCertificationsResponse {
  nextPageToken?: string;
  productCertifications?: readonly ProductCertification[];
}

/** Response for the products list method. */
export interface ListProductsResponse {
  nextPageToken?: string;
  products?: readonly Product[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://manufacturers.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function encodeResource(value: string): string {
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{(\w+)\}/g, (match: string, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter ${key} for ${match}`);
    }
    return encodeResource(value);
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

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function commonQuery(params: CommonQuery): Record<string, QueryValue> {
  return {
    "$.xgafv": params.dollarXgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/** Parameters addressed by a product certification resource name. */
export interface ProductCertificationNameParams extends CommonQuery {
  /** Format: accounts/{account}/languages/{language_code}/productCertifications/{id}. */
  name: string;
}

/** Parameters for patching a product certification. */
export interface PatchProductCertificationParams extends ProductCertificationNameParams {
  /** The list of fields to update; only full update ("*") is supported. */
  updateMask?: string;
  /** The certification to write. */
  body?: ProductCertification;
}

/** Parameters for listing product certifications. */
export interface ListProductCertificationsParams extends CommonQuery {
  /** Format: accounts/{account}/languages/{language_code}. */
  parent: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters for listing products. */
export interface ListProductsParams extends CommonQuery {
  /** Parent ID in the format `accounts/{account_id}`. */
  parent: string;
  /** Sections to include in the response. */
  include?: readonly IncludeSection[];
  pageSize?: number;
  pageToken?: string;
}

/** Parameters addressed by both a parent account and a product name. */
export interface ProductNameParams extends CommonQuery {
  /** Parent ID in the format `accounts/{account_id}`. */
  parent: string;
  /** Format: `{target_country}:{content_language}:{product_id}`. */
  name: string;
}

/** Parameters for reading a single product. */
export interface GetProductParams extends ProductNameParams {
  /** Sections to include in the response. */
  include?: readonly IncludeSection[];
}

/** Parameters for inserting or updating a product. */
export interface UpdateProductParams extends ProductNameParams {
  /** The attributes to write. */
  body?: Attributes;
}

/**
 * Typed client for the Google Manufacturer Center API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const products = await client.listProducts({ parent: "accounts/123" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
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

  /** `DELETE /v1/{name}` — deletes a product certification by its name. */
  async deleteProductCertification(
    params: ProductCertificationNameParams,
    options: RequestOptions = {}
  ): Promise<EmptyMessage> {
    return this.request<EmptyMessage>(
      "DELETE",
      "/v1/{name}",
      { name: params.name },
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `GET /v1/{name}` — gets a product certification by its name. */
  async getProductCertification(
    params: ProductCertificationNameParams,
    options: RequestOptions = {}
  ): Promise<ProductCertification> {
    return this.request<ProductCertification>(
      "GET",
      "/v1/{name}",
      { name: params.name },
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `PATCH /v1/{name}` — updates (or creates) a product certification. */
  async patchProductCertification(
    params: PatchProductCertificationParams,
    options: RequestOptions = {}
  ): Promise<ProductCertification> {
    return this.request<ProductCertification>(
      "PATCH",
      "/v1/{name}",
      { name: params.name },
      { ...commonQuery(params), updateMask: params.updateMask },
      params.body,
      options
    );
  }

  /** `GET /v1/{parent}/productCertifications` — lists product certifications. */
  async listProductCertifications(
    params: ListProductCertificationsParams,
    options: RequestOptions = {}
  ): Promise<ListProductCertificationsResponse> {
    return this.request<ListProductCertificationsResponse>(
      "GET",
      "/v1/{parent}/productCertifications",
      { parent: params.parent },
      { ...commonQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `GET /v1/{parent}/products` — lists every product of an account. */
  async listProducts(
    params: ListProductsParams,
    options: RequestOptions = {}
  ): Promise<ListProductsResponse> {
    return this.request<ListProductsResponse>(
      "GET",
      "/v1/{parent}/products",
      { parent: params.parent },
      { ...commonQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options,
      params.include
    );
  }

  /** `DELETE /v1/{parent}/products/{name}` — deletes a product. */
  async deleteProduct(params: ProductNameParams, options: RequestOptions = {}): Promise<EmptyMessage> {
    return this.request<EmptyMessage>(
      "DELETE",
      "/v1/{parent}/products/{name}",
      { parent: params.parent, name: params.name },
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `GET /v1/{parent}/products/{name}` — gets a product including its issues. */
  async getProduct(params: GetProductParams, options: RequestOptions = {}): Promise<Product> {
    return this.request<Product>(
      "GET",
      "/v1/{parent}/products/{name}",
      { parent: params.parent, name: params.name },
      commonQuery(params),
      undefined,
      options,
      params.include
    );
  }

  /** `PUT /v1/{parent}/products/{name}` — inserts or updates product attributes. */
  async updateProduct(params: UpdateProductParams, options: RequestOptions = {}): Promise<EmptyMessage> {
    return this.request<EmptyMessage>(
      "PUT",
      "/v1/{parent}/products/{name}",
      { parent: params.parent, name: params.name },
      commonQuery(params),
      params.body,
      options
    );
  }

  private resolveUrl(
    method: string,
    template: string,
    pathParams: Readonly<Record<string, string>>,
    query: Record<string, QueryValue>,
    repeated?: readonly string[]
  ): URL {
    const path = fillPath(template, pathParams);
    if (path.includes("//")) {
      throw new Error(`Invalid path for ${method}: ${path}`);
    }
    const url = this.buildUrl(path, { ...query, key: query.key ?? this.apiKey });
    for (const value of repeated ?? []) {
      url.searchParams.append("include", value);
    }
    return url;
  }

  private request<T>(
    method: string,
    template: string,
    pathParams: Readonly<Record<string, string>>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    repeated?: readonly string[]
  ): Promise<T> {
    const url = this.resolveUrl(method, template, pathParams, query, repeated);
    return this.send<T>(method, url, body, options);
  }

  private async send<T>(method: string, url: URL, body: unknown, options: RequestOptions): Promise<T> {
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
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${url.pathname}`,
          response.status,
          parsed
        );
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
