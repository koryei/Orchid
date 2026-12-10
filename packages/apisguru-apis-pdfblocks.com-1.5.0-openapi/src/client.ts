/**
 * Zero-dependency TypeScript SDK for the PDF Blocks API 1.5.0.
 * Uses only Web Standards: fetch, URL, Headers, AbortController, FormData, Blob.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Binary content accepted for every `file` / `image` form field. */
export type FilePart = Blob | ArrayBuffer | Uint8Array;

/** A single multipart/form-data field value. */
export type FormValue = string | number | boolean | FilePart | FilePart[] | undefined;

/** The processed PDF document returned by the API. */
export interface PdfResult {
  readonly contentType: string;
  readonly bytes: Uint8Array;
}

export interface ClientOptions {
  baseUrl?: string;
  apiKey?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface AddPasswordParams {
  file: FilePart;
  password: string;
  encryptionAlgorithm?: "AES-128" | "AES-256";
}

export interface AddRestrictionsParams {
  file: FilePart;
  ownerPassword: string;
  userPassword?: string;
  encryptionAlgorithm?: "AES-128" | "AES-256";
  allowAccessibility?: boolean;
  allowAssembleDocument?: boolean;
  allowChangeContent?: boolean;
  allowCommentAndFillForm?: boolean;
  allowCopyContent?: boolean;
  allowFillForm?: boolean;
  allowPrint?: boolean;
  allowPrintHighResolution?: boolean;
}

export interface AddImageWatermarkParams {
  file: FilePart;
  image: FilePart;
  margin?: number;
  transparency?: number;
}

export interface AddTextWatermarkParams {
  file: FilePart;
  line1: string;
  line2?: string;
  line3?: string;
  color?: "Red" | "Blue" | "Gray" | "Black";
  margin?: number;
  template?: number;
  transparency?: number;
}

export interface PageRangeParams {
  file: FilePart;
  firstPage?: number;
  lastPage?: number;
}

export interface MergeDocumentsParams {
  file: FilePart[];
}

export interface RemovePasswordParams {
  file: FilePart;
  password: string;
}

export interface SingleFileParams {
  file: FilePart;
}

export interface RotatePagesParams {
  file: FilePart;
  angle: 0 | 90 | 180 | 270 | -90 | -180 | -270;
  firstPage?: number;
  lastPage?: number;
}

export class PdfApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "PdfApiError";
    this.status = status;
    this.body = body;
  }
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/v1/add_password", operationId: "addPasswordV1" },
  { method: "POST", path: "/v1/add_restrictions", operationId: "addRestrictionsV1" },
  { method: "POST", path: "/v1/add_watermark/image", operationId: "addImageWatermarkV1" },
  { method: "POST", path: "/v1/add_watermark/text", operationId: "addTextWatermarkV1" },
  { method: "POST", path: "/v1/extract_pages", operationId: "extractPagesV1" },
  { method: "POST", path: "/v1/merge_documents", operationId: "mergeDocumentsV1" },
  { method: "POST", path: "/v1/remove_pages", operationId: "removePagesV1" },
  { method: "POST", path: "/v1/remove_password", operationId: "removePasswordV1" },
  { method: "POST", path: "/v1/remove_restrictions", operationId: "removeRestrictionsV1" },
  { method: "POST", path: "/v1/remove_signatures", operationId: "removeSignaturesV1" },
  { method: "POST", path: "/v1/reverse_pages", operationId: "reversePagesV1" },
  { method: "POST", path: "/v1/rotate_pages", operationId: "rotatePagesV1" },
];

const DEFAULT_BASE_URL = "https://api.pdfblocks.com";
const FILE_NAME = "document.pdf";

function resolveUrl(baseUrl: string, path: string): URL {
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
  return url;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function toBlob(value: FilePart): Blob {
  if (value instanceof Blob) return value;
  if (value instanceof ArrayBuffer) return new Blob([value]);
  const buffer = new ArrayBuffer(value.byteLength);
  new Uint8Array(buffer).set(value);
  return new Blob([buffer]);
}

function appendValue(form: FormData, key: string, value: FormValue): void {
  if (value === undefined) return;
  if (Array.isArray(value)) {
    for (const item of value) {
      appendValue(form, key, item);
    }
    return;
  }
  if (value instanceof Blob || value instanceof ArrayBuffer || value instanceof Uint8Array) {
    form.append(key, toBlob(value), FILE_NAME);
    return;
  }
  form.append(key, String(value));
}

function buildForm(fields: Record<string, FormValue>): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    appendValue(form, key, value);
  }
  return form;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function readErrorBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export class PdfBlocksClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = { ...(options.headers ?? {}) };
    if (options.apiKey) {
      this.headers["X-Api-Key"] = options.apiKey;
    }
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private async request(path: string, fields: Record<string, FormValue>): Promise<PdfResult> {
    const url = resolveUrl(this.baseUrl, path).toString();
    const body = buildForm(fields);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body,
          signal: controller.signal,
        });
        if (response.ok) {
          const contentType = response.headers.get("Content-Type") ?? "application/pdf";
          const bytes = new Uint8Array(await response.arrayBuffer());
          return { contentType, bytes };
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
        const errorBody = await readErrorBody(response);
        throw new PdfApiError(`HTTP ${response.status}`, response.status, errorBody);
      } catch (error) {
        lastError = error;
        if (error instanceof PdfApiError && error.status < 500 && error.status !== 429) {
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

  /** Protect a PDF document with a password (POST /v1/add_password). */
  addPassword(params: AddPasswordParams): Promise<PdfResult> {
    return this.request("/v1/add_password", {
      file: params.file,
      password: params.password,
      encryption_algorithm: params.encryptionAlgorithm,
    });
  }

  /** Add copy/print/modify restrictions to a PDF (POST /v1/add_restrictions). */
  addRestrictions(params: AddRestrictionsParams): Promise<PdfResult> {
    return this.request("/v1/add_restrictions", {
      file: params.file,
      owner_password: params.ownerPassword,
      user_password: params.userPassword,
      encryption_algorithm: params.encryptionAlgorithm,
      allow_accessibility: params.allowAccessibility,
      allow_assemble_document: params.allowAssembleDocument,
      allow_change_content: params.allowChangeContent,
      allow_comment_and_fill_form: params.allowCommentAndFillForm,
      allow_copy_content: params.allowCopyContent,
      allow_fill_form: params.allowFillForm,
      allow_print: params.allowPrint,
      allow_print_high_resolution: params.allowPrintHighResolution,
    });
  }

  /** Add an image watermark to each page (POST /v1/add_watermark/image). */
  addImageWatermark(params: AddImageWatermarkParams): Promise<PdfResult> {
    return this.request("/v1/add_watermark/image", {
      file: params.file,
      image: params.image,
      margin: params.margin,
      transparency: params.transparency,
    });
  }

  /** Add a text watermark to each page (POST /v1/add_watermark/text). */
  addTextWatermark(params: AddTextWatermarkParams): Promise<PdfResult> {
    return this.request("/v1/add_watermark/text", {
      file: params.file,
      line_1: params.line1,
      line_2: params.line2,
      line_3: params.line3,
      color: params.color,
      margin: params.margin,
      template: params.template,
      transparency: params.transparency,
    });
  }

  /** Extract a page range from a PDF (POST /v1/extract_pages). */
  extractPages(params: PageRangeParams): Promise<PdfResult> {
    return this.request("/v1/extract_pages", {
      file: params.file,
      first_page: params.firstPage,
      last_page: params.lastPage,
    });
  }

  /** Merge several PDF documents into one (POST /v1/merge_documents). */
  mergeDocuments(params: MergeDocumentsParams): Promise<PdfResult> {
    return this.request("/v1/merge_documents", { file: params.file });
  }

  /** Remove a page range from a PDF (POST /v1/remove_pages). */
  removePages(params: PageRangeParams): Promise<PdfResult> {
    return this.request("/v1/remove_pages", {
      file: params.file,
      first_page: params.firstPage,
      last_page: params.lastPage,
    });
  }

  /** Remove the password from an encrypted PDF (POST /v1/remove_password). */
  removePassword(params: RemovePasswordParams): Promise<PdfResult> {
    return this.request("/v1/remove_password", {
      file: params.file,
      password: params.password,
    });
  }

  /** Remove all restrictions from a PDF (POST /v1/remove_restrictions). */
  removeRestrictions(params: SingleFileParams): Promise<PdfResult> {
    return this.request("/v1/remove_restrictions", { file: params.file });
  }

  /** Remove cryptographic signatures from a PDF (POST /v1/remove_signatures). */
  removeSignatures(params: SingleFileParams): Promise<PdfResult> {
    return this.request("/v1/remove_signatures", { file: params.file });
  }

  /** Reverse the page order of a PDF (POST /v1/reverse_pages). */
  reversePages(params: SingleFileParams): Promise<PdfResult> {
    return this.request("/v1/reverse_pages", { file: params.file });
  }

  /** Rotate a page range of a PDF (POST /v1/rotate_pages). */
  rotatePages(params: RotatePagesParams): Promise<PdfResult> {
    return this.request("/v1/rotate_pages", {
      file: params.file,
      angle: params.angle,
      first_page: params.firstPage,
      last_page: params.lastPage,
    });
  }
}

export function createClient(options: ClientOptions = {}): PdfBlocksClient {
  return new PdfBlocksClient(options);
}
