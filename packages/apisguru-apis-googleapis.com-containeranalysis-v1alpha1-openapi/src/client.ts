/**
 * Zero-dependency TypeScript SDK for the Google Container Analysis API
 * (`v1alpha1`).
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
  { method: "DELETE", path: "/v1alpha1/{name}", operationId: "containeranalysis.providers.notes.delete" },
  { method: "GET", path: "/v1alpha1/{name}", operationId: "containeranalysis.providers.notes.get" },
  { method: "PATCH", path: "/v1alpha1/{name}", operationId: "containeranalysis.providers.notes.patch" },
  { method: "GET", path: "/v1alpha1/{name}/notes", operationId: "containeranalysis.providers.notes.list" },
  { method: "POST", path: "/v1alpha1/{name}/notes", operationId: "containeranalysis.providers.notes.create" },
  {
    method: "GET",
    path: "/v1alpha1/{name}/occurrences",
    operationId: "containeranalysis.providers.notes.occurrences.list",
  },
  { method: "GET", path: "/v1alpha1/{parent}/notes", operationId: "containeranalysis.projects.notes.list" },
  { method: "POST", path: "/v1alpha1/{parent}/notes", operationId: "containeranalysis.projects.notes.create" },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/occurrences",
    operationId: "containeranalysis.projects.occurrences.list",
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/occurrences",
    operationId: "containeranalysis.projects.occurrences.create",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/occurrences:vulnerabilitySummary",
    operationId: "containeranalysis.projects.occurrences.getVulnerabilitySummary",
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/operations",
    operationId: "containeranalysis.projects.operations.create",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/scanConfigs",
    operationId: "containeranalysis.projects.scanConfigs.list",
  },
  {
    method: "POST",
    path: "/v1alpha1/{resource}:getIamPolicy",
    operationId: "containeranalysis.providers.notes.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1alpha1/{resource}:setIamPolicy",
    operationId: "containeranalysis.providers.notes.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1alpha1/{resource}:testIamPermissions",
    operationId: "containeranalysis.providers.notes.testIamPermissions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Parameters shared by every operation of the discovery document. */
export interface CommonParams {
  /** V1 error format (`1` or `2`). */
  "$.xgafv"?: "1" | "2";
  /** OAuth access token. */
  access_token?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for server-side quota accounting. */
  quotaUser?: string;
  /** Upload protocol for media requests. */
  upload_protocol?: string;
  /** Legacy upload protocol for media requests. */
  uploadType?: string;
}

/** Pagination and filtering parameters used by the list operations. */
export interface PageParams {
  /** Maximum number of items to return. */
  pageSize?: number;
  /** Token to continue a previous listing. */
  pageToken?: string;
  /** Filter expression applied to the listing. */
  filter?: string;
}

/** Query parameters accepted by an operation. */
export interface QueryParams extends PageParams, CommonParams {
  [param: string]: QueryValue;
}

/** A generic empty message, returned by delete operations. */
export interface Empty {
  readonly [field: string]: unknown;
}

/** A note describes some metadata associated with an artifact. */
export interface Note {
  readonly name?: string;
  readonly kind?: string;
  readonly shortDescription?: string;
  readonly longDescription?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly expirationTime?: string;
  readonly relatedUrl?: readonly { readonly label?: string; readonly url?: string }[];
  readonly [field: string]: unknown;
}

/** An occurrence includes information about analysis for an image. */
export interface Occurrence {
  readonly name?: string;
  readonly kind?: string;
  readonly noteName?: string;
  readonly resourceUrl?: string;
  readonly remediation?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly [field: string]: unknown;
}

/** This resource represents a long-running operation. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly error?: Status;
  readonly metadata?: Record<string, unknown>;
  readonly response?: Record<string, unknown>;
  readonly [field: string]: unknown;
}

/** The logical error model used by Google APIs. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly Record<string, unknown>[];
}

/** An IAM policy: a collection of role bindings. */
export interface Policy {
  readonly bindings?: readonly Binding[];
  readonly etag?: string;
  readonly version?: number;
  readonly [field: string]: unknown;
}

/** Associates members (principals) with a role. */
export interface Binding {
  readonly role?: string;
  readonly members?: readonly string[];
  readonly condition?: Expr;
}

/** A Common Expression Language (CEL) expression. */
export interface Expr {
  readonly expression?: string;
  readonly title?: string;
  readonly description?: string;
  readonly location?: string;
}

/** Request message for `GetIamPolicy`. */
export interface GetIamPolicyRequest {
  readonly options?: { readonly requestedPolicyVersion?: number };
}

/** Request message for `SetIamPolicy`. */
export interface SetIamPolicyRequest {
  readonly policy?: Policy;
}

/** Request message for `TestIamPermissions`. */
export interface TestIamPermissionsRequest {
  readonly permissions?: readonly string[];
}

/** Response message for `TestIamPermissions`. */
export interface TestIamPermissionsResponse {
  readonly permissions?: readonly string[];
}

/** Request for creating an operation. */
export interface CreateOperationRequest {
  readonly operation?: Operation;
  readonly operationId?: string;
}

/** Response including listed notes. */
export interface ListNotesResponse {
  readonly notes?: readonly Note[];
  readonly nextPageToken?: string;
}

/** Response including listed active occurrences. */
export interface ListOccurrencesResponse {
  readonly occurrences?: readonly Occurrence[];
  readonly nextPageToken?: string;
}

/** Response including listed occurrences for a note. */
export interface ListNoteOccurrencesResponse {
  readonly occurrences?: readonly Occurrence[];
  readonly nextPageToken?: string;
}

/** A summary of how many vulnerability occurrences exist per severity. */
export interface GetVulnzOccurrencesSummaryResponse {
  readonly counts?: readonly { readonly severity?: string; readonly count?: string }[];
}

/** Indicates various scans and whether they are turned on or off. */
export interface ScanConfig {
  readonly name?: string;
  readonly description?: string;
  readonly enabled?: boolean;
  readonly createTime?: string;
  readonly updateTime?: string;
}

/** A list of scan configs for the project. */
export interface ListScanConfigsResponse {
  readonly scanConfigs?: readonly ScanConfig[];
  readonly nextPageToken?: string;
}

/** Constructor options for {@link ContainerAnalysisClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** OAuth 2.0 bearer token sent as `Authorization`. */
  accessToken?: string;
  /** API key sent as `X-Goog-Api-Key`. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://containeranalysis.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Encode a path parameter, allowing `/` because Google resource names are
 * hierarchical (`projects/{project}/notes/{note}`) while blocking traversal.
 */
function encodePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("\\") || /[\u0000-\u001f\u007f]/.test(raw) || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => (segment.length === 0 ? segment : encodeURIComponent(segment)))
    .join("/");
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

/**
 * Typed client for the Google Container Analysis API.
 *
 * @example
 * const client = new ContainerAnalysisClient({ accessToken });
 * const notes = await client.listProjectNotes("projects/p1");
 */
export class ContainerAnalysisClient {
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
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
  }

  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: QueryParams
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
      return encodePathParam(value);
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

  /** `DELETE /v1alpha1/{name}` - deletes the given `Note` from the system. */
  async deleteNote(name: string, params: QueryParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1alpha1/{name}", { name }, undefined, params, options);
  }

  /** `GET /v1alpha1/{name}` - returns the requested `Note`. */
  async getNote(name: string, params: QueryParams = {}, options: RequestOptions = {}): Promise<Note> {
    return this.request<Note>("GET", "/v1alpha1/{name}", { name }, undefined, params, options);
  }

  /** `PATCH /v1alpha1/{name}` - updates an existing `Note`. */
  async patchNote(
    name: string,
    body: Note,
    params: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<Note> {
    return this.request<Note>("PATCH", "/v1alpha1/{name}", { name }, body, params, options);
  }

  /** `GET /v1alpha1/{name}/notes` - lists all `Notes` for a given provider. */
  async listProviderNotes(
    name: string,
    params: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<ListNotesResponse> {
    return this.request<ListNotesResponse>(
      "GET",
      "/v1alpha1/{name}/notes",
      { name },
      undefined,
      params,
      options
    );
  }

  /** `POST /v1alpha1/{name}/notes` - creates a new `Note` under a provider. */
  async createProviderNote(
    name: string,
    body: Note,
    params: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<Note> {
    return this.request<Note>("POST", "/v1alpha1/{name}/notes", { name }, body, params, options);
  }

  /** `GET /v1alpha1/{name}/occurrences` - lists occurrences referencing a note. */
  async listNoteOccurrences(
    name: string,
    params: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<ListNoteOccurrencesResponse> {
    return this.request<ListNoteOccurrencesResponse>(
      "GET",
      "/v1alpha1/{name}/occurrences",
      { name },
      undefined,
      params,
      options
    );
  }

  /** `GET /v1alpha1/{parent}/notes` - lists all `Notes` for a given project. */
  async listProjectNotes(
    parent: string,
    params: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<ListNotesResponse> {
    return this.request<ListNotesResponse>(
      "GET",
      "/v1alpha1/{parent}/notes",
      { parent },
      undefined,
      params,
      options
    );
  }

  /** `POST /v1alpha1/{parent}/notes` - creates a new `Note` under a project. */
  async createProjectNote(
    parent: string,
    body: Note,
    params: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<Note> {
    return this.request<Note>("POST", "/v1alpha1/{parent}/notes", { parent }, body, params, options);
  }

  /** `GET /v1alpha1/{parent}/occurrences` - lists active `Occurrences`. */
  async listProjectOccurrences(
    parent: string,
    params: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<ListOccurrencesResponse> {
    return this.request<ListOccurrencesResponse>(
      "GET",
      "/v1alpha1/{parent}/occurrences",
      { parent },
      undefined,
      params,
      options
    );
  }

  /** `POST /v1alpha1/{parent}/occurrences` - creates a new `Occurrence`. */
  async createProjectOccurrence(
    parent: string,
    body: Occurrence,
    params: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<Occurrence> {
    return this.request<Occurrence>(
      "POST",
      "/v1alpha1/{parent}/occurrences",
      { parent },
      body,
      params,
      options
    );
  }

  /** `GET /v1alpha1/{parent}/occurrences:vulnerabilitySummary` - severity summary. */
  async getVulnerabilitySummary(
    parent: string,
    params: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<GetVulnzOccurrencesSummaryResponse> {
    return this.request<GetVulnzOccurrencesSummaryResponse>(
      "GET",
      "/v1alpha1/{parent}/occurrences:vulnerabilitySummary",
      { parent },
      undefined,
      params,
      options
    );
  }

  /** `POST /v1alpha1/{parent}/operations` - creates a new `Operation`. */
  async createOperation(
    parent: string,
    body: CreateOperationRequest,
    params: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1alpha1/{parent}/operations",
      { parent },
      body,
      params,
      options
    );
  }

  /** `GET /v1alpha1/{parent}/scanConfigs` - lists scan configurations. */
  async listScanConfigs(
    parent: string,
    params: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<ListScanConfigsResponse> {
    return this.request<ListScanConfigsResponse>(
      "GET",
      "/v1alpha1/{parent}/scanConfigs",
      { parent },
      undefined,
      params,
      options
    );
  }

  /** `POST /v1alpha1/{resource}:getIamPolicy` - gets an access control policy. */
  async getIamPolicy(
    resource: string,
    body: GetIamPolicyRequest = {},
    params: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "POST",
      "/v1alpha1/{resource}:getIamPolicy",
      { resource },
      body,
      params,
      options
    );
  }

  /** `POST /v1alpha1/{resource}:setIamPolicy` - sets an access control policy. */
  async setIamPolicy(
    resource: string,
    body: SetIamPolicyRequest,
    params: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "POST",
      "/v1alpha1/{resource}:setIamPolicy",
      { resource },
      body,
      params,
      options
    );
  }

  /** `POST /v1alpha1/{resource}:testIamPermissions` - returns caller permissions. */
  async testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    params: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>(
      "POST",
      "/v1alpha1/{resource}:testIamPermissions",
      { resource },
      body,
      params,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    query: QueryParams,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);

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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (this.apiKey !== undefined) {
          headers.set("X-Goog-Api-Key", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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
