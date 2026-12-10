/**
 * Zero-dependency TypeScript SDK for the SlideRoom API V2
 * (`apisguru-apis-slideroom.com-v2-swagger`).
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
  { method: "DELETE", path: "/api/v2/applicant/attributes", operationId: "Applicant_DeleteAttributesV2" },
  { method: "GET", path: "/api/v2/applicant/attributes", operationId: "Applicant_GetAttributesV2" },
  { method: "POST", path: "/api/v2/applicant/attributes", operationId: "Applicant_PostAttributesV2" },
  { method: "GET", path: "/api/v2/applicant/attributes/names", operationId: "Applicant_GetAttributeNamesV2" },
  { method: "GET", path: "/api/v2/application/attributes/names", operationId: "Application_GetAttributeNamesV2" },
  { method: "POST", path: "/api/v2/application/request-export", operationId: "Application_RequestExportV2" },
  { method: "DELETE", path: "/api/v2/application/{applicationId}/attributes", operationId: "Application_DeleteAttributesV2" },
  { method: "GET", path: "/api/v2/application/{applicationId}/attributes", operationId: "Application_GetAttributesV2" },
  { method: "POST", path: "/api/v2/application/{applicationId}/attributes", operationId: "Application_PostAttributesV2" },
  {
    method: "POST",
    path: "/api/v2/application/{applicationId}/request-export",
    operationId: "Application_RequestExportByApplicationIdV2",
  },
  { method: "GET", path: "/api/v2/export/{token}", operationId: "Export_GetV2" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Name/value pairs of custom attributes. */
export type AttributeMap = Record<string, string>;

/** Applicant attribute pool selector. */
export type ApplicantPool = "Standard" | "CommonAppSDS";

/** Export file format. */
export type ExportFormat = "csv" | "tsv" | "txt" | "tab" | "xlsx" | "pdf" | "zip" | "json";

/** Export round selector. */
export type ExportRoundType = "Assigned" | "Current" | "Named" | "All";

/** Application pool selector for exports. */
export type ExportPool = "All" | "Current" | "Archived" | "CommonAppSDS";

/** Application status selector for exports. */
export type ExportStatus = "All" | "InProgress" | "Submitted";

/** Every query parameter accepted by the export endpoints. */
export type ExportQueryOptions = Partial<
  Record<
    | "format"
    | "roundType"
    | "roundName"
    | "tab.export"
    | "pdf.includeForms"
    | "pdf.includeReferences"
    | "pdf.includeMedia"
    | "pdf.includeApplicantAttachments"
    | "pdf.includeOrganizationAttachments"
    | "pdf.includeRatings"
    | "pdf.includeFullPageMedia"
    | "pdf.includeHighlights"
    | "pdf.includeComments"
    | "pdf.includeCommonApp"
    | "zip.originalMedia"
    | "zip.includeForms"
    | "zip.includeReferences"
    | "zip.includeMedia"
    | "zip.includeApplicantAttachments"
    | "zip.includeOrganizationAttachments"
    | "zip.includeRatings"
    | "zip.includeComments"
    | "zip.includeCommonApp"
    | "delivery.account"
    | "delivery.folder"
    | "since"
    | "pool"
    | "status"
    | "searchName"
    | "email",
    string | number | boolean
  >
>;

/** Query parameters accepted when listing applicant attributes. */
export interface ApplicantAttributesQuery {
  readonly email: string;
  readonly pool?: ApplicantPool;
  readonly commonAppYear?: number;
}

/** Query parameters accepted when deleting one applicant attribute. */
export interface ApplicantDeleteAttributesQuery extends ApplicantAttributesQuery {
  readonly name: string;
}

/** Result of requesting an application export. */
export interface RequestApplicationExportResultV2 {
  readonly message?: string;
  readonly submissions?: number;
  readonly token?: number;
}

/** Status/result of a previously requested export. */
export interface ExportResultV2 {
  readonly completed_files?: number;
  readonly file_urls?: readonly string[];
  readonly status?: string;
  readonly total_files?: number;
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

const DEFAULT_BASE_URL = "https://api.slideroom.com";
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

/** Drop unset values so they never reach the query string. */
function compactQuery(source: object | undefined): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  if (source === undefined) {
    return out;
  }
  for (const [key, value] of Object.entries(source)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

/** Substitute `{name}` placeholders, rejecting traversal in path values. */
function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    const text = String(value);
    if (text.includes("/") || text.includes("..") || text.includes("\\")) {
      throw new Error(`Unsafe path parameter: ${key}`);
    }
    return encodeURIComponent(text);
  });
}

/**
 * Typed client for the SlideRoom API V2.
 *
 * @example
 * const client = new OrchidClient();
 * const names = await client.getApplicantAttributeNames();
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
  buildUrl(path: string, query?: object): URL {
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
    for (const [key, value] of Object.entries(compactQuery(query))) {
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** `DELETE /api/v2/applicant/attributes` — deletes a custom applicant attribute. */
  async deleteApplicantAttributes(
    params: ApplicantDeleteAttributesQuery,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>("DELETE", "/api/v2/applicant/attributes", params, undefined, options);
  }

  /** `GET /api/v2/applicant/attributes` — reads an applicant's custom attributes. */
  async getApplicantAttributes(
    params: ApplicantAttributesQuery,
    options: RequestOptions = {}
  ): Promise<AttributeMap> {
    return this.request<AttributeMap>("GET", "/api/v2/applicant/attributes", params, undefined, options);
  }

  /** `POST /api/v2/applicant/attributes` — adds or updates applicant attributes. */
  async postApplicantAttributes(
    params: ApplicantAttributesQuery,
    attributes: AttributeMap,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>("POST", "/api/v2/applicant/attributes", params, attributes, options);
  }

  /** `GET /api/v2/applicant/attributes/names` — custom applicant attribute names. */
  async getApplicantAttributeNames(options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>("GET", "/api/v2/applicant/attributes/names", {}, undefined, options);
  }

  /** `GET /api/v2/application/attributes/names` — custom application attribute names. */
  async getApplicationAttributeNames(options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>("GET", "/api/v2/application/attributes/names", {}, undefined, options);
  }

  /** `POST /api/v2/application/request-export` — requests export generation. */
  async requestApplicationExport(
    query: ExportQueryOptions = {},
    options: RequestOptions = {}
  ): Promise<RequestApplicationExportResultV2> {
    return this.request<RequestApplicationExportResultV2>(
      "POST",
      "/api/v2/application/request-export",
      query,
      undefined,
      options
    );
  }

  /** `DELETE /api/v2/application/{applicationId}/attributes` — deletes one application attribute. */
  async deleteApplicationAttributes(
    applicationId: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<string> {
    const path = fillPath("/api/v2/application/{applicationId}/attributes", { applicationId });
    return this.request<string>("DELETE", path, { name }, undefined, options);
  }

  /** `GET /api/v2/application/{applicationId}/attributes` — reads application attributes. */
  async getApplicationAttributes(applicationId: string, options: RequestOptions = {}): Promise<AttributeMap> {
    const path = fillPath("/api/v2/application/{applicationId}/attributes", { applicationId });
    return this.request<AttributeMap>("GET", path, {}, undefined, options);
  }

  /** `POST /api/v2/application/{applicationId}/attributes` — adds or updates application attributes. */
  async postApplicationAttributes(
    applicationId: string,
    attributes: AttributeMap,
    options: RequestOptions = {}
  ): Promise<string> {
    const path = fillPath("/api/v2/application/{applicationId}/attributes", { applicationId });
    return this.request<string>("POST", path, {}, attributes, options);
  }

  /** `POST /api/v2/application/{applicationId}/request-export` — single application export. */
  async requestApplicationExportByApplicationId(
    applicationId: string,
    query: ExportQueryOptions = {},
    options: RequestOptions = {}
  ): Promise<RequestApplicationExportResultV2> {
    const path = fillPath("/api/v2/application/{applicationId}/request-export", { applicationId });
    return this.request<RequestApplicationExportResultV2>("POST", path, query, undefined, options);
  }

  /** `GET /api/v2/export/{token}` — status/result of a requested export. */
  async getExport(token: number, options: RequestOptions = {}): Promise<ExportResultV2> {
    const path = fillPath("/api/v2/export/{token}", { token });
    return this.request<ExportResultV2>("GET", path, {}, undefined, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: object,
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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
