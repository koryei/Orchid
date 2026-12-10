/**
 * Zero-dependency TypeScript SDK for the UK Parliament Bills API
 * (`apisguru-apis-parliament.uk-bills-v1-openapi`).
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
  { method: "GET", path: "/api/v1/BillTypes", operationId: "getBillTypes" },
  { method: "GET", path: "/api/v1/Bills", operationId: "GetBills" },
  { method: "GET", path: "/api/v1/Bills/{billId}", operationId: "GetBill" },
  { method: "GET", path: "/api/v1/Bills/{billId}/NewsArticles", operationId: "GetNewsArticles" },
  { method: "GET", path: "/api/v1/Bills/{billId}/Publications", operationId: "GetBillPublication" },
  { method: "GET", path: "/api/v1/Bills/{billId}/Stages", operationId: "getBillStages" },
  {
    method: "GET",
    path: "/api/v1/Bills/{billId}/Stages/{billStageId}",
    operationId: "GetBillStageDetails",
  },
  {
    method: "GET",
    path: "/api/v1/Bills/{billId}/Stages/{billStageId}/Amendments",
    operationId: "GetAmendments",
  },
  {
    method: "GET",
    path: "/api/v1/Bills/{billId}/Stages/{billStageId}/Amendments/{amendmentId}",
    operationId: "GetAmendment",
  },
  {
    method: "GET",
    path: "/api/v1/Bills/{billId}/Stages/{stageId}/Publications",
    operationId: "getBillStagePublications",
  },
  { method: "GET", path: "/api/v1/PublicationTypes", operationId: "getPublicationTypes" },
  {
    method: "GET",
    path: "/api/v1/Publications/{publicationId}/Documents/{documentId}",
    operationId: "getPublicationDocument",
  },
  {
    method: "GET",
    path: "/api/v1/Publications/{publicationId}/Documents/{documentId}/Download",
    operationId: "downloadPublicationDocument",
  },
  { method: "GET", path: "/api/v1/Rss/Bills/{id}.rss", operationId: "getBillRss" },
  { method: "GET", path: "/api/v1/Rss/allbills.rss", operationId: "getAllBillsRss" },
  { method: "GET", path: "/api/v1/Rss/privatebills.rss", operationId: "getPrivateBillsRss" },
  { method: "GET", path: "/api/v1/Rss/publicbills.rss", operationId: "getPublicBillsRss" },
  { method: "GET", path: "/api/v1/Sittings", operationId: "GetSittings" },
  { method: "GET", path: "/api/v1/Stages", operationId: "getStages" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter (arrays repeat the key). */
export type QueryValue =
  | string
  | number
  | boolean
  | readonly (string | number)[]
  | null
  | undefined;

/** House filter shared by several operations. */
export type House = "All" | "Commons" | "Lords" | "Unassigned";

/** Originating-house filter for bill searches. */
export type OriginatingHouse = "All" | "Commons" | "Lords";

/** Category of a bill type. */
export type BillTypeCategory = "Public" | "Private" | "Hybrid";

/** Sort order for bill searches. */
export type BillSortOrder =
  | "TitleAscending"
  | "TitleDescending"
  | "DateUpdatedAscending"
  | "DateUpdatedDescending";

/** Amendment decision filter (includes the `All` wildcard). */
export type Decision = "All" | "NoDecision" | "Withdrawn" | "Disagreed" | "NotMoved" | "Agreed";

/** Decision recorded on an individual amendment. */
export type AmendmentDecision = "NoDecision" | "Withdrawn" | "Disagreed" | "NotMoved" | "Agreed";

/** Kind of change an amendment makes. */
export type AmendmentType =
  | "EditLongTitle"
  | "EditBillBody"
  | "AddClauseOrSchedule"
  | "DeleteClauseOrSchedule";

/** House a committee belongs to. */
export type CommitteeHouse = "Commons" | "Lords" | "Joint";

/** Paged envelope used by every search endpoint. */
export interface SearchResult<T> {
  items: T[] | null;
  itemsPerPage: number;
  totalResults: number;
}

/** RFC 7807 problem payload returned for 400/404 responses. */
export interface ProblemDetails {
  type?: string | null;
  title?: string | null;
  status?: number | null;
  detail?: string | null;
  instance?: string | null;
  [key: string]: unknown;
}

export interface BillType {
  id?: number;
  name?: string | null;
  description?: string | null;
  category?: BillTypeCategory;
}

export interface BillAgent {
  name?: string | null;
  address?: string | null;
  phoneNo?: string | null;
  email?: string | null;
  website?: string | null;
}

export interface BillStageSitting {
  id?: number;
  stageId?: number;
  billId?: number;
  billStageId?: number;
  date?: string | null;
}

export interface StageSummary {
  id?: number;
  stageId?: number;
  sessionId?: number;
  description?: string | null;
  abbreviation?: string | null;
  house?: House;
  sortOrder?: number;
  stageSittings?: BillStageSitting[] | null;
}

export interface BillSummary {
  billId?: number;
  shortTitle?: string | null;
  currentHouse?: House;
  originatingHouse?: House;
  currentStage?: StageSummary;
  isAct?: boolean;
  isDefeated?: boolean;
  introducedSessionId?: number;
  includedSessionIds?: number[] | null;
  billTypeId?: number;
  lastUpdate?: string;
  billWithdrawn?: string | null;
}

export interface Member {
  memberId?: number;
  name?: string | null;
  party?: string | null;
  partyColour?: string | null;
  memberFrom?: string | null;
  memberPage?: string | null;
  memberPhoto?: string | null;
  house?: House;
}

export interface Organisation {
  name?: string | null;
  url?: string | null;
}

export interface Promoter {
  organisationName?: string | null;
  organisationUrl?: string | null;
}

export interface Sponsor {
  member?: Member;
  organisation?: Organisation;
  sortOrder?: number;
}

export interface Bill {
  billId?: number;
  shortTitle?: string | null;
  longTitle?: string | null;
  summary?: string | null;
  currentHouse?: House;
  originatingHouse?: House;
  currentStage?: StageSummary;
  isAct?: boolean;
  isDefeated?: boolean;
  introducedSessionId?: number;
  includedSessionIds?: number[] | null;
  billTypeId?: number;
  lastUpdate?: string;
  billWithdrawn?: string | null;
  sponsors?: Sponsor[] | null;
  promoters?: Promoter[] | null;
  petitioningPeriod?: string | null;
  petitionInformation?: string | null;
  agent?: BillAgent;
}

export interface NewsArticlesSummary {
  id?: number;
  title?: string | null;
  content?: string | null;
  displayDate?: string | null;
}

export interface PublicationType {
  id?: number;
  name?: string | null;
  description?: string | null;
}

export interface PublicationDocument {
  id?: number;
  filename?: string | null;
  contentType?: string | null;
  contentLength?: number;
}

export interface PublicationLink {
  id?: number;
  title?: string | null;
  url?: string | null;
  contentType?: string | null;
}

export interface Publication {
  id?: number;
  title?: string | null;
  displayDate?: string;
  publicationType?: PublicationType;
  files?: PublicationDocument[] | null;
  links?: PublicationLink[] | null;
}

export interface BillPublication extends Publication {
  house?: House;
}

export interface BillPublicationList {
  billId?: number;
  publications?: BillPublication[] | null;
}

export interface BillStageSittingPublicationList {
  sittingId?: number;
  publications?: Publication[] | null;
}

export interface BillStagePublicationList {
  billStageId?: number;
  publications?: Publication[] | null;
  sittings?: BillStageSittingPublicationList[] | null;
}

export interface Committee {
  id?: number;
  name?: string | null;
  category?: string | null;
  url?: string | null;
  house?: CommitteeHouse;
}

export interface BillStageDetails {
  id?: number;
  stageId?: number;
  sessionId?: number;
  description?: string | null;
  abbreviation?: string | null;
  house?: House;
  sortOrder?: number;
  lastUpdate?: string;
  previousStageBillStageId?: number | null;
  nextStageBillStageId?: number | null;
  stageSittings?: BillStageSitting[] | null;
  committee?: Committee;
}

export interface AmendmentLine {
  text?: string | null;
  indentation?: number;
  isImage?: boolean;
  imageType?: string | null;
  hangingIndentation?: string | null;
}

export interface AmendmentMember extends Member {
  isLead?: boolean;
  sortOrder?: number;
}

export interface AmendmentDetail {
  amendmentId?: number;
  amendmentType?: AmendmentType;
  billId?: number;
  billStageId?: number;
  clause?: number | null;
  schedule?: number | null;
  pageNumber?: number | null;
  lineNumber?: number | null;
  marshalledListText?: string | null;
  amendmentNote?: string | null;
  explanatoryText?: string | null;
  explanatoryTextPrefix?: string | null;
  amendmentPosition?: string | null;
  decision?: AmendmentDecision;
  amendmentLines?: AmendmentLine[] | null;
  sponsors?: AmendmentMember[] | null;
}

export interface AmendmentSearchItem {
  amendmentId?: number;
  amendmentType?: AmendmentType;
  billId?: number;
  billStageId?: number;
  clause?: number | null;
  schedule?: number | null;
  pageNumber?: number | null;
  lineNumber?: number | null;
  marshalledListText?: string | null;
  amendmentPosition?: string | null;
  decision?: AmendmentDecision;
  summaryText?: string[] | null;
  sponsors?: AmendmentMember[] | null;
}

export interface StageReference {
  id?: number;
  name?: string | null;
  house?: House;
}

/** Parameters accepted by {@link OrchidClient.billTypes}. */
export interface BillTypesParams {
  category?: BillTypeCategory;
  skip?: number;
  take?: number;
}

/** Parameters accepted by {@link OrchidClient.bills}. */
export interface BillsParams {
  searchTerm?: string;
  session?: number;
  currentHouse?: House;
  originatingHouse?: OriginatingHouse;
  memberId?: number;
  departmentId?: number;
  billStage?: readonly number[];
  billStagesExcluded?: readonly number[];
  isDefeated?: boolean;
  isWithdrawn?: boolean;
  billType?: readonly number[];
  sortOrder?: BillSortOrder;
  billIds?: readonly number[];
  skip?: number;
  take?: number;
}

/** Parameters accepted by {@link OrchidClient.amendments}. */
export interface AmendmentsParams {
  searchTerm?: string;
  decision?: Decision;
  memberId?: number;
  skip?: number;
  take?: number;
}

/** Parameters accepted by {@link OrchidClient.sittings}. */
export interface SittingsParams {
  house?: House;
  dateFrom?: string;
  dateTo?: string;
  skip?: number;
  take?: number;
}

/** Parameters accepted by the paged reference listings. */
export interface PagingParams {
  skip?: number;
  take?: number;
}

/** Constructor options for {@link OrchidClient}. */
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

/** API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://bills-api.parliament.uk";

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

function toQueryPairs(value: QueryValue): (string | number)[] {
  if (value === undefined || value === null || value === "") {
    return [];
  }
  if (typeof value === "boolean") {
    return [value ? "true" : "false"];
  }
  if (typeof value === "string" || typeof value === "number") {
    return [value];
  }
  return value.slice();
}

function dropEmpty(query: Record<string, QueryValue>): [string, string | number][] {
  const out: [string, string | number][] = [];
  for (const [key, value] of Object.entries(query)) {
    for (const item of toQueryPairs(value)) {
      out.push([key, item]);
    }
  }
  return out;
}

function fillPath(template: string, params: Record<string, number | string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the UK Parliament Bills API.
 *
 * @example
 * const client = new OrchidClient();
 * const bills = await client.bills({ searchTerm: "education", take: 10 });
 */
export class OrchidClient {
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
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.includes("..") || relative.includes("\\")) {
      throw new Error(`Unsafe request path: ${relative}`);
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of dropEmpty(query)) {
      url.searchParams.append(key, String(value));
    }
    return url;
  }

  /** `GET /api/v1/BillTypes` — list of bill types. */
  billTypes(params: BillTypesParams = {}, options: RequestOptions = {}): Promise<SearchResult<BillType>> {
    return this.request(
      "GET",
      "/api/v1/BillTypes",
      { Category: params.category, Skip: params.skip, Take: params.take },
      options
    );
  }

  /** `GET /api/v1/Bills` — search bills. */
  bills(params: BillsParams = {}, options: RequestOptions = {}): Promise<SearchResult<BillSummary>> {
    return this.request(
      "GET",
      "/api/v1/Bills",
      {
        SearchTerm: params.searchTerm,
        Session: params.session,
        CurrentHouse: params.currentHouse,
        OriginatingHouse: params.originatingHouse,
        MemberId: params.memberId,
        DepartmentId: params.departmentId,
        BillStage: params.billStage,
        BillStagesExcluded: params.billStagesExcluded,
        IsDefeated: params.isDefeated,
        IsWithdrawn: params.isWithdrawn,
        BillType: params.billType,
        SortOrder: params.sortOrder,
        BillIds: params.billIds,
        Skip: params.skip,
        Take: params.take,
      },
      options
    );
  }

  /** `GET /api/v1/Bills/{billId}` — one bill. */
  bill(billId: number, options: RequestOptions = {}): Promise<Bill> {
    return this.request("GET", fillPath("/api/v1/Bills/{billId}", { billId }), {}, options);
  }

  /** `GET /api/v1/Bills/{billId}/NewsArticles` — news articles for a bill. */
  newsArticles(
    billId: number,
    params: PagingParams = {},
    options: RequestOptions = {}
  ): Promise<SearchResult<NewsArticlesSummary>> {
    return this.request(
      "GET",
      fillPath("/api/v1/Bills/{billId}/NewsArticles", { billId }),
      { Skip: params.skip, Take: params.take },
      options
    );
  }

  /** `GET /api/v1/Bills/{billId}/Publications` — publications of a bill. */
  billPublications(billId: number, options: RequestOptions = {}): Promise<BillPublicationList> {
    return this.request("GET", fillPath("/api/v1/Bills/{billId}/Publications", { billId }), {}, options);
  }

  /** `GET /api/v1/Bills/{billId}/Stages` — stages of a bill. */
  billStages(
    billId: number,
    params: PagingParams = {},
    options: RequestOptions = {}
  ): Promise<SearchResult<StageSummary>> {
    return this.request(
      "GET",
      fillPath("/api/v1/Bills/{billId}/Stages", { billId }),
      { Skip: params.skip, Take: params.take },
      options
    );
  }

  /** `GET /api/v1/Bills/{billId}/Stages/{billStageId}` — one bill stage. */
  billStageDetails(billId: number, billStageId: number, options: RequestOptions = {}): Promise<BillStageDetails> {
    return this.request(
      "GET",
      fillPath("/api/v1/Bills/{billId}/Stages/{billStageId}", { billId, billStageId }),
      {},
      options
    );
  }

  /** `GET /api/v1/Bills/{billId}/Stages/{billStageId}/Amendments` — amendments of a stage. */
  amendments(
    billId: number,
    billStageId: number,
    params: AmendmentsParams = {},
    options: RequestOptions = {}
  ): Promise<SearchResult<AmendmentSearchItem>> {
    return this.request(
      "GET",
      fillPath("/api/v1/Bills/{billId}/Stages/{billStageId}/Amendments", { billId, billStageId }),
      {
        SearchTerm: params.searchTerm,
        Decision: params.decision,
        MemberId: params.memberId,
        Skip: params.skip,
        Take: params.take,
      },
      options
    );
  }

  /** `GET /api/v1/Bills/{billId}/Stages/{billStageId}/Amendments/{amendmentId}` — one amendment. */
  amendment(
    billId: number,
    billStageId: number,
    amendmentId: number,
    options: RequestOptions = {}
  ): Promise<AmendmentDetail> {
    return this.request(
      "GET",
      fillPath("/api/v1/Bills/{billId}/Stages/{billStageId}/Amendments/{amendmentId}", {
        billId,
        billStageId,
        amendmentId,
      }),
      {},
      options
    );
  }

  /** `GET /api/v1/Bills/{billId}/Stages/{stageId}/Publications` — stage publications. */
  stagePublications(billId: number, stageId: number, options: RequestOptions = {}): Promise<BillStagePublicationList> {
    return this.request(
      "GET",
      fillPath("/api/v1/Bills/{billId}/Stages/{stageId}/Publications", { billId, stageId }),
      {},
      options
    );
  }

  /** `GET /api/v1/PublicationTypes` — list of publication types. */
  publicationTypes(
    params: PagingParams = {},
    options: RequestOptions = {}
  ): Promise<SearchResult<PublicationType>> {
    return this.request(
      "GET",
      "/api/v1/PublicationTypes",
      { Skip: params.skip, Take: params.take },
      options
    );
  }

  /** `GET /api/v1/Publications/{publicationId}/Documents/{documentId}` — document metadata. */
  publicationDocument(
    publicationId: number,
    documentId: number,
    options: RequestOptions = {}
  ): Promise<PublicationDocument> {
    return this.request(
      "GET",
      fillPath("/api/v1/Publications/{publicationId}/Documents/{documentId}", { publicationId, documentId }),
      {},
      options
    );
  }

  /** `GET /api/v1/Publications/{publicationId}/Documents/{documentId}/Download` — document body. */
  downloadDocument(publicationId: number, documentId: number, options: RequestOptions = {}): Promise<string> {
    return this.request<string>(
      "GET",
      fillPath("/api/v1/Publications/{publicationId}/Documents/{documentId}/Download", {
        publicationId,
        documentId,
      }),
      {},
      options,
      "text"
    );
  }

  /** `GET /api/v1/Rss/Bills/{id}.rss` — RSS feed for one bill. */
  billRss(id: number, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", fillPath("/api/v1/Rss/Bills/{id}.rss", { id }), {}, options, "text");
  }

  /** `GET /api/v1/Rss/allbills.rss` — RSS feed of all bills. */
  allBillsRss(options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/api/v1/Rss/allbills.rss", {}, options, "text");
  }

  /** `GET /api/v1/Rss/privatebills.rss` — RSS feed of private bills. */
  privateBillsRss(options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/api/v1/Rss/privatebills.rss", {}, options, "text");
  }

  /** `GET /api/v1/Rss/publicbills.rss` — RSS feed of public bills. */
  publicBillsRss(options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/api/v1/Rss/publicbills.rss", {}, options, "text");
  }

  /** `GET /api/v1/Sittings` — list of sittings. */
  sittings(params: SittingsParams = {}, options: RequestOptions = {}): Promise<SearchResult<BillStageSitting>> {
    return this.request(
      "GET",
      "/api/v1/Sittings",
      {
        House: params.house,
        DateFrom: params.dateFrom,
        DateTo: params.dateTo,
        Skip: params.skip,
        Take: params.take,
      },
      options
    );
  }

  /** `GET /api/v1/Stages` — list of stage references. */
  stages(params: PagingParams = {}, options: RequestOptions = {}): Promise<SearchResult<StageReference>> {
    return this.request("GET", "/api/v1/Stages", { Skip: params.skip, Take: params.take }, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    parse: "json" | "text" = "json"
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = new Error(`Request failed: ${method} ${path}`);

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
        headers.set("Accept", parse === "json" ? "application/json" : "*/*");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();

        if (response.ok) {
          if (parse === "text") {
            return text as T;
          }
          if (text.length === 0) {
            return undefined as T;
          }
          try {
            return JSON.parse(text) as T;
          } catch {
            throw new ApiError("Malformed JSON response", response.status, text);
          }
        }

        let body: unknown = text;
        try {
          body = text.length === 0 ? undefined : JSON.parse(text);
        } catch {
          body = text;
        }

        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, body);
      } catch (error) {
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status)) {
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

    throw lastError;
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
