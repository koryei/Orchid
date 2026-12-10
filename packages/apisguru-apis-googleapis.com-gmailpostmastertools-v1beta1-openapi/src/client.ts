/**
 * Zero-dependency TypeScript SDK for the Gmail Postmaster Tools API
 * (`apisguru-apis-googleapis.com-gmailpostmastertools-v1beta1-openapi`).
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
  { method: "GET", path: "/v1beta1/domains", operationId: "gmailpostmastertools.domains.list" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "gmailpostmastertools.domains.trafficStats.get" },
  { method: "GET", path: "/v1beta1/{parent}/trafficStats", operationId: "gmailpostmastertools.domains.trafficStats.list" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** User permission for a registered domain. */
export type DomainPermission = "PERMISSION_UNSPECIFIED" | "OWNER" | "READER" | "NONE";

/** Reputation category assigned to a domain or a set of IPs. */
export type ReputationCategory = "REPUTATION_CATEGORY_UNSPECIFIED" | "HIGH" | "MEDIUM" | "LOW" | "BAD";

/** A registered domain resource in the Postmaster API. */
export interface Domain {
  readonly createTime?: string;
  readonly name?: string;
  readonly permission?: DomainPermission;
}

/** Metric on a particular delivery error type. */
export interface DeliveryError {
  readonly errorClass?: "DELIVERY_ERROR_CLASS_UNSPECIFIED" | "PERMANENT_ERROR" | "TEMPORARY_ERROR";
  readonly errorRatio?: number;
  readonly errorType?: string;
}

/** Feedback loop identifier information. */
export interface FeedbackLoop {
  readonly id?: string;
  readonly spamRatio?: number;
}

/** IP reputation information for a set of IPs in a specific reputation category. */
export interface IpReputation {
  readonly ipCount?: string;
  readonly numIps?: string;
  readonly reputation?: ReputationCategory;
  readonly sampleIps?: readonly string[];
}

/** Email traffic statistics pertaining to a specific date. */
export interface TrafficStats {
  readonly deliveryErrors?: readonly DeliveryError[];
  readonly dkimSuccessRatio?: number;
  readonly dmarcSuccessRatio?: number;
  readonly domainReputation?: ReputationCategory;
  readonly inboundEncryptionRatio?: number;
  readonly ipReputations?: readonly IpReputation[];
  readonly name?: string;
  readonly outboundEncryptionRatio?: number;
  readonly spammyFeedbackLoops?: readonly FeedbackLoop[];
  readonly spfSuccessRatio?: number;
  readonly userReportedSpamRatio?: number;
  readonly userReportedSpamRatioLowerBound?: number;
  readonly userReportedSpamRatioUpperBound?: number;
}

/** Response message for `domains.list`. */
export interface ListDomainsResponse {
  readonly domains?: readonly Domain[];
  readonly nextPageToken?: string;
}

/** Response message for `trafficStats.list`. */
export interface ListTrafficStatsResponse {
  readonly nextPageToken?: string;
  readonly trafficStats?: readonly TrafficStats[];
}

/** Google API "date" query triple (`endDate.day` / `endDate.month` / `endDate.year`). */
export interface DateParts {
  readonly day?: number;
  readonly month?: number;
  readonly year?: number;
}

/** Parameters accepted by {@link OrchidClient.listDomains}. */
export interface ListDomainsParams {
  pageSize?: number;
  pageToken?: string;
  alt?: "json" | "media" | "proto";
  fields?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
}

/** Parameters accepted by {@link OrchidClient.getTrafficStats}. */
export interface GetTrafficStatsParams {
  alt?: "json" | "media" | "proto";
  fields?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
}

/** Parameters accepted by {@link OrchidClient.listTrafficStats}. */
export interface ListTrafficStatsParams {
  endDate?: DateParts;
  startDate?: DateParts;
  pageSize?: number;
  pageToken?: string;
  alt?: "json" | "media" | "proto";
  fields?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth 2.0 access token sent as a `Bearer` header. */
  accessToken?: string;
  /** Optional API key sent as the `key` query parameter. */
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

const DEFAULT_BASE_URL = "https://gmailpostmastertools.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathSegment(segment: string): string {
  if (segment.length === 0) {
    throw new Error("Empty path segment");
  }
  if (segment === "." || segment === ".." || segment.includes("/") || segment.includes("\\")) {
    throw new Error(`Illegal path segment: ${segment}`);
  }
  if (/[\r\n]/.test(segment)) {
    throw new Error("Invalid CRLF sequence in path segment");
  }
  return encodeURIComponent(segment);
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

function assignDate(query: Record<string, QueryValue>, prefix: string, parts: DateParts | undefined): void {
  if (!parts) {
    return;
  }
  query[`${prefix}.day`] = parts.day;
  query[`${prefix}.month`] = parts.month;
  query[`${prefix}.year`] = parts.year;
}

/**
 * Typed client for the Gmail Postmaster Tools API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ACCESS_TOKEN });
 * const domains = await client.listDomains({ pageSize: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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

  /** `GET /v1beta1/domains` — list the domains registered by the client. */
  async listDomains(params: ListDomainsParams = {}, options: RequestOptions = {}): Promise<ListDomainsResponse> {
    return this.request<ListDomainsResponse>(
      "GET",
      "/v1beta1/domains",
      {
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        alt: params.alt,
        fields: params.fields,
        prettyPrint: params.prettyPrint,
        quotaUser: params.quotaUser,
      },
      options
    );
  }

  /** `GET /v1beta1/{name}` — traffic statistics for a domain on a specific date. */
  async getTrafficStats(
    name: string,
    params: GetTrafficStatsParams = {},
    options: RequestOptions = {}
  ): Promise<TrafficStats> {
    const path = `/v1beta1/${this.resourcePath(name)}`;
    return this.request<TrafficStats>(
      "GET",
      path,
      {
        alt: params.alt,
        fields: params.fields,
        prettyPrint: params.prettyPrint,
        quotaUser: params.quotaUser,
      },
      options
    );
  }

  /** `GET /v1beta1/{parent}/trafficStats` — list traffic statistics for all available days. */
  async listTrafficStats(
    parent: string,
    params: ListTrafficStatsParams = {},
    options: RequestOptions = {}
  ): Promise<ListTrafficStatsResponse> {
    const query: Record<string, QueryValue> = {
      pageSize: params.pageSize,
      pageToken: params.pageToken,
      alt: params.alt,
      fields: params.fields,
      prettyPrint: params.prettyPrint,
      quotaUser: params.quotaUser,
    };
    assignDate(query, "endDate", params.endDate);
    assignDate(query, "startDate", params.startDate);
    return this.request<ListTrafficStatsResponse>(
      "GET",
      `/v1beta1/${this.resourcePath(parent)}/trafficStats`,
      query,
      options
    );
  }

  /**
   * Normalize a Google resource name (`domains/mymail.mydomain.com/trafficStats/20160807`)
   * into an encoded, traversal-safe relative path, keeping the `domains/` prefix literal.
   */
  private resourcePath(name: string): string {
    const trimmed = name.replace(/^\/+/, "").replace(/\/+$/, "");
    if (trimmed.length === 0) {
      throw new Error("Resource name must not be empty");
    }
    const segments = trimmed.split("/");
    const encoded: string[] = [];
    for (let index = 0; index < segments.length; index += 1) {
      const segment = segments[index] ?? "";
      if (index === 0 && segment === "domains") {
        encoded.push("domains");
        continue;
      }
      encoded.push(sanitizePathSegment(segment));
    }
    return encoded.join("/");
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const fullQuery: Record<string, QueryValue> = { ...query };
    if (fullQuery.key === undefined && this.apiKey !== undefined) {
      fullQuery.key = this.apiKey;
    }
    const url = this.buildUrl(path, fullQuery);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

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
