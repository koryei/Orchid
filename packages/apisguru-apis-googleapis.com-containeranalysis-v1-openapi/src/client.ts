/**
 * Zero-dependency TypeScript SDK for the Container Analysis API v1
 * (`apisguru-apis-googleapis.com-containeranalysis-v1-openapi`).
 *
 * Built strictly from Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every `(METHOD, path)` pair declared in the OpenAPI document is exposed
 * through {@link SDK_ENDPOINTS} and a dedicated typed method on
 * {@link ContainerAnalysisClient}.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Container Analysis v1 document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "containeranalysis.projects.occurrences.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "containeranalysis.projects.occurrences.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "containeranalysis.projects.occurrences.patch" },
  { method: "GET", path: "/v1/{name}/notes", operationId: "containeranalysis.projects.occurrences.getNotes" },
  { method: "GET", path: "/v1/{name}/occurrences", operationId: "containeranalysis.projects.notes.occurrences.list" },
  { method: "POST", path: "/v1/{name}:exportSBOM", operationId: "containeranalysis.projects.resources.exportSBOM" },
  { method: "GET", path: "/v1/{parent}/notes", operationId: "containeranalysis.projects.notes.list" },
  { method: "POST", path: "/v1/{parent}/notes", operationId: "containeranalysis.projects.notes.create" },
  { method: "POST", path: "/v1/{parent}/notes:batchCreate", operationId: "containeranalysis.projects.notes.batchCreate" },
  { method: "GET", path: "/v1/{parent}/occurrences", operationId: "containeranalysis.projects.occurrences.list" },
  { method: "POST", path: "/v1/{parent}/occurrences", operationId: "containeranalysis.projects.occurrences.create" },
  {
    method: "POST",
    path: "/v1/{parent}/occurrences:batchCreate",
    operationId: "containeranalysis.projects.occurrences.batchCreate",
  },
  {
    method: "GET",
    path: "/v1/{parent}/occurrences:vulnerabilitySummary",
    operationId: "containeranalysis.projects.occurrences.getVulnerabilitySummary",
  },
  { method: "POST", path: "/v1/{resource}:getIamPolicy", operationId: "containeranalysis.projects.occurrences.getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "containeranalysis.projects.occurrences.setIamPolicy" },
  {
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "containeranalysis.projects.occurrences.testIamPermissions",
  },
];

/** JSON object shape used by request bodies and free-form responses. */
export type JsonObject = Record<string, unknown>;

/** A Grafeas occurrence: an analysis result attached to a resource. */
export type Occurrence = JsonObject;

/** A Grafeas note: the analysis type an occurrence refers to. */
export type Note = JsonObject;

/** An IAM policy document. */
export interface Policy extends JsonObject {
  readonly version?: number;
  readonly etag?: string;
  readonly bindings?: readonly JsonObject[];
}

/** An empty response message. */
export type Empty = JsonObject;

/** Response for listing notes. */
export interface ListNotesResponse extends JsonObject {
  readonly notes?: readonly Note[];
  readonly nextPageToken?: string;
}

/** Response for listing occurrences. */
export interface ListOccurrencesResponse extends JsonObject {
  readonly occurrences?: readonly Occurrence[];
  readonly nextPageToken?: string;
}

/** Response for listing the occurrences attached to a note. */
export interface ListNoteOccurrencesResponse extends JsonObject {
  readonly occurrences?: readonly Occurrence[];
  readonly nextPageToken?: string;
}

/** Response for creating notes in batch. */
export interface BatchCreateNotesResponse extends JsonObject {
  readonly notes?: readonly Note[];
}

/** Response for creating occurrences in batch. */
export interface BatchCreateOccurrencesResponse extends JsonObject {
  readonly occurrences?: readonly Occurrence[];
}

/** Per-resource and severity vulnerability counts. */
export interface VulnerabilityOccurrencesSummary extends JsonObject {
  readonly counts?: readonly JsonObject[];
}

/** Response from the SBOM export call. */
export interface ExportSBOMResponse extends JsonObject {
  readonly discoveryOccurrence?: string;
}

/** Response of the IAM permission probe. */
export interface TestIamPermissionsResponse extends JsonObject {
  readonly permissions?: readonly string[];
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Parameters shared by every Google API operation. */
export interface CommonParams {
  /** V1 error format (`1` or `2`). */
  xgafv?: "1" | "2";
  /** OAuth access token (alternative to the Authorization header). */
  accessToken?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying the project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns the response with indentation and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota bucket string, at most 40 characters. */
  quotaUser?: string;
  /** Legacy upload protocol (`media` or `multipart`). */
  uploadType?: string;
  /** Upload protocol (`raw` or `multipart`). */
  uploadProtocol?: string;
}

/** Pagination + filtering parameters used by list operations. */
export interface ListParams {
  /** The filter expression. */
  filter?: string;
  /** Maximum number of items to return. */
  pageSize?: number;
  /** Token to skip to a particular spot in the list. */
  pageToken?: string;
}

/** Per-call transport options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link ContainerAnalysisClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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

const DEFAULT_BASE_URL = "https://containeranalysis.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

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
    return {};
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

/** Encode one templated path parameter, keeping `/` hierarchy but blocking traversal. */
export function encodePathParam(value: string): string {
  return value
    .split("/")
    .map((segment) => {
      if (segment === ".." || segment === ".") {
        throw new Error("Path traversal blocked");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function renderPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
}

function commonQuery(params: CommonParams | undefined, apiKey: string | undefined): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  if (!params) {
    query.key = apiKey;
    return query;
  }
  query["$.xgafv"] = params.xgafv;
  query.access_token = params.accessToken;
  query.alt = params.alt;
  query.callback = params.callback;
  query.fields = params.fields;
  query.key = params.key ?? apiKey;
  query.oauth_token = params.oauthToken;
  query.prettyPrint = params.prettyPrint;
  query.quotaUser = params.quotaUser;
  query.uploadType = params.uploadType;
  query.upload_protocol = params.uploadProtocol;
  return query;
}

/**
 * Typed client for the Container Analysis API v1.
 *
 * @example
 * const client = new ContainerAnalysisClient({ accessToken });
 * const notes = await client.listNotes("projects/my-project");
 */
export class ContainerAnalysisClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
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

  /** `DELETE /v1/{name}` — deletes the specified occurrence. */
  deleteOccurrence(
    name: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.call<Empty>("DELETE", "/v1/{name}", { name }, commonQuery(params, this.apiKey), undefined, options);
  }

  /** `GET /v1/{name}` — gets the specified occurrence. */
  getOccurrence(name: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Occurrence> {
    return this.call<Occurrence>("GET", "/v1/{name}", { name }, commonQuery(params, this.apiKey), undefined, options);
  }

  /** `PATCH /v1/{name}` — updates the specified occurrence. */
  patchOccurrence(
    name: string,
    body: Occurrence,
    params: CommonParams & { updateMask?: string } = {},
    options: RequestOptions = {}
  ): Promise<Occurrence> {
    const query = commonQuery(params, this.apiKey);
    query.updateMask = params.updateMask;
    return this.call<Occurrence>("PATCH", "/v1/{name}", { name }, query, body, options);
  }

  /** `GET /v1/{name}/notes` — gets the note attached to the specified occurrence. */
  getOccurrenceNotes(name: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Note> {
    return this.call<Note>("GET", "/v1/{name}/notes", { name }, commonQuery(params, this.apiKey), undefined, options);
  }

  /** `GET /v1/{name}/occurrences` — lists occurrences referencing the specified note. */
  listNoteOccurrences(
    name: string,
    params: CommonParams & ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListNoteOccurrencesResponse> {
    return this.call<ListNoteOccurrencesResponse>(
      "GET",
      "/v1/{name}/occurrences",
      { name },
      this.listQuery(params),
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:exportSBOM` — generates an SBOM for the given resource. */
  exportSbom(
    name: string,
    body: JsonObject = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<ExportSBOMResponse> {
    return this.call<ExportSBOMResponse>(
      "POST",
      "/v1/{name}:exportSBOM",
      { name },
      commonQuery(params, this.apiKey),
      body,
      options
    );
  }

  /** `GET /v1/{parent}/notes` — lists notes for the specified project. */
  listNotes(
    parent: string,
    params: CommonParams & ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListNotesResponse> {
    return this.call<ListNotesResponse>(
      "GET",
      "/v1/{parent}/notes",
      { parent },
      this.listQuery(params),
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/notes` — creates a new note. */
  createNote(
    parent: string,
    body: Note,
    params: CommonParams & { noteId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Note> {
    const query = commonQuery(params, this.apiKey);
    query.noteId = params.noteId;
    return this.call<Note>("POST", "/v1/{parent}/notes", { parent }, query, body, options);
  }

  /** `POST /v1/{parent}/notes:batchCreate` — creates new notes in batch. */
  batchCreateNotes(
    parent: string,
    body: JsonObject,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<BatchCreateNotesResponse> {
    return this.call<BatchCreateNotesResponse>(
      "POST",
      "/v1/{parent}/notes:batchCreate",
      { parent },
      commonQuery(params, this.apiKey),
      body,
      options
    );
  }

  /** `GET /v1/{parent}/occurrences` — lists occurrences for the specified project. */
  listOccurrences(
    parent: string,
    params: CommonParams & ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListOccurrencesResponse> {
    return this.call<ListOccurrencesResponse>(
      "GET",
      "/v1/{parent}/occurrences",
      { parent },
      this.listQuery(params),
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/occurrences` — creates a new occurrence. */
  createOccurrence(
    parent: string,
    body: Occurrence,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Occurrence> {
    return this.call<Occurrence>(
      "POST",
      "/v1/{parent}/occurrences",
      { parent },
      commonQuery(params, this.apiKey),
      body,
      options
    );
  }

  /** `POST /v1/{parent}/occurrences:batchCreate` — creates new occurrences in batch. */
  batchCreateOccurrences(
    parent: string,
    body: JsonObject,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<BatchCreateOccurrencesResponse> {
    return this.call<BatchCreateOccurrencesResponse>(
      "POST",
      "/v1/{parent}/occurrences:batchCreate",
      { parent },
      commonQuery(params, this.apiKey),
      body,
      options
    );
  }

  /** `GET /v1/{parent}/occurrences:vulnerabilitySummary` — summarises vulnerability counts. */
  getVulnerabilitySummary(
    parent: string,
    params: CommonParams & { filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<VulnerabilityOccurrencesSummary> {
    const query = commonQuery(params, this.apiKey);
    query.filter = params.filter;
    return this.call<VulnerabilityOccurrencesSummary>(
      "GET",
      "/v1/{parent}/occurrences:vulnerabilitySummary",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `POST /v1/{resource}:getIamPolicy` — gets the IAM policy for a note or occurrence. */
  getIamPolicy(
    resource: string,
    body: JsonObject = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.call<Policy>(
      "POST",
      "/v1/{resource}:getIamPolicy",
      { resource },
      commonQuery(params, this.apiKey),
      body,
      options
    );
  }

  /** `POST /v1/{resource}:setIamPolicy` — sets the IAM policy on a note or occurrence. */
  setIamPolicy(
    resource: string,
    body: JsonObject,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.call<Policy>(
      "POST",
      "/v1/{resource}:setIamPolicy",
      { resource },
      commonQuery(params, this.apiKey),
      body,
      options
    );
  }

  /** `POST /v1/{resource}:testIamPermissions` — returns the caller's permissions on a resource. */
  testIamPermissions(
    resource: string,
    body: JsonObject,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.call<TestIamPermissionsResponse>(
      "POST",
      "/v1/{resource}:testIamPermissions",
      { resource },
      commonQuery(params, this.apiKey),
      body,
      options
    );
  }

  private listQuery(params: CommonParams & ListParams): Record<string, QueryValue> {
    const query = commonQuery(params, this.apiKey);
    query.filter = params.filter;
    query.pageSize = params.pageSize;
    query.pageToken = params.pageToken;
    return query;
  }

  private async call<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: JsonObject | undefined,
    options: RequestOptions
  ): Promise<T> {
    const path = renderPath(pathTemplate, pathParams);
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

/** Convenience factory mirroring `new ContainerAnalysisClient(options)`. */
export function createClient(options: ClientOptions = {}): ContainerAnalysisClient {
  return new ContainerAnalysisClient(options);
}
