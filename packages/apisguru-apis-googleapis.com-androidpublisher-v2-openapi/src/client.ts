/**
 * Zero-dependency TypeScript SDK for the Google Play Developer API
 * (`apisguru-apis-googleapis.com-androidpublisher-v2-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/{packageName}/edits", operationId: "androidpublisher.edits.insert" },
  { method: "DELETE", path: "/{packageName}/edits/{editId}", operationId: "androidpublisher.edits.delete" },
  { method: "GET", path: "/{packageName}/edits/{editId}", operationId: "androidpublisher.edits.get" },
  { method: "GET", path: "/{packageName}/edits/{editId}/apks", operationId: "androidpublisher.edits.apks.list" },
  { method: "POST", path: "/{packageName}/edits/{editId}/apks", operationId: "androidpublisher.edits.apks.upload" },
  {
    method: "POST",
    path: "/{packageName}/edits/{editId}/apks/externallyHosted",
    operationId: "androidpublisher.edits.apks.addexternallyhosted",
  },
  {
    method: "POST",
    path: "/{packageName}/edits/{editId}/apks/{apkVersionCode}/deobfuscationFiles/{deobfuscationFileType}",
    operationId: "androidpublisher.edits.deobfuscationfiles.upload",
  },
  {
    method: "GET",
    path: "/{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}",
    operationId: "androidpublisher.edits.expansionfiles.get",
  },
  {
    method: "PATCH",
    path: "/{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}",
    operationId: "androidpublisher.edits.expansionfiles.patch",
  },
  {
    method: "POST",
    path: "/{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}",
    operationId: "androidpublisher.edits.expansionfiles.upload",
  },
  {
    method: "PUT",
    path: "/{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}",
    operationId: "androidpublisher.edits.expansionfiles.update",
  },
  {
    method: "DELETE",
    path: "/{packageName}/edits/{editId}/apks/{apkVersionCode}/listings",
    operationId: "androidpublisher.edits.apklistings.deleteall",
  },
  {
    method: "GET",
    path: "/{packageName}/edits/{editId}/apks/{apkVersionCode}/listings",
    operationId: "androidpublisher.edits.apklistings.list",
  },
  {
    method: "DELETE",
    path: "/{packageName}/edits/{editId}/apks/{apkVersionCode}/listings/{language}",
    operationId: "androidpublisher.edits.apklistings.delete",
  },
  {
    method: "GET",
    path: "/{packageName}/edits/{editId}/apks/{apkVersionCode}/listings/{language}",
    operationId: "androidpublisher.edits.apklistings.get",
  },
  {
    method: "PATCH",
    path: "/{packageName}/edits/{editId}/apks/{apkVersionCode}/listings/{language}",
    operationId: "androidpublisher.edits.apklistings.patch",
  },
  {
    method: "PUT",
    path: "/{packageName}/edits/{editId}/apks/{apkVersionCode}/listings/{language}",
    operationId: "androidpublisher.edits.apklistings.update",
  },
  { method: "GET", path: "/{packageName}/edits/{editId}/bundles", operationId: "androidpublisher.edits.bundles.list" },
  { method: "POST", path: "/{packageName}/edits/{editId}/bundles", operationId: "androidpublisher.edits.bundles.upload" },
  { method: "GET", path: "/{packageName}/edits/{editId}/details", operationId: "androidpublisher.edits.details.get" },
  { method: "PATCH", path: "/{packageName}/edits/{editId}/details", operationId: "androidpublisher.edits.details.patch" },
  { method: "PUT", path: "/{packageName}/edits/{editId}/details", operationId: "androidpublisher.edits.details.update" },
  {
    method: "DELETE",
    path: "/{packageName}/edits/{editId}/listings",
    operationId: "androidpublisher.edits.listings.deleteall",
  },
  { method: "GET", path: "/{packageName}/edits/{editId}/listings", operationId: "androidpublisher.edits.listings.list" },
  {
    method: "DELETE",
    path: "/{packageName}/edits/{editId}/listings/{language}",
    operationId: "androidpublisher.edits.listings.delete",
  },
  {
    method: "GET",
    path: "/{packageName}/edits/{editId}/listings/{language}",
    operationId: "androidpublisher.edits.listings.get",
  },
  {
    method: "PATCH",
    path: "/{packageName}/edits/{editId}/listings/{language}",
    operationId: "androidpublisher.edits.listings.patch",
  },
  {
    method: "PUT",
    path: "/{packageName}/edits/{editId}/listings/{language}",
    operationId: "androidpublisher.edits.listings.update",
  },
  {
    method: "DELETE",
    path: "/{packageName}/edits/{editId}/listings/{language}/{imageType}",
    operationId: "androidpublisher.edits.images.deleteall",
  },
  {
    method: "GET",
    path: "/{packageName}/edits/{editId}/listings/{language}/{imageType}",
    operationId: "androidpublisher.edits.images.list",
  },
  {
    method: "POST",
    path: "/{packageName}/edits/{editId}/listings/{language}/{imageType}",
    operationId: "androidpublisher.edits.images.upload",
  },
  {
    method: "DELETE",
    path: "/{packageName}/edits/{editId}/listings/{language}/{imageType}/{imageId}",
    operationId: "androidpublisher.edits.images.delete",
  },
  {
    method: "GET",
    path: "/{packageName}/edits/{editId}/testers/{track}",
    operationId: "androidpublisher.edits.testers.get",
  },
  {
    method: "PATCH",
    path: "/{packageName}/edits/{editId}/testers/{track}",
    operationId: "androidpublisher.edits.testers.patch",
  },
  {
    method: "PUT",
    path: "/{packageName}/edits/{editId}/testers/{track}",
    operationId: "androidpublisher.edits.testers.update",
  },
  { method: "GET", path: "/{packageName}/edits/{editId}/tracks", operationId: "androidpublisher.edits.tracks.list" },
  { method: "GET", path: "/{packageName}/edits/{editId}/tracks/{track}", operationId: "androidpublisher.edits.tracks.get" },
  {
    method: "PATCH",
    path: "/{packageName}/edits/{editId}/tracks/{track}",
    operationId: "androidpublisher.edits.tracks.patch",
  },
  {
    method: "PUT",
    path: "/{packageName}/edits/{editId}/tracks/{track}",
    operationId: "androidpublisher.edits.tracks.update",
  },
  { method: "POST", path: "/{packageName}/edits/{editId}:commit", operationId: "androidpublisher.edits.commit" },
  { method: "POST", path: "/{packageName}/edits/{editId}:validate", operationId: "androidpublisher.edits.validate" },
  { method: "GET", path: "/{packageName}/inappproducts", operationId: "androidpublisher.inappproducts.list" },
  { method: "POST", path: "/{packageName}/inappproducts", operationId: "androidpublisher.inappproducts.insert" },
  { method: "DELETE", path: "/{packageName}/inappproducts/{sku}", operationId: "androidpublisher.inappproducts.delete" },
  { method: "GET", path: "/{packageName}/inappproducts/{sku}", operationId: "androidpublisher.inappproducts.get" },
  { method: "PATCH", path: "/{packageName}/inappproducts/{sku}", operationId: "androidpublisher.inappproducts.patch" },
  { method: "PUT", path: "/{packageName}/inappproducts/{sku}", operationId: "androidpublisher.inappproducts.update" },
  { method: "POST", path: "/{packageName}/orders/{orderId}:refund", operationId: "androidpublisher.orders.refund" },
  {
    method: "GET",
    path: "/{packageName}/purchases/products/{productId}/tokens/{token}",
    operationId: "androidpublisher.purchases.products.get",
  },
  {
    method: "GET",
    path: "/{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}",
    operationId: "androidpublisher.purchases.subscriptions.get",
  },
  {
    method: "POST",
    path: "/{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}:cancel",
    operationId: "androidpublisher.purchases.subscriptions.cancel",
  },
  {
    method: "POST",
    path: "/{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}:defer",
    operationId: "androidpublisher.purchases.subscriptions.defer",
  },
  {
    method: "POST",
    path: "/{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}:refund",
    operationId: "androidpublisher.purchases.subscriptions.refund",
  },
  {
    method: "POST",
    path: "/{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}:revoke",
    operationId: "androidpublisher.purchases.subscriptions.revoke",
  },
  {
    method: "GET",
    path: "/{packageName}/purchases/voidedpurchases",
    operationId: "androidpublisher.purchases.voidedpurchases.list",
  },
  { method: "GET", path: "/{packageName}/reviews", operationId: "androidpublisher.reviews.list" },
  { method: "GET", path: "/{packageName}/reviews/{reviewId}", operationId: "androidpublisher.reviews.get" },
  { method: "POST", path: "/{packageName}/reviews/{reviewId}:reply", operationId: "androidpublisher.reviews.reply" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** JSON object payload accepted by write operations. */
export type JsonBody = Record<string, unknown>;

/** Path parameters shared by the edit-scoped operations. */
export interface EditPath {
  readonly packageName: string;
  readonly editId: string;
}

/** Path parameters for the APK-scoped operations. */
export interface ApkPath extends EditPath {
  readonly apkVersionCode: number | string;
}

/** Path parameters for the APK listing operations. */
export interface ApkListingPath extends ApkPath {
  readonly language: string;
}

/** Path parameters for the expansion-file operations. */
export interface ExpansionFilePath extends ApkPath {
  readonly expansionFileType: "main" | "patch" | string;
}

/** Path parameters for the deobfuscation-file upload. */
export interface DeobfuscationFilePath extends ApkPath {
  readonly deobfuscationFileType: "nativeCode" | "proguard" | string;
}

/** Path parameters for the image operations. */
export interface ImagePath extends EditPath {
  readonly language: string;
  readonly imageType: string;
}

/** Path parameters for the image delete operation. */
export interface ImageIdPath extends ImagePath {
  readonly imageId: string;
}

/** Path parameters for the tester and track operations. */
export interface TrackPath extends EditPath {
  readonly track: string;
}

/** Path parameters for the in-app product operations. */
export interface SkuPath {
  readonly packageName: string;
  readonly sku: string;
}

/** Path parameters for the order refund operation. */
export interface OrderPath {
  readonly packageName: string;
  readonly orderId: string;
}

/** Path parameters for the one-time product purchase lookup. */
export interface ProductPurchasePath {
  readonly packageName: string;
  readonly productId: string;
  readonly token: string;
}

/** Path parameters for the subscription purchase operations. */
export interface SubscriptionPath {
  readonly packageName: string;
  readonly subscriptionId: string;
  readonly token: string;
}

/** Path parameters for the review operations. */
export interface ReviewPath {
  readonly packageName: string;
  readonly reviewId: string;
}

/** Query options accepted by the in-app product list operation. */
export interface InappproductsListQuery {
  readonly maxResults?: number;
  readonly startIndex?: number;
  readonly token?: string;
}

/** Query options accepted by the voided purchases list operation. */
export interface VoidedPurchasesQuery {
  readonly endTime?: string;
  readonly maxResults?: number;
  readonly startIndex?: number;
  readonly startTime?: string;
  readonly token?: string;
}

/** Query options accepted by the reviews list operation. */
export interface ReviewsListQuery {
  readonly maxResults?: number;
  readonly startIndex?: number;
  readonly token?: string;
  readonly translationLanguage?: string;
}

/** Query options accepted by the bundle upload operation. */
export interface BundleUploadQuery {
  readonly ackBundleInstallationWarning?: boolean;
}

/** Query options accepted by the in-app product write operations. */
export interface InappproductWriteQuery {
  readonly autoConvertMissingPrices?: boolean;
}

/** Query options accepted by the order refund operation. */
export interface OrderRefundQuery {
  readonly revoke?: boolean;
}

/** Google Play edit resource. */
export interface AppEdit {
  readonly expiryTimeSeconds?: string;
  readonly id?: string;
}

/** Google Play app details resource. */
export interface AppDetails {
  readonly contactEmail?: string;
  readonly contactPhone?: string;
  readonly contactWebsite?: string;
  readonly defaultLanguage?: string;
}

/** Localized store listing. */
export interface Listing {
  readonly fullDescription?: string;
  readonly language?: string;
  readonly shortDescription?: string;
  readonly title?: string;
  readonly video?: string;
}

/** APK-specific localized listing. */
export interface ApkListing {
  readonly language?: string;
  readonly recentChanges?: string;
}

/** Track configuration. */
export interface Track {
  readonly track?: string;
  readonly userFraction?: number;
  readonly versionCodes?: readonly number[];
}

/** Track testers configuration. */
export interface Testers {
  readonly googleGroups?: readonly string[];
}

/** Content of a single in-app product listing. */
export interface InAppProductListing {
  readonly description?: string;
  readonly title?: string;
}

/** Price of an in-app product. */
export interface Price {
  readonly currency?: string;
  readonly priceMicros?: string;
}

/** Managed product or subscription definition. */
export interface InAppProduct {
  readonly defaultLanguage?: string;
  readonly defaultPrice?: Price;
  readonly gracePeriod?: string;
  readonly listings?: Record<string, InAppProductListing>;
  readonly packageName?: string;
  readonly prices?: Record<string, Price>;
  readonly purchaseType?: string;
  readonly sku?: string;
  readonly status?: string;
  readonly subscriptionPeriod?: string;
  readonly trialPeriod?: string;
}

/** Status of a one-time product purchase. */
export interface ProductPurchase {
  readonly consumptionState?: number;
  readonly developerPayload?: string;
  readonly kind?: string;
  readonly orderId?: string;
  readonly purchaseState?: number;
  readonly purchaseTimeMillis?: string;
  readonly purchaseType?: number;
}

/** Status of a subscription purchase. */
export interface SubscriptionPurchase {
  readonly autoRenewing?: boolean;
  readonly cancelReason?: number;
  readonly countryCode?: string;
  readonly developerPayload?: string;
  readonly emailAddress?: string;
  readonly expiryTimeMillis?: string;
  readonly linkedPurchaseToken?: string;
  readonly orderId?: string;
  readonly paymentState?: number;
  readonly priceAmountMicros?: string;
  readonly priceCurrencyCode?: string;
  readonly purchaseType?: number;
  readonly startTimeMillis?: string;
  readonly userCancellationTimeMillis?: string;
}

/** Deferral payload for a subscription purchase. */
export interface SubscriptionPurchasesDeferRequest {
  readonly deferralInfo?: {
    readonly desiredExpiryTimeMillis?: string;
    readonly expectedExpiryTimeMillis?: string;
  };
}

/** Response of the subscription defer operation. */
export interface SubscriptionPurchasesDeferResponse {
  readonly newExpiryTimeMillis?: string;
}

/** A single app review. */
export interface Review {
  readonly authorName?: string;
  readonly comments?: readonly unknown[];
  readonly reviewId?: string;
}

/** Reply payload for a review. */
export interface ReviewsReplyRequest {
  readonly replyText?: string;
}

/** Response of the review reply operation. */
export interface ReviewsReplyResponse {
  readonly result?: { readonly lastEdited?: unknown; readonly replyText?: string };
}

/** Constructor options for {@link AndroidPublisherClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://www.googleapis.com/androidpublisher/v2/applications";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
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

function toQuery(source: object | undefined): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  if (!source) {
    return out;
  }
  for (const [key, value] of Object.entries(source)) {
    if (value === undefined || value === null) continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the Google Play Developer API.
 *
 * @example
 * const client = new AndroidPublisherClient({ accessToken: token });
 * const edit = await client.editsInsert("com.example.app");
 */
export class AndroidPublisherClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    if (this.apiKey !== undefined && !url.searchParams.has("key")) {
      url.searchParams.set("key", this.apiKey);
    }
    return url;
  }

  /** Perform an arbitrary documented operation by `METHOD path`. */
  async call<T = unknown>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue> = {},
    body?: unknown,
    query?: Record<string, QueryValue>,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(method.toUpperCase(), path, pathParams, query, body, options);
  }

  /** `POST /{packageName}/edits` */
  async editsInsert(packageName: string, body?: AppEdit, options: RequestOptions = {}): Promise<AppEdit> {
    return this.request<AppEdit>("POST", "/{packageName}/edits", { packageName }, undefined, body, options);
  }

  /** `DELETE /{packageName}/edits/{editId}` */
  async editsDelete(packageName: string, editId: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", "/{packageName}/edits/{editId}", { packageName, editId }, undefined, undefined, options);
  }

  /** `GET /{packageName}/edits/{editId}` */
  async editsGet(packageName: string, editId: string, options: RequestOptions = {}): Promise<AppEdit> {
    return this.request<AppEdit>("GET", "/{packageName}/edits/{editId}", { packageName, editId }, undefined, undefined, options);
  }

  /** `GET /{packageName}/edits/{editId}/apks` */
  async apksList(packageName: string, editId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/{packageName}/edits/{editId}/apks", { packageName, editId }, undefined, undefined, options);
  }

  /** `POST /{packageName}/edits/{editId}/apks` */
  async apksUpload(packageName: string, editId: string, body?: unknown, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("POST", "/{packageName}/edits/{editId}/apks", { packageName, editId }, undefined, body, options);
  }

  /** `POST /{packageName}/edits/{editId}/apks/externallyHosted` */
  async apksAddExternallyHosted(packageName: string, editId: string, body?: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "POST",
      "/{packageName}/edits/{editId}/apks/externallyHosted",
      { packageName, editId },
      undefined,
      body,
      options
    );
  }

  /** `POST /{packageName}/edits/{editId}/apks/{apkVersionCode}/deobfuscationFiles/{deobfuscationFileType}` */
  async deobfuscationFilesUpload(params: DeobfuscationFilePath, body?: unknown, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "POST",
      "/{packageName}/edits/{editId}/apks/{apkVersionCode}/deobfuscationFiles/{deobfuscationFileType}",
      { ...params },
      undefined,
      body,
      options
    );
  }

  /** `GET /{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}` */
  async expansionFilesGet(params: ExpansionFilePath, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "GET",
      "/{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}",
      { ...params },
      undefined,
      undefined,
      options
    );
  }

  /** `PATCH /{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}` */
  async expansionFilesPatch(params: ExpansionFilePath, body?: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "PATCH",
      "/{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}",
      { ...params },
      undefined,
      body,
      options
    );
  }

  /** `POST /{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}` */
  async expansionFilesUpload(params: ExpansionFilePath, body?: unknown, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "POST",
      "/{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}",
      { ...params },
      undefined,
      body,
      options
    );
  }

  /** `PUT /{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}` */
  async expansionFilesUpdate(params: ExpansionFilePath, body?: JsonBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "PUT",
      "/{packageName}/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}",
      { ...params },
      undefined,
      body,
      options
    );
  }

  /** `DELETE /{packageName}/edits/{editId}/apks/{apkVersionCode}/listings` */
  async apkListingsDeleteAll(params: ApkPath, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      "/{packageName}/edits/{editId}/apks/{apkVersionCode}/listings",
      { ...params },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /{packageName}/edits/{editId}/apks/{apkVersionCode}/listings` */
  async apkListingsList(params: ApkPath, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "GET",
      "/{packageName}/edits/{editId}/apks/{apkVersionCode}/listings",
      { ...params },
      undefined,
      undefined,
      options
    );
  }

  /** `DELETE /{packageName}/edits/{editId}/apks/{apkVersionCode}/listings/{language}` */
  async apkListingsDelete(params: ApkListingPath, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      "/{packageName}/edits/{editId}/apks/{apkVersionCode}/listings/{language}",
      { ...params },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /{packageName}/edits/{editId}/apks/{apkVersionCode}/listings/{language}` */
  async apkListingsGet(params: ApkListingPath, options: RequestOptions = {}): Promise<ApkListing> {
    return this.request<ApkListing>(
      "GET",
      "/{packageName}/edits/{editId}/apks/{apkVersionCode}/listings/{language}",
      { ...params },
      undefined,
      undefined,
      options
    );
  }

  /** `PATCH /{packageName}/edits/{editId}/apks/{apkVersionCode}/listings/{language}` */
  async apkListingsPatch(params: ApkListingPath, body?: ApkListing, options: RequestOptions = {}): Promise<ApkListing> {
    return this.request<ApkListing>(
      "PATCH",
      "/{packageName}/edits/{editId}/apks/{apkVersionCode}/listings/{language}",
      { ...params },
      undefined,
      body,
      options
    );
  }

  /** `PUT /{packageName}/edits/{editId}/apks/{apkVersionCode}/listings/{language}` */
  async apkListingsUpdate(params: ApkListingPath, body?: ApkListing, options: RequestOptions = {}): Promise<ApkListing> {
    return this.request<ApkListing>(
      "PUT",
      "/{packageName}/edits/{editId}/apks/{apkVersionCode}/listings/{language}",
      { ...params },
      undefined,
      body,
      options
    );
  }

  /** `GET /{packageName}/edits/{editId}/bundles` */
  async bundlesList(packageName: string, editId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/{packageName}/edits/{editId}/bundles", { packageName, editId }, undefined, undefined, options);
  }

  /** `POST /{packageName}/edits/{editId}/bundles` */
  async bundlesUpload(
    packageName: string,
    editId: string,
    query: BundleUploadQuery = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>(
      "POST",
      "/{packageName}/edits/{editId}/bundles",
      { packageName, editId },
      toQuery(query),
      body,
      options
    );
  }

  /** `GET /{packageName}/edits/{editId}/details` */
  async detailsGet(packageName: string, editId: string, options: RequestOptions = {}): Promise<AppDetails> {
    return this.request<AppDetails>("GET", "/{packageName}/edits/{editId}/details", { packageName, editId }, undefined, undefined, options);
  }

  /** `PATCH /{packageName}/edits/{editId}/details` */
  async detailsPatch(packageName: string, editId: string, body?: AppDetails, options: RequestOptions = {}): Promise<AppDetails> {
    return this.request<AppDetails>("PATCH", "/{packageName}/edits/{editId}/details", { packageName, editId }, undefined, body, options);
  }

  /** `PUT /{packageName}/edits/{editId}/details` */
  async detailsUpdate(packageName: string, editId: string, body?: AppDetails, options: RequestOptions = {}): Promise<AppDetails> {
    return this.request<AppDetails>("PUT", "/{packageName}/edits/{editId}/details", { packageName, editId }, undefined, body, options);
  }

  /** `DELETE /{packageName}/edits/{editId}/listings` */
  async listingsDeleteAll(packageName: string, editId: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", "/{packageName}/edits/{editId}/listings", { packageName, editId }, undefined, undefined, options);
  }

  /** `GET /{packageName}/edits/{editId}/listings` */
  async listingsList(packageName: string, editId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/{packageName}/edits/{editId}/listings", { packageName, editId }, undefined, undefined, options);
  }

  /** `DELETE /{packageName}/edits/{editId}/listings/{language}` */
  async listingsDelete(packageName: string, editId: string, language: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      "/{packageName}/edits/{editId}/listings/{language}",
      { packageName, editId, language },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /{packageName}/edits/{editId}/listings/{language}` */
  async listingsGet(packageName: string, editId: string, language: string, options: RequestOptions = {}): Promise<Listing> {
    return this.request<Listing>(
      "GET",
      "/{packageName}/edits/{editId}/listings/{language}",
      { packageName, editId, language },
      undefined,
      undefined,
      options
    );
  }

  /** `PATCH /{packageName}/edits/{editId}/listings/{language}` */
  async listingsPatch(packageName: string, editId: string, language: string, body?: Listing, options: RequestOptions = {}): Promise<Listing> {
    return this.request<Listing>(
      "PATCH",
      "/{packageName}/edits/{editId}/listings/{language}",
      { packageName, editId, language },
      undefined,
      body,
      options
    );
  }

  /** `PUT /{packageName}/edits/{editId}/listings/{language}` */
  async listingsUpdate(packageName: string, editId: string, language: string, body?: Listing, options: RequestOptions = {}): Promise<Listing> {
    return this.request<Listing>(
      "PUT",
      "/{packageName}/edits/{editId}/listings/{language}",
      { packageName, editId, language },
      undefined,
      body,
      options
    );
  }

  /** `DELETE /{packageName}/edits/{editId}/listings/{language}/{imageType}` */
  async imagesDeleteAll(params: ImagePath, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "DELETE",
      "/{packageName}/edits/{editId}/listings/{language}/{imageType}",
      { ...params },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /{packageName}/edits/{editId}/listings/{language}/{imageType}` */
  async imagesList(params: ImagePath, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "GET",
      "/{packageName}/edits/{editId}/listings/{language}/{imageType}",
      { ...params },
      undefined,
      undefined,
      options
    );
  }

  /** `POST /{packageName}/edits/{editId}/listings/{language}/{imageType}` */
  async imagesUpload(params: ImagePath, body?: unknown, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "POST",
      "/{packageName}/edits/{editId}/listings/{language}/{imageType}",
      { ...params },
      undefined,
      body,
      options
    );
  }

  /** `DELETE /{packageName}/edits/{editId}/listings/{language}/{imageType}/{imageId}` */
  async imagesDelete(params: ImageIdPath, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      "/{packageName}/edits/{editId}/listings/{language}/{imageType}/{imageId}",
      { ...params },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /{packageName}/edits/{editId}/testers/{track}` */
  async testersGet(params: TrackPath, options: RequestOptions = {}): Promise<Testers> {
    return this.request<Testers>("GET", "/{packageName}/edits/{editId}/testers/{track}", { ...params }, undefined, undefined, options);
  }

  /** `PATCH /{packageName}/edits/{editId}/testers/{track}` */
  async testersPatch(params: TrackPath, body?: Testers, options: RequestOptions = {}): Promise<Testers> {
    return this.request<Testers>("PATCH", "/{packageName}/edits/{editId}/testers/{track}", { ...params }, undefined, body, options);
  }

  /** `PUT /{packageName}/edits/{editId}/testers/{track}` */
  async testersUpdate(params: TrackPath, body?: Testers, options: RequestOptions = {}): Promise<Testers> {
    return this.request<Testers>("PUT", "/{packageName}/edits/{editId}/testers/{track}", { ...params }, undefined, body, options);
  }

  /** `GET /{packageName}/edits/{editId}/tracks` */
  async tracksList(packageName: string, editId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/{packageName}/edits/{editId}/tracks", { packageName, editId }, undefined, undefined, options);
  }

  /** `GET /{packageName}/edits/{editId}/tracks/{track}` */
  async tracksGet(params: TrackPath, options: RequestOptions = {}): Promise<Track> {
    return this.request<Track>("GET", "/{packageName}/edits/{editId}/tracks/{track}", { ...params }, undefined, undefined, options);
  }

  /** `PATCH /{packageName}/edits/{editId}/tracks/{track}` */
  async tracksPatch(params: TrackPath, body?: Track, options: RequestOptions = {}): Promise<Track> {
    return this.request<Track>("PATCH", "/{packageName}/edits/{editId}/tracks/{track}", { ...params }, undefined, body, options);
  }

  /** `PUT /{packageName}/edits/{editId}/tracks/{track}` */
  async tracksUpdate(params: TrackPath, body?: Track, options: RequestOptions = {}): Promise<Track> {
    return this.request<Track>("PUT", "/{packageName}/edits/{editId}/tracks/{track}", { ...params }, undefined, body, options);
  }

  /** `POST /{packageName}/edits/{editId}:commit` */
  async editsCommit(packageName: string, editId: string, options: RequestOptions = {}): Promise<AppEdit> {
    return this.request<AppEdit>("POST", "/{packageName}/edits/{editId}:commit", { packageName, editId }, undefined, undefined, options);
  }

  /** `POST /{packageName}/edits/{editId}:validate` */
  async editsValidate(packageName: string, editId: string, options: RequestOptions = {}): Promise<AppEdit> {
    return this.request<AppEdit>("POST", "/{packageName}/edits/{editId}:validate", { packageName, editId }, undefined, undefined, options);
  }

  /** `GET /{packageName}/inappproducts` */
  async inappproductsList(packageName: string, query: InappproductsListQuery = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/{packageName}/inappproducts", { packageName }, toQuery(query), undefined, options);
  }

  /** `POST /{packageName}/inappproducts` */
  async inappproductsInsert(
    packageName: string,
    query: InappproductWriteQuery = {},
    body?: InAppProduct,
    options: RequestOptions = {}
  ): Promise<InAppProduct> {
    return this.request<InAppProduct>("POST", "/{packageName}/inappproducts", { packageName }, toQuery(query), body, options);
  }

  /** `DELETE /{packageName}/inappproducts/{sku}` */
  async inappproductsDelete(packageName: string, sku: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", "/{packageName}/inappproducts/{sku}", { packageName, sku }, undefined, undefined, options);
  }

  /** `GET /{packageName}/inappproducts/{sku}` */
  async inappproductsGet(packageName: string, sku: string, options: RequestOptions = {}): Promise<InAppProduct> {
    return this.request<InAppProduct>("GET", "/{packageName}/inappproducts/{sku}", { packageName, sku }, undefined, undefined, options);
  }

  /** `PATCH /{packageName}/inappproducts/{sku}` */
  async inappproductsPatch(
    packageName: string,
    sku: string,
    query: InappproductWriteQuery = {},
    body?: InAppProduct,
    options: RequestOptions = {}
  ): Promise<InAppProduct> {
    return this.request<InAppProduct>("PATCH", "/{packageName}/inappproducts/{sku}", { packageName, sku }, toQuery(query), body, options);
  }

  /** `PUT /{packageName}/inappproducts/{sku}` */
  async inappproductsUpdate(
    packageName: string,
    sku: string,
    query: InappproductWriteQuery = {},
    body?: InAppProduct,
    options: RequestOptions = {}
  ): Promise<InAppProduct> {
    return this.request<InAppProduct>("PUT", "/{packageName}/inappproducts/{sku}", { packageName, sku }, toQuery(query), body, options);
  }

  /** `POST /{packageName}/orders/{orderId}:refund` */
  async ordersRefund(params: OrderPath, query: OrderRefundQuery = {}, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", "/{packageName}/orders/{orderId}:refund", { ...params }, toQuery(query), undefined, options);
  }

  /** `GET /{packageName}/purchases/products/{productId}/tokens/{token}` */
  async purchasesProductsGet(params: ProductPurchasePath, options: RequestOptions = {}): Promise<ProductPurchase> {
    return this.request<ProductPurchase>(
      "GET",
      "/{packageName}/purchases/products/{productId}/tokens/{token}",
      { ...params },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}` */
  async purchasesSubscriptionsGet(params: SubscriptionPath, options: RequestOptions = {}): Promise<SubscriptionPurchase> {
    return this.request<SubscriptionPurchase>(
      "GET",
      "/{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}",
      { ...params },
      undefined,
      undefined,
      options
    );
  }

  /** `POST /{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}:cancel` */
  async purchasesSubscriptionsCancel(params: SubscriptionPath, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      "/{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}:cancel",
      { ...params },
      undefined,
      undefined,
      options
    );
  }

  /** `POST /{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}:defer` */
  async purchasesSubscriptionsDefer(
    params: SubscriptionPath,
    body?: SubscriptionPurchasesDeferRequest,
    options: RequestOptions = {}
  ): Promise<SubscriptionPurchasesDeferResponse> {
    return this.request<SubscriptionPurchasesDeferResponse>(
      "POST",
      "/{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}:defer",
      { ...params },
      undefined,
      body,
      options
    );
  }

  /** `POST /{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}:refund` */
  async purchasesSubscriptionsRefund(params: SubscriptionPath, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      "/{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}:refund",
      { ...params },
      undefined,
      undefined,
      options
    );
  }

  /** `POST /{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}:revoke` */
  async purchasesSubscriptionsRevoke(params: SubscriptionPath, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      "/{packageName}/purchases/subscriptions/{subscriptionId}/tokens/{token}:revoke",
      { ...params },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /{packageName}/purchases/voidedpurchases` */
  async purchasesVoidedpurchasesList(packageName: string, query: VoidedPurchasesQuery = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/{packageName}/purchases/voidedpurchases", { packageName }, toQuery(query), undefined, options);
  }

  /** `GET /{packageName}/reviews` */
  async reviewsList(packageName: string, query: ReviewsListQuery = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/{packageName}/reviews", { packageName }, toQuery(query), undefined, options);
  }

  /** `GET /{packageName}/reviews/{reviewId}` */
  async reviewsGet(packageName: string, reviewId: string, translationLanguage?: string, options: RequestOptions = {}): Promise<Review> {
    return this.request<Review>(
      "GET",
      "/{packageName}/reviews/{reviewId}",
      { packageName, reviewId },
      translationLanguage === undefined ? undefined : { translationLanguage },
      undefined,
      options
    );
  }

  /** `POST /{packageName}/reviews/{reviewId}:reply` */
  async reviewsReply(packageName: string, reviewId: string, body?: ReviewsReplyRequest, options: RequestOptions = {}): Promise<ReviewsReplyResponse> {
    return this.request<ReviewsReplyResponse>(
      "POST",
      "/{packageName}/reviews/{reviewId}:reply",
      { packageName, reviewId },
      undefined,
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        if (!headers.has("Accept")) {
          headers.set("Accept", "application/json");
        }
        if (this.accessToken !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          payload = typeof body === "string" ? body : JSON.stringify(body);
          headers.set("Content-Type", "application/json");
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

/** Convenience factory mirroring `new AndroidPublisherClient(options)`. */
export function createClient(options: ClientOptions = {}): AndroidPublisherClient {
  return new AndroidPublisherClient(options);
}
