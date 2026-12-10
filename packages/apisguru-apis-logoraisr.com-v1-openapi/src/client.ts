/**
 * Zero-dependency TypeScript SDK for the logoraisr.com API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController` and
 * `FormData`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-logoraisr.com-v1-openapi.json`.
 */
import type {
  FileResponse,
  PreviewResponse,
  Process,
  Project,
  ProjectRequest,
  ProjectResponse,
  QueryParams,
  Report,
  ReportRequest,
  ReportResponse,
  ResultResponse,
  UploadInput,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link LogoRaisrClient}. */
export interface LogoRaisrClientOptions {
  /** API root, defaults to `https://api.logoraisr.com/rest-v1`. */
  baseUrl?: string;
  /** API token, sent as `Authorization: Token <token>`. */
  token?: string;
  /** Async token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: QueryParams;
  body?: BodyInit | unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class LogoRaisrApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "LogoRaisrApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://api.logoraisr.com/rest-v1";

function safeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number>,
  query?: QueryParams
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof LogoRaisrApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the logoraisr.com API v1. */
export class LogoRaisrClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: LogoRaisrClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof LogoRaisrApiError && err.retryAfterMs !== undefined ? err.retryAfterMs : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, safeHeader(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, safeHeader(value));
      }
    }
    const token = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (token) {
      headers.set("Authorization", safeHeader(`Token ${token}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (opts.body instanceof FormData || typeof opts.body === "string") {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new LogoRaisrApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- previews -----------------------------------------------------------

  /** `GET /previews/{file_id}/` - Get the preview image URL of an uploaded file. */
  getPreview(fileId: string): Promise<PreviewResponse> {
    return this.request<PreviewResponse>("GET", "/previews/{file_id}/", { pathParams: { file_id: fileId } });
  }

  // ---- processes ----------------------------------------------------------

  /** `GET /processes/` - List all available processes. */
  listProcesses(): Promise<Process[]> {
    return this.request<Process[]>("GET", "/processes/");
  }

  // ---- projects -----------------------------------------------------------

  /** `GET /projects/` - List the user's projects. */
  listProjects(query?: QueryParams): Promise<Project[]> {
    return this.request<Project[]>("GET", "/projects/", { query });
  }

  /** `POST /projects/` - Create a new project. */
  createProject(body: ProjectRequest): Promise<ProjectResponse> {
    return this.request<ProjectResponse>("POST", "/projects/", { body });
  }

  /** `GET /projects/{project_number}/` - Get project details. */
  getProject(projectNumber: string | number): Promise<Project> {
    return this.request<Project>("GET", "/projects/{project_number}/", {
      pathParams: { project_number: projectNumber },
    });
  }

  // ---- reports ------------------------------------------------------------

  /** `GET /reports/` - List the user's reports. */
  listReports(query?: QueryParams): Promise<Report[]> {
    return this.request<Report[]>("GET", "/reports/", { query });
  }

  /** `POST /reports/` - Create a new report. */
  createReport(body: ReportRequest): Promise<ReportResponse> {
    return this.request<ReportResponse>("POST", "/reports/", { body });
  }

  /** `GET /reports/{report_number}/` - Get report details. */
  getReport(reportNumber: string | number): Promise<Report> {
    return this.request<Report>("GET", "/reports/{report_number}/", {
      pathParams: { report_number: reportNumber },
    });
  }

  // ---- results ------------------------------------------------------------

  /** `GET /results/{result_file_id}/` - Get the download URL of a result. */
  getResult(resultFileId: string): Promise<ResultResponse> {
    return this.request<ResultResponse>("GET", "/results/{result_file_id}/", {
      pathParams: { result_file_id: resultFileId },
    });
  }

  // ---- uploads ------------------------------------------------------------

  /** `POST /uploads/` - Upload a new image (multipart/form-data). */
  uploadFile(input: UploadInput): Promise<FileResponse> {
    const form = new FormData();
    if (typeof input.file === "string") {
      form.set("file", new Blob([input.file]), input.filename ?? "upload.bin");
    } else {
      form.set("file", input.file, input.filename ?? "upload.bin");
    }
    return this.request<FileResponse>("POST", "/uploads/", { body: form });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/previews/{file_id}/", operationId: "previews_read" },
  { method: "GET", path: "/processes/", operationId: "processes_list" },
  { method: "GET", path: "/projects/", operationId: "projects_list" },
  { method: "POST", path: "/projects/", operationId: "projects_create" },
  { method: "GET", path: "/projects/{project_number}/", operationId: "projects_read" },
  { method: "GET", path: "/reports/", operationId: "reports_list" },
  { method: "POST", path: "/reports/", operationId: "reports_create" },
  { method: "GET", path: "/reports/{report_number}/", operationId: "reports_read" },
  { method: "GET", path: "/results/{result_file_id}/", operationId: "results_read" },
  { method: "POST", path: "/uploads/", operationId: "uploads_create" },
];
