/**
 * Zero-dependency TypeScript SDK for the Google Cloud Support API v2
 * (`apisguru-apis-googleapis.com-cloudsupport-v2-openapi`).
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
  { method: "GET", path: "/v2/caseClassifications:search", operationId: "cloudsupport.caseClassifications.search" },
  { method: "GET", path: "/v2/{name}", operationId: "cloudsupport.cases.get" },
  { method: "PATCH", path: "/v2/{name}", operationId: "cloudsupport.cases.patch" },
  { method: "POST", path: "/v2/{name}:close", operationId: "cloudsupport.cases.close" },
  { method: "GET", path: "/v2/{name}:download", operationId: "cloudsupport.media.download" },
  { method: "POST", path: "/v2/{name}:escalate", operationId: "cloudsupport.cases.escalate" },
  { method: "GET", path: "/v2/{parent}/attachments", operationId: "cloudsupport.cases.attachments.list" },
  { method: "POST", path: "/v2/{parent}/attachments", operationId: "cloudsupport.media.upload" },
  { method: "GET", path: "/v2/{parent}/cases", operationId: "cloudsupport.cases.list" },
  { method: "POST", path: "/v2/{parent}/cases", operationId: "cloudsupport.cases.create" },
  { method: "GET", path: "/v2/{parent}/cases:search", operationId: "cloudsupport.cases.search" },
  { method: "GET", path: "/v2/{parent}/comments", operationId: "cloudsupport.cases.comments.list" },
  { method: "POST", path: "/v2/{parent}/comments", operationId: "cloudsupport.cases.comments.create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Google API system parameters shared by every operation. */
export interface CommonParams {
  xgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

/** Map {@link CommonParams} onto their wire-level query parameter names. */
export function commonQuery(common: CommonParams): Record<string, QueryValue> {
  return {
    "$.xgafv": common.xgafv,
    access_token: common.accessToken,
    alt: common.alt,
    callback: common.callback,
    fields: common.fields,
    key: common.key,
    oauth_token: common.oauthToken,
    prettyPrint: common.prettyPrint,
    quotaUser: common.quotaUser,
    upload_protocol: common.uploadProtocol,
    uploadType: common.uploadType,
  };
}

/** An Actor represents an entity that performed an action. */
export interface Actor {
  displayName?: string;
  email?: string;
  googleSupport?: boolean;
  username?: string;
}

/** A Case Classification represents the topic that a case is about. */
export interface CaseClassification {
  displayName?: string;
  id?: string;
}

/** Attachment metadata for a file uploaded to a case. */
export interface Attachment {
  createTime?: string;
  creator?: Actor;
  filename?: string;
  mimeType?: string;
  name?: string;
  sizeBytes?: string;
}

/** Case comments are the main way Google Support communicates with a user. */
export interface Comment {
  body?: string;
  createTime?: string;
  creator?: Actor;
  name?: string;
  plainTextBody?: string;
}

/** Priority of a support case. */
export type CasePriority = "PRIORITY_UNSPECIFIED" | "P0" | "P1" | "P2" | "P3" | "P4";

/** Current status of a support case. */
export type CaseState =
  | "STATE_UNSPECIFIED"
  | "NEW"
  | "IN_PROGRESS_GOOGLE_SUPPORT"
  | "ACTION_REQUIRED"
  | "SOLUTION_PROVIDED"
  | "CLOSED";

/** A Case contains the details of a support case. */
export interface Case {
  classification?: CaseClassification;
  contactEmail?: string;
  createTime?: string;
  creator?: Actor;
  description?: string;
  displayName?: string;
  escalated?: boolean;
  languageCode?: string;
  name?: string;
  priority?: CasePriority;
  state?: CaseState;
  subscriberEmailAddresses?: string[];
  testCase?: boolean;
  timeZone?: string;
  updateTime?: string;
}

/** Reason why a case is being escalated. */
export type EscalationReason = "REASON_UNSPECIFIED" | "RESOLUTION_TIME" | "TECHNICAL_EXPERTISE" | "BUSINESS_IMPACT";

/** An escalation of a support case. */
export interface Escalation {
  justification?: string;
  reason?: EscalationReason;
}

/** The request message for the EscalateCase endpoint. */
export interface EscalateCaseRequest {
  escalation?: Escalation;
}

/** The request message for the CloseCase endpoint. */
export type CloseCaseRequest = Record<string, unknown>;

/** The request message for the CreateAttachment endpoint. */
export interface CreateAttachmentRequest {
  attachment?: Attachment;
}

/** Response of `caseClassifications.search`. */
export interface SearchCaseClassificationsResponse {
  caseClassifications?: CaseClassification[];
  nextPageToken?: string;
}

/** Response of `cases.search`. */
export interface SearchCasesResponse {
  cases?: Case[];
  nextPageToken?: string;
}

/** Response of `cases.list`. */
export interface ListCasesResponse {
  cases?: Case[];
  nextPageToken?: string;
}

/** Response of `cases.attachments.list`. */
export interface ListAttachmentsResponse {
  attachments?: Attachment[];
  nextPageToken?: string;
}

/** Response of `cases.comments.list`. */
export interface ListCommentsResponse {
  comments?: Comment[];
  nextPageToken?: string;
}

/** Media payload metadata returned by download operations. */
export interface Media {
  contentType?: string;
  filename?: string;
  length?: string;
  path?: string;
  token?: string;
}

/** Pagination query parameters. */
export interface PageParams {
  pageSize?: number;
  pageToken?: string;
}

/** Parameters of `cases.list`. */
export interface ListCasesParams extends PageParams {
  filter?: string;
}

/** Parameters of `cases.search` and `caseClassifications.search`. */
export interface SearchParams extends PageParams {
  query?: string;
}

/** Parameters of `cases.patch`. */
export interface UpdateCaseParams {
  updateMask?: string;
}

/** Parameters of `media.upload`. */
export interface UploadAttachmentParams {
  filename?: string;
  mimeType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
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
  common?: CommonParams;
}

/** Low-level operation parameters accepted by {@link OrchidClient.invoke}. */
export interface InvokeParams {
  path?: Readonly<Record<string, string>>;
  query?: Readonly<Record<string, QueryValue>>;
  body?: unknown;
  contentType?: string;
  parse?: "json" | "text";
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

const DEFAULT_BASE_URL = "https://cloudsupport.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, rawName: string): string => {
    const value = params[rawName];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${rawName}`);
    }
    const segments = value.split("/").map((segment: string): string => {
      if (segment === "." || segment === "..") {
        throw new Error(`Illegal path segment in parameter ${rawName}`);
      }
      return encodeURIComponent(segment);
    });
    return segments.join("/");
  });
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

/**
 * Typed client for the Google Cloud Support API v2.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const supportCase = await client.getCase("projects/p/cases/16033687");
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

  /** Execute one OpenAPI operation against a path template such as `/v2/{name}`. */
  async invoke<T>(method: string, pathTemplate: string, params: InvokeParams = {}, options: RequestOptions = {}): Promise<T> {
    const path = fillPath(pathTemplate, params.path ?? {});
    const common: CommonParams = { ...(options.common ?? {}) };
    if (common.key === undefined && this.apiKey !== undefined) {
      common.key = this.apiKey;
    }
    const query: Record<string, QueryValue> = { ...commonQuery(common), ...(params.query ?? {}) };
    const url = this.buildUrl(path, query);
    const parse = params.parse ?? "json";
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
        headers.set("Accept", parse === "text" ? "*/*" : "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (params.body !== undefined) {
          headers.set("Content-Type", params.contentType ?? "application/json");
          init.body = typeof params.body === "string" ? params.body : JSON.stringify(params.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed: unknown = parse === "text" ? text : parseBody(text, response.ok);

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

  /** `GET /v2/caseClassifications:search` - retrieve valid case classifications. */
  async searchCaseClassifications(
    params: SearchParams = {},
    options: RequestOptions = {}
  ): Promise<SearchCaseClassificationsResponse> {
    return this.invoke<SearchCaseClassificationsResponse>(
      "GET",
      "/v2/caseClassifications:search",
      { query: { pageSize: params.pageSize, pageToken: params.pageToken, query: params.query } },
      options
    );
  }

  /** `GET /v2/{name}` - retrieve a case. */
  async getCase(name: string, options: RequestOptions = {}): Promise<Case> {
    return this.invoke<Case>("GET", "/v2/{name}", { path: { name } }, options);
  }

  /** `PATCH /v2/{name}` - update the mutable fields of a case. */
  async patchCase(name: string, body: Case, params: UpdateCaseParams = {}, options: RequestOptions = {}): Promise<Case> {
    return this.invoke<Case>(
      "PATCH",
      "/v2/{name}",
      { path: { name }, query: { updateMask: params.updateMask }, body },
      options
    );
  }

  /** `POST /v2/{name}:close` - close a case. */
  async closeCase(name: string, body: CloseCaseRequest = {}, options: RequestOptions = {}): Promise<Case> {
    return this.invoke<Case>("POST", "/v2/{name}:close", { path: { name }, body }, options);
  }

  /** `GET /v2/{name}:download` - download a case attachment as raw text. */
  async downloadMedia(name: string, options: RequestOptions = {}): Promise<string> {
    return this.invoke<string>("GET", "/v2/{name}:download", { path: { name }, parse: "text" }, options);
  }

  /** `POST /v2/{name}:escalate` - escalate a case. */
  async escalateCase(name: string, body: EscalateCaseRequest, options: RequestOptions = {}): Promise<Case> {
    return this.invoke<Case>("POST", "/v2/{name}:escalate", { path: { name }, body }, options);
  }

  /** `GET /v2/{parent}/attachments` - list attachments of a case. */
  async listAttachments(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListAttachmentsResponse> {
    return this.invoke<ListAttachmentsResponse>(
      "GET",
      "/v2/{parent}/attachments",
      { path: { parent }, query: { pageSize: params.pageSize, pageToken: params.pageToken } },
      options
    );
  }

  /** `POST /v2/{parent}/attachments` - create a file attachment on a case. */
  async uploadAttachment(
    parent: string,
    body: CreateAttachmentRequest | string,
    params: UploadAttachmentParams = {},
    options: RequestOptions = {}
  ): Promise<Attachment> {
    return this.invoke<Attachment>(
      "POST",
      "/v2/{parent}/attachments",
      {
        path: { parent },
        query: {
          "attachment.filename": params.filename,
          "attachment.mimeType": params.mimeType,
        },
        body,
        contentType: "application/octet-stream",
      },
      options
    );
  }

  /** `GET /v2/{parent}/cases` - list cases directly under a parent. */
  async listCases(parent: string, params: ListCasesParams = {}, options: RequestOptions = {}): Promise<ListCasesResponse> {
    return this.invoke<ListCasesResponse>(
      "GET",
      "/v2/{parent}/cases",
      { path: { parent }, query: { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken } },
      options
    );
  }

  /** `POST /v2/{parent}/cases` - create a case under a parent. */
  async createCase(parent: string, body: Case, options: RequestOptions = {}): Promise<Case> {
    return this.invoke<Case>("POST", "/v2/{parent}/cases", { path: { parent }, body }, options);
  }

  /** `GET /v2/{parent}/cases:search` - search cases under a parent. */
  async searchCases(parent: string, params: SearchParams = {}, options: RequestOptions = {}): Promise<SearchCasesResponse> {
    return this.invoke<SearchCasesResponse>(
      "GET",
      "/v2/{parent}/cases:search",
      { path: { parent }, query: { pageSize: params.pageSize, pageToken: params.pageToken, query: params.query } },
      options
    );
  }

  /** `GET /v2/{parent}/comments` - list comments of a case. */
  async listComments(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListCommentsResponse> {
    return this.invoke<ListCommentsResponse>(
      "GET",
      "/v2/{parent}/comments",
      { path: { parent }, query: { pageSize: params.pageSize, pageToken: params.pageToken } },
      options
    );
  }

  /** `POST /v2/{parent}/comments` - add a comment to a case. */
  async createComment(parent: string, body: Comment, options: RequestOptions = {}): Promise<Comment> {
    return this.invoke<Comment>("POST", "/v2/{parent}/comments", { path: { parent }, body }, options);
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
