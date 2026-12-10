/**
 * Zero-dependency TypeScript SDK for the doqs.dev PDF filling API
 * (`apisguru-apis-doqs.dev-1.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/designer/templates", operationId: "list_templates_designer_templates_get" },
  { method: "POST", path: "/designer/templates", operationId: "create_template_designer_templates_post" },
  {
    method: "POST",
    path: "/designer/templates/preview",
    operationId: "preview_designer_templates_preview_post",
  },
  {
    method: "DELETE",
    path: "/designer/templates/{id}",
    operationId: "delete_designer_templates__id__delete",
  },
  {
    method: "GET",
    path: "/designer/templates/{id}",
    operationId: "list_templates_designer_templates__id__get",
  },
  {
    method: "PUT",
    path: "/designer/templates/{id}",
    operationId: "update_template_designer_templates__id__put",
  },
  {
    method: "POST",
    path: "/designer/templates/{id}/generate",
    operationId: "generate_pdf_designer_templates__id__generate_post",
  },
  { method: "GET", path: "/templates", operationId: "list" },
  { method: "POST", path: "/templates", operationId: "create" },
  { method: "DELETE", path: "/templates/{id}", operationId: "delete__templates__id__delete" },
  { method: "GET", path: "/templates/{id}", operationId: "get" },
  { method: "PUT", path: "/templates/{id}", operationId: "update" },
  { method: "GET", path: "/templates/{id}/file", operationId: "get_file_templates__id__file_get" },
  { method: "POST", path: "/templates/{id}/fill", operationId: "fill" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Page format of a designer template. */
export type Format = "a0" | "a1" | "a2" | "a3" | "a4" | "a5" | "a6";

/** Page orientation of a designer template. */
export type Orientation = "landscape" | "portrait";

/** Font family available to PDF fields. */
export type Font = "courier" | "helvetica" | "times_roman";

/** Horizontal alignment of a rendered field. */
export type HorizontalAlign = "L" | "C" | "R";

/** Vertical alignment of a rendered field. */
export type VerticalAlign = "T" | "C" | "B";

/** Anchor used to place an image field. */
export type ImageAnchor = "nw" | "n" | "ne" | "w" | "c" | "e" | "sw" | "s";

/** Rectangle on a PDF page. */
export interface BoundingBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Page margins in points. */
export interface Margin {
  readonly top?: number;
  readonly right?: number;
  readonly bottom?: number;
  readonly left?: number;
}

/** Shared attributes of every fillable field. */
interface BaseField {
  readonly bbox: BoundingBox;
  readonly name: string;
  readonly page: number;
  readonly required?: boolean;
}

/** Free text field. */
export interface TextField extends BaseField {
  readonly type: "text";
  readonly cells?: boolean;
  readonly cell_count?: number;
  readonly cell_offset?: number;
  readonly color?: string;
  readonly font?: Font;
  readonly font_size?: number;
  readonly h_align?: HorizontalAlign;
  readonly v_align?: VerticalAlign;
}

/** Date field rendered with a locale-aware pattern. */
export interface DateField extends BaseField {
  readonly type: "date";
  readonly format: string;
  readonly cells?: boolean;
  readonly cell_count?: number;
  readonly cell_offset?: number;
  readonly color?: string;
  readonly font?: Font;
  readonly font_size?: number;
  readonly h_align?: HorizontalAlign;
  readonly v_align?: VerticalAlign;
  readonly locale?: string;
}

/** Image field filled with a URL or binary payload. */
export interface ImageField extends BaseField {
  readonly type?: "image";
  readonly anchor?: ImageAnchor;
}

/** Checkbox field. */
export interface CheckBoxField extends BaseField {
  readonly type: "check";
  readonly eval?: boolean | string;
}

/** Any field a template can declare. */
export type TemplateField = TextField | DateField | ImageField | CheckBoxField;

/** JSON object used as the data payload of a fill or generate call. */
export type DataPayload = Record<string, unknown>;

/** A template stored by the designer. */
export interface DesignerTemplate {
  readonly id?: string;
  readonly name: string;
  readonly template_html: string;
  readonly css: string;
  readonly format: Format;
  readonly orientation: Orientation;
  readonly components: readonly Record<string, unknown>[];
  readonly preview_payload: Record<string, unknown>;
  readonly margin: Margin;
  readonly header_html?: string;
  readonly footer_html?: string;
  readonly created_at?: string;
}

/** Body of `POST`/`PUT /designer/templates`. */
export interface CreateOrUpdateTemplateRequest {
  readonly components: readonly Record<string, unknown>[];
  readonly name: string;
  readonly template_html: string;
  readonly css: string;
  readonly format: Format;
  readonly orientation: Orientation;
  readonly preview_payload: Record<string, unknown>;
  readonly margin?: Margin;
  readonly header_html?: string;
  readonly footer_html?: string;
}

/** Body of `POST /designer/templates/preview`. */
export interface PreviewModel {
  readonly data: Record<string, unknown>;
  readonly template_html: string;
  readonly css: string;
  readonly header_html?: string;
  readonly footer_html?: string;
}

/** Rendered HTML preview. */
export interface PreviewResponse {
  readonly html: string;
}

/** A PDF template managed through the classic template routes. */
export interface Template {
  readonly pages: number;
  readonly id?: string;
  readonly name?: string;
  readonly size_bytes?: number;
  readonly created_at?: string;
  readonly fields?: readonly TemplateField[];
}

/** Body of `PUT /templates/{id}`. */
export interface UpdateTemplateRequest {
  readonly fields: readonly TemplateField[];
  readonly name?: string;
}

/** Body of `POST /templates/{id}/fill`. */
export interface FillTemplateRequest {
  readonly data?: DataPayload;
}

/** Body of `POST /designer/templates/{id}/generate`. */
export interface GeneratePDFPayload {
  readonly data: DataPayload;
}

/** Standard success envelope of the API. */
export interface ResponseOk<T> {
  readonly results: T;
}

/** Error envelope returned for 4XX and 5XX responses. */
export interface ResponseError {
  readonly message: string;
}

/** File uploaded by `POST /templates` (multipart/form-data). */
export interface UploadFile {
  readonly filename: string;
  readonly data: Blob | ArrayBuffer | string;
}

/** Pagination accepted by the list endpoints. */
export interface PaginationParams {
  readonly limit?: number;
  readonly offset?: number;
}

/** Constructor options for {@link DoqsClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as `x-api-key` (the security scheme of the document). */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

const DEFAULT_BASE_URL = "https://api.doqs.dev/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UPLOAD_NAME_PATTERN = /^[A-Za-z0-9._-]{1,200}$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
      return text;
    }
    throw new ApiError("Malformed JSON error response", 0, text);
  }
}

/** Build the multipart body of `POST /templates`, rejecting path traversal in the filename. */
function buildFormData(upload: UploadFile): FormData {
  if (!UPLOAD_NAME_PATTERN.test(upload.filename)) {
    throw new Error(`Unsafe upload filename: ${upload.filename}`);
  }
  const { data } = upload;
  const part: Blob = data instanceof Blob ? data : new Blob([data]);
  const form = new FormData();
  form.append("file", part, upload.filename);
  return form;
}

/**
 * Typed client for the doqs.dev PDF filling API.
 *
 * @example
 * const client = new DoqsClient({ apiKey: process.env.DOQS_API_KEY });
 * const templates = await client.listTemplates({ limit: 10 });
 */
export class DoqsClient {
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /designer/templates` — list designer templates. */
  listDesignerTemplates(
    params: PaginationParams = {},
    options: RequestOptions = {}
  ): Promise<ResponseOk<readonly DesignerTemplate[]>> {
    return this.request(
      "GET",
      "/designer/templates",
      {},
      { limit: params.limit, offset: params.offset },
      undefined,
      options
    );
  }

  /** `POST /designer/templates` — create a designer template. */
  createDesignerTemplate(
    body: CreateOrUpdateTemplateRequest,
    options: RequestOptions = {}
  ): Promise<ResponseOk<DesignerTemplate>> {
    return this.request("POST", "/designer/templates", {}, undefined, body, options);
  }

  /** `POST /designer/templates/preview` — render an HTML preview. */
  previewDesignerTemplate(
    body: PreviewModel,
    options: RequestOptions = {}
  ): Promise<ResponseOk<PreviewResponse>> {
    return this.request("POST", "/designer/templates/preview", {}, undefined, body, options);
  }

  /** `DELETE /designer/templates/{id}` — delete a designer template. */
  deleteDesignerTemplate(id: string, options: RequestOptions = {}): Promise<ResponseOk<null>> {
    return this.request("DELETE", "/designer/templates/{id}", { id }, undefined, undefined, options);
  }

  /** `GET /designer/templates/{id}` — read one designer template. */
  getDesignerTemplate(
    id: string,
    options: RequestOptions = {}
  ): Promise<ResponseOk<DesignerTemplate>> {
    return this.request("GET", "/designer/templates/{id}", { id }, undefined, undefined, options);
  }

  /** `PUT /designer/templates/{id}` — update a designer template. */
  updateDesignerTemplate(
    id: string,
    body: CreateOrUpdateTemplateRequest,
    options: RequestOptions = {}
  ): Promise<ResponseOk<DesignerTemplate>> {
    return this.request("PUT", "/designer/templates/{id}", { id }, undefined, body, options);
  }

  /** `POST /designer/templates/{id}/generate` — generate a PDF from a designer template. */
  generatePdf(id: string, body: GeneratePDFPayload, options: RequestOptions = {}): Promise<unknown> {
    return this.request(
      "POST",
      "/designer/templates/{id}/generate",
      { id },
      undefined,
      body,
      options
    );
  }

  /** `GET /templates` — list templates. */
  listTemplates(
    params: PaginationParams = {},
    options: RequestOptions = {}
  ): Promise<ResponseOk<readonly Template[]>> {
    return this.request(
      "GET",
      "/templates",
      {},
      { limit: params.limit, offset: params.offset },
      undefined,
      options
    );
  }

  /** `POST /templates` — upload a PDF template as multipart/form-data. */
  async createTemplate(
    file: UploadFile,
    options: RequestOptions = {}
  ): Promise<ResponseOk<Template>> {
    return this.request("POST", "/templates", {}, undefined, buildFormData(file), options);
  }

  /** `DELETE /templates/{id}` — delete a template. */
  deleteTemplate(id: string, options: RequestOptions = {}): Promise<ResponseOk<null>> {
    return this.request("DELETE", "/templates/{id}", { id }, undefined, undefined, options);
  }

  /** `GET /templates/{id}` — read one template. */
  getTemplate(id: string, options: RequestOptions = {}): Promise<ResponseOk<Template>> {
    return this.request("GET", "/templates/{id}", { id }, undefined, undefined, options);
  }

  /** `PUT /templates/{id}` — update the fields of a template. */
  updateTemplate(
    id: string,
    body: UpdateTemplateRequest,
    options: RequestOptions = {}
  ): Promise<ResponseOk<Template>> {
    return this.request("PUT", "/templates/{id}", { id }, undefined, body, options);
  }

  /** `GET /templates/{id}/file` — read the source PDF URL of a template. */
  getTemplateFile(id: string, options: RequestOptions = {}): Promise<ResponseOk<string>> {
    return this.request("GET", "/templates/{id}/file", { id }, undefined, undefined, options);
  }

  /** `POST /templates/{id}/fill` — fill a template and return the generated PDF. */
  fillTemplate(
    id: string,
    body: FillTemplateRequest = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("POST", "/templates/{id}/fill", { id }, undefined, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        if (this.apiKey !== undefined) {
          headers.set("x-api-key", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body instanceof FormData) {
          init.body = body;
        } else if (body !== undefined) {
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

/** Convenience factory mirroring `new DoqsClient(options)`. */
export function createClient(options: ClientOptions = {}): DoqsClient {
  return new DoqsClient(options);
}
