/**
 * Zero-dependency TypeScript SDK for the Search Ads 360 Reporting API (v0).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

/** Loose JSON object shape used for free-form Search Ads 360 payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Query parameters shared by every Google API operation. */
export interface GoogleApiQuery {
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

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  query?: GoogleApiQuery;
  signal?: AbortSignal;
}

/** Configuration for {@link SearchAds360Client}. */
export interface SearchAds360ClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  query?: GoogleApiQuery;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class SearchAds360ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SearchAds360ApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://searchads360.googleapis.com";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? 0 : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Encodes one path segment, refusing traversal and separator smuggling. */
function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

/** Encodes a Google resource name, keeping its `/` separators. */
function resourceName(value: string): string {
  return value.split("/").map(segment).join("/");
}

/** A generic data container used by conversion and custom column values. */
export interface Value extends JsonObject {
  booleanValue?: boolean;
  doubleValue?: number;
  floatValue?: number;
  int64Value?: string;
  stringValue?: string;
}

/** A field or resource (artifact) used by SearchAds360Service. */
export interface SearchAds360Field extends JsonObject {
  attributeResources?: string[];
  category?: string;
  dataType?: string;
  enumValues?: string[];
  filterable?: boolean;
  isRepeated?: boolean;
  metrics?: string[];
  name?: string;
  resourceName?: string;
  segments?: string[];
  selectable?: boolean;
  selectableWith?: string[];
  sortable?: boolean;
  typeUrl?: string;
}

/** A custom column owned by a customer. */
export interface CustomColumn extends JsonObject {
  description?: string;
  id?: string;
  name?: string;
  queryable?: boolean;
  referencedSystemColumns?: string[];
  referencesAttributes?: boolean;
  referencesMetrics?: boolean;
  resourceName?: string;
  valueType?: string;
}

/** A returned row from the query. */
export interface SearchAds360Row extends JsonObject {
  customColumns?: Value[];
  metrics?: JsonObject;
  segments?: JsonObject;
}

/** Request message for SearchAds360Service.Search. */
export interface SearchSearchAds360Request extends JsonObject {
  pageSize?: number;
  pageToken?: string;
  query: string;
  returnTotalResultsCount?: boolean;
  summaryRowSetting?: string;
  validateOnly?: boolean;
}

/** Response message for SearchAds360Service.Search. */
export interface SearchSearchAds360Response extends JsonObject {
  conversionCustomDimensionHeaders?: JsonObject[];
  conversionCustomMetricHeaders?: JsonObject[];
  customColumnHeaders?: JsonObject[];
  fieldMask?: string;
  nextPageToken?: string;
  rawEventConversionDimensionHeaders?: JsonObject[];
  rawEventConversionMetricHeaders?: JsonObject[];
  results?: SearchAds360Row[];
  summaryRow?: SearchAds360Row;
  totalResultsCount?: string;
}

/** Request message for SearchAds360FieldService.SearchSearchAds360Fields. */
export interface SearchSearchAds360FieldsRequest extends JsonObject {
  pageSize?: number;
  pageToken?: string;
  query: string;
}

/** Response message for SearchAds360FieldService.SearchSearchAds360Fields. */
export interface SearchSearchAds360FieldsResponse extends JsonObject {
  nextPageToken?: string;
  results?: SearchAds360Field[];
  totalResultsCount?: string;
}

/** Response message for CustomerService.ListAccessibleCustomers. */
export interface ListAccessibleCustomersResponse extends JsonObject {
  resourceNames?: string[];
}

/** Response message for fetching all custom columns of a customer. */
export interface ListCustomColumnsResponse extends JsonObject {
  customColumns?: CustomColumn[];
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "GET",
    path: "/v0/customers/{customerId}/customColumns",
    operationId: "searchads360.customers.customColumns.list",
  },
  {
    method: "POST",
    path: "/v0/customers/{customerId}/searchAds360:search",
    operationId: "searchads360.customers.searchAds360.search",
  },
  {
    method: "GET",
    path: "/v0/customers:listAccessibleCustomers",
    operationId: "searchads360.customers.listAccessibleCustomers",
  },
  {
    method: "POST",
    path: "/v0/searchAds360Fields:search",
    operationId: "searchads360.searchAds360Fields.search",
  },
  {
    method: "GET",
    path: "/v0/{resourceName}",
    operationId: "searchads360.searchAds360Fields.get",
  },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Client for the Search Ads 360 Reporting API v0.
 *
 * All transport concerns (timeouts, abort signals, retry with backoff) live in
 * one place so each endpoint method stays a one-liner.
 */
export class SearchAds360Client {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly defaultQuery: GoogleApiQuery;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SearchAds360ClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.defaultQuery = { ...config.query };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string, query?: GoogleApiQuery): string {
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    for (const [key, value] of Object.entries({ ...this.defaultQuery, ...query })) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, options?.query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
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
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new SearchAds360ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof SearchAds360ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Lists the custom columns of a customer. `GET /v0/customers/{customerId}/customColumns` */
  listCustomColumns(
    customerId: string,
    options?: RequestOptions
  ): Promise<ListCustomColumnsResponse> {
    return this.request<ListCustomColumnsResponse>(
      "GET",
      `/v0/customers/${segment(customerId)}/customColumns`,
      undefined,
      options
    );
  }

  /** Runs a report query for a customer. `POST /v0/customers/{customerId}/searchAds360:search` */
  search(
    customerId: string,
    body: SearchSearchAds360Request,
    options?: RequestOptions
  ): Promise<SearchSearchAds360Response> {
    return this.request<SearchSearchAds360Response>(
      "POST",
      `/v0/customers/${segment(customerId)}/searchAds360:search`,
      body,
      options
    );
  }

  /** Returns the customers directly accessible to the caller. `GET /v0/customers:listAccessibleCustomers` */
  listAccessibleCustomers(options?: RequestOptions): Promise<ListAccessibleCustomersResponse> {
    return this.request<ListAccessibleCustomersResponse>(
      "GET",
      "/v0/customers:listAccessibleCustomers",
      undefined,
      options
    );
  }

  /** Searches the field catalog. `POST /v0/searchAds360Fields:search` */
  searchFields(
    body: SearchSearchAds360FieldsRequest,
    options?: RequestOptions
  ): Promise<SearchSearchAds360FieldsResponse> {
    return this.request<SearchSearchAds360FieldsResponse>(
      "POST",
      "/v0/searchAds360Fields:search",
      body,
      options
    );
  }

  /** Returns a single field by resource name. `GET /v0/{resourceName}` */
  getField(resourceNameValue: string, options?: RequestOptions): Promise<SearchAds360Field> {
    return this.request<SearchAds360Field>(
      "GET",
      `/v0/${resourceName(resourceNameValue)}`,
      undefined,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SearchAds360ClientConfig = {}): SearchAds360Client {
  return new SearchAds360Client(config);
}
