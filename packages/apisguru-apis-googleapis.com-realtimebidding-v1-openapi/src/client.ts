/**
 * Zero-dependency TypeScript SDK for the Google Real-time Bidding API
 * (`apisguru-apis-googleapis.com-realtimebidding-v1-openapi`).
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
  { method: "GET", path: "/v1/bidders", operationId: "realtimebidding.bidders.list" },
  { method: "GET", path: "/v1/buyers", operationId: "realtimebidding.buyers.list" },
  { method: "DELETE", path: "/v1/{name}", operationId: "realtimebidding.bidders.pretargetingConfigs.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "realtimebidding.buyers.userLists.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "realtimebidding.buyers.creatives.patch" },
  { method: "PUT", path: "/v1/{name}", operationId: "realtimebidding.buyers.userLists.update" },
  {
    method: "POST",
    path: "/v1/{name}:activate",
    operationId: "realtimebidding.bidders.pretargetingConfigs.activate",
  },
  { method: "POST", path: "/v1/{name}:close", operationId: "realtimebidding.buyers.userLists.close" },
  {
    method: "GET",
    path: "/v1/{name}:getRemarketingTag",
    operationId: "realtimebidding.buyers.userLists.getRemarketingTag",
  },
  { method: "POST", path: "/v1/{name}:open", operationId: "realtimebidding.buyers.userLists.open" },
  {
    method: "POST",
    path: "/v1/{name}:suspend",
    operationId: "realtimebidding.bidders.pretargetingConfigs.suspend",
  },
  { method: "GET", path: "/v1/{parent}/creatives", operationId: "realtimebidding.buyers.creatives.list" },
  { method: "POST", path: "/v1/{parent}/creatives", operationId: "realtimebidding.buyers.creatives.create" },
  {
    method: "POST",
    path: "/v1/{parent}/creatives:watch",
    operationId: "realtimebidding.bidders.creatives.watch",
  },
  { method: "GET", path: "/v1/{parent}/endpoints", operationId: "realtimebidding.bidders.endpoints.list" },
  {
    method: "GET",
    path: "/v1/{parent}/pretargetingConfigs",
    operationId: "realtimebidding.bidders.pretargetingConfigs.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/pretargetingConfigs",
    operationId: "realtimebidding.bidders.pretargetingConfigs.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/publisherConnections",
    operationId: "realtimebidding.bidders.publisherConnections.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/publisherConnections:batchApprove",
    operationId: "realtimebidding.bidders.publisherConnections.batchApprove",
  },
  {
    method: "POST",
    path: "/v1/{parent}/publisherConnections:batchReject",
    operationId: "realtimebidding.bidders.publisherConnections.batchReject",
  },
  { method: "GET", path: "/v1/{parent}/userLists", operationId: "realtimebidding.buyers.userLists.list" },
  { method: "POST", path: "/v1/{parent}/userLists", operationId: "realtimebidding.buyers.userLists.create" },
  {
    method: "POST",
    path: "/v1/{pretargetingConfig}:addTargetedApps",
    operationId: "realtimebidding.bidders.pretargetingConfigs.addTargetedApps",
  },
  {
    method: "POST",
    path: "/v1/{pretargetingConfig}:addTargetedPublishers",
    operationId: "realtimebidding.bidders.pretargetingConfigs.addTargetedPublishers",
  },
  {
    method: "POST",
    path: "/v1/{pretargetingConfig}:addTargetedSites",
    operationId: "realtimebidding.bidders.pretargetingConfigs.addTargetedSites",
  },
  {
    method: "POST",
    path: "/v1/{pretargetingConfig}:removeTargetedApps",
    operationId: "realtimebidding.bidders.pretargetingConfigs.removeTargetedApps",
  },
  {
    method: "POST",
    path: "/v1/{pretargetingConfig}:removeTargetedPublishers",
    operationId: "realtimebidding.bidders.pretargetingConfigs.removeTargetedPublishers",
  },
  {
    method: "POST",
    path: "/v1/{pretargetingConfig}:removeTargetedSites",
    operationId: "realtimebidding.bidders.pretargetingConfigs.removeTargetedSites",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Loose JSON object used for request payloads. */
export type JsonObject = Record<string, unknown>;

/** Query parameters shared by every Google API operation. */
export type CommonParams = {
  /** V1 error format. */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota-purpose opaque string. */
  quotaUser?: string;
  /** Upload protocol for media. */
  uploadProtocol?: string;
  /** Legacy upload protocol. */
  uploadType?: string;
};

/** Parameters for collection listing operations. */
export type PageParams = CommonParams & { pageSize?: number; pageToken?: string };

/** Parameters addressing a single resource by `name`. */
export type NameParams = CommonParams & { name: string };

/** Parameters addressing a collection by `parent` with pagination. */
export type ParentPageParams = CommonParams & {
  parent: string;
  pageSize?: number;
  pageToken?: string;
};

/** Parameters addressing a collection by `parent`. */
export type ParentParams = CommonParams & { parent: string };

/** Parameters addressing a pretargeting configuration. */
export type PretargetingParams = CommonParams & { pretargetingConfig: string };

/** Views accepted by creative and user-list read operations. */
export type CreativeView = "CREATIVE_VIEW_UNSPECIFIED" | "SERVING_DECISION_ONLY" | "FULL";

/** Bidder settings. */
export interface Bidder {
  name?: string;
  bypassNonguaranteedDealsPretargeting?: boolean;
  cookieMatchingNetworkId?: string;
  cookieMatchingUrl?: string;
  dealsBillingId?: string;
}

/** RTB buyer account information. */
export interface Buyer {
  name?: string;
  activeCreativeCount?: string;
  bidder?: string;
  billingIds?: string[];
  displayName?: string;
  maximumActiveCreativeCount?: string;
}

/** Bidder endpoint that receives bid requests. */
export interface BidderEndpoint {
  name?: string;
  bidProtocol?: string;
  maximumQps?: string;
  tradingLocation?: string;
  url?: string;
}

/** An exchange connection to a publisher. */
export interface PublisherConnection {
  name?: string;
  biddingState?: string;
  createTime?: string;
  displayName?: string;
  publisherPlatform?: string;
}

/** A pretargeting configuration. */
export interface PretargetingConfig {
  name?: string;
  displayName?: string;
  billingId?: string;
  state?: string;
  maximumQps?: string;
}

/** An Authorized Buyers user list. */
export interface UserList {
  name?: string;
  description?: string;
  displayName?: string;
  membershipDurationDays?: string;
  status?: string;
}

/** A creative and its classification data. */
export interface Creative {
  name?: string;
  accountId?: string;
  creativeId?: string;
  advertiserName?: string;
  creativeFormat?: string;
  apiUpdateTime?: string;
}

/** A generic empty message. */
export interface Empty {
  [key: string]: unknown;
}

/** Response for a remarketing tag request. */
export interface GetRemarketingTagResponse {
  snippet?: string;
}

/** A response containing bidders. */
export interface ListBiddersResponse {
  bidders?: Bidder[];
  nextPageToken?: string;
}

/** A response containing buyer account information. */
export interface ListBuyersResponse {
  buyers?: Buyer[];
  nextPageToken?: string;
}

/** A response for listing creatives. */
export interface ListCreativesResponse {
  creatives?: Creative[];
  nextPageToken?: string;
}

/** A response containing bidder endpoints. */
export interface ListEndpointsResponse {
  endpoints?: BidderEndpoint[];
  nextPageToken?: string;
}

/** A response containing pretargeting configurations. */
export interface ListPretargetingConfigsResponse {
  pretargetingConfigs?: PretargetingConfig[];
  nextPageToken?: string;
}

/** A response to a request for listing publisher connections. */
export interface ListPublisherConnectionsResponse {
  publisherConnections?: PublisherConnection[];
  nextPageToken?: string;
}

/** The list user list response. */
export interface ListUserListsResponse {
  userLists?: UserList[];
  nextPageToken?: string;
}

/** Response for watching bidder creatives. */
export interface WatchCreativesResponse {
  subscription?: string;
  topic?: string;
}

/** Response for batch approving publisher connections. */
export interface BatchApprovePublisherConnectionsResponse {
  publisherConnections?: PublisherConnection[];
}

/** Response for batch rejecting publisher connections. */
export interface BatchRejectPublisherConnectionsResponse {
  publisherConnections?: PublisherConnection[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth access token sent as the `access_token` query parameter. */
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

const DEFAULT_BASE_URL = "https://realtimebidding.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const WIRE_NAMES: Record<string, string> = {
  xgafv: "$.xgafv",
  accessToken: "access_token",
  oauthToken: "oauth_token",
  uploadProtocol: "upload_protocol",
};

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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

function encodePathValue(value: string): string {
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathValue(value);
  });
}

/**
 * Typed client for the Google Real-time Bidding API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const bidders = await client.biddersList({ pageSize: 10 });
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
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(relative.slice(1)) || /[\r\n\\]/.test(relative)) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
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

  /** `GET /v1/bidders` — lists all bidder accounts that belong to the caller. */
  async biddersList(params: PageParams = {}, options: RequestOptions = {}): Promise<ListBiddersResponse> {
    return this.call<ListBiddersResponse>("GET", "/v1/bidders", {}, params, options);
  }

  /** `GET /v1/buyers` — lists all buyer accounts the caller may manage. */
  async buyersList(params: PageParams = {}, options: RequestOptions = {}): Promise<ListBuyersResponse> {
    return this.call<ListBuyersResponse>("GET", "/v1/buyers", {}, params, options);
  }

  /** `DELETE /v1/{name}` — deletes a pretargeting configuration. */
  async pretargetingConfigsDelete(params: NameParams, options: RequestOptions = {}): Promise<Empty> {
    return this.call<Empty>("DELETE", "/v1/{name}", { name: params.name }, params, options);
  }

  /** `GET /v1/{name}` — gets a user list by its name. */
  async userListsGet(
    params: NameParams & { view?: CreativeView },
    options: RequestOptions = {}
  ): Promise<UserList> {
    return this.call<UserList>("GET", "/v1/{name}", { name: params.name }, params, options);
  }

  /** `PATCH /v1/{name}` — updates a creative. */
  async creativesPatch(
    params: NameParams & { updateMask?: string; body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<Creative> {
    return this.call<Creative>("PATCH", "/v1/{name}", { name: params.name }, params, options);
  }

  /** `PUT /v1/{name}` — updates the given user list. */
  async userListsUpdate(
    params: NameParams & { body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<UserList> {
    return this.call<UserList>("PUT", "/v1/{name}", { name: params.name }, params, options);
  }

  /** `POST /v1/{name}:activate` — activates a pretargeting configuration. */
  async pretargetingConfigsActivate(
    params: NameParams & { body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<PretargetingConfig> {
    return this.call<PretargetingConfig>(
      "POST",
      "/v1/{name}:activate",
      { name: params.name },
      params,
      options
    );
  }

  /** `POST /v1/{name}:close` — closes a user list. */
  async userListsClose(
    params: NameParams & { body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<UserList> {
    return this.call<UserList>("POST", "/v1/{name}:close", { name: params.name }, params, options);
  }

  /** `GET /v1/{name}:getRemarketingTag` — gets a remarketing tag. */
  async userListsGetRemarketingTag(
    params: NameParams,
    options: RequestOptions = {}
  ): Promise<GetRemarketingTagResponse> {
    return this.call<GetRemarketingTagResponse>(
      "GET",
      "/v1/{name}:getRemarketingTag",
      { name: params.name },
      params,
      options
    );
  }

  /** `POST /v1/{name}:open` — opens a user list. */
  async userListsOpen(
    params: NameParams & { body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<UserList> {
    return this.call<UserList>("POST", "/v1/{name}:open", { name: params.name }, params, options);
  }

  /** `POST /v1/{name}:suspend` — suspends a pretargeting configuration. */
  async pretargetingConfigsSuspend(
    params: NameParams & { body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<PretargetingConfig> {
    return this.call<PretargetingConfig>(
      "POST",
      "/v1/{name}:suspend",
      { name: params.name },
      params,
      options
    );
  }

  /** `GET /v1/{parent}/creatives` — lists creatives. */
  async creativesList(
    params: ParentParams & {
      filter?: string;
      pageSize?: number;
      pageToken?: string;
      view?: CreativeView;
    },
    options: RequestOptions = {}
  ): Promise<ListCreativesResponse> {
    return this.call<ListCreativesResponse>(
      "GET",
      "/v1/{parent}/creatives",
      { parent: params.parent },
      params,
      options
    );
  }

  /** `POST /v1/{parent}/creatives` — creates a creative. */
  async creativesCreate(
    params: ParentParams & { body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<Creative> {
    return this.call<Creative>(
      "POST",
      "/v1/{parent}/creatives",
      { parent: params.parent },
      params,
      options
    );
  }

  /** `POST /v1/{parent}/creatives:watch` — watches creatives for a bidder. */
  async biddersCreativesWatch(
    params: ParentParams & { body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<WatchCreativesResponse> {
    return this.call<WatchCreativesResponse>(
      "POST",
      "/v1/{parent}/creatives:watch",
      { parent: params.parent },
      params,
      options
    );
  }

  /** `GET /v1/{parent}/endpoints` — lists all the bidder's endpoints. */
  async endpointsList(
    params: ParentPageParams,
    options: RequestOptions = {}
  ): Promise<ListEndpointsResponse> {
    return this.call<ListEndpointsResponse>(
      "GET",
      "/v1/{parent}/endpoints",
      { parent: params.parent },
      params,
      options
    );
  }

  /** `GET /v1/{parent}/pretargetingConfigs` — lists pretargeting configurations. */
  async pretargetingConfigsList(
    params: ParentPageParams,
    options: RequestOptions = {}
  ): Promise<ListPretargetingConfigsResponse> {
    return this.call<ListPretargetingConfigsResponse>(
      "GET",
      "/v1/{parent}/pretargetingConfigs",
      { parent: params.parent },
      params,
      options
    );
  }

  /** `POST /v1/{parent}/pretargetingConfigs` — creates a pretargeting configuration. */
  async pretargetingConfigsCreate(
    params: ParentParams & { body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<PretargetingConfig> {
    return this.call<PretargetingConfig>(
      "POST",
      "/v1/{parent}/pretargetingConfigs",
      { parent: params.parent },
      params,
      options
    );
  }

  /** `GET /v1/{parent}/publisherConnections` — lists publisher connections. */
  async publisherConnectionsList(
    params: ParentParams & {
      filter?: string;
      orderBy?: string;
      pageSize?: number;
      pageToken?: string;
    },
    options: RequestOptions = {}
  ): Promise<ListPublisherConnectionsResponse> {
    return this.call<ListPublisherConnectionsResponse>(
      "GET",
      "/v1/{parent}/publisherConnections",
      { parent: params.parent },
      params,
      options
    );
  }

  /** `POST /v1/{parent}/publisherConnections:batchApprove` — approves connections. */
  async publisherConnectionsBatchApprove(
    params: ParentParams & { body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<BatchApprovePublisherConnectionsResponse> {
    return this.call<BatchApprovePublisherConnectionsResponse>(
      "POST",
      "/v1/{parent}/publisherConnections:batchApprove",
      { parent: params.parent },
      params,
      options
    );
  }

  /** `POST /v1/{parent}/publisherConnections:batchReject` — rejects connections. */
  async publisherConnectionsBatchReject(
    params: ParentParams & { body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<BatchRejectPublisherConnectionsResponse> {
    return this.call<BatchRejectPublisherConnectionsResponse>(
      "POST",
      "/v1/{parent}/publisherConnections:batchReject",
      { parent: params.parent },
      params,
      options
    );
  }

  /** `GET /v1/{parent}/userLists` — lists the user lists visible to the caller. */
  async userListsList(
    params: ParentPageParams,
    options: RequestOptions = {}
  ): Promise<ListUserListsResponse> {
    return this.call<ListUserListsResponse>(
      "GET",
      "/v1/{parent}/userLists",
      { parent: params.parent },
      params,
      options
    );
  }

  /** `POST /v1/{parent}/userLists` — creates a new user list. */
  async userListsCreate(
    params: ParentParams & { body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<UserList> {
    return this.call<UserList>(
      "POST",
      "/v1/{parent}/userLists",
      { parent: params.parent },
      params,
      options
    );
  }

  /** `POST /v1/{pretargetingConfig}:addTargetedApps` — adds targeted apps. */
  async pretargetingConfigsAddTargetedApps(
    params: PretargetingParams & { body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<PretargetingConfig> {
    return this.call<PretargetingConfig>(
      "POST",
      "/v1/{pretargetingConfig}:addTargetedApps",
      { pretargetingConfig: params.pretargetingConfig },
      params,
      options
    );
  }

  /** `POST /v1/{pretargetingConfig}:addTargetedPublishers` — adds targeted publishers. */
  async pretargetingConfigsAddTargetedPublishers(
    params: PretargetingParams & { body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<PretargetingConfig> {
    return this.call<PretargetingConfig>(
      "POST",
      "/v1/{pretargetingConfig}:addTargetedPublishers",
      { pretargetingConfig: params.pretargetingConfig },
      params,
      options
    );
  }

  /** `POST /v1/{pretargetingConfig}:addTargetedSites` — adds targeted sites. */
  async pretargetingConfigsAddTargetedSites(
    params: PretargetingParams & { body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<PretargetingConfig> {
    return this.call<PretargetingConfig>(
      "POST",
      "/v1/{pretargetingConfig}:addTargetedSites",
      { pretargetingConfig: params.pretargetingConfig },
      params,
      options
    );
  }

  /** `POST /v1/{pretargetingConfig}:removeTargetedApps` — removes targeted apps. */
  async pretargetingConfigsRemoveTargetedApps(
    params: PretargetingParams & { body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<PretargetingConfig> {
    return this.call<PretargetingConfig>(
      "POST",
      "/v1/{pretargetingConfig}:removeTargetedApps",
      { pretargetingConfig: params.pretargetingConfig },
      params,
      options
    );
  }

  /** `POST /v1/{pretargetingConfig}:removeTargetedPublishers` — removes targeted publishers. */
  async pretargetingConfigsRemoveTargetedPublishers(
    params: PretargetingParams & { body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<PretargetingConfig> {
    return this.call<PretargetingConfig>(
      "POST",
      "/v1/{pretargetingConfig}:removeTargetedPublishers",
      { pretargetingConfig: params.pretargetingConfig },
      params,
      options
    );
  }

  /** `POST /v1/{pretargetingConfig}:removeTargetedSites` — removes targeted sites. */
  async pretargetingConfigsRemoveTargetedSites(
    params: PretargetingParams & { body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<PretargetingConfig> {
    return this.call<PretargetingConfig>(
      "POST",
      "/v1/{pretargetingConfig}:removeTargetedSites",
      { pretargetingConfig: params.pretargetingConfig },
      params,
      options
    );
  }

  private async call<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    params: object,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(pathTemplate, pathParams);
    const fields = params as Record<string, unknown>;
    const query: Record<string, QueryValue> = {};
    for (const [key, value] of Object.entries(fields)) {
      if (key === "body" || key in pathParams) continue;
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        query[WIRE_NAMES[key] ?? key] = value;
      }
    }
    query["access_token"] = query["access_token"] ?? this.accessToken;
    const body = fields["body"];
    const url = this.buildUrl(path, query);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: body === undefined ? undefined : JSON.stringify(body),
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
