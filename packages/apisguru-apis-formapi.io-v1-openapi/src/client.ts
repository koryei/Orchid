/**
 * Zero-dependency TypeScript SDK for the DocSpring API v1
 * (`apisguru-apis-formapi.io-v1-openapi`).
 *
 * Every operation is one row of `ROWS`; the client methods are thin
 * index-based wrappers over a single hardened request choke point that refuses
 * SSRF origin overrides, path traversal, prototype-pollution keys, CRLF header
 * injection, oversized/deeply nested payloads and credential leakage.
 */
import { AbortedError, RETRYABLE_STATUS, backoffDelay, parseRetryAfter } from "./retry-policy";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** `[method, path, operationId]` rows indexed by the client methods below. */
const ROWS: readonly (readonly [string, string, string])[] = [
  ["GET", "/authentication", "testAuthentication"],
  ["GET", "/combined_submissions", "listCombinedSubmissions"],
  ["POST", "/combined_submissions", "combineSubmissions"],
  ["DELETE", "/combined_submissions/{combined_submission_id}", "expireCombinedSubmission"],
  ["GET", "/combined_submissions/{combined_submission_id}", "getCombinedSubmission"],
  ["POST", "/combined_submissions?v=2", "combinePdfs"],
  ["POST", "/custom_files", "createCustomFileFromUpload"],
  ["GET", "/data_requests/{data_request_id}", "getDataRequest"],
  ["PUT", "/data_requests/{data_request_id}", "updateDataRequest"],
  ["POST", "/data_requests/{data_request_id}/tokens", "createDataRequestToken"],
  ["GET", "/folders/", "listFolders"],
  ["POST", "/folders/", "createFolder"],
  ["DELETE", "/folders/{folder_id}", "deleteFolder"],
  ["POST", "/folders/{folder_id}/move", "moveFolderToFolder"],
  ["POST", "/folders/{folder_id}/rename", "renameFolder"],
  ["GET", "/submissions", "listSubmissions"],
  ["POST", "/submissions/batches", "batchGeneratePdfs"],
  ["GET", "/submissions/batches/{submission_batch_id}", "getSubmissionBatch"],
  ["DELETE", "/submissions/{submission_id}", "expireSubmission"],
  ["GET", "/submissions/{submission_id}", "getSubmission"],
  ["GET", "/templates", "listTemplates"],
  ["POST", "/templates", "createPDFTemplate"],
  ["GET", "/templates/{template_id}", "getTemplate"],
  ["PUT", "/templates/{template_id}", "updateTemplate"],
  ["PUT", "/templates/{template_id}/add_fields", "addFieldsToTemplate"],
  ["POST", "/templates/{template_id}/copy", "copyTemplate"],
  ["POST", "/templates/{template_id}/move", "moveTemplateToFolder"],
  ["GET", "/templates/{template_id}/schema", "getTemplateSchema"],
  ["GET", "/templates/{template_id}/submissions", "listTemplateSubmissions"],
  ["POST", "/templates/{template_id}/submissions", "generatePDF"],
  ["POST", "/templates/{template_id}/submissions/batch", "batchGeneratePdfV1"],
  ["GET", "/templates/{template_id}?full=true", "getFullTemplate"],
  ["POST", "/templates?desc=cached_upload", "createPDFTemplateFromUpload"],
  ["POST", "/templates?desc=html", "createHTMLTemplate"],
  ["GET", "/uploads/presign", "getPresignUrl"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Anything serialisable as a JSON request body. */
export type JsonValue = string | number | boolean | null | JsonObject | JsonArray;

/** JSON object request body. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** JSON array request body. */
export type JsonArray = readonly JsonValue[];

/** A template as returned by the list and detail endpoints. */
export interface Template {
  readonly id: string;
  readonly name?: string | null;
  readonly description?: string | null;
  readonly path?: string;
  readonly parent_folder_id?: string | null;
  readonly template_type?: string;
  readonly page_dimensions?: readonly (readonly number[])[] | null;
  readonly webhook_url?: string | null;
  readonly [key: string]: unknown;
}

/** A folder resource. */
export interface Folder {
  readonly id: string;
  readonly name: string;
  readonly parent_folder_id?: string | null;
  readonly path: string;
}

/** A submission resource. */
export interface Submission {
  readonly id: string;
  readonly state: string;
  readonly expired: boolean;
  readonly test: boolean;
  readonly template_id?: string;
  readonly [key: string]: unknown;
}

/** A combined submission resource. */
export interface CombinedSubmission {
  readonly id: string;
  readonly state: "pending" | "processed" | "error";
  readonly expired: boolean;
  readonly submission_ids: readonly string[];
  readonly [key: string]: unknown;
}

/** A submission data request resource. */
export interface SubmissionDataRequest {
  readonly id: string;
  readonly state: "pending" | "completed";
  readonly [key: string]: unknown;
}

/** One page of submissions with cursor pagination. */
export interface ListSubmissionsResponse {
  readonly submissions: readonly Submission[];
  readonly limit: number;
  readonly next_cursor: string | null;
}

/** Standard `{ status, errors }` envelope returned by mutating endpoints. */
export interface StatusResponse {
  readonly status: "success" | "error";
  readonly errors?: readonly string[];
}

/** Shape of the backoff applied by {@link DocspringClient}. */
export type RetryStrategy = "fixed" | "exponential";

/**
 * Single-flight credential source.
 *
 * `getToken` may be called concurrently; implementations must collapse
 * overlapping refreshes into one in-flight request so a burst of parallel
 * calls can never race to mint (or leak) several tokens.
 */
export interface TokenProvider {
  getToken(): Promise<string>;
}

/** Constructor options for {@link DocspringClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Username for HTTP Basic auth (API token id). */
  apiTokenId?: string;
  /** Password for HTTP Basic auth (API token secret). */
  apiTokenSecret?: string;
  /** Single-flight bearer token source (takes precedence over Basic auth). */
  authProvider?: TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 20000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Backoff shape (default exponential). */
  retryStrategy?: RetryStrategy;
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

type Params = Record<string, PathValue>;
type Query = Record<string, QueryValue>;
type Body = JsonObject | JsonArray;

const MAX_PATH_PARAM_LENGTH = 512;
const MAX_JSON_DEPTH = 32;
const MAX_JSON_NODES = 20_000;
const MAX_PAYLOAD_BYTES = 1_000_000;
const MAX_RESPONSE_BYTES = 8_000_000;

/** Keys that can mutate an object's prototype chain when merged blindly. */
const DANGEROUS_KEYS = ["__proto__", "prototype", "constructor", "toString", "valueOf"];

const AUTH_PATTERN = /\b(?:Basic|Bearer)\s+[A-Za-z0-9+/=._-]{4,}/gi;
const SECRET_PATTERN =
  /\b(?:api[_-]?token|token|secret|password|authorization)\b\s*[:=]\s*"?[^"\s,&}]+/gi;

const toBase64 = (input: string): string =>
  btoa(String.fromCharCode(...new TextEncoder().encode(input)));

/** Strip credentials from any text that may reach a log or an error message. */
export function redactSecrets(text: string): string {
  return text.replace(AUTH_PATTERN, "[REDACTED]").replace(SECRET_PATTERN, "[REDACTED]");
}

/** Refuse header values that could smuggle a second header or a body. */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Refuse header names that are not plain RFC 7230 tokens. */
function sanitizeHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Refuse traversal, encoded traversal, separators, schemes and control characters. */
function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (!raw) {
    throw new Error("Empty path parameter");
  }
  if (raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error("Path parameter too long");
  }
  if (/[\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error("Control character in path parameter");
  }
  if (/\.\.|[\/\\]|%2e|%2f|%5c|%00|^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.startsWith("//")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function assertSafeKey(key: string): void {
  if (DANGEROUS_KEYS.includes(key)) {
    throw new Error(`Unsafe object key: ${key}`);
  }
}

/**
 * Walk a JSON-like value and refuse prototype-polluting keys, cycles, excessive
 * depth and excessive node counts (denial-of-service guard).
 */
function assertSafeJson(value: unknown, depth = 0, budget = { nodes: 0 }): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (++budget.nodes > MAX_JSON_NODES) {
    throw new Error("Payload too large");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeJson(item, depth + 1, budget);
    }
    return;
  }
  const proto = Object.getPrototypeOf(value) as unknown;
  if (proto !== Object.prototype && proto !== null) {
    throw new Error("Payload must contain plain objects only");
  }
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    assertSafeKey(key);
    assertSafeJson(child, depth + 1, budget);
  }
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** True when the caller's own signal has been aborted (never retryable). */
function callerAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}
/**
 * Typed client for the DocSpring API v1.
 *
 * @example
 * const client = new DocspringClient({ apiTokenId: "id", apiTokenSecret: "secret" });
 * const templates = await client.listTemplates();
 */
export class DocspringClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly authorization: string | undefined;
  private readonly authProvider: TokenProvider | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly retryStrategy: RetryStrategy;
  private readonly fetchFn: FetchLike;
  private refreshInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://api.docspring.com/api/v1";
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 20_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.retryStrategy = options.retryStrategy ?? "exponential";
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.authProvider = options.authProvider;
    const id = options.apiTokenId;
    const secret = options.apiTokenSecret;
    this.authorization =
      id !== undefined && id.length > 0 && secret !== undefined && secret.length > 0
        ? basicAuthHeader(id, secret)
        : undefined;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * The origin always comes from the configured `baseUrl`: path parameters,
   * query values and the path template itself can never change it.
   */
  buildUrl(path: string, pathParams: Params = {}, query: Query = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username.length > 0 || base.password.length > 0) {
      throw new Error("Credentials in baseUrl are not allowed");
    }
    const [rawPath, rawSearch] = path.split("?");
    const resolved = (rawPath ?? "").replace(/\{([^}]+)\}/g, (_match, key: string) => {
      assertSafeKey(key);
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const url = new URL(
      `${base.origin}${base.pathname.replace(/\/+$/, "")}/${resolved.replace(/^\//, "")}`
    );
    if (url.origin !== base.origin || url.host !== base.host) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("Credentials in URL are not allowed");
    }
    for (const [key, value] of rawSearch ? new URLSearchParams(rawSearch) : []) {
      assertSafeKey(key);
      url.searchParams.set(key, value);
    }
    for (const [key, value] of Object.entries(query)) {
      assertSafeKey(key);
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Resolve the current `Authorization` header, collapsing concurrent refreshes.
   *
   * Token validation lives inside the shared promise, so every waiter sees the
   * same verdict: a burst of parallel requests can never let an unvalidated
   * token reach the wire, and a failed refresh is shared instead of retried
   * once per waiter.
   */
  private async authorizationHeader(): Promise<string | undefined> {
    const provider = this.authProvider;
    if (provider === undefined) {
      return this.authorization;
    }
    let inFlight = this.refreshInFlight;
    if (inFlight === null) {
      const started: Promise<string> = Promise.resolve()
        .then(() => provider.getToken())
        .then((token) => {
          if (typeof token !== "string" || token.length === 0 || /[\r\n]/.test(token)) {
            throw new Error("Token provider returned an invalid token");
          }
          return token;
        });
      this.refreshInFlight = started;
      const settle = (): void => {
        if (this.refreshInFlight === started) {
          this.refreshInFlight = null;
        }
      };
      started.then(settle, settle);
      inFlight = started;
    }
    return `Bearer ${await inFlight}`;
  }

  /** Dispatch the request for endpoint row `index` (see `ROWS`). */
  private call<T>(
    index: number,
    options: RequestOptions,
    params: Params = {},
    query: Query = {},
    body?: Body,
    rawBody?: string,
    contentType?: string
  ): Promise<T> {
    const row = ROWS[index] as readonly [string, string, string];
    return this.request(row[0], row[1], params, query, body, options, rawBody, contentType);
  }

  /** `GET /authentication` (0) — test that the API token is valid. */
  testAuthentication(options: RequestOptions = {}): Promise<{ status: "success" }> {
    return this.call(0, options);
  }

  /** `GET /combined_submissions` (1) — enumerate all combined submissions. */
  listCombinedSubmissions(
    query: { page?: number; per_page?: number } = {},
    options: RequestOptions = {}
  ): Promise<readonly CombinedSubmission[]> {
    assertPagination(query.page, query.per_page);
    return this.call(1, options, {}, query);
  }

  /** `POST /combined_submissions` (2) — merge generated PDFs together. */
  combineSubmissions(
    body: {
      submission_ids: readonly string[];
      expires_in?: number;
      metadata?: JsonObject;
      password?: string;
      test?: boolean;
    },
    options: RequestOptions = {}
  ): Promise<{ status: "success" | "error"; combined_submission: CombinedSubmission }> {
    if (body.submission_ids.length === 0) {
      throw new Error("submission_ids must contain at least one id");
    }
    return this.call(2, options, {}, {}, {
      submission_ids: body.submission_ids,
      expires_in: body.expires_in ?? null,
      metadata: body.metadata ?? {},
      password: body.password ?? null,
      test: body.test ?? null,
    });
  }

  /** `DELETE /combined_submissions/{combined_submission_id}` (3) — expire one. */
  expireCombinedSubmission(
    combinedSubmissionId: string,
    options: RequestOptions = {}
  ): Promise<CombinedSubmission> {
    return this.call(3, options, { combined_submission_id: combinedSubmissionId });
  }

  /** `GET /combined_submissions/{combined_submission_id}` (4) — poll status. */
  getCombinedSubmission(
    combinedSubmissionId: string,
    options: RequestOptions = {}
  ): Promise<CombinedSubmission> {
    return this.call(4, options, { combined_submission_id: combinedSubmissionId });
  }

  /** `POST /combined_submissions?v=2` (5) — merge submission, template and file PDFs. */
  combinePdfs(
    body: {
      source_pdfs: readonly JsonObject[];
      delete_custom_files?: boolean;
      expires_in?: number;
      metadata?: JsonObject;
      password?: string;
      test?: boolean;
    },
    options: RequestOptions = {}
  ): Promise<{ status: "success" | "error"; combined_submission: CombinedSubmission }> {
    if (body.source_pdfs.length === 0) {
      throw new Error("source_pdfs must contain at least one source");
    }
    return this.call(5, options, {}, {}, {
      source_pdfs: body.source_pdfs,
      delete_custom_files: body.delete_custom_files ?? null,
      expires_in: body.expires_in ?? null,
      metadata: body.metadata ?? {},
      password: body.password ?? null,
      test: body.test ?? null,
    });
  }

  /** `POST /custom_files` (6) — create a custom file from a cached presign upload. */
  createCustomFileFromUpload(
    body: { cache_id: string },
    options: RequestOptions = {}
  ): Promise<{ status: "success" | "error"; custom_file: { id: string; url: string } }> {
    if (body.cache_id.length === 0) {
      throw new Error("cache_id must be a non-empty string");
    }
    return this.call(6, options, {}, {}, body);
  }

  /** `GET /data_requests/{data_request_id}` (7) — look up a submission data request. */
  getDataRequest(
    dataRequestId: string,
    options: RequestOptions = {}
  ): Promise<SubmissionDataRequest> {
    return this.call(7, options, { data_request_id: dataRequestId });
  }

  /** `PUT /data_requests/{data_request_id}` (8) — update a submission data request. */
  updateDataRequest(
    dataRequestId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<{ status: "success" | "error"; data_request: SubmissionDataRequest }> {
    return this.call(8, options, { data_request_id: dataRequestId }, {}, body);
  }

  /** `POST /data_requests/{data_request_id}/tokens` (9) — mint a form auth token. */
  createDataRequestToken(
    dataRequestId: string,
    options: RequestOptions = {}
  ): Promise<{
    status: "success" | "error";
    token: { id: string; secret: string; expires_at: string; data_request_url: string };
  }> {
    return this.call(9, options, { data_request_id: dataRequestId });
  }

  /** `GET /folders/` (10) — enumerate all folders. */
  listFolders(
    query: { parent_folder_id?: string } = {},
    options: RequestOptions = {}
  ): Promise<readonly Folder[]> {
    return this.call(10, options, {}, query);
  }

  /** `POST /folders/` (11) — create a folder. */
  createFolder(
    body: { folder: { name: string; parent_folder_id?: string } },
    options: RequestOptions = {}
  ): Promise<Folder> {
    if (body.folder.name.trim().length === 0) {
      throw new Error("folder.name must be a non-empty string");
    }
    return this.call(11, options, {}, {}, body);
  }

  /** `DELETE /folders/{folder_id}` (12) — delete an empty folder. */
  deleteFolder(folderId: string, options: RequestOptions = {}): Promise<Folder> {
    return this.call(12, options, { folder_id: folderId });
  }

  /** `POST /folders/{folder_id}/move` (13) — move a folder. */
  moveFolderToFolder(
    folderId: string,
    body: { parent_folder_id?: string },
    options: RequestOptions = {}
  ): Promise<Folder> {
    return this.call(13, options, { folder_id: folderId }, {}, body);
  }

  /** `POST /folders/{folder_id}/rename` (14) — rename a folder. */
  renameFolder(
    folderId: string,
    body: { name: string },
    options: RequestOptions = {}
  ): Promise<Folder> {
    if (body.name.trim().length === 0) {
      throw new Error("name must be a non-empty string");
    }
    return this.call(14, options, { folder_id: folderId }, {}, body);
  }

  /** `GET /submissions` (15) — list submissions with cursor pagination. */
  listSubmissions(
    query: {
      cursor?: string;
      limit?: number;
      created_after?: string;
      created_before?: string;
      type?: string;
      include_data?: boolean;
    } = {},
    options: RequestOptions = {}
  ): Promise<ListSubmissionsResponse> {
    return this.call(15, options, {}, query);
  }

  /** `POST /submissions/batches` (16) — generate many PDFs in one call. */
  batchGeneratePdfs(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call(16, options, {}, {}, body);
  }

  /** `GET /submissions/batches/{submission_batch_id}` (17) — poll a batch job. */
  getSubmissionBatch(
    submissionBatchId: string,
    query: { include_submissions?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(17, options, { submission_batch_id: submissionBatchId }, query);
  }

  /** `DELETE /submissions/{submission_id}` (18) — expire a submission. */
  expireSubmission(submissionId: string, options: RequestOptions = {}): Promise<Submission> {
    return this.call(18, options, { submission_id: submissionId });
  }

  /** `GET /submissions/{submission_id}` (19) — check the status of a PDF. */
  getSubmission(
    submissionId: string,
    query: { include_data?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<Submission> {
    return this.call(19, options, { submission_id: submissionId }, query);
  }

  /** `GET /templates` (20) — list all templates. */
  listTemplates(
    query: { query?: string; parent_folder_id?: string; page?: number; per_page?: number } = {},
    options: RequestOptions = {}
  ): Promise<readonly Template[]> {
    assertPagination(query.page, query.per_page);
    return this.call(20, options, {}, query);
  }

  /** `POST /templates` (21) — create a PDF template from a form upload. */
  createPDFTemplate(
    form: {
      "template[name]": string;
      "template[document]": string;
      "template[parent_folder_id]"?: string;
    },
    options: RequestOptions = {}
  ): Promise<Template> {
    if (form["template[name]"].trim().length === 0) {
      throw new Error("template[name] must be a non-empty string");
    }
    if (form["template[document]"].trim().length === 0) {
      throw new Error("template[document] must be a non-empty string");
    }
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(form)) {
      if (value !== undefined) {
        params.set(key, value);
      }
    }
    return this.call(
      21,
      options,
      {},
      {},
      undefined,
      params.toString(),
      "application/x-www-form-urlencoded"
    );
  }

  /** `GET /templates/{template_id}` (22) — check the status of a template. */
  getTemplate(templateId: string, options: RequestOptions = {}): Promise<Template> {
    return this.call(22, options, { template_id: templateId });
  }

  /** `PUT /templates/{template_id}` (23) — update template attributes. */
  updateTemplate(
    templateId: string,
    body: { template: JsonObject },
    options: RequestOptions = {}
  ): Promise<StatusResponse> {
    return this.call(23, options, { template_id: templateId }, {}, { template: body.template });
  }

  /** `PUT /templates/{template_id}/add_fields` (24) — add fields to a template. */
  addFieldsToTemplate(
    templateId: string,
    body: { fields: readonly JsonObject[] },
    options: RequestOptions = {}
  ): Promise<{ status: "success" | "error"; new_field_ids?: readonly number[] }> {
    if (body.fields.length === 0) {
      throw new Error("fields must contain at least one field");
    }
    return this.call(24, options, { template_id: templateId }, {}, { fields: body.fields });
  }

  /** `POST /templates/{template_id}/copy` (25) — copy a template. */
  copyTemplate(
    templateId: string,
    body: { parent_folder_id: string; name?: string },
    options: RequestOptions = {}
  ): Promise<Template> {
    if (body.parent_folder_id.length === 0) {
      throw new Error("parent_folder_id must be a non-empty string");
    }
    return this.call(25, options, { template_id: templateId }, {}, {
      parent_folder_id: body.parent_folder_id,
      name: body.name ?? null,
    });
  }

  /** `POST /templates/{template_id}/move` (26) — move a template into a folder. */
  moveTemplateToFolder(
    templateId: string,
    body: { parent_folder_id: string },
    options: RequestOptions = {}
  ): Promise<Template> {
    return this.call(26, options, { template_id: templateId }, {}, body);
  }

  /** `GET /templates/{template_id}/schema` (27) — fetch the template JSON schema. */
  getTemplateSchema(templateId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call(27, options, { template_id: templateId });
  }

  /** `GET /templates/{template_id}/submissions` (28) — list submissions of a template. */
  listTemplateSubmissions(
    templateId: string,
    query: {
      cursor?: string;
      limit?: number;
      created_after?: string;
      created_before?: string;
      type?: string;
      include_data?: boolean;
    } = {},
    options: RequestOptions = {}
  ): Promise<ListSubmissionsResponse> {
    return this.call(28, options, { template_id: templateId }, query);
  }

  /** `POST /templates/{template_id}/submissions` (29) — generate a new PDF. */
  generatePDF(
    templateId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<{ status: "success" | "error"; submission: Submission }> {
    if (body.data === undefined) {
      throw new Error("data is required to generate a PDF");
    }
    return this.call(29, options, { template_id: templateId }, {}, body);
  }

  /** `POST /templates/{template_id}/submissions/batch` (30) — generate many PDFs (v1). */
  batchGeneratePdfV1(
    templateId: string,
    body: readonly JsonObject[],
    options: RequestOptions = {}
  ): Promise<readonly { status: "success" | "error"; submission: Submission }[]> {
    if (body.length === 0) {
      throw new Error("batch payload must contain at least one submission");
    }
    return this.call(30, options, { template_id: templateId }, {}, body);
  }

  /** `GET /templates/{template_id}?full=true` (31) — fetch full template attributes. */
  getFullTemplate(templateId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call(31, options, { template_id: templateId });
  }

  /** `POST /templates?desc=cached_upload` (32) — create a template from a cached upload. */
  createPDFTemplateFromUpload(body: JsonObject, options: RequestOptions = {}): Promise<Template> {
    return this.call(32, options, {}, {}, body);
  }

  /** `POST /templates?desc=html` (33) — create an HTML template. */
  createHTMLTemplate(body: JsonObject, options: RequestOptions = {}): Promise<Template> {
    return this.call(33, options, {}, {}, body);
  }

  /** `GET /uploads/presign` (34) — get a presigned S3 upload URL. */
  getPresignUrl(options: RequestOptions = {}): Promise<{
    fields: Record<string, string>;
    headers: Record<string, string>;
    method?: "post";
    url: string;
  }> {
    return this.call(34, options);
  }

  private backoffDelay(response: Response | null, attempt: number): number {
    return backoffDelay(
      parseRetryAfter(response?.headers.get("Retry-After") ?? null),
      attempt,
      this.baseDelayMs,
      this.retryStrategy === "exponential"
    );
  }

  /**
   * Run one operation with bounded retries.
   *
   * Every attempt is self-contained: a timeout is tracked separately from a
   * caller-driven abort, so a slow upstream is retried while a cancelled call
   * is never mistaken for one.
   */
  private async request<T>(
    method: string,
    path: string,
    pathParams: Params,
    query: Query,
    body: Body | undefined,
    options: RequestOptions,
    rawBody?: string,
    contentType?: string
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    if (body !== undefined) {
      assertSafeJson(body);
    }
    const payload = rawBody ?? (body === undefined ? undefined : JSON.stringify(body));
    if (payload !== undefined && payload.length > MAX_PAYLOAD_BYTES) {
      throw new Error("Payload too large");
    }

    for (let attempt = 0; ; attempt += 1) {
      const canRetry = attempt < this.maxRetries;
      const signal = options.signal;
      if (callerAborted(signal)) {
        throw new AbortedError();
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forward = (): void => controller.abort();
      signal?.addEventListener("abort", forward, { once: true });
      let delayMs: number | null = null;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const authorization = await this.authorizationHeader();
        if (authorization !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(authorization));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", contentType ?? "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        if (text.length > MAX_RESPONSE_BYTES) {
          throw new Error("Response body too large");
        }
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError("Malformed JSON response", 200, text.slice(0, 500));
            }
            parsed = text;
          }
        }

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && canRetry) {
          delayMs = this.backoffDelay(response, attempt);
        } else {
          throw new ApiError(
            redactSecrets(`HTTP ${response.status} for ${method} ${path}`),
            response.status,
            parsed
          );
        }
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        // A caller-driven abort is terminal: retrying can never succeed.
        if (callerAborted(signal)) {
          throw new AbortedError();
        }
        if (!canRetry) {
          throw timedOut
            ? new Error(redactSecrets(`Request timed out after ${this.timeoutMs}ms`))
            : new Error(error instanceof Error ? redactSecrets(error.message) : "Request failed");
        }
        delayMs = this.backoffDelay(null, attempt);
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forward);
      }
      if (delayMs !== null) {
        await sleep(delayMs);
      }
    }
  }
}

function assertPagination(page: number | undefined, perPage: number | undefined): void {
  if (page !== undefined && (!Number.isInteger(page) || page < 1)) {
    throw new Error("page must be an integer >= 1");
  }
  if (perPage !== undefined && (!Number.isInteger(perPage) || perPage < 1 || perPage > 50)) {
    throw new Error("per_page must be an integer between 1 and 50");
  }
}

/** Convenience factory mirroring `new DocspringClient(options)`. */
export function createClient(options: ClientOptions = {}): DocspringClient {
  return new DocspringClient(options);
}

/** Build an HTTP Basic `Authorization` header value from a token pair. */
export function basicAuthHeader(apiTokenId: string, apiTokenSecret: string): string {
  if (apiTokenId.length === 0 || apiTokenSecret.length === 0) {
    throw new Error("apiTokenId and apiTokenSecret must be non-empty");
  }
  if (/[\r\n\u0000]/.test(apiTokenId) || /[\r\n\u0000]/.test(apiTokenSecret)) {
    throw new Error("Invalid CRLF sequence in credentials");
  }
  return `Basic ${toBase64(`${apiTokenId}:${apiTokenSecret}`)}`;
}

/**
 * Public guard for caller-supplied JSON: refuses prototype-polluting keys,
 * cycles, excessive depth and excessive node counts.
 */
export function assertSafePayload(value: unknown): void {
  assertSafeJson(value);
}
