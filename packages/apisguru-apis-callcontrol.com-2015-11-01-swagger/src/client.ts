/**
 * Zero-dependency TypeScript SDK for the Call Control API
 * (`apisguru-apis-callcontrol.com-2015-11-01-swagger`).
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
  { method: "GET", path: "/api/2015-11-01/Complaints/{phoneNumber}", operationId: "Complaints_Complaints" },
  {
    method: "GET",
    path: "/api/2015-11-01/Enterprise/GetUser/{phoneNumber}",
    operationId: "EnterpriseApi_GetUser",
  },
  {
    method: "GET",
    path: "/api/2015-11-01/Enterprise/ShouldBlock/{phoneNumber}/{userPhoneNumber}",
    operationId: "EnterpriseApi_ShouldBlock",
  },
  { method: "POST", path: "/api/2015-11-01/Enterprise/UpsertUser", operationId: "EnterpriseApi_UpsertUser" },
  { method: "POST", path: "/api/2015-11-01/Report", operationId: "Reputation_Report" },
  { method: "GET", path: "/api/2015-11-01/Reputation/{phoneNumber}", operationId: "Reputation_Reputation" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Call-block decision returned by `GET /Enterprise/ShouldBlock`. */
export type BlockBehavior = "allow" | "voiceMail" | "block";

/** Category of a reported call. */
export type CallerType =
  | "Unknown"
  | "Telemarketing"
  | "Collection_Agency"
  | "Political"
  | "Surveyor"
  | "Prank_Call"
  | "Fund_Raiser"
  | "Other_Commercial"
  | "Scam"
  | "VOIP"
  | "Business"
  | "Reminder_Notification_Call"
  | "Junk_Fax"
  | "Fax_Machine"
  | "Spam_Text"
  | "RoboCall"
  | "NotSpam"
  | "Callback";

/** Day of week used by quiet-hour rules. */
export type DayOfWeek =
  | "Sunday"
  | "Monday"
  | "Tuesday"
  | "Wednesday"
  | "Thursday"
  | "Friday"
  | "Saturday";

/** Quiet hours window for an enterprise user. */
export interface QuietHour {
  DayOfWeekList?: DayOfWeek[];
  DurationMin?: number;
  StartHourLocal?: number;
  StartMinLocal?: number;
  TimeZoneName?: string;
}

/** Enterprise user record. */
export interface CallControlUser {
  Age?: number;
  BlackList?: string[];
  BlockBehavior?: BlockBehavior;
  BreakThroughQhWithMultipleCalls?: boolean;
  Email?: string;
  FirstName?: string;
  Gender?: string;
  LastName?: string;
  MiddleName?: string;
  PhoneNumbeRegion?: string;
  PhoneNumber?: string;
  QuietHourList?: QuietHour[];
  Salutation?: string;
  Suffix?: string;
  UseCommunityBlacklist?: boolean;
  WhiteList?: string[];
  WhiteListBreaksQh?: boolean;
}

/** Call report submitted to `POST /Report`. */
export interface CallReport {
  CallTime?: string;
  CallerType?: CallerType;
  Comment?: string;
  IpAddress?: string;
  Latitude?: number;
  Longitude?: number;
  PhoneNumber?: string;
  ReportedCallerId?: string;
  ReportedCallerName?: string;
  Reporter?: string;
  UnwantedCall?: boolean;
}

/** Government do-not-call complaint summary. */
export interface Complaints {
  ComplaintsByEntity?: Record<string, number>;
  LastComplaintDate?: string;
  ReportedCallerName?: string;
  Tags?: string[];
  TotalNumberOfComplaints?: number;
}

/** Reputation information for a phone number. */
export interface Reputation {
  CallType?: string;
  Confidence?: number;
  IsSpam?: boolean;
  LastComplaintDate?: string;
  ReportedCallerName?: string;
  Tags?: string[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent in the `apiKey` header. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://api.callcontrol.com";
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

/** Fill `{name}` placeholders of an OpenAPI path template. */
function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match: string, name: string): string => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Call Control API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: "demo" });
 * const reputation = await client.getReputation("18008472911");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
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

  /** `GET /api/2015-11-01/Complaints/{phoneNumber}` */
  getComplaints(phoneNumber: string, options: RequestOptions = {}): Promise<Complaints> {
    return this.request<Complaints>(
      "GET",
      fillPath("/api/2015-11-01/Complaints/{phoneNumber}", { phoneNumber }),
      undefined,
      options
    );
  }

  /** `GET /api/2015-11-01/Enterprise/GetUser/{phoneNumber}` */
  getUser(phoneNumber: string, options: RequestOptions = {}): Promise<CallControlUser> {
    return this.request<CallControlUser>(
      "GET",
      fillPath("/api/2015-11-01/Enterprise/GetUser/{phoneNumber}", { phoneNumber }),
      undefined,
      options
    );
  }

  /** `GET /api/2015-11-01/Enterprise/ShouldBlock/{phoneNumber}/{userPhoneNumber}` */
  shouldBlock(phoneNumber: string, userPhoneNumber: string, options: RequestOptions = {}): Promise<BlockBehavior> {
    return this.request<BlockBehavior>(
      "GET",
      fillPath("/api/2015-11-01/Enterprise/ShouldBlock/{phoneNumber}/{userPhoneNumber}", {
        phoneNumber,
        userPhoneNumber,
      }),
      undefined,
      options
    );
  }

  /** `POST /api/2015-11-01/Enterprise/UpsertUser` */
  upsertUser(user: CallControlUser, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "POST",
      "/api/2015-11-01/Enterprise/UpsertUser",
      user,
      options
    );
  }

  /** `POST /api/2015-11-01/Report` */
  reportCall(report: CallReport, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("POST", "/api/2015-11-01/Report", report, options);
  }

  /** `GET /api/2015-11-01/Reputation/{phoneNumber}` */
  getReputation(phoneNumber: string, options: RequestOptions = {}): Promise<Reputation> {
    return this.request<Reputation>(
      "GET",
      fillPath("/api/2015-11-01/Reputation/{phoneNumber}", { phoneNumber }),
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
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
        if (this.apiKey !== undefined && this.apiKey.length > 0) {
          headers.set("apiKey", sanitizeHeaderValue(this.apiKey));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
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
