/**
 * Request parameter and client option types of the UK Parliament Members SDK.
 */
import type { House, LocationType, PortraitCrop, PostType } from "./models";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Scalar accepted in a query string. */
export type QueryScalar = string | number | boolean;

/** Value accepted as a query-string parameter (arrays repeat the key). */
export type QueryValue = QueryScalar | null | undefined | readonly QueryScalar[];

/** Asynchronous source of a bearer token (e.g. an OAuth refresh flow). */
export type TokenProvider = () => Promise<string>;

/** Object form of a bearer token source. */
export interface AccessTokenSource {
  getToken(): Promise<string>;
}

/** Bearer token, token provider or token source. */
export type AccessToken = string | TokenProvider | AccessTokenSource;

/** Constructor options for the client. */
export interface ClientOptions {
  /** API root, defaults to the public Members API host. */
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
  /** Origin every request must stay on (defaults to the origin of `baseUrl`). */
  allowedOrigin?: string;
  /** Bearer token or single-flight token provider sent as `Authorization`. */
  accessToken?: AccessToken;
  /** Maximum accepted response body size in characters (default 8 MiB). */
  maxResponseBytes?: number;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Parameters of `browseLocation`. */
export interface BrowseLocationParams {
  locationType: LocationType;
  locationName: string;
}

/** Parameters of `searchConstituencies`. */
export interface SearchConstituenciesParams {
  searchText?: string;
  skip?: number;
  take?: number;
}

/** Parameters of `searchLordsInterestsRegister`. */
export interface LordsInterestsRegisterParams {
  searchTerm?: string;
  page?: number;
  includeDeleted?: boolean;
}

/** Parameters of `searchLordsInterestsStaff`. */
export interface LordsInterestsStaffParams {
  searchTerm?: string;
  page?: number;
}

/** Parameters of `getMemberHistory`. */
export interface MemberHistoryParams {
  ids?: readonly number[];
}

/** Parameters of the members search endpoint. */
export interface SearchMembersParams {
  Name?: string;
  Location?: string;
  PostTitle?: string;
  PartyId?: number;
  House?: House;
  ConstituencyId?: number;
  NameStartsWith?: string;
  Gender?: string;
  MembershipStartedSince?: string | Date;
  "MembershipEnded.MembershipEndedSince"?: string | Date;
  "MembershipEnded.MembershipEndReasonIds"?: readonly number[];
  "MembershipInDateRange.WasMemberOnOrAfter"?: string | Date;
  "MembershipInDateRange.WasMemberOnOrBefore"?: string | Date;
  "MembershipInDateRange.WasMemberOfHouse"?: House;
  IsEligible?: boolean;
  IsCurrentMember?: boolean;
  PolicyInterestId?: number;
  Experience?: string;
  skip?: number;
  take?: number;
}

/** Parameters of `searchHistoricalMembers`. */
export interface SearchHistoricalMembersParams {
  name?: string;
  dateToSearchFor?: string | Date;
  skip?: number;
  take?: number;
}

/** Parameters of `getMember`. */
export interface GetMemberParams {
  detailsForDate?: string | Date;
}

/** Parameters accepted by the paged member sub-resources. */
export interface PagedParams {
  page?: number;
}

/** Parameters of `getMemberPortrait`. */
export interface PortraitParams {
  cropType?: PortraitCrop;
  webVersion?: boolean;
}

/** Parameters of `getMemberRegisteredInterests`. */
export interface RegisteredInterestsParams {
  house?: House;
}

/** Parameters of `getMemberVoting`. */
export interface MemberVotingParams {
  house: House;
  page?: number;
}

/** Parameters of `listGovernmentPosts` / `listOppositionPosts`. */
export interface PostFiltersParams {
  departmentId?: number;
}

/** Parameters of `listSpokespersons`. */
export interface SpokespersonsParams {
  partyId?: number;
}

/** Parameters of the reference list endpoints. */
export interface ReferenceParams {
  id?: number;
  nameContains?: string;
}

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type { House, LocationType, PortraitCrop, PostType };
