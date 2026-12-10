/**
 * Zero-dependency TypeScript SDK for the LetMC V3 reporting API
 * (`apisguru-apis-letmc.com-reporting-v3-reporting-swagger`).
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
  {
    method: "GET",
    path: "/v3/reporting/{shortName}/mortgagesbycreateddate",
    operationId: "ReportingController_MortgagesByCreatedDate",
  },
  {
    method: "GET",
    path: "/v3/reporting/{shortName}/mortgagesbyupdateddate",
    operationId: "ReportingController_MortgagesByUpdatedDate",
  },
  {
    method: "GET",
    path: "/v3/reporting/{shortName}/repossesionsbycreateddate",
    operationId: "ReportingController_RepossessionsByCreatedDate",
  },
  {
    method: "GET",
    path: "/v3/reporting/{shortName}/repossesionsbyupdateddate",
    operationId: "ReportingController_RepossessionsByUpdatedDate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Mortgage type discriminator from the OpenAPI schema. */
export type MortgageType =
  | "InterestOnlyFixedRate"
  | "InterestOnlySVR"
  | "InterestOnlyDiscountMortgage"
  | "InterestOnlyTracker"
  | "InterestOnlyCapped"
  | "InterestOnlyOffset"
  | "CapitalRepaymentFixedRate"
  | "CapitalRepaymentSVR"
  | "CapitalRepaymentDiscountMortgage"
  | "CapitalRepaymentTracker"
  | "CapitalRepaymentCapped"
  | "CapitalRepaymentOffset";

/** Represents a mortgage on a property. */
export interface PropertyMortgage {
  Amount?: number;
  BorrowersAccountName?: string;
  CreatedAt?: string;
  DisplayType?: string;
  ExtraNotes?: string;
  From?: string;
  IntrestRate?: number;
  MarketValue?: number;
  MonthlyPayment?: number;
  MortgageAccountNumber?: string;
  MortgageProvider?: string;
  PropertyOwnableID?: string;
  SalesInstructionID?: string;
  Type?: MortgageType;
  ValuationDate?: string;
}

/** Paged mortgage results. */
export interface PropertyMortgageResults {
  Count?: number;
  Data?: PropertyMortgage[];
}

/** Tenure discriminator from the OpenAPI schema. */
export type Tenure =
  | "Freehold"
  | "Leasehold"
  | "Commonhold"
  | "ShareOfFreehold"
  | "FlyingFreehold"
  | "ShareTransfer"
  | "Unknown";

/** Receivership case status. */
export type CaseStatus = "Opened" | "Litigation" | "Closed";

/** Helper model with the details of a receivership case. */
export interface ReceivershipCaseDetails {
  AppointmentDate?: string;
  ClosedDate?: string;
  ClosedReason?: "PropertySold" | "HandedBackToBorrower" | "AppointmentIssues" | "LenderSeekingPossession" | "Other";
  CreatedAt?: string;
  DisplayFirstReceiver?: string;
  DisplayFreeholdBlockManager?: string;
  DisplaySecondReceiver?: string;
  DisplayValidatingSolicitor?: string;
  ExtraNotes?: string;
  FirstReceiverID?: string;
  FreeholdBlockManagerID?: string;
  PassedToLenderDate?: string;
  PropertyOwnableID?: string;
  SecondReceiverID?: string;
  Status?: CaseStatus;
  Tenure?: Tenure;
  ValidatingSolicitorID?: string;
  ValuationDate?: string;
}

/** Helper model describing an exit strategy. */
export interface ReceivershipExitStrategy {
  Compiled?: string;
  CompiledByID?: string;
  DisplayCompiledByID?: string;
  ExtraNotes?: string;
  LenderResponse?:
    | "AgreeLet"
    | "AgreeSell"
    | "AgreeDisposalRec"
    | "AgreeOther"
    | "DisagreeLet"
    | "DisagreeSell"
    | "DisagreeDisposalRec"
    | "DisagreeOther";
  LenderResponseDate?: string;
  LockChanged?: string;
  MortgageArrears?: number;
  MortgageBalance?: number;
  MortgageCMI?: number;
  Recommendation?: "Let" | "Sell" | "DisposalRec" | "PendingExit" | "Other";
  ReviewDate?: string;
  SentToLender?: string;
}

/** Helper model describing litigation on a receivership case. */
export interface ReceivershipLitigation {
  ClosedLitigationDate?: string;
  ClosedLitigationReason?: "PossessionObtained" | "TenantVacated" | "LitigationCancelled" | "Other";
  CompiledBySolicitorID?: string;
  DisplayCompiledBySolicitor?: string;
  EvictionDate?: string;
  EvictionOutcome?: "EvictionComplete" | "EvictionCancelled" | "Other";
  ExtraNotes?: string;
  HearingDate?: string;
  HearingOutcome?: string;
  LitigationType?: string;
  NoticeExpiryDate?: string;
  NoticeServedDate?: string;
  ProceedingsIssuedDate?: string;
}

/** Represents a receivership case. */
export interface ReceivershipCase {
  CaseDetails?: ReceivershipCaseDetails;
  ExitStrategy?: ReceivershipExitStrategy[];
  Litigation?: ReceivershipLitigation[];
}

/** Paged receivership case results. */
export interface ReceivershipCaseResults {
  Count?: number;
  Data?: ReceivershipCase[];
}

/** Path parameters shared by every reporting operation. */
export interface ReportingPathParams {
  /** The unique client short-name. */
  shortName: string;
}

/** Query parameters shared by every reporting operation. */
export interface ReportingQueryParams {
  /** The unique ID of the Branch. */
  branchID: string;
  /** The date to search from (ISO-8601 date-time). */
  startDate: string;
  /** The index of the first item to return. */
  offset: number;
  /** The maximum number of items to return (up to 1000 per request). */
  count: number;
}

/** Parameters accepted by every paged reporting operation. */
export interface ReportingParams extends ReportingPathParams, ReportingQueryParams {}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent in the `ApiKey` header. */
  apiKey?: string;
  /** Optional basic-auth credentials sent as `Authorization: Basic ...`. */
  basicAuth?: { username: string; password: string };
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

const DEFAULT_BASE_URL = "https://live-api.letmc.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeBase64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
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

function buildQuery(params: ReportingQueryParams): Record<string, QueryValue> {
  return {
    branchID: params.branchID,
    startDate: params.startDate,
    offset: params.offset,
    count: params.count,
  };
}

/**
 * Typed client for the LetMC V3 reporting API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const mortgages = await client.mortgagesByCreatedDate({
 *   shortName: "acme",
 *   branchID: "1",
 *   startDate: "2024-01-01T00:00:00Z",
 *   offset: 0,
 *   count: 50,
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly basicAuth: { username: string; password: string } | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.basicAuth = options.basicAuth;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v3/reporting/{shortName}/mortgagesbycreateddate` — mortgages created from a date. */
  mortgagesByCreatedDate(
    params: ReportingParams,
    options: RequestOptions = {}
  ): Promise<PropertyMortgageResults> {
    return this.request<PropertyMortgageResults>(
      "GET",
      this.reportingPath(params.shortName, "mortgagesbycreateddate"),
      buildQuery(params),
      options
    );
  }

  /** `GET /v3/reporting/{shortName}/mortgagesbyupdateddate` — mortgages updated from a date. */
  mortgagesByUpdatedDate(
    params: ReportingParams,
    options: RequestOptions = {}
  ): Promise<PropertyMortgageResults> {
    return this.request<PropertyMortgageResults>(
      "GET",
      this.reportingPath(params.shortName, "mortgagesbyupdateddate"),
      buildQuery(params),
      options
    );
  }

  /** `GET /v3/reporting/{shortName}/repossesionsbycreateddate` — repossessions created from a date. */
  repossessionsByCreatedDate(
    params: ReportingParams,
    options: RequestOptions = {}
  ): Promise<ReceivershipCaseResults> {
    return this.request<ReceivershipCaseResults>(
      "GET",
      this.reportingPath(params.shortName, "repossesionsbycreateddate"),
      buildQuery(params),
      options
    );
  }

  /** `GET /v3/reporting/{shortName}/repossesionsbyupdateddate` — repossessions updated from a date. */
  repossessionsByUpdatedDate(
    params: ReportingParams,
    options: RequestOptions = {}
  ): Promise<ReceivershipCaseResults> {
    return this.request<ReceivershipCaseResults>(
      "GET",
      this.reportingPath(params.shortName, "repossesionsbyupdateddate"),
      buildQuery(params),
      options
    );
  }

  private reportingPath(shortName: string, operation: string): string {
    return `/v3/reporting/${encodeURIComponent(shortName)}/${operation}`;
  }

  private buildHeaders(): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.apiKey !== undefined) {
      headers.set("ApiKey", sanitizeHeaderValue(this.apiKey));
    }
    if (this.basicAuth !== undefined) {
      const token = encodeBase64(`${this.basicAuth.username}:${this.basicAuth.password}`);
      headers.set("Authorization", sanitizeHeaderValue(`Basic ${token}`));
    }
    headers.set("Accept", "application/json");
    return headers;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const headers = this.buildHeaders();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
