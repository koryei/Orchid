/**
 * Zero-dependency TypeScript SDK for the WorkBC Job Posting API
 * (`apisguru-apis-gov.bc.ca-jobposting-1.0.0-openapi`).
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
  { method: "GET", path: "/Industries", operationId: "getIndustries" },
  { method: "GET", path: "/jobTypes", operationId: "getJobTypes" },
  { method: "POST", path: "/jobs", operationId: "postJobs" },
  { method: "GET", path: "/majorProjects", operationId: "getMajorProjects" },
  { method: "GET", path: "/regions", operationId: "getRegions" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The type of change that has happened to a job record. */
export type RecordType = 0 | 1 | 2;

/** A region within B.C. */
export type RegionId = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

/** The type of work associated with a job. */
export type JobTypeId =
  | 0
  | 1
  | 2
  | 3
  | 4
  | 5
  | 6
  | 7
  | 8
  | 9
  | 10
  | 11
  | 12
  | 13
  | 14;

/** Error envelope returned by the API for unexpected failures. */
export interface ApiErrorBody {
  readonly Message?: string;
}

/** A sub industry defined in WorkBC's Job Board. */
export interface SubIndustry {
  readonly ID?: number;
  readonly Caption?: string;
}

/** An industry together with its sub industries. */
export interface Industry {
  readonly ID?: number;
  readonly Caption?: string;
  readonly SubIndustries?: readonly SubIndustry[];
}

/** A job type defined in WorkBC's Job Board. */
export interface JobType {
  readonly ID?: JobTypeId;
  readonly Caption?: string;
}

/** A major project defined in WorkBC's Job Board. */
export interface MajorProject {
  readonly ID?: number;
  readonly Caption?: string;
}

/** A region defined in WorkBC's Job Board. */
export interface Region {
  readonly ID?: RegionId;
  readonly Caption?: string;
}

/** Details of where a job is located. */
export interface Location {
  readonly City?: string;
  readonly Province?: string;
  readonly RegionID?: Region;
  readonly RegionName?: string;
}

/** A single job posting record from the feed. */
export interface Job {
  readonly JobID?: number;
  readonly EmployerName?: string;
  readonly JobTitle?: string;
  readonly JobDescription?: string;
  readonly ExpiryDate?: string;
  readonly PostedDate?: string;
  readonly JobTypes?: readonly JobType[];
  readonly Locations?: readonly Location[];
  readonly MajorProject?: MajorProject;
  readonly RecordType?: RecordType;
  readonly SalaryMax?: number;
  readonly SalaryMin?: number;
  readonly SalaryMultiplier?: number;
  readonly SalaryType?: string;
  readonly Url?: string;
}

/** The envelope returned by the job feed endpoint. */
export interface JobFeedResponse {
  readonly Jobs?: readonly Job[];
}

/** City filter accepted by the job feed. */
export type JobFeedCity = "Victoria" | "Vancouver";

/** Query body accepted by `POST /jobs`. */
export interface JobFeedQuery {
  /** The name of a city within B.C. */
  city?: JobFeedCity;
  /** ID values for types of job to filter on. */
  jobTypes?: readonly number[];
  /** Only job postings changed or deleted after this date are returned. */
  lastRequestDate?: string;
  /** When true, only job postings with a Major Project are returned. */
  majorProjects?: boolean;
  /** The unique id of a region within B.C. */
  region?: number;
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

const DEFAULT_BASE_URL = "https://workbcjobs.api.gov.bc.ca/v1";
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

/**
 * Typed client for the WorkBC Job Posting API.
 *
 * @example
 * const client = new OrchidClient();
 * const industries = await client.getIndustries();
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

  /** `GET /Industries` — all industries and their sub industries. */
  async getIndustries(options: RequestOptions = {}): Promise<Industry[]> {
    return this.request<Industry[]>("GET", "/Industries", {}, undefined, options);
  }

  /** `GET /jobTypes` — all job types defined in WorkBC's Job Board. */
  async getJobTypes(options: RequestOptions = {}): Promise<JobType[]> {
    return this.request<JobType[]>("GET", "/jobTypes", {}, undefined, options);
  }

  /** `POST /jobs` — job feed records matching the supplied criteria. */
  async postJobs(query: JobFeedQuery = {}, options: RequestOptions = {}): Promise<JobFeedResponse> {
    return this.request<JobFeedResponse>("POST", "/jobs", {}, query, options);
  }

  /** `GET /majorProjects` — all major projects defined in WorkBC's Job Board. */
  async getMajorProjects(options: RequestOptions = {}): Promise<MajorProject[]> {
    return this.request<MajorProject[]>("GET", "/majorProjects", {}, undefined, options);
  }

  /** `GET /regions` — all regions defined in WorkBC's Job Board. */
  async getRegions(options: RequestOptions = {}): Promise<Region[]> {
    return this.request<Region[]>("GET", "/regions", {}, undefined, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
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
