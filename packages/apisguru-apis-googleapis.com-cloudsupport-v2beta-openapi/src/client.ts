/**
 * Zero-dependency TypeScript SDK for the Google Cloud Support API v2beta
 * (`apisguru-apis-googleapis.com-cloudsupport-v2beta-openapi`).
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
  { method: "GET", path: "/v2beta/caseClassifications:search", operationId: "cloudsupport.caseClassifications.search" },
  { method: "GET", path: "/v2beta/cases:search", operationId: "cloudsupport.cases.search" },
  { method: "GET", path: "/v2beta/{name}", operationId: "cloudsupport.cases.get" },
  { method: "PATCH", path: "/v2beta/{name}", operationId: "cloudsupport.cases.patch" },
  { method: "POST", path: "/v2beta/{name}:close", operationId: "cloudsupport.cases.close" },
  { method: "GET", path: "/v2beta/{name}:download", operationId: "cloudsupport.media.download" },
  { method: "POST", path: "/v2beta/{name}:escalate", operationId: "cloudsupport.cases.escalate" },
  { method: "GET", path: "/v2beta/{parent}/attachments", operationId: "cloudsupport.cases.attachments.list" },
  { method: "POST", path: "/v2beta/{parent}/attachments", operationId: "cloudsupport.media.upload" },
  { method: "GET", path: "/v2beta/{parent}/cases", operationId: "cloudsupport.cases.list" },
  { method: "POST", path: "/v2beta/{parent}/cases", operationId: "cloudsupport.cases.create" },
  { method: "GET", path: "/v2beta/{parent}/comments", operationId: "cloudsupport.cases.comments.list" },
  { method: "POST", path: "/v2beta/{parent}/comments", operationId: "cloudsupport.cases.comments.create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The actor (user or service account) that performed an action on a case. */
export interface Actor {
  displayName?: string;
  email?: string;
  googleSupport?: boolean;
  username?: string;
}

/** A classification describing the topic a case is about. */
export interface CaseClassification {
  displayName?: string;
  id?: string;
  product?: Product;
}

/** The full product a case may be associated with. */
export interface Product {
  productLine?: "PRODUCT_LINE_UNSPECIFIED" | "GOOGLE_CLOUD" | "GOOGLE_MAPS";
  productSubline?: string;
}

/** A support case. */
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
  priority?: "PRIORITY_UNSPECIFIED" | "P0" | "P1" | "P2" | "P3" | "P4";
  severity?: "SEVERITY_UNSPECIFIED" | "S0" | "S1" | "S2" | "S3" | "S4";
  state?: string;
  subscriberEmailAddresses?: string[];
  testCase?: boolean;
  timeZone?: string;
  updateTime?: string;
}

/** Metadata about a file uploaded to a case. */
export interface Attachment {
  createTime?: string;
  creator?: Actor;
  filename?: string;
  mimeType?: string;
  name?: string;
  sizeBytes?: string;
}

/** A comment on a case. */
export interface Comment {
  body?: string;
  createTime?: string;
  creator?: Actor;
  name?: string;
  plainTextBody?: string;
}

/** Media resource returned by the download endpoint. */
export interface Media {
  contentType?: string;
  filename?: string;
  length?: string;
  path?: string;
  referenceType?: string;
}

/** The escalation of a case. */
export interface Escalation {
  justification?: string;
  reason?: "REASON_UNSPECIFIED" | "RESOLUTION_TIME" | "TECHNICAL_EXPERTISE" | "BUSINESS_IMPACT";
}

/** Request body for `EscalateCase`. */
export interface EscalateCaseRequest {
  escalation?: Escalation;
}

/** Request body for `CreateAttachment`. */
export interface CreateAttachmentRequest {
  attachment?: Attachment;
}

/** Response of `caseClassifications:search`. */
export interface SearchCaseClassificationsResponse {
  caseClassifications?: CaseClassification[];
  nextPageToken?: string;
}

/** Response of `cases:search`. */
export interface SearchCasesResponse {
  cases?: Case[];
  nextPageToken?: string;
}

/** Response of `cases.list`. */
export interface ListCasesResponse {
  cases?: Case[];
  nextPageToken?: string;
}

/** Response of `attachments.list`. */
export interface ListAttachmentsResponse {
  attachments?: Attachment[];
  nextPageToken?: string;
}

/** Response of `comments.list`. */
export interface ListCommentsResponse {
  comments?: Comment[];
  nextPageToken?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://cloudsupport.googleapis.com`. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as a `Bearer` authorization header. */
  accessToken?: string;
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

/** Parameters shared by every call: Google system query controls. */
export interface CommonQuery {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

/** Parameters of `caseClassifications:search`. */
export interface SearchCaseClassificationsParams extends CommonQuery {
  pageSize?: number;
  pageToken?: string;
  "product.productLine"?: "PRODUCT_LINE_UNSPECIFIED" | "GOOGLE_CLOUD" | "GOOGLE_MAPS";
  "product.productSubline"?: string;
  query?: string;
}

/** Parameters of `cases:search`. */
export interface SearchCasesParams extends CommonQuery {
  pageSize?: number;
  pageToken?: string;
  parent?: string;
  query?: string;
}

/** Parameters of `cases.get` (path parameter `name`). */
export interface CaseNameParams extends CommonQuery {
  name: string;
}

/** Parameters of `cases.patch`. */
export interface PatchCaseParams extends CaseNameParams {
  updateMask?: string;
}

/** Parameters of `cases.close` and `cases.escalate` (path parameter `name`). */
export interface ActionCaseParams extends CommonQuery {
  name: string;
}

/** Parameters of `media.download`. */
export interface DownloadMediaParams extends CommonQuery {
  name: string;
}

/** Parameters of the attachment, case and comment collection endpoints. */
export interface ParentCollectionParams extends CommonQuery {
  parent: string;
  pageSize?: number;
  pageToken?: string;
  filter?: string;
  productLine?: "PRODUCT_LINE_UNSPECIFIED" | "GOOGLE_CLOUD" | "GOOGLE_MAPS";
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

/** Replace every `{param}` segment of a templated path with a URL-encoded value. */
function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return value.split("/").map(encodeURIComponent).join("/");
  });
}

/** Split a params object into path values and query values. */
function splitParams(
  params: object,
  pathNames: readonly string[]
): { path: Record<string, string>; query: Record<string, QueryValue> } {
  const path: Record<string, string> = {};
  const query: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) {
      continue;
    }
    if (pathNames.includes(key)) {
      path[key] = String(value);
    } else {
      query[key] = value as QueryValue;
    }
  }
  return { path, query };
}

/**
 * Typed client for the Google Cloud Support API v2beta.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const cases = await client.listCases({ parent: "projects/demo" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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

  /** `GET /v2beta/caseClassifications:search` */
  async searchCaseClassifications(
    params: SearchCaseClassificationsParams = {},
    options: RequestOptions = {}
  ): Promise<SearchCaseClassificationsResponse> {
    return this.call<SearchCaseClassificationsResponse>(
      "GET",
      "/v2beta/caseClassifications:search",
      params,
      undefined,
      options
    );
  }

  /** `GET /v2beta/cases:search` */
  async searchCases(params: SearchCasesParams = {}, options: RequestOptions = {}): Promise<SearchCasesResponse> {
    return this.call<SearchCasesResponse>("GET", "/v2beta/cases:search", params, undefined, options);
  }

  /** `GET /v2beta/{name}` */
  async getCase(params: CaseNameParams, options: RequestOptions = {}): Promise<Case> {
    return this.call<Case>("GET", "/v2beta/{name}", params, undefined, options);
  }

  /** `PATCH /v2beta/{name}` */
  async patchCase(params: PatchCaseParams, body?: Partial<Case>, options: RequestOptions = {}): Promise<Case> {
    return this.call<Case>("PATCH", "/v2beta/{name}", params, body, options);
  }

  /** `POST /v2beta/{name}:close` */
  async closeCase(params: ActionCaseParams, body?: Record<string, never>, options: RequestOptions = {}): Promise<Case> {
    return this.call<Case>("POST", "/v2beta/{name}:close", params, body, options);
  }

  /** `GET /v2beta/{name}:download` */
  async downloadMedia(params: DownloadMediaParams, options: RequestOptions = {}): Promise<Media> {
    return this.call<Media>("GET", "/v2beta/{name}:download", params, undefined, options);
  }

  /** `POST /v2beta/{name}:escalate` */
  async escalateCase(
    params: ActionCaseParams,
    body?: EscalateCaseRequest,
    options: RequestOptions = {}
  ): Promise<Case> {
    return this.call<Case>("POST", "/v2beta/{name}:escalate", params, body, options);
  }

  /** `GET /v2beta/{parent}/attachments` */
  async listAttachments(
    params: ParentCollectionParams,
    options: RequestOptions = {}
  ): Promise<ListAttachmentsResponse> {
    return this.call<ListAttachmentsResponse>("GET", "/v2beta/{parent}/attachments", params, undefined, options);
  }

  /** `POST /v2beta/{parent}/attachments` */
  async uploadAttachment(
    params: ParentCollectionParams,
    body?: CreateAttachmentRequest,
    options: RequestOptions = {}
  ): Promise<Attachment> {
    return this.call<Attachment>("POST", "/v2beta/{parent}/attachments", params, body, options);
  }

  /** `GET /v2beta/{parent}/cases` */
  async listCases(params: ParentCollectionParams, options: RequestOptions = {}): Promise<ListCasesResponse> {
    return this.call<ListCasesResponse>("GET", "/v2beta/{parent}/cases", params, undefined, options);
  }

  /** `POST /v2beta/{parent}/cases` */
  async createCase(params: ParentCollectionParams, body?: Partial<Case>, options: RequestOptions = {}): Promise<Case> {
    return this.call<Case>("POST", "/v2beta/{parent}/cases", params, body, options);
  }

  /** `GET /v2beta/{parent}/comments` */
  async listComments(params: ParentCollectionParams, options: RequestOptions = {}): Promise<ListCommentsResponse> {
    return this.call<ListCommentsResponse>("GET", "/v2beta/{parent}/comments", params, undefined, options);
  }

  /** `POST /v2beta/{parent}/comments` */
  async createComment(
    params: ParentCollectionParams,
    body?: Partial<Comment>,
    options: RequestOptions = {}
  ): Promise<Comment> {
    return this.call<Comment>("POST", "/v2beta/{parent}/comments", params, body, options);
  }

  private async call<T>(
    method: string,
    template: string,
    params: object,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const pathNames = [...template.matchAll(/\{([^}]+)\}/g)].map((m) => m[1] ?? "");
    const { path, query } = splitParams(params, pathNames);
    const url = this.buildUrl(fillPath(template, path), query);
    return this.request<T>(method, url, path, body, options);
  }

  private async request<T>(
    method: string,
    url: URL,
    pathParams: Record<string, string>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const label = `${method} ${url.pathname}`;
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
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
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
        throw new ApiError(`HTTP ${response.status} for ${label}`, response.status, {
          ...(parsed !== null && typeof parsed === "object" ? parsed : { payload: parsed }),
          pathParams,
        });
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
    throw new Error(`Request failed: ${label}`);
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
