/**
 * Zero-dependency TypeScript SDK for the Google Analytics Hub API v1.
 *
 * Built exclusively on Web Standards (`fetch`, `URL`, `URLSearchParams`,
 * `Headers`, `AbortController`) with no runtime npm dependencies.
 *
 * {@link SDK_ENDPOINTS} covers 100% of the operations declared in
 * `specs/valid/apisguru-apis-googleapis.com-analyticshub-v1-openapi.json`.
 */
import type {
  DataExchange,
  GetIamPolicyRequest,
  JsonObject,
  ListDataExchangesResponse,
  Listing,
  ListListingsResponse,
  ListOrgDataExchangesResponse,
  ListSharedResourceSubscriptionsResponse,
  ListSubscriptionsResponse,
  Operation,
  Policy,
  RefreshSubscriptionRequest,
  RevokeSubscriptionRequest,
  RevokeSubscriptionResponse,
  SetIamPolicyRequest,
  SubscribeListingRequest,
  SubscribeListingResponse,
  Subscription,
  TestIamPermissionsRequest,
  TestIamPermissionsResponse,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Google's common system query parameters, accepted by every operation. */
export type CommonQueryParams = {
  /** `$.xgafv` - V1 error format. */
  xgafv?: "1" | "2";
  /** OAuth access token passed as a query parameter. */
  accessToken?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for server-side quota purposes. */
  quotaUser?: string;
  /** Upload protocol for media uploads. */
  uploadProtocol?: string;
  /** Legacy upload protocol. */
  uploadType?: string;
};

/** A plain query parameter bag. */
export type QueryParams = Record<string, string | number | boolean | undefined>;

/** Paging parameters shared by collection operations. */
export interface PageParams {
  pageSize?: number;
  pageToken?: string;
}

/** Options accepted by {@link AnalyticsHubClient} methods. */
export interface CallOptions {
  /** Google common system parameters. */
  common?: CommonQueryParams;
  /** Extra query parameters merged into the request. */
  query?: QueryParams;
  /** Extra request headers. */
  headers?: Record<string, string>;
  /** Abort signal cancelling the request. */
  signal?: AbortSignal;
}

/** Configuration for {@link AnalyticsHubClient}. */
export interface AnalyticsHubClientOptions {
  /** API root, defaults to `https://analyticshub.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth bearer token. */
  token?: string;
  /** Async OAuth bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 100. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Error thrown for any non-2xx response or transport failure. */
export class AnalyticsHubError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AnalyticsHubError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://analyticshub.googleapis.com";
const MAX_RETRY_AFTER_MS = 5_000;

const COMMON_QUERY_KEYS: ReadonlyArray<readonly [keyof CommonQueryParams, string]> = [
  ["xgafv", "$.xgafv"],
  ["accessToken", "access_token"],
  ["alt", "alt"],
  ["callback", "callback"],
  ["fields", "fields"],
  ["key", "key"],
  ["oauthToken", "oauth_token"],
  ["prettyPrint", "prettyPrint"],
  ["quotaUser", "quotaUser"],
  ["uploadProtocol", "upload_protocol"],
  ["uploadType", "uploadType"],
];

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes a Google resource name used as a path parameter.
 *
 * Resource names are slash-delimited (`projects/1/locations/US/...`), so each
 * segment is validated and encoded individually: empty, `.` and `..` segments,
 * backslashes and control characters are rejected to prevent path traversal.
 */
export function encodeResourcePath(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("\\") || raw.includes("\u0000")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const encoded: string[] = [];
  for (const segment of raw.split("/")) {
    if (segment.length === 0) {
      throw new Error(`Unsafe path parameter (empty segment): ${raw}`);
    }
    if (segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter (relative segment): ${raw}`);
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
}

/**
 * Resolves a templated path against the configured base URL and appends query
 * parameters. Rejects any input that could escape the configured origin.
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string>,
  query?: QueryParams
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
    return encodeResourcePath(value);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function flattenQuery(common: CommonQueryParams | undefined, extra: QueryParams | undefined, apiKey: string | undefined): QueryParams {
  const out: QueryParams = {};
  for (const [prop, wire] of COMMON_QUERY_KEYS) {
    const value = common?.[prop];
    if (value !== undefined) {
      out[wire] = value;
    }
  }
  if (apiKey !== undefined && out.key === undefined) {
    out.key = apiKey;
  }
  if (extra) {
    for (const [key, value] of Object.entries(extra)) {
      if (value !== undefined) {
        out[key] = value;
      }
    }
  }
  return out;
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

function isRetryable(err: unknown): boolean {
  if (err instanceof AnalyticsHubError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error && err.name !== "AbortError";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Analytics Hub API v1. */
export class AnalyticsHubClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly apiKey?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: AnalyticsHubClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(
    method: string,
    pathTemplate: string,
    pathParams?: Record<string, string>,
    body?: unknown,
    options: CallOptions = {}
  ): Promise<T> {
    const query = flattenQuery(options.common, options.query, this.apiKey);
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, body, options);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof AnalyticsHubError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * 2 ** attempt;
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, body: unknown, options: CallOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (options.headers) {
      for (const [key, value] of Object.entries(options.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const onAbort = (): void => controller.abort();
    if (options.signal) {
      if (options.signal.aborted) {
        clearTimeout(timer);
        throw new DOMException("Request aborted", "AbortError");
      }
      options.signal.addEventListener("abort", onAbort, { once: true });
    }
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new AnalyticsHubError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
      }
      throw error;
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", onAbort);
    }
  }

  // ---- operations on {name} ----------------------------------------------

  /** `DELETE /v1/{name}` - Deletes a subscription. */
  deleteSubscription(name: string, options?: CallOptions): Promise<Operation> {
    return this.request<Operation>("DELETE", "/v1/{name}", { name }, undefined, options);
  }

  /** `GET /v1/{name}` - Gets the details of a subscription. */
  getSubscription(name: string, options?: CallOptions): Promise<Subscription> {
    return this.request<Subscription>("GET", "/v1/{name}", { name }, undefined, options);
  }

  /** `PATCH /v1/{name}` - Updates an existing listing. */
  patchListing(name: string, body: Listing, query?: { updateMask?: string }, options?: CallOptions): Promise<Listing> {
    return this.request<Listing>("PATCH", "/v1/{name}", { name }, body, {
      ...options,
      query: { ...options?.query, ...query },
    });
  }

  /** `POST /v1/{name}:refresh` - Refreshes a subscription to a data exchange. */
  refreshSubscription(name: string, body: RefreshSubscriptionRequest = {}, options?: CallOptions): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:refresh", { name }, body, options);
  }

  /** `POST /v1/{name}:revoke` - Revokes a subscription. */
  revokeSubscription(
    name: string,
    body: RevokeSubscriptionRequest = {},
    options?: CallOptions
  ): Promise<RevokeSubscriptionResponse> {
    return this.request<RevokeSubscriptionResponse>("POST", "/v1/{name}:revoke", { name }, body, options);
  }

  /** `POST /v1/{name}:subscribe` - Subscribes to a listing. */
  subscribeListing(name: string, body: SubscribeListingRequest, options?: CallOptions): Promise<SubscribeListingResponse> {
    return this.request<SubscribeListingResponse>("POST", "/v1/{name}:subscribe", { name }, body, options);
  }

  // ---- data exchanges -----------------------------------------------------

  /** `GET /v1/{organization}/dataExchanges` - Lists data exchanges across an organization. */
  listOrgDataExchanges(
    organization: string,
    params: PageParams = {},
    options?: CallOptions
  ): Promise<ListOrgDataExchangesResponse> {
    return this.request<ListOrgDataExchangesResponse>("GET", "/v1/{organization}/dataExchanges", { organization }, undefined, {
      ...options,
      query: { ...options?.query, ...params },
    });
  }

  /** `GET /v1/{parent}/dataExchanges` - Lists data exchanges in a project and location. */
  listDataExchanges(parent: string, params: PageParams = {}, options?: CallOptions): Promise<ListDataExchangesResponse> {
    return this.request<ListDataExchangesResponse>("GET", "/v1/{parent}/dataExchanges", { parent }, undefined, {
      ...options,
      query: { ...options?.query, ...params },
    });
  }

  /** `POST /v1/{parent}/dataExchanges` - Creates a data exchange. */
  createDataExchange(
    parent: string,
    body: DataExchange,
    query?: { dataExchangeId?: string },
    options?: CallOptions
  ): Promise<DataExchange> {
    return this.request<DataExchange>("POST", "/v1/{parent}/dataExchanges", { parent }, body, {
      ...options,
      query: { ...options?.query, ...query },
    });
  }

  // ---- listings -----------------------------------------------------------

  /** `GET /v1/{parent}/listings` - Lists listings in a data exchange. */
  listListings(parent: string, params: PageParams = {}, options?: CallOptions): Promise<ListListingsResponse> {
    return this.request<ListListingsResponse>("GET", "/v1/{parent}/listings", { parent }, undefined, {
      ...options,
      query: { ...options?.query, ...params },
    });
  }

  /** `POST /v1/{parent}/listings` - Creates a listing. */
  createListing(
    parent: string,
    body: Listing,
    query?: { listingId?: string },
    options?: CallOptions
  ): Promise<Listing> {
    return this.request<Listing>("POST", "/v1/{parent}/listings", { parent }, body, {
      ...options,
      query: { ...options?.query, ...query },
    });
  }

  // ---- subscriptions collection ------------------------------------------

  /** `GET /v1/{parent}/subscriptions` - Lists subscriptions in a project and location. */
  listSubscriptions(
    parent: string,
    params: PageParams & { filter?: string } = {},
    options?: CallOptions
  ): Promise<ListSubscriptionsResponse> {
    return this.request<ListSubscriptionsResponse>("GET", "/v1/{parent}/subscriptions", { parent }, undefined, {
      ...options,
      query: { ...options?.query, ...params },
    });
  }

  // ---- IAM ----------------------------------------------------------------

  /** `POST /v1/{resource}:getIamPolicy` - Gets the IAM policy for a subscription. */
  getIamPolicy(resource: string, body: GetIamPolicyRequest = {}, options?: CallOptions): Promise<Policy> {
    return this.request<Policy>("POST", "/v1/{resource}:getIamPolicy", { resource }, body, options);
  }

  /** `GET /v1/{resource}:listSubscriptions` - Lists subscriptions on a data exchange or listing. */
  listSubscriptionsOnResource(
    resource: string,
    params: PageParams & { includeDeletedSubscriptions?: boolean } = {},
    options?: CallOptions
  ): Promise<ListSharedResourceSubscriptionsResponse> {
    return this.request<ListSharedResourceSubscriptionsResponse>(
      "GET",
      "/v1/{resource}:listSubscriptions",
      { resource },
      undefined,
      { ...options, query: { ...options?.query, ...params } }
    );
  }

  /** `POST /v1/{resource}:setIamPolicy` - Sets the IAM policy for a subscription. */
  setIamPolicy(resource: string, body: SetIamPolicyRequest, options?: CallOptions): Promise<Policy> {
    return this.request<Policy>("POST", "/v1/{resource}:setIamPolicy", { resource }, body, options);
  }

  /** `POST /v1/{resource}:testIamPermissions` - Returns the caller's permissions on a resource. */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    options?: CallOptions
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>("POST", "/v1/{resource}:testIamPermissions", { resource }, body, options);
  }

  /** Escape hatch for operations added upstream after this SDK was generated. */
  call<T>(method: string, pathTemplate: string, pathParams?: Record<string, string>, body?: JsonObject): Promise<T> {
    return this.request<T>(method, pathTemplate, pathParams, body);
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "analyticshub.projects.locations.subscriptions.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "analyticshub.projects.locations.subscriptions.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "analyticshub.projects.locations.dataExchanges.listings.patch" },
  { method: "POST", path: "/v1/{name}:refresh", operationId: "analyticshub.projects.locations.subscriptions.refresh" },
  { method: "POST", path: "/v1/{name}:revoke", operationId: "analyticshub.projects.locations.subscriptions.revoke" },
  {
    method: "POST",
    path: "/v1/{name}:subscribe",
    operationId: "analyticshub.projects.locations.dataExchanges.listings.subscribe",
  },
  {
    method: "GET",
    path: "/v1/{organization}/dataExchanges",
    operationId: "analyticshub.organizations.locations.dataExchanges.list",
  },
  { method: "GET", path: "/v1/{parent}/dataExchanges", operationId: "analyticshub.projects.locations.dataExchanges.list" },
  {
    method: "POST",
    path: "/v1/{parent}/dataExchanges",
    operationId: "analyticshub.projects.locations.dataExchanges.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/listings",
    operationId: "analyticshub.projects.locations.dataExchanges.listings.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/listings",
    operationId: "analyticshub.projects.locations.dataExchanges.listings.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/subscriptions",
    operationId: "analyticshub.projects.locations.subscriptions.list",
  },
  {
    method: "POST",
    path: "/v1/{resource}:getIamPolicy",
    operationId: "analyticshub.projects.locations.subscriptions.getIamPolicy",
  },
  {
    method: "GET",
    path: "/v1/{resource}:listSubscriptions",
    operationId: "analyticshub.projects.locations.dataExchanges.listings.listSubscriptions",
  },
  {
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    operationId: "analyticshub.projects.locations.subscriptions.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "analyticshub.projects.locations.dataExchanges.listings.testIamPermissions",
  },
];
