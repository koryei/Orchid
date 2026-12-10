/**
 * Zero-dependency TypeScript SDK for the App Store Connect API 1.4.1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is reachable through
 * {@link AppStoreConnectClient.call} (by `operationId`) or
 * {@link AppStoreConnectClient.request} (by method and path template), and is
 * declared in {@link SDK_ENDPOINTS} for 100% `(METHOD, path)` parity with
 * `specs/valid/apisguru-apis-apple.com-app-store-connect-1.4.1-openapi.json`.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link AppStoreConnectClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.appstoreconnect.apple.com`. */
  baseUrl?: string;
  /** Static bearer token (an App Store Connect API key JWT). */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the transport. */
export interface RequestOptions {
  /** Values for `{placeholder}` segments of the path template. */
  pathParams?: Record<string, string | number | boolean>;
  /** Query string parameters; arrays are joined with commas. */
  query?: Record<string, string | number | boolean | readonly string[] | undefined>;
  /** JSON-serialisable body, or a raw `BodyInit` such as `FormData`. */
  body?: unknown;
  /** Extra headers for this request only. */
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class AppStoreConnectError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs: number | undefined;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AppStoreConnectError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://api.appstoreconnect.apple.com";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: RequestOptions["query"]
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined) continue;
      url.searchParams.set(key, typeof value === "object" ? value.join(",") : String(value));
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(error: unknown): boolean {
  if (error instanceof AppStoreConnectError) {
    return RETRYABLE_STATUS.has(error.status);
  }
  return error instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the App Store Connect API. */
export class AppStoreConnectClient {
  readonly baseUrl: string;
  private readonly options: ClientOptions;
  private readonly fetchFn: typeof globalThis.fetch;

  constructor(options: ClientOptions = {}) {
    this.options = options;
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    const maxRetries = this.options.maxRetries ?? 2;
    const baseDelayMs = this.options.baseDelayMs ?? 50;
    let attempt = 0;
    for (;;) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (error) {
        if (attempt >= maxRetries || !isRetryable(error)) {
          throw error;
        }
        const hinted =
          error instanceof AppStoreConnectError && error.retryAfterMs !== undefined
            ? error.retryAfterMs
            : baseDelayMs * (attempt + 1);
        attempt += 1;
        await sleep(hinted);
      }
    }
  }

  /** Invokes an operation by its OpenAPI `operationId`. */
  call<T>(operationId: string, opts: RequestOptions = {}): Promise<T> {
    const endpoint = ENDPOINTS_BY_OPERATION_ID.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, opts);
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    const merged = { ...(this.options.headers ?? {}), ...(opts.headers ?? {}) };
    for (const [key, value] of Object.entries(merged)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    const token = this.options.token ?? (this.options.getToken ? await this.options.getToken() : undefined);
    if (token) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${token}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string" || opts.body instanceof FormData || opts.body instanceof URLSearchParams) {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timeoutMs = this.options.timeoutMs ?? 15_000;
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await this.fetchFn(url, {
        method,
        headers,
        body: payload,
        signal: controller.signal,
      });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new AppStoreConnectError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}

/** `[method, path, operationId]` for every operation of the OpenAPI document. */
const ENDPOINT_ROWS: readonly (readonly [string, string, string])[] = [
  ["PATCH", "/v1/ageRatingDeclarations/{id}", "ageRatingDeclarations-update_instance"],
  ["GET", "/v1/appCategories", "appCategories-get_collection"],
  ["GET", "/v1/appCategories/{id}", "appCategories-get_instance"],
  ["GET", "/v1/appCategories/{id}/parent", "appCategories-parent-get_to_one_related"],
  ["GET", "/v1/appCategories/{id}/subcategories", "appCategories-subcategories-get_to_many_related"],
  ["GET", "/v1/appEncryptionDeclarations", "appEncryptionDeclarations-get_collection"],
  ["GET", "/v1/appEncryptionDeclarations/{id}", "appEncryptionDeclarations-get_instance"],
  ["GET", "/v1/appEncryptionDeclarations/{id}/app", "appEncryptionDeclarations-app-get_to_one_related"],
  ["POST", "/v1/appEncryptionDeclarations/{id}/relationships/builds", "appEncryptionDeclarations-builds-create_to_many_relationship"],
  ["POST", "/v1/appInfoLocalizations", "appInfoLocalizations-create_instance"],
  ["GET", "/v1/appInfoLocalizations/{id}", "appInfoLocalizations-get_instance"],
  ["PATCH", "/v1/appInfoLocalizations/{id}", "appInfoLocalizations-update_instance"],
  ["DELETE", "/v1/appInfoLocalizations/{id}", "appInfoLocalizations-delete_instance"],
  ["GET", "/v1/appInfos/{id}", "appInfos-get_instance"],
  ["PATCH", "/v1/appInfos/{id}", "appInfos-update_instance"],
  ["GET", "/v1/appInfos/{id}/ageRatingDeclaration", "appInfos-ageRatingDeclaration-get_to_one_related"],
  ["GET", "/v1/appInfos/{id}/appInfoLocalizations", "appInfos-appInfoLocalizations-get_to_many_related"],
  ["GET", "/v1/appInfos/{id}/primaryCategory", "appInfos-primaryCategory-get_to_one_related"],
  ["GET", "/v1/appInfos/{id}/primarySubcategoryOne", "appInfos-primarySubcategoryOne-get_to_one_related"],
  ["GET", "/v1/appInfos/{id}/primarySubcategoryTwo", "appInfos-primarySubcategoryTwo-get_to_one_related"],
  ["GET", "/v1/appInfos/{id}/secondaryCategory", "appInfos-secondaryCategory-get_to_one_related"],
  ["GET", "/v1/appInfos/{id}/secondarySubcategoryOne", "appInfos-secondarySubcategoryOne-get_to_one_related"],
  ["GET", "/v1/appInfos/{id}/secondarySubcategoryTwo", "appInfos-secondarySubcategoryTwo-get_to_one_related"],
  ["POST", "/v1/appPreOrders", "appPreOrders-create_instance"],
  ["GET", "/v1/appPreOrders/{id}", "appPreOrders-get_instance"],
  ["PATCH", "/v1/appPreOrders/{id}", "appPreOrders-update_instance"],
  ["DELETE", "/v1/appPreOrders/{id}", "appPreOrders-delete_instance"],
  ["POST", "/v1/appPreviewSets", "appPreviewSets-create_instance"],
  ["GET", "/v1/appPreviewSets/{id}", "appPreviewSets-get_instance"],
  ["DELETE", "/v1/appPreviewSets/{id}", "appPreviewSets-delete_instance"],
  ["GET", "/v1/appPreviewSets/{id}/appPreviews", "appPreviewSets-appPreviews-get_to_many_related"],
  ["GET", "/v1/appPreviewSets/{id}/relationships/appPreviews", "appPreviewSets-appPreviews-get_to_many_relationship"],
  ["PATCH", "/v1/appPreviewSets/{id}/relationships/appPreviews", "appPreviewSets-appPreviews-replace_to_many_relationship"],
  ["POST", "/v1/appPreviews", "appPreviews-create_instance"],
  ["GET", "/v1/appPreviews/{id}", "appPreviews-get_instance"],
  ["PATCH", "/v1/appPreviews/{id}", "appPreviews-update_instance"],
  ["DELETE", "/v1/appPreviews/{id}", "appPreviews-delete_instance"],
  ["GET", "/v1/appPricePoints", "appPricePoints-get_collection"],
  ["GET", "/v1/appPricePoints/{id}", "appPricePoints-get_instance"],
  ["GET", "/v1/appPricePoints/{id}/territory", "appPricePoints-territory-get_to_one_related"],
  ["GET", "/v1/appPriceTiers", "appPriceTiers-get_collection"],
  ["GET", "/v1/appPriceTiers/{id}", "appPriceTiers-get_instance"],
  ["GET", "/v1/appPriceTiers/{id}/pricePoints", "appPriceTiers-pricePoints-get_to_many_related"],
  ["GET", "/v1/appPrices/{id}", "appPrices-get_instance"],
  ["POST", "/v1/appScreenshotSets", "appScreenshotSets-create_instance"],
  ["GET", "/v1/appScreenshotSets/{id}", "appScreenshotSets-get_instance"],
  ["DELETE", "/v1/appScreenshotSets/{id}", "appScreenshotSets-delete_instance"],
  ["GET", "/v1/appScreenshotSets/{id}/appScreenshots", "appScreenshotSets-appScreenshots-get_to_many_related"],
  ["GET", "/v1/appScreenshotSets/{id}/relationships/appScreenshots", "appScreenshotSets-appScreenshots-get_to_many_relationship"],
  ["PATCH", "/v1/appScreenshotSets/{id}/relationships/appScreenshots", "appScreenshotSets-appScreenshots-replace_to_many_relationship"],
  ["POST", "/v1/appScreenshots", "appScreenshots-create_instance"],
  ["GET", "/v1/appScreenshots/{id}", "appScreenshots-get_instance"],
  ["PATCH", "/v1/appScreenshots/{id}", "appScreenshots-update_instance"],
  ["DELETE", "/v1/appScreenshots/{id}", "appScreenshots-delete_instance"],
  ["POST", "/v1/appStoreReviewAttachments", "appStoreReviewAttachments-create_instance"],
  ["GET", "/v1/appStoreReviewAttachments/{id}", "appStoreReviewAttachments-get_instance"],
  ["PATCH", "/v1/appStoreReviewAttachments/{id}", "appStoreReviewAttachments-update_instance"],
  ["DELETE", "/v1/appStoreReviewAttachments/{id}", "appStoreReviewAttachments-delete_instance"],
  ["POST", "/v1/appStoreReviewDetails", "appStoreReviewDetails-create_instance"],
  ["GET", "/v1/appStoreReviewDetails/{id}", "appStoreReviewDetails-get_instance"],
  ["PATCH", "/v1/appStoreReviewDetails/{id}", "appStoreReviewDetails-update_instance"],
  ["GET", "/v1/appStoreReviewDetails/{id}/appStoreReviewAttachments", "appStoreReviewDetails-appStoreReviewAttachments-get_to_many_related"],
  ["POST", "/v1/appStoreVersionLocalizations", "appStoreVersionLocalizations-create_instance"],
  ["GET", "/v1/appStoreVersionLocalizations/{id}", "appStoreVersionLocalizations-get_instance"],
  ["PATCH", "/v1/appStoreVersionLocalizations/{id}", "appStoreVersionLocalizations-update_instance"],
  ["DELETE", "/v1/appStoreVersionLocalizations/{id}", "appStoreVersionLocalizations-delete_instance"],
  ["GET", "/v1/appStoreVersionLocalizations/{id}/appPreviewSets", "appStoreVersionLocalizations-appPreviewSets-get_to_many_related"],
  ["GET", "/v1/appStoreVersionLocalizations/{id}/appScreenshotSets", "appStoreVersionLocalizations-appScreenshotSets-get_to_many_related"],
  ["POST", "/v1/appStoreVersionPhasedReleases", "appStoreVersionPhasedReleases-create_instance"],
  ["PATCH", "/v1/appStoreVersionPhasedReleases/{id}", "appStoreVersionPhasedReleases-update_instance"],
  ["DELETE", "/v1/appStoreVersionPhasedReleases/{id}", "appStoreVersionPhasedReleases-delete_instance"],
  ["POST", "/v1/appStoreVersionSubmissions", "appStoreVersionSubmissions-create_instance"],
  ["DELETE", "/v1/appStoreVersionSubmissions/{id}", "appStoreVersionSubmissions-delete_instance"],
  ["POST", "/v1/appStoreVersions", "appStoreVersions-create_instance"],
  ["GET", "/v1/appStoreVersions/{id}", "appStoreVersions-get_instance"],
  ["PATCH", "/v1/appStoreVersions/{id}", "appStoreVersions-update_instance"],
  ["DELETE", "/v1/appStoreVersions/{id}", "appStoreVersions-delete_instance"],
  ["GET", "/v1/appStoreVersions/{id}/ageRatingDeclaration", "appStoreVersions-ageRatingDeclaration-get_to_one_related"],
  ["GET", "/v1/appStoreVersions/{id}/appStoreReviewDetail", "appStoreVersions-appStoreReviewDetail-get_to_one_related"],
  ["GET", "/v1/appStoreVersions/{id}/appStoreVersionLocalizations", "appStoreVersions-appStoreVersionLocalizations-get_to_many_related"],
  ["GET", "/v1/appStoreVersions/{id}/appStoreVersionPhasedRelease", "appStoreVersions-appStoreVersionPhasedRelease-get_to_one_related"],
  ["GET", "/v1/appStoreVersions/{id}/appStoreVersionSubmission", "appStoreVersions-appStoreVersionSubmission-get_to_one_related"],
  ["GET", "/v1/appStoreVersions/{id}/build", "appStoreVersions-build-get_to_one_related"],
  ["GET", "/v1/appStoreVersions/{id}/idfaDeclaration", "appStoreVersions-idfaDeclaration-get_to_one_related"],
  ["GET", "/v1/appStoreVersions/{id}/relationships/build", "appStoreVersions-build-get_to_one_relationship"],
  ["PATCH", "/v1/appStoreVersions/{id}/relationships/build", "appStoreVersions-build-update_to_one_relationship"],
  ["GET", "/v1/appStoreVersions/{id}/routingAppCoverage", "appStoreVersions-routingAppCoverage-get_to_one_related"],
  ["GET", "/v1/apps", "apps-get_collection"],
  ["GET", "/v1/apps/{id}", "apps-get_instance"],
  ["PATCH", "/v1/apps/{id}", "apps-update_instance"],
  ["GET", "/v1/apps/{id}/appInfos", "apps-appInfos-get_to_many_related"],
  ["GET", "/v1/apps/{id}/appStoreVersions", "apps-appStoreVersions-get_to_many_related"],
  ["GET", "/v1/apps/{id}/availableTerritories", "apps-availableTerritories-get_to_many_related"],
  ["GET", "/v1/apps/{id}/betaAppLocalizations", "apps-betaAppLocalizations-get_to_many_related"],
  ["GET", "/v1/apps/{id}/betaAppReviewDetail", "apps-betaAppReviewDetail-get_to_one_related"],
  ["GET", "/v1/apps/{id}/betaGroups", "apps-betaGroups-get_to_many_related"],
  ["GET", "/v1/apps/{id}/betaLicenseAgreement", "apps-betaLicenseAgreement-get_to_one_related"],
  ["GET", "/v1/apps/{id}/builds", "apps-builds-get_to_many_related"],
  ["GET", "/v1/apps/{id}/endUserLicenseAgreement", "apps-endUserLicenseAgreement-get_to_one_related"],
  ["GET", "/v1/apps/{id}/gameCenterEnabledVersions", "apps-gameCenterEnabledVersions-get_to_many_related"],
  ["GET", "/v1/apps/{id}/inAppPurchases", "apps-inAppPurchases-get_to_many_related"],
  ["GET", "/v1/apps/{id}/perfPowerMetrics", "apps-perfPowerMetrics-get_to_many_related"],
  ["GET", "/v1/apps/{id}/preOrder", "apps-preOrder-get_to_one_related"],
  ["GET", "/v1/apps/{id}/preReleaseVersions", "apps-preReleaseVersions-get_to_many_related"],
  ["GET", "/v1/apps/{id}/prices", "apps-prices-get_to_many_related"],
  ["DELETE", "/v1/apps/{id}/relationships/betaTesters", "apps-betaTesters-delete_to_many_relationship"],
  ["GET", "/v1/betaAppLocalizations", "betaAppLocalizations-get_collection"],
  ["POST", "/v1/betaAppLocalizations", "betaAppLocalizations-create_instance"],
  ["GET", "/v1/betaAppLocalizations/{id}", "betaAppLocalizations-get_instance"],
  ["PATCH", "/v1/betaAppLocalizations/{id}", "betaAppLocalizations-update_instance"],
  ["DELETE", "/v1/betaAppLocalizations/{id}", "betaAppLocalizations-delete_instance"],
  ["GET", "/v1/betaAppLocalizations/{id}/app", "betaAppLocalizations-app-get_to_one_related"],
  ["GET", "/v1/betaAppReviewDetails", "betaAppReviewDetails-get_collection"],
  ["GET", "/v1/betaAppReviewDetails/{id}", "betaAppReviewDetails-get_instance"],
  ["PATCH", "/v1/betaAppReviewDetails/{id}", "betaAppReviewDetails-update_instance"],
  ["GET", "/v1/betaAppReviewDetails/{id}/app", "betaAppReviewDetails-app-get_to_one_related"],
  ["GET", "/v1/betaAppReviewSubmissions", "betaAppReviewSubmissions-get_collection"],
  ["POST", "/v1/betaAppReviewSubmissions", "betaAppReviewSubmissions-create_instance"],
  ["GET", "/v1/betaAppReviewSubmissions/{id}", "betaAppReviewSubmissions-get_instance"],
  ["GET", "/v1/betaAppReviewSubmissions/{id}/build", "betaAppReviewSubmissions-build-get_to_one_related"],
  ["GET", "/v1/betaBuildLocalizations", "betaBuildLocalizations-get_collection"],
  ["POST", "/v1/betaBuildLocalizations", "betaBuildLocalizations-create_instance"],
  ["GET", "/v1/betaBuildLocalizations/{id}", "betaBuildLocalizations-get_instance"],
  ["PATCH", "/v1/betaBuildLocalizations/{id}", "betaBuildLocalizations-update_instance"],
  ["DELETE", "/v1/betaBuildLocalizations/{id}", "betaBuildLocalizations-delete_instance"],
  ["GET", "/v1/betaBuildLocalizations/{id}/build", "betaBuildLocalizations-build-get_to_one_related"],
  ["GET", "/v1/betaGroups", "betaGroups-get_collection"],
  ["POST", "/v1/betaGroups", "betaGroups-create_instance"],
  ["GET", "/v1/betaGroups/{id}", "betaGroups-get_instance"],
  ["PATCH", "/v1/betaGroups/{id}", "betaGroups-update_instance"],
  ["DELETE", "/v1/betaGroups/{id}", "betaGroups-delete_instance"],
  ["GET", "/v1/betaGroups/{id}/app", "betaGroups-app-get_to_one_related"],
  ["GET", "/v1/betaGroups/{id}/betaTesters", "betaGroups-betaTesters-get_to_many_related"],
  ["GET", "/v1/betaGroups/{id}/builds", "betaGroups-builds-get_to_many_related"],
  ["GET", "/v1/betaGroups/{id}/relationships/betaTesters", "betaGroups-betaTesters-get_to_many_relationship"],
  ["POST", "/v1/betaGroups/{id}/relationships/betaTesters", "betaGroups-betaTesters-create_to_many_relationship"],
  ["DELETE", "/v1/betaGroups/{id}/relationships/betaTesters", "betaGroups-betaTesters-delete_to_many_relationship"],
  ["GET", "/v1/betaGroups/{id}/relationships/builds", "betaGroups-builds-get_to_many_relationship"],
  ["POST", "/v1/betaGroups/{id}/relationships/builds", "betaGroups-builds-create_to_many_relationship"],
  ["DELETE", "/v1/betaGroups/{id}/relationships/builds", "betaGroups-builds-delete_to_many_relationship"],
  ["GET", "/v1/betaLicenseAgreements", "betaLicenseAgreements-get_collection"],
  ["GET", "/v1/betaLicenseAgreements/{id}", "betaLicenseAgreements-get_instance"],
  ["PATCH", "/v1/betaLicenseAgreements/{id}", "betaLicenseAgreements-update_instance"],
  ["GET", "/v1/betaLicenseAgreements/{id}/app", "betaLicenseAgreements-app-get_to_one_related"],
  ["POST", "/v1/betaTesterInvitations", "betaTesterInvitations-create_instance"],
  ["GET", "/v1/betaTesters", "betaTesters-get_collection"],
  ["POST", "/v1/betaTesters", "betaTesters-create_instance"],
  ["GET", "/v1/betaTesters/{id}", "betaTesters-get_instance"],
  ["DELETE", "/v1/betaTesters/{id}", "betaTesters-delete_instance"],
  ["GET", "/v1/betaTesters/{id}/apps", "betaTesters-apps-get_to_many_related"],
  ["GET", "/v1/betaTesters/{id}/betaGroups", "betaTesters-betaGroups-get_to_many_related"],
  ["GET", "/v1/betaTesters/{id}/builds", "betaTesters-builds-get_to_many_related"],
  ["GET", "/v1/betaTesters/{id}/relationships/apps", "betaTesters-apps-get_to_many_relationship"],
  ["DELETE", "/v1/betaTesters/{id}/relationships/apps", "betaTesters-apps-delete_to_many_relationship"],
  ["GET", "/v1/betaTesters/{id}/relationships/betaGroups", "betaTesters-betaGroups-get_to_many_relationship"],
  ["POST", "/v1/betaTesters/{id}/relationships/betaGroups", "betaTesters-betaGroups-create_to_many_relationship"],
  ["DELETE", "/v1/betaTesters/{id}/relationships/betaGroups", "betaTesters-betaGroups-delete_to_many_relationship"],
  ["GET", "/v1/betaTesters/{id}/relationships/builds", "betaTesters-builds-get_to_many_relationship"],
  ["POST", "/v1/betaTesters/{id}/relationships/builds", "betaTesters-builds-create_to_many_relationship"],
  ["DELETE", "/v1/betaTesters/{id}/relationships/builds", "betaTesters-builds-delete_to_many_relationship"],
  ["GET", "/v1/buildBetaDetails", "buildBetaDetails-get_collection"],
  ["GET", "/v1/buildBetaDetails/{id}", "buildBetaDetails-get_instance"],
  ["PATCH", "/v1/buildBetaDetails/{id}", "buildBetaDetails-update_instance"],
  ["GET", "/v1/buildBetaDetails/{id}/build", "buildBetaDetails-build-get_to_one_related"],
  ["POST", "/v1/buildBetaNotifications", "buildBetaNotifications-create_instance"],
  ["GET", "/v1/builds", "builds-get_collection"],
  ["GET", "/v1/builds/{id}", "builds-get_instance"],
  ["PATCH", "/v1/builds/{id}", "builds-update_instance"],
  ["GET", "/v1/builds/{id}/app", "builds-app-get_to_one_related"],
  ["GET", "/v1/builds/{id}/appEncryptionDeclaration", "builds-appEncryptionDeclaration-get_to_one_related"],
  ["GET", "/v1/builds/{id}/appStoreVersion", "builds-appStoreVersion-get_to_one_related"],
  ["GET", "/v1/builds/{id}/betaAppReviewSubmission", "builds-betaAppReviewSubmission-get_to_one_related"],
  ["GET", "/v1/builds/{id}/betaBuildLocalizations", "builds-betaBuildLocalizations-get_to_many_related"],
  ["GET", "/v1/builds/{id}/buildBetaDetail", "builds-buildBetaDetail-get_to_one_related"],
  ["GET", "/v1/builds/{id}/diagnosticSignatures", "builds-diagnosticSignatures-get_to_many_related"],
  ["GET", "/v1/builds/{id}/icons", "builds-icons-get_to_many_related"],
  ["GET", "/v1/builds/{id}/individualTesters", "builds-individualTesters-get_to_many_related"],
  ["GET", "/v1/builds/{id}/perfPowerMetrics", "builds-perfPowerMetrics-get_to_many_related"],
  ["GET", "/v1/builds/{id}/preReleaseVersion", "builds-preReleaseVersion-get_to_one_related"],
  ["GET", "/v1/builds/{id}/relationships/appEncryptionDeclaration", "builds-appEncryptionDeclaration-get_to_one_relationship"],
  ["PATCH", "/v1/builds/{id}/relationships/appEncryptionDeclaration", "builds-appEncryptionDeclaration-update_to_one_relationship"],
  ["POST", "/v1/builds/{id}/relationships/betaGroups", "builds-betaGroups-create_to_many_relationship"],
  ["DELETE", "/v1/builds/{id}/relationships/betaGroups", "builds-betaGroups-delete_to_many_relationship"],
  ["GET", "/v1/builds/{id}/relationships/individualTesters", "builds-individualTesters-get_to_many_relationship"],
  ["POST", "/v1/builds/{id}/relationships/individualTesters", "builds-individualTesters-create_to_many_relationship"],
  ["DELETE", "/v1/builds/{id}/relationships/individualTesters", "builds-individualTesters-delete_to_many_relationship"],
  ["POST", "/v1/bundleIdCapabilities", "bundleIdCapabilities-create_instance"],
  ["PATCH", "/v1/bundleIdCapabilities/{id}", "bundleIdCapabilities-update_instance"],
  ["DELETE", "/v1/bundleIdCapabilities/{id}", "bundleIdCapabilities-delete_instance"],
  ["GET", "/v1/bundleIds", "bundleIds-get_collection"],
  ["POST", "/v1/bundleIds", "bundleIds-create_instance"],
  ["GET", "/v1/bundleIds/{id}", "bundleIds-get_instance"],
  ["PATCH", "/v1/bundleIds/{id}", "bundleIds-update_instance"],
  ["DELETE", "/v1/bundleIds/{id}", "bundleIds-delete_instance"],
  ["GET", "/v1/bundleIds/{id}/app", "bundleIds-app-get_to_one_related"],
  ["GET", "/v1/bundleIds/{id}/bundleIdCapabilities", "bundleIds-bundleIdCapabilities-get_to_many_related"],
  ["GET", "/v1/bundleIds/{id}/profiles", "bundleIds-profiles-get_to_many_related"],
  ["GET", "/v1/certificates", "certificates-get_collection"],
  ["POST", "/v1/certificates", "certificates-create_instance"],
  ["GET", "/v1/certificates/{id}", "certificates-get_instance"],
  ["DELETE", "/v1/certificates/{id}", "certificates-delete_instance"],
  ["GET", "/v1/devices", "devices-get_collection"],
  ["POST", "/v1/devices", "devices-create_instance"],
  ["GET", "/v1/devices/{id}", "devices-get_instance"],
  ["PATCH", "/v1/devices/{id}", "devices-update_instance"],
  ["GET", "/v1/diagnosticSignatures/{id}/logs", "diagnosticSignatures-logs-get_to_many_related"],
  ["POST", "/v1/endUserLicenseAgreements", "endUserLicenseAgreements-create_instance"],
  ["GET", "/v1/endUserLicenseAgreements/{id}", "endUserLicenseAgreements-get_instance"],
  ["PATCH", "/v1/endUserLicenseAgreements/{id}", "endUserLicenseAgreements-update_instance"],
  ["DELETE", "/v1/endUserLicenseAgreements/{id}", "endUserLicenseAgreements-delete_instance"],
  ["GET", "/v1/endUserLicenseAgreements/{id}/territories", "endUserLicenseAgreements-territories-get_to_many_related"],
  ["GET", "/v1/financeReports", "financeReports-get_collection"],
  ["GET", "/v1/gameCenterEnabledVersions/{id}/compatibleVersions", "gameCenterEnabledVersions-compatibleVersions-get_to_many_related"],
  ["GET", "/v1/gameCenterEnabledVersions/{id}/relationships/compatibleVersions", "gameCenterEnabledVersions-compatibleVersions-get_to_many_relationship"],
  ["POST", "/v1/gameCenterEnabledVersions/{id}/relationships/compatibleVersions", "gameCenterEnabledVersions-compatibleVersions-create_to_many_relationship"],
  ["PATCH", "/v1/gameCenterEnabledVersions/{id}/relationships/compatibleVersions", "gameCenterEnabledVersions-compatibleVersions-replace_to_many_relationship"],
  ["DELETE", "/v1/gameCenterEnabledVersions/{id}/relationships/compatibleVersions", "gameCenterEnabledVersions-compatibleVersions-delete_to_many_relationship"],
  ["POST", "/v1/idfaDeclarations", "idfaDeclarations-create_instance"],
  ["PATCH", "/v1/idfaDeclarations/{id}", "idfaDeclarations-update_instance"],
  ["DELETE", "/v1/idfaDeclarations/{id}", "idfaDeclarations-delete_instance"],
  ["GET", "/v1/inAppPurchases/{id}", "inAppPurchases-get_instance"],
  ["GET", "/v1/preReleaseVersions", "preReleaseVersions-get_collection"],
  ["GET", "/v1/preReleaseVersions/{id}", "preReleaseVersions-get_instance"],
  ["GET", "/v1/preReleaseVersions/{id}/app", "preReleaseVersions-app-get_to_one_related"],
  ["GET", "/v1/preReleaseVersions/{id}/builds", "preReleaseVersions-builds-get_to_many_related"],
  ["GET", "/v1/profiles", "profiles-get_collection"],
  ["POST", "/v1/profiles", "profiles-create_instance"],
  ["GET", "/v1/profiles/{id}", "profiles-get_instance"],
  ["DELETE", "/v1/profiles/{id}", "profiles-delete_instance"],
  ["GET", "/v1/profiles/{id}/bundleId", "profiles-bundleId-get_to_one_related"],
  ["GET", "/v1/profiles/{id}/certificates", "profiles-certificates-get_to_many_related"],
  ["GET", "/v1/profiles/{id}/devices", "profiles-devices-get_to_many_related"],
  ["POST", "/v1/routingAppCoverages", "routingAppCoverages-create_instance"],
  ["GET", "/v1/routingAppCoverages/{id}", "routingAppCoverages-get_instance"],
  ["PATCH", "/v1/routingAppCoverages/{id}", "routingAppCoverages-update_instance"],
  ["DELETE", "/v1/routingAppCoverages/{id}", "routingAppCoverages-delete_instance"],
  ["GET", "/v1/salesReports", "salesReports-get_collection"],
  ["GET", "/v1/territories", "territories-get_collection"],
  ["GET", "/v1/userInvitations", "userInvitations-get_collection"],
  ["POST", "/v1/userInvitations", "userInvitations-create_instance"],
  ["GET", "/v1/userInvitations/{id}", "userInvitations-get_instance"],
  ["DELETE", "/v1/userInvitations/{id}", "userInvitations-delete_instance"],
  ["GET", "/v1/userInvitations/{id}/visibleApps", "userInvitations-visibleApps-get_to_many_related"],
  ["GET", "/v1/users", "users-get_collection"],
  ["GET", "/v1/users/{id}", "users-get_instance"],
  ["PATCH", "/v1/users/{id}", "users-update_instance"],
  ["DELETE", "/v1/users/{id}", "users-delete_instance"],
  ["GET", "/v1/users/{id}/relationships/visibleApps", "users-visibleApps-get_to_many_relationship"],
  ["POST", "/v1/users/{id}/relationships/visibleApps", "users-visibleApps-create_to_many_relationship"],
  ["PATCH", "/v1/users/{id}/relationships/visibleApps", "users-visibleApps-replace_to_many_relationship"],
  ["DELETE", "/v1/users/{id}/relationships/visibleApps", "users-visibleApps-delete_to_many_relationship"],
  ["GET", "/v1/users/{id}/visibleApps", "users-visibleApps-get_to_many_related"],
];

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ENDPOINT_ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Index of {@link SDK_ENDPOINTS} by OpenAPI `operationId`. */
export const ENDPOINTS_BY_OPERATION_ID: ReadonlyMap<string, SdkEndpoint> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);
