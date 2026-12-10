/**
 * Zero-dependency TypeScript SDK for the House of Commons Oral and Written
 * Questions API (`apisguru-apis-parliament.uk-oralquestions-v1-openapi`).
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
  { method: "GET", path: "/EarlyDayMotion/{id}", operationId: "PublishedEarlyDayMotion_Get" },
  { method: "GET", path: "/EarlyDayMotions/list", operationId: "PublishedEarlyDayMotion_List" },
  { method: "GET", path: "/oralquestions/list", operationId: "PublishedOralQuestion_Get" },
  { method: "GET", path: "/oralquestiontimes/list", operationId: "PublishedOralQuestionTime_Get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Scalar accepted in a query string. */
export type QueryPrimitive = string | number | boolean;

/** Value accepted as a query-string parameter. */
export type QueryValue = QueryPrimitive | readonly QueryPrimitive[] | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Per-status record counts returned with every page. */
export interface StatusCount {
  readonly Count?: number;
  readonly StatusId?: number;
}

/** Paging envelope of a list response. */
export interface PagingInfo {
  readonly GlobalStatusCounts?: readonly StatusCount[];
  readonly GlobalTotal?: number;
  readonly Skip?: number;
  readonly StatusCounts?: readonly StatusCount[];
  readonly Take?: number;
  readonly Total?: number;
}

/** Member (as of a date) embedded in question, motion and sponsor records. */
export interface MemberForDate {
  readonly Constituency?: string;
  readonly ListAs?: string;
  readonly MnisId?: number;
  readonly Name?: string;
  readonly Party?: string;
  readonly PartyColour?: string;
  readonly PartyId?: number;
  readonly PhotoUrl?: string;
  readonly PimsId?: number;
  readonly Status?: string;
}

/** Envelope shared by every endpoint of the API. */
export interface ApiResponse<T> {
  readonly Errors?: readonly string[];
  readonly PagingInfo?: PagingInfo;
  readonly Response?: T;
  readonly StatusCode?: string;
  readonly Success?: boolean;
}

/** A tabled Early Day Motion. */
export interface PublishedEarlyDayMotion {
  readonly AmendmentSuffix?: string;
  readonly AmendmentToMotionId?: number;
  readonly DateTabled?: string;
  readonly Id?: number;
  readonly MemberId?: number;
  readonly MotionText?: string;
  readonly PrayingAgainstNegativeStatutoryInstrumentId?: number;
  readonly PrimarySponsor?: MemberForDate;
  readonly SponsorsCount?: number;
  readonly Status?: "Published" | "Withdrawn";
  readonly StatusDate?: string;
  readonly StatutoryInstrumentNumber?: number;
  readonly StatutoryInstrumentTitle?: string;
  readonly StatutoryInstrumentYear?: string;
  readonly Title?: string;
  readonly UIN?: number;
  readonly UINWithAmendmentSuffix?: string;
}

/** A sponsor of an Early Day Motion. */
export interface PublishedEarlyDayMotionSponsor {
  readonly CreatedWhen?: string;
  readonly Id?: number;
  readonly IsWithdrawn?: boolean;
  readonly Member?: MemberForDate;
  readonly MemberId?: number;
  readonly SponsoringOrder?: number;
  readonly WithdrawnDate?: string;
}

/** Detailed Early Day Motion including amendments and sponsors. */
export interface PublishedEarlyDayMotionDetails extends PublishedEarlyDayMotion {
  readonly Amendments?: readonly PublishedEarlyDayMotionDetails[];
  readonly Sponsors?: readonly PublishedEarlyDayMotionSponsor[];
}

/** An oral question. */
export interface PublishedOralQuestion {
  readonly AnsweringBody?: string;
  readonly AnsweringBodyId?: number;
  readonly AnsweringMinister?: MemberForDate;
  readonly AnsweringMinisterId?: number;
  readonly AnsweringMinisterTitle?: string;
  readonly AnsweringWhen?: string;
  readonly AskingMember?: MemberForDate;
  readonly AskingMemberId?: number;
  readonly DeclarableInterestDetail?: string;
  readonly HansardLink?: string;
  readonly Id?: number;
  readonly Number?: number;
  readonly QuestionText?: string;
  readonly QuestionType?: "Substantive" | "Topical";
  readonly RemovedFromToBeAskedWhen?: string;
  readonly Status?: string;
  readonly TabledWhen?: string;
  readonly UIN?: number;
}

/** An oral question time slot. */
export interface PublishedOralQuestionTime {
  readonly AnsweringBodyNames?: string;
  readonly AnsweringMinisterTitles?: string;
  readonly AnsweringWhen?: string;
  readonly DeadlineWhen?: string;
  readonly Id?: number;
  readonly SubstantiveTime?: string;
  readonly TopicalTime?: string;
}

/** A written question. */
export interface PublishedWrittenQuestion {
  readonly Answer?: string;
  readonly AnsweredWhen?: string;
  readonly AnsweringBody?: string;
  readonly AnsweringBodyId?: number;
  readonly AnsweringMinister?: MemberForDate;
  readonly AnsweringMinisterId?: number;
  readonly AnsweringMinisterTitle?: string;
  readonly AskingMember?: MemberForDate;
  readonly AskingMemberId?: number;
  readonly DueForAnswer?: string;
  readonly Id?: number;
  readonly QuestionText?: string;
  readonly QuestionType?: "NamedDay" | "Ordinary";
  readonly TabledWhen?: string;
  readonly UIN?: number;
}

/** Status filter for Early Day Motions. */
export type EarlyDayMotionStatus = "Published" | "Withdrawn";

/** Sort order for Early Day Motion lists. */
export type EarlyDayMotionOrderBy =
  | "DateTabledAsc"
  | "DateTabledDesc"
  | "TitleAsc"
  | "TitleDesc"
  | "SignatureCountAsc"
  | "SignatureCountDesc";

/** Query for `GET /EarlyDayMotions/list`. */
export interface EarlyDayMotionListQuery {
  readonly edmIds?: readonly number[];
  readonly uINWithAmendmentSuffix?: string;
  readonly searchTerm?: string;
  readonly currentStatusDateStart?: string;
  readonly currentStatusDateEnd?: string;
  readonly isPrayer?: boolean;
  readonly memberId?: number;
  readonly includeSponsoredByMember?: boolean;
  readonly tabledStartDate?: string;
  readonly tabledEndDate?: string;
  readonly statuses?: readonly EarlyDayMotionStatus[];
  readonly orderBy?: EarlyDayMotionOrderBy;
  readonly skip?: number;
  readonly take?: number;
}

/** Question type filter for oral questions. */
export type OralQuestionType = "Substantive" | "Topical";

/** Query for `GET /oralquestions/list`. */
export interface OralQuestionListQuery {
  readonly answeringDateStart?: string;
  readonly answeringDateEnd?: string;
  readonly questionType?: OralQuestionType;
  readonly oralQuestionTimeId?: number;
  readonly askingMemberIds?: readonly number[];
  readonly uINs?: readonly number[];
  readonly answeringBodyIds?: readonly number[];
  readonly skip?: number;
  readonly take?: number;
}

/** Query for `GET /oralquestiontimes/list`. */
export interface OralQuestionTimeListQuery {
  readonly answeringDateStart?: string;
  readonly answeringDateEnd?: string;
  readonly deadlineDateStart?: string;
  readonly deadlineDateEnd?: string;
  readonly oralQuestionTimeId?: number;
  readonly answeringBodyIds?: readonly number[];
  readonly skip?: number;
  readonly take?: number;
}

/** Constructor options for {@link ParliamentOralQuestionsClient}. */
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

const DEFAULT_BASE_URL = "http://oralquestionsandmotions-api.parliament.uk";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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

/**
 * Typed client for the House of Commons Oral and Written Questions API.
 *
 * @example
 * const client = new ParliamentOralQuestionsClient();
 * const questions = await client.listOralQuestions({ take: 10 });
 */
export class ParliamentOralQuestionsClient {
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
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null) {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
        continue;
      }
      if (value === "") {
        continue;
      }
      url.searchParams.append(key, String(value));
    }
    return url;
  }

  /** `GET /EarlyDayMotion/{id}` — a single Early Day Motion by ID. */
  async getEarlyDayMotion(
    id: number,
    options: RequestOptions = {}
  ): Promise<ApiResponse<readonly PublishedWrittenQuestion[]>> {
    return this.request<ApiResponse<readonly PublishedWrittenQuestion[]>>(
      "GET",
      "/EarlyDayMotion/{id}",
      { id },
      undefined,
      options
    );
  }

  /** `GET /EarlyDayMotions/list` — Early Day Motions matching the criteria. */
  async listEarlyDayMotions(
    params: EarlyDayMotionListQuery = {},
    options: RequestOptions = {}
  ): Promise<ApiResponse<readonly PublishedWrittenQuestion[]>> {
    const query: Record<string, QueryValue> = {
      "parameters.edmIds": params.edmIds,
      "parameters.uINWithAmendmentSuffix": params.uINWithAmendmentSuffix,
      "parameters.searchTerm": params.searchTerm,
      "parameters.currentStatusDateStart": params.currentStatusDateStart,
      "parameters.currentStatusDateEnd": params.currentStatusDateEnd,
      "parameters.isPrayer": params.isPrayer,
      "parameters.memberId": params.memberId,
      "parameters.includeSponsoredByMember": params.includeSponsoredByMember,
      "parameters.tabledStartDate": params.tabledStartDate,
      "parameters.tabledEndDate": params.tabledEndDate,
      "parameters.statuses": params.statuses,
      "parameters.orderBy": params.orderBy,
      "parameters.skip": params.skip,
      "parameters.take": params.take,
    };
    return this.request<ApiResponse<readonly PublishedWrittenQuestion[]>>(
      "GET",
      "/EarlyDayMotions/list",
      {},
      query,
      options
    );
  }

  /** `GET /oralquestions/list` — oral questions matching the criteria. */
  async listOralQuestions(
    params: OralQuestionListQuery = {},
    options: RequestOptions = {}
  ): Promise<ApiResponse<readonly PublishedWrittenQuestion[]>> {
    const query: Record<string, QueryValue> = {
      "parameters.answeringDateStart": params.answeringDateStart,
      "parameters.answeringDateEnd": params.answeringDateEnd,
      "parameters.questionType": params.questionType,
      "parameters.oralQuestionTimeId": params.oralQuestionTimeId,
      "parameters.askingMemberIds": params.askingMemberIds,
      "parameters.uINs": params.uINs,
      "parameters.answeringBodyIds": params.answeringBodyIds,
      "parameters.skip": params.skip,
      "parameters.take": params.take,
    };
    return this.request<ApiResponse<readonly PublishedWrittenQuestion[]>>(
      "GET",
      "/oralquestions/list",
      {},
      query,
      options
    );
  }

  /** `GET /oralquestiontimes/list` — oral question times matching the criteria. */
  async listOralQuestionTimes(
    params: OralQuestionTimeListQuery = {},
    options: RequestOptions = {}
  ): Promise<ApiResponse<readonly PublishedWrittenQuestion[]>> {
    const query: Record<string, QueryValue> = {
      "parameters.answeringDateStart": params.answeringDateStart,
      "parameters.answeringDateEnd": params.answeringDateEnd,
      "parameters.deadlineDateStart": params.deadlineDateStart,
      "parameters.deadlineDateEnd": params.deadlineDateEnd,
      "parameters.oralQuestionTimeId": params.oralQuestionTimeId,
      "parameters.answeringBodyIds": params.answeringBodyIds,
      "parameters.skip": params.skip,
      "parameters.take": params.take,
    };
    return this.request<ApiResponse<readonly PublishedWrittenQuestion[]>>(
      "GET",
      "/oralquestiontimes/list",
      {},
      query,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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

/** Convenience factory mirroring `new ParliamentOralQuestionsClient(options)`. */
export function createClient(options: ClientOptions = {}): ParliamentOralQuestionsClient {
  return new ParliamentOralQuestionsClient(options);
}
