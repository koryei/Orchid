/**
 * Zero-dependency TypeScript SDK for the GoDaddy Abuse API
 * (`apisguru-apis-ote-godaddy.com-abuse-1.0.0-openapi`).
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
  { method: "GET", path: "/v1/abuse/tickets", operationId: "getTickets" },
  { method: "POST", path: "/v1/abuse/tickets", operationId: "createTicket" },
  { method: "GET", path: "/v1/abuse/tickets/{ticketId}", operationId: "getTicketInfo" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The categories of abuse accepted by the API. */
export const ABUSE_TYPES = [
  "A_RECORD",
  "CHILD_ABUSE",
  "CONTENT",
  "FRAUD_WIRE",
  "IP_BLOCK",
  "MALWARE",
  "NETWORK_ABUSE",
  "PHISHING",
  "SPAM",
] as const;

/** One abuse category. */
export type AbuseType = (typeof ABUSE_TYPES)[number];

/** Pagination links returned alongside list results. */
export interface Pagination {
  readonly first?: string;
  readonly last?: string;
  readonly next?: string;
  readonly previous?: string;
  readonly total?: number;
}

/** A list of abuse ticket ids originated by the reporter. */
export interface AbuseTicketList {
  readonly pagination?: Pagination;
  readonly ticketIds: readonly string[];
}

/** Full detail of a single abuse ticket. */
export interface AbuseTicket {
  readonly closed: boolean;
  readonly closedAt: string;
  readonly createdAt: string;
  readonly domainIp: string;
  readonly reporter: string;
  readonly source: string;
  readonly target: string;
  readonly ticketId: string;
  readonly type: AbuseType;
}

/** Payload accepted by the ticket creation endpoint. */
export interface AbuseTicketCreate {
  /** Additional information that may assist the abuse investigator. */
  readonly info?: string;
  /** Reporter URL housing additional information. */
  readonly infoUrl?: string;
  /** Whether the reporter believes the abuse is intentional. */
  readonly intentional?: boolean;
  /** Proxy information required to view the abuse being reported. */
  readonly proxy?: string;
  /** The URL or IP where live abuse content is located. */
  readonly source?: string;
  /** The brand/company the abuse is targeting. */
  readonly target?: string;
  /** The type of abuse being reported. */
  readonly type?: AbuseType;
}

/** The primary key of a newly created abuse ticket. */
export interface AbuseTicketId {
  readonly u_number?: string;
}

/** One field-level error detail. */
export interface ErrorField {
  readonly code: string;
  readonly message?: string;
  readonly path: string;
  readonly pathRelated?: string;
}

/** Error envelope returned by the API. */
export interface ErrorBody {
  readonly code: string;
  readonly fields?: readonly ErrorField[];
  readonly message?: string;
  readonly stack?: readonly string[];
}

/** Query filters accepted by {@link OrchidClient.getTickets}. */
export interface TicketQuery {
  /** The type of abuse. */
  type?: AbuseType;
  /** Is this abuse ticket closed? (default false) */
  closed?: boolean;
  /** The domain name or ip address the abuse originated from. */
  sourceDomainOrIp?: string;
  /** The brand/company the abuse is targeting. */
  target?: string;
  /** Earliest ticket creation date (ISO datetime). */
  createdStart?: string;
  /** Latest ticket creation date (ISO datetime). */
  createdEnd?: string;
  /** Number of ticket numbers to return (1-100, default 100). */
  limit?: number;
  /** The earliest result set record number (default 0). */
  offset?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://api.ote-godaddy.com`. */
  baseUrl?: string;
  /** Extra headers merged into every request (e.g. `Authorization`). */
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

const DEFAULT_BASE_URL = "https://api.ote-godaddy.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
    throw new Error("Invalid path parameter");
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error("Invalid control character in path parameter");
  }
  return encodeURIComponent(value);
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
 * Typed client for the GoDaddy Abuse API.
 *
 * @example
 * const client = new OrchidClient({ headers: { Authorization: "sso-key key:secret" } });
 * const tickets = await client.getTickets({ type: "PHISHING", limit: 10 });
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

  /** `GET /v1/abuse/tickets` — list abuse ticket ids matching the filters. */
  async getTickets(
    params: TicketQuery = {},
    options: RequestOptions = {}
  ): Promise<AbuseTicketList> {
    return this.request<AbuseTicketList>(
      "GET",
      "/v1/abuse/tickets",
      {
        type: params.type,
        closed: params.closed,
        sourceDomainOrIp: params.sourceDomainOrIp,
        target: params.target,
        createdStart: params.createdStart,
        createdEnd: params.createdEnd,
        limit: params.limit,
        offset: params.offset,
      },
      options
    );
  }

  /** `POST /v1/abuse/tickets` — create a new abuse ticket. */
  async createTicket(
    body: AbuseTicketCreate,
    options: RequestOptions = {}
  ): Promise<AbuseTicketId> {
    return this.request<AbuseTicketId>("POST", "/v1/abuse/tickets", {}, options, body);
  }

  /** `GET /v1/abuse/tickets/{ticketId}` — detail for a single ticket. */
  async getTicketInfo(ticketId: string, options: RequestOptions = {}): Promise<AbuseTicket> {
    const id = encodePathSegment(ticketId);
    return this.request<AbuseTicket>("GET", `/v1/abuse/tickets/${id}`, {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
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
