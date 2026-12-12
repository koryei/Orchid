/**
 * Payload models of the UK Parliament Members API.
 *
 * Every field is optional: the API omits fields per resource and the SDK must
 * not assume a shape it has not received.
 */

/** House of Parliament: `1` = Commons, `2` = Lords. */
export type House = number;

/** Location granularity used when browsing locations. */
export type LocationType = number;

/** Cropping mode accepted by the portrait endpoint. */
export type PortraitCrop = number;

/** Category of government post. */
export type PostType = number;

/** Hypermedia link attached to many payloads. */
export interface Link {
  readonly href?: string | null;
  readonly rel?: string | null;
  readonly method?: string | null;
}

/** Generic wrapper carrying a value plus links. */
export interface Item<T> {
  readonly links?: readonly Link[] | null;
  readonly value?: T;
}

/** Generic paged search envelope returned by the API. */
export interface SearchResult<T> {
  readonly items?: readonly T[] | null;
  readonly links?: readonly Link[] | null;
  readonly resultContext?: string | null;
  readonly skip?: number;
  readonly take?: number;
  readonly totalResults?: number;
}

/** A string payload wrapped with links. */
export type StringItem = Item<string | null>;

/** Reference data entry (e.g. policy interests). */
export interface GenericReferenceData {
  readonly id?: number;
  readonly description?: string | null;
}

/** Party definition. */
export interface Party {
  readonly id?: number;
  readonly name?: string | null;
  readonly abbreviation?: string | null;
  readonly backgroundColour?: string | null;
  readonly foregroundColour?: string | null;
  readonly governmentType?: number;
  readonly isIndependentParty?: boolean;
  readonly isLordsMainParty?: boolean;
  readonly isLordsSpiritualParty?: boolean;
}

/** House membership status of a member. */
export interface HouseMembershipStatus {
  readonly statusId?: number | null;
  readonly status?: number;
  readonly statusDescription?: string | null;
  readonly statusIsActive?: boolean;
  readonly statusNotes?: string | null;
  readonly statusStartDate?: string | null;
}

/** House membership record of a member. */
export interface HouseMembership {
  readonly house?: House;
  readonly membershipFrom?: string | null;
  readonly membershipFromId?: number | null;
  readonly membershipStartDate?: string | null;
  readonly membershipEndDate?: string | null;
  readonly membershipEndReason?: string | null;
  readonly membershipEndReasonId?: number | null;
  readonly membershipEndReasonNotes?: string | null;
  readonly membershipStatus?: HouseMembershipStatus;
}

/** A member of the Commons or Lords. */
export interface Member {
  readonly id?: number;
  readonly nameListAs?: string | null;
  readonly nameDisplayAs?: string | null;
  readonly nameFullTitle?: string | null;
  readonly nameAddressAs?: string | null;
  readonly gender?: string | null;
  readonly thumbnailUrl?: string | null;
  readonly latestParty?: Party;
  readonly latestHouseMembership?: HouseMembership;
}

/** Member wrapper with links. */
export type MemberItem = Item<Member>;

/** Election candidate standing in a constituency. */
export interface ElectionCandidate {
  readonly memberId?: number | null;
  readonly name?: string | null;
  readonly party?: Party;
  readonly rankOrder?: number | null;
  readonly resultChange?: string | null;
  readonly voteShare?: number | null;
  readonly votes?: number;
}

/** Election result of a constituency. */
export interface ElectionResult {
  readonly candidates?: readonly ElectionCandidate[] | null;
  readonly constituencyName?: string | null;
  readonly electionDate?: string;
  readonly electionId?: number;
  readonly electionTitle?: string | null;
  readonly electorate?: number;
  readonly isGeneralElection?: boolean;
  readonly isNotional?: boolean;
  readonly majority?: number;
  readonly result?: string | null;
  readonly turnout?: number;
  readonly winningParty?: Party;
}

/** Constituency with its current representation. */
export interface Constituency {
  readonly id?: number;
  readonly name?: string | null;
  readonly startDate?: string;
  readonly endDate?: string | null;
  readonly currentRepresentation?: {
    readonly member?: MemberItem;
    readonly representation?: HouseMembership;
  };
}

/** Location context (constituency, region, country and so on). */
export interface LocationContext {
  readonly id?: number;
  readonly name?: string | null;
  readonly type?: LocationType;
  readonly typeName?: string | null;
}

/** Party seat counts for a location. */
export interface PartySeatCount {
  readonly party?: Party;
  readonly total?: number;
  readonly male?: number | null;
  readonly female?: number | null;
  readonly nonBinary?: number | null;
}

/** Location tree payload returned by the browse endpoint. */
export interface Location {
  readonly context?: LocationContext;
  readonly parentContext?: LocationContext;
  readonly childContexts?: readonly LocationContext[] | null;
  readonly stateOfTheParties?: readonly PartySeatCount[] | null;
}

/** Government department. */
export interface GovernmentDepartment {
  readonly id?: number;
  readonly name?: string | null;
  readonly url?: string | null;
  readonly imageUrl?: string | null;
}

/** Holder of a government or opposition post. */
export interface GovernmentOppositionPostHolder {
  readonly member?: MemberItem;
  readonly startDate?: string;
  readonly endDate?: string | null;
  readonly isPaid?: boolean;
  readonly layingMinisterName?: string | null;
}

/** Government or opposition post. */
export interface GovernmentOppositionPost {
  readonly id?: number;
  readonly name?: string | null;
  readonly hansardName?: string | null;
  readonly order?: number;
  readonly type?: PostType;
  readonly createdWhen?: string;
  readonly governmentDepartments?: readonly GovernmentDepartment[] | null;
  readonly postHolders?: readonly GovernmentOppositionPostHolder[] | null;
}

/** Answering body for written questions. */
export interface AnsweringBody {
  readonly id?: number;
  readonly name?: string | null;
  readonly shortName?: string | null;
  readonly target?: string | null;
  readonly department?: GovernmentDepartment;
}

/** One historical name of a member. */
export interface MemberName {
  readonly nameListAs?: string | null;
  readonly nameDisplayAs?: string | null;
  readonly nameFullTitle?: string | null;
  readonly nameAddressAs?: string | null;
  readonly startDate?: string;
  readonly endDate?: string | null;
}

/** One historical party affiliation of a member. */
export interface MemberParty {
  readonly party?: Party;
  readonly startDate?: string;
  readonly endDate?: string | null;
}

/** History of names, parties and memberships of a member. */
export interface MemberHistory {
  readonly id?: number;
  readonly thumbnailUrl?: string | null;
  readonly nameHistory?: readonly MemberName[] | null;
  readonly partyHistory?: readonly MemberParty[] | null;
  readonly houseMembershipHistory?: readonly HouseMembership[] | null;
}

/** Error envelope returned by the API for unexpected failures. */
export interface ApiErrorBody {
  readonly code?: number;
  readonly message?: string;
}
