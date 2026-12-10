/**
 * Zero-dependency TypeScript SDK for the Cnab Online API
 * (`apisguru-apis-cnab-online.herokuapp.com-1.0.0-swagger`).
 *
 * The API processes Brazilian CNAB bank return files: a file is uploaded once,
 * then its basic information, raw lines and payment occurrences are queried by
 * the temporary id returned from the upload.
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers`, `FormData`, `Blob`
 * and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/file", operationId: "post_file" },
  { method: "GET", path: "/file/{fileId}", operationId: "get_file" },
  { method: "GET", path: "/file/{fileId}/lines", operationId: "get_file_lines" },
  { method: "GET", path: "/file/{fileId}/occurrences", operationId: "get_file_occurrences" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Basic attributes of an uploaded CNAB file. */
export interface FileAttributes {
  readonly account_number?: string;
  readonly bank_code?: number;
  readonly bank_name?: string;
  readonly company_name?: string;
  readonly generation_date?: string;
  readonly name?: string;
}

/** JSON:API resource describing an uploaded CNAB file. */
export interface FileResource {
  readonly id?: string;
  readonly type?: string;
  readonly attributes?: FileAttributes;
}

/** A single recognised field of a raw CNAB line. */
export interface IdentifiedField {
  readonly name?: string;
  readonly start?: number;
  readonly end?: number;
  readonly value?: string;
}

/** Attributes of a raw CNAB line. */
export interface LineAttributes {
  readonly raw_text?: string;
  readonly identified_fields?: readonly IdentifiedField[];
}

/** JSON:API resource describing one raw line of a CNAB file. */
export interface LineResource {
  readonly id?: string;
  readonly type?: string;
  readonly attributes?: LineAttributes;
}

/** Attributes of one payment occurrence (boleto settlement) in a CNAB file. */
export interface OccurrenceAttributes {
  readonly agency?: string;
  readonly bank_tax?: number;
  readonly charged_agency?: string;
  readonly code?: string;
  readonly code_name?: string;
  readonly credit_date?: string;
  readonly discount_value?: number;
  readonly document_number?: string;
  readonly due_date?: string;
  readonly iof_tax?: number;
  readonly is_dda?: string;
  readonly is_payment?: boolean;
  readonly is_rejected_payment?: boolean;
  readonly liquidation_code?: string;
  readonly liquidation_description?: string;
  readonly mulct_value?: string;
  readonly occurrence_date?: string;
  readonly others_credits_value?: number;
  readonly our_number?: string;
  readonly payer_allegation?: string;
  readonly rebate_value?: number;
  readonly received_value?: number;
  readonly sequencial_number?: number;
  readonly title_value?: number;
  readonly wallet?: string;
}

/** JSON:API resource describing one payment occurrence. */
export interface OccurrenceResource {
  readonly id?: number;
  readonly type?: string;
  readonly attributes?: OccurrenceAttributes;
}

/** JSON:API envelope returned by every endpoint of this API. */
export interface Envelope<T> {
  readonly data?: T;
}

/** One entry of the API error payload (`components.schemas.Error`). */
export interface ErrorDetail {
  readonly title?: string;
  readonly detail?: string;
}

/** Error payload returned by the API for unexpected failures. */
export interface ErrorPayload {
  readonly errors?: readonly ErrorDetail[];
}

/** Binary content accepted by {@link OrchidClient.uploadFile}. */
export type UploadContent = Blob | ArrayBuffer | Uint8Array | string;

/** Parameters accepted by {@link OrchidClient.uploadFile}. */
export interface UploadFileParams {
  /** CNAB file content (binary or textual). */
  file: UploadContent;
  /** File name reported to the API (default `cnab.txt`). */
  filename?: string;
  /** MIME type used when wrapping raw bytes (default `application/octet-stream`). */
  contentType?: string;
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

const DEFAULT_BASE_URL = "https://cnab-online.herokuapp.com/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(name: string, value: string): string {
  if (typeof value !== "string" || /[\r\n]/.test(value)) {
    throw new Error(`Invalid path parameter "${name}"`);
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0 || encoded === "." || encoded === "..") {
    throw new Error(`Invalid path parameter "${name}"`);
  }
  return encoded;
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

function toBlob(params: UploadFileParams): Blob {
  const { file } = params;
  const type =
    params.contentType ?? (typeof file === "string" ? "text/plain" : "application/octet-stream");
  if (typeof file === "string") {
    return new Blob([file], { type });
  }
  if (file instanceof Blob) {
    return file;
  }
  if (file instanceof Uint8Array) {
    const copy = new Uint8Array(file.length);
    copy.set(file);
    return new Blob([copy], { type });
  }
  return new Blob([file], { type });
}

/**
 * Typed client for the Cnab Online API.
 *
 * @example
 * const client = new OrchidClient();
 * const uploaded = await client.uploadFile({ file: cnabBytes, filename: "retorno.txt" });
 * const occurrences = await client.getFileOccurrences(uploaded.data?.id ?? "");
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
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const resolved = relative.replace(/\{(\w+)\}/g, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter "${name}"`);
      }
      return encodeSegment(name, value);
    });
    const url = new URL(`${base}${resolved}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /file` — upload a CNAB file and receive its temporary id. */
  async uploadFile(
    params: UploadFileParams,
    options: RequestOptions = {}
  ): Promise<Envelope<FileResource>> {
    const form = new FormData();
    form.append("file", toBlob(params), params.filename ?? "cnab.txt");
    return this.request<Envelope<FileResource>>("POST", "/file", { body: form }, options);
  }

  /** `GET /file/{fileId}` — basic information of a previously processed file. */
  async getFile(fileId: string, options: RequestOptions = {}): Promise<Envelope<FileResource>> {
    return this.request<Envelope<FileResource>>(
      "GET",
      "/file/{fileId}",
      { pathParams: { fileId } },
      options
    );
  }

  /** `GET /file/{fileId}/lines` — every raw line with its recognised fields. */
  async getFileLines(
    fileId: string,
    options: RequestOptions = {}
  ): Promise<Envelope<readonly LineResource[]>> {
    return this.request<Envelope<readonly LineResource[]>>(
      "GET",
      "/file/{fileId}/lines",
      { pathParams: { fileId } },
      options
    );
  }

  /** `GET /file/{fileId}/occurrences` — boleto settlements and other occurrences. */
  async getFileOccurrences(
    fileId: string,
    options: RequestOptions = {}
  ): Promise<Envelope<readonly OccurrenceResource[]>> {
    return this.request<Envelope<readonly OccurrenceResource[]>>(
      "GET",
      "/file/{fileId}/occurrences",
      { pathParams: { fileId } },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    init: {
      pathParams?: Record<string, string>;
      query?: Record<string, QueryValue>;
      body?: BodyInit;
    },
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, init.pathParams, init.query);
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

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: init.body,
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
