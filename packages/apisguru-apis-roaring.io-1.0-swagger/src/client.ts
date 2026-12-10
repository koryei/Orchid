/**
 * Zero-dependency TypeScript SDK for the Roaring Company API
 * (`apisguru-apis-roaring.io-1.0-swagger`).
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
  { method: "GET", path: "/company-board-members", operationId: "get_company_board_members" },
  { method: "POST", path: "/company-board-members", operationId: "post_company_board_members" },
  { method: "GET", path: "/company-credit-decision", operationId: "get_company_credit_decision" },
  { method: "GET", path: "/company-economy-overview", operationId: "get_company_economy_overview" },
  { method: "POST", path: "/company-economy-overview", operationId: "post_company_economy_overview" },
  { method: "POST", path: "/company-event", operationId: "post_company_event" },
  { method: "GET", path: "/company-overview", operationId: "get_company_overview" },
  { method: "POST", path: "/company-overview", operationId: "post_company_overview" },
  { method: "GET", path: "/company-signatory", operationId: "get_company_signatory" },
  { method: "POST", path: "/company-signatory", operationId: "post_company_signatory" },
  { method: "GET", path: "/company-simple-search", operationId: "get_company_simple_search" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** One failure entry of a company lookup. */
export interface CompanyRejection {
  readonly causeOfReject?: string;
  readonly rejectComment?: string;
  readonly rejectText?: string;
}

/** Metadata about how many company ids matched. */
export interface ResponseInfo {
  readonly hitCount?: number;
  readonly noMatchIds?: readonly string[];
  readonly requestCount?: number;
}

/** One board member of a company. */
export interface BoardMember {
  readonly boardMemberCompanyId?: string;
  readonly firstName?: string;
  readonly fromDate?: string;
  readonly fullName?: string;
  readonly givenName?: string;
  readonly middleName?: string;
  readonly personalNumber?: string;
  readonly roleCode?: string;
  readonly roleName?: string;
  readonly surName?: string;
  readonly toDate?: string;
}

/** Board members of one company. */
export interface CompanyBoardMembersResult {
  readonly boardMembers?: readonly BoardMember[];
  readonly changeDate?: string;
  readonly companyId?: string;
}

/** Multi-company board member lookup response. */
export interface CompanyBoardMembersMulti {
  readonly companies?: readonly CompanyBoardMembersResult[];
  readonly responseInfo?: ResponseInfo;
}

/** Credit decision for one company. */
export interface CompanyCreditDecisionResult {
  readonly address?: string;
  readonly companyId?: string;
  readonly rejections?: CompanyRejection;
  readonly statusCode?: string;
  readonly statusText?: string;
  readonly town?: string;
  readonly zipCode?: string;
}

/** Economy overview of one company. */
export interface CompanyEconomyOverviewResult {
  readonly bsCashAndBankBalances?: string;
  readonly bsShareCapital?: string;
  readonly bsTotalAssets?: string;
  readonly bsTotalEquity?: string;
  readonly changeDate?: string;
  readonly companyId?: string;
  readonly kpiNetMarginPercent?: string;
  readonly kpiQuickRatioPercent?: string;
  readonly kpiSolidityPercent?: string;
  readonly nbrOfEmployees?: string;
  readonly nbrOfEmployeesInterval?: string;
  readonly nbrOfEmployeesOfficeInterval?: string;
  readonly netTurnover?: string;
  readonly plNetIncome?: string;
  readonly plOperatingProfit?: string;
  readonly plProfitLossAfterFinItems?: string;
  readonly turnoverInterval?: string;
  readonly turnoverPerEmployee?: string;
}

/** Multi-company economy overview response. */
export interface CompanyEconomyOverviewMulti {
  readonly companies?: readonly CompanyEconomyOverviewResult[];
  readonly responseInfo?: ResponseInfo;
}

/** One event request entry. */
export interface CompanyEventRequest {
  readonly companyId?: string;
  readonly date?: string;
}

/** Request body of `POST /company-event`. */
export interface CompanyEventRequestBody {
  readonly requests?: readonly CompanyEventRequest[];
}

/** One company event. */
export interface CompanyEventEntry {
  readonly changeDate?: string;
  readonly code?: string;
  readonly companyId?: string;
  readonly dataSet?: readonly string[];
}

/** Event lookup response. */
export interface CompanyEventResult {
  readonly responses?: readonly CompanyEventEntry[];
}

/** Overview of one company. */
export interface CompanyOverviewResult {
  readonly address?: string;
  readonly changeDate?: string;
  readonly coAddress?: string;
  readonly commune?: string;
  readonly companyHolder?: string;
  readonly companyId?: string;
  readonly companyName?: string;
  readonly companyRegistrationDate?: string;
  readonly county?: string;
  readonly email?: string;
  readonly employerContributionReg?: string;
  readonly faxNumber?: string;
  readonly industryCode?: string;
  readonly industryText?: string;
  readonly legalGroupCode?: string;
  readonly legalGroupText?: string;
  readonly numberCompanyUnits?: number;
  readonly numberEmployees?: string;
  readonly phoneNumber?: string;
  readonly preliminaryTaxReg?: string;
  readonly severalCompanyName?: boolean;
  readonly statusCode?: string;
  readonly statusDateFrom?: string;
  readonly statusTextDetailed?: string;
  readonly statusTextHigh?: string;
  readonly topDirectorFunction?: string;
  readonly topDirectorName?: string;
  readonly town?: string;
  readonly vatReg?: string;
  readonly vepChangedDate?: string;
  readonly visitAddress?: string;
  readonly visitCommune?: string;
  readonly visitCounty?: string;
  readonly visitStreet?: string;
  readonly visitStreetNumber?: string;
  readonly visitStreetUnit?: string;
  readonly visitTown?: string;
  readonly visitZipCode?: string;
  readonly webAddress?: string;
  readonly zipCode?: string;
}

/** Multi-company overview response. */
export interface CompanyOverviewMulti {
  readonly companies?: readonly CompanyOverviewResult[];
  readonly responseInfo?: ResponseInfo;
}

/** Signatory of one company. */
export interface CompanySignatoryResult {
  readonly changeDate?: string;
  readonly companyId?: string;
  readonly companySignatory?: string;
}

/** Multi-company signatory response. */
export interface CompanySignatoryMulti {
  readonly companies?: readonly CompanySignatoryResult[];
  readonly responseInfo?: ResponseInfo;
}

/** Request body with company identifiers to look up. */
export interface CompanyLookupRequestBody {
  readonly companyIds?: readonly string[];
}

/** Simple search hit: the endpoint declares an empty 200 response. */
export type SimpleSearchResult = Record<string, unknown>;

/** Error payload returned for 400/404/500 responses. */
export interface ApiErrorBody {
  readonly error?: string;
  readonly message?: string;
}

/** Constructor options for {@link CompanyClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://api.roaring.io/company/1.0";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const COUNTRY_CODE_PATTERN = /^[A-Za-z]{2}$/;
const COMPANY_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizeCountryCode(countryCode: string): string {
  if (!COUNTRY_CODE_PATTERN.test(countryCode)) {
    throw new Error(`Invalid country code: ${countryCode}`);
  }
  return countryCode.toUpperCase();
}

function sanitizeCompanyId(companyId: string): string {
  if (!COMPANY_ID_PATTERN.test(companyId)) {
    throw new Error(`Invalid company id: ${companyId}`);
  }
  return companyId;
}

function sanitizeText(value: string, field: string): string {
  if (value.trim().length === 0) {
    throw new Error(`${field} must not be empty`);
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, allowText: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok && !allowText) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    if (ok) {
      return text;
    }
    throw new ApiError("Malformed JSON error response", 500, text);
  }
}

/**
 * Typed client for the Roaring Company API.
 *
 * @example
 * const client = new CompanyClient({ accessToken: process.env.ROARING_TOKEN });
 * const overview = await client.getCompanyOverview({ countryCode: "SE", companyId: "5560123456" });
 */
export class CompanyClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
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
      return encodeURIComponent(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /company-board-members` — board members of a single company. */
  async getCompanyBoardMembers(
    params: { countryCode: string; companyId: string },
    options: RequestOptions = {}
  ): Promise<CompanyBoardMembersResult> {
    return this.request<CompanyBoardMembersResult>(
      "GET",
      "/company-board-members",
      {
        countryCode: sanitizeCountryCode(params.countryCode),
        companyId: sanitizeCompanyId(params.companyId),
      },
      undefined,
      undefined,
      false,
      options
    );
  }

  /** `POST /company-board-members` — board members of many companies at once. */
  async postCompanyBoardMembers(
    body: CompanyLookupRequestBody,
    params: { countryCode: string },
    options: RequestOptions = {}
  ): Promise<CompanyBoardMembersMulti> {
    return this.request<CompanyBoardMembersMulti>(
      "POST",
      "/company-board-members",
      { countryCode: sanitizeCountryCode(params.countryCode) },
      undefined,
      this.lookupBody(body),
      false,
      options
    );
  }

  /** `GET /company-credit-decision` — credit decision for a company. */
  async getCompanyCreditDecision(
    params: { countryCode: string; companyId: string; template: string },
    options: RequestOptions = {}
  ): Promise<CompanyCreditDecisionResult> {
    return this.request<CompanyCreditDecisionResult>(
      "GET",
      "/company-credit-decision",
      {
        countryCode: sanitizeCountryCode(params.countryCode),
        companyId: sanitizeCompanyId(params.companyId),
        template: sanitizeText(params.template, "template"),
      },
      undefined,
      undefined,
      false,
      options
    );
  }

  /** `GET /company-economy-overview` — economy overview of a single company. */
  async getCompanyEconomyOverview(
    params: { countryCode: string; companyId: string },
    options: RequestOptions = {}
  ): Promise<CompanyEconomyOverviewResult> {
    return this.request<CompanyEconomyOverviewResult>(
      "GET",
      "/company-economy-overview",
      {
        countryCode: sanitizeCountryCode(params.countryCode),
        companyId: sanitizeCompanyId(params.companyId),
      },
      undefined,
      undefined,
      false,
      options
    );
  }

  /** `POST /company-economy-overview` — economy overview of many companies. */
  async postCompanyEconomyOverview(
    body: CompanyLookupRequestBody,
    params: { countryCode: string },
    options: RequestOptions = {}
  ): Promise<CompanyEconomyOverviewMulti> {
    return this.request<CompanyEconomyOverviewMulti>(
      "POST",
      "/company-economy-overview",
      { countryCode: sanitizeCountryCode(params.countryCode) },
      undefined,
      this.lookupBody(body),
      false,
      options
    );
  }

  /** `POST /company-event` — company events since a given date. */
  async postCompanyEvent(
    body: CompanyEventRequestBody,
    params: { countryCode: string },
    options: RequestOptions = {}
  ): Promise<CompanyEventResult> {
    const requests = body.requests ?? [];
    for (const entry of requests) {
      if (entry.companyId !== undefined) {
        sanitizeCompanyId(entry.companyId);
      }
    }
    const payload: CompanyEventRequestBody = { requests };
    return this.request<CompanyEventResult>(
      "POST",
      "/company-event",
      { countryCode: sanitizeCountryCode(params.countryCode) },
      undefined,
      payload,
      false,
      options
    );
  }

  /** `GET /company-overview` — overview of a single company. */
  async getCompanyOverview(
    params: { countryCode: string; companyId: string },
    options: RequestOptions = {}
  ): Promise<CompanyOverviewResult> {
    return this.request<CompanyOverviewResult>(
      "GET",
      "/company-overview",
      {
        countryCode: sanitizeCountryCode(params.countryCode),
        companyId: sanitizeCompanyId(params.companyId),
      },
      undefined,
      undefined,
      false,
      options
    );
  }

  /** `POST /company-overview` — overview of many companies. */
  async postCompanyOverview(
    body: CompanyLookupRequestBody,
    params: { countryCode: string },
    options: RequestOptions = {}
  ): Promise<CompanyOverviewMulti> {
    return this.request<CompanyOverviewMulti>(
      "POST",
      "/company-overview",
      { countryCode: sanitizeCountryCode(params.countryCode) },
      undefined,
      this.lookupBody(body),
      false,
      options
    );
  }

  /** `GET /company-signatory` — signatory of a single company. */
  async getCompanySignatory(
    params: { countryCode: string; companyId: string },
    options: RequestOptions = {}
  ): Promise<CompanySignatoryResult> {
    return this.request<CompanySignatoryResult>(
      "GET",
      "/company-signatory",
      {
        countryCode: sanitizeCountryCode(params.countryCode),
        companyId: sanitizeCompanyId(params.companyId),
      },
      undefined,
      undefined,
      false,
      options
    );
  }

  /** `POST /company-signatory` — signatory of many companies. */
  async postCompanySignatory(
    body: CompanyLookupRequestBody,
    params: { countryCode: string },
    options: RequestOptions = {}
  ): Promise<CompanySignatoryMulti> {
    return this.request<CompanySignatoryMulti>(
      "POST",
      "/company-signatory",
      { countryCode: sanitizeCountryCode(params.countryCode) },
      undefined,
      this.lookupBody(body),
      false,
      options
    );
  }

  /** `GET /company-simple-search` — search companies by name and/or town. */
  async getCompanySimpleSearch(
    params: { countryCode: string; companyName?: string; town?: string },
    options: RequestOptions = {}
  ): Promise<SimpleSearchResult> {
    return this.request<SimpleSearchResult>(
      "GET",
      "/company-simple-search",
      { countryCode: sanitizeCountryCode(params.countryCode) },
      { companyName: params.companyName, town: params.town },
      undefined,
      true,
      options
    );
  }

  private lookupBody(body: CompanyLookupRequestBody): CompanyLookupRequestBody {
    const companyIds = body.companyIds ?? [];
    if (companyIds.length === 0) {
      throw new Error("A lookup needs at least one company id");
    }
    return { companyIds: companyIds.map((id) => sanitizeCompanyId(id)) };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    extraQuery: Record<string, QueryValue> | undefined,
    body: unknown,
    allowText: boolean,
    options: RequestOptions
  ): Promise<T> {
    const mergedQuery: Record<string, QueryValue> = { ...query, ...(extraQuery ?? {}) };
    const url = this.buildUrl(path, {}, mergedQuery);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, allowText);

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

/** Convenience factory mirroring `new CompanyClient(options)`. */
export function createClient(options: ClientOptions = {}): CompanyClient {
  return new CompanyClient(options);
}
