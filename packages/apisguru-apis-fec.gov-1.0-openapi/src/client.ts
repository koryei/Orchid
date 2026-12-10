/**
 * Zero-dependency TypeScript SDK for the OpenFEC API
 * (`apisguru-apis-fec.gov-1.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * Hardened against SSRF origin override, path traversal in path parameters,
 * prototype pollution via query bags, CRLF/header injection, and auth token
 * leakage in error messages. Concurrent token refreshes are single-flighted.
 */
import {
  assertNoControlChars,
  assertSafeHeaderName,
  assertSafeKey,
  assertSafePathParam,
  createTokenProvider,
  redactSecrets,
  sanitizeHeaderValue,
  type TokenProvider,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/audit-case/", operationId: "get_audit-case_" },
  { method: "GET", path: "/audit-category/", operationId: "get_audit-category_" },
  { method: "GET", path: "/audit-primary-category/", operationId: "get_audit-primary-category_" },
  { method: "GET", path: "/calendar-dates/", operationId: "get_calendar-dates_" },
  { method: "GET", path: "/calendar-dates/export/", operationId: "get_calendar-dates_export_" },
  { method: "GET", path: "/candidate/{candidate_id}/", operationId: "get_candidate_candidate_id_" },
  { method: "GET", path: "/candidate/{candidate_id}/committees/", operationId: "get_candidate_candidate_id_committees_" },
  {
    method: "GET",
    path: "/candidate/{candidate_id}/committees/history/",
    operationId: "get_candidate_candidate_id_committees_history_",
  },
  {
    method: "GET",
    path: "/candidate/{candidate_id}/committees/history/{cycle}/",
    operationId: "get_candidate_candidate_id_committees_history_cycle_",
  },
  { method: "GET", path: "/candidate/{candidate_id}/filings/", operationId: "get_candidate_candidate_id_filings_" },
  { method: "GET", path: "/candidate/{candidate_id}/history/", operationId: "get_candidate_candidate_id_history_" },
  {
    method: "GET",
    path: "/candidate/{candidate_id}/history/{cycle}/",
    operationId: "get_candidate_candidate_id_history_cycle_",
  },
  { method: "GET", path: "/candidate/{candidate_id}/totals/", operationId: "get_candidate_candidate_id_totals_" },
  { method: "GET", path: "/candidates/", operationId: "get_candidates_" },
  { method: "GET", path: "/candidates/search/", operationId: "get_candidates_search_" },
  { method: "GET", path: "/candidates/totals/", operationId: "get_candidates_totals_" },
  { method: "GET", path: "/candidates/totals/aggregates/", operationId: "get_candidates_totals_aggregates_" },
  { method: "GET", path: "/candidates/totals/by_office/", operationId: "get_candidates_totals_by_office_" },
  { method: "GET", path: "/candidates/totals/by_office/by_party/", operationId: "get_candidates_totals_by_office_by_party_" },
  { method: "GET", path: "/committee/{committee_id}/", operationId: "get_committee_committee_id_" },
  { method: "GET", path: "/committee/{committee_id}/candidates/", operationId: "get_committee_committee_id_candidates_" },
  {
    method: "GET",
    path: "/committee/{committee_id}/candidates/history/",
    operationId: "get_committee_committee_id_candidates_history_",
  },
  {
    method: "GET",
    path: "/committee/{committee_id}/candidates/history/{cycle}/",
    operationId: "get_committee_committee_id_candidates_history_cycle_",
  },
  { method: "GET", path: "/committee/{committee_id}/filings/", operationId: "get_committee_committee_id_filings_" },
  { method: "GET", path: "/committee/{committee_id}/history/", operationId: "get_committee_committee_id_history_" },
  {
    method: "GET",
    path: "/committee/{committee_id}/history/{cycle}/",
    operationId: "get_committee_committee_id_history_cycle_",
  },
  { method: "GET", path: "/committee/{committee_id}/reports/", operationId: "get_committee_committee_id_reports_" },
  { method: "GET", path: "/committee/{committee_id}/totals/", operationId: "get_committee_committee_id_totals_" },
  { method: "GET", path: "/committees/", operationId: "get_committees_" },
  { method: "GET", path: "/communication_costs/", operationId: "get_communication_costs_" },
  { method: "GET", path: "/communication_costs/aggregates/", operationId: "get_communication_costs_aggregates_" },
  { method: "GET", path: "/communication_costs/by_candidate/", operationId: "get_communication_costs_by_candidate_" },
  {
    method: "GET",
    path: "/communication_costs/totals/by_candidate/",
    operationId: "get_communication_costs_totals_by_candidate_",
  },
  { method: "GET", path: "/efile/filings/", operationId: "get_efile_filings_" },
  { method: "GET", path: "/efile/reports/house-senate/", operationId: "get_efile_reports_house-senate_" },
  { method: "GET", path: "/efile/reports/pac-party/", operationId: "get_efile_reports_pac-party_" },
  { method: "GET", path: "/efile/reports/presidential/", operationId: "get_efile_reports_presidential_" },
  { method: "GET", path: "/election-dates/", operationId: "get_election-dates_" },
  { method: "GET", path: "/electioneering/", operationId: "get_electioneering_" },
  { method: "GET", path: "/electioneering/aggregates/", operationId: "get_electioneering_aggregates_" },
  { method: "GET", path: "/electioneering/by_candidate/", operationId: "get_electioneering_by_candidate_" },
  { method: "GET", path: "/electioneering/totals/by_candidate/", operationId: "get_electioneering_totals_by_candidate_" },
  { method: "GET", path: "/elections/", operationId: "get_elections_" },
  { method: "GET", path: "/elections/search/", operationId: "get_elections_search_" },
  { method: "GET", path: "/elections/summary/", operationId: "get_elections_summary_" },
  { method: "GET", path: "/filings/", operationId: "get_filings_" },
  { method: "GET", path: "/legal/search/", operationId: "get_legal_search_" },
  { method: "GET", path: "/names/audit_candidates/", operationId: "get_names_audit_candidates_" },
  { method: "GET", path: "/names/audit_committees/", operationId: "get_names_audit_committees_" },
  { method: "GET", path: "/names/candidates/", operationId: "get_names_candidates_" },
  { method: "GET", path: "/names/committees/", operationId: "get_names_committees_" },
  { method: "GET", path: "/operations-log/", operationId: "get_operations-log_" },
  { method: "GET", path: "/presidential/contributions/by_candidate/", operationId: "get_presidential_contributions_by_candidate_" },
  { method: "GET", path: "/presidential/contributions/by_size/", operationId: "get_presidential_contributions_by_size_" },
  { method: "GET", path: "/presidential/contributions/by_state/", operationId: "get_presidential_contributions_by_state_" },
  { method: "GET", path: "/presidential/coverage_end_date/", operationId: "get_presidential_coverage_end_date_" },
  { method: "GET", path: "/presidential/financial_summary/", operationId: "get_presidential_financial_summary_" },
  { method: "GET", path: "/rad-analyst/", operationId: "get_rad-analyst_" },
  { method: "GET", path: "/reporting-dates/", operationId: "get_reporting-dates_" },
  { method: "GET", path: "/reports/{entity_type}/", operationId: "get_reports_entity_type_" },
  { method: "GET", path: "/schedules/schedule_a/", operationId: "get_schedules_schedule_a_" },
  { method: "GET", path: "/schedules/schedule_a/by_employer/", operationId: "get_schedules_schedule_a_by_employer_" },
  { method: "GET", path: "/schedules/schedule_a/by_occupation/", operationId: "get_schedules_schedule_a_by_occupation_" },
  { method: "GET", path: "/schedules/schedule_a/by_size/", operationId: "get_schedules_schedule_a_by_size_" },
  {
    method: "GET",
    path: "/schedules/schedule_a/by_size/by_candidate/",
    operationId: "get_schedules_schedule_a_by_size_by_candidate_",
  },
  { method: "GET", path: "/schedules/schedule_a/by_state/", operationId: "get_schedules_schedule_a_by_state_" },
  {
    method: "GET",
    path: "/schedules/schedule_a/by_state/by_candidate/",
    operationId: "get_schedules_schedule_a_by_state_by_candidate_",
  },
  {
    method: "GET",
    path: "/schedules/schedule_a/by_state/by_candidate/totals/",
    operationId: "get_schedules_schedule_a_by_state_by_candidate_totals_",
  },
  { method: "GET", path: "/schedules/schedule_a/by_state/totals/", operationId: "get_schedules_schedule_a_by_state_totals_" },
  { method: "GET", path: "/schedules/schedule_a/by_zip/", operationId: "get_schedules_schedule_a_by_zip_" },
  { method: "GET", path: "/schedules/schedule_a/efile/", operationId: "get_schedules_schedule_a_efile_" },
  { method: "GET", path: "/schedules/schedule_a/{sub_id}/", operationId: "get_schedules_schedule_a_sub_id_" },
  { method: "GET", path: "/schedules/schedule_b/", operationId: "get_schedules_schedule_b_" },
  { method: "GET", path: "/schedules/schedule_b/by_purpose/", operationId: "get_schedules_schedule_b_by_purpose_" },
  { method: "GET", path: "/schedules/schedule_b/by_recipient/", operationId: "get_schedules_schedule_b_by_recipient_" },
  { method: "GET", path: "/schedules/schedule_b/by_recipient_id/", operationId: "get_schedules_schedule_b_by_recipient_id_" },
  { method: "GET", path: "/schedules/schedule_b/efile/", operationId: "get_schedules_schedule_b_efile_" },
  { method: "GET", path: "/schedules/schedule_b/{sub_id}/", operationId: "get_schedules_schedule_b_sub_id_" },
  { method: "GET", path: "/schedules/schedule_c/", operationId: "get_schedules_schedule_c_" },
  { method: "GET", path: "/schedules/schedule_c/{sub_id}/", operationId: "get_schedules_schedule_c_sub_id_" },
  { method: "GET", path: "/schedules/schedule_d/", operationId: "get_schedules_schedule_d_" },
  { method: "GET", path: "/schedules/schedule_d/{sub_id}/", operationId: "get_schedules_schedule_d_sub_id_" },
  { method: "GET", path: "/schedules/schedule_e/", operationId: "get_schedules_schedule_e_" },
  { method: "GET", path: "/schedules/schedule_e/by_candidate/", operationId: "get_schedules_schedule_e_by_candidate_" },
  { method: "GET", path: "/schedules/schedule_e/efile/", operationId: "get_schedules_schedule_e_efile_" },
  {
    method: "GET",
    path: "/schedules/schedule_e/totals/by_candidate/",
    operationId: "get_schedules_schedule_e_totals_by_candidate_",
  },
  { method: "GET", path: "/schedules/schedule_f/", operationId: "get_schedules_schedule_f_" },
  { method: "GET", path: "/schedules/schedule_f/{sub_id}/", operationId: "get_schedules_schedule_f_sub_id_" },
  { method: "GET", path: "/state-election-office/", operationId: "get_state-election-office_" },
  { method: "GET", path: "/totals/by_entity/", operationId: "get_totals_by_entity_" },
  { method: "GET", path: "/totals/inaugural_committees/by_contributor/", operationId: "get_totals_inaugural_committees_by_contributor_" },
  { method: "GET", path: "/totals/{entity_type}/", operationId: "get_totals_entity_type_" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

/** Generic JSON page envelope used by OpenFEC list endpoints. */
export interface Page<T = Record<string, unknown>> {
  readonly pagination?: Record<string, unknown>;
  readonly results?: readonly T[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `api_key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Static OAuth access token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Async access-token refresher; concurrent callers share one refresh. */
  refreshAccessToken?: () => Promise<string>;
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

const DEFAULT_BASE_URL = "https://api.open.fec.gov/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function bodyMessage(body: unknown): string {
  if (body !== null && typeof body === "object" && "message" in body) {
    const message = (body as { message?: unknown }).message;
    if (typeof message === "string" && message.length > 0) {
      return message.slice(0, 200);
    }
  }
  return "";
}

/**
 * Typed client for the OpenFEC API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.FEC_API_KEY });
 * const committees = await client.getCommittees({ state: "VA" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly tokenProvider: TokenProvider | null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const staticToken = options.accessToken;
    const refresh = options.refreshAccessToken;
    if (refresh !== undefined) {
      this.tokenProvider = createTokenProvider(refresh);
    } else if (staticToken !== undefined) {
      this.tokenProvider = createTokenProvider(() => Promise.resolve(staticToken));
    } else {
      this.tokenProvider = null;
    }
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Rejects credential-bearing base URLs, non-HTTP(S) schemes, prototype
   * polluting parameter names, control characters and path traversal.
   */
  buildUrl(path: string, query?: Record<string, QueryValue>, pathParams?: Record<string, string | number>): URL {
    assertNoControlChars(path, "endpoint path");
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username !== "" || baseUrl.password !== "") {
      throw new Error("Base URL must not embed credentials");
    }
    let relative = path.startsWith("/") ? path : `/${path}`;
    for (const [key, value] of Object.entries(pathParams ?? {})) {
      assertSafeKey(key);
      const raw = String(value);
      assertSafePathParam(key, raw);
      relative = relative.split(`{${key}}`).join(encodeURIComponent(raw));
    }
    const url = new URL(`${base}${relative}`);
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const basePath = baseUrl.pathname.endsWith("/") ? baseUrl.pathname : `${baseUrl.pathname}/`;
    if (!url.pathname.startsWith(basePath)) {
      throw new Error("Path traversal outside API root blocked");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      assertSafeKey(key);
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private withKey(query: Record<string, QueryValue>, apiKey?: string): Record<string, QueryValue> {
    const key = apiKey ?? this.apiKey;
    if (key === undefined) {
      return query;
    }
    assertNoControlChars(key, "API key");
    return { ...query, api_key: key };
  }

  /** `GET /audit-case/` */
  getAuditCase(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/audit-case/", this.withKey(query), {}, options);
  }

  /** `GET /audit-category/` */
  getAuditCategory(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/audit-category/", this.withKey(query), {}, options);
  }

  /** `GET /audit-primary-category/` */
  getAuditPrimaryCategory(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/audit-primary-category/", this.withKey(query), {}, options);
  }

  /** `GET /calendar-dates/` */
  getCalendarDates(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/calendar-dates/", this.withKey(query), {}, options);
  }

  /** `GET /calendar-dates/export/` */
  getCalendarDatesExport(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/calendar-dates/export/", this.withKey(query), {}, options);
  }

  /** `GET /candidate/{candidate_id}/` */
  getCandidate(
    candidateId: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>("GET", "/candidate/{candidate_id}/", this.withKey(query), { candidate_id: candidateId }, options);
  }

  /** `GET /candidate/{candidate_id}/committees/` */
  getCandidateCommittees(
    candidateId: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>(
      "GET",
      "/candidate/{candidate_id}/committees/",
      this.withKey(query),
      { candidate_id: candidateId },
      options
    );
  }

  /** `GET /candidate/{candidate_id}/committees/history/` */
  getCandidateCommitteeHistory(
    candidateId: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>(
      "GET",
      "/candidate/{candidate_id}/committees/history/",
      this.withKey(query),
      { candidate_id: candidateId },
      options
    );
  }

  /** `GET /candidate/{candidate_id}/committees/history/{cycle}/` */
  getCandidateCommitteeHistoryByCycle(
    candidateId: string,
    cycle: number,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>(
      "GET",
      "/candidate/{candidate_id}/committees/history/{cycle}/",
      this.withKey(query),
      { candidate_id: candidateId, cycle },
      options
    );
  }

  /** `GET /candidate/{candidate_id}/filings/` */
  getCandidateFilings(
    candidateId: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>(
      "GET",
      "/candidate/{candidate_id}/filings/",
      this.withKey(query),
      { candidate_id: candidateId },
      options
    );
  }

  /** `GET /candidate/{candidate_id}/history/` */
  getCandidateHistory(
    candidateId: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>(
      "GET",
      "/candidate/{candidate_id}/history/",
      this.withKey(query),
      { candidate_id: candidateId },
      options
    );
  }

  /** `GET /candidate/{candidate_id}/history/{cycle}/` */
  getCandidateHistoryByCycle(
    candidateId: string,
    cycle: number,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>(
      "GET",
      "/candidate/{candidate_id}/history/{cycle}/",
      this.withKey(query),
      { candidate_id: candidateId, cycle },
      options
    );
  }

  /** `GET /candidate/{candidate_id}/totals/` */
  getCandidateTotals(
    candidateId: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>(
      "GET",
      "/candidate/{candidate_id}/totals/",
      this.withKey(query),
      { candidate_id: candidateId },
      options
    );
  }

  /** `GET /candidates/` */
  getCandidates(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/candidates/", this.withKey(query), {}, options);
  }

  /** `GET /candidates/search/` */
  getCandidatesSearch(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/candidates/search/", this.withKey(query), {}, options);
  }

  /** `GET /candidates/totals/` */
  getCandidatesTotals(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/candidates/totals/", this.withKey(query), {}, options);
  }

  /** `GET /candidates/totals/aggregates/` */
  getCandidatesTotalsAggregates(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/candidates/totals/aggregates/", this.withKey(query), {}, options);
  }

  /** `GET /candidates/totals/by_office/` */
  getCandidatesTotalsByOffice(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/candidates/totals/by_office/", this.withKey(query), {}, options);
  }

  /** `GET /candidates/totals/by_office/by_party/` */
  getCandidatesTotalsByOfficeByParty(
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>("GET", "/candidates/totals/by_office/by_party/", this.withKey(query), {}, options);
  }

  /** `GET /committee/{committee_id}/` */
  getCommittee(
    committeeId: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>("GET", "/committee/{committee_id}/", this.withKey(query), { committee_id: committeeId }, options);
  }

  /** `GET /committee/{committee_id}/candidates/` */
  getCommitteeCandidates(
    committeeId: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>(
      "GET",
      "/committee/{committee_id}/candidates/",
      this.withKey(query),
      { committee_id: committeeId },
      options
    );
  }

  /** `GET /committee/{committee_id}/candidates/history/` */
  getCommitteeCandidatesHistory(
    committeeId: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>(
      "GET",
      "/committee/{committee_id}/candidates/history/",
      this.withKey(query),
      { committee_id: committeeId },
      options
    );
  }

  /** `GET /committee/{committee_id}/candidates/history/{cycle}/` */
  getCommitteeCandidatesHistoryByCycle(
    committeeId: string,
    cycle: number,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>(
      "GET",
      "/committee/{committee_id}/candidates/history/{cycle}/",
      this.withKey(query),
      { committee_id: committeeId, cycle },
      options
    );
  }

  /** `GET /committee/{committee_id}/filings/` */
  getCommitteeFilings(
    committeeId: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>(
      "GET",
      "/committee/{committee_id}/filings/",
      this.withKey(query),
      { committee_id: committeeId },
      options
    );
  }

  /** `GET /committee/{committee_id}/history/` */
  getCommitteeHistory(
    committeeId: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>(
      "GET",
      "/committee/{committee_id}/history/",
      this.withKey(query),
      { committee_id: committeeId },
      options
    );
  }

  /** `GET /committee/{committee_id}/history/{cycle}/` */
  getCommitteeHistoryByCycle(
    committeeId: string,
    cycle: number,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>(
      "GET",
      "/committee/{committee_id}/history/{cycle}/",
      this.withKey(query),
      { committee_id: committeeId, cycle },
      options
    );
  }

  /** `GET /committee/{committee_id}/reports/` */
  getCommitteeReports(
    committeeId: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>(
      "GET",
      "/committee/{committee_id}/reports/",
      this.withKey(query),
      { committee_id: committeeId },
      options
    );
  }

  /** `GET /committee/{committee_id}/totals/` */
  getCommitteeTotals(
    committeeId: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>(
      "GET",
      "/committee/{committee_id}/totals/",
      this.withKey(query),
      { committee_id: committeeId },
      options
    );
  }

  /** `GET /committees/` */
  getCommittees(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/committees/", this.withKey(query), {}, options);
  }

  /** `GET /communication_costs/` */
  getCommunicationCosts(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/communication_costs/", this.withKey(query), {}, options);
  }

  /** `GET /communication_costs/aggregates/` */
  getCommunicationCostsAggregates(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/communication_costs/aggregates/", this.withKey(query), {}, options);
  }

  /** `GET /communication_costs/by_candidate/` */
  getCommunicationCostsByCandidate(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/communication_costs/by_candidate/", this.withKey(query), {}, options);
  }

  /** `GET /communication_costs/totals/by_candidate/` */
  getCommunicationCostsTotalsByCandidate(
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>("GET", "/communication_costs/totals/by_candidate/", this.withKey(query), {}, options);
  }

  /** `GET /efile/filings/` */
  getEfileFilings(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/efile/filings/", this.withKey(query), {}, options);
  }

  /** `GET /efile/reports/house-senate/` */
  getEfileReportsHouseSenate(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/efile/reports/house-senate/", this.withKey(query), {}, options);
  }

  /** `GET /efile/reports/pac-party/` */
  getEfileReportsPacParty(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/efile/reports/pac-party/", this.withKey(query), {}, options);
  }

  /** `GET /efile/reports/presidential/` */
  getEfileReportsPresidential(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/efile/reports/presidential/", this.withKey(query), {}, options);
  }

  /** `GET /election-dates/` */
  getElectionDates(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/election-dates/", this.withKey(query), {}, options);
  }

  /** `GET /electioneering/` */
  getElectioneering(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/electioneering/", this.withKey(query), {}, options);
  }

  /** `GET /electioneering/aggregates/` */
  getElectioneeringAggregates(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/electioneering/aggregates/", this.withKey(query), {}, options);
  }

  /** `GET /electioneering/by_candidate/` */
  getElectioneeringByCandidate(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/electioneering/by_candidate/", this.withKey(query), {}, options);
  }

  /** `GET /electioneering/totals/by_candidate/` */
  getElectioneeringTotalsByCandidate(
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>("GET", "/electioneering/totals/by_candidate/", this.withKey(query), {}, options);
  }

  /** `GET /elections/` */
  getElections(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/elections/", this.withKey(query), {}, options);
  }

  /** `GET /elections/search/` */
  getElectionsSearch(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/elections/search/", this.withKey(query), {}, options);
  }

  /** `GET /elections/summary/` */
  getElectionsSummary(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/elections/summary/", this.withKey(query), {}, options);
  }

  /** `GET /filings/` */
  getFilings(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/filings/", this.withKey(query), {}, options);
  }

  /** `GET /legal/search/` */
  getLegalSearch(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/legal/search/", this.withKey(query), {}, options);
  }

  /** `GET /names/audit_candidates/` */
  getNamesAuditCandidates(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/names/audit_candidates/", this.withKey(query), {}, options);
  }

  /** `GET /names/audit_committees/` */
  getNamesAuditCommittees(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/names/audit_committees/", this.withKey(query), {}, options);
  }

  /** `GET /names/candidates/` */
  getNamesCandidates(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/names/candidates/", this.withKey(query), {}, options);
  }

  /** `GET /names/committees/` */
  getNamesCommittees(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/names/committees/", this.withKey(query), {}, options);
  }

  /** `GET /operations-log/` */
  getOperationsLog(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/operations-log/", this.withKey(query), {}, options);
  }

  /** `GET /presidential/contributions/by_candidate/` */
  getPresidentialContributionsByCandidate(
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>("GET", "/presidential/contributions/by_candidate/", this.withKey(query), {}, options);
  }

  /** `GET /presidential/contributions/by_size/` */
  getPresidentialContributionsBySize(
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>("GET", "/presidential/contributions/by_size/", this.withKey(query), {}, options);
  }

  /** `GET /presidential/contributions/by_state/` */
  getPresidentialContributionsByState(
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>("GET", "/presidential/contributions/by_state/", this.withKey(query), {}, options);
  }

  /** `GET /presidential/coverage_end_date/` */
  getPresidentialCoverageEndDate(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/presidential/coverage_end_date/", this.withKey(query), {}, options);
  }

  /** `GET /presidential/financial_summary/` */
  getPresidentialFinancialSummary(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/presidential/financial_summary/", this.withKey(query), {}, options);
  }

  /** `GET /rad-analyst/` */
  getRadAnalyst(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/rad-analyst/", this.withKey(query), {}, options);
  }

  /** `GET /reporting-dates/` */
  getReportingDates(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/reporting-dates/", this.withKey(query), {}, options);
  }

  /** `GET /reports/{entity_type}/` */
  getReports(
    entityType: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>("GET", "/reports/{entity_type}/", this.withKey(query), { entity_type: entityType }, options);
  }

  /** `GET /schedules/schedule_a/` */
  getScheduleA(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/schedules/schedule_a/", this.withKey(query), {}, options);
  }

  /** `GET /schedules/schedule_a/by_employer/` */
  getScheduleAByEmployer(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/schedules/schedule_a/by_employer/", this.withKey(query), {}, options);
  }

  /** `GET /schedules/schedule_a/by_occupation/` */
  getScheduleAByOccupation(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/schedules/schedule_a/by_occupation/", this.withKey(query), {}, options);
  }

  /** `GET /schedules/schedule_a/by_size/` */
  getScheduleABySize(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/schedules/schedule_a/by_size/", this.withKey(query), {}, options);
  }

  /** `GET /schedules/schedule_a/by_size/by_candidate/` */
  getScheduleABySizeByCandidate(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/schedules/schedule_a/by_size/by_candidate/", this.withKey(query), {}, options);
  }

  /** `GET /schedules/schedule_a/by_state/` */
  getScheduleAByState(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/schedules/schedule_a/by_state/", this.withKey(query), {}, options);
  }

  /** `GET /schedules/schedule_a/by_state/by_candidate/` */
  getScheduleAByStateByCandidate(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/schedules/schedule_a/by_state/by_candidate/", this.withKey(query), {}, options);
  }

  /** `GET /schedules/schedule_a/by_state/by_candidate/totals/` */
  getScheduleAByStateByCandidateTotals(
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>(
      "GET",
      "/schedules/schedule_a/by_state/by_candidate/totals/",
      this.withKey(query),
      {},
      options
    );
  }

  /** `GET /schedules/schedule_a/by_state/totals/` */
  getScheduleAByStateTotals(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/schedules/schedule_a/by_state/totals/", this.withKey(query), {}, options);
  }

  /** `GET /schedules/schedule_a/by_zip/` */
  getScheduleAByZip(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/schedules/schedule_a/by_zip/", this.withKey(query), {}, options);
  }

  /** `GET /schedules/schedule_a/efile/` */
  getScheduleAEfile(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/schedules/schedule_a/efile/", this.withKey(query), {}, options);
  }

  /** `GET /schedules/schedule_a/{sub_id}/` */
  getScheduleABySubId(
    subId: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>(
      "GET",
      "/schedules/schedule_a/{sub_id}/",
      this.withKey(query),
      { sub_id: subId },
      options
    );
  }

  /** `GET /schedules/schedule_b/` */
  getScheduleB(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/schedules/schedule_b/", this.withKey(query), {}, options);
  }

  /** `GET /schedules/schedule_b/by_purpose/` */
  getScheduleBByPurpose(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/schedules/schedule_b/by_purpose/", this.withKey(query), {}, options);
  }

  /** `GET /schedules/schedule_b/by_recipient/` */
  getScheduleBByRecipient(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/schedules/schedule_b/by_recipient/", this.withKey(query), {}, options);
  }

  /** `GET /schedules/schedule_b/by_recipient_id/` */
  getScheduleBByRecipientId(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/schedules/schedule_b/by_recipient_id/", this.withKey(query), {}, options);
  }

  /** `GET /schedules/schedule_b/efile/` */
  getScheduleBEfile(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/schedules/schedule_b/efile/", this.withKey(query), {}, options);
  }

  /** `GET /schedules/schedule_b/{sub_id}/` */
  getScheduleBBySubId(
    subId: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>(
      "GET",
      "/schedules/schedule_b/{sub_id}/",
      this.withKey(query),
      { sub_id: subId },
      options
    );
  }

  /** `GET /schedules/schedule_c/` */
  getScheduleC(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/schedules/schedule_c/", this.withKey(query), {}, options);
  }

  /** `GET /schedules/schedule_c/{sub_id}/` */
  getScheduleCBySubId(
    subId: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>(
      "GET",
      "/schedules/schedule_c/{sub_id}/",
      this.withKey(query),
      { sub_id: subId },
      options
    );
  }

  /** `GET /schedules/schedule_d/` */
  getScheduleD(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/schedules/schedule_d/", this.withKey(query), {}, options);
  }

  /** `GET /schedules/schedule_d/{sub_id}/` */
  getScheduleDBySubId(
    subId: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>(
      "GET",
      "/schedules/schedule_d/{sub_id}/",
      this.withKey(query),
      { sub_id: subId },
      options
    );
  }

  /** `GET /schedules/schedule_e/` */
  getScheduleE(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/schedules/schedule_e/", this.withKey(query), {}, options);
  }

  /** `GET /schedules/schedule_e/by_candidate/` */
  getScheduleEByCandidate(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/schedules/schedule_e/by_candidate/", this.withKey(query), {}, options);
  }

  /** `GET /schedules/schedule_e/efile/` */
  getScheduleEEfile(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/schedules/schedule_e/efile/", this.withKey(query), {}, options);
  }

  /** `GET /schedules/schedule_e/totals/by_candidate/` */
  getScheduleETotalsByCandidate(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/schedules/schedule_e/totals/by_candidate/", this.withKey(query), {}, options);
  }

  /** `GET /schedules/schedule_f/` */
  getScheduleF(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/schedules/schedule_f/", this.withKey(query), {}, options);
  }

  /** `GET /schedules/schedule_f/{sub_id}/` */
  getScheduleFBySubId(
    subId: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>(
      "GET",
      "/schedules/schedule_f/{sub_id}/",
      this.withKey(query),
      { sub_id: subId },
      options
    );
  }

  /** `GET /state-election-office/` */
  getStateElectionOffice(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/state-election-office/", this.withKey(query), {}, options);
  }

  /** `GET /totals/by_entity/` */
  getTotalsByEntity(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<Page> {
    return this.request<Page>("GET", "/totals/by_entity/", this.withKey(query), {}, options);
  }

  /** `GET /totals/inaugural_committees/by_contributor/` */
  getTotalsInauguralCommitteesByContributor(
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>("GET", "/totals/inaugural_committees/by_contributor/", this.withKey(query), {}, options);
  }

  /** `GET /totals/{entity_type}/` */
  getTotals(
    entityType: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>("GET", "/totals/{entity_type}/", this.withKey(query), { entity_type: entityType }, options);
  }

  private async requestHeaders(): Promise<Headers> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      assertSafeHeaderName(key);
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.tokenProvider !== null) {
      const token = await this.tokenProvider.getToken();
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
    }
    headers.set("Accept", "application/json");
    return headers;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    pathParams: Record<string, string | number>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query, pathParams);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = await this.requestHeaders();
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401) {
          this.tokenProvider?.invalidate();
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const detail = bodyMessage(parsed);
        const message = redactSecrets(
          `HTTP ${response.status} for ${method} ${path}${detail ? `: ${detail}` : ""}`,
          [this.apiKey, url.searchParams.get("api_key") ?? undefined]
        );
        throw new ApiError(message, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          throw new Error(redactSecrets(error.message, [this.apiKey]));
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactSecrets(lastError.message, [this.apiKey]));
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
