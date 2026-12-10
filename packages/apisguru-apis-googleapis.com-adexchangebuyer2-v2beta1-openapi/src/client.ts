/**
 * Zero-dependency TypeScript SDK for the Ad Exchange Buyer API II (v2beta1).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

/** Loose JSON object shape used for free-form Google payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Primitive values accepted for path and query parameters. */
export type ParamValue = string | number | boolean;

/** Flat bag of path and query parameters. */
export type Params = Record<string, ParamValue | undefined>;

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link AdExchangeBuyerClient}. */
export interface AdExchangeBuyerClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Query parameters that every Google API endpoint accepts. */
export type GoogleQueryParams = {
  alt?: "json" | "media" | "proto";
  fields?: string;
  key?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  access_token?: string;
  oauth_token?: string;
  callback?: string;
  uploadType?: string;
  upload_protocol?: string;
  "$.xgafv"?: "1" | "2";
};

/** Pagination parameters shared by every list endpoint. */
export type PageParams = GoogleQueryParams & {
  pageSize?: number;
  pageToken?: string;
};

/** Parameters of `accounts.clients.list`. */
export type ListClientsParams = PageParams & { partnerClientId?: string };

/** Parameters of `accounts.creatives.list`. */
export type ListCreativesParams = PageParams & { query?: string };

/** Parameters of `accounts.creatives.dealAssociations.list`. */
export type ListDealAssociationsParams = PageParams & { query?: string };

/** Syntax of a PQL filter expression. */
export type FilterSyntax = "FILTER_SYNTAX_UNSPECIFIED" | "PQL" | "LIST_FILTER";

/** Parameters of the proposal list endpoints. */
export type ListProposalsParams = PageParams & {
  filter?: string;
  filterSyntax?: FilterSyntax;
};

/** Parameters of `accounts.creatives.create`. */
export type CreateCreativeParams = GoogleQueryParams & {
  duplicateIdMode?: "NO_DUPLICATES" | "FORCE_ENABLE_DUPLICATE_IDS";
};

/** Parameters of `buyers.filterSets.create`. */
export type CreateFilterSetParams = GoogleQueryParams & { isTransient?: boolean };

/** Status of a creative in a given serving context. */
export type CreativeStatus =
  | "STATUS_UNSPECIFIED"
  | "NOT_CHECKED"
  | "CONDITIONALLY_APPROVED"
  | "APPROVED"
  | "DISAPPROVED"
  | "PENDING_REVIEW"
  | "STATUS_TYPE_UNSPECIFIED";

/** Role granted to a client buyer user. */
export type ClientRole =
  | "CLIENT_ROLE_UNSPECIFIED"
  | "CLIENT_DEAL_VIEWER"
  | "CLIENT_DEAL_NEGOTIATOR"
  | "CLIENT_DEAL_APPROVER";

/** A client resource: an agency, brand or advertiser of the sponsor buyer. */
export interface Client extends JsonObject {
  clientAccountId?: string;
  clientName?: string;
  entityId?: string;
  entityName?: string;
  entityType?: string;
  partnerClientId?: string;
  role?: ClientRole;
  status?: string;
  visibleToSeller?: boolean;
}

/** A user of a client buyer account. */
export interface ClientUser extends JsonObject {
  clientAccountId?: string;
  email?: string;
  status?: string;
  userId?: string;
}

/** An invitation for a new client user. */
export interface ClientUserInvitation extends JsonObject {
  clientAccountId?: string;
  email?: string;
  invitationId?: string;
}

/** A creative and its classification data. */
export interface Creative extends JsonObject {
  accountId?: string;
  advertiserName?: string;
  attributes?: string[];
  clickThroughUrls?: string[];
  creativeId?: string;
  dealsStatus?: CreativeStatus;
  openAuctionStatus?: CreativeStatus;
  version?: number;
}

/** The association between a creative and a deal. */
export interface CreativeDealAssociation extends JsonObject {
  accountId?: string;
  creativeId?: string;
  dealsId?: string;
}

/** A proposal: the unit of negotiation between a seller and a buyer. */
export interface Proposal extends JsonObject {
  buyer?: JsonObject;
  deals?: JsonObject[];
  displayName?: string;
  isRenegotiating?: boolean;
  proposalId?: string;
  proposalRevision?: string;
  proposalState?: string;
  seller?: JsonObject;
  updateTime?: string;
}

/** A note attached to a proposal. */
export interface Note extends JsonObject {
  createTime?: string;
  creatorRole?: string;
  note?: string;
  noteId?: string;
  proposalRevision?: string;
}

/** A product: a segment of inventory a seller wants to sell. */
export interface Product extends JsonObject {
  availableEndTime?: string;
  availableStartTime?: string;
  createTime?: string;
  displayName?: string;
  productId?: string;
  productRevision?: string;
  publisherProfileId?: string;
  syndicationProduct?: string;
  updateTime?: string;
  webPropertyCode?: string;
}

/** A publisher profile visible to the buyer. */
export interface PublisherProfile extends JsonObject {
  displayName?: string;
  domains?: string[];
  isParent?: boolean;
  logoUrl?: string;
  mediaKitUrl?: string;
  overview?: string;
  publisherProfileId?: string;
  samplePageUrl?: string;
  topHeadlines?: string[];
}

/** A set of filters applied to a metrics request. */
export interface FilterSet extends JsonObject {
  creativeId?: string;
  dealId?: string;
  environment?: string;
  format?: string;
  name?: string;
  platforms?: string[];
  publisherIdentifiers?: string[];
  sellerNetworkIds?: number[];
  timeSeriesGranularity?: string;
}

/** The empty payload returned by Google for void operations. */
export interface Empty extends JsonObject {}

/** Response of `accounts.clients.list`. */
export interface ListClientsResponse extends JsonObject {
  clients?: Client[];
  nextPageToken?: string;
}

/** Response of `clients.invitations.list`. */
export interface ListClientUserInvitationsResponse extends JsonObject {
  invitations?: ClientUserInvitation[];
  nextPageToken?: string;
}

/** Response of `clients.users.list`. */
export interface ListClientUsersResponse extends JsonObject {
  nextPageToken?: string;
  users?: ClientUser[];
}

/** Response of `accounts.creatives.list`. */
export interface ListCreativesResponse extends JsonObject {
  creatives?: Creative[];
  nextPageToken?: string;
}

/** Response of `creatives.dealAssociations.list`. */
export interface ListDealAssociationsResponse extends JsonObject {
  associations?: CreativeDealAssociation[];
  nextPageToken?: string;
}

/** Response of the proposal list endpoints. */
export interface ListProposalsResponse extends JsonObject {
  nextPageToken?: string;
  proposals?: Proposal[];
}

/** Response of `accounts.products.list`. */
export interface ListProductsResponse extends JsonObject {
  nextPageToken?: string;
  products?: Product[];
}

/** Response of `accounts.publisherProfiles.list`. */
export interface ListPublisherProfilesResponse extends JsonObject {
  nextPageToken?: string;
  publisherProfiles?: PublisherProfile[];
}

/** Response of `buyers.filterSets.list`. */
export interface ListFilterSetsResponse extends JsonObject {
  filterSets?: FilterSet[];
  nextPageToken?: string;
}

/** Request body of `proposals.accept`. */
export interface AcceptProposalRequest extends JsonObject {
  proposalRevision?: string;
}

/** Request body of `proposals.addNote`. */
export interface AddNoteRequest extends JsonObject {
  note?: Note;
}

/** Request body of `dealAssociations.add`. */
export interface AddDealAssociationRequest extends JsonObject {
  association?: CreativeDealAssociation;
}

/** Request body of `dealAssociations.remove`. */
export interface RemoveDealAssociationRequest extends JsonObject {
  association?: CreativeDealAssociation;
}

/** Request body of `finalizedProposals.pause`. */
export interface PauseProposalDealsRequest extends JsonObject {
  externalDealIds?: string[];
  reason?: string;
}

/** Request body of `finalizedProposals.resume`. */
export interface ResumeProposalDealsRequest extends JsonObject {
  externalDealIds?: string[];
}

/** Request body of `proposals.pause`. */
export interface PauseProposalRequest extends JsonObject {
  reason?: string;
}

/** Request body of `creatives.watch`. */
export interface WatchCreativeRequest extends JsonObject {
  topic?: string;
}

/** Error thrown for every non-2xx response. */
export class AdExchangeBuyerApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AdExchangeBuyerApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default API origin taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://adexchangebuyer.googleapis.com";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/**
 * Encodes one path parameter, keeping `/` separators so that Google resource
 * names such as `bidders/123/filterSets/abc` stay valid path segments while
 * dot segments are rejected to block path traversal.
 */
function encodePathValue(value: string): string {
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error(`Invalid path parameter segment: ${segment}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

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

/** Request body of `proposals.cancelNegotiation`. */
export interface CancelNegotiationRequest extends JsonObject {}

/** Request body of `proposals.completeSetup`. */
export interface CompleteSetupRequest extends JsonObject {}

/** Request body of `proposals.resume`. */
export interface ResumeProposalRequest extends JsonObject {}

/** Request body of `creatives.stopWatching`. */
export interface StopWatchingCreativeRequest extends JsonObject {}

/** Response of `filterSets.bidMetrics.list`. */
export interface ListBidMetricsResponse extends JsonObject {
  bidMetricsRows?: JsonObject[];
  nextPageToken?: string;
}

/** Response of `filterSets.bidResponseErrors.list`. */
export interface ListBidResponseErrorsResponse extends JsonObject {
  calloutStatusRows?: JsonObject[];
  nextPageToken?: string;
}

/** Response of `filterSets.bidResponsesWithoutBids.list`. */
export interface ListBidResponsesWithoutBidsResponse extends JsonObject {
  bidResponseWithoutBidsStatusRows?: JsonObject[];
  nextPageToken?: string;
}

/** Response of `filterSets.filteredBidRequests.list`. */
export interface ListFilteredBidRequestsResponse extends JsonObject {
  calloutStatusRows?: JsonObject[];
  nextPageToken?: string;
}

/** Response of `filterSets.filteredBids.list`. */
export interface ListFilteredBidsResponse extends JsonObject {
  creativeStatusRows?: JsonObject[];
  nextPageToken?: string;
}

/** Response of `filteredBids.creatives.list`. */
export interface ListCreativeStatusBreakdownByCreativeResponse extends JsonObject {
  filteredBidCreativeRows?: JsonObject[];
  nextPageToken?: string;
}

/** Response of `filteredBids.details.list`. */
export interface ListCreativeStatusBreakdownByDetailResponse extends JsonObject {
  detailType?: string;
  filteredBidDetailRows?: JsonObject[];
  nextPageToken?: string;
}

/** Response of `filterSets.impressionMetrics.list`. */
export interface ListImpressionMetricsResponse extends JsonObject {
  impressionMetricsRows?: JsonObject[];
  nextPageToken?: string;
}

/** Response of `filterSets.losingBids.list`. */
export interface ListLosingBidsResponse extends JsonObject {
  creativeStatusRows?: JsonObject[];
  nextPageToken?: string;
}

/** Response of `filterSets.nonBillableWinningBids.list`. */
export interface ListNonBillableWinningBidsResponse extends JsonObject {
  nextPageToken?: string;
  nonBillableWinningBidStatusRows?: JsonObject[];
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "GET", path: "/v2beta1/accounts/{accountId}/clients", operationId: "adexchangebuyer2.accounts.clients.list" },
  { method: "POST", path: "/v2beta1/accounts/{accountId}/clients", operationId: "adexchangebuyer2.accounts.clients.create" },
  { method: "GET", path: "/v2beta1/accounts/{accountId}/clients/{clientAccountId}", operationId: "adexchangebuyer2.accounts.clients.get" },
  { method: "PUT", path: "/v2beta1/accounts/{accountId}/clients/{clientAccountId}", operationId: "adexchangebuyer2.accounts.clients.update" },
  { method: "GET", path: "/v2beta1/accounts/{accountId}/clients/{clientAccountId}/invitations", operationId: "adexchangebuyer2.accounts.clients.invitations.list" },
  { method: "POST", path: "/v2beta1/accounts/{accountId}/clients/{clientAccountId}/invitations", operationId: "adexchangebuyer2.accounts.clients.invitations.create" },
  { method: "GET", path: "/v2beta1/accounts/{accountId}/clients/{clientAccountId}/invitations/{invitationId}", operationId: "adexchangebuyer2.accounts.clients.invitations.get" },
  { method: "GET", path: "/v2beta1/accounts/{accountId}/clients/{clientAccountId}/users", operationId: "adexchangebuyer2.accounts.clients.users.list" },
  { method: "GET", path: "/v2beta1/accounts/{accountId}/clients/{clientAccountId}/users/{userId}", operationId: "adexchangebuyer2.accounts.clients.users.get" },
  { method: "PUT", path: "/v2beta1/accounts/{accountId}/clients/{clientAccountId}/users/{userId}", operationId: "adexchangebuyer2.accounts.clients.users.update" },
  { method: "GET", path: "/v2beta1/accounts/{accountId}/creatives", operationId: "adexchangebuyer2.accounts.creatives.list" },
  { method: "POST", path: "/v2beta1/accounts/{accountId}/creatives", operationId: "adexchangebuyer2.accounts.creatives.create" },
  { method: "GET", path: "/v2beta1/accounts/{accountId}/creatives/{creativeId}", operationId: "adexchangebuyer2.accounts.creatives.get" },
  { method: "PUT", path: "/v2beta1/accounts/{accountId}/creatives/{creativeId}", operationId: "adexchangebuyer2.accounts.creatives.update" },
  { method: "GET", path: "/v2beta1/accounts/{accountId}/creatives/{creativeId}/dealAssociations", operationId: "adexchangebuyer2.accounts.creatives.dealAssociations.list" },
  { method: "POST", path: "/v2beta1/accounts/{accountId}/creatives/{creativeId}/dealAssociations:add", operationId: "adexchangebuyer2.accounts.creatives.dealAssociations.add" },
  { method: "POST", path: "/v2beta1/accounts/{accountId}/creatives/{creativeId}/dealAssociations:remove", operationId: "adexchangebuyer2.accounts.creatives.dealAssociations.remove" },
  { method: "POST", path: "/v2beta1/accounts/{accountId}/creatives/{creativeId}:stopWatching", operationId: "adexchangebuyer2.accounts.creatives.stopWatching" },
  { method: "POST", path: "/v2beta1/accounts/{accountId}/creatives/{creativeId}:watch", operationId: "adexchangebuyer2.accounts.creatives.watch" },
  { method: "GET", path: "/v2beta1/accounts/{accountId}/finalizedProposals", operationId: "adexchangebuyer2.accounts.finalizedProposals.list" },
  { method: "POST", path: "/v2beta1/accounts/{accountId}/finalizedProposals/{proposalId}:pause", operationId: "adexchangebuyer2.accounts.finalizedProposals.pause" },
  { method: "POST", path: "/v2beta1/accounts/{accountId}/finalizedProposals/{proposalId}:resume", operationId: "adexchangebuyer2.accounts.finalizedProposals.resume" },
  { method: "GET", path: "/v2beta1/accounts/{accountId}/products", operationId: "adexchangebuyer2.accounts.products.list" },
  { method: "GET", path: "/v2beta1/accounts/{accountId}/products/{productId}", operationId: "adexchangebuyer2.accounts.products.get" },
  { method: "GET", path: "/v2beta1/accounts/{accountId}/proposals", operationId: "adexchangebuyer2.accounts.proposals.list" },
  { method: "POST", path: "/v2beta1/accounts/{accountId}/proposals", operationId: "adexchangebuyer2.accounts.proposals.create" },
  { method: "GET", path: "/v2beta1/accounts/{accountId}/proposals/{proposalId}", operationId: "adexchangebuyer2.accounts.proposals.get" },
  { method: "PUT", path: "/v2beta1/accounts/{accountId}/proposals/{proposalId}", operationId: "adexchangebuyer2.accounts.proposals.update" },
  { method: "POST", path: "/v2beta1/accounts/{accountId}/proposals/{proposalId}:accept", operationId: "adexchangebuyer2.accounts.proposals.accept" },
  { method: "POST", path: "/v2beta1/accounts/{accountId}/proposals/{proposalId}:addNote", operationId: "adexchangebuyer2.accounts.proposals.addNote" },
  { method: "POST", path: "/v2beta1/accounts/{accountId}/proposals/{proposalId}:cancelNegotiation", operationId: "adexchangebuyer2.accounts.proposals.cancelNegotiation" },
  { method: "POST", path: "/v2beta1/accounts/{accountId}/proposals/{proposalId}:completeSetup", operationId: "adexchangebuyer2.accounts.proposals.completeSetup" },
  { method: "POST", path: "/v2beta1/accounts/{accountId}/proposals/{proposalId}:pause", operationId: "adexchangebuyer2.accounts.proposals.pause" },
  { method: "POST", path: "/v2beta1/accounts/{accountId}/proposals/{proposalId}:resume", operationId: "adexchangebuyer2.accounts.proposals.resume" },
  { method: "GET", path: "/v2beta1/accounts/{accountId}/publisherProfiles", operationId: "adexchangebuyer2.accounts.publisherProfiles.list" },
  { method: "GET", path: "/v2beta1/accounts/{accountId}/publisherProfiles/{publisherProfileId}", operationId: "adexchangebuyer2.accounts.publisherProfiles.get" },
  { method: "GET", path: "/v2beta1/{filterSetName}/bidMetrics", operationId: "adexchangebuyer2.buyers.filterSets.bidMetrics.list" },
  { method: "GET", path: "/v2beta1/{filterSetName}/bidResponseErrors", operationId: "adexchangebuyer2.buyers.filterSets.bidResponseErrors.list" },
  { method: "GET", path: "/v2beta1/{filterSetName}/bidResponsesWithoutBids", operationId: "adexchangebuyer2.buyers.filterSets.bidResponsesWithoutBids.list" },
  { method: "GET", path: "/v2beta1/{filterSetName}/filteredBidRequests", operationId: "adexchangebuyer2.buyers.filterSets.filteredBidRequests.list" },
  { method: "GET", path: "/v2beta1/{filterSetName}/filteredBids", operationId: "adexchangebuyer2.buyers.filterSets.filteredBids.list" },
  { method: "GET", path: "/v2beta1/{filterSetName}/filteredBids/{creativeStatusId}/creatives", operationId: "adexchangebuyer2.buyers.filterSets.filteredBids.creatives.list" },
  { method: "GET", path: "/v2beta1/{filterSetName}/filteredBids/{creativeStatusId}/details", operationId: "adexchangebuyer2.buyers.filterSets.filteredBids.details.list" },
  { method: "GET", path: "/v2beta1/{filterSetName}/impressionMetrics", operationId: "adexchangebuyer2.buyers.filterSets.impressionMetrics.list" },
  { method: "GET", path: "/v2beta1/{filterSetName}/losingBids", operationId: "adexchangebuyer2.buyers.filterSets.losingBids.list" },
  { method: "GET", path: "/v2beta1/{filterSetName}/nonBillableWinningBids", operationId: "adexchangebuyer2.buyers.filterSets.nonBillableWinningBids.list" },
  { method: "DELETE", path: "/v2beta1/{name}", operationId: "adexchangebuyer2.buyers.filterSets.delete" },
  { method: "GET", path: "/v2beta1/{name}", operationId: "adexchangebuyer2.buyers.filterSets.get" },
  { method: "GET", path: "/v2beta1/{ownerName}/filterSets", operationId: "adexchangebuyer2.buyers.filterSets.list" },
  { method: "POST", path: "/v2beta1/{ownerName}/filterSets", operationId: "adexchangebuyer2.buyers.filterSets.create" },
] as const;

/** One entry of {@link SDK_ENDPOINTS}. */
export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Parameters of one request: path parameters plus optional query parameters. */
export type CallParams = Params;

/**
 * Client for the Ad Exchange Buyer API II.
 *
 * All transport concerns (URL building, timeouts, abort signals, retry with
 * backoff) live in {@link AdExchangeBuyerClient.call} so each endpoint method
 * stays a one-liner.
 */
export class AdExchangeBuyerClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: AdExchangeBuyerClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    return url.toString();
  }

  /** Builds the request URL for a path template and its parameters. */
  resolveUrl(template: string, pathParams: readonly string[], params?: CallParams): URL {
    const used = new Set(pathParams);
    const path = template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = params?.[name];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodePathValue(String(value));
    });
    const url = new URL(this.buildUrl(path));
    for (const [key, value] of Object.entries(params ?? {})) {
      if (used.has(key) || value === undefined) {
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  private async call<T>(
    method: string,
    template: string,
    pathParams: readonly string[],
    params: CallParams | undefined,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.resolveUrl(template, pathParams, params).toString();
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
        throw new AdExchangeBuyerApiError(
          `HTTP ${response.status} for ${method} ${template}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof AdExchangeBuyerApiError) {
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

  /** Lists all the clients for the current sponsor buyer. */
  accountsClientsList(params: { accountId: string } & ListClientsParams, options?: RequestOptions): Promise<ListClientsResponse> {
    return this.call("GET", "/v2beta1/accounts/{accountId}/clients", ["accountId"], params, undefined, options);
  }

  /** Creates a new client buyer. */
  accountsClientsCreate(params: { accountId: string }, body: Client, options?: RequestOptions): Promise<Client> {
    return this.call("POST", "/v2beta1/accounts/{accountId}/clients", ["accountId"], params, body, options);
  }

  /** Gets a client buyer with a given client account ID. */
  accountsClientsGet(params: { accountId: string; clientAccountId: string }, options?: RequestOptions): Promise<Client> {
    return this.call("GET", "/v2beta1/accounts/{accountId}/clients/{clientAccountId}", ["accountId", "clientAccountId"], params, undefined, options);
  }

  /** Updates an existing client buyer. */
  accountsClientsUpdate(params: { accountId: string; clientAccountId: string }, body: Client, options?: RequestOptions): Promise<Client> {
    return this.call("PUT", "/v2beta1/accounts/{accountId}/clients/{clientAccountId}", ["accountId", "clientAccountId"], params, body, options);
  }

  /** Lists all the client users invitations for a client with a given account ID. */
  accountsClientsInvitationsList(params: { accountId: string; clientAccountId: string } & PageParams, options?: RequestOptions): Promise<ListClientUserInvitationsResponse> {
    return this.call("GET", "/v2beta1/accounts/{accountId}/clients/{clientAccountId}/invitations", ["accountId", "clientAccountId"], params, undefined, options);
  }

  /** Creates and sends out an email invitation to access a client buyer account. */
  accountsClientsInvitationsCreate(params: { accountId: string; clientAccountId: string }, body: ClientUserInvitation, options?: RequestOptions): Promise<ClientUserInvitation> {
    return this.call("POST", "/v2beta1/accounts/{accountId}/clients/{clientAccountId}/invitations", ["accountId", "clientAccountId"], params, body, options);
  }

  /** Retrieves an existing client user invitation. */
  accountsClientsInvitationsGet(params: { accountId: string; clientAccountId: string; invitationId: string }, options?: RequestOptions): Promise<ClientUserInvitation> {
    return this.call("GET", "/v2beta1/accounts/{accountId}/clients/{clientAccountId}/invitations/{invitationId}", ["accountId", "clientAccountId", "invitationId"], params, undefined, options);
  }

  /** Lists all the known client users for a specified sponsor buyer account ID. */
  accountsClientsUsersList(params: { accountId: string; clientAccountId: string } & PageParams, options?: RequestOptions): Promise<ListClientUsersResponse> {
    return this.call("GET", "/v2beta1/accounts/{accountId}/clients/{clientAccountId}/users", ["accountId", "clientAccountId"], params, undefined, options);
  }

  /** Retrieves an existing client user. */
  accountsClientsUsersGet(params: { accountId: string; clientAccountId: string; userId: string }, options?: RequestOptions): Promise<ClientUser> {
    return this.call("GET", "/v2beta1/accounts/{accountId}/clients/{clientAccountId}/users/{userId}", ["accountId", "clientAccountId", "userId"], params, undefined, options);
  }

  /** Updates an existing client user. */
  accountsClientsUsersUpdate(params: { accountId: string; clientAccountId: string; userId: string }, body: ClientUser, options?: RequestOptions): Promise<ClientUser> {
    return this.call("PUT", "/v2beta1/accounts/{accountId}/clients/{clientAccountId}/users/{userId}", ["accountId", "clientAccountId", "userId"], params, body, options);
  }

  /** Lists creatives. */
  accountsCreativesList(params: { accountId: string } & ListCreativesParams, options?: RequestOptions): Promise<ListCreativesResponse> {
    return this.call("GET", "/v2beta1/accounts/{accountId}/creatives", ["accountId"], params, undefined, options);
  }

  /** Creates a creative. */
  accountsCreativesCreate(params: { accountId: string } & CreateCreativeParams, body: Creative, options?: RequestOptions): Promise<Creative> {
    return this.call("POST", "/v2beta1/accounts/{accountId}/creatives", ["accountId"], params, body, options);
  }

  /** Gets a creative. */
  accountsCreativesGet(params: { accountId: string; creativeId: string }, options?: RequestOptions): Promise<Creative> {
    return this.call("GET", "/v2beta1/accounts/{accountId}/creatives/{creativeId}", ["accountId", "creativeId"], params, undefined, options);
  }

  /** Updates a creative. */
  accountsCreativesUpdate(params: { accountId: string; creativeId: string }, body: Creative, options?: RequestOptions): Promise<Creative> {
    return this.call("PUT", "/v2beta1/accounts/{accountId}/creatives/{creativeId}", ["accountId", "creativeId"], params, body, options);
  }

  /** List all creative-deal associations. */
  accountsCreativesDealAssociationsList(params: { accountId: string; creativeId: string } & ListDealAssociationsParams, options?: RequestOptions): Promise<ListDealAssociationsResponse> {
    return this.call("GET", "/v2beta1/accounts/{accountId}/creatives/{creativeId}/dealAssociations", ["accountId", "creativeId"], params, undefined, options);
  }

  /** Associate an existing deal with a creative. */
  accountsCreativesDealAssociationsAdd(params: { accountId: string; creativeId: string }, body: AddDealAssociationRequest, options?: RequestOptions): Promise<Empty> {
    return this.call("POST", "/v2beta1/accounts/{accountId}/creatives/{creativeId}/dealAssociations:add", ["accountId", "creativeId"], params, body, options);
  }

  /** Remove the association between a deal and a creative. */
  accountsCreativesDealAssociationsRemove(params: { accountId: string; creativeId: string }, body: RemoveDealAssociationRequest, options?: RequestOptions): Promise<Empty> {
    return this.call("POST", "/v2beta1/accounts/{accountId}/creatives/{creativeId}/dealAssociations:remove", ["accountId", "creativeId"], params, body, options);
  }

  /** Stops watching a creative. */
  accountsCreativesStopWatching(params: { accountId: string; creativeId: string }, body: StopWatchingCreativeRequest, options?: RequestOptions): Promise<Empty> {
    return this.call("POST", "/v2beta1/accounts/{accountId}/creatives/{creativeId}:stopWatching", ["accountId", "creativeId"], params, body, options);
  }

  /** Watches a creative. */
  accountsCreativesWatch(params: { accountId: string; creativeId: string }, body: WatchCreativeRequest, options?: RequestOptions): Promise<Empty> {
    return this.call("POST", "/v2beta1/accounts/{accountId}/creatives/{creativeId}:watch", ["accountId", "creativeId"], params, body, options);
  }

  /** List finalized proposals, regardless of renegotiation. */
  accountsFinalizedProposalsList(params: { accountId: string } & ListProposalsParams, options?: RequestOptions): Promise<ListProposalsResponse> {
    return this.call("GET", "/v2beta1/accounts/{accountId}/finalizedProposals", ["accountId"], params, undefined, options);
  }

  /** Updates given deals to pause serving. */
  accountsFinalizedProposalsPause(params: { accountId: string; proposalId: string }, body: PauseProposalDealsRequest, options?: RequestOptions): Promise<Proposal> {
    return this.call("POST", "/v2beta1/accounts/{accountId}/finalizedProposals/{proposalId}:pause", ["accountId", "proposalId"], params, body, options);
  }

  /** Updates given deals to resume serving. */
  accountsFinalizedProposalsResume(params: { accountId: string; proposalId: string }, body: ResumeProposalDealsRequest, options?: RequestOptions): Promise<Proposal> {
    return this.call("POST", "/v2beta1/accounts/{accountId}/finalizedProposals/{proposalId}:resume", ["accountId", "proposalId"], params, body, options);
  }

  /** Lists all products visible to the buyer. */
  accountsProductsList(params: { accountId: string } & PageParams & { filter?: string }, options?: RequestOptions): Promise<ListProductsResponse> {
    return this.call("GET", "/v2beta1/accounts/{accountId}/products", ["accountId"], params, undefined, options);
  }

  /** Gets the requested product by ID. */
  accountsProductsGet(params: { accountId: string; productId: string }, options?: RequestOptions): Promise<Product> {
    return this.call("GET", "/v2beta1/accounts/{accountId}/products/{productId}", ["accountId", "productId"], params, undefined, options);
  }

  /** Lists proposals. */
  accountsProposalsList(params: { accountId: string } & ListProposalsParams, options?: RequestOptions): Promise<ListProposalsResponse> {
    return this.call("GET", "/v2beta1/accounts/{accountId}/proposals", ["accountId"], params, undefined, options);
  }

  /** Creates the given proposal. */
  accountsProposalsCreate(params: { accountId: string }, body: Proposal, options?: RequestOptions): Promise<Proposal> {
    return this.call("POST", "/v2beta1/accounts/{accountId}/proposals", ["accountId"], params, body, options);
  }

  /** Gets a proposal given its ID. */
  accountsProposalsGet(params: { accountId: string; proposalId: string }, options?: RequestOptions): Promise<Proposal> {
    return this.call("GET", "/v2beta1/accounts/{accountId}/proposals/{proposalId}", ["accountId", "proposalId"], params, undefined, options);
  }

  /** Updates the given proposal at the client known revision number. */
  accountsProposalsUpdate(params: { accountId: string; proposalId: string }, body: Proposal, options?: RequestOptions): Promise<Proposal> {
    return this.call("PUT", "/v2beta1/accounts/{accountId}/proposals/{proposalId}", ["accountId", "proposalId"], params, body, options);
  }

  /** Marks the proposal as accepted at the given revision number. */
  accountsProposalsAccept(params: { accountId: string; proposalId: string }, body: AcceptProposalRequest, options?: RequestOptions): Promise<Proposal> {
    return this.call("POST", "/v2beta1/accounts/{accountId}/proposals/{proposalId}:accept", ["accountId", "proposalId"], params, body, options);
  }

  /** Creates a new note and attaches it to the proposal. */
  accountsProposalsAddNote(params: { accountId: string; proposalId: string }, body: AddNoteRequest, options?: RequestOptions): Promise<Note> {
    return this.call("POST", "/v2beta1/accounts/{accountId}/proposals/{proposalId}:addNote", ["accountId", "proposalId"], params, body, options);
  }

  /** Cancels an ongoing negotiation on a proposal. */
  accountsProposalsCancelNegotiation(params: { accountId: string; proposalId: string }, body: CancelNegotiationRequest, options?: RequestOptions): Promise<Proposal> {
    return this.call("POST", "/v2beta1/accounts/{accountId}/proposals/{proposalId}:cancelNegotiation", ["accountId", "proposalId"], params, body, options);
  }

  /** Marks the proposal's setup step as complete. */
  accountsProposalsCompleteSetup(params: { accountId: string; proposalId: string }, body: CompleteSetupRequest, options?: RequestOptions): Promise<Proposal> {
    return this.call("POST", "/v2beta1/accounts/{accountId}/proposals/{proposalId}:completeSetup", ["accountId", "proposalId"], params, body, options);
  }

  /** Updates the given proposal to pause serving. */
  accountsProposalsPause(params: { accountId: string; proposalId: string }, body: PauseProposalRequest, options?: RequestOptions): Promise<Proposal> {
    return this.call("POST", "/v2beta1/accounts/{accountId}/proposals/{proposalId}:pause", ["accountId", "proposalId"], params, body, options);
  }

  /** Updates the given proposal to resume serving. */
  accountsProposalsResume(params: { accountId: string; proposalId: string }, body: ResumeProposalRequest, options?: RequestOptions): Promise<Proposal> {
    return this.call("POST", "/v2beta1/accounts/{accountId}/proposals/{proposalId}:resume", ["accountId", "proposalId"], params, body, options);
  }

  /** Lists all publisher profiles visible to the buyer. */
  accountsPublisherProfilesList(params: { accountId: string } & PageParams, options?: RequestOptions): Promise<ListPublisherProfilesResponse> {
    return this.call("GET", "/v2beta1/accounts/{accountId}/publisherProfiles", ["accountId"], params, undefined, options);
  }

  /** Gets the requested publisher profile by id. */
  accountsPublisherProfilesGet(params: { accountId: string; publisherProfileId: string }, options?: RequestOptions): Promise<PublisherProfile> {
    return this.call("GET", "/v2beta1/accounts/{accountId}/publisherProfiles/{publisherProfileId}", ["accountId", "publisherProfileId"], params, undefined, options);
  }

  /** Lists all metrics that are measured in terms of number of bids. */
  buyersFilterSetsBidMetricsList(params: { filterSetName: string } & PageParams, options?: RequestOptions): Promise<ListBidMetricsResponse> {
    return this.call("GET", "/v2beta1/{filterSetName}/bidMetrics", ["filterSetName"], params, undefined, options);
  }

  /** Lists all errors that occurred in bid responses. */
  buyersFilterSetsBidResponseErrorsList(params: { filterSetName: string } & PageParams, options?: RequestOptions): Promise<ListBidResponseErrorsResponse> {
    return this.call("GET", "/v2beta1/{filterSetName}/bidResponseErrors", ["filterSetName"], params, undefined, options);
  }

  /** Lists all reasons bid responses were considered to have no applicable bids. */
  buyersFilterSetsBidResponsesWithoutBidsList(params: { filterSetName: string } & PageParams, options?: RequestOptions): Promise<ListBidResponsesWithoutBidsResponse> {
    return this.call("GET", "/v2beta1/{filterSetName}/bidResponsesWithoutBids", ["filterSetName"], params, undefined, options);
  }

  /** Lists all reasons that caused a bid request not to be sent for an impression. */
  buyersFilterSetsFilteredBidRequestsList(params: { filterSetName: string } & PageParams, options?: RequestOptions): Promise<ListFilteredBidRequestsResponse> {
    return this.call("GET", "/v2beta1/{filterSetName}/filteredBidRequests", ["filterSetName"], params, undefined, options);
  }

  /** Lists all reasons for which bids were filtered. */
  buyersFilterSetsFilteredBidsList(params: { filterSetName: string } & PageParams, options?: RequestOptions): Promise<ListFilteredBidsResponse> {
    return this.call("GET", "/v2beta1/{filterSetName}/filteredBids", ["filterSetName"], params, undefined, options);
  }

  /** Lists all creatives associated with a specific reason for filtered bids. */
  buyersFilterSetsFilteredBidsCreativesList(params: { filterSetName: string; creativeStatusId: number } & PageParams, options?: RequestOptions): Promise<ListCreativeStatusBreakdownByCreativeResponse> {
    return this.call("GET", "/v2beta1/{filterSetName}/filteredBids/{creativeStatusId}/creatives", ["filterSetName", "creativeStatusId"], params, undefined, options);
  }

  /** Lists all details associated with a specific reason for filtered bids. */
  buyersFilterSetsFilteredBidsDetailsList(params: { filterSetName: string; creativeStatusId: number } & PageParams, options?: RequestOptions): Promise<ListCreativeStatusBreakdownByDetailResponse> {
    return this.call("GET", "/v2beta1/{filterSetName}/filteredBids/{creativeStatusId}/details", ["filterSetName", "creativeStatusId"], params, undefined, options);
  }

  /** Lists all metrics that are measured in terms of number of impressions. */
  buyersFilterSetsImpressionMetricsList(params: { filterSetName: string } & PageParams, options?: RequestOptions): Promise<ListImpressionMetricsResponse> {
    return this.call("GET", "/v2beta1/{filterSetName}/impressionMetrics", ["filterSetName"], params, undefined, options);
  }

  /** Lists all reasons for which bids lost in the auction. */
  buyersFilterSetsLosingBidsList(params: { filterSetName: string } & PageParams, options?: RequestOptions): Promise<ListLosingBidsResponse> {
    return this.call("GET", "/v2beta1/{filterSetName}/losingBids", ["filterSetName"], params, undefined, options);
  }

  /** Lists all reasons for which winning bids were not billable. */
  buyersFilterSetsNonBillableWinningBidsList(params: { filterSetName: string } & PageParams, options?: RequestOptions): Promise<ListNonBillableWinningBidsResponse> {
    return this.call("GET", "/v2beta1/{filterSetName}/nonBillableWinningBids", ["filterSetName"], params, undefined, options);
  }

  /** Deletes the requested filter set. */
  buyersFilterSetsDelete(params: { name: string }, options?: RequestOptions): Promise<Empty> {
    return this.call("DELETE", "/v2beta1/{name}", ["name"], params, undefined, options);
  }

  /** Retrieves the requested filter set. */
  buyersFilterSetsGet(params: { name: string }, options?: RequestOptions): Promise<FilterSet> {
    return this.call("GET", "/v2beta1/{name}", ["name"], params, undefined, options);
  }

  /** Lists all filter sets for the account with the given account ID. */
  buyersFilterSetsList(params: { ownerName: string } & PageParams, options?: RequestOptions): Promise<ListFilterSetsResponse> {
    return this.call("GET", "/v2beta1/{ownerName}/filterSets", ["ownerName"], params, undefined, options);
  }

  /** Creates the specified filter set for the account with the given account ID. */
  buyersFilterSetsCreate(params: { ownerName: string } & CreateFilterSetParams, body: FilterSet, options?: RequestOptions): Promise<FilterSet> {
    return this.call("POST", "/v2beta1/{ownerName}/filterSets", ["ownerName"], params, body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: AdExchangeBuyerClientConfig = {}): AdExchangeBuyerClient {
  return new AdExchangeBuyerClient(config);
}
