/**
 * Zero-dependency TypeScript SDK for the UK Parliament Lords Votes API
 * (`apisguru-apis-parliament.uk-lordsvotes-v1-openapi`).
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
  { method: "GET", path: "/data/Divisions/groupedbyparty", operationId: "get_grouped_by_party" },
  { method: "GET", path: "/data/Divisions/membervoting", operationId: "get_member_voting" },
  { method: "GET", path: "/data/Divisions/search", operationId: "get_divisions_search" },
  { method: "GET", path: "/data/Divisions/searchTotalResults", operationId: "get_divisions_search_total_results" },
  { method: "GET", path: "/data/Divisions/{divisionId}", operationId: "get_division_by_id" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Comparison operator accepted by the vote-count filters. */
export type Comparator =
  | "LessThan"
  | "LessThanOrEqualTo"
  | "EqualTo"
  | "GreaterThanOrEqualTo"
  | "GreaterThan";

/** A member of the House of Lords as returned by the API. */
export interface MemberViewModel {
  readonly listAs?: string | null;
  readonly memberFrom?: string | null;
  readonly memberId?: number;
  readonly name?: string | null;
  readonly party?: string | null;
  readonly partyAbbreviation?: string | null;
  readonly partyColour?: string | null;
  readonly partyIsMainParty?: boolean;
}

/** A party level tally of a division. */
export interface PartyVoteResultViewModel {
  readonly partyName?: string | null;
  readonly voteCount?: number;
}

/** A single division (vote) with full member breakdown. */
export interface DivisionViewModel {
  readonly amendmentMotionNotes?: string | null;
  readonly authoritativeContentCount?: number;
  readonly authoritativeNotContentCount?: number;
  readonly contentTellers?: readonly MemberViewModel[] | null;
  readonly contents?: readonly MemberViewModel[] | null;
  readonly date?: string;
  readonly divisionHadTellers?: boolean;
  readonly divisionId?: number;
  readonly divisionWasExclusivelyRemote?: boolean;
  readonly isGovernmentContent?: boolean;
  readonly isGovernmentWin?: boolean | null;
  readonly isHouse?: boolean | null;
  readonly isWhipped?: boolean;
  readonly memberContentCount?: number;
  readonly memberNotContentCount?: number;
  readonly notContentTellers?: readonly MemberViewModel[] | null;
  readonly notContents?: readonly MemberViewModel[] | null;
  readonly notes?: string | null;
  readonly number?: number;
  readonly remoteVotingEnd?: string | null;
  readonly remoteVotingStart?: string | null;
  readonly sponsoringMemberId?: number | null;
  readonly tellerContentCount?: number;
  readonly tellerNotContentCount?: number;
  readonly title?: string | null;
}

/** Divisions grouped by party for one division. */
export interface DivisionGroupByPartyViewModel {
  readonly content?: readonly PartyVoteResultViewModel[] | null;
  readonly contentCount?: number;
  readonly date?: string;
  readonly divisionId?: number;
  readonly notContent?: readonly PartyVoteResultViewModel[] | null;
  readonly notContentCount?: number;
  readonly number?: number;
  readonly title?: string | null;
}

/** One voting record for a member. */
export interface MemberVotingRecordViewModel {
  readonly memberId?: number;
  readonly memberWasContent?: boolean;
  readonly memberWasTeller?: boolean;
  readonly publishedDivision?: DivisionViewModel;
}

/** Filters shared by the division search endpoints. */
export interface DivisionFilters {
  /** Divisions containing the search term within title or number. */
  searchTerm?: string;
  /** Divisions returning the member with this id's voting records. */
  memberId?: number;
  /** Include divisions where the member was a teller as well as if they voted. */
  includeWhenMemberWasTeller?: boolean;
  /** Divisions on or after this date (`yyyy-MM-dd`). */
  startDate?: string;
  /** Divisions on or before this date (`yyyy-MM-dd`). */
  endDate?: string;
  /** Division number as specified by the House, unique within a session. */
  divisionNumber?: number;
  /** Comparison operator applied to the total votes cast. */
  totalVotesCastComparator?: Comparator;
  /** Value compared against the total votes cast. */
  totalVotesCastValueToCompare?: number;
  /** Comparison operator applied to the majority. */
  majorityComparator?: Comparator;
  /** Value compared against the majority. */
  majorityValueToCompare?: number;
}

/** Parameters accepted by {@link LordsVotesClient.searchDivisions}. */
export interface DivisionSearchParams extends DivisionFilters {
  /** Number of records to skip (default 0). */
  skip?: number;
  /** Number of records to return per page (default 25). */
  take?: number;
}

/** Parameters accepted by {@link LordsVotesClient.memberVoting}. */
export interface MemberVotingParams extends DivisionSearchParams {
  /** Id number of the member whose voting records are returned (required). */
  memberId: number;
}

/** Constructor options for {@link LordsVotesClient}. */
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

const DEFAULT_BASE_URL = "https://lordsvotes-api.parliament.uk";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function toQuery(filters: DivisionFilters & { skip?: number; take?: number }): Record<string, QueryValue> {
  return {
    SearchTerm: filters.searchTerm,
    MemberId: filters.memberId,
    IncludeWhenMemberWasTeller: filters.includeWhenMemberWasTeller,
    StartDate: filters.startDate,
    EndDate: filters.endDate,
    DivisionNumber: filters.divisionNumber,
    "TotalVotesCast.Comparator": filters.totalVotesCastComparator,
    "TotalVotesCast.ValueToCompare": filters.totalVotesCastValueToCompare,
    "Majority.Comparator": filters.majorityComparator,
    "Majority.ValueToCompare": filters.majorityValueToCompare,
    skip: filters.skip,
    take: filters.take,
  };
}

/**
 * Typed client for the UK Parliament Lords Votes API.
 *
 * @example
 * const client = new LordsVotesClient();
 * const divisions = await client.searchDivisions({ searchTerm: "finance" });
 */
export class LordsVotesClient {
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

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /data/Divisions/groupedbyparty` — divisions with votes grouped by party. */
  async groupedByParty(
    filters: DivisionFilters = {},
    options: RequestOptions = {}
  ): Promise<DivisionGroupByPartyViewModel[]> {
    return this.request<DivisionGroupByPartyViewModel[]>(
      "GET",
      "/data/Divisions/groupedbyparty",
      toQuery(filters),
      options
    );
  }

  /** `GET /data/Divisions/membervoting` — paginated voting records for a member. */
  async memberVoting(
    params: MemberVotingParams,
    options: RequestOptions = {}
  ): Promise<MemberVotingRecordViewModel[]> {
    return this.request<MemberVotingRecordViewModel[]>(
      "GET",
      "/data/Divisions/membervoting",
      toQuery(params),
      options
    );
  }

  /** `GET /data/Divisions/search` — divisions matching the given filters. */
  async searchDivisions(
    params: DivisionSearchParams = {},
    options: RequestOptions = {}
  ): Promise<DivisionViewModel[]> {
    return this.request<DivisionViewModel[]>("GET", "/data/Divisions/search", toQuery(params), options);
  }

  /** `GET /data/Divisions/searchTotalResults` — total count of matching divisions. */
  async searchTotalResults(
    filters: DivisionFilters = {},
    options: RequestOptions = {}
  ): Promise<number> {
    return this.request<number>(
      "GET",
      "/data/Divisions/searchTotalResults",
      toQuery(filters),
      options
    );
  }

  /** `GET /data/Divisions/{divisionId}` — one division by its numeric id. */
  async getDivision(divisionId: number, options: RequestOptions = {}): Promise<DivisionViewModel> {
    if (!Number.isInteger(divisionId) || divisionId < 0) {
      throw new Error(`Invalid divisionId: ${divisionId}`);
    }
    return this.request<DivisionViewModel>(
      "GET",
      `/data/Divisions/${encodeURIComponent(String(divisionId))}`,
      {},
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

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

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new LordsVotesClient(options)`. */
export function createClient(options: ClientOptions = {}): LordsVotesClient {
  return new LordsVotesClient(options);
}
