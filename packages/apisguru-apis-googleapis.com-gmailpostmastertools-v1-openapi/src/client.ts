/**
 * Zero-dependency TypeScript SDK for the Gmail Postmaster Tools API
 * (`apisguru-apis-googleapis.com-gmailpostmastertools-v1-openapi`).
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
  { method: "GET", path: "/v1/domains", operationId: "gmailpostmastertools.domains.list" },
  { method: "GET", path: "/v1/{name}", operationId: "gmailpostmastertools.domains.trafficStats.get" },
  {
    method: "GET",
    path: "/v1/{parent}/trafficStats",
    operationId: "gmailpostmastertools.domains.trafficStats.list",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A registered domain resource in the Postmaster API. */
export interface Domain {
  readonly name?: string;
  readonly createTime?: string;
  readonly permission?: string;
}

/** Response message for ListDomains. */
export interface ListDomainsResponse {
  readonly domains?: readonly Domain[];
  readonly nextPageToken?: string;
}

/** Metric on a particular delivery error type. */
export interface DeliveryError {
  readonly errorClass?: string;
  readonly errorRatio?: number;
  readonly errorType?: string;
}

/** Feedback loop identifier information. */
export interface FeedbackLoop {
  readonly id?: string;
  readonly spamRatio?: number;
}

/** IP reputation information for a set of IPs in a reputation category. */
export interface IpReputation {
  readonly ipCount?: string;
  readonly reputation?: string;
  readonly sampleIps?: readonly string[];
}

/** Email traffic statistics pertaining to a specific date. */
export interface TrafficStats {
  readonly name?: string;
  readonly deliveryErrors?: readonly DeliveryError[];
  readonly dkimSuccessRatio?: number;
  readonly dmarcSuccessRatio?: number;
  readonly domainReputation?: string;
  readonly inboundEncryptionRatio?: number;
  readonly ipReputations?: readonly IpReputation[];
  readonly outboundEncryptionRatio?: number;
  readonly spammyFeedbackLoops?: readonly FeedbackLoop[];
  readonly spfSuccessRatio?: number;
  readonly userReportedSpamRatio?: number;
  readonly userReportedSpamRatioLowerBound?: number;
  readonly userReportedSpamRatioUpperBound?: number;
}

/** Response message for ListTrafficStats. */
export interface ListTrafficStatsResponse {
  readonly nextPageToken?: string;
  readonly trafficStats?: readonly TrafficStats[];
}

/** Date triple shared by `startDate` and `endDate` query filters. */
export interface DateFilter {
  readonly year?: number;
  readonly month?: number;
  readonly day?: number;
}

/** Query parameters accepted by `domains.list`. */
export interface ListDomainsParams {
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Query parameters accepted by `domains.trafficStats.list`. */
export interface ListTrafficStatsParams {
  readonly startDate?: DateFilter;
  readonly endDate?: DateFilter;
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Constructor options for {@link GmailPostmasterToolsClient}. */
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://gmailpostmastertools.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Encode a resource-name path parameter. Slashes are legal inside Google
 * resource names (`domains/example.com/trafficStats/20160807`), so each
 * segment is validated and encoded individually; traversal is rejected.
 */
function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[\r\n]/.test(raw) || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const segments = raw.split("/");
  const encoded: string[] = [];
  for (const segment of segments) {
    if (segment.length === 0 || segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    if (/%2e|%2f|%5c/i.test(segment)) {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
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

function assignQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
}

function flattenDate(prefix: string, filter: DateFilter | undefined): Record<string, QueryValue> {
  if (!filter) {
    return {};
  }
  return {
    [`${prefix}.year`]: filter.year,
    [`${prefix}.month`]: filter.month,
    [`${prefix}.day`]: filter.day,
  };
}

/**
 * Typed client for the Gmail Postmaster Tools API.
 *
 * @example
 * const client = new GmailPostmasterToolsClient({ headers: { Authorization: "Bearer <token>" } });
 * const domains = await client.listDomains({ pageSize: 10 });
 */
export class GmailPostmasterToolsClient {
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
    query: Record<string, QueryValue> = {}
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
    assignQuery(url, query);
    return url;
  }

  /** `GET /v1/domains` — list domains registered by the client. */
  async listDomains(
    params: ListDomainsParams = {},
    options: RequestOptions = {}
  ): Promise<ListDomainsResponse> {
    return this.request<ListDomainsResponse>("GET", "/v1/domains", {}, {
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    }, options);
  }

  /** `GET /v1/{name}` — traffic statistics for a domain on a specific date. */
  async getTrafficStats(name: string, options: RequestOptions = {}): Promise<TrafficStats> {
    return this.request<TrafficStats>("GET", "/v1/{name}", { name }, {}, options);
  }

  /** `GET /v1/{parent}/trafficStats` — list traffic statistics for all available days. */
  async listTrafficStats(
    parent: string,
    params: ListTrafficStatsParams = {},
    options: RequestOptions = {}
  ): Promise<ListTrafficStatsResponse> {
    return this.request<ListTrafficStatsResponse>("GET", "/v1/{parent}/trafficStats", { parent }, {
      ...flattenDate("startDate", params.startDate),
      ...flattenDate("endDate", params.endDate),
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    }, options);
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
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

/** Convenience factory mirroring `new GmailPostmasterToolsClient(options)`. */
export function createClient(options: ClientOptions = {}): GmailPostmasterToolsClient {
  return new GmailPostmasterToolsClient(options);
}
