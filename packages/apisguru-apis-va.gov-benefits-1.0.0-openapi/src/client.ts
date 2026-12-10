/**
 * Zero-dependency TypeScript SDK for the VA Benefits Intake API
 * (`apisguru-apis-va.gov-benefits-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`,
 * `Uint8Array` and `TextEncoder`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "PUT", path: "/path", operationId: "putBenefitsDocumentUpload" },
  { method: "POST", path: "/uploads", operationId: "postBenefitsDocumentUpload" },
  { method: "POST", path: "/uploads/report", operationId: "getBenefitsDocumentUploadStatusReport" },
  {
    method: "POST",
    path: "/uploads/validate_document",
    operationId: "postBenefitsDocumentUploadValidateDocument",
  },
  { method: "GET", path: "/uploads/{id}", operationId: "getBenefitsDocumentUploadStatus" },
  { method: "GET", path: "/uploads/{id}/download", operationId: "getBenefitsDocumentUploadDownload" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Business line used to route a submission to the correct VBA pipeline. */
export type BusinessLine = "CMP" | "PMC" | "INS" | "EDU" | "VRE" | "BVA" | "FID" | "NCA" | "OTH";

/** Status of a previously initiated document submission. */
export type DocumentUploadStatusValue =
  | "pending"
  | "uploaded"
  | "received"
  | "processing"
  | "success"
  | "vbms"
  | "error";

/** Metadata describing the payload submitted to `PUT /path`. */
export interface DocumentUploadMetadata {
  veteranFirstName: string;
  veteranLastName: string;
  fileNumber: string;
  zipCode: string;
  source: string;
  docType?: string;
  businessLine?: BusinessLine;
}

/** Dimensions of one PDF page set. */
export interface PdfDimensionAttributes {
  height?: number;
  width?: number;
  oversized_pdf?: boolean;
}

/** One attachment of an uploaded payload. */
export interface PdfAttachmentAttributes {
  dimensions?: PdfDimensionAttributes;
  page_count?: number;
}

/** Content summary of an uploaded payload. */
export interface PdfContentAttributes {
  attachments?: readonly PdfAttachmentAttributes[];
  dimensions?: PdfDimensionAttributes;
  page_count?: number;
}

/** Aggregate PDF information for an upload. */
export interface PdfUploadAttributes {
  total_documents?: number;
  total_pages?: number;
  content?: PdfContentAttributes;
  dimensions?: PdfDimensionAttributes;
  attachments?: readonly PdfAttachmentAttributes[];
}

/** Attributes shared by upload status records. */
export interface DocumentUploadStatusAttributes {
  guid?: string;
  status?: DocumentUploadStatusValue;
  code?: string;
  detail?: string;
  message?: string;
  updated_at?: string;
  uploaded_pdf?: PdfUploadAttributes;
}

/** Attributes of a freshly created upload location. */
export interface DocumentUploadAttributes {
  guid?: string;
  status?: DocumentUploadStatusValue;
  location?: string;
  updated_at?: string;
  uploaded_pdf?: PdfUploadAttributes;
  code?: string;
  detail?: string;
}

/** A created upload location (`POST /uploads`). */
export interface DocumentUploadPath {
  id: string;
  type: string;
  attributes: DocumentUploadAttributes;
}

/** A status record for a previously initiated submission. */
export interface DocumentUploadStatus {
  id: string;
  type: string;
  attributes: DocumentUploadStatusAttributes;
}

/** Request body of `POST /uploads/report`. */
export interface DocumentUploadStatusGuidList {
  ids: readonly string[];
}

/** Bulk status report payload. */
export type DocumentUploadStatusReport = readonly DocumentUploadStatus[];

/** Validation error entry returned inside a `422` envelope. */
export interface ErrorModel {
  status: number;
  detail: string;
}

/** Error returned from the document validation endpoint. */
export interface DocumentValidationErrorModel {
  title: string;
  detail: string;
  status: string;
}

/** Error document returned when an upload is rejected. */
export interface DocumentUploadFailure {
  Code?: string;
  Message?: string;
}

/** Successful payload of `POST /uploads/validate_document`. */
export interface DocumentValidationResult {
  type?: string;
  attributes?: { status?: string };
}

/** Result of a `PUT /path` staged upload. */
export interface UploadReceipt {
  status: number;
  etag: string | null;
}

/** Payload submitted to `PUT /path`. */
export interface DocumentUploadPayload {
  metadata: DocumentUploadMetadata;
  content: Uint8Array;
  attachments?: readonly Uint8Array[];
  contentMd5?: string;
  /** Signed location returned by {@link OrchidClient.postBenefitsDocumentUpload}. */
  location?: string;
}

/** Optional parameters of `GET /uploads/{id}`. */
export interface StatusParams {
  /** Sandbox-only header to simulate a status transition. */
  statusOverride?: DocumentUploadStatusValue;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the sandbox server of the OpenAPI document. */
  baseUrl?: string;
  /** Symmetric API token sent in the `apikey` header. */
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
  signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://sandbox-api.va.gov/services/vba_documents/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const encoder = new TextEncoder();

interface MultipartPart {
  name: string;
  contentType: string;
  data: Uint8Array;
}

let boundarySeq = 0;

function nextBoundary(): string {
  boundarySeq += 1;
  return `----OrchidBoundary${boundarySeq.toString(16)}${Math.random().toString(16).slice(2, 10)}`;
}

function headerValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function pathSegment(name: string, value: string): string {
  if (!value || /[/\\]|\.\.|[\r\n]/.test(value)) {
    throw new Error(`Invalid path parameter "${name}": ${value}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseMaybe(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function parseJson<T>(text: string, status: number): T {
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", status, text);
  }
}

function toArrayBuffer(data: Uint8Array): ArrayBuffer {
  const out = new Uint8Array(data.byteLength);
  out.set(data);
  return out.buffer;
}

function multipartBody(parts: readonly MultipartPart[], boundary: string): ArrayBuffer {
  const chunks: Uint8Array[] = [];
  for (const part of parts) {
    chunks.push(
      encoder.encode(
        `--${boundary}\r\nContent-Disposition: form-data; name="${part.name}"\r\n` +
          `Content-Type: ${part.contentType}\r\n\r\n`
      )
    );
    chunks.push(part.data);
    chunks.push(encoder.encode("\r\n"));
  }
  chunks.push(encoder.encode(`--${boundary}--\r\n`));
  let total = 0;
  for (const chunk of chunks) {
    total += chunk.length;
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out.buffer;
}

function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Typed client for the VA Benefits Intake API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.VA_API_KEY });
 * const upload = await client.postBenefitsDocumentUpload();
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(path) || path.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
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

  /** `PUT /path` — stage the multipart document payload at the signed location. */
  async putBenefitsDocumentUpload(
    payload: DocumentUploadPayload,
    options: RequestOptions = {}
  ): Promise<UploadReceipt> {
    const boundary = nextBoundary();
    const parts: MultipartPart[] = [
      {
        name: "metadata",
        contentType: "application/json",
        data: encoder.encode(JSON.stringify(payload.metadata)),
      },
      { name: "content", contentType: "application/pdf", data: payload.content },
    ];
    (payload.attachments ?? []).forEach((attachment, index) => {
      parts.push({
        name: `attachment${index + 1}`,
        contentType: "application/pdf",
        data: attachment,
      });
    });
    const headers: Record<string, string> = {
      "Content-Type": `multipart/form-data; boundary=${boundary}`,
    };
    if (payload.contentMd5) {
      headers["Content-MD5"] = payload.contentMd5;
    }
    const url = payload.location ? this.signedUrl(payload.location) : this.buildUrl("/path");
    const response = await this.execute(
      "PUT",
      url,
      { headers, body: multipartBody(parts, boundary) },
      options
    );
    return { status: response.status, etag: response.headers.get("ETag") };
  }

  /** `POST /uploads` — obtain a location for the subsequent upload. */
  async postBenefitsDocumentUpload(options: RequestOptions = {}): Promise<DocumentUploadPath> {
    const envelope = await this.requestJson<{ data: DocumentUploadPath }>(
      "POST",
      this.buildUrl("/uploads"),
      {},
      options
    );
    return envelope.data;
  }

  /** `POST /uploads/report` — bulk status report for a list of GUIDs. */
  async getBenefitsDocumentUploadStatusReport(
    body: DocumentUploadStatusGuidList,
    options: RequestOptions = {}
  ): Promise<DocumentUploadStatusReport> {
    const envelope = await this.requestJson<{ data: DocumentUploadStatusReport }>(
      "POST",
      this.buildUrl("/uploads/report"),
      { json: { ids: [...body.ids] } },
      options
    );
    return envelope.data;
  }

  /** `POST /uploads/validate_document` — validate one PDF against system requirements. */
  async postBenefitsDocumentUploadValidateDocument(
    document: Uint8Array,
    options: RequestOptions = {}
  ): Promise<DocumentValidationResult> {
    const envelope = await this.requestJson<{ data: DocumentValidationResult }>(
      "POST",
      this.buildUrl("/uploads/validate_document"),
      {
        headers: { "Content-Type": "application/pdf" },
        body: toArrayBuffer(document),
      },
      options
    );
    return envelope.data;
  }

  /** `GET /uploads/{id}` — real-time status of one submission. */
  async getBenefitsDocumentUploadStatus(
    id: string,
    params: StatusParams = {},
    options: RequestOptions = {}
  ): Promise<DocumentUploadStatus> {
    const headers: Record<string, string> = {};
    if (params.statusOverride) {
      headers["Status-Override"] = params.statusOverride;
    }
    const envelope = await this.requestJson<{ data: DocumentUploadStatus }>(
      "GET",
      this.buildUrl(`/uploads/${pathSegment("id", id)}`),
      { headers },
      options
    );
    return envelope.data;
  }

  /** `GET /uploads/{id}/download` — zip of what the server sees for one submission. */
  async getBenefitsDocumentUploadDownload(
    id: string,
    options: RequestOptions = {}
  ): Promise<Uint8Array> {
    const response = await this.execute(
      "GET",
      this.buildUrl(`/uploads/${pathSegment("id", id)}/download`),
      { headers: { Accept: "application/zip" } },
      options
    );
    return new Uint8Array(await response.arrayBuffer());
  }

  private signedUrl(location: string): URL {
    const url = new URL(location);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    return url;
  }

  private async requestJson<T>(
    method: string,
    url: URL,
    init: { headers?: Record<string, string>; json?: unknown; body?: BodyInit },
    options: RequestOptions
  ): Promise<T> {
    const headers: Record<string, string> = { Accept: "application/json", ...init.headers };
    let body: BodyInit | undefined = init.body;
    if (init.json !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(init.json);
    }
    const response = await this.execute(method, url, { headers, body }, options);
    const text = await response.text();
    if (text.length === 0) {
      return {} as T;
    }
    return parseJson<T>(text, response.status);
  }

  private async execute(
    method: string,
    url: URL,
    init: { headers?: Record<string, string>; body?: BodyInit },
    options: RequestOptions
  ): Promise<Response> {
    let lastError: unknown = null;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers(init.headers);
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, headerValue(value));
        }
        if (this.apiKey) {
          headers.set("apikey", headerValue(this.apiKey));
        }
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: init.body,
          signal: controller.signal,
        });
        if (response.ok) {
          return response;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response, attempt, this.baseDelayMs));
          continue;
        }
        const text = await response.text();
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${url.pathname}`,
          response.status,
          parseMaybe(text)
        );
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
    throw lastError instanceof Error
      ? lastError
      : new Error(`Request failed: ${method} ${url.pathname}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
