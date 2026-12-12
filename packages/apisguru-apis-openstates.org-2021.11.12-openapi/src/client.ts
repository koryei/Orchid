/**
 * Zero-dependency TypeScript SDK for the Open States API v3
 * (`apisguru-apis-openstates.org-2021.11.12-openapi`).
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
  { method: "GET", path: "/bills", operationId: "bills_search_bills_get" },
  {
    method: "GET",
    path: "/bills/ocd-bill/{openstates_bill_id}",
    operationId: "bill_detail_by_id_bills_ocd_bill__openstates_bill_id__get",
  },
  {
    method: "GET",
    path: "/bills/{jurisdiction}/{session}/{bill_id}",
    operationId: "bill_detail_bills__jurisdiction___session___bill_id__get",
  },
  { method: "GET", path: "/committees", operationId: "committee_list_committees_get" },
  {
    method: "GET",
    path: "/committees/{committee_id}",
    operationId: "committee_detail_committees__committee_id__get",
  },
  { method: "GET", path: "/events", operationId: "event_list_events_get" },
  { method: "GET", path: "/events/{event_id}", operationId: "event_detail_events__event_id__get" },
  { method: "GET", path: "/jurisdictions", operationId: "jurisdiction_list_jurisdictions_get" },
  {
    method: "GET",
    path: "/jurisdictions/{jurisdiction_id}",
    operationId: "jurisdiction_detail_jurisdictions__jurisdiction_id__get",
  },
  { method: "GET", path: "/metrics", operationId: "metrics_metrics_get" },
  { method: "GET", path: "/people", operationId: "people_search_people_get" },
  { method: "GET", path: "/people.geo", operationId: "people_geo_people_geo_get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter (arrays are repeated). */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number)[];

/** Generic query-string bag accepted by {@link OpenStatesClient.buildUrl}. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Provider for a rotating API key; resolved at most once per in-flight request. */
export type ApiKeyProvider = () => string | Promise<string>;

/** Enumerations published by the OpenAPI document. */
export type BillInclude =
  | "sponsorships"
  | "abstracts"
  | "other_titles"
  | "other_identifiers"
  | "actions"
  | "sources"
  | "documents"
  | "versions"
  | "votes"
  | "related_bills";

export type BillSortOption =
  | "updated_asc"
  | "updated_desc"
  | "first_action_asc"
  | "first_action_desc"
  | "latest_action_asc"
  | "latest_action_desc";

export type CommitteeClassification = "committee" | "subcommittee";
export type CommitteeInclude = "memberships" | "links" | "sources";
export type EventInclude = "links" | "sources" | "media" | "documents" | "participants" | "agenda";
export type JurisdictionClassification = "state" | "municipality" | "country";
export type JurisdictionInclude = "organizations" | "legislative_sessions" | "latest_runs";
export type OrgClassification = "legislature" | "executive" | "lower" | "upper" | "government";
export type PersonInclude = "other_names" | "other_identifiers" | "links" | "sources" | "offices";

/** Common pagination metadata. */
export interface PaginationMeta {
  readonly per_page: number;
  readonly page: number;
  readonly max_page: number;
  readonly total_items: number;
}

/** Paginated envelope used by every list endpoint. */
export interface Page<T> {
  readonly results: readonly T[];
  readonly pagination: PaginationMeta;
}

/** Generic link object. */
export interface Link {
  readonly url: string;
  readonly note: string;
}

/** Compact jurisdiction reference embedded in other resources. */
export interface CompactJurisdiction {
  readonly id: string;
  readonly name: string;
  readonly classification: JurisdictionClassification;
}

/** Organization (chamber, legislature, committee) reference. */
export interface Organization {
  readonly id: string;
  readonly name: string;
  readonly classification: string;
}

/** Compact person reference. */
export interface CompactPerson {
  readonly id: string;
  readonly name: string;
  readonly party: string;
  readonly current_role?: CurrentRole;
}

/** Bill abstract entry. */
export interface BillAbstract {
  readonly abstract: string;
  readonly note: string;
}

/** Bill title entry. */
export interface BillTitle {
  readonly title: string;
  readonly note: string;
}

/** Bill identifier entry. */
export interface BillIdentifier {
  readonly identifier: string;
}

/** Related bill entry. */
export interface RelatedBill {
  readonly identifier: string;
  readonly legislative_session: string;
  readonly relation_type: string;
}

/** Link to a bill document. */
export interface BillDocumentLink {
  readonly url: string;
  readonly media_type: string;
}

/** Bill document or version. */
export interface BillDocumentOrVersion {
  readonly note: string;
  readonly date: string;
  readonly links: readonly BillDocumentLink[];
}

/** Bill action entry. */
export interface BillAction {
  readonly organization: Organization;
  readonly description: string;
  readonly date: string;
  readonly classification: readonly string[];
  readonly order: number;
}

/** Bill sponsorship entry. */
export interface BillSponsorship {
  readonly name: string;
  readonly entity_type: string;
  readonly primary: boolean;
  readonly classification: string;
  readonly organization?: Organization;
  readonly person?: CompactPerson;
}

/** Individual vote on a vote event. */
export interface PersonVote {
  readonly option: string;
  readonly voter_name: string;
  readonly voter?: CompactPerson;
}

/** Aggregated vote count. */
export interface VoteCount {
  readonly option: string;
  readonly value: number;
}

/** Vote event attached to a bill. */
export interface VoteEvent {
  readonly id: string;
  readonly motion_text: string;
  readonly start_date: string;
  readonly result: string;
  readonly identifier: string;
  readonly extras: Record<string, unknown>;
  readonly organization: Organization;
  readonly votes: readonly PersonVote[];
  readonly counts: readonly VoteCount[];
  readonly sources: readonly Link[];
  readonly motion_classification?: readonly string[];
}

/** A bill as returned by the detail endpoints. */
export interface Bill {
  readonly id: string;
  readonly session: string;
  readonly jurisdiction: CompactJurisdiction;
  readonly from_organization: Organization;
  readonly identifier: string;
  readonly title: string;
  readonly created_at: string;
  readonly updated_at: string;
  readonly openstates_url: string;
  readonly classification?: readonly string[];
  readonly subject?: readonly string[];
  readonly abstracts?: readonly BillAbstract[];
  readonly actions?: readonly BillAction[];
  readonly sponsorships?: readonly BillSponsorship[];
  readonly versions?: readonly BillDocumentOrVersion[];
  readonly documents?: readonly BillDocumentOrVersion[];
  readonly votes?: readonly VoteEvent[];
  readonly sources?: readonly Link[];
  readonly other_titles?: readonly BillTitle[];
  readonly other_identifiers?: readonly BillIdentifier[];
  readonly related_bills?: readonly RelatedBill[];
  readonly first_action_date?: string;
  readonly latest_action_date?: string;
  readonly latest_action_description?: string;
  readonly latest_passage_date?: string;
  readonly extras?: Record<string, unknown>;
}

/** Paginated list of bills. */
export type BillList = Page<Bill>;

/** Committee membership entry. */
export interface CommitteeMembership {
  readonly person_name: string;
  readonly role: string;
  readonly person?: CompactPerson;
}

/** Alternate name for an organization or person. */
export interface AltName {
  readonly name: string;
  readonly note: string;
}

/** Committee resource. */
export interface Committee {
  readonly id: string;
  readonly name: string;
  readonly classification: CommitteeClassification;
  readonly parent_id: string;
  readonly extras: Record<string, unknown>;
  readonly memberships?: readonly CommitteeMembership[];
  readonly links?: readonly Link[];
  readonly sources?: readonly Link[];
  readonly other_names?: readonly AltName[];
}

/** Paginated list of committees. */
export type CommitteeList = Page<Committee>;

/** Event location. */
export interface EventLocation {
  readonly name: string;
  readonly url: string;
}

/** Event media entry. */
export interface EventMedia {
  readonly note: string;
  readonly date: string;
  readonly offset: number;
  readonly classification: string;
  readonly links: readonly Link[];
}

/** Event document entry. */
export interface EventDocument {
  readonly note: string;
  readonly date: string;
  readonly classification: string;
  readonly links: readonly Link[];
}

/** Event agenda item. */
export interface EventAgendaItem {
  readonly description: string;
  readonly classification: readonly string[];
  readonly order: number;
  readonly subjects: readonly string[];
  readonly notes: readonly string[];
  readonly extras: Record<string, unknown>;
  readonly related_entities: readonly EventRelatedEntity[];
  readonly media: readonly EventMedia[];
}

/** Event participant. */
export interface EventParticipant {
  readonly note: string;
  readonly name: string;
  readonly entity_type: string;
  readonly organization?: Organization;
  readonly person?: CompactPerson;
}

/** Entity related to an event agenda item. */
export interface EventRelatedEntity {
  readonly note: string;
  readonly name: string;
  readonly entity_type: string;
  readonly organization?: Organization;
  readonly person?: CompactPerson;
}

/** Event resource. */
export interface Event {
  readonly id: string;
  readonly name: string;
  readonly jurisdiction: CompactJurisdiction;
  readonly description: string;
  readonly classification: string;
  readonly start_date: string;
  readonly end_date: string;
  readonly all_day: boolean;
  readonly status: string;
  readonly upstream_id: string;
  readonly deleted: boolean;
  readonly location?: EventLocation;
  readonly links?: readonly Link[];
  readonly sources?: readonly Link[];
  readonly media?: readonly EventMedia[];
  readonly documents?: readonly EventDocument[];
  readonly participants?: readonly EventParticipant[];
  readonly agenda?: readonly EventAgendaItem[];
}

/** Paginated list of events. */
export type EventList = Page<Event>;

/** Downloadable data export of a legislative session. */
export interface DataExport {
  readonly created_at: string;
  readonly updated_at: string;
  readonly data_type: string;
  readonly url: string;
}

/** Legislative session of a jurisdiction. */
export interface LegislativeSession {
  readonly identifier: string;
  readonly name: string;
  readonly classification: string;
  readonly start_date: string;
  readonly end_date: string;
  readonly downloads?: readonly DataExport[];
}

/** Status of the last import run for a jurisdiction. */
export interface RunPlan {
  readonly success: boolean;
  readonly start_time: string;
  readonly end_time: string;
}

/** Legislative district post. */
export interface Post {
  readonly label: string;
  readonly role: string;
  readonly division_id: string;
  readonly maximum_memberships: number;
}

/** Chamber or organization of a jurisdiction. */
export interface Chamber {
  readonly id: string;
  readonly name: string;
  readonly classification: string;
  readonly districts?: readonly Post[];
}

/** Jurisdiction resource. */
export interface Jurisdiction {
  readonly id: string;
  readonly name: string;
  readonly classification: JurisdictionClassification;
  readonly url: string;
  readonly latest_bill_update: string;
  readonly latest_people_update: string;
  readonly division_id?: string;
  readonly organizations?: readonly Chamber[];
  readonly legislative_sessions?: readonly LegislativeSession[];
  readonly latest_runs?: readonly RunPlan[];
}

/** Paginated list of jurisdictions. */
export type JurisdictionList = Page<Jurisdiction>;

/** Office of a person. */
export interface Office {
  readonly name: string;
  readonly address?: string;
  readonly classification?: string;
  readonly fax?: string;
  readonly voice?: string;
}

/** Alternate identifier for a person. */
export interface AltIdentifier {
  readonly identifier: string;
  readonly scheme: string;
}

/** Current role held by a person. */
export interface CurrentRole {
  readonly title: string;
  readonly org_classification: OrgClassification;
  readonly district?: string | number;
  readonly division_id?: string;
}

/** Person resource. */
export interface Person {
  readonly id: string;
  readonly name: string;
  readonly party: string;
  readonly jurisdiction: CompactJurisdiction;
  readonly given_name: string;
  readonly family_name: string;
  readonly image: string;
  readonly email: string;
  readonly gender: string;
  readonly birth_date: string;
  readonly death_date: string;
  readonly extras: Record<string, unknown>;
  readonly created_at: string;
  readonly updated_at: string;
  readonly openstates_url: string;
  readonly current_role?: CurrentRole;
  readonly offices?: readonly Office[];
  readonly links?: readonly Link[];
  readonly sources?: readonly Link[];
  readonly other_names?: readonly AltName[];
  readonly other_identifiers?: readonly AltIdentifier[];
}

/** Paginated list of people. */
export type PersonList = Page<Person>;

/** Validation error detail returned with a 422 response. */
export interface ValidationError {
  readonly loc: readonly (string | number)[];
  readonly msg: string;
  readonly type: string;
}

/** Envelope returned with a 422 response. */
export interface HttpValidationError {
  readonly detail?: readonly ValidationError[];
}

/** Query parameters of `GET /bills`. */
export interface BillsSearchQuery {
  jurisdiction?: string;
  session?: string;
  chamber?: string;
  identifier?: readonly string[];
  classification?: string;
  subject?: readonly string[];
  updated_since?: string;
  created_since?: string;
  action_since?: string;
  sort?: BillSortOption;
  sponsor?: string;
  sponsor_classification?: string;
  q?: string;
  include?: readonly BillInclude[];
  page?: number;
  per_page?: number;
  apikey?: string;
}

/** Query parameters of the bill detail endpoints. */
export interface BillDetailQuery {
  include?: readonly BillInclude[];
  apikey?: string;
}

/** Query parameters of `GET /committees`. */
export interface CommitteesQuery {
  jurisdiction?: string;
  classification?: CommitteeClassification;
  parent?: string;
  chamber?: OrgClassification;
  include?: readonly CommitteeInclude[];
  page?: number;
  per_page?: number;
  apikey?: string;
}

/** Query parameters of `GET /committees/{committee_id}`. */
export interface CommitteeDetailQuery {
  include?: readonly CommitteeInclude[];
  apikey?: string;
}

/** Query parameters of `GET /events`. */
export interface EventsQuery {
  jurisdiction?: string;
  deleted?: boolean;
  before?: string;
  after?: string;
  require_bills?: boolean;
  include?: readonly EventInclude[];
  page?: number;
  per_page?: number;
  apikey?: string;
}

/** Query parameters of `GET /events/{event_id}`. */
export interface EventDetailQuery {
  include?: readonly EventInclude[];
  apikey?: string;
}

/** Query parameters of `GET /jurisdictions`. */
export interface JurisdictionsQuery {
  classification?: JurisdictionClassification;
  include?: readonly JurisdictionInclude[];
  page?: number;
  per_page?: number;
  apikey?: string;
}

/** Query parameters of `GET /jurisdictions/{jurisdiction_id}`. */
export interface JurisdictionDetailQuery {
  include?: readonly JurisdictionInclude[];
  apikey?: string;
}

/** Query parameters of `GET /people`. */
export interface PeopleQuery {
  jurisdiction?: string;
  name?: string;
  id?: readonly string[];
  org_classification?: OrgClassification;
  district?: string;
  include?: readonly PersonInclude[];
  page?: number;
  per_page?: number;
  apikey?: string;
}

/** Query parameters of `GET /people.geo` (`lat`/`lng` are required). */
export interface PeopleGeoQuery {
  lat: number;
  lng: number;
  include?: readonly PersonInclude[];
  apikey?: string;
}

/** Constructor options for {@link OpenStatesClient}. */
export interface ClientOptions {
  /** API root, defaults to the Open States v3 host. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** API key sent as the `x-api-key` header. */
  apiKey?: string;
  /** Rotating API key source, resolved at most once per in-flight request. */
  apiKeyProvider?: ApiKeyProvider;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Hard cap on a response body in bytes (default 5 MiB). */
  maxResponseBytes?: number;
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

const DEFAULT_BASE_URL = "https://v3.openstates.org";
const DEFAULT_MAX_RESPONSE_BYTES = 5 * 1024 * 1024;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SEGMENT_SAFE = /[A-Za-z0-9\-._~!$&'()*+,;=:@]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_PATH_SEGMENT = 512;

/** Reject header values containing CR, LF, NUL or other control characters. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value.trim();
}

/** Reject header names that are not RFC 7230 tokens (blocks CRLF smuggling). */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function encodeSegment(part: string): string {
  let out = "";
  for (const char of part) {
    out += SEGMENT_SAFE.test(char) ? char : encodeURIComponent(char);
  }
  return out;
}

/** Reject traversal, encoded separators, control characters and empty segments. */
export function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.length > MAX_PATH_SEGMENT) {
    throw new Error("Path parameter too long");
  }
  if (
    raw.startsWith("/") ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(raw)
  ) {
    throw new Error("Unsafe path parameter");
  }
  if (/%2e|%2f|%5c|%00|%25/i.test(raw)) {
    throw new Error("Unsafe path parameter");
  }
  const parts = raw.split("/");
  if (parts.some((part) => part === "" || part === "." || part === "..")) {
    throw new Error("Unsafe path parameter");
  }
  return parts.map(encodeSegment).join("/");
}

function sanitizeQueryValue(value: string | number | boolean): string {
  const text = String(value);
  if (/[\r\n\u0000]/.test(text)) {
    throw new Error("Invalid control character in query value");
  }
  return text;
}

/** Append a query bag, dropping prototype-polluting keys and unsafe values. */
export function appendQuery(url: URL, query: object): void {
  for (const [key, value] of Object.entries(query as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key) || /[\r\n\u0000]/.test(key)) {
      continue;
    }
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        if (typeof item === "string" || typeof item === "number") {
          url.searchParams.append(key, sanitizeQueryValue(item));
        }
      }
    } else if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      url.searchParams.set(key, sanitizeQueryValue(value));
    }
  }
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
      throw new ApiError("Malformed JSON response", 200, undefined);
    }
    return text;
  }
}

/** Strip any secret-looking value from a message before it is surfaced. */
function redact(message: string, secret: string | undefined): string {
  if (secret === undefined || secret.length < 4) {
    return message;
  }
  return message.split(secret).join("[redacted]");
}

/**
 * Typed client for the Open States API v3.
 *
 * @example
 * const client = new OpenStatesClient({ apiKey: process.env["OPENSTATES_API_KEY"] });
 * const bills = await client.searchBills({ jurisdiction: "North Carolina", q: "scorpion" });
 */
export class OpenStatesClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly apiKey: string | undefined;
  private readonly apiKeyProvider: ApiKeyProvider | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxResponseBytes: number;
  private readonly fetchFn: FetchLike;
  private inFlightKey: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.apiKey = options.apiKey;
    this.apiKeyProvider = options.apiKeyProvider;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxResponseBytes = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: Record<string, PathValue> = {}, query?: object): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username !== "" || base.password !== "") {
      throw new Error("Credentials in base URL are not allowed");
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = Object.prototype.hasOwnProperty.call(pathParams, key)
        ? pathParams[key]
        : undefined;
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.pathname !== `${basePath}${relative}`) {
      throw new Error("Path normalization escaped the endpoint (SSRF blocked)");
    }
    if (query !== undefined) {
      appendQuery(url, query);
    }
    return url;
  }

  /** `GET /bills` — search bills by jurisdiction, session, subject, full text and more. */
  async searchBills(query: BillsSearchQuery = {}, options: RequestOptions = {}): Promise<BillList> {
    return this.request<BillList>("GET", "/bills", {}, query, options);
  }

  /**
   * `GET /bills/ocd-bill/{openstates_bill_id}` — bill detail by internal `ocd-bill` UUID.
   * Accepts either the bare UUID or the full `ocd-bill/*uuid*` identifier.
   */
  async getBillById(
    openstatesBillId: string,
    query: BillDetailQuery = {},
    options: RequestOptions = {}
  ): Promise<Bill> {
    const uuid = openstatesBillId.startsWith("ocd-bill/")
      ? openstatesBillId.slice("ocd-bill/".length)
      : openstatesBillId;
    return this.request<Bill>(
      "GET",
      "/bills/ocd-bill/{openstates_bill_id}",
      { openstates_bill_id: uuid },
      query,
      options
    );
  }

  /** `GET /bills/{jurisdiction}/{session}/{bill_id}` — bill detail by jurisdiction, session and identifier. */
  async getBill(
    jurisdiction: string,
    session: string,
    billId: string,
    query: BillDetailQuery = {},
    options: RequestOptions = {}
  ): Promise<Bill> {
    return this.request<Bill>(
      "GET",
      "/bills/{jurisdiction}/{session}/{bill_id}",
      { jurisdiction, session, bill_id: billId },
      query,
      options
    );
  }

  /** `GET /committees` — list committees, optionally filtered by jurisdiction or chamber. */
  async listCommittees(
    query: CommitteesQuery = {},
    options: RequestOptions = {}
  ): Promise<CommitteeList> {
    return this.request<CommitteeList>("GET", "/committees", {}, query, options);
  }

  /** `GET /committees/{committee_id}` — details of a single committee. */
  async getCommittee(
    committeeId: string,
    query: CommitteeDetailQuery = {},
    options: RequestOptions = {}
  ): Promise<Committee> {
    return this.request<Committee>(
      "GET",
      "/committees/{committee_id}",
      { committee_id: committeeId },
      query,
      options
    );
  }

  /** `GET /events` — list events, optionally limited by jurisdiction or date window. */
  async listEvents(query: EventsQuery = {}, options: RequestOptions = {}): Promise<EventList> {
    return this.request<EventList>("GET", "/events", {}, query, options);
  }

  /** `GET /events/{event_id}` — details of a single event. */
  async getEvent(
    eventId: string,
    query: EventDetailQuery = {},
    options: RequestOptions = {}
  ): Promise<Event> {
    return this.request<Event>("GET", "/events/{event_id}", { event_id: eventId }, query, options);
  }

  /** `GET /jurisdictions` — list supported jurisdictions (states and municipalities). */
  async listJurisdictions(
    query: JurisdictionsQuery = {},
    options: RequestOptions = {}
  ): Promise<JurisdictionList> {
    return this.request<JurisdictionList>("GET", "/jurisdictions", {}, query, options);
  }

  /** `GET /jurisdictions/{jurisdiction_id}` — details of a single jurisdiction. */
  async getJurisdiction(
    jurisdictionId: string,
    query: JurisdictionDetailQuery = {},
    options: RequestOptions = {}
  ): Promise<Jurisdiction> {
    return this.request<Jurisdiction>(
      "GET",
      "/jurisdictions/{jurisdiction_id}",
      { jurisdiction_id: jurisdictionId },
      query,
      options
    );
  }

  /** `GET /metrics` — Prometheus metrics endpoint (plain text payload). */
  async getMetrics(options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/metrics", {}, undefined, options, "text");
  }

  /** `GET /people` — search people by jurisdiction, name, id, district or role. */
  async searchPeople(query: PeopleQuery = {}, options: RequestOptions = {}): Promise<PersonList> {
    return this.request<PersonList>("GET", "/people", {}, query, options);
  }

  /** `GET /people.geo` — people representing the location at `lat`/`lng`. */
  async getPeopleByGeo(query: PeopleGeoQuery, options: RequestOptions = {}): Promise<PersonList> {
    return this.request<PersonList>("GET", "/people.geo", {}, query, options);
  }

  /**
   * Resolve the API key once per in-flight request so concurrent calls share a
   * single refresh instead of racing (and re-issuing) one each.
   */
  async resolveApiKey(): Promise<string | undefined> {
    const provider = this.apiKeyProvider;
    if (provider === undefined) {
      return this.apiKey;
    }
    if (this.inFlightKey === null) {
      const pending: Promise<string | undefined> = Promise.resolve()
        .then(() => provider())
        .then((value) => (typeof value === "string" ? value : this.apiKey))
        .catch(() => {
          throw new Error("Failed to resolve the API key");
        })
        .finally(() => {
          this.inFlightKey = null;
        });
      this.inFlightKey = pending;
    }
    return this.inFlightKey;
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: object | undefined,
    options: RequestOptions,
    parseAs: "json" | "text" = "json"
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    const apiKey = await this.resolveApiKey();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        if (apiKey !== undefined && apiKey !== "") {
          headers.set("x-api-key", sanitizeHeaderValue(apiKey));
        }
        headers.set("Accept", parseAs === "json" ? "application/json" : "text/plain");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await this.readBody(response);
        const parsed = parseAs === "text" && response.ok ? text : parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redact(`HTTP ${response.status} for ${method} ${path}`, apiKey),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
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

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private async readBody(response: Response): Promise<string> {
    const text = await response.text();
    if (text.length > this.maxResponseBytes) {
      throw new ApiError("Response body exceeds the configured limit", response.status, undefined);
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
}

/** Convenience factory mirroring `new OpenStatesClient(options)`. */
export function createClient(options: ClientOptions = {}): OpenStatesClient {
  return new OpenStatesClient(options);
}
