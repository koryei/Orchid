/**
 * Zero-dependency TypeScript SDK for the Clever Data API (v1.2).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */
import type {
  DistrictAdminResponse,
  DistrictAdminsResponse,
  DistrictResponse,
  DistrictsResponse,
  DistrictStatusResponses,
  GradeLevelsResponse,
  SchoolAdminResponse,
  SchoolAdminsResponse,
  SchoolResponse,
  SchoolsResponse,
  SectionResponse,
  SectionsResponse,
  StudentContactResponse,
  StudentContactsForStudentResponse,
  StudentContactsResponse,
  StudentResponse,
  StudentsResponse,
  TeacherResponse,
  TeachersResponse,
} from "./types";

/** Default API origin for the Clever Data API. */
export const DEFAULT_BASE_URL = "https://api.clever.com/v1.2";

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A bearer token, or a (possibly async) provider for one (e.g. an OAuth refresh). */
export type AuthToken = string | (() => string | Promise<string>);

/** Configuration for {@link CleverClient}. */
export interface CleverClientConfig {
  /** API origin, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** OAuth bearer token or a provider function invoked per request. */
  token?: AuthToken;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx/network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
}

/** Query parameters shared by paginated list endpoints. */
export interface PaginationQuery {
  limit?: number;
  starting_after?: string;
  ending_before?: string;
}

/** Pagination plus a Clever filter expression. */
export type WhereQuery = PaginationQuery & { where?: string };

/** Optional related-resource expansion. */
export interface IncludeQuery {
  include?: string;
}

/** Per-call overrides. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

/** Options for a low-level {@link CleverClient.call}. */
export interface CallOptions extends RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: object;
}

/** Error thrown for non-2xx responses and malformed payloads. */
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

/** Declared operation id paired with its path template (all operations are GET). */
const OPERATIONS: readonly (readonly [string, string])[] = [
  ["getContacts", "/contacts"],
  ["getContact", "/contacts/{id}"],
  ["getDistrictForStudentContact", "/contacts/{id}/district"],
  ["getStudentForContact", "/contacts/{id}/student"],
  ["getDistrictAdmins", "/district_admins"],
  ["getDistrictAdmin", "/district_admins/{id}"],
  ["getDistricts", "/districts"],
  ["getDistrict", "/districts/{id}"],
  ["getAdminsForDistrict", "/districts/{id}/admins"],
  ["getSchoolsForDistrict", "/districts/{id}/schools"],
  ["getSectionsForDistrict", "/districts/{id}/sections"],
  ["getDistrictStatus", "/districts/{id}/status"],
  ["getStudentsForDistrict", "/districts/{id}/students"],
  ["getTeachersForDistrict", "/districts/{id}/teachers"],
  ["getSchoolAdmins", "/school_admins"],
  ["getSchoolAdmin", "/school_admins/{id}"],
  ["getSchoolsForSchoolAdmin", "/school_admins/{id}/schools"],
  ["getSchools", "/schools"],
  ["getSchool", "/schools/{id}"],
  ["getDistrictForSchool", "/schools/{id}/district"],
  ["getSectionsForSchool", "/schools/{id}/sections"],
  ["getStudentsForSchool", "/schools/{id}/students"],
  ["getTeachersForSchool", "/schools/{id}/teachers"],
  ["getSections", "/sections"],
  ["getSection", "/sections/{id}"],
  ["getDistrictForSection", "/sections/{id}/district"],
  ["getSchoolForSection", "/sections/{id}/school"],
  ["getStudentsForSection", "/sections/{id}/students"],
  ["getTeacherForSection", "/sections/{id}/teacher"],
  ["getTeachersForSection", "/sections/{id}/teachers"],
  ["getStudents", "/students"],
  ["getStudent", "/students/{id}"],
  ["getContactsForStudent", "/students/{id}/contacts"],
  ["getDistrictForStudent", "/students/{id}/district"],
  ["getSchoolForStudent", "/students/{id}/school"],
  ["getSectionsForStudent", "/students/{id}/sections"],
  ["getTeachersForStudent", "/students/{id}/teachers"],
  ["getTeachers", "/teachers"],
  ["getTeacher", "/teachers/{id}"],
  ["getDistrictForTeacher", "/teachers/{id}/district"],
  ["getGradeLevelsForTeacher", "/teachers/{id}/grade_levels"],
  ["getSchoolForTeacher", "/teachers/{id}/school"],
  ["getSectionsForTeacher", "/teachers/{id}/sections"],
  ["getStudentsForTeacher", "/teachers/{id}/students"],
];

const PATHS_BY_OPERATION = new Map<string, string>(OPERATIONS);

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(([operationId, path]) => ({
  method: "GET",
  path,
  operationId,
}));

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function encodePathSegment(value: string | number): string {
  const raw = String(value);
  if (raw.includes("/") || raw.includes("\\") || raw.includes("..")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function extractErrorMessage(body: unknown): string | undefined {
  if (body && typeof body === "object" && "message" in body) {
    const message = (body as { message?: unknown }).message;
    if (typeof message === "string" && message.length > 0) return message;
  }
  return undefined;
}

/** Client for the Clever Data API. */
export class CleverClient {
  readonly baseUrl: string;
  private readonly config: CleverClientConfig;
  private inflightToken: Promise<string> | null = null;

  constructor(config: CleverClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  private resolveToken(provider: () => string | Promise<string>): Promise<string> {
    if (this.inflightToken !== null) return this.inflightToken;
    const pending = Promise.resolve().then(() => provider());
    const guarded = pending.finally(() => {
      if (this.inflightToken === guarded) this.inflightToken = null;
    });
    this.inflightToken = guarded;
    return guarded;
  }

  private async authHeader(): Promise<string | undefined> {
    const token = this.config.token;
    if (token === undefined) return undefined;
    const value = typeof token === "string" ? token : await this.resolveToken(token);
    return value.length > 0 ? `Bearer ${value}` : undefined;
  }

  private buildUrl(path: string, pathParams?: Record<string, string | number>, query?: object): string {
    const origin = new URL(this.baseUrl);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) throw new Error(`Missing required path parameter: ${key}`);
      return encodePathSegment(value);
    });
    const url = new URL(`${this.baseUrl}${resolved}`);
    if (url.origin !== origin.origin) throw new Error("URL origin mismatch (SSRF blocked)");
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
    return url.toString();
  }

  /** Execute a single OpenAPI operation with retry, timeout and JSON handling. */
  async call<T>(operationId: string, options: CallOptions = {}): Promise<T> {
    const path = PATHS_BY_OPERATION.get(operationId);
    if (path === undefined) throw new Error(`Unknown operation: ${operationId}`);
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 50;
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs ?? 15_000;
    const url = this.buildUrl(path, options.pathParams, options.query);

    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers({ Accept: "application/json" });
      for (const [key, value] of Object.entries(this.config.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const auth = await this.authHeader();
      if (auth) headers.set("Authorization", sanitizeHeaderValue(auth));

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });

      try {
        const response = await fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) return parsed as T;
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        throw new ApiError(extractErrorMessage(parsed) ?? `HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status) && error.status < 500) {
          throw error;
        }
        if (attempt >= maxRetries) throw error;
        await sleep(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
  }

  /** Returns a list of student contacts. */
  getContacts(query: PaginationQuery = {}, options?: RequestOptions): Promise<StudentContactsResponse> {
    return this.call("getContacts", { ...options, query });
  }

  /** Returns a specific student contact. */
  getContact(id: string, options?: RequestOptions): Promise<StudentContactResponse> {
    return this.call("getContact", { ...options, pathParams: { id } });
  }

  /** Returns the district for a student contact. */
  getDistrictForStudentContact(id: string, options?: RequestOptions): Promise<DistrictResponse> {
    return this.call("getDistrictForStudentContact", { ...options, pathParams: { id } });
  }

  /** Returns the student for a student contact. */
  getStudentForContact(id: string, options?: RequestOptions): Promise<StudentResponse> {
    return this.call("getStudentForContact", { ...options, pathParams: { id } });
  }

  /** Returns a list of district admins. */
  getDistrictAdmins(
    query: PaginationQuery & { show_links?: string } = {},
    options?: RequestOptions,
  ): Promise<DistrictAdminsResponse> {
    return this.call("getDistrictAdmins", { ...options, query });
  }

  /** Returns a specific district admin. */
  getDistrictAdmin(id: string, options?: RequestOptions): Promise<DistrictAdminResponse> {
    return this.call("getDistrictAdmin", { ...options, pathParams: { id } });
  }

  /** Returns a list of districts visible to the bearer token. */
  getDistricts(options?: RequestOptions): Promise<DistrictsResponse> {
    return this.call("getDistricts", options);
  }

  /** Returns a specific district. */
  getDistrict(id: string, query: IncludeQuery = {}, options?: RequestOptions): Promise<DistrictResponse> {
    return this.call("getDistrict", { ...options, pathParams: { id }, query });
  }

  /** Returns the admins for a district. */
  getAdminsForDistrict(id: string, options?: RequestOptions): Promise<DistrictAdminsResponse> {
    return this.call("getAdminsForDistrict", { ...options, pathParams: { id } });
  }

  /** Returns the schools for a district. */
  getSchoolsForDistrict(id: string, query: WhereQuery = {}, options?: RequestOptions): Promise<SchoolsResponse> {
    return this.call("getSchoolsForDistrict", { ...options, pathParams: { id }, query });
  }

  /** Returns the sections for a district. */
  getSectionsForDistrict(id: string, query: WhereQuery = {}, options?: RequestOptions): Promise<SectionsResponse> {
    return this.call("getSectionsForDistrict", { ...options, pathParams: { id }, query });
  }

  /** Returns the sync status of a district. */
  getDistrictStatus(id: string, options?: RequestOptions): Promise<DistrictStatusResponses> {
    return this.call("getDistrictStatus", { ...options, pathParams: { id } });
  }

  /** Returns the students for a district. */
  getStudentsForDistrict(id: string, query: WhereQuery = {}, options?: RequestOptions): Promise<StudentsResponse> {
    return this.call("getStudentsForDistrict", { ...options, pathParams: { id }, query });
  }

  /** Returns the teachers for a district. */
  getTeachersForDistrict(id: string, query: WhereQuery = {}, options?: RequestOptions): Promise<TeachersResponse> {
    return this.call("getTeachersForDistrict", { ...options, pathParams: { id }, query });
  }

  /** Returns a list of school admins. */
  getSchoolAdmins(query: WhereQuery = {}, options?: RequestOptions): Promise<SchoolAdminsResponse> {
    return this.call("getSchoolAdmins", { ...options, query });
  }

  /** Returns a specific school admin. */
  getSchoolAdmin(id: string, query: IncludeQuery = {}, options?: RequestOptions): Promise<SchoolAdminResponse> {
    return this.call("getSchoolAdmin", { ...options, pathParams: { id }, query });
  }

  /** Returns the schools for a school admin. */
  getSchoolsForSchoolAdmin(id: string, query: PaginationQuery = {}, options?: RequestOptions): Promise<SchoolsResponse> {
    return this.call("getSchoolsForSchoolAdmin", { ...options, pathParams: { id }, query });
  }

  /** Returns a list of schools. */
  getSchools(query: WhereQuery = {}, options?: RequestOptions): Promise<SchoolsResponse> {
    return this.call("getSchools", { ...options, query });
  }

  /** Returns a specific school. */
  getSchool(id: string, options?: RequestOptions): Promise<SchoolResponse> {
    return this.call("getSchool", { ...options, pathParams: { id } });
  }

  /** Returns the district for a school. */
  getDistrictForSchool(id: string, options?: RequestOptions): Promise<DistrictResponse> {
    return this.call("getDistrictForSchool", { ...options, pathParams: { id } });
  }

  /** Returns the sections for a school. */
  getSectionsForSchool(id: string, query: WhereQuery = {}, options?: RequestOptions): Promise<SectionsResponse> {
    return this.call("getSectionsForSchool", { ...options, pathParams: { id }, query });
  }

  /** Returns the students for a school. */
  getStudentsForSchool(id: string, query: WhereQuery = {}, options?: RequestOptions): Promise<StudentsResponse> {
    return this.call("getStudentsForSchool", { ...options, pathParams: { id }, query });
  }

  /** Returns the teachers for a school. */
  getTeachersForSchool(id: string, query: WhereQuery = {}, options?: RequestOptions): Promise<TeachersResponse> {
    return this.call("getTeachersForSchool", { ...options, pathParams: { id }, query });
  }

  /** Returns a list of sections. */
  getSections(query: WhereQuery = {}, options?: RequestOptions): Promise<SectionsResponse> {
    return this.call("getSections", { ...options, query });
  }

  /** Returns a specific section. */
  getSection(id: string, options?: RequestOptions): Promise<SectionResponse> {
    return this.call("getSection", { ...options, pathParams: { id } });
  }

  /** Returns the district for a section. */
  getDistrictForSection(id: string, options?: RequestOptions): Promise<DistrictResponse> {
    return this.call("getDistrictForSection", { ...options, pathParams: { id } });
  }

  /** Returns the school for a section. */
  getSchoolForSection(id: string, options?: RequestOptions): Promise<SchoolResponse> {
    return this.call("getSchoolForSection", { ...options, pathParams: { id } });
  }

  /** Returns the students for a section. */
  getStudentsForSection(id: string, query: PaginationQuery = {}, options?: RequestOptions): Promise<StudentsResponse> {
    return this.call("getStudentsForSection", { ...options, pathParams: { id }, query });
  }

  /** Returns the primary teacher for a section. */
  getTeacherForSection(id: string, options?: RequestOptions): Promise<TeacherResponse> {
    return this.call("getTeacherForSection", { ...options, pathParams: { id } });
  }

  /** Returns the teachers for a section. */
  getTeachersForSection(id: string, query: PaginationQuery = {}, options?: RequestOptions): Promise<TeachersResponse> {
    return this.call("getTeachersForSection", { ...options, pathParams: { id }, query });
  }

  /** Returns a list of students. */
  getStudents(query: WhereQuery = {}, options?: RequestOptions): Promise<StudentsResponse> {
    return this.call("getStudents", { ...options, query });
  }

  /** Returns a specific student. */
  getStudent(id: string, query: IncludeQuery = {}, options?: RequestOptions): Promise<StudentResponse> {
    return this.call("getStudent", { ...options, pathParams: { id }, query });
  }

  /** Returns the contacts for a student. */
  getContactsForStudent(
    id: string,
    query: { limit?: number } = {},
    options?: RequestOptions,
  ): Promise<StudentContactsForStudentResponse> {
    return this.call("getContactsForStudent", { ...options, pathParams: { id }, query });
  }

  /** Returns the district for a student. */
  getDistrictForStudent(id: string, options?: RequestOptions): Promise<DistrictResponse> {
    return this.call("getDistrictForStudent", { ...options, pathParams: { id } });
  }

  /** Returns the primary school for a student. */
  getSchoolForStudent(id: string, options?: RequestOptions): Promise<SchoolResponse> {
    return this.call("getSchoolForStudent", { ...options, pathParams: { id } });
  }

  /** Returns the sections for a student. */
  getSectionsForStudent(id: string, query: PaginationQuery = {}, options?: RequestOptions): Promise<SectionsResponse> {
    return this.call("getSectionsForStudent", { ...options, pathParams: { id }, query });
  }

  /** Returns the teachers for a student. */
  getTeachersForStudent(id: string, query: PaginationQuery = {}, options?: RequestOptions): Promise<TeachersResponse> {
    return this.call("getTeachersForStudent", { ...options, pathParams: { id }, query });
  }

  /** Returns a list of teachers. */
  getTeachers(query: WhereQuery = {}, options?: RequestOptions): Promise<TeachersResponse> {
    return this.call("getTeachers", { ...options, query });
  }

  /** Returns a specific teacher. */
  getTeacher(id: string, query: IncludeQuery = {}, options?: RequestOptions): Promise<TeacherResponse> {
    return this.call("getTeacher", { ...options, pathParams: { id }, query });
  }

  /** Returns the district for a teacher. */
  getDistrictForTeacher(id: string, options?: RequestOptions): Promise<DistrictResponse> {
    return this.call("getDistrictForTeacher", { ...options, pathParams: { id } });
  }

  /** Returns the grade levels for sections a teacher teaches. */
  getGradeLevelsForTeacher(id: string, options?: RequestOptions): Promise<GradeLevelsResponse> {
    return this.call("getGradeLevelsForTeacher", { ...options, pathParams: { id } });
  }

  /** Returns the school for a teacher. */
  getSchoolForTeacher(id: string, options?: RequestOptions): Promise<SchoolResponse> {
    return this.call("getSchoolForTeacher", { ...options, pathParams: { id } });
  }

  /** Returns the sections for a teacher. */
  getSectionsForTeacher(id: string, query: PaginationQuery = {}, options?: RequestOptions): Promise<SectionsResponse> {
    return this.call("getSectionsForTeacher", { ...options, pathParams: { id }, query });
  }

  /** Returns the students for a teacher. */
  getStudentsForTeacher(id: string, query: PaginationQuery = {}, options?: RequestOptions): Promise<StudentsResponse> {
    return this.call("getStudentsForTeacher", { ...options, pathParams: { id }, query });
  }
}

/** Create a {@link CleverClient}. */
export function createClient(config: CleverClientConfig = {}): CleverClient {
  return new CleverClient(config);
}
