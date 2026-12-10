/**
 * Zero-dependency TypeScript SDK for the Analytics Hub API
 * (`apisguru-apis-googleapis.com-analyticshub-v1beta1-openapi`).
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
  { method: "DELETE", path: "/v1beta1/{name}", operationId: "analyticshub.projects.locations.dataExchanges.listings.delete" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "analyticshub.projects.locations.dataExchanges.listings.get" },
  { method: "PATCH", path: "/v1beta1/{name}", operationId: "analyticshub.projects.locations.dataExchanges.listings.patch" },
  { method: "POST", path: "/v1beta1/{name}:subscribe", operationId: "analyticshub.projects.locations.dataExchanges.listings.subscribe" },
  { method: "GET", path: "/v1beta1/{organization}/dataExchanges", operationId: "analyticshub.organizations.locations.dataExchanges.list" },
  { method: "GET", path: "/v1beta1/{parent}/dataExchanges", operationId: "analyticshub.projects.locations.dataExchanges.list" },
  { method: "POST", path: "/v1beta1/{parent}/dataExchanges", operationId: "analyticshub.projects.locations.dataExchanges.create" },
  { method: "GET", path: "/v1beta1/{parent}/listings", operationId: "analyticshub.projects.locations.dataExchanges.listings.list" },
  { method: "POST", path: "/v1beta1/{parent}/listings", operationId: "analyticshub.projects.locations.dataExchanges.listings.create" },
  { method: "POST", path: "/v1beta1/{resource}:getIamPolicy", operationId: "analyticshub.projects.locations.dataExchanges.listings.getIamPolicy" },
  { method: "POST", path: "/v1beta1/{resource}:setIamPolicy", operationId: "analyticshub.projects.locations.dataExchanges.listings.setIamPolicy" },
  { method: "POST", path: "/v1beta1/{resource}:testIamPermissions", operationId: "analyticshub.projects.locations.dataExchanges.listings.testIamPermissions" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A bag of query-string parameters. */
export type QueryParams = Record<string, QueryValue>;

/** Common Google API system parameters shared by every operation. */
export interface CommonQuery {
  /** V1 error format (`$.xgafv`). */
  xgafv?: "1" | "2";
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying the calling project. */
  key?: string;
  /** Return the response with indentation and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota identifier for server-side applications. */
  quotaUser?: string;
}

/** Paged listing parameters. */
export interface PageParams {
  /** Maximum number of results in a single page. */
  pageSize?: number;
  /** Token from a previous call requesting the next page. */
  pageToken?: string;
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

/** A reference to a shared BigQuery dataset. */
export interface BigQueryDatasetSource {
  dataset?: string;
}

/** A data exchange: a container of listings. */
export interface DataExchange {
  name?: string;
  displayName?: string;
  description?: string;
  documentation?: string;
  icon?: string;
  listingCount?: number;
  primaryContact?: string;
}

/** Publisher details of a listing. */
export interface Publisher {
  name?: string;
  primaryContact?: string;
}

/** Data provider details of a listing. */
export interface DataProvider {
  name?: string;
  primaryContact?: string;
}

/** Restricted export configuration of a linked dataset. */
export interface RestrictedExportConfig {
  enabled?: boolean;
  restrictDirectTableAccess?: boolean;
  restrictQueryResult?: boolean;
}

/** A listing published into a data exchange. */
export interface Listing {
  name?: string;
  displayName?: string;
  description?: string;
  documentation?: string;
  icon?: string;
  primaryContact?: string;
  requestAccess?: string;
  categories?: readonly string[];
  state?: "STATE_UNSPECIFIED" | "ACTIVE";
  bigqueryDataset?: BigQueryDatasetSource;
  dataProvider?: DataProvider;
  publisher?: Publisher;
  restrictedExportConfig?: RestrictedExportConfig;
}

/** Reference identifying a destination BigQuery dataset. */
export interface DestinationDatasetReference {
  datasetId?: string;
  projectId?: string;
}

/** Destination dataset created when subscribing. */
export interface DestinationDataset {
  datasetReference?: DestinationDatasetReference;
  description?: string;
  friendlyName?: string;
  labels?: Record<string, string>;
  location?: string;
}

/** Request body for `POST /v1beta1/{name}:subscribe`. */
export interface SubscribeListingRequest {
  destinationDataset?: DestinationDataset;
}

/** Response of `POST /v1beta1/{name}:subscribe`. */
export interface SubscribeListingResponse {
  [key: string]: unknown;
}

/** A generic empty message. */
export interface Empty {
  [key: string]: unknown;
}

/** An IAM binding of members to a role. */
export interface Binding {
  role?: string;
  members?: readonly string[];
  condition?: Expr;
}

/** A Common Expression Language expression. */
export interface Expr {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

/** An IAM audit configuration. */
export interface AuditConfig {
  service?: string;
  auditLogConfigs?: readonly AuditLogConfig[];
}

/** Audit log configuration for one permission type. */
export interface AuditLogConfig {
  logType?: "LOG_TYPE_UNSPECIFIED" | "ADMIN_READ" | "DATA_WRITE" | "DATA_READ";
  exemptedMembers?: readonly string[];
}

/** An IAM policy. */
export interface Policy {
  version?: number;
  bindings?: readonly Binding[];
  auditConfigs?: readonly AuditConfig[];
  etag?: string;
}

/** Options for `getIamPolicy`. */
export interface GetPolicyOptions {
  requestedPolicyVersion?: number;
}

/** Request body for `POST /v1beta1/{resource}:getIamPolicy`. */
export interface GetIamPolicyRequest {
  options?: GetPolicyOptions;
}

/** Request body for `POST /v1beta1/{resource}:setIamPolicy`. */
export interface SetIamPolicyRequest {
  policy?: Policy;
  updateMask?: string;
}

/** Request body for `POST /v1beta1/{resource}:testIamPermissions`. */
export interface TestIamPermissionsRequest {
  permissions?: readonly string[];
}

/** Response of `POST /v1beta1/{resource}:testIamPermissions`. */
export interface TestIamPermissionsResponse {
  permissions?: readonly string[];
}

/** Response of `GET /v1beta1/{parent}/dataExchanges` and the organization variant. */
export interface ListDataExchangesResponse {
  dataExchanges?: readonly DataExchange[];
  nextPageToken?: string;
}

/** Response of `GET /v1beta1/{organization}/dataExchanges`. */
export type ListOrgDataExchangesResponse = ListDataExchangesResponse;

/** Response of `GET /v1beta1/{parent}/listings`. */
export interface ListListingsResponse {
  listings?: readonly Listing[];
  nextPageToken?: string;
}

/** Constructor options for {@link AnalyticsHubClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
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
  /** Supplies an `Authorization` header value (e.g. `Bearer <token>`). */
  getAccessToken?: () => string | undefined | Promise<string | undefined>;
}

const DEFAULT_BASE_URL = "https://analyticshub.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Encodes a resource name for a URL path, keeping the `/` hierarchy that
 * Google resource names use while escaping every other reserved character.
 */
export function encodeResourcePath(value: string): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  return raw
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error(`Unsafe path segment: ${segment}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeResourcePath(value);
  });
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

function commonQuery(common?: CommonQuery): QueryParams {
  if (!common) {
    return {};
  }
  return {
    "$.xgafv": common.xgafv,
    alt: common.alt,
    fields: common.fields,
    key: common.key,
    prettyPrint: common.prettyPrint,
    quotaUser: common.quotaUser,
  };
}

/**
 * Typed client for the Analytics Hub API.
 *
 * @example
 * const client = new AnalyticsHubClient();
 * const page = await client.listDataExchanges("projects/p/locations/US");
 */
export class AnalyticsHubClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly getAccessToken: (() => string | undefined | Promise<string | undefined>) | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.getAccessToken = options.getAccessToken;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(template: string, pathParams: Record<string, string>, query?: QueryParams): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const relative = fillPath(template, pathParams);
    const url = new URL(`${origin}${new URL(base).pathname.replace(/\/+$/, "")}${relative.startsWith("/") ? relative : `/${relative}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v1beta1/{name}` - deletes a listing. */
  deleteListing(name: string, common?: CommonQuery, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1beta1/{name}", { name }, { query: commonQuery(common), signal: options.signal });
  }

  /** `GET /v1beta1/{name}` - gets the details of a listing. */
  getListing(name: string, common?: CommonQuery, options: RequestOptions = {}): Promise<Listing> {
    return this.request<Listing>("GET", "/v1beta1/{name}", { name }, { query: commonQuery(common), signal: options.signal });
  }

  /** `PATCH /v1beta1/{name}` - updates an existing listing. */
  patchListing(
    name: string,
    body: Listing,
    params: { updateMask?: string } & CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Listing> {
    return this.request<Listing>("PATCH", "/v1beta1/{name}", { name }, {
      query: { ...commonQuery(params), updateMask: params.updateMask },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1beta1/{name}:subscribe` - subscribes to a listing. */
  subscribeListing(
    name: string,
    body: SubscribeListingRequest = {},
    common?: CommonQuery,
    options: RequestOptions = {}
  ): Promise<SubscribeListingResponse> {
    return this.request<SubscribeListingResponse>("POST", "/v1beta1/{name}:subscribe", { name }, {
      query: commonQuery(common),
      body,
      signal: options.signal,
    });
  }

  /** `GET /v1beta1/{organization}/dataExchanges` - lists data exchanges for an organization. */
  listOrganizationDataExchanges(
    organization: string,
    params: PageParams & CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<ListOrgDataExchangesResponse> {
    return this.request<ListOrgDataExchangesResponse>("GET", "/v1beta1/{organization}/dataExchanges", { organization }, {
      query: { ...commonQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `GET /v1beta1/{parent}/dataExchanges` - lists data exchanges in a project and location. */
  listDataExchanges(
    parent: string,
    params: PageParams & CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<ListDataExchangesResponse> {
    return this.request<ListDataExchangesResponse>("GET", "/v1beta1/{parent}/dataExchanges", { parent }, {
      query: { ...commonQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `POST /v1beta1/{parent}/dataExchanges` - creates a new data exchange. */
  createDataExchange(
    parent: string,
    body: DataExchange,
    params: { dataExchangeId?: string } & CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<DataExchange> {
    return this.request<DataExchange>("POST", "/v1beta1/{parent}/dataExchanges", { parent }, {
      query: { ...commonQuery(params), dataExchangeId: params.dataExchangeId },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v1beta1/{parent}/listings` - lists listings in a data exchange. */
  listListings(
    parent: string,
    params: PageParams & CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<ListListingsResponse> {
    return this.request<ListListingsResponse>("GET", "/v1beta1/{parent}/listings", { parent }, {
      query: { ...commonQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `POST /v1beta1/{parent}/listings` - creates a new listing. */
  createListing(
    parent: string,
    body: Listing,
    params: { listingId?: string } & CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Listing> {
    return this.request<Listing>("POST", "/v1beta1/{parent}/listings", { parent }, {
      query: { ...commonQuery(params), listingId: params.listingId },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1beta1/{resource}:getIamPolicy` - gets the IAM policy. */
  getIamPolicy(
    resource: string,
    body: GetIamPolicyRequest = {},
    common?: CommonQuery,
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>("POST", "/v1beta1/{resource}:getIamPolicy", { resource }, {
      query: commonQuery(common),
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1beta1/{resource}:setIamPolicy` - sets the IAM policy. */
  setIamPolicy(
    resource: string,
    body: SetIamPolicyRequest,
    common?: CommonQuery,
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>("POST", "/v1beta1/{resource}:setIamPolicy", { resource }, {
      query: commonQuery(common),
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1beta1/{resource}:testIamPermissions` - returns the caller's permissions. */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    common?: CommonQuery,
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>("POST", "/v1beta1/{resource}:testIamPermissions", { resource }, {
      query: commonQuery(common),
      body,
      signal: options.signal,
    });
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    opts: { query?: QueryParams; body?: unknown; signal?: AbortSignal }
  ): Promise<T> {
    const url = this.buildUrl(template, pathParams, opts.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      opts.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.getAccessToken) {
          const token = await this.getAccessToken();
          if (token) {
            headers.set("Authorization", sanitizeHeaderValue(token));
          }
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (opts.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(opts.body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
        opts.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new AnalyticsHubClient(options)`. */
export function createClient(options: ClientOptions = {}): AnalyticsHubClient {
  return new AnalyticsHubClient(options);
}
