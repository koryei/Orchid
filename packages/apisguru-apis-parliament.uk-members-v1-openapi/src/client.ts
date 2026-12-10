/**
 * Zero-dependency TypeScript SDK for the UK Parliament Members API
 * (`apisguru-apis-parliament.uk-members-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * All request inputs are validated before they reach the network: origins are
 * pinned (no SSRF), path segments cannot traverse, header names/values cannot
 * smuggle CRLF, query keys cannot pollute prototypes, bearer tokens are
 * resolved through a single-flight provider and secrets are redacted from
 * every error surfaced to callers.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document (43 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/api/Location/Browse/{locationType}/{locationName}", operationId: "browseLocation" },
  { method: "GET", path: "/api/Location/Constituency/Search", operationId: "searchConstituencies" },
  { method: "GET", path: "/api/Location/Constituency/{id}", operationId: "getConstituency" },
  {
    method: "GET",
    path: "/api/Location/Constituency/{id}/ElectionResult/Latest",
    operationId: "getConstituencyLatestElectionResult",
  },
  {
    method: "GET",
    path: "/api/Location/Constituency/{id}/ElectionResult/{electionId}",
    operationId: "getConstituencyElectionResult",
  },
  {
    method: "GET",
    path: "/api/Location/Constituency/{id}/ElectionResults",
    operationId: "listConstituencyElectionResults",
  },
  { method: "GET", path: "/api/Location/Constituency/{id}/Geometry", operationId: "getConstituencyGeometry" },
  {
    method: "GET",
    path: "/api/Location/Constituency/{id}/Representations",
    operationId: "listConstituencyRepresentations",
  },
  { method: "GET", path: "/api/Location/Constituency/{id}/Synopsis", operationId: "getConstituencySynopsis" },
  { method: "GET", path: "/api/LordsInterests/Register", operationId: "searchLordsInterestsRegister" },
  { method: "GET", path: "/api/LordsInterests/Staff", operationId: "searchLordsInterestsStaff" },
  { method: "GET", path: "/api/Members/History", operationId: "getMemberHistory" },
  { method: "GET", path: "/api/Members/Search", operationId: "searchMembers" },
  { method: "GET", path: "/api/Members/SearchHistorical", operationId: "searchHistoricalMembers" },
  { method: "GET", path: "/api/Members/{id}", operationId: "getMember" },
  { method: "GET", path: "/api/Members/{id}/Biography", operationId: "getMemberBiography" },
  { method: "GET", path: "/api/Members/{id}/Contact", operationId: "getMemberContact" },
  { method: "GET", path: "/api/Members/{id}/ContributionSummary", operationId: "getMemberContributionSummary" },
  { method: "GET", path: "/api/Members/{id}/Edms", operationId: "getMemberEarlyDayMotions" },
  { method: "GET", path: "/api/Members/{id}/Experience", operationId: "getMemberExperience" },
  { method: "GET", path: "/api/Members/{id}/Focus", operationId: "getMemberFocus" },
  { method: "GET", path: "/api/Members/{id}/LatestElectionResult", operationId: "getMemberLatestElectionResult" },
  { method: "GET", path: "/api/Members/{id}/Portrait", operationId: "getMemberPortrait" },
  { method: "GET", path: "/api/Members/{id}/PortraitUrl", operationId: "getMemberPortraitUrl" },
  { method: "GET", path: "/api/Members/{id}/RegisteredInterests", operationId: "getMemberRegisteredInterests" },
  { method: "GET", path: "/api/Members/{id}/Staff", operationId: "getMemberStaff" },
  { method: "GET", path: "/api/Members/{id}/Synopsis", operationId: "getMemberSynopsis" },
  { method: "GET", path: "/api/Members/{id}/Thumbnail", operationId: "getMemberThumbnail" },
  { method: "GET", path: "/api/Members/{id}/ThumbnailUrl", operationId: "getMemberThumbnailUrl" },
  { method: "GET", path: "/api/Members/{id}/Voting", operationId: "getMemberVoting" },
  { method: "GET", path: "/api/Members/{id}/WrittenQuestions", operationId: "getMemberWrittenQuestions" },
  { method: "GET", path: "/api/Parties/GetActive/{house}", operationId: "getActiveParties" },
  { method: "GET", path: "/api/Parties/LordsByType/{forDate}", operationId: "getLordsByType" },
  { method: "GET", path: "/api/Parties/StateOfTheParties/{house}/{forDate}", operationId: "getStateOfTheParties" },
  { method: "GET", path: "/api/Posts/Departments/{type}", operationId: "listDepartmentsByType" },
  { method: "GET", path: "/api/Posts/GovernmentPosts", operationId: "listGovernmentPosts" },
  { method: "GET", path: "/api/Posts/OppositionPosts", operationId: "listOppositionPosts" },
  { method: "GET", path: "/api/Posts/SpeakerAndDeputies/{forDate}", operationId: "listSpeakerAndDeputies" },
  { method: "GET", path: "/api/Posts/Spokespersons", operationId: "listSpokespersons" },
  { method: "GET", path: "/api/Reference/AnsweringBodies", operationId: "listAnsweringBodies" },
  { method: "GET", path: "/api/Reference/Departments", operationId: "listReferenceDepartments" },
  { method: "GET", path: "/api/Reference/Departments/{id}/Logo", operationId: "getDepartmentLogo" },
  { method: "GET", path: "/api/Reference/PolicyInterests", operationId: "listPolicyInterests" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Scalar accepted in a query string. */
export type QueryScalar = string | number | boolean;

/** Value accepted as a query-string parameter (arrays repeat the key). */
export type QueryValue = QueryScalar | null | undefined | readonly QueryScalar[];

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

/** Asynchronous source of a bearer token (e.g. an OAuth refresh flow). */
export type TokenProvider = () => Promise<string>;

/** Object form of a bearer token source. */
export interface AccessTokenSource {
  getToken(): Promise<string>;
}

/** Bearer token, token provider or token source. */
export type AccessToken = string | TokenProvider | AccessTokenSource;

/** Constructor options for {@link OrchidClient}. */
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

/** Error thrown for non-2xx responses or malformed payloads (secrets redacted). */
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

const DEFAULT_BASE_URL = "https://members-api.parliament.uk";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const DEFAULT_MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
const MAX_PATH_PARAM_LENGTH = 512;
const TOKEN_TTL_MS = 30_000;
const REDACTED = "[REDACTED]";

const FORBIDDEN_KEYS = new Set<string>(["__proto__", "prototype", "constructor"]);
const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const SECRET_KEY_PATTERN = /(?:authorization|api[-_]?key|access[-_]?token|refresh[-_]?token|token|secret|password|cookie)/i;
const BEARER_PATTERN = /\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{4,}/gi;

function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key.toLowerCase());
}

function hasControlChars(value: string): boolean {
  return /[\u0000-\u001f\u007f]/.test(value);
}

/** Replace every known secret (and any bearer credential) inside `text`. */
export function redactSecrets(text: string, secrets: readonly string[] = []): string {
  let output = text;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      output = output.split(secret).join(REDACTED);
    }
  }
  return output.replace(BEARER_PATTERN, (match) => `${match.split(/\s/)[0] ?? "Bearer"} ${REDACTED}`);
}

function redactValue(value: unknown, secrets: readonly string[], depth = 0): unknown {
  if (depth > 8) {
    return REDACTED;
  }
  if (typeof value === "string") {
    return redactSecrets(value, secrets);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => redactValue(entry, secrets, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (isForbiddenKey(key)) {
        continue;
      }
      output[key] = SECRET_KEY_PATTERN.test(key) ? REDACTED : redactValue(entry, secrets, depth + 1);
    }
    return output;
  }
  return value;
}

/** Drop `__proto__`, `constructor` and `prototype` keys from parsed JSON. */
export function stripDangerousKeys(value: unknown, depth = 0): unknown {
  if (depth > 32) {
    return undefined;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => stripDangerousKeys(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (isForbiddenKey(key)) {
        continue;
      }
      output[key] = stripDangerousKeys(entry, depth + 1);
    }
    return output;
  }
  return value;
}

/** Validate a header name and value, rejecting CRLF and control characters. */
export function sanitizeHeader(name: string, value: string): [string, string] {
  if (!HEADER_NAME_PATTERN.test(name) || isForbiddenKey(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (hasControlChars(value)) {
    throw new Error(`Invalid control character in header ${name}`);
  }
  return [name, value];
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
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
  return stripDangerousKeys(parsed);
}

/** Decode percent-encoding up to three layers to inspect the real payload. */
function decodeLayers(text: string): string {
  let current = text;
  for (let layer = 0; layer < 3; layer += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/** Encode a path parameter, rejecting traversal and control characters. */
function pathParam(value: string | number): string {
  const text = String(value);
  if (text.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (text.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error("Path parameter too long");
  }
  const decoded = decodeLayers(text);
  if (/[/\\]/.test(decoded) || hasControlChars(decoded)) {
    throw new Error("Invalid path parameter");
  }
  if (decoded === "." || decoded === ".." || decoded.includes("..")) {
    throw new Error("Invalid path parameter");
  }
  return encodeURIComponent(text);
}

/** Date values are sent as ISO-8601 strings; `Date` instances are converted. */
function dateParam(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : value;
}

function toDateParam(value: string | Date | undefined): string | undefined {
  return value === undefined ? undefined : dateParam(value);
}

function isQueryList(value: QueryValue): value is readonly QueryScalar[] {
  return typeof value === "object" && value !== null;
}

/** Validate a query key so it cannot pollute a prototype or inject headers. */
function queryKey(key: string): string {
  if (key.length === 0 || key.length > 128) {
    throw new Error("Invalid query parameter name");
  }
  if (isForbiddenKey(key) || hasControlChars(key) || /[&=#?]/.test(key)) {
    throw new Error(`Forbidden query parameter name: ${key.slice(0, 32)}`);
  }
  return key;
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

/**
 * Typed client for the UK Parliament Members API.
 *
 * @example
 * const client = new OrchidClient();
 * const member = await client.getMember(172);
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly origin: string;
  private readonly accessToken: AccessToken | undefined;
  private readonly maxResponseBytes: number;
  private tokenCache: { value: string; expiresAt: number } | null = null;
  private tokenInflight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.origin = new URL(this.normalizedBase()).origin;
    if (options.allowedOrigin !== undefined && new URL(options.allowedOrigin).origin !== this.origin) {
      throw new Error("allowedOrigin must match the configured baseUrl origin");
    }
    this.headers = Object.freeze({ ...(options.headers ?? {}) });
    for (const [name, value] of Object.entries(this.headers)) {
      sanitizeHeader(name, value);
    }
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.accessToken = options.accessToken;
    this.maxResponseBytes = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
  }

  private normalizedBase(): string {
    return this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (hasControlChars(path)) {
      throw new Error("Invalid characters in request path");
    }
    const base = this.normalizedBase();
    const normalized = path.replace(/\\/g, "/");
    if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(normalized) || normalized.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const relative = normalized.startsWith("/") ? normalized : `/${normalized}`;
    if (relative.startsWith("/\\") || /^\/\/(?:[^/])/.test(relative)) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("Credentials in URL are not allowed");
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const basePath = new URL(base).pathname.replace(/\/$/, "");
    if (basePath.length > 0 && !url.pathname.startsWith(basePath)) {
      throw new Error("URL escapes the configured base path (SSRF blocked)");
    }
    this.appendQuery(url, query);
    return url;
  }

  private appendQuery(url: URL, query?: Record<string, QueryValue>): void {
    for (const [rawKey, value] of Object.entries(query ?? {})) {
      const key = queryKey(rawKey);
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (isQueryList(value)) {
        for (const entry of value) {
          url.searchParams.append(key, this.queryScalar(entry));
        }
        continue;
      }
      url.searchParams.set(key, this.queryScalar(value));
    }
  }

  private queryScalar(value: QueryScalar): string {
    const text = String(value);
    if (hasControlChars(text)) {
      throw new Error("Invalid control character in query value");
    }
    return text;
  }

  /** Resolve the bearer token with a single-flight refresh (no duplicate refreshes). */
  private async resolveToken(): Promise<string | null> {
    const source = this.accessToken;
    if (source === undefined) {
      return null;
    }
    if (typeof source === "string") {
      return source;
    }
    if (this.tokenCache !== null && this.tokenCache.expiresAt > Date.now()) {
      return this.tokenCache.value;
    }
    if (this.tokenInflight !== null) {
      return this.tokenInflight;
    }
    const pending = (async (): Promise<string> => {
      const value = await (typeof source === "function" ? source() : source.getToken());
      if (typeof value !== "string" || value.length === 0 || hasControlChars(value)) {
        throw new Error("Invalid access token");
      }
      this.tokenCache = { value, expiresAt: Date.now() + TOKEN_TTL_MS };
      return value;
    })();
    this.tokenInflight = pending;
    try {
      return await pending;
    } finally {
      this.tokenInflight = null;
    }
  }

  private async buildHeaders(): Promise<Headers> {
    const headers = new Headers();
    for (const [name, value] of Object.entries(this.headers)) {
      const [safeName, safeValue] = sanitizeHeader(name, value);
      headers.set(safeName, safeValue);
    }
    headers.set("Accept", "application/json");
    const token = await this.resolveToken();
    if (token !== null) {
      const [name, value] = sanitizeHeader("Authorization", `Bearer ${token}`);
      headers.set(name, value);
    }
    return headers;
  }

  private secrets(): readonly string[] {
    const found: string[] = [];
    if (typeof this.accessToken === "string") {
      found.push(this.accessToken);
    }
    if (this.tokenCache !== null) {
      found.push(this.tokenCache.value);
    }
    for (const [name, value] of Object.entries(this.headers)) {
      if (SECRET_KEY_PATTERN.test(name)) {
        found.push(value.replace(/^(?:Bearer|Basic)\s+/i, ""));
      }
    }
    return found;
  }

  private redactError(error: unknown): unknown {
    const secrets = this.secrets();
    if (error instanceof ApiError) {
      return new ApiError(redactSecrets(error.message, secrets), error.status, redactValue(error.body, secrets));
    }
    if (error instanceof Error) {
      const message = redactSecrets(error.message, secrets);
      const safe = new Error(message);
      safe.name = error.name;
      return safe;
    }
    return error;
  }

  private async readLimited(response: Response): Promise<string> {
    const declared = Number(response.headers.get("Content-Length") ?? "0");
    if (Number.isFinite(declared) && declared > this.maxResponseBytes) {
      throw new ApiError("Response body too large", response.status, undefined);
    }
    const text = await response.text();
    if (text.length > this.maxResponseBytes) {
      throw new ApiError("Response body too large", response.status, undefined);
    }
    return text;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `GET /api/Location/Browse/{locationType}/{locationName}` */
  async browseLocation(params: BrowseLocationParams, options: RequestOptions = {}): Promise<Item<Location>> {
    return this.request<Item<Location>>(
      "GET",
      `/api/Location/Browse/${pathParam(params.locationType)}/${pathParam(params.locationName)}`,
      {},
      options
    );
  }

  /** `GET /api/Location/Constituency/Search` */
  async searchConstituencies(
    params: SearchConstituenciesParams = {},
    options: RequestOptions = {}
  ): Promise<SearchResult<Item<Constituency>>> {
    return this.request<SearchResult<Item<Constituency>>>(
      "GET",
      "/api/Location/Constituency/Search",
      { searchText: params.searchText, skip: params.skip, take: params.take },
      options
    );
  }

  /** `GET /api/Location/Constituency/{id}` */
  async getConstituency(id: number, options: RequestOptions = {}): Promise<Item<Constituency>> {
    return this.request<Item<Constituency>>("GET", `/api/Location/Constituency/${pathParam(id)}`, {}, options);
  }

  /** `GET /api/Location/Constituency/{id}/ElectionResult/Latest` */
  async getConstituencyLatestElectionResult(
    id: number,
    options: RequestOptions = {}
  ): Promise<Item<ElectionResult>> {
    return this.request<Item<ElectionResult>>(
      "GET",
      `/api/Location/Constituency/${pathParam(id)}/ElectionResult/Latest`,
      {},
      options
    );
  }

  /** `GET /api/Location/Constituency/{id}/ElectionResult/{electionId}` */
  async getConstituencyElectionResult(
    id: number,
    electionId: number,
    options: RequestOptions = {}
  ): Promise<Item<ElectionResult>> {
    return this.request<Item<ElectionResult>>(
      "GET",
      `/api/Location/Constituency/${pathParam(id)}/ElectionResult/${pathParam(electionId)}`,
      {},
      options
    );
  }

  /** `GET /api/Location/Constituency/{id}/ElectionResults` */
  async listConstituencyElectionResults(
    id: number,
    options: RequestOptions = {}
  ): Promise<Item<readonly ElectionResult[] | null>> {
    return this.request<Item<readonly ElectionResult[] | null>>(
      "GET",
      `/api/Location/Constituency/${pathParam(id)}/ElectionResults`,
      {},
      options
    );
  }

  /** `GET /api/Location/Constituency/{id}/Geometry` */
  async getConstituencyGeometry(id: number, options: RequestOptions = {}): Promise<StringItem> {
    return this.request<StringItem>("GET", `/api/Location/Constituency/${pathParam(id)}/Geometry`, {}, options);
  }

  /** `GET /api/Location/Constituency/{id}/Representations` */
  async listConstituencyRepresentations(
    id: number,
    options: RequestOptions = {}
  ): Promise<Item<readonly unknown[] | null>> {
    return this.request<Item<readonly unknown[] | null>>(
      "GET",
      `/api/Location/Constituency/${pathParam(id)}/Representations`,
      {},
      options
    );
  }

  /** `GET /api/Location/Constituency/{id}/Synopsis` */
  async getConstituencySynopsis(id: number, options: RequestOptions = {}): Promise<StringItem> {
    return this.request<StringItem>("GET", `/api/Location/Constituency/${pathParam(id)}/Synopsis`, {}, options);
  }

  /** `GET /api/LordsInterests/Register` */
  async searchLordsInterestsRegister(
    params: LordsInterestsRegisterParams = {},
    options: RequestOptions = {}
  ): Promise<SearchResult<unknown>> {
    return this.request<SearchResult<unknown>>(
      "GET",
      "/api/LordsInterests/Register",
      { searchTerm: params.searchTerm, page: params.page, includeDeleted: params.includeDeleted },
      options
    );
  }

  /** `GET /api/LordsInterests/Staff` */
  async searchLordsInterestsStaff(
    params: LordsInterestsStaffParams = {},
    options: RequestOptions = {}
  ): Promise<SearchResult<unknown>> {
    return this.request<SearchResult<unknown>>(
      "GET",
      "/api/LordsInterests/Staff",
      { searchTerm: params.searchTerm, page: params.page },
      options
    );
  }

  /** `GET /api/Members/History` */
  async getMemberHistory(
    params: MemberHistoryParams = {},
    options: RequestOptions = {}
  ): Promise<readonly Item<MemberHistory>[]> {
    return this.request<readonly Item<MemberHistory>[]>(
      "GET",
      "/api/Members/History",
      { ids: params.ids },
      options
    );
  }

  /** `GET /api/Members/Search` */
  async searchMembers(
    params: SearchMembersParams = {},
    options: RequestOptions = {}
  ): Promise<SearchResult<MemberItem>> {
    return this.request<SearchResult<MemberItem>>(
      "GET",
      "/api/Members/Search",
      {
        Name: params.Name,
        Location: params.Location,
        PostTitle: params.PostTitle,
        PartyId: params.PartyId,
        House: params.House,
        ConstituencyId: params.ConstituencyId,
        NameStartsWith: params.NameStartsWith,
        Gender: params.Gender,
        MembershipStartedSince: toDateParam(params.MembershipStartedSince),
        "MembershipEnded.MembershipEndedSince": toDateParam(params["MembershipEnded.MembershipEndedSince"]),
        "MembershipEnded.MembershipEndReasonIds": params["MembershipEnded.MembershipEndReasonIds"],
        "MembershipInDateRange.WasMemberOnOrAfter": toDateParam(
          params["MembershipInDateRange.WasMemberOnOrAfter"]
        ),
        "MembershipInDateRange.WasMemberOnOrBefore": toDateParam(
          params["MembershipInDateRange.WasMemberOnOrBefore"]
        ),
        "MembershipInDateRange.WasMemberOfHouse": params["MembershipInDateRange.WasMemberOfHouse"],
        IsEligible: params.IsEligible,
        IsCurrentMember: params.IsCurrentMember,
        PolicyInterestId: params.PolicyInterestId,
        Experience: params.Experience,
        skip: params.skip,
        take: params.take,
      },
      options
    );
  }

  /** `GET /api/Members/SearchHistorical` */
  async searchHistoricalMembers(
    params: SearchHistoricalMembersParams = {},
    options: RequestOptions = {}
  ): Promise<SearchResult<MemberItem>> {
    return this.request<SearchResult<MemberItem>>(
      "GET",
      "/api/Members/SearchHistorical",
      {
        name: params.name,
        dateToSearchFor: toDateParam(params.dateToSearchFor),
        skip: params.skip,
        take: params.take,
      },
      options
    );
  }

  /** `GET /api/Members/{id}` */
  async getMember(id: number, params: GetMemberParams = {}, options: RequestOptions = {}): Promise<MemberItem> {
    return this.request<MemberItem>(
      "GET",
      `/api/Members/${pathParam(id)}`,
      { detailsForDate: toDateParam(params.detailsForDate) },
      options
    );
  }

  /** `GET /api/Members/{id}/Biography` */
  async getMemberBiography(id: number, options: RequestOptions = {}): Promise<Item<unknown>> {
    return this.request<Item<unknown>>("GET", `/api/Members/${pathParam(id)}/Biography`, {}, options);
  }

  /** `GET /api/Members/{id}/Contact` */
  async getMemberContact(id: number, options: RequestOptions = {}): Promise<Item<readonly unknown[] | null>> {
    return this.request<Item<readonly unknown[] | null>>(
      "GET",
      `/api/Members/${pathParam(id)}/Contact`,
      {},
      options
    );
  }

  /** `GET /api/Members/{id}/ContributionSummary` */
  async getMemberContributionSummary(
    id: number,
    params: PagedParams = {},
    options: RequestOptions = {}
  ): Promise<SearchResult<unknown>> {
    return this.request<SearchResult<unknown>>(
      "GET",
      `/api/Members/${pathParam(id)}/ContributionSummary`,
      { page: params.page },
      options
    );
  }

  /** `GET /api/Members/{id}/Edms` */
  async getMemberEarlyDayMotions(
    id: number,
    params: PagedParams = {},
    options: RequestOptions = {}
  ): Promise<SearchResult<unknown>> {
    return this.request<SearchResult<unknown>>(
      "GET",
      `/api/Members/${pathParam(id)}/Edms`,
      { page: params.page },
      options
    );
  }

  /** `GET /api/Members/{id}/Experience` */
  async getMemberExperience(id: number, options: RequestOptions = {}): Promise<Item<readonly unknown[] | null>> {
    return this.request<Item<readonly unknown[] | null>>(
      "GET",
      `/api/Members/${pathParam(id)}/Experience`,
      {},
      options
    );
  }

  /** `GET /api/Members/{id}/Focus` */
  async getMemberFocus(id: number, options: RequestOptions = {}): Promise<Item<readonly unknown[] | null>> {
    return this.request<Item<readonly unknown[] | null>>(
      "GET",
      `/api/Members/${pathParam(id)}/Focus`,
      {},
      options
    );
  }

  /** `GET /api/Members/{id}/LatestElectionResult` */
  async getMemberLatestElectionResult(id: number, options: RequestOptions = {}): Promise<Item<ElectionResult>> {
    return this.request<Item<ElectionResult>>(
      "GET",
      `/api/Members/${pathParam(id)}/LatestElectionResult`,
      {},
      options
    );
  }

  /** `GET /api/Members/{id}/Portrait` */
  async getMemberPortrait(
    id: number,
    params: PortraitParams = {},
    options: RequestOptions = {}
  ): Promise<Response> {
    return this.requestRaw(
      "GET",
      `/api/Members/${pathParam(id)}/Portrait`,
      { cropType: params.cropType, webVersion: params.webVersion ?? true },
      options
    );
  }

  /** `GET /api/Members/{id}/PortraitUrl` */
  async getMemberPortraitUrl(id: number, options: RequestOptions = {}): Promise<StringItem> {
    return this.request<StringItem>("GET", `/api/Members/${pathParam(id)}/PortraitUrl`, {}, options);
  }

  /** `GET /api/Members/{id}/RegisteredInterests` */
  async getMemberRegisteredInterests(
    id: number,
    params: RegisteredInterestsParams = {},
    options: RequestOptions = {}
  ): Promise<Item<readonly unknown[] | null>> {
    return this.request<Item<readonly unknown[] | null>>(
      "GET",
      `/api/Members/${pathParam(id)}/RegisteredInterests`,
      { house: params.house },
      options
    );
  }

  /** `GET /api/Members/{id}/Staff` */
  async getMemberStaff(id: number, options: RequestOptions = {}): Promise<Item<readonly unknown[] | null>> {
    return this.request<Item<readonly unknown[] | null>>(
      "GET",
      `/api/Members/${pathParam(id)}/Staff`,
      {},
      options
    );
  }

  /** `GET /api/Members/{id}/Synopsis` */
  async getMemberSynopsis(id: number, options: RequestOptions = {}): Promise<StringItem> {
    return this.request<StringItem>("GET", `/api/Members/${pathParam(id)}/Synopsis`, {}, options);
  }

  /** `GET /api/Members/{id}/Thumbnail` */
  async getMemberThumbnail(id: number, options: RequestOptions = {}): Promise<Response> {
    return this.requestRaw("GET", `/api/Members/${pathParam(id)}/Thumbnail`, {}, options);
  }

  /** `GET /api/Members/{id}/ThumbnailUrl` */
  async getMemberThumbnailUrl(id: number, options: RequestOptions = {}): Promise<StringItem> {
    return this.request<StringItem>("GET", `/api/Members/${pathParam(id)}/ThumbnailUrl`, {}, options);
  }

  /** `GET /api/Members/{id}/Voting` */
  async getMemberVoting(
    id: number,
    params: MemberVotingParams,
    options: RequestOptions = {}
  ): Promise<SearchResult<unknown>> {
    return this.request<SearchResult<unknown>>(
      "GET",
      `/api/Members/${pathParam(id)}/Voting`,
      { house: params.house, page: params.page },
      options
    );
  }

  /** `GET /api/Members/{id}/WrittenQuestions` */
  async getMemberWrittenQuestions(
    id: number,
    params: PagedParams = {},
    options: RequestOptions = {}
  ): Promise<SearchResult<unknown>> {
    return this.request<SearchResult<unknown>>(
      "GET",
      `/api/Members/${pathParam(id)}/WrittenQuestions`,
      { page: params.page },
      options
    );
  }

  /** `GET /api/Parties/GetActive/{house}` */
  async getActiveParties(house: House, options: RequestOptions = {}): Promise<SearchResult<Item<Party>>> {
    return this.request<SearchResult<Item<Party>>>(
      "GET",
      `/api/Parties/GetActive/${pathParam(house)}`,
      {},
      options
    );
  }

  /** `GET /api/Parties/LordsByType/{forDate}` */
  async getLordsByType(forDate: string | Date, options: RequestOptions = {}): Promise<SearchResult<unknown>> {
    return this.request<SearchResult<unknown>>(
      "GET",
      `/api/Parties/LordsByType/${pathParam(dateParam(forDate))}`,
      {},
      options
    );
  }

  /** `GET /api/Parties/StateOfTheParties/{house}/{forDate}` */
  async getStateOfTheParties(
    house: House,
    forDate: string | Date,
    options: RequestOptions = {}
  ): Promise<SearchResult<Item<PartySeatCount>>> {
    return this.request<SearchResult<Item<PartySeatCount>>>(
      "GET",
      `/api/Parties/StateOfTheParties/${pathParam(house)}/${pathParam(dateParam(forDate))}`,
      {},
      options
    );
  }

  /** `GET /api/Posts/Departments/{type}` */
  async listDepartmentsByType(
    type: PostType,
    options: RequestOptions = {}
  ): Promise<readonly GovernmentDepartment[]> {
    return this.request<readonly GovernmentDepartment[]>(
      "GET",
      `/api/Posts/Departments/${pathParam(type)}`,
      {},
      options
    );
  }

  /** `GET /api/Posts/GovernmentPosts` */
  async listGovernmentPosts(
    params: PostFiltersParams = {},
    options: RequestOptions = {}
  ): Promise<readonly Item<GovernmentOppositionPost>[]> {
    return this.request<readonly Item<GovernmentOppositionPost>[]>(
      "GET",
      "/api/Posts/GovernmentPosts",
      { departmentId: params.departmentId },
      options
    );
  }

  /** `GET /api/Posts/OppositionPosts` */
  async listOppositionPosts(
    params: PostFiltersParams = {},
    options: RequestOptions = {}
  ): Promise<readonly Item<GovernmentOppositionPost>[]> {
    return this.request<readonly Item<GovernmentOppositionPost>[]>(
      "GET",
      "/api/Posts/OppositionPosts",
      { departmentId: params.departmentId },
      options
    );
  }

  /** `GET /api/Posts/SpeakerAndDeputies/{forDate}` */
  async listSpeakerAndDeputies(
    forDate: string | Date,
    options: RequestOptions = {}
  ): Promise<readonly MemberItem[]> {
    return this.request<readonly MemberItem[]>(
      "GET",
      `/api/Posts/SpeakerAndDeputies/${pathParam(dateParam(forDate))}`,
      {},
      options
    );
  }

  /** `GET /api/Posts/Spokespersons` */
  async listSpokespersons(
    params: SpokespersonsParams = {},
    options: RequestOptions = {}
  ): Promise<readonly Item<GovernmentOppositionPost>[]> {
    return this.request<readonly Item<GovernmentOppositionPost>[]>(
      "GET",
      "/api/Posts/Spokespersons",
      { partyId: params.partyId },
      options
    );
  }

  /** `GET /api/Reference/AnsweringBodies` */
  async listAnsweringBodies(
    params: ReferenceParams = {},
    options: RequestOptions = {}
  ): Promise<readonly AnsweringBody[]> {
    return this.request<readonly AnsweringBody[]>(
      "GET",
      "/api/Reference/AnsweringBodies",
      { id: params.id, nameContains: params.nameContains },
      options
    );
  }

  /** `GET /api/Reference/Departments` */
  async listReferenceDepartments(
    params: ReferenceParams = {},
    options: RequestOptions = {}
  ): Promise<readonly GovernmentDepartment[]> {
    return this.request<readonly GovernmentDepartment[]>(
      "GET",
      "/api/Reference/Departments",
      { id: params.id, nameContains: params.nameContains },
      options
    );
  }

  /** `GET /api/Reference/Departments/{id}/Logo` */
  async getDepartmentLogo(id: number, options: RequestOptions = {}): Promise<Response> {
    return this.requestRaw("GET", `/api/Reference/Departments/${pathParam(id)}/Logo`, {}, options);
  }

  /** `GET /api/Reference/PolicyInterests` */
  async listPolicyInterests(options: RequestOptions = {}): Promise<readonly GenericReferenceData[]> {
    return this.request<readonly GenericReferenceData[]>("GET", "/api/Reference/PolicyInterests", {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, path, query, options);
    const text = await this.readLimited(response);
    return parseBody(text, true) as T;
  }

  private async requestRaw(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<Response> {
    return this.send(method, path, query, options);
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<Response> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = await this.buildHeaders();
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        if (response.ok) {
          return response;
        }
        const text = await this.readLimited(response);
        const parsed = parseBody(text, false);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw this.redactError(error);
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw this.redactError(error);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw this.redactError(lastError);
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
