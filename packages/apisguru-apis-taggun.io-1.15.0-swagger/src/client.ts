/**
 * Zero-dependency TypeScript SDK for the TAGGUN Receipt OCR Scanning API
 * (`apisguru-apis-taggun.io-1.15.0-swagger`).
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
  { method: "POST", path: "/api/account/v1/feedback", operationId: "postApiAccountV1Feedback" },
  { method: "POST", path: "/api/account/v1/merchantname/add", operationId: "postApiAccountV1MerchantnameAdd" },
  { method: "POST", path: "/api/receipt/v1/match/file", operationId: "postApiReceiptV1MatchFile" },
  { method: "POST", path: "/api/receipt/v1/simple/encoded", operationId: "postApiReceiptV1SimpleEncoded" },
  { method: "POST", path: "/api/receipt/v1/simple/file", operationId: "postApiReceiptV1SimpleFile" },
  { method: "POST", path: "/api/receipt/v1/simple/storage", operationId: "postApiReceiptV1SimpleStorage" },
  { method: "POST", path: "/api/receipt/v1/simple/url", operationId: "postApiReceiptV1SimpleUrl" },
  { method: "POST", path: "/api/receipt/v1/verbose/encoded", operationId: "postApiReceiptV1VerboseEncoded" },
  { method: "POST", path: "/api/receipt/v1/verbose/file", operationId: "postApiReceiptV1VerboseFile" },
  { method: "POST", path: "/api/receipt/v1/verbose/storage", operationId: "postApiReceiptV1VerboseStorage" },
  { method: "POST", path: "/api/receipt/v1/verbose/url", operationId: "postApiReceiptV1VerboseUrl" },
  { method: "POST", path: "/api/validation/v1/campaign/file", operationId: "postApiValidationV1CampaignFile" },
  {
    method: "POST",
    path: "/api/validation/v1/campaign/product-validation/file",
    operationId: "postApiValidationV1CampaignProductvalidationFile",
  },
  {
    method: "POST",
    path: "/api/validation/v1/campaign/settings/create/{campaignId}",
    operationId: "postApiValidationV1CampaignSettingsCreateCampaignid",
  },
  {
    method: "DELETE",
    path: "/api/validation/v1/campaign/settings/delete/{campaignId}",
    operationId: "deleteApiValidationV1CampaignSettingsDeleteCampaignid",
  },
  {
    method: "GET",
    path: "/api/validation/v1/campaign/settings/list",
    operationId: "getApiValidationV1CampaignSettingsList",
  },
  {
    method: "PUT",
    path: "/api/validation/v1/campaign/settings/update/{campaignId}",
    operationId: "putApiValidationV1CampaignSettingsUpdateCampaignid",
  },
  {
    method: "GET",
    path: "/api/validation/v1/campaign/settings/{campaignId}",
    operationId: "getApiValidationV1CampaignSettingsCampaignid",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted in a multipart form field. */
export type FormValue = string | number | boolean | Blob | readonly string[] | undefined;

/** Supported transcription language hints. */
export type Language = "en" | "es" | "fr" | "jp" | "he" | "iw" | "et" | "lv" | "lt" | "fi" | "el" | "zh";

/** A detected receipt field with its OCR provenance. */
export interface ReceiptField {
  readonly confidenceLevel?: number;
  readonly data?: unknown;
  readonly index?: number;
  readonly keyword?: string;
  readonly regions?: unknown;
  readonly text?: string;
}

/** Generic JSON object returned by endpoints without a modelled payload. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Compact receipt transcription. */
export interface ReceiptResult extends JsonObject {
  readonly confidenceLevel?: number;
  readonly date?: ReceiptField;
  readonly error?: string;
  readonly merchantAddress?: ReceiptField;
  readonly merchantCity?: ReceiptField;
  readonly merchantCountryCode?: ReceiptField;
  readonly merchantName?: ReceiptField;
  readonly merchantPostalCode?: ReceiptField;
  readonly merchantState?: ReceiptField;
  readonly merchantTypes?: ReceiptField;
  readonly taxAmount?: ReceiptField;
  readonly totalAmount?: ReceiptField;
}

/** Detailed receipt transcription with entities and line items. */
export interface ReceiptVerboseResult extends ReceiptResult {
  readonly elapsed?: number;
  readonly entities?: JsonObject;
  readonly itemsCount?: ReceiptField;
  readonly lineAmounts?: readonly string[];
  readonly location?: JsonObject;
  readonly paymentType?: ReceiptField;
  readonly text?: JsonObject;
}

/** Receipt-to-keyword matching result. */
export interface ReceiptMatchResult extends JsonObject {
  readonly confidenceLevel?: number;
  readonly date?: ReceiptField;
  readonly error?: string;
  readonly match?: ReceiptField;
}

/** Simple acknowledgement payload. */
export interface Result {
  readonly result?: string;
}

/** Error payload returned with HTTP 400. */
export interface BadRequestError {
  readonly error?: string;
  readonly message?: string;
  readonly statusCode?: number;
}

/** Feedback payload for manually verified receipt data. */
export interface ReceiptFeedbackAddPayload {
  referenceId: string;
  currencyCode?: string;
  date?: string;
  masterCategory?: string;
  merchantName?: string;
  taxAmount?: number;
  totalAmount?: number;
}

/** Merchant-name training payload. */
export interface MerchantNameAddPayload {
  merchantName: string;
}

/** Base64 encoded image payload. */
export interface JsonPayload {
  image: string;
  filename: string;
  contentType: string;
  extractTime?: boolean;
  ignoreMerchantName?: string;
  incognito?: boolean;
  ipAddress?: string;
  language?: Language;
  near?: string;
  referenceId?: string;
  refresh?: boolean;
  subAccountId?: string;
}

/** Previously stored receipt payload. */
export interface StoragePayload {
  md5: string;
  contentType: string;
  extractTime?: boolean;
  ignoreMerchantName?: string;
  ipAddress?: string;
  language?: Language;
  near?: string;
  referenceId?: string;
  refresh?: boolean;
  subAccountId?: string;
}

/** Remote receipt URL payload. */
export interface UrlPayload {
  url: string;
  extractTime?: boolean;
  headers?: Record<string, string>;
  ignoreMerchantName?: string;
  incognito?: boolean;
  ipAddress?: string;
  language?: Language;
  near?: string;
  referenceId?: string;
  refresh?: boolean;
  subAccountId?: string;
}

/** Shared options of the receipt image upload endpoints. */
export interface FileUploadOptions {
  file: Blob;
  incognito?: boolean;
  ipAddress?: string;
  language?: Language;
  near?: string;
  referenceId?: string;
  refresh?: boolean;
  subAccountId?: string;
  ignoreMerchantName?: string;
  extractTime?: boolean;
  filename?: string;
}

/** Options of the deprecated receipt matching upload. */
export interface MatchFileOptions extends FileUploadOptions {
  primaryKeywords?: readonly string[];
  secondaryKeywords?: readonly string[];
  stopWords?: readonly string[];
}

/** Numeric range used by campaign validation settings. */
export interface Range {
  min: number;
  max: number;
  skip?: boolean;
}

/** Date period used by campaign validation settings. */
export interface DatePeriod {
  start: string;
  end: string;
}

/** Campaign validation settings payload. */
export interface CampaignSettings {
  balanceOwing?: Range;
  date?: DatePeriod;
  merchantNames?: { list?: readonly string[]; returnFromTheList?: boolean; skip?: boolean };
  productCodes?: { list?: readonly string[]; skip?: boolean };
  productLineItems?: { names?: readonly string[]; quantity?: Range; totalPrice?: Range; skip?: boolean };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the required `apikey` header. */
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

const DEFAULT_BASE_URL = "https://api.taggun.io";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function guardHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function guardPathParam(value: string): string {
  if (value.length === 0 || value.includes("/") || value.includes("\\") || value.includes("..")) {
    throw new Error("Invalid path parameter");
  }
  return encodeURIComponent(value);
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

function toFormData(fields: Record<string, FormValue>): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) {
      continue;
    }
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      form.append(key, String(value));
    } else if (value instanceof Blob) {
      form.append(key, value);
    } else {
      for (const item of value) {
        form.append(key, item);
      }
    }
  }
  return form;
}

/**
 * Typed client for the TAGGUN Receipt OCR Scanning API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.TAGGUN_API_KEY });
 * const receipt = await client.transcribeSimpleUrl({ url: "https://example.test/receipt.jpg" });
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

  /** `POST /api/account/v1/feedback` — add manually verified receipt data. */
  addFeedback(body: ReceiptFeedbackAddPayload, options: RequestOptions = {}): Promise<Result> {
    return this.send<Result>("POST", "/api/account/v1/feedback", {}, JSON.stringify(body), options);
  }

  /** `POST /api/account/v1/merchantname/add` — add a merchant name keyword. */
  addMerchantName(body: MerchantNameAddPayload, options: RequestOptions = {}): Promise<Result> {
    return this.send<Result>("POST", "/api/account/v1/merchantname/add", {}, JSON.stringify(body), options);
  }

  /** `POST /api/receipt/v1/match/file` (deprecated) — match an uploaded receipt. */
  matchReceiptFile(params: MatchFileOptions, options: RequestOptions = {}): Promise<ReceiptMatchResult> {
    return this.send<ReceiptMatchResult>(
      "POST",
      "/api/receipt/v1/match/file",
      {},
      toFormData({
        file: params.file,
        refresh: params.refresh,
        incognito: params.incognito,
        ipAddress: params.ipAddress,
        primaryKeywords: params.primaryKeywords,
        secondaryKeywords: params.secondaryKeywords,
        stopWords: params.stopWords,
        language: params.language,
      }),
      options
    );
  }

  /** `POST /api/receipt/v1/simple/encoded` — transcribe a base64 image. */
  transcribeSimpleEncoded(body: JsonPayload, options: RequestOptions = {}): Promise<ReceiptResult> {
    return this.send<ReceiptResult>("POST", "/api/receipt/v1/simple/encoded", {}, JSON.stringify(body), options);
  }

  /** `POST /api/receipt/v1/simple/file` — transcribe an uploaded receipt. */
  transcribeSimpleFile(params: FileUploadOptions, options: RequestOptions = {}): Promise<ReceiptResult> {
    return this.send<ReceiptResult>(
      "POST",
      "/api/receipt/v1/simple/file",
      {},
      toFormData(this.uploadFields(params)),
      options
    );
  }

  /** `POST /api/receipt/v1/simple/storage` (deprecated) — transcribe a stored receipt. */
  transcribeSimpleStorage(body: StoragePayload, options: RequestOptions = {}): Promise<ReceiptResult> {
    return this.send<ReceiptResult>("POST", "/api/receipt/v1/simple/storage", {}, JSON.stringify(body), options);
  }

  /** `POST /api/receipt/v1/simple/url` — transcribe a receipt from a URL. */
  transcribeSimpleUrl(body: UrlPayload, options: RequestOptions = {}): Promise<ReceiptResult> {
    return this.send<ReceiptResult>("POST", "/api/receipt/v1/simple/url", {}, JSON.stringify(body), options);
  }

  /** `POST /api/receipt/v1/verbose/encoded` — verbose transcription of a base64 image. */
  transcribeVerboseEncoded(body: JsonPayload, options: RequestOptions = {}): Promise<ReceiptVerboseResult> {
    return this.send<ReceiptVerboseResult>(
      "POST",
      "/api/receipt/v1/verbose/encoded",
      {},
      JSON.stringify(body),
      options
    );
  }

  /** `POST /api/receipt/v1/verbose/file` — verbose transcription of an upload. */
  transcribeVerboseFile(params: FileUploadOptions, options: RequestOptions = {}): Promise<ReceiptVerboseResult> {
    return this.send<ReceiptVerboseResult>(
      "POST",
      "/api/receipt/v1/verbose/file",
      {},
      toFormData(this.uploadFields(params)),
      options
    );
  }

  /** `POST /api/receipt/v1/verbose/storage` (deprecated) — verbose transcription of a stored receipt. */
  transcribeVerboseStorage(body: StoragePayload, options: RequestOptions = {}): Promise<ReceiptVerboseResult> {
    return this.send<ReceiptVerboseResult>(
      "POST",
      "/api/receipt/v1/verbose/storage",
      {},
      JSON.stringify(body),
      options
    );
  }

  /** `POST /api/receipt/v1/verbose/url` — verbose transcription from a URL. */
  transcribeVerboseUrl(body: UrlPayload, options: RequestOptions = {}): Promise<ReceiptVerboseResult> {
    return this.send<ReceiptVerboseResult>("POST", "/api/receipt/v1/verbose/url", {}, JSON.stringify(body), options);
  }

  /** `POST /api/validation/v1/campaign/file` — validate a receipt against a campaign. */
  async validateCampaignFile(
    params: FileUploadOptions & { campaignId: string },
    options: RequestOptions = {}
  ): Promise<string> {
    return this.send<string>(
      "POST",
      "/api/validation/v1/campaign/file",
      {},
      toFormData({ ...this.uploadFields(params), campaignId: params.campaignId }),
      options
    );
  }

  /** `POST /api/validation/v1/campaign/product-validation/file` — validate product numbers. */
  async validateCampaignProductFile(
    params: FileUploadOptions & { productVerificationNumber: string },
    options: RequestOptions = {}
  ): Promise<string> {
    return this.send<string>(
      "POST",
      "/api/validation/v1/campaign/product-validation/file",
      {},
      toFormData({ ...this.uploadFields(params), productVerificationNumber: params.productVerificationNumber }),
      options
    );
  }

  /** `POST /api/validation/v1/campaign/settings/create/{campaignId}` — create campaign settings. */
  async createCampaignSettings(
    campaignId: string,
    body: CampaignSettings,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>(
      "POST",
      `/api/validation/v1/campaign/settings/create/${guardPathParam(campaignId)}`,
      {},
      JSON.stringify(body),
      options
    );
  }

  /** `DELETE /api/validation/v1/campaign/settings/delete/{campaignId}` — delete campaign settings. */
  async deleteCampaignSettings(campaignId: string, options: RequestOptions = {}): Promise<void> {
    return this.send<void>(
      "DELETE",
      `/api/validation/v1/campaign/settings/delete/${guardPathParam(campaignId)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /api/validation/v1/campaign/settings/list` — list campaign setting IDs. */
  listCampaignSettings(options: RequestOptions = {}): Promise<readonly string[]> {
    return this.send<readonly string[]>("GET", "/api/validation/v1/campaign/settings/list", {}, undefined, options);
  }

  /** `PUT /api/validation/v1/campaign/settings/update/{campaignId}` — update campaign settings. */
  async updateCampaignSettings(
    campaignId: string,
    body: CampaignSettings,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>(
      "PUT",
      `/api/validation/v1/campaign/settings/update/${guardPathParam(campaignId)}`,
      {},
      JSON.stringify(body),
      options
    );
  }

  /** `GET /api/validation/v1/campaign/settings/{campaignId}` — get campaign settings. */
  async getCampaignSettings(campaignId: string, options: RequestOptions = {}): Promise<CampaignSettings> {
    return this.send<CampaignSettings>(
      "GET",
      `/api/validation/v1/campaign/settings/${guardPathParam(campaignId)}`,
      {},
      undefined,
      options
    );
  }

  private uploadFields(params: FileUploadOptions): Record<string, FormValue> {
    return {
      file: params.file,
      filename: params.filename,
      refresh: params.refresh,
      incognito: params.incognito,
      ipAddress: params.ipAddress,
      near: params.near,
      ignoreMerchantName: params.ignoreMerchantName,
      language: params.language,
      extractTime: params.extractTime,
      subAccountId: params.subAccountId,
      referenceId: params.referenceId,
    };
  }

  private async send<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: BodyInit | undefined,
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
          headers.set(key, guardHeader(value));
        }
        headers.set("Accept", "application/json");
        if (typeof body === "string") {
          headers.set("Content-Type", "application/json");
        }
        if (this.apiKey !== undefined) {
          headers.set("apikey", guardHeader(this.apiKey));
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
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
