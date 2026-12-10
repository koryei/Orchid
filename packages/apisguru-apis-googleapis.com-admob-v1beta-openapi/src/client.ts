/**
 * Zero-dependency TypeScript SDK for the AdMob API (v1beta).
 *
 * Only Web Standards are used (`fetch`, `URL`, `Headers`, `AbortController`), so
 * the client runs unchanged in browsers, Bun, Deno and Node 18+.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** Parameters Google APIs accept on every method. */
export interface CommonParams {
  readonly "$.xgafv"?: "1" | "2";
  readonly access_token?: string;
  readonly alt?: "json" | "media" | "proto";
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauth_token?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly upload_protocol?: string;
  readonly uploadType?: string;
}

export interface PagingParams extends CommonParams {
  readonly pageSize?: number;
  readonly pageToken?: string;
}

export interface FilterParams extends PagingParams {
  readonly filter?: string;
}

export interface UpdateParams extends CommonParams {
  readonly updateMask?: string;
}

export interface Date {
  readonly day?: number;
  readonly month?: number;
  readonly year?: number;
}

export interface DateRange {
  readonly startDate?: Date;
  readonly endDate?: Date;
}

export interface PublisherAccount {
  readonly name?: string;
  readonly publisherId?: string;
  readonly currencyCode?: string;
  readonly reportingTimeZone?: string;
}

export interface ListPublisherAccountsResponse {
  readonly account?: PublisherAccount[];
  readonly nextPageToken?: string;
}

export interface AdSource {
  readonly name?: string;
  readonly adSourceId?: string;
  readonly title?: string;
}

export interface ListAdSourcesResponse {
  readonly adSources?: AdSource[];
  readonly nextPageToken?: string;
}

export interface AdUnitRewardSettings {
  readonly unitAmount?: string;
  readonly unitType?: string;
}

export interface AdUnit {
  readonly name?: string;
  readonly adUnitId?: string;
  readonly appId?: string;
  readonly displayName?: string;
  readonly adFormat?: string;
  readonly adTypes?: string[];
  readonly rewardSettings?: AdUnitRewardSettings;
}

export interface ListAdUnitsResponse {
  readonly adUnits?: AdUnit[];
  readonly nextPageToken?: string;
}

export interface AdUnitMapping {
  readonly name?: string;
  readonly displayName?: string;
  readonly adapterId?: string;
  readonly adUnitConfigurations?: { [key: string]: string };
  readonly state?: "STATE_UNSPECIFIED" | "ENABLED";
}

export interface ListAdUnitMappingsResponse {
  readonly adUnitMappings?: AdUnitMapping[];
  readonly nextPageToken?: string;
}

export interface CreateAdUnitMappingRequest {
  readonly parent?: string;
  readonly adUnitMapping?: AdUnitMapping;
}

export interface BatchCreateAdUnitMappingsRequest {
  readonly requests?: CreateAdUnitMappingRequest[];
}

export interface BatchCreateAdUnitMappingsResponse {
  readonly adUnitMappings?: AdUnitMapping[];
}

export interface AdapterAdapterConfigMetadata {
  readonly adapterConfigMetadataId?: string;
  readonly adapterConfigMetadataLabel?: string;
  readonly isRequired?: boolean;
}

export interface Adapter {
  readonly name?: string;
  readonly adapterId?: string;
  readonly title?: string;
  readonly platform?: string;
  readonly formats?: string[];
  readonly adapterConfigMetadata?: AdapterAdapterConfigMetadata[];
}

export interface ListAdaptersResponse {
  readonly adapters?: Adapter[];
  readonly nextPageToken?: string;
}

export interface AppLinkedAppInfo {
  readonly appStoreId?: string;
  readonly displayName?: string;
  readonly androidAppStores?: string[];
}

export interface AppManualAppInfo {
  readonly displayName?: string;
}

export interface App {
  readonly name?: string;
  readonly appId?: string;
  readonly platform?: string;
  readonly appApprovalState?: "APP_APPROVAL_STATE_UNSPECIFIED" | "ACTION_REQUIRED" | "IN_REVIEW" | "APPROVED";
  readonly linkedAppInfo?: AppLinkedAppInfo;
  readonly manualAppInfo?: AppManualAppInfo;
}

export interface ListAppsResponse {
  readonly apps?: App[];
  readonly nextPageToken?: string;
}

export interface MediationGroupTargeting {
  readonly adUnitIds?: string[];
  readonly excludedRegionCodes?: string[];
  readonly format?: string;
  readonly idfaTargeting?: "IDFA_TARGETING_UNSPECIFIED" | "ALL" | "AVAILABLE" | "NOT_AVAILABLE";
  readonly platform?: string;
  readonly targetedRegionCodes?: string[];
}

export interface MediationGroupLine {
  readonly id?: string;
  readonly displayName?: string;
  readonly adSourceId?: string;
  readonly adUnitMappings?: { [key: string]: string };
  readonly cpmMicros?: string;
  readonly cpmMode?: "CPM_MODE_UNSPECIFIED" | "LIVE" | "MANUAL" | "ANO";
  readonly state?: "STATE_UNSPECIFIED" | "ENABLED" | "DISABLED" | "REMOVED";
  readonly experimentVariant?: "VARIANT_UNSPECIFIED" | "VARIANT_A" | "VARIANT_B" | "ORIGINAL";
}

export interface MediationGroup {
  readonly name?: string;
  readonly mediationGroupId?: string;
  readonly displayName?: string;
  readonly state?: "STATE_UNSPECIFIED" | "ENABLED" | "DISABLED";
  readonly mediationAbExperimentState?: "EXPERIMENT_STATE_UNSPECIFIED" | "RUNNING" | "NOT_RUNNING";
  readonly mediationGroupLines?: { [key: string]: MediationGroupLine };
  readonly targeting?: MediationGroupTargeting;
}

export interface ListMediationGroupsResponse {
  readonly mediationGroups?: MediationGroup[];
  readonly nextPageToken?: string;
}

export interface MediationAbExperimentLine {
  readonly mediationGroupLine?: MediationGroupLine;
}

export interface MediationAbExperiment {
  readonly name?: string;
  readonly experimentId?: string;
  readonly mediationGroupId?: string;
  readonly displayName?: string;
  readonly state?: "EXPERIMENT_STATE_UNSPECIFIED" | "EXPIRED" | "RUNNING" | "ENDED";
  readonly startTime?: string;
  readonly endTime?: string;
  readonly treatmentTrafficPercentage?: string;
  readonly variantLeader?:
    | "VARIANT_LEADER_UNSPECIFIED"
    | "CONTROL"
    | "TREATMENT"
    | "INSUFFICIENT_DATA"
    | "TOO_EARLY_TO_CALL"
    | "NO_VARIANT_LEADER";
  readonly controlMediationLines?: MediationAbExperimentLine[];
  readonly treatmentMediationLines?: MediationAbExperimentLine[];
}

export interface StopMediationAbExperimentRequest {
  readonly variantChoice?: "VARIANT_CHOICE_UNSPECIFIED" | "VARIANT_CHOICE_A" | "VARIANT_CHOICE_B";
}

export interface ReportRowDimensionValue {
  readonly value?: string;
  readonly displayLabel?: string;
}

export interface ReportRowMetricValue {
  readonly integerValue?: string;
  readonly doubleValue?: number;
  readonly microsValue?: string;
}

export interface ReportRow {
  readonly dimensionValues?: { [key: string]: ReportRowDimensionValue };
  readonly metricValues?: { [key: string]: ReportRowMetricValue };
}

export interface ReportWarning {
  readonly type?:
    | "TYPE_UNSPECIFIED"
    | "DATA_BEFORE_ACCOUNT_TIMEZONE_CHANGE"
    | "DATA_DELAYED"
    | "OTHER"
    | "REPORT_CURRENCY_NOT_ACCOUNT_CURRENCY";
  readonly description?: string;
}

export interface ReportFooter {
  readonly matchingRowCount?: string;
  readonly warnings?: ReportWarning[];
}

export interface LocalizationSettings {
  readonly currencyCode?: string;
  readonly languageCode?: string;
}

export interface ReportHeader {
  readonly dateRange?: DateRange;
  readonly localizationSettings?: LocalizationSettings;
  readonly reportingTimeZone?: string;
}

export interface StringList {
  readonly values?: string[];
}

export interface NetworkReportSpecDimensionFilter {
  readonly dimension?: string;
  readonly matchesAny?: StringList;
}

export interface NetworkReportSpecSortCondition {
  readonly dimension?: string;
  readonly metric?: string;
  readonly order?: "SORT_ORDER_UNSPECIFIED" | "ASCENDING" | "DESCENDING";
}

export interface NetworkReportSpec {
  readonly dateRange?: DateRange;
  readonly dimensions?: string[];
  readonly metrics?: string[];
  readonly dimensionFilters?: NetworkReportSpecDimensionFilter[];
  readonly sortConditions?: NetworkReportSpecSortCondition[];
  readonly localizationSettings?: LocalizationSettings;
  readonly maxReportRows?: number;
  readonly timeZone?: string;
}

export interface MediationReportSpecDimensionFilter {
  readonly dimension?: string;
  readonly matchesAny?: StringList;
}

export interface MediationReportSpecSortCondition {
  readonly dimension?: string;
  readonly metric?: string;
  readonly order?: "SORT_ORDER_UNSPECIFIED" | "ASCENDING" | "DESCENDING";
}

export interface MediationReportSpec {
  readonly dateRange?: DateRange;
  readonly dimensions?: string[];
  readonly metrics?: string[];
  readonly dimensionFilters?: MediationReportSpecDimensionFilter[];
  readonly sortConditions?: MediationReportSpecSortCondition[];
  readonly localizationSettings?: LocalizationSettings;
  readonly maxReportRows?: number;
  readonly timeZone?: string;
}

export interface CampaignReportSpec {
  readonly dateRange?: DateRange;
  readonly dimensions?: string[];
  readonly metrics?: string[];
  readonly languageCode?: string;
}

export interface GenerateNetworkReportRequest {
  readonly reportSpec?: NetworkReportSpec;
}

export interface GenerateNetworkReportResponse {
  readonly header?: ReportHeader;
  readonly row?: ReportRow;
  readonly footer?: ReportFooter;
}

export interface GenerateMediationReportRequest {
  readonly reportSpec?: MediationReportSpec;
}

export interface GenerateMediationReportResponse {
  readonly header?: ReportHeader;
  readonly row?: ReportRow;
  readonly footer?: ReportFooter;
}

export interface GenerateCampaignReportRequest {
  readonly reportSpec?: CampaignReportSpec;
}

export interface GenerateCampaignReportResponse {
  readonly rows?: ReportRow[];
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
  readonly token?: string;
  readonly apiKey?: string;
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

const DEFAULT_BASE_URL = "https://admob.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) throw new Error(`Unsafe characters in header ${name}`);
  return value;
}

/**
 * Encodes a Google resource name (which contains `/` separators) while
 * rejecting traversal segments and control characters.
 */
function encodeResourcePath(value: string): string {
  if (value.length === 0 || UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  const segments = value.replace(/^\/+/, "").split("/");
  return segments
    .map((segment) => {
      if (segment === "" || segment === "." || segment === ".." || segment.includes("\\")) {
        throw new Error(`Unsafe path parameter: ${value}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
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
    return encodeResourcePath(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1beta/accounts", operationId: "admob.accounts.list" },
  { method: "GET", path: "/v1beta/{name}", operationId: "admob.accounts.get" },
  { method: "PATCH", path: "/v1beta/{name}", operationId: "admob.accounts.mediationGroups.patch" },
  { method: "POST", path: "/v1beta/{name}:stop", operationId: "admob.accounts.mediationGroups.mediationAbExperiments.stop" },
  { method: "GET", path: "/v1beta/{parent}/adSources", operationId: "admob.accounts.adSources.list" },
  { method: "GET", path: "/v1beta/{parent}/adUnitMappings", operationId: "admob.accounts.adUnits.adUnitMappings.list" },
  { method: "POST", path: "/v1beta/{parent}/adUnitMappings", operationId: "admob.accounts.adUnits.adUnitMappings.create" },
  { method: "POST", path: "/v1beta/{parent}/adUnitMappings:batchCreate", operationId: "admob.accounts.adUnitMappings.batchCreate" },
  { method: "GET", path: "/v1beta/{parent}/adUnits", operationId: "admob.accounts.adUnits.list" },
  { method: "POST", path: "/v1beta/{parent}/adUnits", operationId: "admob.accounts.adUnits.create" },
  { method: "GET", path: "/v1beta/{parent}/adapters", operationId: "admob.accounts.adSources.adapters.list" },
  { method: "GET", path: "/v1beta/{parent}/apps", operationId: "admob.accounts.apps.list" },
  { method: "POST", path: "/v1beta/{parent}/apps", operationId: "admob.accounts.apps.create" },
  { method: "POST", path: "/v1beta/{parent}/campaignReport:generate", operationId: "admob.accounts.campaignReport.generate" },
  {
    method: "POST",
    path: "/v1beta/{parent}/mediationAbExperiments",
    operationId: "admob.accounts.mediationGroups.mediationAbExperiments.create",
  },
  { method: "GET", path: "/v1beta/{parent}/mediationGroups", operationId: "admob.accounts.mediationGroups.list" },
  { method: "POST", path: "/v1beta/{parent}/mediationGroups", operationId: "admob.accounts.mediationGroups.create" },
  { method: "POST", path: "/v1beta/{parent}/mediationReport:generate", operationId: "admob.accounts.mediationReport.generate" },
  { method: "POST", path: "/v1beta/{parent}/networkReport:generate", operationId: "admob.accounts.networkReport.generate" },
];

export class AdmobClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly defaultQuery: QueryParams;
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
    if (config.token) headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.token)}`;
    this.defaultHeaders = headers;
    this.defaultQuery = config.apiKey ? { key: config.apiKey } : {};
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<unknown> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, { ...this.defaultQuery, ...options?.query });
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
        throw new ApiError(`AdMob request failed with status ${response.status}`, response.status, parseBody(text));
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
    return (await this.send(method, pathTemplate, pathParams, options)) as T;
  }

  listPublisherAccounts(params: PagingParams = {}): Promise<ListPublisherAccountsResponse> {
    return this.request<ListPublisherAccountsResponse>("GET", "/v1beta/accounts", undefined, {
      query: { ...params },
    });
  }

  getPublisherAccount(name: string, params: CommonParams = {}): Promise<PublisherAccount> {
    return this.request<PublisherAccount>("GET", "/v1beta/{name}", { name }, { query: { ...params } });
  }

  patchMediationGroup(name: string, mediationGroup: MediationGroup, params: UpdateParams = {}): Promise<MediationGroup> {
    return this.request<MediationGroup>("PATCH", "/v1beta/{name}", { name }, {
      body: mediationGroup,
      query: { ...params },
    });
  }

  stopMediationAbExperiment(
    name: string,
    request: StopMediationAbExperimentRequest,
    params: CommonParams = {}
  ): Promise<MediationAbExperiment> {
    return this.request<MediationAbExperiment>("POST", "/v1beta/{name}:stop", { name }, {
      body: request,
      query: { ...params },
    });
  }

  listAdSources(parent: string, params: PagingParams = {}): Promise<ListAdSourcesResponse> {
    return this.request<ListAdSourcesResponse>("GET", "/v1beta/{parent}/adSources", { parent }, {
      query: { ...params },
    });
  }

  listAdUnitMappings(parent: string, params: FilterParams = {}): Promise<ListAdUnitMappingsResponse> {
    return this.request<ListAdUnitMappingsResponse>("GET", "/v1beta/{parent}/adUnitMappings", { parent }, {
      query: { ...params },
    });
  }

  createAdUnitMapping(
    parent: string,
    adUnitMapping: AdUnitMapping,
    params: CommonParams = {}
  ): Promise<AdUnitMapping> {
    return this.request<AdUnitMapping>("POST", "/v1beta/{parent}/adUnitMappings", { parent }, {
      body: adUnitMapping,
      query: { ...params },
    });
  }

  batchCreateAdUnitMappings(
    parent: string,
    request: BatchCreateAdUnitMappingsRequest,
    params: CommonParams = {}
  ): Promise<BatchCreateAdUnitMappingsResponse> {
    return this.request<BatchCreateAdUnitMappingsResponse>(
      "POST",
      "/v1beta/{parent}/adUnitMappings:batchCreate",
      { parent },
      { body: request, query: { ...params } }
    );
  }

  listAdUnits(parent: string, params: PagingParams = {}): Promise<ListAdUnitsResponse> {
    return this.request<ListAdUnitsResponse>("GET", "/v1beta/{parent}/adUnits", { parent }, {
      query: { ...params },
    });
  }

  createAdUnit(parent: string, adUnit: AdUnit, params: CommonParams = {}): Promise<AdUnit> {
    return this.request<AdUnit>("POST", "/v1beta/{parent}/adUnits", { parent }, {
      body: adUnit,
      query: { ...params },
    });
  }

  listAdapters(parent: string, params: PagingParams = {}): Promise<ListAdaptersResponse> {
    return this.request<ListAdaptersResponse>("GET", "/v1beta/{parent}/adapters", { parent }, {
      query: { ...params },
    });
  }

  listApps(parent: string, params: PagingParams = {}): Promise<ListAppsResponse> {
    return this.request<ListAppsResponse>("GET", "/v1beta/{parent}/apps", { parent }, {
      query: { ...params },
    });
  }

  createApp(parent: string, app: App, params: CommonParams = {}): Promise<App> {
    return this.request<App>("POST", "/v1beta/{parent}/apps", { parent }, { body: app, query: { ...params } });
  }

  generateCampaignReport(
    parent: string,
    request: GenerateCampaignReportRequest,
    params: CommonParams = {}
  ): Promise<GenerateCampaignReportResponse> {
    return this.request<GenerateCampaignReportResponse>(
      "POST",
      "/v1beta/{parent}/campaignReport:generate",
      { parent },
      { body: request, query: { ...params } }
    );
  }

  createMediationAbExperiment(
    parent: string,
    experiment: MediationAbExperiment,
    params: CommonParams = {}
  ): Promise<MediationAbExperiment> {
    return this.request<MediationAbExperiment>("POST", "/v1beta/{parent}/mediationAbExperiments", { parent }, {
      body: experiment,
      query: { ...params },
    });
  }

  listMediationGroups(parent: string, params: FilterParams = {}): Promise<ListMediationGroupsResponse> {
    return this.request<ListMediationGroupsResponse>("GET", "/v1beta/{parent}/mediationGroups", { parent }, {
      query: { ...params },
    });
  }

  createMediationGroup(
    parent: string,
    mediationGroup: MediationGroup,
    params: CommonParams = {}
  ): Promise<MediationGroup> {
    return this.request<MediationGroup>("POST", "/v1beta/{parent}/mediationGroups", { parent }, {
      body: mediationGroup,
      query: { ...params },
    });
  }

  generateMediationReport(
    parent: string,
    request: GenerateMediationReportRequest,
    params: CommonParams = {}
  ): Promise<GenerateMediationReportResponse> {
    return this.request<GenerateMediationReportResponse>(
      "POST",
      "/v1beta/{parent}/mediationReport:generate",
      { parent },
      { body: request, query: { ...params } }
    );
  }

  generateNetworkReport(
    parent: string,
    request: GenerateNetworkReportRequest,
    params: CommonParams = {}
  ): Promise<GenerateNetworkReportResponse> {
    return this.request<GenerateNetworkReportResponse>(
      "POST",
      "/v1beta/{parent}/networkReport:generate",
      { parent },
      { body: request, query: { ...params } }
    );
  }
}

export function createClient(config: ClientConfig = {}): AdmobClient {
  return new AdmobClient(config);
}
