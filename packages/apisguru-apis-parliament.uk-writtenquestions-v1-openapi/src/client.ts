/**
 * Zero-dependency TypeScript SDK for the UK Parliament Written Questions
 * Service API (v1). Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type HouseEnum = "Bicameral" | "Commons" | "Lords";

export type Answered = "Any" | "Answered" | "Unanswered";

export type QuestionStatusEnum = "NotAnswered" | "AnsweredOnly" | "AllQuestions";

export type StatementLinkTypeEnum = "CorrectedStatement" | "CorrectedAnswer" | "JointStatement";

export interface ProblemDetails {
  detail?: string;
  instance?: string;
  status?: number;
  title?: string;
  type?: string;
}

export interface Link {
  href?: string;
  method?: string;
  rel?: string;
}

export interface MemberViewModel {
  id?: number;
  listAs?: string;
  memberFrom?: string;
  name?: string;
  party?: string;
  partyAbbreviation?: string;
  partyColour?: string;
  thumbnailUrl?: string;
}

export interface AttachmentViewModel {
  fileSizeBytes?: number;
  fileType?: string;
  title?: string;
  url?: string;
}

export interface DailyReportViewModel {
  date?: string;
  fileSizeBytes?: number;
  house?: HouseEnum;
  url?: string;
}

export interface DailyReportViewModelItem {
  links?: Link[];
  value?: DailyReportViewModel;
}

export interface DailyReportViewModelSearchResult {
  results?: DailyReportViewModelItem[];
  totalResults?: number;
}

export interface GroupedQuestionViewModel {
  dateTabled?: string;
  questionUin?: string;
}

export interface QuestionsViewModel {
  answerIsCorrection?: boolean;
  answerIsHolding?: boolean;
  answerText?: string;
  answeringBodyId?: number;
  answeringBodyName?: string;
  answeringMember?: MemberViewModel;
  answeringMemberId?: number;
  askingMember?: MemberViewModel;
  askingMemberId?: number;
  attachmentCount?: number;
  attachments?: AttachmentViewModel[];
  comparableAnswerText?: string;
  correctingMember?: MemberViewModel;
  correctingMemberId?: number;
  dateAnswerCorrected?: string;
  dateAnswered?: string;
  dateForAnswer?: string;
  dateHoldingAnswer?: string;
  dateTabled?: string;
  groupedQuestions?: string[];
  groupedQuestionsDates?: GroupedQuestionViewModel[];
  heading?: string;
  house?: HouseEnum;
  id?: number;
  isNamedDay?: boolean;
  isWithdrawn?: boolean;
  memberHasInterest?: boolean;
  originalAnswerText?: string;
  questionText?: string;
  uin?: string;
}

export interface QuestionsViewModelItem {
  links?: Link[];
  value?: QuestionsViewModel;
}

export interface QuestionsViewModelSearchResult {
  results?: QuestionsViewModelItem[];
  totalResults?: number;
}

export interface LinkedStatements {
  linkDate?: string;
  linkType?: StatementLinkTypeEnum;
  linkedStatementId?: number;
}

export interface StatementsViewModel {
  answeringBodyId?: number;
  answeringBodyName?: string;
  attachments?: AttachmentViewModel[];
  dateMade?: string;
  hasAttachments?: boolean;
  hasLinkedStatements?: boolean;
  house?: HouseEnum;
  id?: number;
  linkedStatements?: LinkedStatements[];
  member?: MemberViewModel;
  memberId?: number;
  memberRole?: string;
  noticeNumber?: number;
  text?: string;
  title?: string;
  uin?: string;
}

export interface StatementsViewModelItem {
  links?: Link[];
  value?: StatementsViewModel;
}

export interface StatementsViewModelSearchResult {
  results?: StatementsViewModelItem[];
  totalResults?: number;
}

export interface PagingQuery {
  /** Number of records to skip, default is 0. */
  skip?: number;
  /** Number of records to take, default is 20. */
  take?: number;
}

export interface DailyReportsQuery extends PagingQuery {
  /** Daily report with report date on or after the date specified (yyyy-mm-dd). */
  dateFrom?: string;
  /** Daily report with report date on or before the date specified (yyyy-mm-dd). */
  dateTo?: string;
  /** Daily report relating to the House specified. Defaults to Bicameral. */
  house?: HouseEnum;
}

export interface QuestionsQuery extends PagingQuery {
  askingMemberId?: number;
  answeringMemberId?: number;
  tabledWhenFrom?: string;
  tabledWhenTo?: string;
  answered?: Answered;
  answeredWhenFrom?: string;
  answeredWhenTo?: string;
  questionStatus?: QuestionStatusEnum;
  includeWithdrawn?: boolean;
  expandMember?: boolean;
  correctedWhenFrom?: string;
  correctedWhenTo?: string;
  searchTerm?: string;
  uIN?: string;
  answeringBodies?: number[];
  members?: number[];
  house?: HouseEnum;
}

export interface StatementsQuery extends PagingQuery {
  madeWhenFrom?: string;
  madeWhenTo?: string;
  searchTerm?: string;
  uIN?: string;
  answeringBodies?: number[];
  members?: number[];
  house?: HouseEnum;
  expandMember?: boolean;
}

export interface QuestionByUinParams {
  /** Written question date (yyyy-mm-dd). */
  date: string;
  /** Written question unique identifier number. */
  uin: string;
  expandMember?: boolean;
}

export interface QuestionByIdParams {
  /** Written question identifier. */
  id: number;
  expandMember?: boolean;
}

export interface StatementByUinParams {
  /** Written statement date (yyyy-mm-dd). */
  date: string;
  /** Written statement unique identifier number. */
  uin: string;
  expandMember?: boolean;
}

export interface StatementByIdParams {
  /** Written statement identifier. */
  id: number;
  expandMember?: boolean;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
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

export const DEFAULT_BASE_URL = "https://writtenquestions-api.parliament.uk";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/api/dailyreports/dailyreports", operationId: "listDailyReports" },
  { method: "GET", path: "/api/writtenquestions/questions", operationId: "listWrittenQuestions" },
  {
    method: "GET",
    path: "/api/writtenquestions/questions/{date}/{uin}",
    operationId: "getWrittenQuestionByUin",
  },
  { method: "GET", path: "/api/writtenquestions/questions/{id}", operationId: "getWrittenQuestionById" },
  { method: "GET", path: "/api/writtenstatements/statements", operationId: "listWrittenStatements" },
  {
    method: "GET",
    path: "/api/writtenstatements/statements/{date}/{uin}",
    operationId: "getWrittenStatementByUin",
  },
  { method: "GET", path: "/api/writtenstatements/statements/{id}", operationId: "getWrittenStatementById" },
];

type QueryScalar = string | number | boolean;
type QueryValue = QueryScalar | readonly (string | number)[] | undefined;
type QueryInput = Record<string, QueryValue>;

function isListValue(value: QueryValue): value is readonly (string | number)[] {
  return typeof value === "object" && value !== null;
}

function buildQuery(input: QueryInput): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) continue;
    if (isListValue(value)) {
      for (const item of value) params.append(key, String(item));
      continue;
    }
    params.append(key, String(value));
  }
  const serialized = params.toString();
  return serialized.length > 0 ? `?${serialized}` : "";
}

function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_token: string, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

function resolveBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string): string {
  const base = resolveBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  if (rel.includes("..") || rel.includes("\\")) {
    throw new Error(`Unsafe request path: ${rel}`);
  }
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const RETRYABLE_STATUSES: ReadonlySet<number> = new Set([429, 502, 503, 504]);

export class WrittenQuestionsClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(method: string, path: string, query: QueryInput): Promise<T> {
    const url = `${buildUrl(this.baseUrl, path)}${buildQuery(query)}`;
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown = undefined;
        let malformed = false;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            malformed = true;
            parsed = text;
          }
        }
        if (response.ok) {
          if (malformed) {
            throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
          }
          return parsed as T;
        }
        if (RETRYABLE_STATUSES.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && !RETRYABLE_STATUSES.has(error.status) && error.status < 500) {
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

  /** Returns a list of daily reports (GET /api/dailyreports/dailyreports). */
  async listDailyReports(query: DailyReportsQuery = {}): Promise<DailyReportViewModelSearchResult> {
    return this.request<DailyReportViewModelSearchResult>("GET", "/api/dailyreports/dailyreports", {
      ...query,
    });
  }

  /** Returns a list of written questions (GET /api/writtenquestions/questions). */
  async listWrittenQuestions(query: QuestionsQuery = {}): Promise<QuestionsViewModelSearchResult> {
    return this.request<QuestionsViewModelSearchResult>("GET", "/api/writtenquestions/questions", {
      ...query,
    });
  }

  /** Returns a written question by date and UIN (GET /api/writtenquestions/questions/{date}/{uin}). */
  async getWrittenQuestionByUin(params: QuestionByUinParams): Promise<QuestionsViewModelItem> {
    const path = fillPath("/api/writtenquestions/questions/{date}/{uin}", {
      date: params.date,
      uin: params.uin,
    });
    return this.request<QuestionsViewModelItem>("GET", path, { expandMember: params.expandMember });
  }

  /** Returns a written question by identifier (GET /api/writtenquestions/questions/{id}). */
  async getWrittenQuestionById(params: QuestionByIdParams): Promise<QuestionsViewModelItem> {
    const path = fillPath("/api/writtenquestions/questions/{id}", { id: params.id });
    return this.request<QuestionsViewModelItem>("GET", path, { expandMember: params.expandMember });
  }

  /** Returns a list of written statements (GET /api/writtenstatements/statements). */
  async listWrittenStatements(query: StatementsQuery = {}): Promise<StatementsViewModelSearchResult> {
    return this.request<StatementsViewModelSearchResult>("GET", "/api/writtenstatements/statements", {
      ...query,
    });
  }

  /** Returns a written statement by date and UIN (GET /api/writtenstatements/statements/{date}/{uin}). */
  async getWrittenStatementByUin(params: StatementByUinParams): Promise<StatementsViewModelItem> {
    const path = fillPath("/api/writtenstatements/statements/{date}/{uin}", {
      date: params.date,
      uin: params.uin,
    });
    return this.request<StatementsViewModelItem>("GET", path, { expandMember: params.expandMember });
  }

  /** Returns a written statement by identifier (GET /api/writtenstatements/statements/{id}). */
  async getWrittenStatementById(params: StatementByIdParams): Promise<StatementsViewModelSearchResult> {
    const path = fillPath("/api/writtenstatements/statements/{id}", { id: params.id });
    return this.request<StatementsViewModelSearchResult>("GET", path, {
      expandMember: params.expandMember,
    });
  }
}

export function createClient(options: ClientOptions = {}): WrittenQuestionsClient {
  return new WrittenQuestionsClient(options);
}
