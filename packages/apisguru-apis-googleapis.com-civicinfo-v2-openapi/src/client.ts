/**
 * Zero-dependency TypeScript SDK for the Google Civic Information API (v2).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  apiKey?: string;
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

/** Global query parameters accepted by every Civic Information endpoint. */
export interface CommonQuery {
  /** V1 error format. */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying the calling project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns the response with indentation and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota identifier, at most 40 characters. */
  quotaUser?: string;
  /** Upload protocol for media requests. */
  uploadProtocol?: string;
  /** Legacy upload protocol for media requests. */
  uploadType?: string;
}

export type OfficeLevel =
  | "international"
  | "country"
  | "administrativeArea1"
  | "regional"
  | "administrativeArea2"
  | "locality"
  | "subLocality1"
  | "subLocality2"
  | "special";

export type OfficeRole =
  | "headOfState"
  | "headOfGovernment"
  | "deputyHeadOfGovernment"
  | "governmentOfficer"
  | "executiveCouncil"
  | "legislatorUpperBody"
  | "legislatorLowerBody"
  | "highestCourtJudge"
  | "judge"
  | "schoolBoard"
  | "specialPurposeOfficer"
  | "otherRole";

export interface DivisionsQuery extends CommonQuery {
  /** Search query over OCD identifiers or human readable division names. */
  query?: string;
}

export interface ElectionsQuery extends CommonQuery {
  /** Whether to include data that has not been allowlisted yet. */
  productionDataOnly?: boolean;
}

export interface RepresentativeInfoByAddressQuery extends CommonQuery {
  /** Address to look up; only allowed when ocdId is not supplied. */
  address?: string;
  /** Whether to return offices and officials, not just districts. */
  includeOffices?: boolean;
  /** Office levels to filter by. */
  levels?: readonly OfficeLevel[];
  /** Office roles to filter by. */
  roles?: readonly OfficeRole[];
}

export interface RepresentativeInfoByDivisionQuery extends CommonQuery {
  /** Office levels to filter by. */
  levels?: readonly OfficeLevel[];
  /** Include every division contained in the requested division. */
  recursive?: boolean;
  /** Office roles to filter by. */
  roles?: readonly OfficeRole[];
}

export interface VoterInfoQuery extends CommonQuery {
  /** Registered address of the voter. */
  address: string;
  /** Unique election identifier. */
  electionId?: string;
  /** Restrict results to official state sources. */
  officialOnly?: boolean;
  /** Include data that has not been vetted yet. */
  productionDataOnly?: boolean;
  /** Return partial information instead of an error when matching fails. */
  returnAllAvailableData?: boolean;
}

export interface Channel {
  id?: string;
  type?: string;
}

export interface Source {
  name?: string;
  official?: boolean;
}

export interface SimpleAddressType {
  city?: string;
  line1?: string;
  line2?: string;
  line3?: string;
  locationName?: string;
  state?: string;
  zip?: string;
}

export interface ElectionOfficial {
  emailAddress?: string;
  faxNumber?: string;
  name?: string;
  officePhoneNumber?: string;
  title?: string;
}

export interface AdministrativeBody {
  absenteeVotingInfoUrl?: string;
  ballotInfoUrl?: string;
  correspondenceAddress?: SimpleAddressType;
  electionInfoUrl?: string;
  electionNoticeText?: string;
  electionNoticeUrl?: string;
  electionOfficials?: ElectionOfficial[];
  electionRegistrationConfirmationUrl?: string;
  electionRegistrationUrl?: string;
  electionRulesUrl?: string;
  hoursOfOperation?: string;
  name?: string;
  physicalAddress?: SimpleAddressType;
  voterServices?: string[];
  votingLocationFinderUrl?: string;
}

export interface AdministrationRegion {
  electionAdministrationBody?: AdministrativeBody;
  localJurisdiction?: AdministrationRegion;
  name?: string;
  sources?: Source[];
}

export interface DivisionSearchResult {
  aliases?: string[];
  name?: string;
  ocdId?: string;
}

export interface DivisionSearchResponse {
  kind?: string;
  results?: DivisionSearchResult[];
}

export interface Election {
  electionDay?: string;
  id?: string;
  name?: string;
  ocdDivisionId?: string;
  shapeLookupBehavior?: "shapeLookupDefault" | "shapeLookupDisabled" | "shapeLookupEnabled";
}

export interface ElectionsQueryResponse {
  elections?: Election[];
  kind?: string;
}

export interface GeographicDivision {
  alsoKnownAs?: string[];
  name?: string;
  officeIndices?: number[];
}

export interface Office {
  divisionId?: string;
  levels?: OfficeLevel[];
  name?: string;
  officialIndices?: number[];
  roles?: OfficeRole[];
  sources?: Source[];
}

export interface Official {
  address?: SimpleAddressType[];
  channels?: Channel[];
  emails?: string[];
  name?: string;
  party?: string;
  phones?: string[];
  photoUrl?: string;
  urls?: string[];
}

export interface RepresentativeInfoData {
  divisions?: Record<string, GeographicDivision>;
  offices?: Office[];
  officials?: Official[];
}

export interface RepresentativeInfoResponse extends RepresentativeInfoData {
  kind?: string;
  normalizedInput?: SimpleAddressType;
}

export interface Candidate {
  candidateUrl?: string;
  channels?: Channel[];
  email?: string;
  name?: string;
  orderOnBallot?: string;
  party?: string;
  phone?: string;
  photoUrl?: string;
}

export interface ElectoralDistrict {
  id?: string;
  name?: string;
  scope?:
    | "statewide"
    | "congressional"
    | "stateUpper"
    | "stateLower"
    | "countywide"
    | "judicial"
    | "schoolBoard"
    | "citywide"
    | "special"
    | "countyCouncil"
    | "township"
    | "ward"
    | "cityCouncil"
    | "national";
}

export interface Contest {
  ballotPlacement?: string;
  ballotTitle?: string;
  candidates?: Candidate[];
  district?: ElectoralDistrict;
  electorateSpecifications?: string;
  level?: OfficeLevel[];
  numberElected?: string;
  numberVotingFor?: string;
  office?: string;
  primaryParties?: string[];
  referendumBallotResponses?: string[];
  referendumBrief?: string;
  referendumConStatement?: string;
  referendumEffectOfAbstain?: string;
  referendumPassageThreshold?: string;
  referendumProStatement?: string;
  referendumSubtitle?: string;
  referendumText?: string;
  referendumTitle?: string;
  referendumUrl?: string;
  roles?: OfficeRole[];
  sources?: Source[];
  special?: string;
  type?: string;
}

export interface PollingLocation {
  address?: SimpleAddressType;
  endDate?: string;
  latitude?: number;
  longitude?: number;
  name?: string;
  notes?: string;
  pollingHours?: string;
  sources?: Source[];
  startDate?: string;
  voterServices?: string;
}

export interface Precinct {
  administrationRegionId?: string;
  contestId?: string[];
  datasetId?: string;
  earlyVoteSiteId?: string[];
  electoralDistrictId?: string[];
  id?: string;
  mailOnly?: boolean;
  name?: string;
  number?: string;
  ocdId?: string[];
  pollingLocationId?: string[];
  spatialBoundaryId?: string[];
  splitName?: string;
  ward?: string;
}

export interface VoterInfoResponse {
  contests?: Contest[];
  dropOffLocations?: PollingLocation[];
  earlyVoteSites?: PollingLocation[];
  election?: Election;
  kind?: string;
  mailOnly?: boolean;
  normalizedInput?: SimpleAddressType;
  otherElections?: Election[];
  pollingLocations?: PollingLocation[];
  precinctId?: string;
  precincts?: Precinct[];
  state?: AdministrationRegion[];
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/civicinfo/v2/divisions",
    operationId: "civicinfo.divisions.search",
  },
  {
    method: "GET",
    path: "/civicinfo/v2/elections",
    operationId: "civicinfo.elections.electionQuery",
  },
  {
    method: "GET",
    path: "/civicinfo/v2/representatives",
    operationId: "civicinfo.representatives.representativeInfoByAddress",
  },
  {
    method: "GET",
    path: "/civicinfo/v2/representatives/{ocdId}",
    operationId: "civicinfo.representatives.representativeInfoByDivision",
  },
  {
    method: "GET",
    path: "/civicinfo/v2/voterinfo",
    operationId: "civicinfo.elections.voterInfoQuery",
  },
];

export const DEFAULT_BASE_URL = "https://civicinfo.googleapis.com";

type QueryValue = string | number | boolean | undefined | readonly string[];
type QueryRecord = Record<string, QueryValue>;

function appendQuery(url: URL, query: QueryRecord): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === "") continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item !== "") url.searchParams.append(key, String(item));
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

function buildUrl(baseUrl: string, path: string, pathParams: Record<string, string>, query: QueryRecord): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  let rel = path;
  for (const [name, value] of Object.entries(pathParams)) {
    rel = rel.replace(`{${name}}`, encodeURIComponent(value));
  }
  if (rel.includes("{")) {
    throw new Error(`Unresolved path parameter in ${path}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${rel.startsWith("/") ? rel : `/${rel}`}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  appendQuery(url, query);
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function commonQuery(common: CommonQuery): QueryRecord {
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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class CivicInfoClient {
  private readonly apiKey: string | undefined;
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.apiKey = options.apiKey;
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    path: string,
    pathParams: Record<string, string>,
    query: QueryRecord
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, pathParams, query);
    const apiKey = this.apiKey;
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("accept", "application/json");
      if (apiKey !== undefined && apiKey !== "") {
        headers.set("x-goog-api-key", sanitizeHeaderValue(apiKey));
      }
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Searches political divisions by name or OCD id (GET /civicinfo/v2/divisions). */
  async searchDivisions(params: DivisionsQuery = {}): Promise<DivisionSearchResponse> {
    return this.request<DivisionSearchResponse>("/civicinfo/v2/divisions", {}, {
      ...commonQuery(params),
      query: params.query,
    });
  }

  /** Lists the elections available for querying (GET /civicinfo/v2/elections). */
  async listElections(params: ElectionsQuery = {}): Promise<ElectionsQueryResponse> {
    return this.request<ElectionsQueryResponse>("/civicinfo/v2/elections", {}, {
      ...commonQuery(params),
      productionDataOnly: params.productionDataOnly,
    });
  }

  /** Looks up representatives for an address (GET /civicinfo/v2/representatives). */
  async representativeInfoByAddress(
    params: RepresentativeInfoByAddressQuery = {}
  ): Promise<RepresentativeInfoResponse> {
    return this.request<RepresentativeInfoResponse>("/civicinfo/v2/representatives", {}, {
      ...commonQuery(params),
      address: params.address,
      includeOffices: params.includeOffices,
      levels: params.levels,
      roles: params.roles,
    });
  }

  /** Looks up representatives for a division (GET /civicinfo/v2/representatives/{ocdId}). */
  async representativeInfoByDivision(
    ocdId: string,
    params: RepresentativeInfoByDivisionQuery = {}
  ): Promise<RepresentativeInfoData> {
    if (ocdId === "") {
      throw new Error("ocdId is required");
    }
    return this.request<RepresentativeInfoData>("/civicinfo/v2/representatives/{ocdId}", { ocdId }, {
      ...commonQuery(params),
      levels: params.levels,
      recursive: params.recursive,
      roles: params.roles,
    });
  }

  /** Looks up voter information for a registered address (GET /civicinfo/v2/voterinfo). */
  async voterInfoQuery(params: VoterInfoQuery): Promise<VoterInfoResponse> {
    if (params.address === "") {
      throw new Error("address is required");
    }
    return this.request<VoterInfoResponse>("/civicinfo/v2/voterinfo", {}, {
      ...commonQuery(params),
      address: params.address,
      electionId: params.electionId,
      officialOnly: params.officialOnly,
      productionDataOnly: params.productionDataOnly,
      returnAllAvailableData: params.returnAllAvailableData,
    });
  }
}

export function createClient(options: ClientOptions = {}): CivicInfoClient {
  return new CivicInfoClient(options);
}
