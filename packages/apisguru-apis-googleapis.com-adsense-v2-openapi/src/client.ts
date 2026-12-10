/**
 * Zero-dependency TypeScript SDK for the AdSense Management API (v2).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** JSON value produced by the API. */
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
/** JSON object produced by the API. */
export type JsonObject = { [key: string]: Json };

export type QueryValue = string | number | boolean | readonly (string | number)[] | undefined | null;
export type QueryInput = Record<string, QueryValue>;

/** Parameters shared by every Google API method. */
export interface GoogleQueryParams {
  [param: string]: QueryValue;
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

export interface PageParams extends GoogleQueryParams {
  pageSize?: number;
  pageToken?: string;
}

export interface ReportQueryParams extends GoogleQueryParams {
  currencyCode?: string;
  dateRange?:
    | "REPORTING_DATE_RANGE_UNSPECIFIED"
    | "CUSTOM"
    | "TODAY"
    | "YESTERDAY"
    | "MONTH_TO_DATE"
    | "YEAR_TO_DATE"
    | "LAST_7_DAYS"
    | "LAST_30_DAYS";
  dimensions?: readonly string[];
  "endDate.day"?: number;
  "endDate.month"?: number;
  "endDate.year"?: number;
  filters?: readonly string[];
  languageCode?: string;
  limit?: number;
  metrics?: readonly string[];
  orderBy?: readonly string[];
  reportingTimeZone?: "REPORTING_TIME_ZONE_UNSPECIFIED" | "ACCOUNT_TIME_ZONE" | "GOOGLE_TIME_ZONE";
  "startDate.day"?: number;
  "startDate.month"?: number;
  "startDate.year"?: number;
}

export interface CustomChannelBody {
  active?: boolean;
  displayName?: string;
  name?: string;
  reportingDimensionId?: string;
}

export interface AdUnitBody {
  contentAdsSettings?: { size?: string; type?: string };
  displayName?: string;
  name?: string;
  reportingDimensionId?: string;
  state?: string;
}

export interface ClientOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  accessToken?: string;
  apiKey?: string;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface CallOptions {
  pathParams?: Record<string, string>;
  query?: QueryInput;
  body?: unknown;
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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v2/accounts", operationId: "adsense.accounts.list" },
  { method: "GET", path: "/v2/{account}/reports:generate", operationId: "adsense.accounts.reports.generate" },
  { method: "GET", path: "/v2/{account}/reports:generateCsv", operationId: "adsense.accounts.reports.generateCsv" },
  { method: "DELETE", path: "/v2/{name}", operationId: "adsense.accounts.adclients.customchannels.delete" },
  { method: "GET", path: "/v2/{name}", operationId: "adsense.accounts.sites.get" },
  { method: "PATCH", path: "/v2/{name}", operationId: "adsense.accounts.adclients.customchannels.patch" },
  { method: "GET", path: "/v2/{name}/adBlockingRecoveryTag", operationId: "adsense.accounts.getAdBlockingRecoveryTag" },
  { method: "GET", path: "/v2/{name}/adcode", operationId: "adsense.accounts.adclients.adunits.getAdcode" },
  { method: "GET", path: "/v2/{name}/saved", operationId: "adsense.accounts.reports.getSaved" },
  { method: "GET", path: "/v2/{name}/saved:generate", operationId: "adsense.accounts.reports.saved.generate" },
  { method: "GET", path: "/v2/{name}/saved:generateCsv", operationId: "adsense.accounts.reports.saved.generateCsv" },
  { method: "GET", path: "/v2/{parent}/adclients", operationId: "adsense.accounts.adclients.list" },
  { method: "GET", path: "/v2/{parent}/adunits", operationId: "adsense.accounts.adclients.adunits.list" },
  { method: "POST", path: "/v2/{parent}/adunits", operationId: "adsense.accounts.adclients.adunits.create" },
  { method: "GET", path: "/v2/{parent}/alerts", operationId: "adsense.accounts.alerts.list" },
  { method: "GET", path: "/v2/{parent}/customchannels", operationId: "adsense.accounts.adclients.customchannels.list" },
  { method: "POST", path: "/v2/{parent}/customchannels", operationId: "adsense.accounts.adclients.customchannels.create" },
  { method: "GET", path: "/v2/{parent}/payments", operationId: "adsense.accounts.payments.list" },
  { method: "GET", path: "/v2/{parent}/reports/saved", operationId: "adsense.accounts.reports.saved.list" },
  { method: "GET", path: "/v2/{parent}/sites", operationId: "adsense.accounts.sites.list" },
  { method: "GET", path: "/v2/{parent}/urlchannels", operationId: "adsense.accounts.adclients.urlchannels.list" },
  { method: "GET", path: "/v2/{parent}:listChildAccounts", operationId: "adsense.accounts.listChildAccounts" },
  {
    method: "GET",
    path: "/v2/{parent}:listLinkedAdUnits",
    operationId: "adsense.accounts.adclients.customchannels.listLinkedAdUnits",
  },
  {
    method: "GET",
    path: "/v2/{parent}:listLinkedCustomChannels",
    operationId: "adsense.accounts.adclients.adunits.listLinkedCustomChannels",
  },
];

const DEFAULT_BASE_URL = "https://adsense.googleapis.com";

function expandPath(template: string, params: Record<string, string>): string {
  const out = template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (/[\r\n]/.test(value)) {
      throw new Error(`Invalid CRLF sequence in path parameter: ${key}`);
    }
    return value
      .split("/")
      .map((segment) => {
        if (segment === ".." || segment === ".") {
          throw new Error(`Invalid path segment in parameter: ${key}`);
        }
        return encodeURIComponent(segment);
      })
      .join("/");
  });
  if (/[{}]/.test(out)) {
    throw new Error(`Unresolved path parameter in template: ${template}`);
  }
  return out;
}

function buildUrl(baseUrl: string, path: string, query: QueryInput): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        url.searchParams.append(key, String(item));
      }
    } else {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class AdsenseClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = { ...(options.headers ?? {}) };
    if (options.accessToken) {
      this.headers.Authorization = `Bearer ${options.accessToken}`;
    }
    if (options.apiKey) {
      this.headers["X-Goog-Api-Key"] = options.apiKey;
    }
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level request helper covering every endpoint of the API. */
  async call<T = JsonObject>(method: string, template: string, options: CallOptions = {}): Promise<T> {
    const path = expandPath(template, options.pathParams ?? {});
    const url = buildUrl(this.baseUrl, path, options.query ?? {});
    const upperMethod = method.toUpperCase();
    const hasBody = options.body !== undefined && upperMethod !== "GET" && upperMethod !== "HEAD";
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      headers.set("Accept", "application/json");
      let payload: string | undefined;
      if (hasBody) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method: upperMethod,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** GET /v2/accounts */
  accountsList(query: PageParams = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/accounts", { query });
  }

  /** GET /v2/{account}/reports:generate */
  accountsReportsGenerate(account: string, query: ReportQueryParams = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{account}/reports:generate", { pathParams: { account }, query });
  }

  /** GET /v2/{account}/reports:generateCsv */
  accountsReportsGenerateCsv(account: string, query: ReportQueryParams = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{account}/reports:generateCsv", { pathParams: { account }, query });
  }

  /** DELETE /v2/{name} */
  customChannelsDelete(name: string, query: GoogleQueryParams = {}): Promise<JsonObject> {
    return this.call("DELETE", "/v2/{name}", { pathParams: { name }, query });
  }

  /** GET /v2/{name} */
  sitesGet(name: string, query: GoogleQueryParams = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{name}", { pathParams: { name }, query });
  }

  /** PATCH /v2/{name} */
  customChannelsPatch(
    name: string,
    body: CustomChannelBody,
    query: GoogleQueryParams & { updateMask?: string } = {},
  ): Promise<JsonObject> {
    return this.call("PATCH", "/v2/{name}", { pathParams: { name }, query, body });
  }

  /** GET /v2/{name}/adBlockingRecoveryTag */
  accountsGetAdBlockingRecoveryTag(name: string, query: GoogleQueryParams = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{name}/adBlockingRecoveryTag", { pathParams: { name }, query });
  }

  /** GET /v2/{name}/adcode */
  adUnitsGetAdcode(name: string, query: GoogleQueryParams = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{name}/adcode", { pathParams: { name }, query });
  }

  /** GET /v2/{name}/saved */
  reportsGetSaved(name: string, query: GoogleQueryParams = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{name}/saved", { pathParams: { name }, query });
  }

  /** GET /v2/{name}/saved:generate */
  reportsSavedGenerate(name: string, query: ReportQueryParams = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{name}/saved:generate", { pathParams: { name }, query });
  }

  /** GET /v2/{name}/saved:generateCsv */
  reportsSavedGenerateCsv(name: string, query: ReportQueryParams = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{name}/saved:generateCsv", { pathParams: { name }, query });
  }

  /** GET /v2/{parent}/adclients */
  adClientsList(parent: string, query: PageParams = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{parent}/adclients", { pathParams: { parent }, query });
  }

  /** GET /v2/{parent}/adunits */
  adUnitsList(parent: string, query: PageParams = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{parent}/adunits", { pathParams: { parent }, query });
  }

  /** POST /v2/{parent}/adunits */
  adUnitsCreate(parent: string, body: AdUnitBody, query: GoogleQueryParams = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{parent}/adunits", { pathParams: { parent }, query, body });
  }

  /** GET /v2/{parent}/alerts */
  alertsList(parent: string, query: GoogleQueryParams & { languageCode?: string } = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{parent}/alerts", { pathParams: { parent }, query });
  }

  /** GET /v2/{parent}/customchannels */
  customChannelsList(parent: string, query: PageParams = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{parent}/customchannels", { pathParams: { parent }, query });
  }

  /** POST /v2/{parent}/customchannels */
  customChannelsCreate(parent: string, body: CustomChannelBody, query: GoogleQueryParams = {}): Promise<JsonObject> {
    return this.call("POST", "/v2/{parent}/customchannels", { pathParams: { parent }, query, body });
  }

  /** GET /v2/{parent}/payments */
  paymentsList(parent: string, query: GoogleQueryParams = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{parent}/payments", { pathParams: { parent }, query });
  }

  /** GET /v2/{parent}/reports/saved */
  reportsSavedList(parent: string, query: PageParams = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{parent}/reports/saved", { pathParams: { parent }, query });
  }

  /** GET /v2/{parent}/sites */
  sitesList(parent: string, query: PageParams = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{parent}/sites", { pathParams: { parent }, query });
  }

  /** GET /v2/{parent}/urlchannels */
  urlChannelsList(parent: string, query: PageParams = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{parent}/urlchannels", { pathParams: { parent }, query });
  }

  /** GET /v2/{parent}:listChildAccounts */
  accountsListChildAccounts(parent: string, query: PageParams = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{parent}:listChildAccounts", { pathParams: { parent }, query });
  }

  /** GET /v2/{parent}:listLinkedAdUnits */
  customChannelsListLinkedAdUnits(parent: string, query: PageParams = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{parent}:listLinkedAdUnits", { pathParams: { parent }, query });
  }

  /** GET /v2/{parent}:listLinkedCustomChannels */
  adUnitsListLinkedCustomChannels(parent: string, query: PageParams = {}): Promise<JsonObject> {
    return this.call("GET", "/v2/{parent}:listLinkedCustomChannels", { pathParams: { parent }, query });
  }
}

export function createClient(options: ClientOptions = {}): AdsenseClient {
  return new AdsenseClient(options);
}
