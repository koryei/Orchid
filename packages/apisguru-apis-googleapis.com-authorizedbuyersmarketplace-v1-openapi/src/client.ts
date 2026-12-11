/**
 * Zero-dependency TypeScript SDK for the Authorized Buyers Marketplace API
 * (`apisguru-apis-googleapis.com-authorizedbuyersmarketplace-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document (27 endpoints). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1/{auctionPackage}:subscribeClients", operationId: "authorizedbuyersmarketplace.buyers.auctionPackages.subscribeClients" },
  { method: "POST", path: "/v1/{auctionPackage}:unsubscribeClients", operationId: "authorizedbuyersmarketplace.buyers.auctionPackages.unsubscribeClients" },
  { method: "POST", path: "/v1/{buyer}/proposals:sendRfp", operationId: "authorizedbuyersmarketplace.buyers.proposals.sendRfp" },
  { method: "POST", path: "/v1/{deal}:addCreative", operationId: "authorizedbuyersmarketplace.buyers.finalizedDeals.addCreative" },
  { method: "POST", path: "/v1/{deal}:setReadyToServe", operationId: "authorizedbuyersmarketplace.buyers.finalizedDeals.setReadyToServe" },
  { method: "DELETE", path: "/v1/{name}", operationId: "authorizedbuyersmarketplace.buyers.clients.users.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "authorizedbuyersmarketplace.buyers.publisherProfiles.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "authorizedbuyersmarketplace.buyers.proposals.deals.patch" },
  { method: "POST", path: "/v1/{name}:accept", operationId: "authorizedbuyersmarketplace.buyers.proposals.accept" },
  { method: "POST", path: "/v1/{name}:activate", operationId: "authorizedbuyersmarketplace.buyers.clients.users.activate" },
  { method: "POST", path: "/v1/{name}:deactivate", operationId: "authorizedbuyersmarketplace.buyers.clients.users.deactivate" },
  { method: "POST", path: "/v1/{name}:pause", operationId: "authorizedbuyersmarketplace.buyers.finalizedDeals.pause" },
  { method: "POST", path: "/v1/{name}:resume", operationId: "authorizedbuyersmarketplace.buyers.finalizedDeals.resume" },
  { method: "POST", path: "/v1/{name}:subscribe", operationId: "authorizedbuyersmarketplace.buyers.auctionPackages.subscribe" },
  { method: "POST", path: "/v1/{name}:unsubscribe", operationId: "authorizedbuyersmarketplace.buyers.auctionPackages.unsubscribe" },
  { method: "GET", path: "/v1/{parent}/auctionPackages", operationId: "authorizedbuyersmarketplace.buyers.auctionPackages.list" },
  { method: "GET", path: "/v1/{parent}/clients", operationId: "authorizedbuyersmarketplace.buyers.clients.list" },
  { method: "POST", path: "/v1/{parent}/clients", operationId: "authorizedbuyersmarketplace.buyers.clients.create" },
  { method: "GET", path: "/v1/{parent}/deals", operationId: "authorizedbuyersmarketplace.buyers.proposals.deals.list" },
  { method: "POST", path: "/v1/{parent}/deals:batchUpdate", operationId: "authorizedbuyersmarketplace.buyers.proposals.deals.batchUpdate" },
  { method: "GET", path: "/v1/{parent}/finalizedDeals", operationId: "authorizedbuyersmarketplace.buyers.finalizedDeals.list" },
  { method: "GET", path: "/v1/{parent}/proposals", operationId: "authorizedbuyersmarketplace.buyers.proposals.list" },
  { method: "GET", path: "/v1/{parent}/publisherProfiles", operationId: "authorizedbuyersmarketplace.buyers.publisherProfiles.list" },
  { method: "GET", path: "/v1/{parent}/users", operationId: "authorizedbuyersmarketplace.buyers.clients.users.list" },
  { method: "POST", path: "/v1/{parent}/users", operationId: "authorizedbuyersmarketplace.buyers.clients.users.create" },
  { method: "POST", path: "/v1/{proposal}:addNote", operationId: "authorizedbuyersmarketplace.buyers.proposals.addNote" },
  { method: "POST", path: "/v1/{proposal}:cancelNegotiation", operationId: "authorizedbuyersmarketplace.buyers.proposals.cancelNegotiation" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Loose JSON object used for request payloads. */
export type JsonObject = Record<string, unknown>;

/* ------------------------------------------------------------------ */
/* Resource and request types                                          */
/* ------------------------------------------------------------------ */

export interface AdSize {
  readonly type?: string;
  readonly width?: string;
  readonly height?: string;
}

export interface Contact {
  readonly displayName?: string;
  readonly email?: string;
}

export interface Money {
  readonly currencyCode?: string;
  readonly units?: string;
  readonly nanos?: number;
}

export interface Price {
  readonly amount?: Money;
  readonly type?: string;
}

export interface CriteriaTargeting {
  readonly excludedCriteriaIds?: readonly string[];
  readonly targetedCriteriaIds?: readonly string[];
}

export interface AdSlotSizeList {
  readonly sizes?: readonly AdSize[];
}

export interface InventorySizeTargeting {
  readonly excludedInventorySizes?: readonly AdSize[];
  readonly targetedInventorySizes?: readonly AdSize[];
}

export interface PreferredDealTerms {
  readonly fixedPrice?: Price;
}

export interface ProgrammaticGuaranteedTerms {
  readonly fixedPrice?: Price;
  readonly guaranteedLooks?: string;
  readonly impressionCap?: string;
  readonly minimumDailyLooks?: string;
  readonly percentShareOfVoice?: string;
  readonly reservationType?: string;
}

export interface Note {
  readonly note?: string;
  readonly createTime?: string;
  readonly creatorRole?: string;
}

export interface TimeZone {
  readonly id?: string;
  readonly version?: string;
}

export interface MarketplaceTargeting {
  readonly daypartTargeting?: JsonObject;
  readonly geoTargeting?: CriteriaTargeting;
  readonly inventorySizeTargeting?: InventorySizeTargeting;
  readonly inventoryTypeTargeting?: JsonObject;
  readonly placementTargeting?: JsonObject;
  readonly technologyTargeting?: JsonObject;
  readonly userListTargeting?: CriteriaTargeting;
  readonly videoTargeting?: JsonObject;
}

export interface DealPausingInfo {
  readonly pauseReason?: string;
  readonly pauseRole?: string;
  readonly pausingConsented?: boolean;
}

export interface RtbMetrics {
  readonly adImpressions7Days?: string;
  readonly bidRate7Days?: number;
  readonly bidRequests7Days?: string;
  readonly bids7Days?: string;
  readonly filteredBidRate7Days?: number;
  readonly mustBidRateCurrentMonth?: number;
}

export interface Deal {
  readonly name?: string;
  readonly displayName?: string;
  readonly description?: string;
  readonly dealType?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly flightStartTime?: string;
  readonly flightEndTime?: string;
  readonly buyer?: string;
  readonly billedBuyer?: string;
  readonly client?: string;
  readonly publisherProfile?: string;
  readonly proposalRevision?: string;
  readonly estimatedGrossSpend?: Money;
  readonly preferredDealTerms?: PreferredDealTerms;
  readonly privateAuctionTerms?: JsonObject;
  readonly programmaticGuaranteedTerms?: ProgrammaticGuaranteedTerms;
  readonly targeting?: MarketplaceTargeting;
  readonly sellerTimeZone?: TimeZone;
  readonly deliveryControl?: JsonObject;
  readonly creativeRequirements?: JsonObject;
}

export interface FinalizedDeal {
  readonly name?: string;
  readonly deal?: Deal;
  readonly dealServingStatus?: string;
  readonly readyToServe?: boolean;
  readonly dealPausingInfo?: DealPausingInfo;
  readonly rtbMetrics?: RtbMetrics;
}

export interface AuctionPackage {
  readonly name?: string;
  readonly displayName?: string;
  readonly description?: string;
  readonly creator?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly subscribedClients?: readonly string[];
}

export interface Client {
  readonly name?: string;
  readonly displayName?: string;
  readonly partnerClientId?: string;
  readonly role?: string;
  readonly sellerVisible?: boolean;
  readonly state?: string;
}

export interface ClientUser {
  readonly name?: string;
  readonly email?: string;
  readonly state?: string;
}

export interface Proposal {
  readonly name?: string;
  readonly displayName?: string;
  readonly dealType?: string;
  readonly state?: string;
  readonly buyer?: string;
  readonly billedBuyer?: string;
  readonly client?: string;
  readonly publisherProfile?: string;
  readonly proposalRevision?: string;
  readonly isRenegotiating?: boolean;
  readonly originatorRole?: string;
  readonly lastUpdaterOrCommentorRole?: string;
  readonly pausingConsented?: boolean;
  readonly termsAndConditions?: string;
  readonly updateTime?: string;
  readonly notes?: readonly Note[];
  readonly buyerContacts?: readonly Contact[];
  readonly sellerContacts?: readonly Contact[];
  readonly buyerPrivateData?: JsonObject;
}

export interface PublisherProfileMobileApplication {
  readonly appStore?: string;
  readonly externalAppId?: string;
  readonly name?: string;
}

export interface PublisherProfile {
  readonly name?: string;
  readonly displayName?: string;
  readonly audienceDescription?: string;
  readonly directDealsContact?: string;
  readonly domains?: readonly string[];
  readonly isParent?: boolean;
  readonly logoUrl?: string;
  readonly mediaKitUrl?: string;
  readonly mobileApps?: readonly PublisherProfileMobileApplication[];
  readonly overview?: string;
  readonly pitchStatement?: string;
  readonly programmaticDealsContact?: string;
  readonly publisherCode?: string;
  readonly samplePageUrl?: string;
  readonly topHeadlines?: readonly string[];
}

export interface Empty {
  readonly [field: string]: never;
}

export interface ListAuctionPackagesResponse {
  readonly auctionPackages?: readonly AuctionPackage[];
  readonly nextPageToken?: string;
}

export interface ListClientsResponse {
  readonly clients?: readonly Client[];
  readonly nextPageToken?: string;
}

export interface ListClientUsersResponse {
  readonly clientUsers?: readonly ClientUser[];
  readonly nextPageToken?: string;
}

export interface ListDealsResponse {
  readonly deals?: readonly Deal[];
  readonly nextPageToken?: string;
}

export interface ListFinalizedDealsResponse {
  readonly finalizedDeals?: readonly FinalizedDeal[];
  readonly nextPageToken?: string;
}

export interface ListProposalsResponse {
  readonly proposals?: readonly Proposal[];
  readonly nextPageToken?: string;
}

export interface ListPublisherProfilesResponse {
  readonly publisherProfiles?: readonly PublisherProfile[];
  readonly nextPageToken?: string;
}

export interface BatchUpdateDealsResponse {
  readonly deals?: readonly Deal[];
}

export interface UpdateDealRequest {
  readonly deal?: Deal;
  readonly updateMask?: string;
}

export interface BatchUpdateDealsRequest {
  readonly requests?: readonly UpdateDealRequest[];
}

export interface SubscribeClientsRequest {
  readonly clients?: readonly string[];
}

export interface UnsubscribeClientsRequest {
  readonly clients?: readonly string[];
}

export interface SendRfpRequest {
  readonly displayName?: string;
  readonly publisherProfile?: string;
  readonly flightStartTime?: string;
  readonly flightEndTime?: string;
  readonly note?: string;
  readonly client?: string;
  readonly buyerContacts?: readonly Contact[];
  readonly estimatedGrossSpend?: Money;
  readonly geoTargeting?: CriteriaTargeting;
  readonly inventorySizeTargeting?: InventorySizeTargeting;
  readonly preferredDealTerms?: PreferredDealTerms;
  readonly programmaticGuaranteedTerms?: ProgrammaticGuaranteedTerms;
}

export interface AddCreativeRequest {
  readonly creative?: string;
}

export interface AcceptProposalRequest {
  readonly proposalRevision?: string;
}

export interface PauseFinalizedDealRequest {
  readonly reason?: string;
}

export interface AddNoteRequest {
  readonly note?: Note;
}

/* ------------------------------------------------------------------ */
/* Query parameter helpers                                            */
/* ------------------------------------------------------------------ */

/** Google API "system parameters" accepted by every operation. */
export interface CommonQuery {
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

/** Pagination parameters shared by every `list` operation. */
export interface PageQuery {
  readonly pageSize?: number;
  readonly pageToken?: string;
}

function commonQuery(common: CommonQuery | undefined): Record<string, QueryValue> {
  if (!common) {
    return {};
  }
  return {
    "$.xgafv": common.xgafv,
    access_token: common.accessToken,
    alt: common.alt,
    callback: common.callback,
    fields: common.fields,
    key: common.key,
    oauth_token: common.oauthToken,
    prettyPrint: common.prettyPrint,
    quotaUser: common.quotaUser,
    upload_protocol: common.uploadProtocol,
    uploadType: common.uploadType,
  };
}

function pageQuery(page: PageQuery | undefined): Record<string, QueryValue> {
  if (!page) {
    return {};
  }
  return { pageSize: page.pageSize, pageToken: page.pageToken };
}

/* ------------------------------------------------------------------ */
/* Client                                                             */
/* ------------------------------------------------------------------ */

/** Constructor options for {@link AuthorizedBuyersMarketplaceClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Options for the low-level {@link AuthorizedBuyersMarketplaceClient.request}. */
export interface CallOptions extends RequestOptions {
  readonly pathParams?: Readonly<Record<string, string>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://authorizedbuyersmarketplace.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Maximum serialized request body accepted by the client. */
export const MAX_PAYLOAD_BYTES = 1_000_000;
/** Maximum length of a single query-string value. */
export const MAX_QUERY_VALUE_LENGTH = 8_192;
/** Maximum response body size before the request is rejected. */
export const MAX_RESPONSE_BYTES = 8_000_000;
/** Maximum accepted JSON nesting depth for request bodies. */
export const MAX_NESTING_DEPTH = 32;

const REDACTED = "[REDACTED]";
const SECRET_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME_RE = /^[A-Za-z0-9!#$%&'*+\-.^_`|~]+$/;
const SECRET_PATTERN =
  /(access_token|oauth_token|id_token|refresh_token|api_key|apikey|client_secret|password|authorization|token|key)(\s*[=:]\s*|\s+)(Bearer\s+)?[^\s&,;"']+/gi;
const BEARER_PATTERN = /Bearer\s+[A-Za-z0-9._~+/=-]+/gi;
const TRAVERSAL_RE = /(^|[/\\])\.\.?([/\\]|$)/;

/**
 * Remove credentials from any text that may surface in errors, logs or MCP
 * tool results.
 */
export function redactSecrets(text: string): string {
  return text.replace(SECRET_PATTERN, (_match, name: string) => `${name}=${REDACTED}`).replace(BEARER_PATTERN, `Bearer ${REDACTED}`);
}

/** Validate header names/values against CRLF and control-character injection. */
export function sanitizeHeader(name: string, value: string): { name: string; value: string } {
  if (!HEADER_NAME_RE.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value for ${name}`);
  }
  return { name, value };
}

/** Reject `__proto__` / `constructor.prototype` keys and oversized nesting. */
export function assertSafePayload(value: unknown, depth = 0): void {
  if (depth > MAX_NESTING_DEPTH) {
    throw new Error("Payload nesting limit exceeded");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafePayload(item, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (SECRET_KEYS.has(key)) {
        throw new Error(`Blocked prototype-polluting key: ${key}`);
      }
      assertSafePayload(entry, depth + 1);
    }
  }
}

/**
 * Detect a `..` or `.` path segment after fully decoding the value, so
 * `../x`, `%2e%2e/x`, `..%2fx` and `%252e%252e/x` are all caught.
 */
function hasTraversalSegment(value: string): boolean {
  let probe = value;
  for (let round = 0; round < 4; round += 1) {
    if (TRAVERSAL_RE.test(probe)) {
      return true;
    }
    let decoded: string;
    try {
      decoded = decodeURIComponent(probe);
    } catch {
      return false;
    }
    if (decoded === probe) {
      return false;
    }
    probe = decoded;
  }
  return TRAVERSAL_RE.test(probe);
}

/** Encode one path parameter, rejecting traversal, absolute URLs and CRLF. */
export function encodePathParam(key: string, value: string): string {
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${key}`);
  }
  if (hasTraversalSegment(value)) {
    throw new Error(`Path traversal blocked in path parameter: ${key}`);
  }
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value) || /^[/\\]{2}/.test(value)) {
    throw new Error(`Absolute URL blocked in path parameter: ${key}`);
  }
  return encodeURIComponent(value);
}

function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Build an `AbortError` mirroring the DOMException raised by `fetch`. */
export function abortError(): Error {
  const error = new Error("The operation was aborted.");
  error.name = "AbortError";
  return error;
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0 || status === 204 || status === 205) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text.slice(0, 512));
    }
    return text;
  }
}

/**
 * Typed client for the Authorized Buyers Marketplace API.
 *
 * @example
 * const client = new AuthorizedBuyersMarketplaceClient();
 * const page = await client.listProposals("buyers/123");
 */
export class AuthorizedBuyersMarketplaceClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand `{param}` placeholders and build a same-origin URL. */
  buildUrl(
    path: string,
    pathParams: Readonly<Record<string, string>> = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username !== "" || base.password !== "") {
      throw new Error("Credentials in the base URL are not allowed");
    }
    const expanded = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodePathParam(key, value);
    });
    const prefix = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${prefix}${expanded.startsWith("/") ? expanded : `/${expanded}`}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      const text = String(value);
      if (text.length > MAX_QUERY_VALUE_LENGTH) {
        throw new Error(`Query parameter too long: ${key}`);
      }
      if (/[\u0000\r\n]/.test(text)) {
        throw new Error(`Invalid control character in query parameter: ${key}`);
      }
      url.searchParams.set(key, text);
    }
    return url;
  }

  /** Low-level typed request used by every SDK method and MCP tool. */
  async request<T>(method: string, path: string, call: CallOptions = {}): Promise<T> {
    if (call.signal?.aborted) {
      throw abortError();
    }
    const url = this.buildUrl(path, call.pathParams ?? {}, call.query ?? {});
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      const safe = sanitizeHeader(key, value);
      headers.set(safe.name, safe.value);
    }
    headers.set("Accept", "application/json");
    let payload: string | undefined;
    if (call.body !== undefined) {
      assertSafePayload(call.body);
      payload = JSON.stringify(call.body);
      if (payload === undefined) {
        throw new Error("Request body is not JSON serializable");
      }
      if (byteLength(payload) > MAX_PAYLOAD_BYTES) {
        throw new Error("Request payload too large");
      }
      headers.set("Content-Type", "application/json");
    }

    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (call.signal?.aborted) {
        throw abortError();
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      call.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        if (text.length > MAX_RESPONSE_BYTES) {
          throw new ApiError("Response payload too large", response.status, undefined);
        }
        const parsed = parseBody(text, response.ok, response.status);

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
        if (call.signal?.aborted) {
          throw abortError();
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        call.signal?.removeEventListener("abort", forwardAbort);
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

  /* ---------------------------- auction packages --------------------------- */

  /** `POST /v1/{auctionPackage}:subscribeClients` */
  subscribeClients(
    auctionPackage: string,
    body?: SubscribeClientsRequest,
    common?: CommonQuery,
    options: RequestOptions = {}
  ): Promise<AuctionPackage> {
    return this.request<AuctionPackage>("POST", "/v1/{auctionPackage}:subscribeClients", {
      pathParams: { auctionPackage },
      query: commonQuery(common),
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1/{auctionPackage}:unsubscribeClients` */
  unsubscribeClients(
    auctionPackage: string,
    body?: UnsubscribeClientsRequest,
    common?: CommonQuery,
    options: RequestOptions = {}
  ): Promise<AuctionPackage> {
    return this.request<AuctionPackage>("POST", "/v1/{auctionPackage}:unsubscribeClients", {
      pathParams: { auctionPackage },
      query: commonQuery(common),
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1/{name}:subscribe` */
  subscribeAuctionPackage(
    name: string,
    body?: JsonObject,
    common?: CommonQuery,
    options: RequestOptions = {}
  ): Promise<AuctionPackage> {
    return this.request<AuctionPackage>("POST", "/v1/{name}:subscribe", {
      pathParams: { name },
      query: commonQuery(common),
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1/{name}:unsubscribe` */
  unsubscribeAuctionPackage(
    name: string,
    body?: JsonObject,
    common?: CommonQuery,
    options: RequestOptions = {}
  ): Promise<AuctionPackage> {
    return this.request<AuctionPackage>("POST", "/v1/{name}:unsubscribe", {
      pathParams: { name },
      query: commonQuery(common),
      body,
      signal: options.signal,
    });
  }

  /** `GET /v1/{parent}/auctionPackages` */
  listAuctionPackages(
    parent: string,
    params: PageQuery & CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<ListAuctionPackagesResponse> {
    return this.request<ListAuctionPackagesResponse>("GET", "/v1/{parent}/auctionPackages", {
      pathParams: { parent },
      query: { ...pageQuery(params), ...commonQuery(params) },
      signal: options.signal,
    });
  }

  /* -------------------------------- clients -------------------------------- */

  /** `GET /v1/{parent}/clients` */
  listClients(
    parent: string,
    params: PageQuery & { readonly filter?: string } & CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<ListClientsResponse> {
    return this.request<ListClientsResponse>("GET", "/v1/{parent}/clients", {
      pathParams: { parent },
      query: { ...pageQuery(params), filter: params.filter, ...commonQuery(params) },
      signal: options.signal,
    });
  }

  /** `POST /v1/{parent}/clients` */
  createClient(
    parent: string,
    body?: Client,
    common?: CommonQuery,
    options: RequestOptions = {}
  ): Promise<Client> {
    return this.request<Client>("POST", "/v1/{parent}/clients", {
      pathParams: { parent },
      query: commonQuery(common),
      body,
      signal: options.signal,
    });
  }

  /* ------------------------------ client users ----------------------------- */

  /** `GET /v1/{parent}/users` */
  listClientUsers(
    parent: string,
    params: PageQuery & CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<ListClientUsersResponse> {
    return this.request<ListClientUsersResponse>("GET", "/v1/{parent}/users", {
      pathParams: { parent },
      query: { ...pageQuery(params), ...commonQuery(params) },
      signal: options.signal,
    });
  }

  /** `POST /v1/{parent}/users` */
  createClientUser(
    parent: string,
    body?: ClientUser,
    common?: CommonQuery,
    options: RequestOptions = {}
  ): Promise<ClientUser> {
    return this.request<ClientUser>("POST", "/v1/{parent}/users", {
      pathParams: { parent },
      query: commonQuery(common),
      body,
      signal: options.signal,
    });
  }

  /** `DELETE /v1/{name}` */
  deleteClientUser(name: string, common?: CommonQuery, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1/{name}", {
      pathParams: { name },
      query: commonQuery(common),
      signal: options.signal,
    });
  }

  /** `POST /v1/{name}:activate` */
  activateClientUser(name: string, body?: JsonObject, common?: CommonQuery, options: RequestOptions = {}): Promise<ClientUser> {
    return this.request<ClientUser>("POST", "/v1/{name}:activate", {
      pathParams: { name },
      query: commonQuery(common),
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1/{name}:deactivate` */
  deactivateClientUser(name: string, body?: JsonObject, common?: CommonQuery, options: RequestOptions = {}): Promise<ClientUser> {
    return this.request<ClientUser>("POST", "/v1/{name}:deactivate", {
      pathParams: { name },
      query: commonQuery(common),
      body,
      signal: options.signal,
    });
  }

  /* ------------------------------- proposals ------------------------------- */

  /** `GET /v1/{parent}/proposals` */
  listProposals(
    parent: string,
    params: PageQuery & { readonly filter?: string } & CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<ListProposalsResponse> {
    return this.request<ListProposalsResponse>("GET", "/v1/{parent}/proposals", {
      pathParams: { parent },
      query: { ...pageQuery(params), filter: params.filter, ...commonQuery(params) },
      signal: options.signal,
    });
  }

  /** `POST /v1/{buyer}/proposals:sendRfp` */
  sendRfp(buyer: string, body?: SendRfpRequest, common?: CommonQuery, options: RequestOptions = {}): Promise<Proposal> {
    return this.request<Proposal>("POST", "/v1/{buyer}/proposals:sendRfp", {
      pathParams: { buyer },
      query: commonQuery(common),
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1/{name}:accept` */
  acceptProposal(name: string, body?: AcceptProposalRequest, common?: CommonQuery, options: RequestOptions = {}): Promise<Proposal> {
    return this.request<Proposal>("POST", "/v1/{name}:accept", {
      pathParams: { name },
      query: commonQuery(common),
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1/{proposal}:addNote` */
  addNote(proposal: string, body?: AddNoteRequest, common?: CommonQuery, options: RequestOptions = {}): Promise<Proposal> {
    return this.request<Proposal>("POST", "/v1/{proposal}:addNote", {
      pathParams: { proposal },
      query: commonQuery(common),
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1/{proposal}:cancelNegotiation` */
  cancelNegotiation(proposal: string, body?: JsonObject, common?: CommonQuery, options: RequestOptions = {}): Promise<Proposal> {
    return this.request<Proposal>("POST", "/v1/{proposal}:cancelNegotiation", {
      pathParams: { proposal },
      query: commonQuery(common),
      body,
      signal: options.signal,
    });
  }

  /* --------------------------------- deals --------------------------------- */

  /** `GET /v1/{parent}/deals` */
  listDeals(parent: string, params: PageQuery & CommonQuery = {}, options: RequestOptions = {}): Promise<ListDealsResponse> {
    return this.request<ListDealsResponse>("GET", "/v1/{parent}/deals", {
      pathParams: { parent },
      query: { ...pageQuery(params), ...commonQuery(params) },
      signal: options.signal,
    });
  }

  /** `POST /v1/{parent}/deals:batchUpdate` */
  batchUpdateDeals(
    parent: string,
    body?: BatchUpdateDealsRequest,
    common?: CommonQuery,
    options: RequestOptions = {}
  ): Promise<BatchUpdateDealsResponse> {
    return this.request<BatchUpdateDealsResponse>("POST", "/v1/{parent}/deals:batchUpdate", {
      pathParams: { parent },
      query: commonQuery(common),
      body,
      signal: options.signal,
    });
  }

  /** `PATCH /v1/{name}` */
  patchDeal(
    name: string,
    body?: Deal,
    params: { readonly updateMask?: string } & CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Deal> {
    return this.request<Deal>("PATCH", "/v1/{name}", {
      pathParams: { name },
      query: { updateMask: params.updateMask, ...commonQuery(params) },
      body,
      signal: options.signal,
    });
  }

  /* ----------------------------- finalized deals --------------------------- */

  /** `GET /v1/{parent}/finalizedDeals` */
  listFinalizedDeals(
    parent: string,
    params: PageQuery & { readonly filter?: string; readonly orderBy?: string } & CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<ListFinalizedDealsResponse> {
    return this.request<ListFinalizedDealsResponse>("GET", "/v1/{parent}/finalizedDeals", {
      pathParams: { parent },
      query: {
        ...pageQuery(params),
        filter: params.filter,
        orderBy: params.orderBy,
        ...commonQuery(params),
      },
      signal: options.signal,
    });
  }

  /** `POST /v1/{deal}:addCreative` */
  addCreative(deal: string, body?: AddCreativeRequest, common?: CommonQuery, options: RequestOptions = {}): Promise<FinalizedDeal> {
    return this.request<FinalizedDeal>("POST", "/v1/{deal}:addCreative", {
      pathParams: { deal },
      query: commonQuery(common),
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1/{deal}:setReadyToServe` */
  setReadyToServe(deal: string, body?: JsonObject, common?: CommonQuery, options: RequestOptions = {}): Promise<FinalizedDeal> {
    return this.request<FinalizedDeal>("POST", "/v1/{deal}:setReadyToServe", {
      pathParams: { deal },
      query: commonQuery(common),
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1/{name}:pause` */
  pauseFinalizedDeal(
    name: string,
    body?: PauseFinalizedDealRequest,
    common?: CommonQuery,
    options: RequestOptions = {}
  ): Promise<FinalizedDeal> {
    return this.request<FinalizedDeal>("POST", "/v1/{name}:pause", {
      pathParams: { name },
      query: commonQuery(common),
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1/{name}:resume` */
  resumeFinalizedDeal(name: string, body?: JsonObject, common?: CommonQuery, options: RequestOptions = {}): Promise<FinalizedDeal> {
    return this.request<FinalizedDeal>("POST", "/v1/{name}:resume", {
      pathParams: { name },
      query: commonQuery(common),
      body,
      signal: options.signal,
    });
  }

  /* --------------------------- publisher profiles -------------------------- */

  /** `GET /v1/{parent}/publisherProfiles` */
  listPublisherProfiles(
    parent: string,
    params: PageQuery & { readonly filter?: string } & CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<ListPublisherProfilesResponse> {
    return this.request<ListPublisherProfilesResponse>("GET", "/v1/{parent}/publisherProfiles", {
      pathParams: { parent },
      query: { ...pageQuery(params), filter: params.filter, ...commonQuery(params) },
      signal: options.signal,
    });
  }

  /** `GET /v1/{name}` */
  getPublisherProfile(name: string, common?: CommonQuery, options: RequestOptions = {}): Promise<PublisherProfile> {
    return this.request<PublisherProfile>("GET", "/v1/{name}", {
      pathParams: { name },
      query: commonQuery(common),
      signal: options.signal,
    });
  }
}

/** Convenience factory mirroring `new AuthorizedBuyersMarketplaceClient(options)`. */
export function createClient(options: ClientOptions = {}): AuthorizedBuyersMarketplaceClient {
  return new AuthorizedBuyersMarketplaceClient(options);
}
