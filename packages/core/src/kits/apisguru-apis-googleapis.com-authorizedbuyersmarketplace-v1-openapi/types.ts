/**
 * Type-only surface of the Authorized Buyers Marketplace SDK: endpoint rows,
 * path/query value aliases, resource models, request bodies and response
 * envelopes of the OpenAPI document.
 *
 * Everything here is erased at compile time, so it costs nothing in the
 * shipped bundle.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * One compact table row: `[method, path, operationId suffix, SDK method name]`.
 *
 * The suffix is appended to `authorizedbuyersmarketplace.buyers.` to rebuild
 * the full operationId, which keeps the table small without losing parity.
 */
export type EndpointRow = readonly [method: string, path: string, suffix: string, name: string];

/** Path parameters of a call, keyed by the `{placeholder}` name. */
export type PathParams = Readonly<Record<string, string>>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Loose JSON object used for request payloads. */
export type JsonObject = Record<string, unknown>;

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
