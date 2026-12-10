/**
 * Zero-dependency TypeScript SDK for the UK Parliament Commons Votes API
 * (`apisguru-apis-parliament.uk-commonsvotes-v1-swagger`).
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
    path: "/data/division/{divisionId}.{format}",
    operationId: "Divisions_GetDivisionById",
  },
  {
    method: "GET",
    path: "/data/divisions.{format}/groupedbyparty",
    operationId: "Divisions_GetDivisionsGroupsByParty",
  },
  {
    method: "GET",
    path: "/data/divisions.{format}/membervoting",
    operationId: "Divisions_GetVotingRecordsForMember",
  },
  {
    method: "GET",
    path: "/data/divisions.{format}/search",
    operationId: "Divisions_SearchDivisions",
  },
  {
    method: "GET",
    path: "/data/divisions.{format}/searchTotalResults",
    operationId: "Divisions_SearchTotalResults",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into an endpoint template. */
export type PathParams = Readonly<Record<string, string | number>>;

/** A member recorded in a division (voter or teller). */
export interface RecordedMember {
  readonly ListAs?: string;
  readonly MemberFrom?: string;
  readonly MemberId?: number;
  readonly Name?: string;
  readonly Party?: string;
  readonly PartyAbbreviation?: string;
  readonly PartyColour?: string;
  readonly ProxyName?: string;
  readonly SubParty?: string;
}

/** A published division with its tallies and recorded members. */
export interface PublishedDivision {
  readonly AyeCount?: number;
  readonly AyeTellers?: readonly RecordedMember[];
  readonly Ayes?: readonly RecordedMember[];
  readonly Date?: string;
  readonly DivisionId?: number;
  readonly DoubleMajorityAyeCount?: number;
  readonly DoubleMajorityNoCount?: number;
  readonly EVELCountry?: string;
  readonly EVELType?: string;
  readonly FriendlyDescription?: string;
  readonly FriendlyTitle?: string;
  readonly IsDeferred?: boolean;
  readonly NoCount?: number;
  readonly NoTellers?: readonly RecordedMember[];
  readonly NoVoteRecorded?: readonly RecordedMember[];
  readonly Noes?: readonly RecordedMember[];
  readonly Number?: number;
  readonly PublicationUpdated?: string;
  readonly RemoteVotingEnd?: string;
  readonly RemoteVotingStart?: string;
  readonly Title?: string;
}

/** Vote counts for one party. */
export interface PartyVoteResult {
  readonly PartyName?: string;
  readonly VoteCount?: number;
}

/** A division result grouped by party. */
export interface DivisionGroupedByParty {
  readonly AyeCount?: number;
  readonly Ayes?: readonly PartyVoteResult[];
  readonly Date?: string;
  readonly DivisionId?: number;
  readonly NoCount?: number;
  readonly Noes?: readonly PartyVoteResult[];
  readonly Number?: number;
  readonly Title?: string;
}

/** One voting record of a member within a division. */
export interface MemberVotingRecord {
  readonly MemberId?: number;
  readonly MemberVotedAye?: boolean;
  readonly MemberWasTeller?: boolean;
  readonly PublishedDivision?: PublishedDivision;
}

/** Query parameters shared by the division search endpoints. */
export interface QueryParameters {
  readonly divisionNumber?: number;
  readonly endDate?: string;
  readonly includeWhenMemberWasTeller?: boolean;
  readonly memberId?: number;
  readonly searchTerm?: string;
  readonly startDate?: string;
}

/** Query parameters of the search and total-results endpoints. */
export interface SearchQueryParameters extends QueryParameters {
  readonly skip?: number;
  readonly take?: number;
}

/** Query parameters of the member voting records endpoint. */
export interface MemberSearchQueryParameters extends SearchQueryParameters {
  readonly memberId: number;
}

/** Response `format` path segment: `json` or `xml`. */
export type ResponseFormat = "json" | "xml";

/** Per-call options shared by every SDK method. */
export interface Call<Body = unknown> {
  readonly path?: PathParams;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: Body;
  readonly form?: Readonly<Record<string, QueryValue>>;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
  readonly raw?: boolean;
}

/** Constructor options for {@link CommonsVotesClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

const DEFAULT_BASE_URL = "https://commonsvotes-api.parliament.uk";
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

function encodeSegment(key: string, params: PathParams): string {
  const value = params[key];
  if (value === undefined) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return String(value)
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}

/** Substitute `{name}` placeholders of an endpoint template, keeping `/` separators. */
export function fillPath(template: string, params: PathParams = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) =>
    encodeSegment(key, params)
  );
}

function parseBody(text: string, ok: boolean, raw: boolean): unknown {
  if (raw || text.length === 0) {
    return text;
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

function queryRecord(source: Readonly<Record<string, QueryValue>>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(source)) {
    if (value !== undefined) {
      out[`queryParameters.${key}`] = value;
    }
  }
  return out;
}

/**
 * Typed client for the UK Parliament Commons Votes API.
 *
 * @example
 * const client = new CommonsVotesClient();
 * const division = await client.getDivisionById({ divisionId: 1234, format: "json" });
 */
export class CommonsVotesClient {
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
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /data/division/{divisionId}.{format}` - single Division which has the specified Id. */
  async getDivisionById(options: {
    readonly divisionId: number;
    readonly format: ResponseFormat;
    readonly signal?: AbortSignal;
  }): Promise<PublishedDivision> {
    return this.request<PublishedDivision>("GET", "/data/division/{divisionId}.{format}", {
      path: { divisionId: options.divisionId, format: options.format },
      signal: options.signal,
    });
  }

  /** `GET /data/divisions.{format}/groupedbyparty` - results grouped by parties. */
  async getDivisionsGroupsByParty(options: {
    readonly format: ResponseFormat;
    readonly queryParameters?: QueryParameters;
    readonly signal?: AbortSignal;
  }): Promise<readonly DivisionGroupedByParty[]> {
    return this.request<readonly DivisionGroupedByParty[]>(
      "GET",
      "/data/divisions.{format}/groupedbyparty",
      {
        path: { format: options.format },
        query: queryRecord({ ...options.queryParameters }),
        signal: options.signal,
      }
    );
  }

  /** `GET /data/divisions.{format}/membervoting` - voting records for a member. */
  async getVotingRecordsForMember(options: {
    readonly format: ResponseFormat;
    readonly queryParameters: MemberSearchQueryParameters;
    readonly signal?: AbortSignal;
  }): Promise<readonly MemberVotingRecord[]> {
    return this.request<readonly MemberVotingRecord[]>(
      "GET",
      "/data/divisions.{format}/membervoting",
      {
        path: { format: options.format },
        query: queryRecord({ ...options.queryParameters }),
        signal: options.signal,
      }
    );
  }

  /** `GET /data/divisions.{format}/search` - list of Divisions meeting the criteria. */
  async searchDivisions(options: {
    readonly format: ResponseFormat;
    readonly queryParameters?: SearchQueryParameters;
    readonly signal?: AbortSignal;
  }): Promise<readonly PublishedDivision[]> {
    return this.request<readonly PublishedDivision[]>("GET", "/data/divisions.{format}/search", {
      path: { format: options.format },
      query: queryRecord({ ...options.queryParameters }),
      signal: options.signal,
    });
  }

  /** `GET /data/divisions.{format}/searchTotalResults` - total count of matching Divisions. */
  async searchTotalResults(options: {
    readonly format: ResponseFormat;
    readonly queryParameters?: QueryParameters;
    readonly signal?: AbortSignal;
  }): Promise<number> {
    return this.request<number>("GET", "/data/divisions.{format}/searchTotalResults", {
      path: { format: options.format },
      query: queryRecord({ ...options.queryParameters }),
      signal: options.signal,
    });
  }

  /** Execute one OpenAPI operation with retries, timeouts and JSON decoding. */
  async request<T>(method: string, template: string, call: Call = {}): Promise<T> {
    return (await this.execute(method, template, call)) as T;
  }

  private async execute(method: string, template: string, call: Call): Promise<unknown> {
    const url = this.buildUrl(fillPath(template, call.path), call.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      call.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(call.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (!headers.has("Accept")) {
          headers.set("Accept", "application/json");
        }

        let body: string | undefined;
        if (call.form !== undefined && method !== "GET" && method !== "HEAD") {
          const form = new URLSearchParams();
          for (const [key, value] of Object.entries(call.form)) {
            if (value !== undefined && value !== null) {
              form.set(key, String(value));
            }
          }
          body = form.toString();
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        } else if (call.body !== undefined && method !== "GET" && method !== "HEAD") {
          body = JSON.stringify(call.body);
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });

        const text = await response.text();
        const parsed = parseBody(text, response.ok, call.raw === true);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${template}`,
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
        call.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new CommonsVotesClient(options)`. */
export function createClient(options: ClientOptions = {}): CommonsVotesClient {
  return new CommonsVotesClient(options);
}
