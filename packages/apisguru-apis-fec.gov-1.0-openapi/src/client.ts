/**
 * Zero-dependency TypeScript SDK for the OpenFEC API
 * (`apisguru-apis-fec.gov-1.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Operations are table-driven: one compact `OPS` table feeds both the
 * `SDK_ENDPOINTS` manifest and the typed methods installed on the prototype,
 * which keeps the minified gzipped bundle small.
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

/** Query-string bag accepted by every SDK method. */
export type QueryBag = Record<string, QueryValue>;

/** Path-parameter bag rendered into templated endpoint paths. */
export type PathBag = Record<string, string | number>;

/** Compact operation descriptor: exported method name plus OpenAPI path. */
type Op = readonly [name: string, path: string];

/** Every operation of the OpenAPI document, in document order. */
const OPS: readonly Op[] = [
  ["getAuditCase", "/audit-case/"],
  ["getAuditCategory", "/audit-category/"],
  ["getAuditPrimaryCategory", "/audit-primary-category/"],
  ["getCalendarDates", "/calendar-dates/"],
  ["getCalendarDatesExport", "/calendar-dates/export/"],
  ["getCandidate", "/candidate/{candidate_id}/"],
  ["getCandidateCommittees", "/candidate/{candidate_id}/committees/"],
  ["getCandidateCommitteeHistory", "/candidate/{candidate_id}/committees/history/"],
  ["getCandidateCommitteeHistoryByCycle", "/candidate/{candidate_id}/committees/history/{cycle}/"],
  ["getCandidateFilings", "/candidate/{candidate_id}/filings/"],
  ["getCandidateHistory", "/candidate/{candidate_id}/history/"],
  ["getCandidateHistoryByCycle", "/candidate/{candidate_id}/history/{cycle}/"],
  ["getCandidateTotals", "/candidate/{candidate_id}/totals/"],
  ["getCandidates", "/candidates/"],
  ["getCandidatesSearch", "/candidates/search/"],
  ["getCandidatesTotals", "/candidates/totals/"],
  ["getCandidatesTotalsAggregates", "/candidates/totals/aggregates/"],
  ["getCandidatesTotalsByOffice", "/candidates/totals/by_office/"],
  ["getCandidatesTotalsByOfficeByParty", "/candidates/totals/by_office/by_party/"],
  ["getCommittee", "/committee/{committee_id}/"],
  ["getCommitteeCandidates", "/committee/{committee_id}/candidates/"],
  ["getCommitteeCandidatesHistory", "/committee/{committee_id}/candidates/history/"],
  ["getCommitteeCandidatesHistoryByCycle", "/committee/{committee_id}/candidates/history/{cycle}/"],
  ["getCommitteeFilings", "/committee/{committee_id}/filings/"],
  ["getCommitteeHistory", "/committee/{committee_id}/history/"],
  ["getCommitteeHistoryByCycle", "/committee/{committee_id}/history/{cycle}/"],
  ["getCommitteeReports", "/committee/{committee_id}/reports/"],
  ["getCommitteeTotals", "/committee/{committee_id}/totals/"],
  ["getCommittees", "/committees/"],
  ["getCommunicationCosts", "/communication_costs/"],
  ["getCommunicationCostsAggregates", "/communication_costs/aggregates/"],
  ["getCommunicationCostsByCandidate", "/communication_costs/by_candidate/"],
  ["getCommunicationCostsTotalsByCandidate", "/communication_costs/totals/by_candidate/"],
  ["getEfileFilings", "/efile/filings/"],
  ["getEfileReportsHouseSenate", "/efile/reports/house-senate/"],
  ["getEfileReportsPacParty", "/efile/reports/pac-party/"],
  ["getEfileReportsPresidential", "/efile/reports/presidential/"],
  ["getElectionDates", "/election-dates/"],
  ["getElectioneering", "/electioneering/"],
  ["getElectioneeringAggregates", "/electioneering/aggregates/"],
  ["getElectioneeringByCandidate", "/electioneering/by_candidate/"],
  ["getElectioneeringTotalsByCandidate", "/electioneering/totals/by_candidate/"],
  ["getElections", "/elections/"],
  ["getElectionsSearch", "/elections/search/"],
  ["getElectionsSummary", "/elections/summary/"],
  ["getFilings", "/filings/"],
  ["getLegalSearch", "/legal/search/"],
  ["getNamesAuditCandidates", "/names/audit_candidates/"],
  ["getNamesAuditCommittees", "/names/audit_committees/"],
  ["getNamesCandidates", "/names/candidates/"],
  ["getNamesCommittees", "/names/committees/"],
  ["getOperationsLog", "/operations-log/"],
  ["getPresidentialContributionsByCandidate", "/presidential/contributions/by_candidate/"],
  ["getPresidentialContributionsBySize", "/presidential/contributions/by_size/"],
  ["getPresidentialContributionsByState", "/presidential/contributions/by_state/"],
  ["getPresidentialCoverageEndDate", "/presidential/coverage_end_date/"],
  ["getPresidentialFinancialSummary", "/presidential/financial_summary/"],
  ["getRadAnalyst", "/rad-analyst/"],
  ["getReportingDates", "/reporting-dates/"],
  ["getReports", "/reports/{entity_type}/"],
  ["getScheduleA", "/schedules/schedule_a/"],
  ["getScheduleAByEmployer", "/schedules/schedule_a/by_employer/"],
  ["getScheduleAByOccupation", "/schedules/schedule_a/by_occupation/"],
  ["getScheduleABySize", "/schedules/schedule_a/by_size/"],
  ["getScheduleABySizeByCandidate", "/schedules/schedule_a/by_size/by_candidate/"],
  ["getScheduleAByState", "/schedules/schedule_a/by_state/"],
  ["getScheduleAByStateByCandidate", "/schedules/schedule_a/by_state/by_candidate/"],
  ["getScheduleAByStateByCandidateTotals", "/schedules/schedule_a/by_state/by_candidate/totals/"],
  ["getScheduleAByStateTotals", "/schedules/schedule_a/by_state/totals/"],
  ["getScheduleAByZip", "/schedules/schedule_a/by_zip/"],
  ["getScheduleAEfile", "/schedules/schedule_a/efile/"],
  ["getScheduleABySubId", "/schedules/schedule_a/{sub_id}/"],
  ["getScheduleB", "/schedules/schedule_b/"],
  ["getScheduleBByPurpose", "/schedules/schedule_b/by_purpose/"],
  ["getScheduleBByRecipient", "/schedules/schedule_b/by_recipient/"],
  ["getScheduleBByRecipientId", "/schedules/schedule_b/by_recipient_id/"],
  ["getScheduleBEfile", "/schedules/schedule_b/efile/"],
  ["getScheduleBBySubId", "/schedules/schedule_b/{sub_id}/"],
  ["getScheduleC", "/schedules/schedule_c/"],
  ["getScheduleCBySubId", "/schedules/schedule_c/{sub_id}/"],
  ["getScheduleD", "/schedules/schedule_d/"],
  ["getScheduleDBySubId", "/schedules/schedule_d/{sub_id}/"],
  ["getScheduleE", "/schedules/schedule_e/"],
  ["getScheduleEByCandidate", "/schedules/schedule_e/by_candidate/"],
  ["getScheduleEEfile", "/schedules/schedule_e/efile/"],
  ["getScheduleETotalsByCandidate", "/schedules/schedule_e/totals/by_candidate/"],
  ["getScheduleF", "/schedules/schedule_f/"],
  ["getScheduleFBySubId", "/schedules/schedule_f/{sub_id}/"],
  ["getStateElectionOffice", "/state-election-office/"],
  ["getTotalsByEntity", "/totals/by_entity/"],
  ["getTotalsInauguralCommitteesByContributor", "/totals/inaugural_committees/by_contributor/"],
  ["getTotals", "/totals/{entity_type}/"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(([, path]) => ({
  method: "GET",
  path,
  operationId: `get${path}`.replace(/[{}]/g, "").replace(/\//g, "_"),
}));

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

/** Signature of one generated SDK method. */
type Operation = (this: OrchidClient, ...args: unknown[]) => Promise<Page>;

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

  static {
    const proto = OrchidClient.prototype as unknown as Record<string, Operation>;
    for (const [name, path] of OPS) {
      const names = [...path.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "");
      proto[name] = function (this: OrchidClient, ...args: unknown[]): Promise<Page> {
        const query = (args[names.length] ?? {}) as QueryBag;
        const options = (args[names.length + 1] ?? {}) as RequestOptions;
        const params: PathBag = {};
        names.forEach((param, index) => {
          const value = args[index];
          if (typeof value === "string" || typeof value === "number") {
            params[param] = value;
          }
        });
        return this.request<Page>("GET", path, this.withKey(query), params, options);
      };
    }
  }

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

/** Typed methods installed from {@link OPS} (100% OpenAPI parity). */
export interface OrchidClient {
  getAuditCase(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getAuditCategory(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getAuditPrimaryCategory(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getCalendarDates(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getCalendarDatesExport(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getCandidate(candidateId: string, query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getCandidateCommittees(candidateId: string, query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getCandidateCommitteeHistory(candidateId: string, query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getCandidateCommitteeHistoryByCycle(
    candidateId: string,
    cycle: number,
    query?: QueryBag,
    options?: RequestOptions
  ): Promise<Page>;
  getCandidateFilings(candidateId: string, query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getCandidateHistory(candidateId: string, query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getCandidateHistoryByCycle(
    candidateId: string,
    cycle: number,
    query?: QueryBag,
    options?: RequestOptions
  ): Promise<Page>;
  getCandidateTotals(candidateId: string, query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getCandidates(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getCandidatesSearch(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getCandidatesTotals(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getCandidatesTotalsAggregates(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getCandidatesTotalsByOffice(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getCandidatesTotalsByOfficeByParty(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getCommittee(committeeId: string, query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getCommitteeCandidates(committeeId: string, query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getCommitteeCandidatesHistory(committeeId: string, query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getCommitteeCandidatesHistoryByCycle(
    committeeId: string,
    cycle: number,
    query?: QueryBag,
    options?: RequestOptions
  ): Promise<Page>;
  getCommitteeFilings(committeeId: string, query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getCommitteeHistory(committeeId: string, query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getCommitteeHistoryByCycle(
    committeeId: string,
    cycle: number,
    query?: QueryBag,
    options?: RequestOptions
  ): Promise<Page>;
  getCommitteeReports(committeeId: string, query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getCommitteeTotals(committeeId: string, query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getCommittees(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getCommunicationCosts(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getCommunicationCostsAggregates(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getCommunicationCostsByCandidate(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getCommunicationCostsTotalsByCandidate(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getEfileFilings(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getEfileReportsHouseSenate(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getEfileReportsPacParty(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getEfileReportsPresidential(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getElectionDates(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getElectioneering(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getElectioneeringAggregates(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getElectioneeringByCandidate(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getElectioneeringTotalsByCandidate(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getElections(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getElectionsSearch(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getElectionsSummary(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getFilings(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getLegalSearch(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getNamesAuditCandidates(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getNamesAuditCommittees(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getNamesCandidates(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getNamesCommittees(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getOperationsLog(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getPresidentialContributionsByCandidate(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getPresidentialContributionsBySize(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getPresidentialContributionsByState(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getPresidentialCoverageEndDate(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getPresidentialFinancialSummary(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getRadAnalyst(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getReportingDates(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getReports(entityType: string, query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleA(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleAByEmployer(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleAByOccupation(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleABySize(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleABySizeByCandidate(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleAByState(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleAByStateByCandidate(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleAByStateByCandidateTotals(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleAByStateTotals(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleAByZip(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleAEfile(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleABySubId(subId: string, query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleB(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleBByPurpose(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleBByRecipient(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleBByRecipientId(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleBEfile(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleBBySubId(subId: string, query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleC(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleCBySubId(subId: string, query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleD(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleDBySubId(subId: string, query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleE(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleEByCandidate(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleEEfile(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleETotalsByCandidate(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleF(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getScheduleFBySubId(subId: string, query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getStateElectionOffice(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getTotalsByEntity(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getTotalsInauguralCommitteesByContributor(query?: QueryBag, options?: RequestOptions): Promise<Page>;
  getTotals(entityType: string, query?: QueryBag, options?: RequestOptions): Promise<Page>;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
