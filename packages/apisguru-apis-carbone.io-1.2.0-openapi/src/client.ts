/**
 * Zero-dependency TypeScript SDK for the Carbone document generation API.
 * Pure Web Standards only: fetch, URL, Headers, AbortController, FormData, TextDecoder.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every JSON render request (mirrors the OpenAPI request body). */
export interface RenderOptions {
  /** Required - JSON data-set merged into the template to generate a document. */
  data: Record<string, unknown>;
  /** Optional - extra data accessible in the template with `{c.}` instead of `{d.}`. */
  complement?: Record<string, unknown> | unknown[];
  /** Optional - convert the generated document into another format (pdf, xlsx, ...). */
  convertTo?: string;
  /** Optional - currency exchange rates used by `formatC`. */
  currencyRates?: Record<string, number>;
  /** Optional - currency source coming from the JSON data. */
  currencySource?: string;
  /** Optional - target currency of the generated document. */
  currencyTarget?: string;
  /** Optional - enumerations consumed by the `convEnum` formatter. */
  "enum"?: Record<string, unknown>;
  /** Optional - refresh the report content at the end of the rendering process. */
  hardRefresh?: boolean;
  /** Optional - locale used for `{t()}` translations, `formatN` and `formatC`. */
  lang?: string;
  /** Optional - static or dynamic report name returned in `content-disposition`. */
  reportName?: string;
  /** Optional - timezone applied to dates chained with `:formatD`. */
  timezone?: string;
  /** Optional - translations replaced inside `{t( )}` when `lang` is set. */
  translations?: Record<string, Record<string, string>>;
  /** Optional - predefined aliases, for example `{#def = d.id}`. */
  variableStr?: string;
}

/** Options shared by every request issued by the client. */
export interface RetryOptions {
  /** Maximum number of retries for transient failures (429, 502, 503, 504, timeouts). */
  maxRetries?: number;
  /** Base backoff in milliseconds used when no `Retry-After` header is present. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds enforced with an AbortController. */
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  /** Default `carbone-version` header value sent with every request. */
  carboneVersion?: number;
}

export interface RenderSuccess {
  success?: boolean;
  data?: { renderId?: string };
}

export interface TemplateUploadSuccess {
  success?: boolean;
  data?: { templateId?: string };
}

export interface DeleteTemplateSuccess {
  success?: boolean;
}

export interface ApiStatus {
  code?: number;
  message?: string;
  success?: boolean;
  version?: string;
}

/** Streamed binary payload returned by the download endpoints. */
export interface DownloadResult {
  readonly status: number;
  readonly contentType: string;
  readonly contentDisposition: string;
  readonly body: Uint8Array;
}

export interface RenderDocumentParams {
  templateId: string;
  options: RenderOptions;
  carboneVersion?: number;
}

export interface TemplateIdParams {
  templateId: string;
  carboneVersion?: number;
}

export interface RenderIdParams {
  renderId: string;
  carboneVersion?: number;
}

export interface UploadTemplateParams {
  /** Base64 encoded template content, sent as JSON. */
  template: string;
  carboneVersion?: number;
}

export interface UploadTemplateFileParams {
  /** Raw template file sent as `multipart/form-data`. */
  file: Blob;
  fileName?: string;
  carboneVersion?: number;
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
  { method: "GET", path: "/render/{renderId}", operationId: "getRender" },
  { method: "POST", path: "/render/{templateId}", operationId: "postRender" },
  { method: "GET", path: "/status", operationId: "getStatus" },
  { method: "POST", path: "/template", operationId: "postTemplate" },
  { method: "DELETE", path: "/template/{templateId}", operationId: "deleteTemplate" },
  { method: "GET", path: "/template/{templateId}", operationId: "getTemplate" },
];

export const DEFAULT_BASE_URL = "https://api.carbone.io";
export const DEFAULT_CARBONE_VERSION = 4;

const API_PREFIX = "/api/v1";

interface RawResponse {
  status: number;
  headers: Headers;
  body: Uint8Array;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | number | undefined>): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (match, name: string) => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
      throw new Error(`Invalid path parameter value for ${name}`);
    }
    return encodeURIComponent(value);
  });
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

function isRetryable(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

const decoder = new TextDecoder();

function decodeJson(body: Uint8Array): unknown {
  if (body.length === 0) return undefined;
  try {
    return JSON.parse(decoder.decode(body));
  } catch {
    return undefined;
  }
}

export class CarboneClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly carboneVersion: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.carboneVersion = options.carboneVersion ?? DEFAULT_CARBONE_VERSION;
  }

  private buildHeaders(version: number | undefined, contentType: string | undefined): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("carbone-version", String(version ?? this.carboneVersion));
    headers.set("Accept", "application/json, application/octet-stream");
    if (contentType !== undefined) {
      headers.set("Content-Type", contentType);
    }
    return headers;
  }

  private async send(method: string, url: string, headers: Headers, payload: BodyInit | undefined): Promise<RawResponse> {
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const buffer = await response.arrayBuffer();
        const raw: RawResponse = {
          status: response.status,
          headers: response.headers,
          body: new Uint8Array(buffer),
        };
        if (response.ok) return raw;
        if (isRetryable(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 10_000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, decodeJson(raw.body));
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError) throw error;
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

  private async requestJson<T>(method: string, path: string, init: {
    query?: Record<string, string | number | undefined>;
    body?: unknown;
    version?: number;
  } = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, `${API_PREFIX}${path}`, init.query ?? {});
    const headers = this.buildHeaders(init.version, init.body === undefined ? undefined : "application/json");
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
    const raw = await this.send(method, url, headers, payload);
    if (raw.body.length === 0) return undefined as T;
    const parsed = decodeJson(raw.body);
    if (parsed === undefined) {
      throw new ApiError(`Malformed JSON response (${raw.status})`, raw.status, decoder.decode(raw.body));
    }
    return parsed as T;
  }

  private async requestBinary(method: string, path: string, version: number | undefined): Promise<DownloadResult> {
    const url = buildUrl(this.baseUrl, `${API_PREFIX}${path}`, {});
    const headers = this.buildHeaders(version, undefined);
    const raw = await this.send(method, url, headers, undefined);
    return {
      status: raw.status,
      contentType: raw.headers.get("content-type") ?? "application/octet-stream",
      contentDisposition: raw.headers.get("content-disposition") ?? "",
      body: raw.body,
    };
  }

  /** Generate a document from a template ID and a JSON data-set (POST /render/{templateId}). */
  async renderDocument(params: RenderDocumentParams): Promise<RenderSuccess> {
    if (!params.templateId) throw new Error("templateId is required");
    if (!params.options || typeof params.options !== "object") throw new Error("options.data is required");
    if (params.options.data === undefined || params.options.data === null) throw new Error("options.data is required");
    const path = fillPath("/render/{templateId}", { templateId: params.templateId });
    return this.requestJson<RenderSuccess>("POST", path, {
      body: params.options,
      version: params.carboneVersion,
    });
  }

  /** Retrieve a generated document from a render ID (GET /render/{renderId}). */
  async downloadRender(params: RenderIdParams): Promise<DownloadResult> {
    if (!params.renderId) throw new Error("renderId is required");
    const path = fillPath("/render/{renderId}", { renderId: params.renderId });
    return this.requestBinary("GET", path, params.carboneVersion);
  }

  /** Fetch the API status and version (GET /status). */
  async getStatus(): Promise<ApiStatus> {
    return this.requestJson<ApiStatus>("GET", "/status", {});
  }

  /** Upload a template as base64 JSON content (POST /template). */
  async uploadTemplate(params: UploadTemplateParams): Promise<TemplateUploadSuccess> {
    if (!params.template) throw new Error("template is required");
    return this.requestJson<TemplateUploadSuccess>("POST", "/template", {
      body: { template: params.template },
      version: params.carboneVersion,
    });
  }

  /** Upload a template file as multipart/form-data (POST /template). */
  async uploadTemplateFile(params: UploadTemplateFileParams): Promise<TemplateUploadSuccess> {
    if (!params.file) throw new Error("file is required");
    const form = new FormData();
    form.append("template", params.file, params.fileName ?? "template.docx");
    const url = buildUrl(this.baseUrl, `${API_PREFIX}/template`, {});
    const headers = this.buildHeaders(params.carboneVersion, undefined);
    headers.delete("Content-Type");
    const raw = await this.send("POST", url, headers, form);
    const parsed = decodeJson(raw.body);
    if (parsed === undefined) {
      throw new ApiError(`Malformed JSON response (${raw.status})`, raw.status, decoder.decode(raw.body));
    }
    return parsed as TemplateUploadSuccess;
  }

  /** Download a template from a template ID (GET /template/{templateId}). */
  async downloadTemplate(params: TemplateIdParams): Promise<DownloadResult> {
    if (!params.templateId) throw new Error("templateId is required");
    const path = fillPath("/template/{templateId}", { templateId: params.templateId });
    return this.requestBinary("GET", path, params.carboneVersion);
  }

  /** Delete a template from a template ID (DELETE /template/{templateId}). */
  async deleteTemplate(params: TemplateIdParams): Promise<DeleteTemplateSuccess> {
    if (!params.templateId) throw new Error("templateId is required");
    const path = fillPath("/template/{templateId}", { templateId: params.templateId });
    return this.requestJson<DeleteTemplateSuccess>("DELETE", path, { version: params.carboneVersion });
  }
}

export function createClient(options: ClientOptions = {}): CarboneClient {
  return new CarboneClient(options);
}
