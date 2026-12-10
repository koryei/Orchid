/**
 * Zero-dependency TypeScript SDK for the Apideck ATS (Unified API) 10.0.0.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  apiKey?: string;
  appId?: string;
  consumerId?: string;
  serviceId?: string;
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export interface Links {
  current?: string;
  next?: string | null;
  previous?: string | null;
}

export interface MetaCursors {
  current?: string | null;
  next?: string | null;
  previous?: string | null;
}

export interface Meta {
  cursors?: MetaCursors;
  items_on_page?: number;
}

export interface UnifiedEnvelope<T> {
  status_code?: number;
  status?: string;
  service?: string;
  resource?: string;
  operation?: string;
  data?: T;
  meta?: Meta;
  links?: Links;
}

export interface UnifiedId {
  id?: string;
}

export interface Stage {
  id?: string | null;
  name?: string | null;
}

export interface Application {
  id?: string;
  applicant_id?: string | null;
  job_id?: string | null;
  status?: "open" | "rejected" | "hired" | "converted" | "other" | null;
  stage?: Stage;
  custom_mappings?: Record<string, unknown> | null;
  created_at?: string | null;
  updated_at?: string | null;
  created_by?: string | null;
  updated_by?: string | null;
}

export interface Email {
  id?: string | null;
  email: string;
  type?: "primary" | "secondary" | "work" | "personal" | "billing" | "other" | null;
}

export interface PhoneNumber {
  id?: string | null;
  country_code?: string | null;
  area_code?: string | null;
  number: string;
  extension?: string | null;
  type?: string | null;
}

export interface Address {
  id?: string | null;
  type?: string | null;
  string?: string | null;
  name?: string | null;
  line1?: string | null;
  line2?: string | null;
  city?: string | null;
  state?: string | null;
  postal_code?: string | null;
  country?: string | null;
}

export interface Applicant {
  id?: string;
  name: string;
  first_name?: string | null;
  last_name?: string | null;
  middle_name?: string | null;
  initials?: string | null;
  birthday?: string | null;
  headline?: string | null;
  title?: string | null;
  emails?: Email[];
  phone_numbers?: PhoneNumber[];
  addresses?: Address[];
  position_id?: string;
  stage_id?: string;
  recruiter_id?: string;
  coordinator_id?: string;
  tags?: string[] | null;
  archived?: boolean | null;
  confidential?: boolean;
  anonymized?: boolean;
  deleted?: boolean | null;
  owner_id?: string | null;
  record_url?: string | null;
  custom_mappings?: Record<string, unknown> | null;
}

export interface Job {
  id?: string;
  title?: string | null;
  code?: string;
  description?: string | null;
  description_html?: string | null;
  status?: "draft" | "internal" | "published" | "completed" | "on-hold" | "private";
  employment_terms?: string | null;
  location?: string | null;
  closing_date?: string | null;
  salary?: { min?: number; max?: number; interval?: string | null; currency?: string | null };
  sequence?: number;
  slug?: string | null;
  remote?: boolean | null;
  requisition_id?: string;
  visibility?: "draft" | "public" | "internal";
  tags?: string[] | null;
  custom_mappings?: Record<string, unknown> | null;
}

export interface ListParams {
  raw?: boolean;
  cursor?: string | null;
  limit?: number;
  fields?: string | null;
  passThrough?: Record<string, string>;
}

export interface ApplicantsListParams extends ListParams {
  filter?: { job_id?: string };
}

export interface IdParams {
  id: string;
  raw?: boolean;
  fields?: string | null;
}

export interface CreateParams<TBody> {
  raw?: boolean;
  body: TBody;
}

export interface UpdateParams<TBody> {
  id: string;
  raw?: boolean;
  body: TBody;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/ats/applicants", operationId: "applicantsAll" },
  { method: "POST", path: "/ats/applicants", operationId: "applicantsAdd" },
  { method: "DELETE", path: "/ats/applicants/{id}", operationId: "applicantsDelete" },
  { method: "GET", path: "/ats/applicants/{id}", operationId: "applicantsOne" },
  { method: "PATCH", path: "/ats/applicants/{id}", operationId: "applicantsUpdate" },
  { method: "GET", path: "/ats/applications", operationId: "applicationsAll" },
  { method: "POST", path: "/ats/applications", operationId: "applicationsAdd" },
  { method: "DELETE", path: "/ats/applications/{id}", operationId: "applicationsDelete" },
  { method: "GET", path: "/ats/applications/{id}", operationId: "applicationsOne" },
  { method: "PATCH", path: "/ats/applications/{id}", operationId: "applicationsUpdate" },
  { method: "GET", path: "/ats/jobs", operationId: "jobsAll" },
  { method: "GET", path: "/ats/jobs/{id}", operationId: "jobsOne" },
];

const DEFAULT_BASE_URL = "https://unify.apideck.com";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodeSegment(value: string): string {
  return encodeURIComponent(value).replace(/%2F/gi, "%252F");
}

function buildUrl(baseUrl: string, path: string, query: Record<string, unknown>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    if (typeof value === "object" && !Array.isArray(value)) {
      for (const [subKey, subValue] of Object.entries(value as Record<string, unknown>)) {
        if (subValue === undefined || subValue === null || subValue === "") continue;
        url.searchParams.set(`${key}[${subKey}]`, String(subValue));
      }
      continue;
    }
    url.searchParams.set(key, Array.isArray(value) ? value.join(",") : String(value));
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface RequestOptions {
  pathParams?: Record<string, string>;
  query?: Record<string, unknown>;
  body?: unknown;
}

export class ApideckAtsClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    const headers: Record<string, string> = {};
    if (options.apiKey) headers.Authorization = `Bearer ${options.apiKey}`;
    if (options.appId) headers["x-apideck-app-id"] = options.appId;
    if (options.consumerId) headers["x-apideck-consumer-id"] = options.consumerId;
    if (options.serviceId) headers["x-apideck-service-id"] = options.serviceId;
    this.headers = { ...headers, ...(options.headers ?? {}) };
  }

  private async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    let resolved = path;
    for (const [key, value] of Object.entries(options.pathParams ?? {})) {
      resolved = resolved.replace(`{${key}}`, encodeSegment(value));
    }
    if (/\{[^}]+\}/.test(resolved)) {
      throw new Error(`Unresolved path parameter in ${resolved}`);
    }
    const url = buildUrl(this.baseUrl, resolved, options.query ?? {});
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (payload !== undefined) headers.set("Content-Type", "application/json");
      headers.set("Accept", "application/json");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          ...(payload === undefined ? {} : { body: payload }),
        });
        const text = await response.text();
        let parsed: unknown = undefined;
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
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private listQuery(params: ListParams): Record<string, unknown> {
    return {
      raw: params.raw,
      cursor: params.cursor,
      limit: params.limit,
      fields: params.fields,
      pass_through: params.passThrough,
    };
  }

  /** List Applicants (GET /ats/applicants). */
  applicantsAll(params: ApplicantsListParams = {}): Promise<UnifiedEnvelope<Applicant[]>> {
    return this.request("GET", "/ats/applicants", {
      query: { ...this.listQuery(params), filter: params.filter },
    });
  }

  /** Create Applicant (POST /ats/applicants). */
  applicantsAdd(params: CreateParams<Applicant>): Promise<UnifiedEnvelope<UnifiedId>> {
    return this.request("POST", "/ats/applicants", { query: { raw: params.raw }, body: params.body });
  }

  /** Get Applicant (GET /ats/applicants/{id}). */
  applicantsOne(params: IdParams): Promise<UnifiedEnvelope<Applicant>> {
    return this.request("GET", "/ats/applicants/{id}", {
      pathParams: { id: params.id },
      query: { raw: params.raw, fields: params.fields },
    });
  }

  /** Update Applicant (PATCH /ats/applicants/{id}). */
  applicantsUpdate(params: UpdateParams<Applicant>): Promise<UnifiedEnvelope<UnifiedId>> {
    return this.request("PATCH", "/ats/applicants/{id}", {
      pathParams: { id: params.id },
      query: { raw: params.raw },
      body: params.body,
    });
  }

  /** Delete Applicant (DELETE /ats/applicants/{id}). */
  applicantsDelete(params: IdParams): Promise<UnifiedEnvelope<UnifiedId>> {
    return this.request("DELETE", "/ats/applicants/{id}", {
      pathParams: { id: params.id },
      query: { raw: params.raw },
    });
  }

  /** List Applications (GET /ats/applications). */
  applicationsAll(params: ListParams = {}): Promise<UnifiedEnvelope<Application[]>> {
    return this.request("GET", "/ats/applications", { query: this.listQuery(params) });
  }

  /** Create Application (POST /ats/applications). */
  applicationsAdd(params: CreateParams<Application>): Promise<UnifiedEnvelope<UnifiedId>> {
    return this.request("POST", "/ats/applications", {
      query: { raw: params.raw },
      body: params.body,
    });
  }

  /** Get Application (GET /ats/applications/{id}). */
  applicationsOne(params: IdParams): Promise<UnifiedEnvelope<Application>> {
    return this.request("GET", "/ats/applications/{id}", {
      pathParams: { id: params.id },
      query: { raw: params.raw },
    });
  }

  /** Update Application (PATCH /ats/applications/{id}). */
  applicationsUpdate(params: UpdateParams<Application>): Promise<UnifiedEnvelope<UnifiedId>> {
    return this.request("PATCH", "/ats/applications/{id}", {
      pathParams: { id: params.id },
      query: { raw: params.raw },
      body: params.body,
    });
  }

  /** Delete Application (DELETE /ats/applications/{id}). */
  applicationsDelete(params: IdParams): Promise<UnifiedEnvelope<UnifiedId>> {
    return this.request("DELETE", "/ats/applications/{id}", {
      pathParams: { id: params.id },
      query: { raw: params.raw },
    });
  }

  /** List Jobs (GET /ats/jobs). */
  jobsAll(params: ListParams = {}): Promise<UnifiedEnvelope<Job[]>> {
    return this.request("GET", "/ats/jobs", { query: this.listQuery(params) });
  }

  /** Get Job (GET /ats/jobs/{id}). */
  jobsOne(params: IdParams): Promise<UnifiedEnvelope<Job>> {
    return this.request("GET", "/ats/jobs/{id}", {
      pathParams: { id: params.id },
      query: { raw: params.raw, fields: params.fields },
    });
  }
}

export function createClient(options: ClientOptions = {}): ApideckAtsClient {
  return new ApideckAtsClient(options);
}
