/**
 * Zero-dependency TypeScript SDK for the Google AdSense Host API (v4.1).
 *
 * Only Web Standards are used (`fetch`, `URL`, `Headers`, `AbortController`),
 * so the same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** Common Google API query parameters accepted by every endpoint. */
export interface CommonParams {
  alt?: "csv" | "json";
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  userIp?: string;
}

export interface Account {
  id?: string;
  kind?: string;
  name?: string;
  status?: string;
}

export interface Accounts {
  etag?: string;
  items?: Account[];
  kind?: string;
}

export interface AdClient {
  arcOptIn?: boolean;
  id?: string;
  kind?: string;
  productCode?: string;
  supportsReporting?: boolean;
}

export interface AdClients {
  etag?: string;
  items?: AdClient[];
  kind?: string;
  nextPageToken?: string;
}

export interface AdCode {
  adCode?: string;
  kind?: string;
}

export interface AdStyleColors {
  background?: string;
  border?: string;
  text?: string;
  title?: string;
  url?: string;
}

export interface AdStyleFont {
  family?: string;
  size?: string;
}

export interface AdStyle {
  colors?: AdStyleColors;
  corners?: string;
  font?: AdStyleFont;
  kind?: string;
}

export interface AdUnitBackupOption {
  color?: string;
  type?: string;
  url?: string;
}

export interface AdUnitContentAdsSettings {
  backupOption?: AdUnitBackupOption;
  size?: string;
  type?: string;
}

export interface AdUnitMobileContentAdsSettings {
  markupLanguage?: string;
  scriptingLanguage?: string;
  size?: string;
  type?: string;
}

export interface AdUnit {
  code?: string;
  contentAdsSettings?: AdUnitContentAdsSettings;
  customStyle?: AdStyle;
  id?: string;
  kind?: string;
  mobileContentAdsSettings?: AdUnitMobileContentAdsSettings;
  name?: string;
  status?: string;
}

export interface AdUnits {
  etag?: string;
  items?: AdUnit[];
  kind?: string;
  nextPageToken?: string;
}

export interface AssociationSession {
  accountId?: string;
  id?: string;
  kind?: string;
  productCodes?: string[];
  redirectUrl?: string;
  status?: string;
  userLocale?: string;
  websiteLocale?: string;
  websiteUrl?: string;
}

export interface CustomChannel {
  code?: string;
  id?: string;
  kind?: string;
  name?: string;
}

export interface CustomChannels {
  etag?: string;
  items?: CustomChannel[];
  kind?: string;
  nextPageToken?: string;
}

export interface ReportHeader {
  currency?: string;
  name?: string;
  type?: string;
}

export interface Report {
  averages?: string[];
  headers?: ReportHeader[];
  kind?: string;
  rows?: string[][];
  totalMatchedRows?: string;
  totals?: string[];
  warnings?: string[];
}

export interface UrlChannel {
  id?: string;
  kind?: string;
  urlPattern?: string;
}

export interface UrlChannels {
  etag?: string;
  items?: UrlChannel[];
  kind?: string;
  nextPageToken?: string;
}

export type ProductCode = "AFC" | "AFG" | "AFMC" | "AFS" | "AFV";

export interface AccountsListParams extends CommonParams {
  filterAdClientId: readonly string[];
}

export interface AccountsGetParams extends CommonParams {
  accountId: string;
}

export interface AccountsAdclientsListParams extends CommonParams {
  accountId: string;
  maxResults?: number;
  pageToken?: string;
}

export interface AccountsAdclientsGetParams extends CommonParams {
  accountId: string;
  adClientId: string;
}

export interface AccountsAdunitsListParams extends CommonParams {
  accountId: string;
  adClientId: string;
  includeInactive?: boolean;
  maxResults?: number;
  pageToken?: string;
}

export interface AccountsAdunitsPatchParams extends CommonParams {
  accountId: string;
  adClientId: string;
  adUnitId: string;
}

export interface AccountsAdunitsInsertParams extends CommonParams {
  accountId: string;
  adClientId: string;
}

export interface AccountsAdunitsUpdateParams extends CommonParams {
  accountId: string;
  adClientId: string;
}

export interface AccountsAdunitsDeleteParams extends CommonParams {
  accountId: string;
  adClientId: string;
  adUnitId: string;
}

export interface AccountsAdunitsGetParams extends CommonParams {
  accountId: string;
  adClientId: string;
  adUnitId: string;
}

export interface AccountsAdunitsGetAdCodeParams extends CommonParams {
  accountId: string;
  adClientId: string;
  adUnitId: string;
  hostCustomChannelId?: readonly string[];
}

export interface ReportParams extends CommonParams {
  startDate: string;
  endDate: string;
  dimension?: readonly string[];
  filter?: readonly string[];
  locale?: string;
  maxResults?: number;
  metric?: readonly string[];
  sort?: readonly string[];
  startIndex?: number;
}

export interface AccountsReportsGenerateParams extends ReportParams {
  accountId: string;
}

export type ReportsGenerateParams = ReportParams;

export interface AdclientsListParams extends CommonParams {
  maxResults?: number;
  pageToken?: string;
}

export interface AdclientsGetParams extends CommonParams {
  adClientId: string;
}

export interface CustomchannelsListParams extends CommonParams {
  adClientId: string;
  maxResults?: number;
  pageToken?: string;
}

export interface CustomchannelsPatchParams extends CommonParams {
  adClientId: string;
  customChannelId: string;
}

export interface CustomchannelsInsertParams extends CommonParams {
  adClientId: string;
}

export interface CustomchannelsUpdateParams extends CommonParams {
  adClientId: string;
}

export interface CustomchannelsDeleteParams extends CommonParams {
  adClientId: string;
  customChannelId: string;
}

export interface CustomchannelsGetParams extends CommonParams {
  adClientId: string;
  customChannelId: string;
}

export interface UrlchannelsListParams extends CommonParams {
  adClientId: string;
  maxResults?: number;
  pageToken?: string;
}

export interface UrlchannelsInsertParams extends CommonParams {
  adClientId: string;
}

export interface UrlchannelsDeleteParams extends CommonParams {
  adClientId: string;
  urlChannelId: string;
}

export interface AssociationsessionsStartParams extends CommonParams {
  productCode: readonly ProductCode[];
  websiteUrl: string;
  callbackUrl?: string;
  userLocale?: string;
  websiteLocale?: string;
}

export interface AssociationsessionsVerifyParams extends CommonParams {
  token: string;
}

export interface RequestOptions {
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly apiKey?: string;
  readonly token?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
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

const DEFAULT_BASE_URL = "https://www.googleapis.com/adsensehost/v4.1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;
const PATH_PARAM = /\{([^}]+)\}/g;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe characters in header ${name}`);
  }
  return value;
}

function encodePathSegment(value: string): string {
  if (
    value.length === 0 ||
    value.includes("..") ||
    value.includes("/") ||
    value.includes("\\") ||
    UNSAFE_CHARS.test(value)
  ) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function applyQuery(url: URL, query?: object): void {
  if (!query) return;
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      url.searchParams.set(key, String(value));
    } else if (Array.isArray(value)) {
      for (const item of value) url.searchParams.append(key, String(item));
    }
  }
}

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: { readonly [key: string]: string },
  query?: object
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(PATH_PARAM, (_match, rawKey: string) => {
    const value = pathParams?.[rawKey];
    if (value === undefined) throw new Error(`Missing path parameter: ${rawKey}`);
    return encodePathSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  applyQuery(url, query);
  return url;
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

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/accounts", operationId: "adsensehost.accounts.list" },
  { method: "GET", path: "/accounts/{accountId}", operationId: "adsensehost.accounts.get" },
  { method: "GET", path: "/accounts/{accountId}/adclients", operationId: "adsensehost.accounts.adclients.list" },
  { method: "GET", path: "/accounts/{accountId}/adclients/{adClientId}", operationId: "adsensehost.accounts.adclients.get" },
  { method: "GET", path: "/accounts/{accountId}/adclients/{adClientId}/adunits", operationId: "adsensehost.accounts.adunits.list" },
  { method: "PATCH", path: "/accounts/{accountId}/adclients/{adClientId}/adunits", operationId: "adsensehost.accounts.adunits.patch" },
  { method: "POST", path: "/accounts/{accountId}/adclients/{adClientId}/adunits", operationId: "adsensehost.accounts.adunits.insert" },
  { method: "PUT", path: "/accounts/{accountId}/adclients/{adClientId}/adunits", operationId: "adsensehost.accounts.adunits.update" },
  { method: "DELETE", path: "/accounts/{accountId}/adclients/{adClientId}/adunits/{adUnitId}", operationId: "adsensehost.accounts.adunits.delete" },
  { method: "GET", path: "/accounts/{accountId}/adclients/{adClientId}/adunits/{adUnitId}", operationId: "adsensehost.accounts.adunits.get" },
  { method: "GET", path: "/accounts/{accountId}/adclients/{adClientId}/adunits/{adUnitId}/adcode", operationId: "adsensehost.accounts.adunits.getAdCode" },
  { method: "GET", path: "/accounts/{accountId}/reports", operationId: "adsensehost.accounts.reports.generate" },
  { method: "GET", path: "/adclients", operationId: "adsensehost.adclients.list" },
  { method: "GET", path: "/adclients/{adClientId}", operationId: "adsensehost.adclients.get" },
  { method: "GET", path: "/adclients/{adClientId}/customchannels", operationId: "adsensehost.customchannels.list" },
  { method: "PATCH", path: "/adclients/{adClientId}/customchannels", operationId: "adsensehost.customchannels.patch" },
  { method: "POST", path: "/adclients/{adClientId}/customchannels", operationId: "adsensehost.customchannels.insert" },
  { method: "PUT", path: "/adclients/{adClientId}/customchannels", operationId: "adsensehost.customchannels.update" },
  { method: "DELETE", path: "/adclients/{adClientId}/customchannels/{customChannelId}", operationId: "adsensehost.customchannels.delete" },
  { method: "GET", path: "/adclients/{adClientId}/customchannels/{customChannelId}", operationId: "adsensehost.customchannels.get" },
  { method: "GET", path: "/adclients/{adClientId}/urlchannels", operationId: "adsensehost.urlchannels.list" },
  { method: "POST", path: "/adclients/{adClientId}/urlchannels", operationId: "adsensehost.urlchannels.insert" },
  { method: "DELETE", path: "/adclients/{adClientId}/urlchannels/{urlChannelId}", operationId: "adsensehost.urlchannels.delete" },
  { method: "GET", path: "/associationsessions/start", operationId: "adsensehost.associationsessions.start" },
  { method: "GET", path: "/associationsessions/verify", operationId: "adsensehost.associationsessions.verify" },
  { method: "GET", path: "/reports", operationId: "adsensehost.reports.generate" },
];

export class AdsenseHostClient {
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
    if (config.token) headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.token)}`;
    this.defaultHeaders = headers;
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    params?: object,
    body?: unknown,
    options?: RequestOptions
  ): Promise<unknown> {
    const entries = Object.entries(params ?? {});
    const pathParams: { [key: string]: string } = {};
    for (const match of pathTemplate.matchAll(PATH_PARAM)) {
      const name = match[1];
      if (name === undefined) continue;
      const found = entries.find(([key]) => key === name);
      const value = found?.[1];
      if (value === undefined || value === null || Array.isArray(value)) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      pathParams[name] = String(value);
    }
    const query: { [key: string]: unknown } = {};
    for (const [key, value] of entries) {
      if (key in pathParams) continue;
      if (value === undefined || value === null) continue;
      query[key] = value;
    }
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, query);

    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      let payload: string | undefined;
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) return parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(
          `AdSense Host request failed with status ${response.status}`,
          response.status,
          parseBody(text)
        );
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

  private async call<T>(
    method: HttpMethod,
    pathTemplate: string,
    params?: object,
    body?: unknown,
    options?: RequestOptions
  ): Promise<T> {
    return (await this.send(method, pathTemplate, params, body, options)) as T;
  }

  accountsList(params: AccountsListParams, options?: RequestOptions): Promise<Accounts> {
    return this.call<Accounts>("GET", "/accounts", params, undefined, options);
  }

  accountsGet(params: AccountsGetParams, options?: RequestOptions): Promise<Account> {
    return this.call<Account>("GET", "/accounts/{accountId}", params, undefined, options);
  }

  accountsAdclientsList(params: AccountsAdclientsListParams, options?: RequestOptions): Promise<AdClients> {
    return this.call<AdClients>("GET", "/accounts/{accountId}/adclients", params, undefined, options);
  }

  accountsAdclientsGet(params: AccountsAdclientsGetParams, options?: RequestOptions): Promise<AdClient> {
    return this.call<AdClient>("GET", "/accounts/{accountId}/adclients/{adClientId}", params, undefined, options);
  }

  accountsAdunitsList(params: AccountsAdunitsListParams, options?: RequestOptions): Promise<AdUnits> {
    return this.call<AdUnits>("GET", "/accounts/{accountId}/adclients/{adClientId}/adunits", params, undefined, options);
  }

  accountsAdunitsPatch(
    params: AccountsAdunitsPatchParams,
    body?: AdUnit,
    options?: RequestOptions
  ): Promise<AdUnit> {
    return this.call<AdUnit>("PATCH", "/accounts/{accountId}/adclients/{adClientId}/adunits", params, body, options);
  }

  accountsAdunitsInsert(
    params: AccountsAdunitsInsertParams,
    body?: AdUnit,
    options?: RequestOptions
  ): Promise<AdUnit> {
    return this.call<AdUnit>("POST", "/accounts/{accountId}/adclients/{adClientId}/adunits", params, body, options);
  }

  accountsAdunitsUpdate(
    params: AccountsAdunitsUpdateParams,
    body?: AdUnit,
    options?: RequestOptions
  ): Promise<AdUnit> {
    return this.call<AdUnit>("PUT", "/accounts/{accountId}/adclients/{adClientId}/adunits", params, body, options);
  }

  accountsAdunitsDelete(params: AccountsAdunitsDeleteParams, options?: RequestOptions): Promise<AdUnit> {
    return this.call<AdUnit>(
      "DELETE",
      "/accounts/{accountId}/adclients/{adClientId}/adunits/{adUnitId}",
      params,
      undefined,
      options
    );
  }

  accountsAdunitsGet(params: AccountsAdunitsGetParams, options?: RequestOptions): Promise<AdUnit> {
    return this.call<AdUnit>(
      "GET",
      "/accounts/{accountId}/adclients/{adClientId}/adunits/{adUnitId}",
      params,
      undefined,
      options
    );
  }

  accountsAdunitsGetAdCode(params: AccountsAdunitsGetAdCodeParams, options?: RequestOptions): Promise<AdCode> {
    return this.call<AdCode>(
      "GET",
      "/accounts/{accountId}/adclients/{adClientId}/adunits/{adUnitId}/adcode",
      params,
      undefined,
      options
    );
  }

  accountsReportsGenerate(params: AccountsReportsGenerateParams, options?: RequestOptions): Promise<Report> {
    return this.call<Report>("GET", "/accounts/{accountId}/reports", params, undefined, options);
  }

  adclientsList(params?: AdclientsListParams, options?: RequestOptions): Promise<AdClients> {
    return this.call<AdClients>("GET", "/adclients", params, undefined, options);
  }

  adclientsGet(params: AdclientsGetParams, options?: RequestOptions): Promise<AdClient> {
    return this.call<AdClient>("GET", "/adclients/{adClientId}", params, undefined, options);
  }

  customchannelsList(params: CustomchannelsListParams, options?: RequestOptions): Promise<CustomChannels> {
    return this.call<CustomChannels>("GET", "/adclients/{adClientId}/customchannels", params, undefined, options);
  }

  customchannelsPatch(
    params: CustomchannelsPatchParams,
    body?: CustomChannel,
    options?: RequestOptions
  ): Promise<CustomChannel> {
    return this.call<CustomChannel>("PATCH", "/adclients/{adClientId}/customchannels", params, body, options);
  }

  customchannelsInsert(
    params: CustomchannelsInsertParams,
    body?: CustomChannel,
    options?: RequestOptions
  ): Promise<CustomChannel> {
    return this.call<CustomChannel>("POST", "/adclients/{adClientId}/customchannels", params, body, options);
  }

  customchannelsUpdate(
    params: CustomchannelsUpdateParams,
    body?: CustomChannel,
    options?: RequestOptions
  ): Promise<CustomChannel> {
    return this.call<CustomChannel>("PUT", "/adclients/{adClientId}/customchannels", params, body, options);
  }

  customchannelsDelete(params: CustomchannelsDeleteParams, options?: RequestOptions): Promise<CustomChannel> {
    return this.call<CustomChannel>(
      "DELETE",
      "/adclients/{adClientId}/customchannels/{customChannelId}",
      params,
      undefined,
      options
    );
  }

  customchannelsGet(params: CustomchannelsGetParams, options?: RequestOptions): Promise<CustomChannel> {
    return this.call<CustomChannel>(
      "GET",
      "/adclients/{adClientId}/customchannels/{customChannelId}",
      params,
      undefined,
      options
    );
  }

  urlchannelsList(params: UrlchannelsListParams, options?: RequestOptions): Promise<UrlChannels> {
    return this.call<UrlChannels>("GET", "/adclients/{adClientId}/urlchannels", params, undefined, options);
  }

  urlchannelsInsert(
    params: UrlchannelsInsertParams,
    body?: UrlChannel,
    options?: RequestOptions
  ): Promise<UrlChannel> {
    return this.call<UrlChannel>("POST", "/adclients/{adClientId}/urlchannels", params, body, options);
  }

  urlchannelsDelete(params: UrlchannelsDeleteParams, options?: RequestOptions): Promise<UrlChannel> {
    return this.call<UrlChannel>(
      "DELETE",
      "/adclients/{adClientId}/urlchannels/{urlChannelId}",
      params,
      undefined,
      options
    );
  }

  associationsessionsStart(
    params: AssociationsessionsStartParams,
    options?: RequestOptions
  ): Promise<AssociationSession> {
    return this.call<AssociationSession>("GET", "/associationsessions/start", params, undefined, options);
  }

  associationsessionsVerify(
    params: AssociationsessionsVerifyParams,
    options?: RequestOptions
  ): Promise<AssociationSession> {
    return this.call<AssociationSession>("GET", "/associationsessions/verify", params, undefined, options);
  }

  reportsGenerate(params: ReportsGenerateParams, options?: RequestOptions): Promise<Report> {
    return this.call<Report>("GET", "/reports", params, undefined, options);
  }
}

export function createClient(config: ClientConfig = {}): AdsenseHostClient {
  return new AdsenseHostClient(config);
}

export interface BenchResult {
  readonly opsPerSec: number;
  readonly iterations: number;
}
