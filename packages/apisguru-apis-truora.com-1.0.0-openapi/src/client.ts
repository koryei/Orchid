/**
 * Zero-dependency TypeScript SDK for the Truora Checks API
 * (`apisguru-apis-truora.com-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData`,
 * `URLSearchParams` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1/behavior", operationId: "reportBehavior" },
  { method: "GET", path: "/v1/checks", operationId: "listChecks" },
  { method: "POST", path: "/v1/checks", operationId: "createCheck" },
  { method: "GET", path: "/v1/checks/health", operationId: "GetHealthDashboard" },
  { method: "GET", path: "/v1/checks/{check_id}", operationId: "getCheck" },
  { method: "GET", path: "/v1/checks/{check_id}/details", operationId: "listCheckDetails" },
  { method: "GET", path: "/v1/checks/{check_id}/pdf", operationId: "getPDF" },
  { method: "POST", path: "/v1/checks/{check_id}/pdf", operationId: "CreatePDF" },
  { method: "GET", path: "/v1/config", operationId: "listScoreConfigs" },
  { method: "POST", path: "/v1/config", operationId: "createScoreConfig" },
  { method: "PUT", path: "/v1/config", operationId: "UpdateCustomType" },
  { method: "DELETE", path: "/v1/config", operationId: "DeleteCustomType" },
  { method: "GET", path: "/v1/continuous-checks", operationId: "ListContinuousChecks" },
  { method: "POST", path: "/v1/continuous-checks", operationId: "createContinuousCheck" },
  {
    method: "GET",
    path: "/v1/continuous-checks/{continuous_check_id}",
    operationId: "GetContinuousCheck",
  },
  {
    method: "PUT",
    path: "/v1/continuous-checks/{continuous_check_id}",
    operationId: "UpdateContinuousCheck",
  },
  {
    method: "GET",
    path: "/v1/continuous-checks/{continuous_check_id}/history",
    operationId: "getContinuousCheckHistory",
  },
  { method: "GET", path: "/v1/hooks", operationId: "listHook" },
  { method: "POST", path: "/v1/hooks", operationId: "createHook" },
  { method: "PUT", path: "/v1/hooks/{hook_id}", operationId: "updateHook" },
  { method: "DELETE", path: "/v1/hooks/{hook_id}", operationId: "deletHook" },
  { method: "GET", path: "/v1/reports", operationId: "listReports" },
  { method: "POST", path: "/v1/reports", operationId: "createReport" },
  { method: "GET", path: "/v1/reports/{report_id}", operationId: "getReport" },
  { method: "POST", path: "/v1/reports/{report_id}/upload", operationId: "batchUpload" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted inside a form-urlencoded body. */
export type FormValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number | boolean)[];

/** A form-urlencoded request body. */
export type FormRecord = Readonly<Record<string, FormValue>>;

/** Response decoding strategy. */
export type ResponseType = "json" | "text" | "blob";

/** A background check summary as returned by the API. */
export interface CheckSummary {
  readonly check_id?: string;
  readonly type?: string;
  readonly status?: string;
  readonly country?: string;
  readonly score?: number;
  readonly [key: string]: unknown;
}

/** Single check envelope. */
export interface CheckOutput {
  readonly check?: CheckSummary;
  readonly self?: string;
  readonly details?: string;
  readonly [key: string]: unknown;
}

/** Paginated list of checks. */
export interface ChecksOutput {
  readonly results?: readonly CheckOutput[];
  readonly next_page?: string;
  readonly [key: string]: unknown;
}

/** Error payload documented by the API. */
export interface ErrorBody {
  readonly code?: number;
  readonly http_code?: number;
  readonly message?: string;
  readonly [key: string]: unknown;
}

/** Behavior feedback payload (`CreateBehaviorInput`). */
export interface BehaviorInput {
  readonly first_name: string;
  readonly last_name: string;
  readonly document_id: string;
  readonly document_type: string;
  readonly country: string;
  readonly reason: string;
  readonly birth_date: string;
  readonly feedback_date: string;
  readonly email: string;
  readonly phone_number?: string;
}

/** Background check creation payload (`CreateCheckInput`). */
export interface CheckInput {
  readonly country: string;
  readonly type: string;
  readonly national_id?: string;
  readonly foreign_id?: string;
  readonly passport?: string;
  readonly first_name?: string;
  readonly last_name?: string;
  readonly date_of_birth?: string;
  readonly issue_date?: string;
  readonly expedition_date?: string;
  readonly phone_number?: string;
  readonly license_plate?: string;
  readonly owner_document_id?: string;
  readonly owner_document_type?: string;
  readonly payment_date?: string;
  readonly driver_license?: string;
  readonly region?: string;
  readonly tax_id?: string;
  readonly company_name?: string;
  readonly report_id?: string;
  readonly state_id?: string;
  readonly vehicle_id?: string;
  readonly verification_code?: string;
  readonly watch?: string;
  readonly user_authorized?: boolean;
  readonly force_creation?: boolean;
  readonly pep?: string;
  readonly ptp?: string;
  readonly native_country?: string;
  readonly birth_certificate?: string;
  readonly professional_card?: string;
  readonly diplomatic_id?: string;
  readonly escrow?: string;
}

/** Score configuration payload (`CreateConfigInput`). */
export interface ScoreConfigInput {
  readonly type: string;
  readonly country: string;
  readonly dataset_affiliations_and_insurances?: number;
  readonly dataset_alert_in_media?: number;
  readonly dataset_business_background?: number;
  readonly dataset_criminal_record?: number;
  readonly dataset_driving_licenses?: number;
  readonly dataset_international_background?: number;
  readonly dataset_legal_background?: number;
  readonly dataset_personal_identity?: number;
  readonly dataset_professional_background?: number;
  readonly dataset_taxes_and_finances?: number;
  readonly dataset_traffic_fines?: number;
  readonly dataset_vehicle_information?: number;
  readonly dataset_vehicle_permits?: number;
}

/** Continuous check creation payload (`CreateContinuousCheckInput`). */
export interface ContinuousCheckInput {
  readonly check_id?: string;
  readonly frequency?: string;
  readonly status?: string;
}

/** Continuous check update payload (`UpdateContinuousCheckInput`). */
export interface ContinuousCheckUpdate {
  readonly status: string;
  readonly frequency: string;
}

/** Hook creation/update payload (`CreateHookInput`). */
export interface HookInput {
  readonly event_type: string;
  readonly subscriber_type: string;
  readonly actions?: readonly string[];
  readonly status?: string;
  readonly subscriber_address?: string;
  readonly subscriber_language?: string;
  readonly subscriber_name?: string;
  readonly subscriber_url?: string;
}

/** Report creation payload (`CreateReportInput`). */
export interface ReportInput {
  readonly name: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent in the `Truora-API-Key` header. */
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

/** Per-call options for `POST /v1/checks` (adds the priority header). */
export interface CheckRequestOptions extends RequestOptions {
  priority?: "low" | "medium" | "high";
}

/** Internal request description. */
interface RequestConfig {
  query?: Readonly<Record<string, QueryValue>>;
  form?: object | URLSearchParams;
  multipart?: FormData;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  responseType?: ResponseType;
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

const DEFAULT_BASE_URL = "https://api.truora.com";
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

function fillPath(template: string, params: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

function toForm(record: object | URLSearchParams): URLSearchParams {
  if (record instanceof URLSearchParams) {
    return record;
  }
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(record)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        params.append(key, String(item));
      }
    } else {
      params.set(key, String(value));
    }
  }
  return params;
}

function toFormData(files: Blob | readonly Blob[] | FormData): FormData {
  if (files instanceof FormData) {
    return files;
  }
  const data = new FormData();
  const list: readonly Blob[] = files instanceof Blob ? [files] : files;
  for (const entry of list) {
    const name = typeof File !== "undefined" && entry instanceof File ? entry.name : "file";
    data.append("file", entry, name);
  }
  return data;
}

function parseErrorBody(raw: string): unknown {
  if (raw.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

/**
 * Typed client for the Truora Checks API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.TRUORA_API_KEY });
 * const checks = await client.listChecks({ report_id: "REP123" });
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
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /v1/behavior` — report a person behavior. */
  reportBehavior(body: BehaviorInput, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/behavior", { form: body, signal: options.signal });
  }

  /** `GET /v1/checks` — list checks. */
  listChecks(
    params: { start_key?: string; report_id?: string } = {},
    options: RequestOptions = {}
  ): Promise<ChecksOutput> {
    return this.request("GET", "/v1/checks", { query: params, signal: options.signal });
  }

  /** `POST /v1/checks` — create a background check. */
  createCheck(body: CheckInput, options: CheckRequestOptions = {}): Promise<CheckOutput> {
    return this.request("POST", "/v1/checks", {
      form: body,
      headers: options.priority ? { "Truora-Priority": options.priority } : undefined,
      signal: options.signal,
    });
  }

  /** `GET /v1/checks/health` — database health dashboard. */
  getHealthDashboard(
    params: {
      country?: string;
      unixTimestampSeconds?: string;
      unixtimezoneOffsetSeconds?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", "/v1/checks/health", { query: params, signal: options.signal });
  }

  /** `GET /v1/checks/{check_id}` — fetch a background check. */
  getCheck(checkId: string, options: RequestOptions = {}): Promise<CheckOutput> {
    return this.request("GET", fillPath("/v1/checks/{check_id}", { check_id: checkId }), {
      signal: options.signal,
    });
  }

  /** `GET /v1/checks/{check_id}/details` — list check details. */
  listCheckDetails(
    checkId: string,
    params: { start_key?: string; lang?: string } = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", fillPath("/v1/checks/{check_id}/details", { check_id: checkId }), {
      query: params,
      signal: options.signal,
    });
  }

  /** `GET /v1/checks/{check_id}/pdf` — download the check PDF. */
  getPdf(
    checkId: string,
    params: { lang?: string } = {},
    options: RequestOptions = {}
  ): Promise<Blob> {
    return this.request("GET", fillPath("/v1/checks/{check_id}/pdf", { check_id: checkId }), {
      query: params,
      signal: options.signal,
      responseType: "blob",
    });
  }

  /** `POST /v1/checks/{check_id}/pdf` — request PDF generation. */
  createPdf(checkId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", fillPath("/v1/checks/{check_id}/pdf", { check_id: checkId }), {
      signal: options.signal,
    });
  }

  /** `GET /v1/config` — list score configurations. */
  listScoreConfigs(
    params: { start_key?: string } = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", "/v1/config", { query: params, signal: options.signal });
  }

  /** `POST /v1/config` — create a score configuration. */
  createScoreConfig(body: ScoreConfigInput, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/config", { form: body, signal: options.signal });
  }

  /** `PUT /v1/config` — update a custom type. */
  updateCustomType(body: ScoreConfigInput, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PUT", "/v1/config", { form: body, signal: options.signal });
  }

  /** `DELETE /v1/config` — delete a custom type. */
  deleteCustomType(
    params: { type: string; country?: string },
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("DELETE", "/v1/config", { query: params, signal: options.signal });
  }

  /** `GET /v1/continuous-checks` — list continuous checks. */
  listContinuousChecks(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/continuous-checks", { signal: options.signal });
  }

  /** `POST /v1/continuous-checks` — create a continuous check. */
  createContinuousCheck(
    body: ContinuousCheckInput,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("POST", "/v1/continuous-checks", {
      form: body,
      signal: options.signal,
    });
  }

  /** `GET /v1/continuous-checks/{continuous_check_id}` — fetch one continuous check. */
  getContinuousCheck(continuousCheckId: string, options: RequestOptions = {}): Promise<unknown> {
    const path = fillPath("/v1/continuous-checks/{continuous_check_id}", {
      continuous_check_id: continuousCheckId,
    });
    return this.request("GET", path, { signal: options.signal });
  }

  /** `PUT /v1/continuous-checks/{continuous_check_id}` — update a continuous check. */
  updateContinuousCheck(
    continuousCheckId: string,
    body: ContinuousCheckUpdate,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const path = fillPath("/v1/continuous-checks/{continuous_check_id}", {
      continuous_check_id: continuousCheckId,
    });
    return this.request("PUT", path, { form: body, signal: options.signal });
  }

  /** `GET /v1/continuous-checks/{continuous_check_id}/history` — check history. */
  getContinuousCheckHistory(
    continuousCheckId: string,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const path = fillPath("/v1/continuous-checks/{continuous_check_id}/history", {
      continuous_check_id: continuousCheckId,
    });
    return this.request("GET", path, { signal: options.signal });
  }

  /** `GET /v1/hooks` — list hooks. */
  listHooks(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/v1/hooks", { signal: options.signal });
  }

  /** `POST /v1/hooks` — create a hook. */
  createHook(body: HookInput, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/hooks", { form: body, signal: options.signal });
  }

  /** `PUT /v1/hooks/{hook_id}` — update a hook. */
  updateHook(hookId: string, body: HookInput, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PUT", fillPath("/v1/hooks/{hook_id}", { hook_id: hookId }), {
      form: body,
      signal: options.signal,
    });
  }

  /** `DELETE /v1/hooks/{hook_id}` — delete a hook. */
  deleteHook(hookId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", fillPath("/v1/hooks/{hook_id}", { hook_id: hookId }), {
      signal: options.signal,
    });
  }

  /** `GET /v1/reports` — list reports. */
  listReports(
    params: { start_key?: string; username?: string } = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", "/v1/reports", { query: params, signal: options.signal });
  }

  /** `POST /v1/reports` — create a report. */
  createReport(body: ReportInput, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v1/reports", { form: body, signal: options.signal });
  }

  /** `GET /v1/reports/{report_id}` — fetch a report. */
  getReport(reportId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", fillPath("/v1/reports/{report_id}", { report_id: reportId }), {
      signal: options.signal,
    });
  }

  /** `POST /v1/reports/{report_id}/upload` — batch upload checks for a report. */
  batchUpload(
    reportId: string,
    files: Blob | readonly Blob[] | FormData,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("POST", fillPath("/v1/reports/{report_id}/upload", { report_id: reportId }), {
      multipart: toFormData(files),
      signal: options.signal,
    });
  }

  private async request<T>(method: string, path: string, config: RequestConfig = {}): Promise<T> {
    const url = this.buildUrl(path, config.query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      config.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(config.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.apiKey) {
          headers.set("Truora-API-Key", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");

        let body: string | FormData | undefined;
        if (config.form !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
          body = toForm(config.form).toString();
        } else if (config.multipart !== undefined) {
          body = config.multipart;
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });

        if (response.ok && config.responseType === "blob") {
          return (await response.blob()) as T;
        }

        const raw = await response.text();

        if (!response.ok) {
          const parsed = parseErrorBody(raw);
          if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
            await sleep(this.retryDelay(response, attempt));
            continue;
          }
          throw new ApiError(
            `HTTP ${response.status} for ${method} ${path}`,
            response.status,
            parsed
          );
        }

        if (config.responseType === "text") {
          return raw as T;
        }
        if (raw.length === 0) {
          return undefined as T;
        }
        try {
          return JSON.parse(raw) as T;
        } catch {
          throw new ApiError("Malformed JSON response", response.status, raw);
        }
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
        config.signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
