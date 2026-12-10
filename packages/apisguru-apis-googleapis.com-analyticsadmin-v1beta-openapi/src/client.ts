/**
 * Zero-dependency TypeScript SDK for the Google Analytics Admin API (v1beta)
 * (`apisguru-apis-googleapis.com-analyticsadmin-v1beta-openapi`).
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
  { method: "GET", path: "/v1beta/accountSummaries", operationId: "analyticsadmin.accountSummaries.list" },
  { method: "GET", path: "/v1beta/accounts", operationId: "analyticsadmin.accounts.list" },
  { method: "POST", path: "/v1beta/accounts:provisionAccountTicket", operationId: "analyticsadmin.accounts.provisionAccountTicket" },
  { method: "GET", path: "/v1beta/properties", operationId: "analyticsadmin.properties.list" },
  { method: "POST", path: "/v1beta/properties", operationId: "analyticsadmin.properties.create" },
  { method: "POST", path: "/v1beta/{account}:searchChangeHistoryEvents", operationId: "analyticsadmin.accounts.searchChangeHistoryEvents" },
  { method: "POST", path: "/v1beta/{entity}:runAccessReport", operationId: "analyticsadmin.properties.runAccessReport" },
  { method: "DELETE", path: "/v1beta/{name}", operationId: "analyticsadmin.properties.googleAdsLinks.delete" },
  { method: "GET", path: "/v1beta/{name}", operationId: "analyticsadmin.properties.dataStreams.measurementProtocolSecrets.get" },
  { method: "PATCH", path: "/v1beta/{name}", operationId: "analyticsadmin.properties.googleAdsLinks.patch" },
  { method: "POST", path: "/v1beta/{name}:archive", operationId: "analyticsadmin.properties.customMetrics.archive" },
  { method: "GET", path: "/v1beta/{parent}/conversionEvents", operationId: "analyticsadmin.properties.conversionEvents.list" },
  { method: "POST", path: "/v1beta/{parent}/conversionEvents", operationId: "analyticsadmin.properties.conversionEvents.create" },
  { method: "GET", path: "/v1beta/{parent}/customDimensions", operationId: "analyticsadmin.properties.customDimensions.list" },
  { method: "POST", path: "/v1beta/{parent}/customDimensions", operationId: "analyticsadmin.properties.customDimensions.create" },
  { method: "GET", path: "/v1beta/{parent}/customMetrics", operationId: "analyticsadmin.properties.customMetrics.list" },
  { method: "POST", path: "/v1beta/{parent}/customMetrics", operationId: "analyticsadmin.properties.customMetrics.create" },
  { method: "GET", path: "/v1beta/{parent}/dataStreams", operationId: "analyticsadmin.properties.dataStreams.list" },
  { method: "POST", path: "/v1beta/{parent}/dataStreams", operationId: "analyticsadmin.properties.dataStreams.create" },
  { method: "GET", path: "/v1beta/{parent}/firebaseLinks", operationId: "analyticsadmin.properties.firebaseLinks.list" },
  { method: "POST", path: "/v1beta/{parent}/firebaseLinks", operationId: "analyticsadmin.properties.firebaseLinks.create" },
  { method: "GET", path: "/v1beta/{parent}/googleAdsLinks", operationId: "analyticsadmin.properties.googleAdsLinks.list" },
  { method: "POST", path: "/v1beta/{parent}/googleAdsLinks", operationId: "analyticsadmin.properties.googleAdsLinks.create" },
  { method: "GET", path: "/v1beta/{parent}/measurementProtocolSecrets", operationId: "analyticsadmin.properties.dataStreams.measurementProtocolSecrets.list" },
  { method: "POST", path: "/v1beta/{parent}/measurementProtocolSecrets", operationId: "analyticsadmin.properties.dataStreams.measurementProtocolSecrets.create" },
  { method: "POST", path: "/v1beta/{property}:acknowledgeUserDataCollection", operationId: "analyticsadmin.properties.acknowledgeUserDataCollection" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON object returned by operations without a fixed schema. */
export type Json = Record<string, unknown>;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as a bearer `Authorization` header. */
  accessToken?: string;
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

/** Standard pagination query parameters. */
export interface PageQuery {
  pageSize?: number;
  pageToken?: string;
}

/** A list response carrying an optional continuation token. */
export interface PageResponse {
  nextPageToken?: string;
  [field: string]: unknown;
}

/** A Google Analytics account. */
export interface Account {
  name?: string;
  displayName?: string;
  regionCode?: string;
  createTime?: string;
  updateTime?: string;
  deleted?: boolean;
}

/** A Google Analytics GA4 property. */
export interface Property {
  name?: string;
  parent?: string;
  account?: string;
  displayName?: string;
  timeZone?: string;
  currencyCode?: string;
  industryCategory?: string;
  propertyType?: string;
  serviceLevel?: string;
  createTime?: string;
  updateTime?: string;
  deleteTime?: string;
  expireTime?: string;
}

/** A link between a GA4 property and a Google Ads account. */
export interface GoogleAdsLink {
  name?: string;
  customerId?: string;
  adsPersonalizationEnabled?: boolean;
  canManageClients?: boolean;
  creatorEmailAddress?: string;
  createTime?: string;
  updateTime?: string;
}

/** A measurement protocol secret of a data stream. */
export interface MeasurementProtocolSecret {
  name?: string;
  displayName?: string;
  secretValue?: string;
}

/** A conversion event of a property. */
export interface ConversionEvent {
  name?: string;
  eventName?: string;
  countingMethod?: string;
  createTime?: string;
  deletable?: boolean;
  custom?: boolean;
  defaultConversionValue?: Json;
}

/** A Firebase link of a property. */
export interface FirebaseLink {
  name?: string;
  project?: string;
  createTime?: string;
}

/** A data stream of a property. */
export interface DataStream {
  name?: string;
  type?: string;
  displayName?: string;
  createTime?: string;
  updateTime?: string;
  webStreamData?: Json;
  androidAppStreamData?: Json;
  iosAppStreamData?: Json;
}

/** A custom dimension of a property. */
export interface CustomDimension {
  name?: string;
  parameterName?: string;
  displayName?: string;
  description?: string;
  scope?: string;
  disallowAdsPersonalization?: boolean;
}

/** A custom metric of a property. */
export interface CustomMetric {
  name?: string;
  parameterName?: string;
  displayName?: string;
  description?: string;
  scope?: string;
  measurementUnit?: string;
  restrictedMetricType?: string[];
}

/** Body of `POST /v1beta/{property}:acknowledgeUserDataCollection`. */
export interface AcknowledgeUserDataCollectionRequest {
  acknowledgement: string;
}

/** Body of `POST /v1beta/accounts:provisionAccountTicket`. */
export interface ProvisionAccountTicketRequest {
  account?: Account;
  redirectUri?: string;
}

/** Body of `POST /v1beta/{account}:searchChangeHistoryEvents`. */
export interface SearchChangeHistoryEventsRequest {
  action?: string[];
  actorEmail?: string[];
  earliestChangeTime?: string;
  latestChangeTime?: string;
  pageSize?: number;
  pageToken?: string;
  property?: string;
  resourceType?: string[];
}

/** Body of `POST /v1beta/{entity}:runAccessReport`. */
export interface RunAccessReportRequest {
  dateRanges?: Json[];
  dimensions?: Json[];
  metrics?: Json[];
  dimensionFilter?: Json;
  metricFilter?: Json;
  orderBys?: Json[];
  limit?: string;
  offset?: string;
  timeZone?: string;
  returnEntityQuota?: boolean;
  expandGroups?: boolean;
  includeAllUsers?: boolean;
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

const DEFAULT_BASE_URL = "https://analyticsadmin.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: string | number): string {
  const raw = String(value);
  if (/\.\.|\\|[\r\n\0]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function sleep(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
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

interface RequestInput {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
}

function mergeQuery(base: PageQuery & { filter?: string; showDeleted?: boolean; updateMask?: string }): Record<string, QueryValue> {
  return {
    pageSize: base.pageSize,
    pageToken: base.pageToken,
    filter: base.filter,
    showDeleted: base.showDeleted,
    updateMask: base.updateMask,
  };
}

/**
 * Typed client for the Google Analytics Admin API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const accounts = await client.listAccounts({ pageSize: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, string | number> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const root = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${root}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  // accounts & account summaries

  /** `GET /v1beta/accountSummaries` */
  listAccountSummaries(params: PageQuery & RequestOptions = {}): Promise<PageResponse> {
    return this.request("GET", "/v1beta/accountSummaries", { query: mergeQuery(params) }, params);
  }

  /** `GET /v1beta/accounts` */
  listAccounts(params: PageQuery & RequestOptions & { showDeleted?: boolean } = {}): Promise<PageResponse> {
    return this.request("GET", "/v1beta/accounts", { query: mergeQuery(params) }, params);
  }

  /** `POST /v1beta/accounts:provisionAccountTicket` */
  provisionAccountTicket(
    params: { body?: ProvisionAccountTicketRequest } & RequestOptions = {}
  ): Promise<Json> {
    return this.request("POST", "/v1beta/accounts:provisionAccountTicket", { body: params.body }, params);
  }

  /** `POST /v1beta/{account}:searchChangeHistoryEvents` */
  searchChangeHistoryEvents(
    params: { account: string; body?: SearchChangeHistoryEventsRequest } & RequestOptions
  ): Promise<PageResponse> {
    return this.request(
      "POST",
      "/v1beta/{account}:searchChangeHistoryEvents",
      { pathParams: { account: params.account }, body: params.body },
      params
    );
  }

  // properties

  /** `GET /v1beta/properties` */
  listProperties(
    params: PageQuery & RequestOptions & { filter?: string; showDeleted?: boolean } = {}
  ): Promise<PageResponse> {
    return this.request("GET", "/v1beta/properties", { query: mergeQuery(params) }, params);
  }

  /** `POST /v1beta/properties` */
  createProperty(params: { body?: Property } & RequestOptions = {}): Promise<Property> {
    return this.request("POST", "/v1beta/properties", { body: params.body }, params);
  }

  /** `POST /v1beta/{entity}:runAccessReport` */
  runAccessReport(
    params: { entity: string; body?: RunAccessReportRequest } & RequestOptions
  ): Promise<Json> {
    return this.request(
      "POST",
      "/v1beta/{entity}:runAccessReport",
      { pathParams: { entity: params.entity }, body: params.body },
      params
    );
  }

  /** `POST /v1beta/{property}:acknowledgeUserDataCollection` */
  acknowledgeUserDataCollection(
    params: { property: string; body: AcknowledgeUserDataCollectionRequest } & RequestOptions
  ): Promise<Json> {
    return this.request(
      "POST",
      "/v1beta/{property}:acknowledgeUserDataCollection",
      { pathParams: { property: params.property }, body: params.body },
      params
    );
  }

  // {name} operations

  /** `DELETE /v1beta/{name}` */
  deleteGoogleAdsLink(params: { name: string } & RequestOptions): Promise<Json> {
    return this.request("DELETE", "/v1beta/{name}", { pathParams: { name: params.name } }, params);
  }

  /** `GET /v1beta/{name}` */
  getMeasurementProtocolSecret(params: { name: string } & RequestOptions): Promise<MeasurementProtocolSecret> {
    return this.request("GET", "/v1beta/{name}", { pathParams: { name: params.name } }, params);
  }

  /** `PATCH /v1beta/{name}` */
  patchGoogleAdsLink(
    params: { name: string; updateMask?: string; body?: GoogleAdsLink } & RequestOptions
  ): Promise<GoogleAdsLink> {
    return this.request(
      "PATCH",
      "/v1beta/{name}",
      { pathParams: { name: params.name }, query: mergeQuery(params), body: params.body },
      params
    );
  }

  /** `POST /v1beta/{name}:archive` */
  archiveCustomMetric(params: { name: string; body?: Json } & RequestOptions): Promise<Json> {
    return this.request(
      "POST",
      "/v1beta/{name}:archive",
      { pathParams: { name: params.name }, body: params.body },
      params
    );
  }

  // conversion events

  /** `GET /v1beta/{parent}/conversionEvents` */
  listConversionEvents(params: { parent: string } & PageQuery & RequestOptions): Promise<PageResponse> {
    return this.request(
      "GET",
      "/v1beta/{parent}/conversionEvents",
      { pathParams: { parent: params.parent }, query: mergeQuery(params) },
      params
    );
  }

  /** `POST /v1beta/{parent}/conversionEvents` */
  createConversionEvent(
    params: { parent: string; body?: ConversionEvent } & RequestOptions
  ): Promise<ConversionEvent> {
    return this.request(
      "POST",
      "/v1beta/{parent}/conversionEvents",
      { pathParams: { parent: params.parent }, body: params.body },
      params
    );
  }

  // custom dimensions

  /** `GET /v1beta/{parent}/customDimensions` */
  listCustomDimensions(params: { parent: string } & PageQuery & RequestOptions): Promise<PageResponse> {
    return this.request(
      "GET",
      "/v1beta/{parent}/customDimensions",
      { pathParams: { parent: params.parent }, query: mergeQuery(params) },
      params
    );
  }

  /** `POST /v1beta/{parent}/customDimensions` */
  createCustomDimension(
    params: { parent: string; body?: CustomDimension } & RequestOptions
  ): Promise<CustomDimension> {
    return this.request(
      "POST",
      "/v1beta/{parent}/customDimensions",
      { pathParams: { parent: params.parent }, body: params.body },
      params
    );
  }

  // custom metrics

  /** `GET /v1beta/{parent}/customMetrics` */
  listCustomMetrics(params: { parent: string } & PageQuery & RequestOptions): Promise<PageResponse> {
    return this.request(
      "GET",
      "/v1beta/{parent}/customMetrics",
      { pathParams: { parent: params.parent }, query: mergeQuery(params) },
      params
    );
  }

  /** `POST /v1beta/{parent}/customMetrics` */
  createCustomMetric(params: { parent: string; body?: CustomMetric } & RequestOptions): Promise<CustomMetric> {
    return this.request(
      "POST",
      "/v1beta/{parent}/customMetrics",
      { pathParams: { parent: params.parent }, body: params.body },
      params
    );
  }

  // data streams

  /** `GET /v1beta/{parent}/dataStreams` */
  listDataStreams(params: { parent: string } & PageQuery & RequestOptions): Promise<PageResponse> {
    return this.request(
      "GET",
      "/v1beta/{parent}/dataStreams",
      { pathParams: { parent: params.parent }, query: mergeQuery(params) },
      params
    );
  }

  /** `POST /v1beta/{parent}/dataStreams` */
  createDataStream(params: { parent: string; body?: DataStream } & RequestOptions): Promise<DataStream> {
    return this.request(
      "POST",
      "/v1beta/{parent}/dataStreams",
      { pathParams: { parent: params.parent }, body: params.body },
      params
    );
  }

  // firebase links

  /** `GET /v1beta/{parent}/firebaseLinks` */
  listFirebaseLinks(params: { parent: string } & PageQuery & RequestOptions): Promise<PageResponse> {
    return this.request(
      "GET",
      "/v1beta/{parent}/firebaseLinks",
      { pathParams: { parent: params.parent }, query: mergeQuery(params) },
      params
    );
  }

  /** `POST /v1beta/{parent}/firebaseLinks` */
  createFirebaseLink(params: { parent: string; body?: FirebaseLink } & RequestOptions): Promise<FirebaseLink> {
    return this.request(
      "POST",
      "/v1beta/{parent}/firebaseLinks",
      { pathParams: { parent: params.parent }, body: params.body },
      params
    );
  }

  // google ads links

  /** `GET /v1beta/{parent}/googleAdsLinks` */
  listGoogleAdsLinks(params: { parent: string } & PageQuery & RequestOptions): Promise<PageResponse> {
    return this.request(
      "GET",
      "/v1beta/{parent}/googleAdsLinks",
      { pathParams: { parent: params.parent }, query: mergeQuery(params) },
      params
    );
  }

  /** `POST /v1beta/{parent}/googleAdsLinks` */
  createGoogleAdsLink(
    params: { parent: string; body?: GoogleAdsLink } & RequestOptions
  ): Promise<GoogleAdsLink> {
    return this.request(
      "POST",
      "/v1beta/{parent}/googleAdsLinks",
      { pathParams: { parent: params.parent }, body: params.body },
      params
    );
  }

  // measurement protocol secrets

  /** `GET /v1beta/{parent}/measurementProtocolSecrets` */
  listMeasurementProtocolSecrets(
    params: { parent: string } & PageQuery & RequestOptions
  ): Promise<PageResponse> {
    return this.request(
      "GET",
      "/v1beta/{parent}/measurementProtocolSecrets",
      { pathParams: { parent: params.parent }, query: mergeQuery(params) },
      params
    );
  }

  /** `POST /v1beta/{parent}/measurementProtocolSecrets` */
  createMeasurementProtocolSecret(
    params: { parent: string; body?: MeasurementProtocolSecret } & RequestOptions
  ): Promise<MeasurementProtocolSecret> {
    return this.request(
      "POST",
      "/v1beta/{parent}/measurementProtocolSecrets",
      { pathParams: { parent: params.parent }, body: params.body },
      params
    );
  }

  private async request<T>(
    method: string,
    path: string,
    input: RequestInput,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, input.pathParams ?? {}, input.query ?? {});
    const bodyText = input.body === undefined ? undefined : JSON.stringify(input.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => {
        controller.abort();
      };
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
