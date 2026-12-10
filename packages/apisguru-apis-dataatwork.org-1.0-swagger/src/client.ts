/**
 * Zero-dependency TypeScript SDK for the Open Skills API
 * (`apisguru-apis-dataatwork.org-1.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import { buildEndpointUrl, encodePathSegment, type QueryParamValue } from "./patch-build-url";

export { buildEndpointUrl, encodePathSegment, type QueryParamValue } from "./patch-build-url";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/jobs", operationId: "get_jobs" },
  { method: "GET", path: "/jobs/autocomplete", operationId: "get_jobs_autocomplete" },
  { method: "GET", path: "/jobs/normalize", operationId: "get_jobs_normalize" },
  { method: "GET", path: "/jobs/unusual_titles", operationId: "get_jobs_unusual_titles" },
  { method: "GET", path: "/jobs/{id}", operationId: "get_job" },
  { method: "GET", path: "/jobs/{id}/related_jobs", operationId: "get_job_related_jobs" },
  { method: "GET", path: "/jobs/{id}/related_skills", operationId: "get_job_related_skills" },
  { method: "GET", path: "/skills", operationId: "get_skills" },
  { method: "GET", path: "/skills/autocomplete", operationId: "get_skills_autocomplete" },
  { method: "GET", path: "/skills/normalize", operationId: "get_skills_normalize" },
  { method: "GET", path: "/skills/{id}", operationId: "get_skill" },
  { method: "GET", path: "/skills/{id}/related_jobs", operationId: "get_skill_related_jobs" },
  { method: "GET", path: "/skills/{id}/related_skills", operationId: "get_skill_related_skills" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = QueryParamValue;

/** Hypermedia link entry attached to paged collections. */
export interface PageLink {
  readonly href?: string;
  readonly rel?: string;
}

/** A job title with its description and identifier metadata. */
export interface Job {
  readonly uuid?: string;
  readonly title?: string;
  readonly normalized_job_title?: string;
  readonly parent_uuid?: string;
}

/** A job collection (array payload with optional page links). */
export type Jobs = readonly Job[] & { readonly links?: readonly PageLink[] };

/** A synonymous job title normalized to a canonical title. */
export interface NormalizedJob {
  readonly uuid?: string;
  readonly title?: string;
  readonly parent_uuid?: string;
  readonly relevance_score?: string;
}

/** Collection of normalized job titles. */
export type NormalizedJobs = readonly NormalizedJob[];

/** A related job title entry. */
export interface JobRelatedJob {
  readonly uuid?: string;
  readonly title?: string;
  readonly parent_uuid?: string;
}

/** A job and the jobs related to it. */
export interface JobRelatedJobs {
  readonly uuid?: string;
  readonly related_job_titles?: readonly JobRelatedJob[];
}

/** A skill attached to a job. */
export interface SkillJob {
  readonly skill_uuid?: string;
  readonly skill_name?: string;
  readonly normalized_skill_name?: string;
  readonly description?: string;
  readonly importance?: number;
  readonly level?: number;
}

/** A job with the skills associated with it. */
export interface JobSkills {
  readonly job_uuid?: string;
  readonly job_title?: string;
  readonly normalized_job_title?: string;
  readonly skills?: readonly SkillJob[];
}

/** A skill with its description and O*NET identifier. */
export interface Skill {
  readonly uuid?: string;
  readonly name?: string;
  readonly normalized_skill_name?: string;
  readonly onet_element_id?: string;
}

/** A skill collection (array payload with optional page links). */
export type Skills = readonly Skill[] & { readonly links?: readonly PageLink[] };

/** A job attached to a skill. */
export interface JobSkill {
  readonly job_uuid?: string;
  readonly job_title?: string;
  readonly normalized_job_title?: string;
  readonly importance?: number;
  readonly level?: number;
}

/** A skill with the jobs associated with it. */
export interface SkillJobs {
  readonly skill_uuid?: string;
  readonly skill_name?: string;
  readonly normalized_job_title?: string;
  readonly jobs?: readonly JobSkill[];
}

/** A synonymous skill name normalized to a canonical name. */
export interface NormalizedSkill {
  readonly uuid?: string;
  readonly skill_name?: string;
}

/** Collection of normalized skill names. */
export type NormalizedSkills = readonly NormalizedSkill[];

/** A related skill entry. */
export interface SkillRelatedSkill {
  readonly uuid?: string;
  readonly skill_name?: string;
}

/** A skill and the skills related to it. */
export interface SkillRelatedSkills {
  readonly uuid?: string;
  readonly related_skill_name?: readonly SkillRelatedSkill[];
}

/** Payload returned for unexpected errors. */
export interface ErrorBody {
  readonly code?: number;
  readonly message?: string;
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

/** Pagination parameters shared by the list operations. */
export interface PaginationParams {
  /** Pagination offset, default 0. */
  offset?: number;
  /** Maximum number of items per page, default 20 and at most 500. */
  limit?: number;
}

/** Parameters for {@link OrchidClient.getJobs}. */
export type JobsParams = PaginationParams;

/** Parameters for {@link OrchidClient.getSkills}. */
export type SkillsParams = PaginationParams;

/** Parameters for the job autocomplete operation. */
export interface JobAutocompleteParams {
  begins_with?: string;
  contains?: string;
  ends_with?: string;
}

/** Parameters for the skill autocomplete operation. */
export interface SkillAutocompleteParams {
  begins_with?: string;
  contains?: string;
  ends_with?: string;
}

/** Parameters for {@link OrchidClient.normalizeJob}. */
export interface NormalizeJobParams {
  /** Text fragment used to find the canonical job title(s). */
  job_title: string;
  /** Maximum number of synonyms to return, default 1 and at most 10. */
  limit?: number;
}

/** Parameters for {@link OrchidClient.normalizeSkill}. */
export interface NormalizeSkillParams {
  /** Text fragment used to find the canonical skill name(s). */
  skill_name: string;
}

/** Parameters for {@link OrchidClient.getJob}. */
export interface JobParams {
  /** The O*NET SOC Code or UUID of the job title to retrieve. */
  id: string;
  /** The FIPS Code of a Core-Based Statistical Area. */
  fips?: string;
}

/** Identifier-only parameters for the related-resource operations. */
export interface IdParams {
  /** The UUID (or O*NET SOC Code) of the resource to retrieve. */
  id: string;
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

const DEFAULT_BASE_URL = "http://api.dataatwork.org/v1";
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
 * Typed client for the Open Skills API.
 *
 * @example
 * const client = new OrchidClient();
 * const jobs = await client.getJobs({ limit: 5 });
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
    return buildEndpointUrl(this.baseUrl, path, query);
  }

  /** `GET /jobs` — job titles with descriptions and UUIDs. */
  async getJobs(params: JobsParams = {}, options: RequestOptions = {}): Promise<Jobs> {
    return this.request<Jobs>("GET", "/jobs", { offset: params.offset, limit: params.limit }, options);
  }

  /** `GET /jobs/autocomplete` — job titles matching a search fragment. */
  async autocompleteJobs(
    params: JobAutocompleteParams = {},
    options: RequestOptions = {}
  ): Promise<Jobs> {
    return this.request<Jobs>(
      "GET",
      "/jobs/autocomplete",
      { begins_with: params.begins_with, contains: params.contains, ends_with: params.ends_with },
      options
    );
  }

  /** `GET /jobs/normalize` — canonical job title for a synonymous title. */
  async normalizeJob(params: NormalizeJobParams, options: RequestOptions = {}): Promise<NormalizedJobs> {
    return this.request<NormalizedJobs>(
      "GET",
      "/jobs/normalize",
      { job_title: params.job_title, limit: params.limit },
      options
    );
  }

  /** `GET /jobs/unusual_titles` — unusual job titles and their canonical jobs. */
  async getUnusualJobTitles(options: RequestOptions = {}): Promise<NormalizedJobs> {
    return this.request<NormalizedJobs>("GET", "/jobs/unusual_titles", {}, options);
  }

  /** `GET /jobs/{id}` — a job by O*NET SOC Code or UUID. */
  async getJob(params: JobParams, options: RequestOptions = {}): Promise<Job> {
    return this.request<Job>(
      "GET",
      `/jobs/${encodePathSegment(params.id)}`,
      { fips: params.fips },
      options
    );
  }

  /** `GET /jobs/{id}/related_jobs` — jobs associated with a job. */
  async getJobRelatedJobs(params: IdParams, options: RequestOptions = {}): Promise<JobRelatedJobs> {
    return this.request<JobRelatedJobs>(
      "GET",
      `/jobs/${encodePathSegment(params.id)}/related_jobs`,
      {},
      options
    );
  }

  /** `GET /jobs/{id}/related_skills` — skills associated with a job. */
  async getJobRelatedSkills(params: IdParams, options: RequestOptions = {}): Promise<JobSkills> {
    return this.request<JobSkills>(
      "GET",
      `/jobs/${encodePathSegment(params.id)}/related_skills`,
      {},
      options
    );
  }

  /** `GET /skills` — skill names with descriptions and UUIDs. */
  async getSkills(params: SkillsParams = {}, options: RequestOptions = {}): Promise<Skills> {
    return this.request<Skills>("GET", "/skills", { offset: params.offset, limit: params.limit }, options);
  }

  /** `GET /skills/autocomplete` — skills matching a search fragment. */
  async autocompleteSkills(
    params: SkillAutocompleteParams = {},
    options: RequestOptions = {}
  ): Promise<SkillJobs> {
    return this.request<SkillJobs>(
      "GET",
      "/skills/autocomplete",
      { begins_with: params.begins_with, contains: params.contains, ends_with: params.ends_with },
      options
    );
  }

  /** `GET /skills/normalize` — canonical skill name for a synonymous name. */
  async normalizeSkill(
    params: NormalizeSkillParams,
    options: RequestOptions = {}
  ): Promise<NormalizedSkills> {
    return this.request<NormalizedSkills>(
      "GET",
      "/skills/normalize",
      { skill_name: params.skill_name },
      options
    );
  }

  /** `GET /skills/{id}` — a skill by UUID. */
  async getSkill(params: IdParams, options: RequestOptions = {}): Promise<Skill> {
    return this.request<Skill>("GET", `/skills/${encodePathSegment(params.id)}`, {}, options);
  }

  /** `GET /skills/{id}/related_jobs` — jobs associated with a skill. */
  async getSkillRelatedJobs(params: IdParams, options: RequestOptions = {}): Promise<SkillJobs> {
    return this.request<SkillJobs>(
      "GET",
      `/skills/${encodePathSegment(params.id)}/related_jobs`,
      {},
      options
    );
  }

  /** `GET /skills/{id}/related_skills` — skills associated with a skill. */
  async getSkillRelatedSkills(
    params: IdParams,
    options: RequestOptions = {}
  ): Promise<SkillRelatedSkills> {
    return this.request<SkillRelatedSkills>(
      "GET",
      `/skills/${encodePathSegment(params.id)}/related_skills`,
      {},
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);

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
