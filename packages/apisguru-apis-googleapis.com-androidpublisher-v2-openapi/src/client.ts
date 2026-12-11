/**
 * Zero-dependency TypeScript SDK for the Google Play Developer API.
 *
 * Every route lives in one compact table and all typed operation methods are
 * generated from it, which keeps the minified bundle small while preserving
 * 100% endpoint parity. Only Web Standards are used: `fetch`, `URL`, `Headers`
 * and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** JSON object payload accepted by write operations. */
export type JsonBody = Record<string, unknown>;

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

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

const PREFIX = "/{packageName}";
const OP = "androidpublisher.";
const ROOT = "https://www.googleapis.com/androidpublisher/v2/applications";
const PARAM = /\{([^}]+)\}/g;
const RETRY = new Set([429, 502, 503, 504]);
const UNSAFE = /\.\.|\/|\\|%2e|%2f/i;
const CRLF = /[\r\n]/;
const BAD_KEY = /^(?:__proto__|constructor|prototype)$/;
const MAX_DEPTH = 32;
const MAX_NODES = 2e4;
const MAX_BODY = 1048576;
const MAX_VALUE = 8192;

/** Route table: `[METHOD, path after /{packageName}, operationId after androidpublisher.]`. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["POST", "/edits", "edits.insert"],
  ["DELETE", "/edits/{editId}", "edits.delete"],
  ["GET", "/edits/{editId}", "edits.get"],
  ["GET", "/edits/{editId}/apks", "edits.apks.list"],
  ["POST", "/edits/{editId}/apks", "edits.apks.upload"],
  ["POST", "/edits/{editId}/apks/externallyHosted", "edits.apks.addexternallyhosted"],
  ["POST", "/edits/{editId}/apks/{apkVersionCode}/deobfuscationFiles/{deobfuscationFileType}", "edits.deobfuscationfiles.upload"],
  ["GET", "/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}", "edits.expansionfiles.get"],
  ["PATCH", "/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}", "edits.expansionfiles.patch"],
  ["POST", "/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}", "edits.expansionfiles.upload"],
  ["PUT", "/edits/{editId}/apks/{apkVersionCode}/expansionFiles/{expansionFileType}", "edits.expansionfiles.update"],
  ["DELETE", "/edits/{editId}/apks/{apkVersionCode}/listings", "edits.apklistings.deleteall"],
  ["GET", "/edits/{editId}/apks/{apkVersionCode}/listings", "edits.apklistings.list"],
  ["DELETE", "/edits/{editId}/apks/{apkVersionCode}/listings/{language}", "edits.apklistings.delete"],
  ["GET", "/edits/{editId}/apks/{apkVersionCode}/listings/{language}", "edits.apklistings.get"],
  ["PATCH", "/edits/{editId}/apks/{apkVersionCode}/listings/{language}", "edits.apklistings.patch"],
  ["PUT", "/edits/{editId}/apks/{apkVersionCode}/listings/{language}", "edits.apklistings.update"],
  ["GET", "/edits/{editId}/bundles", "edits.bundles.list"],
  ["POST", "/edits/{editId}/bundles", "edits.bundles.upload"],
  ["GET", "/edits/{editId}/details", "edits.details.get"],
  ["PATCH", "/edits/{editId}/details", "edits.details.patch"],
  ["PUT", "/edits/{editId}/details", "edits.details.update"],
  ["DELETE", "/edits/{editId}/listings", "edits.listings.deleteall"],
  ["GET", "/edits/{editId}/listings", "edits.listings.list"],
  ["DELETE", "/edits/{editId}/listings/{language}", "edits.listings.delete"],
  ["GET", "/edits/{editId}/listings/{language}", "edits.listings.get"],
  ["PATCH", "/edits/{editId}/listings/{language}", "edits.listings.patch"],
  ["PUT", "/edits/{editId}/listings/{language}", "edits.listings.update"],
  ["DELETE", "/edits/{editId}/listings/{language}/{imageType}", "edits.images.deleteall"],
  ["GET", "/edits/{editId}/listings/{language}/{imageType}", "edits.images.list"],
  ["POST", "/edits/{editId}/listings/{language}/{imageType}", "edits.images.upload"],
  ["DELETE", "/edits/{editId}/listings/{language}/{imageType}/{imageId}", "edits.images.delete"],
  ["GET", "/edits/{editId}/testers/{track}", "edits.testers.get"],
  ["PATCH", "/edits/{editId}/testers/{track}", "edits.testers.patch"],
  ["PUT", "/edits/{editId}/testers/{track}", "edits.testers.update"],
  ["GET", "/edits/{editId}/tracks", "edits.tracks.list"],
  ["GET", "/edits/{editId}/tracks/{track}", "edits.tracks.get"],
  ["PATCH", "/edits/{editId}/tracks/{track}", "edits.tracks.patch"],
  ["PUT", "/edits/{editId}/tracks/{track}", "edits.tracks.update"],
  ["POST", "/edits/{editId}:commit", "edits.commit"],
  ["POST", "/edits/{editId}:validate", "edits.validate"],
  ["GET", "/inappproducts", "inappproducts.list"],
  ["POST", "/inappproducts", "inappproducts.insert"],
  ["DELETE", "/inappproducts/{sku}", "inappproducts.delete"],
  ["GET", "/inappproducts/{sku}", "inappproducts.get"],
  ["PATCH", "/inappproducts/{sku}", "inappproducts.patch"],
  ["PUT", "/inappproducts/{sku}", "inappproducts.update"],
  ["POST", "/orders/{orderId}:refund", "orders.refund"],
  ["GET", "/purchases/products/{productId}/tokens/{token}", "purchases.products.get"],
  ["GET", "/purchases/subscriptions/{subscriptionId}/tokens/{token}", "purchases.subscriptions.get"],
  ["POST", "/purchases/subscriptions/{subscriptionId}/tokens/{token}:cancel", "purchases.subscriptions.cancel"],
  ["POST", "/purchases/subscriptions/{subscriptionId}/tokens/{token}:defer", "purchases.subscriptions.defer"],
  ["POST", "/purchases/subscriptions/{subscriptionId}/tokens/{token}:refund", "purchases.subscriptions.refund"],
  ["POST", "/purchases/subscriptions/{subscriptionId}/tokens/{token}:revoke", "purchases.subscriptions.revoke"],
  ["GET", "/purchases/voidedpurchases", "purchases.voidedpurchases.list"],
  ["GET", "/reviews", "reviews.list"],
  ["GET", "/reviews/{reviewId}", "reviews.get"],
  ["POST", "/reviews/{reviewId}:reply", "reviews.reply"],
];

/**
 * Trailing argument shape per route, aligned with {@link ROUTES}:
 * `1` = JSON body, `2` = query object, `3` = query object + body,
 * `4` = single query field, `0` = path parameters only.
 */
const FLAGS = "1000111011100001103011000011001001100110023003320001002241";

/** Method name of a route: `edits.expansionfiles.get` becomes `editsExpansionfilesGet`. */
const methodName = (id: string): string => id.replace(/\.(\w)/g, (_match: string, next: string) => next.toUpperCase());

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path: PREFIX + path,
  operationId: OP + operationId,
}));

/** Rejects CRLF and control characters so a value can never open a second header line. */
export function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 0x20 && code !== 0x09) {
      throw new Error("Invalid control character in header value");
    }
  }
  return value;
}

/** Percent-encodes a path parameter once, refusing traversal, separators and control characters. */
export function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (UNSAFE.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  if (CRLF.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  return encodeURIComponent(raw);
}

/** Rejects polluting keys and bounds depth, node count and string length of a payload. */
export function assertSafePayload(value: unknown): void {
  let nodes = 0;
  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new Error("Payload exceeds the maximum node count");
    }
    if (depth > MAX_DEPTH) {
      throw new Error("Payload exceeds the maximum nesting depth");
    }
    if (typeof node === "string") {
      if (node.length > MAX_VALUE) {
        throw new Error("Payload string exceeds the maximum length");
      }
      return;
    }
    if (node === null || typeof node !== "object") {
      return;
    }
    if (Array.isArray(node)) {
      for (const entry of node) {
        walk(entry, depth + 1);
      }
      return;
    }
    for (const [key, entry] of Object.entries(node)) {
      if (BAD_KEY.test(key)) {
        throw new Error(`Unsafe payload key: ${key}`);
      }
      walk(entry, depth + 1);
    }
  };
  walk(value, 0);
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Typed client for the Google Play Developer API.
 *
 * @example
 * const client = new AndroidPublisherClient({ accessToken: token });
 * const edit = await client.editsInsert("com.example.app");
 */
export class AndroidPublisherClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly key: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly delay: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? ROOT;
    this.token = options.accessToken;
    this.key = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeout = options.timeoutMs ?? 15000;
    this.retries = options.maxRetries ?? 2;
    this.delay = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, params: Record<string, PathValue> = {}, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(PARAM, (_match: string, param: string) => {
      const value = params[param];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${param}`);
      }
      return sanitizePathParam(value);
    });
    const tail = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${tail}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [param, value] of Object.entries(query ?? {})) {
      if (BAD_KEY.test(param)) {
        throw new Error(`Unsafe query key: ${param}`);
      }
      if ((typeof value === "string" || typeof value === "number" || typeof value === "boolean") && value !== "") {
        url.searchParams.set(param, String(value));
      }
    }
    if (this.key !== undefined && !url.searchParams.has("key")) {
      url.searchParams.set("key", this.key);
    }
    return url;
  }

  /** Perform an arbitrary documented operation by `METHOD path`. */
  async call<T = unknown>(
    method: string,
    path: string,
    params: Record<string, PathValue> = {},
    body?: unknown,
    query?: Record<string, QueryValue>,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, params, query);
    const verb = method.toUpperCase();
    let payload: string | undefined;
    if (body !== undefined) {
      if (typeof body === "string") {
        payload = body;
      } else {
        assertSafePayload(body);
        payload = JSON.stringify(body);
      }
      if (payload.length > MAX_BODY) {
        throw new Error("Request body exceeds the maximum size");
      }
    }
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [header, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderValue(header), sanitizeHeaderValue(value));
        }
        if (!headers.has("Accept")) {
          headers.set("Accept", "application/json");
        }
        if (this.token !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const response = await this.fetchFn(url, { method: verb, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError("Malformed JSON response", 200, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRY.has(response.status) && attempt < this.retries) {
          const after = Number(response.headers.get("Retry-After") ?? 0);
          const wait = Number.isFinite(after) && after > 0 ? Math.min(after * 1000, 2000) : this.delay * (attempt + 1);
          await sleep(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${verb} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.retries) {
          throw error;
        }
        await sleep(this.delay * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Typed operation methods generated from {@link ROUTES}. */
export interface AndroidPublisherClient {
  editsInsert(packageName: string, body?: AppEdit, options?: RequestOptions): Promise<AppEdit>;
  editsDelete(packageName: string, editId: string, options?: RequestOptions): Promise<void>;
  editsGet(packageName: string, editId: string, options?: RequestOptions): Promise<AppEdit>;
  editsApksList(packageName: string, editId: string, options?: RequestOptions): Promise<unknown>;
  editsApksUpload(packageName: string, editId: string, body?: unknown, options?: RequestOptions): Promise<unknown>;
  editsApksAddexternallyhosted(packageName: string, editId: string, body?: JsonBody, options?: RequestOptions): Promise<unknown>;
  editsDeobfuscationfilesUpload(params: DeobfuscationFilePath, body?: unknown, options?: RequestOptions): Promise<unknown>;
  editsExpansionfilesGet(params: ExpansionFilePath, options?: RequestOptions): Promise<unknown>;
  editsExpansionfilesPatch(params: ExpansionFilePath, body?: JsonBody, options?: RequestOptions): Promise<unknown>;
  editsExpansionfilesUpload(params: ExpansionFilePath, body?: unknown, options?: RequestOptions): Promise<unknown>;
  editsExpansionfilesUpdate(params: ExpansionFilePath, body?: JsonBody, options?: RequestOptions): Promise<unknown>;
  editsApklistingsDeleteall(params: ApkPath, options?: RequestOptions): Promise<void>;
  editsApklistingsList(params: ApkPath, options?: RequestOptions): Promise<unknown>;
  editsApklistingsDelete(params: ApkListingPath, options?: RequestOptions): Promise<void>;
  editsApklistingsGet(params: ApkListingPath, options?: RequestOptions): Promise<ApkListing>;
  editsApklistingsPatch(params: ApkListingPath, body?: ApkListing, options?: RequestOptions): Promise<ApkListing>;
  editsApklistingsUpdate(params: ApkListingPath, body?: ApkListing, options?: RequestOptions): Promise<ApkListing>;
  editsBundlesList(packageName: string, editId: string, options?: RequestOptions): Promise<unknown>;
  editsBundlesUpload(packageName: string, editId: string, query?: BundleUploadQuery, body?: unknown, options?: RequestOptions): Promise<unknown>;
  editsDetailsGet(packageName: string, editId: string, options?: RequestOptions): Promise<AppDetails>;
  editsDetailsPatch(packageName: string, editId: string, body?: AppDetails, options?: RequestOptions): Promise<AppDetails>;
  editsDetailsUpdate(packageName: string, editId: string, body?: AppDetails, options?: RequestOptions): Promise<AppDetails>;
  editsListingsDeleteall(packageName: string, editId: string, options?: RequestOptions): Promise<void>;
  editsListingsList(packageName: string, editId: string, options?: RequestOptions): Promise<unknown>;
  editsListingsDelete(packageName: string, editId: string, language: string, options?: RequestOptions): Promise<void>;
  editsListingsGet(packageName: string, editId: string, language: string, options?: RequestOptions): Promise<AppDetails>;
  editsListingsPatch(packageName: string, editId: string, language: string, body?: Listing, options?: RequestOptions): Promise<Listing>;
  editsListingsUpdate(packageName: string, editId: string, language: string, body?: Listing, options?: RequestOptions): Promise<Listing>;
  editsImagesDeleteall(params: ImagePath, options?: RequestOptions): Promise<unknown>;
  editsImagesList(params: ImagePath, options?: RequestOptions): Promise<unknown>;
  editsImagesUpload(params: ImagePath, body?: unknown, options?: RequestOptions): Promise<unknown>;
  editsImagesDelete(params: ImageIdPath, options?: RequestOptions): Promise<void>;
  editsTestersGet(params: TrackPath, options?: RequestOptions): Promise<Testers>;
  editsTestersPatch(params: TrackPath, body?: Testers, options?: RequestOptions): Promise<Testers>;
  editsTestersUpdate(params: TrackPath, body?: Testers, options?: RequestOptions): Promise<Testers>;
  editsTracksList(packageName: string, editId: string, options?: RequestOptions): Promise<unknown>;
  editsTracksGet(params: TrackPath, options?: RequestOptions): Promise<Track>;
  editsTracksPatch(params: TrackPath, body?: Track, options?: RequestOptions): Promise<Track>;
  editsTracksUpdate(params: TrackPath, body?: Track, options?: RequestOptions): Promise<Track>;
  editsCommit(packageName: string, editId: string, options?: RequestOptions): Promise<AppEdit>;
  editsValidate(packageName: string, editId: string, options?: RequestOptions): Promise<AppEdit>;
  inappproductsList(packageName: string, query?: InappproductsListQuery, options?: RequestOptions): Promise<unknown>;
  inappproductsInsert(packageName: string, query?: InappproductWriteQuery, body?: InAppProduct, options?: RequestOptions): Promise<InAppProduct>;
  inappproductsDelete(packageName: string, sku: string, options?: RequestOptions): Promise<void>;
  inappproductsGet(packageName: string, sku: string, options?: RequestOptions): Promise<InAppProduct>;
  inappproductsPatch(packageName: string, sku: string, query?: InappproductWriteQuery, body?: InAppProduct, options?: RequestOptions): Promise<InAppProduct>;
  inappproductsUpdate(packageName: string, sku: string, query?: InappproductWriteQuery, body?: InAppProduct, options?: RequestOptions): Promise<InAppProduct>;
  ordersRefund(params: OrderPath, query?: OrderRefundQuery, options?: RequestOptions): Promise<void>;
  purchasesProductsGet(params: ProductPurchasePath, options?: RequestOptions): Promise<ProductPurchase>;
  purchasesSubscriptionsGet(params: SubscriptionPath, options?: RequestOptions): Promise<SubscriptionPurchase>;
  purchasesSubscriptionsCancel(params: SubscriptionPath, options?: RequestOptions): Promise<void>;
  purchasesSubscriptionsDefer(params: SubscriptionPath, body?: SubscriptionPurchasesDeferRequest, options?: RequestOptions): Promise<SubscriptionPurchasesDeferResponse>;
  purchasesSubscriptionsRefund(params: SubscriptionPath, options?: RequestOptions): Promise<void>;
  purchasesSubscriptionsRevoke(params: SubscriptionPath, options?: RequestOptions): Promise<void>;
  purchasesVoidedpurchasesList(packageName: string, query?: VoidedPurchasesQuery, options?: RequestOptions): Promise<unknown>;
  reviewsList(packageName: string, query?: ReviewsListQuery, options?: RequestOptions): Promise<unknown>;
  reviewsGet(packageName: string, reviewId: string, translationLanguage?: string, options?: RequestOptions): Promise<Review>;
  reviewsReply(packageName: string, reviewId: string, body?: ReviewsReplyRequest, options?: RequestOptions): Promise<ReviewsReplyResponse>;
}

type MethodMap = Record<string, (this: AndroidPublisherClient, ...args: unknown[]) => unknown>;

/** Translate positional arguments of a generated method and dispatch through {@link AndroidPublisherClient.call}. */
function invoke(client: AndroidPublisherClient, index: number, args: unknown[]): Promise<unknown> {
  const entry = ROUTES[index];
  if (entry === undefined) {
    throw new Error(`Unknown route index: ${index}`);
  }
  const flags = Number(FLAGS[index] ?? 0);
  const rest = args.slice();
  const path = PREFIX + entry[1];
  const params: Record<string, PathValue> = {};
  const head = rest[0];
  if (head !== null && typeof head === "object") {
    Object.assign(params, rest.shift() as Record<string, PathValue>);
  } else {
    for (const match of path.matchAll(PARAM)) {
      const param = match[1] ?? "";
      const value = rest.shift();
      if (typeof value === "string" || typeof value === "number") {
        params[param] = value;
      } else {
        throw new Error(`Missing required path parameter: ${param}`);
      }
    }
  }
  let query: Record<string, QueryValue> | undefined;
  if (flags === 4) {
    const value = rest.shift() as QueryValue;
    query = value === undefined ? undefined : { translationLanguage: value };
  } else if (flags & 2) {
    query = {};
    for (const [key, value] of Object.entries((rest.shift() as object | undefined) ?? {})) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        query[key] = value;
      }
    }
  }
  const body = flags & 1 ? rest.shift() : undefined;
  return client.call(entry[0], path, params, body, query, (rest.shift() as RequestOptions | undefined) ?? {});
}

const proto = AndroidPublisherClient.prototype as unknown as MethodMap;
for (let index = 0; index < ROUTES.length; index += 1) {
  const entry = ROUTES[index];
  if (entry !== undefined) {
    proto[methodName(entry[2])] = function (this: AndroidPublisherClient, ...args: unknown[]): unknown {
      return invoke(this, index, args);
    };
  }
}

/** Convenience factory mirroring `new AndroidPublisherClient(options)`. */
export function createClient(options: ClientOptions = {}): AndroidPublisherClient {
  return new AndroidPublisherClient(options);
}
