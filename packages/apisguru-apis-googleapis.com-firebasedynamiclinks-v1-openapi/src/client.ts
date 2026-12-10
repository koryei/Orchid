/**
 * Zero-dependency TypeScript SDK for the Firebase Dynamic Links API (v1).
 *
 * Pure Web Standards only (`fetch`, `URL`, `Headers`, `AbortController`), so it runs
 * unchanged in browsers, Bun, Deno and Node 18+.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** Query parameters shared by every v1 operation of the Google API surface. */
export interface CommonParams {
  readonly xgafv?: "1" | "2";
  readonly accessToken?: string;
  readonly alt?: "json" | "media" | "proto";
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauthToken?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly uploadProtocol?: string;
  readonly uploadType?: string;
}

export type QueryValue = string | number | boolean | undefined | null;
export type QueryParams = { readonly [key: string]: QueryValue };

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly apiKey?: string;
  readonly accessToken?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

export interface GooglePlayAnalytics {
  readonly gclid?: string;
  readonly utmCampaign?: string;
  readonly utmContent?: string;
  readonly utmMedium?: string;
  readonly utmSource?: string;
  readonly utmTerm?: string;
}

export interface ITunesConnectAnalytics {
  readonly at?: string;
  readonly ct?: string;
  readonly mt?: string;
  readonly pt?: string;
}

export interface AnalyticsInfo {
  readonly googlePlayAnalytics?: GooglePlayAnalytics;
  readonly itunesConnectAnalytics?: ITunesConnectAnalytics;
}

export interface AndroidInfo {
  readonly androidFallbackLink?: string;
  readonly androidLink?: string;
  readonly androidMinPackageVersionCode?: string;
  readonly androidPackageName?: string;
}

export interface DesktopInfo {
  readonly desktopFallbackLink?: string;
}

export interface IosInfo {
  readonly iosAppStoreId?: string;
  readonly iosBundleId?: string;
  readonly iosCustomScheme?: string;
  readonly iosFallbackLink?: string;
  readonly iosIpadBundleId?: string;
  readonly iosIpadFallbackLink?: string;
  readonly iosMinimumVersion?: string;
}

export interface NavigationInfo {
  readonly enableForcedRedirect?: boolean;
}

export interface SocialMetaTagInfo {
  readonly socialDescription?: string;
  readonly socialImageLink?: string;
  readonly socialTitle?: string;
}

export interface DynamicLinkInfo {
  readonly analyticsInfo?: AnalyticsInfo;
  readonly androidInfo?: AndroidInfo;
  readonly desktopInfo?: DesktopInfo;
  readonly domainUriPrefix?: string;
  readonly dynamicLinkDomain?: string;
  readonly iosInfo?: IosInfo;
  readonly link?: string;
  readonly navigationInfo?: NavigationInfo;
  readonly socialMetaTagInfo?: SocialMetaTagInfo;
}

export type SuffixOption = "OPTION_UNSPECIFIED" | "UNGUESSABLE" | "SHORT" | "CUSTOM";

export interface Suffix {
  readonly customSuffix?: string;
  readonly option?: SuffixOption;
}

export interface CreateManagedShortLinkRequest {
  readonly dynamicLinkInfo?: DynamicLinkInfo;
  readonly longDynamicLink?: string;
  readonly name?: string;
  readonly sdkVersion?: string;
  readonly suffix?: Suffix;
}

export interface CreateShortDynamicLinkRequest {
  readonly dynamicLinkInfo?: DynamicLinkInfo;
  readonly longDynamicLink?: string;
  readonly sdkVersion?: string;
  readonly suffix?: Suffix;
}

export type WarningCode =
  | "CODE_UNSPECIFIED"
  | "NOT_IN_PROJECT_ANDROID_PACKAGE_NAME"
  | "NOT_INTEGER_ANDROID_PACKAGE_MIN_VERSION"
  | "UNNECESSARY_ANDROID_PACKAGE_MIN_VERSION"
  | "NOT_URI_ANDROID_LINK"
  | "UNNECESSARY_ANDROID_LINK"
  | "NOT_URI_ANDROID_FALLBACK_LINK"
  | "BAD_URI_SCHEME_ANDROID_FALLBACK_LINK"
  | "NOT_IN_PROJECT_IOS_BUNDLE_ID"
  | "NOT_IN_PROJECT_IPAD_BUNDLE_ID"
  | "UNNECESSARY_IOS_URL_SCHEME"
  | "NOT_NUMERIC_IOS_APP_STORE_ID"
  | "UNNECESSARY_IOS_APP_STORE_ID"
  | "NOT_URI_IOS_FALLBACK_LINK"
  | "BAD_URI_SCHEME_IOS_FALLBACK_LINK"
  | "NOT_URI_IPAD_FALLBACK_LINK"
  | "BAD_URI_SCHEME_IPAD_FALLBACK_LINK"
  | "BAD_DEBUG_PARAM"
  | "BAD_AD_PARAM"
  | "DEPRECATED_PARAM"
  | "UNRECOGNIZED_PARAM"
  | "TOO_LONG_PARAM"
  | "NOT_URI_SOCIAL_IMAGE_LINK"
  | "BAD_URI_SCHEME_SOCIAL_IMAGE_LINK"
  | "NOT_URI_SOCIAL_URL"
  | "BAD_URI_SCHEME_SOCIAL_URL"
  | "LINK_LENGTH_TOO_LONG"
  | "LINK_WITH_FRAGMENTS"
  | "NOT_MATCHING_IOS_BUNDLE_ID_AND_STORE_ID";

export interface DynamicLinkWarning {
  readonly warningCode?: WarningCode;
  readonly warningDocumentLink?: string;
  readonly warningMessage?: string;
}

export interface ManagedShortLink {
  readonly creationTime?: string;
  readonly flaggedAttribute?: Array<"UNSPECIFIED_ATTRIBUTE" | "SPAM">;
  readonly info?: DynamicLinkInfo;
  readonly link?: string;
  readonly linkName?: string;
  readonly visibility?: "UNSPECIFIED_VISIBILITY" | "UNARCHIVED" | "ARCHIVED" | "NEVER_SHOWN";
}

export interface CreateManagedShortLinkResponse {
  readonly managedShortLink?: ManagedShortLink;
  readonly previewLink?: string;
  readonly warning?: DynamicLinkWarning[];
}

export interface CreateShortDynamicLinkResponse {
  readonly previewLink?: string;
  readonly shortLink?: string;
  readonly warning?: DynamicLinkWarning[];
}

export interface DeviceInfo {
  readonly deviceModelName?: string;
  readonly languageCode?: string;
  readonly languageCodeFromWebview?: string;
  readonly languageCodeRaw?: string;
  readonly screenResolutionHeight?: string;
  readonly screenResolutionWidth?: string;
  readonly timezone?: string;
}

export interface GetIosPostInstallAttributionRequest {
  readonly appInstallationTime?: string;
  readonly bundleId?: string;
  readonly device?: DeviceInfo;
  readonly iosVersion?: string;
  readonly retrievalMethod?:
    | "UNKNOWN_PAYLOAD_RETRIEVAL_METHOD"
    | "IMPLICIT_WEAK_MATCH"
    | "EXPLICIT_WEAK_MATCH"
    | "EXPLICIT_STRONG_AFTER_WEAK_MATCH";
  readonly sdkVersion?: string;
  readonly uniqueMatchLinkToCheck?: string;
  readonly visualStyle?: "UNKNOWN_VISUAL_STYLE" | "DEFAULT_STYLE" | "CUSTOM_STYLE";
}

export interface GetIosPostInstallAttributionResponse {
  readonly appMinimumVersion?: string;
  readonly attributionConfidence?: "UNKNOWN_ATTRIBUTION_CONFIDENCE" | "WEAK" | "DEFAULT" | "UNIQUE";
  readonly deepLink?: string;
  readonly externalBrowserDestinationLink?: string;
  readonly fallbackLink?: string;
  readonly invitationId?: string;
  readonly isStrongMatchExecutable?: boolean;
  readonly matchMessage?: string;
  readonly requestIpVersion?: "UNKNOWN_IP_VERSION" | "IP_V4" | "IP_V6";
  readonly requestedLink?: string;
  readonly resolvedLink?: string;
  readonly utmCampaign?: string;
  readonly utmContent?: string;
  readonly utmMedium?: string;
  readonly utmSource?: string;
  readonly utmTerm?: string;
}

export interface GetIosReopenAttributionRequest {
  readonly bundleId?: string;
  readonly requestedLink?: string;
  readonly sdkVersion?: string;
}

export interface GetIosReopenAttributionResponse {
  readonly deepLink?: string;
  readonly invitationId?: string;
  readonly iosMinAppVersion?: string;
  readonly resolvedLink?: string;
  readonly utmCampaign?: string;
  readonly utmContent?: string;
  readonly utmMedium?: string;
  readonly utmSource?: string;
  readonly utmTerm?: string;
}

export interface DynamicLinkEventStat {
  readonly count?: string;
  readonly event?:
    | "DYNAMIC_LINK_EVENT_UNSPECIFIED"
    | "CLICK"
    | "REDIRECT"
    | "APP_INSTALL"
    | "APP_FIRST_OPEN"
    | "APP_RE_OPEN";
  readonly platform?: "DYNAMIC_LINK_PLATFORM_UNSPECIFIED" | "ANDROID" | "IOS" | "DESKTOP" | "OTHER";
}

export interface DynamicLinkStats {
  readonly linkEventStats?: DynamicLinkEventStat[];
}

export interface LinkStatsQuery {
  readonly durationDays?: string;
  readonly sdkVersion?: string;
}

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

const DEFAULT_BASE_URL = "https://firebasedynamiclinks.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) throw new Error(`Unsafe characters in header ${name}`);
  return value;
}

function encodePathSegment(value: string): string {
  if (value.length === 0) throw new Error("Empty path parameter");
  if (UNSAFE_CHARS.test(value)) throw new Error("Unsafe characters in path parameter");
  if (value.split(/[\\/]/).some((segment) => segment === "..")) {
    throw new Error("Path traversal is not allowed");
  }
  return encodeURIComponent(value);
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function commonQuery(params?: CommonParams): QueryParams {
  if (!params) return {};
  return {
    "$.xgafv": params.xgafv,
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

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: { readonly [key: string]: string },
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodePathSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) throw new Error("Resolved URL escaped the configured origin");
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1/installAttribution", operationId: "firebasedynamiclinks.installAttribution" },
  {
    method: "POST",
    path: "/v1/managedShortLinks:create",
    operationId: "firebasedynamiclinks.managedShortLinks.create",
  },
  { method: "POST", path: "/v1/reopenAttribution", operationId: "firebasedynamiclinks.reopenAttribution" },
  { method: "POST", path: "/v1/shortLinks", operationId: "firebasedynamiclinks.shortLinks.create" },
  { method: "GET", path: "/v1/{dynamicLink}/linkStats", operationId: "firebasedynamiclinks.getLinkStats" },
];

export class FirebaseDynamicLinksClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.apiKey) headers["X-Goog-Api-Key"] = assertSafeHeader("X-Goog-Api-Key", config.apiKey);
    if (config.accessToken) {
      headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.accessToken)}`;
    }
    this.defaultHeaders = headers;
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<unknown> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, options?.query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      let body: string | undefined;
      if (options?.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), { method, headers, body, signal: controller.signal });
        const text = await response.text();
        if (response.ok) return parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(`Dynamic Links request failed with status ${response.status}`, response.status, parseBody(text));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  private async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<T> {
    const payload = await this.send(method, pathTemplate, pathParams, options);
    return payload as T;
  }

  installAttribution(
    request: GetIosPostInstallAttributionRequest,
    params?: CommonParams
  ): Promise<GetIosPostInstallAttributionResponse> {
    return this.request<GetIosPostInstallAttributionResponse>("POST", "/v1/installAttribution", undefined, {
      query: commonQuery(params),
      body: request,
    });
  }

  createManagedShortLink(
    request: CreateManagedShortLinkRequest,
    params?: CommonParams
  ): Promise<CreateManagedShortLinkResponse> {
    return this.request<CreateManagedShortLinkResponse>("POST", "/v1/managedShortLinks:create", undefined, {
      query: commonQuery(params),
      body: request,
    });
  }

  reopenAttribution(
    request: GetIosReopenAttributionRequest,
    params?: CommonParams
  ): Promise<GetIosReopenAttributionResponse> {
    return this.request<GetIosReopenAttributionResponse>("POST", "/v1/reopenAttribution", undefined, {
      query: commonQuery(params),
      body: request,
    });
  }

  createShortLink(
    request: CreateShortDynamicLinkRequest,
    params?: CommonParams
  ): Promise<CreateShortDynamicLinkResponse> {
    return this.request<CreateShortDynamicLinkResponse>("POST", "/v1/shortLinks", undefined, {
      query: commonQuery(params),
      body: request,
    });
  }

  getLinkStats(dynamicLink: string, query?: LinkStatsQuery, params?: CommonParams): Promise<DynamicLinkStats> {
    return this.request<DynamicLinkStats>("GET", "/v1/{dynamicLink}/linkStats", { dynamicLink }, {
      query: {
        ...commonQuery(params),
        durationDays: query?.durationDays,
        sdkVersion: query?.sdkVersion,
      },
    });
  }
}

export function createClient(config: ClientConfig = {}): FirebaseDynamicLinksClient {
  return new FirebaseDynamicLinksClient(config);
}
