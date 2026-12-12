/**
 * Domain types of the Ad Exchange Buyer API II (v2beta1) SDK and MCP server.
 *
 * They live in @factory/core so the package only keeps its endpoint table and
 * the thin, table-driven client and MCP surface that consume these types.
 */

/** Loose JSON object shape used for free-form Google payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of the SDK endpoint manifest. */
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

/** Configuration for the Ad Exchange Buyer client. */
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

/** Parameters of one request: path parameters plus optional query parameters. */
export type CallParams = Params;
