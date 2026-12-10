/**
 * Zero-dependency TypeScript SDK for the PDF Generator API v3.1.1
 * (`apisguru-apis-pdfgeneratorapi.com-3.1.1-openapi`).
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
  { method: "GET", path: "/templates", operationId: "getTemplates" },
  { method: "POST", path: "/templates", operationId: "createTemplate" },
  { method: "POST", path: "/templates/output", operationId: "mergeTemplates" },
  { method: "DELETE", path: "/templates/templateId", operationId: "deleteTemplate" },
  { method: "GET", path: "/templates/templateId", operationId: "getTemplate" },
  { method: "PUT", path: "/templates/templateId", operationId: "updateTemplate" },
  { method: "POST", path: "/templates/templateId/copy", operationId: "copyTemplate" },
  { method: "POST", path: "/templates/templateId/editor", operationId: "getEditorUrl" },
  { method: "POST", path: "/templates/templateId/output", operationId: "mergeTemplate" },
  { method: "DELETE", path: "/workspaces/workspaceId", operationId: "deleteWorkspace" },
  { method: "GET", path: "/workspaces/workspaceId", operationId: "getWorkspace" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Document output format accepted by the generation endpoints. */
export type DocumentFormat = "pdf" | "html" | "zip" | "xlsx";

/** Response encoding: base64 payload, public URL, or inline. */
export type OutputMode = "base64" | "url" | "I";

/** Editor UI language supported by the editor endpoint. */
export type EditorLanguage = "en" | "et" | "cs" | "sk" | "ru";

/** A template summary as returned by `GET /templates`. */
export interface Template {
  readonly id?: number;
  readonly name?: string;
  readonly modified?: string;
  readonly owner?: boolean;
  readonly tags?: readonly string[];
}

/** A single component placed on a template page. */
export interface Component {
  readonly cls?: string;
  readonly id?: string;
  readonly value?: string;
  readonly dataIndex?: string;
  readonly width?: number;
  readonly height?: number;
  readonly top?: number;
  readonly left?: number;
  readonly zindex?: number;
}

/** A page (or label) definition inside a template. */
export interface TemplatePage {
  readonly width?: number;
  readonly height?: number;
  readonly margins?: { readonly right?: number; readonly bottom?: number };
  readonly components?: readonly Component[];
}

/** Page margins in layout units. */
export interface LayoutMargins {
  readonly top?: number;
  readonly right?: number;
  readonly bottom?: number;
  readonly left?: number;
}

/** Template layout configuration (page size, orientation, margins). */
export interface TemplateLayout {
  readonly format?: "A4" | "letter" | "custom";
  readonly width?: number;
  readonly height?: number;
  readonly unit?: "cm" | "in";
  readonly orientation?: "portrait" | "landscape";
  readonly rotation?: 0 | 90 | 180 | 270;
  readonly margins?: LayoutMargins;
  readonly repeatLayout?: {
    readonly format?: "A4" | "letter" | "custom";
    readonly width?: number;
    readonly height?: number;
  } | null;
  readonly emptyLabels?: number;
}

/** Full template configuration returned by the template endpoints. */
export interface TemplateDefinition {
  readonly id?: number;
  readonly name?: string;
  readonly isDraft?: boolean;
  readonly tags?: readonly string[];
  readonly layout?: TemplateLayout;
  readonly pages?: readonly TemplatePage[];
}

/** Payload accepted when creating or updating a template. */
export interface TemplateDefinitionInput {
  readonly name: string;
  readonly isDraft?: boolean;
  readonly tags?: readonly string[];
  readonly layout?: TemplateLayout;
  readonly pages?: readonly TemplatePage[];
}

/** Workspace metadata returned by `GET /workspaces/workspaceId`. */
export interface Workspace {
  readonly id?: number;
  readonly identifier?: string;
  readonly created_at?: string;
  readonly is_master_workspace?: boolean;
}

/** Envelope returned by `GET /templates`. */
export interface TemplateListResponse {
  readonly response: Template[];
}

/** Envelope returned by the single-template endpoints. */
export interface TemplateConfigResponse {
  readonly response: TemplateDefinition;
}

/** Envelope returned by `GET /workspaces/workspaceId`. */
export interface WorkspaceResponse {
  readonly response: Workspace;
}

/** Merge data for a single template: an object, a JSON string or a public URL. */
export type MergeData = Record<string, unknown> | string;

/** One entry of the batch merge payload. */
export interface BatchMergeItem {
  readonly template: number;
  readonly data: MergeData;
}

/** Common document-generation query options. */
export interface DocumentOptions {
  readonly name?: string;
  readonly format?: DocumentFormat;
  readonly output?: OutputMode;
}

/** Metadata describing a generated document. */
export interface DocumentMeta {
  readonly "content-type"?: string;
  readonly display_name?: string;
  readonly encoding?: string;
  readonly name?: string;
}

/** Document generation response envelope. */
export interface DocumentResponse {
  readonly response: string;
  readonly meta?: DocumentMeta;
}

/** Response envelope for the editor URL endpoint. */
export interface EditorUrlResponse {
  readonly response: string;
}

/** Response envelope for the delete endpoints. */
export interface SuccessResponse {
  readonly response: { readonly success: boolean };
}

/** Constructor options for {@link PdfGeneratorClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** JWT bearer token sent in the `Authorization` header. */
  token?: string;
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

const DEFAULT_BASE_URL = "https://us1.pdfgeneratorapi.com/api/v3";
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

function encodeSegment(value: string | number): string {
  return encodeURIComponent(String(value));
}

/**
 * Typed client for the PDF Generator API.
 *
 * @example
 * const client = new PdfGeneratorClient({ token: process.env.PDF_API_JWT });
 * const templates = await client.getTemplates();
 */
export class PdfGeneratorClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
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

  /** `GET /templates` — list the templates available to the authenticated workspace. */
  async getTemplates(options: RequestOptions = {}): Promise<TemplateListResponse> {
    return this.request<TemplateListResponse>("GET", "/templates", {}, options);
  }

  /** `POST /templates` — create a template from a full configuration. */
  async createTemplate(
    body: TemplateDefinitionInput,
    options: RequestOptions = {}
  ): Promise<TemplateConfigResponse> {
    return this.request<TemplateConfigResponse>("POST", "/templates", {}, options, body);
  }

  /** `POST /templates/output` — merge several templates and return one document. */
  async mergeTemplates(
    body: readonly BatchMergeItem[],
    query: DocumentOptions = {},
    options: RequestOptions = {}
  ): Promise<DocumentResponse> {
    return this.request<DocumentResponse>(
      "POST",
      "/templates/output",
      { name: query.name, format: query.format, output: query.output },
      options,
      body
    );
  }

  /** `DELETE /templates/templateId` — delete a template from the workspace. */
  async deleteTemplate(templateId: number, options: RequestOptions = {}): Promise<SuccessResponse> {
    return this.request<SuccessResponse>(
      "DELETE",
      `/templates/${encodeSegment(templateId)}`,
      { templateId },
      options
    );
  }

  /** `GET /templates/templateId` — read one template configuration. */
  async getTemplate(
    templateId: number,
    options: RequestOptions = {}
  ): Promise<TemplateConfigResponse> {
    return this.request<TemplateConfigResponse>(
      "GET",
      `/templates/${encodeSegment(templateId)}`,
      { templateId },
      options
    );
  }

  /** `PUT /templates/templateId` — replace a template configuration. */
  async updateTemplate(
    templateId: number,
    body: TemplateDefinitionInput,
    options: RequestOptions = {}
  ): Promise<TemplateConfigResponse> {
    return this.request<TemplateConfigResponse>(
      "PUT",
      `/templates/${encodeSegment(templateId)}`,
      { templateId },
      options,
      body
    );
  }

  /** `POST /templates/templateId/copy` — copy a template into the authenticated workspace. */
  async copyTemplate(
    templateId: number,
    name?: string,
    options: RequestOptions = {}
  ): Promise<TemplateConfigResponse> {
    return this.request<TemplateConfigResponse>(
      "POST",
      `/templates/${encodeSegment(templateId)}/copy`,
      { templateId, name },
      options
    );
  }

  /** `POST /templates/templateId/editor` — get a signed editor URL for a template. */
  async getEditorUrl(
    templateId: number,
    body: Record<string, unknown>,
    language?: EditorLanguage,
    options: RequestOptions = {}
  ): Promise<EditorUrlResponse> {
    return this.request<EditorUrlResponse>(
      "POST",
      `/templates/${encodeSegment(templateId)}/editor`,
      { templateId, language },
      options,
      body
    );
  }

  /** `POST /templates/templateId/output` — merge one template with data into a document. */
  async mergeTemplate(
    templateId: number,
    body: MergeData,
    query: DocumentOptions = {},
    options: RequestOptions = {}
  ): Promise<DocumentResponse> {
    return this.request<DocumentResponse>(
      "POST",
      `/templates/${encodeSegment(templateId)}/output`,
      { templateId, name: query.name, format: query.format, output: query.output },
      options,
      body
    );
  }

  /** `DELETE /workspaces/workspaceId` — delete a workspace. */
  async deleteWorkspace(workspaceId: string, options: RequestOptions = {}): Promise<SuccessResponse> {
    return this.request<SuccessResponse>(
      "DELETE",
      `/workspaces/${encodeSegment(workspaceId)}`,
      { workspaceId },
      options
    );
  }

  /** `GET /workspaces/workspaceId` — read workspace information. */
  async getWorkspace(workspaceId: string, options: RequestOptions = {}): Promise<WorkspaceResponse> {
    return this.request<WorkspaceResponse>(
      "GET",
      `/workspaces/${encodeSegment(workspaceId)}`,
      { workspaceId },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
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

/** Convenience factory mirroring `new PdfGeneratorClient(options)`. */
export function createClient(options: ClientOptions = {}): PdfGeneratorClient {
  return new PdfGeneratorClient(options);
}
