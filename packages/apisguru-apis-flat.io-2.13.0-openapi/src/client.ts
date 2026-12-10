/**
 * Zero-dependency TypeScript SDK for the Flat API v2
 * (`apisguru-apis-flat.io-2.13.0-openapi`).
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
  { method: "GET", path: "/classes", operationId: "listClasses" },
  { method: "POST", path: "/classes", operationId: "createClass" },
  { method: "POST", path: "/classes/enroll/{enrollmentCode}", operationId: "enrollClass" },
  { method: "GET", path: "/classes/{class}", operationId: "getClass" },
  { method: "PUT", path: "/classes/{class}", operationId: "updateClass" },
  { method: "POST", path: "/classes/{class}/activate", operationId: "activateClass" },
  { method: "DELETE", path: "/classes/{class}/archive", operationId: "unarchiveClass" },
  { method: "POST", path: "/classes/{class}/archive", operationId: "archiveClass" },
  { method: "GET", path: "/classes/{class}/assignments", operationId: "listAssignments" },
  { method: "POST", path: "/classes/{class}/assignments", operationId: "createAssignment" },
  {
    method: "DELETE",
    path: "/classes/{class}/assignments/{assignment}/archive",
    operationId: "unarchiveAssignment",
  },
  {
    method: "POST",
    path: "/classes/{class}/assignments/{assignment}/archive",
    operationId: "archiveAssignment",
  },
  {
    method: "POST",
    path: "/classes/{class}/assignments/{assignment}/copy",
    operationId: "copyAssignment",
  },
  {
    method: "GET",
    path: "/classes/{class}/assignments/{assignment}/submissions",
    operationId: "getSubmissions",
  },
  {
    method: "PUT",
    path: "/classes/{class}/assignments/{assignment}/submissions",
    operationId: "createSubmission",
  },
  {
    method: "GET",
    path: "/classes/{class}/assignments/{assignment}/submissions/csv",
    operationId: "exportSubmissionsReviewsAsCsv",
  },
  {
    method: "GET",
    path: "/classes/{class}/assignments/{assignment}/submissions/excel",
    operationId: "exportSubmissionsReviewsAsExcel",
  },
  {
    method: "DELETE",
    path: "/classes/{class}/assignments/{assignment}/submissions/{submission}",
    operationId: "deleteSubmission",
  },
  {
    method: "GET",
    path: "/classes/{class}/assignments/{assignment}/submissions/{submission}",
    operationId: "getSubmission",
  },
  {
    method: "PUT",
    path: "/classes/{class}/assignments/{assignment}/submissions/{submission}",
    operationId: "editSubmission",
  },
  {
    method: "GET",
    path: "/classes/{class}/assignments/{assignment}/submissions/{submission}/comments",
    operationId: "getSubmissionComments",
  },
  {
    method: "POST",
    path: "/classes/{class}/assignments/{assignment}/submissions/{submission}/comments",
    operationId: "postSubmissionComment",
  },
  {
    method: "DELETE",
    path: "/classes/{class}/assignments/{assignment}/submissions/{submission}/comments/{comment}",
    operationId: "deleteSubmissionComment",
  },
  {
    method: "PUT",
    path: "/classes/{class}/assignments/{assignment}/submissions/{submission}/comments/{comment}",
    operationId: "updateSubmissionComment",
  },
  {
    method: "GET",
    path: "/classes/{class}/assignments/{assignment}/submissions/{submission}/history",
    operationId: "getSubmissionHistory",
  },
  {
    method: "GET",
    path: "/classes/{class}/students/{user}/submissions",
    operationId: "listClassStudentSubmissions",
  },
  { method: "DELETE", path: "/classes/{class}/users/{user}", operationId: "deleteClassUser" },
  { method: "PUT", path: "/classes/{class}/users/{user}", operationId: "addClassUser" },
  { method: "GET", path: "/collections", operationId: "listCollections" },
  { method: "POST", path: "/collections", operationId: "createCollection" },
  { method: "DELETE", path: "/collections/{collection}", operationId: "deleteCollection" },
  { method: "GET", path: "/collections/{collection}", operationId: "getCollection" },
  { method: "PUT", path: "/collections/{collection}", operationId: "editCollection" },
  { method: "GET", path: "/collections/{collection}/scores", operationId: "listCollectionScores" },
  {
    method: "DELETE",
    path: "/collections/{collection}/scores/{score}",
    operationId: "deleteScoreFromCollection",
  },
  {
    method: "PUT",
    path: "/collections/{collection}/scores/{score}",
    operationId: "addScoreToCollection",
  },
  { method: "POST", path: "/collections/{collection}/untrash", operationId: "untrashCollection" },
  { method: "GET", path: "/groups/{group}", operationId: "getGroupDetails" },
  { method: "GET", path: "/groups/{group}/scores", operationId: "getGroupScores" },
  { method: "GET", path: "/groups/{group}/users", operationId: "listGroupUsers" },
  { method: "GET", path: "/me", operationId: "getAuthenticatedUser" },
  { method: "GET", path: "/organizations/invitations", operationId: "listOrganizationInvitations" },
  {
    method: "POST",
    path: "/organizations/invitations",
    operationId: "createOrganizationInvitation",
  },
  {
    method: "DELETE",
    path: "/organizations/invitations/{invitation}",
    operationId: "removeOrganizationInvitation",
  },
  { method: "GET", path: "/organizations/lti/credentials", operationId: "listLtiCredentials" },
  { method: "POST", path: "/organizations/lti/credentials", operationId: "createLtiCredentials" },
  {
    method: "DELETE",
    path: "/organizations/lti/credentials/{credentials}",
    operationId: "revokeLtiCredentials",
  },
  { method: "GET", path: "/organizations/users", operationId: "listOrganizationUsers" },
  { method: "POST", path: "/organizations/users", operationId: "createOrganizationUser" },
  { method: "GET", path: "/organizations/users/count", operationId: "countOrgaUsers" },
  { method: "DELETE", path: "/organizations/users/{user}", operationId: "removeOrganizationUser" },
  { method: "PUT", path: "/organizations/users/{user}", operationId: "updateOrganizationUser" },
  { method: "POST", path: "/scores", operationId: "createScore" },
  { method: "DELETE", path: "/scores/{score}", operationId: "deleteScore" },
  { method: "GET", path: "/scores/{score}", operationId: "getScore" },
  { method: "PUT", path: "/scores/{score}", operationId: "editScore" },
  { method: "GET", path: "/scores/{score}/collaborators", operationId: "getScoreCollaborators" },
  { method: "POST", path: "/scores/{score}/collaborators", operationId: "addScoreCollaborator" },
  {
    method: "DELETE",
    path: "/scores/{score}/collaborators/{collaborator}",
    operationId: "removeScoreCollaborator",
  },
  {
    method: "GET",
    path: "/scores/{score}/collaborators/{collaborator}",
    operationId: "getScoreCollaborator",
  },
  { method: "GET", path: "/scores/{score}/comments", operationId: "getScoreComments" },
  { method: "POST", path: "/scores/{score}/comments", operationId: "postScoreComment" },
  {
    method: "DELETE",
    path: "/scores/{score}/comments/{comment}",
    operationId: "deleteScoreComment",
  },
  { method: "PUT", path: "/scores/{score}/comments/{comment}", operationId: "updateScoreComment" },
  {
    method: "DELETE",
    path: "/scores/{score}/comments/{comment}/resolved",
    operationId: "markScoreCommentUnresolved",
  },
  {
    method: "PUT",
    path: "/scores/{score}/comments/{comment}/resolved",
    operationId: "markScoreCommentResolved",
  },
  { method: "POST", path: "/scores/{score}/fork", operationId: "forkScore" },
  { method: "GET", path: "/scores/{score}/revisions", operationId: "getScoreRevisions" },
  { method: "POST", path: "/scores/{score}/revisions", operationId: "createScoreRevision" },
  { method: "GET", path: "/scores/{score}/revisions/{revision}", operationId: "getScoreRevision" },
  {
    method: "GET",
    path: "/scores/{score}/revisions/{revision}/{format}",
    operationId: "getScoreRevisionData",
  },
  { method: "GET", path: "/scores/{score}/submissions", operationId: "getScoreSubmissions" },
  { method: "GET", path: "/scores/{score}/tracks", operationId: "listScoreTracks" },
  { method: "POST", path: "/scores/{score}/tracks", operationId: "addScoreTrack" },
  { method: "DELETE", path: "/scores/{score}/tracks/{track}", operationId: "deleteScoreTrack" },
  { method: "GET", path: "/scores/{score}/tracks/{track}", operationId: "getScoreTrack" },
  { method: "PUT", path: "/scores/{score}/tracks/{track}", operationId: "updateScoreTrack" },
  { method: "POST", path: "/scores/{score}/untrash", operationId: "untrashScore" },
  { method: "GET", path: "/users/{user}", operationId: "getUser" },
  { method: "GET", path: "/users/{user}/likes", operationId: "gerUserLikes" },
  { method: "GET", path: "/users/{user}/scores", operationId: "getUserScores" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number)[];

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Path parameters keyed by their OpenAPI placeholder name. */
export type PathParams = Readonly<Record<string, PathValue>>;

/** Query parameters keyed by their OpenAPI name. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** Sort direction accepted by the listing endpoints. */
export type SortDirection = "asc" | "desc";

/** Pagination options shared by the list endpoints. */
export interface PaginationParams {
  readonly limit?: number;
  readonly next?: string;
  readonly previous?: string;
}

/** Options accepted by every SDK call. */
export interface RequestOptions {
  /** Caller signal, chained with the per-attempt timeout. */
  readonly signal?: AbortSignal;
  /** Query-string parameters. */
  readonly query?: QueryParams;
  /** Extra headers for this call only. */
  readonly headers?: Readonly<Record<string, string>>;
}

/** Options accepted by {@link FlatClient.call}. */
export interface CallOptions extends RequestOptions {
  /** Values for the `{placeholders}` of the operation path. */
  readonly path?: PathParams;
  /** JSON body sent with the request. */
  readonly body?: unknown;
  /** Keep a non-JSON payload as plain text instead of raising an error. */
  readonly allowText?: boolean;
}

/** Constructor options for {@link FlatClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.flat.io/v2`. */
  readonly baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  readonly accessToken?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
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

const DEFAULT_BASE_URL = "https://api.flat.io/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([^}]+)\}/g;
const TEXT_PATH_MARKERS = ["/csv", "/excel", "/{format}"];

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(key: string, value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${key}`);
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

function parseBody(text: string, ok: boolean, allowText: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok && !allowText) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function endpointFor(operationId: string): EndpointSpec {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found;
}

function isTextEndpoint(path: string): boolean {
  return TEXT_PATH_MARKERS.some((marker) => path.includes(marker));
}

/**
 * Typed client for the Flat API v2.
 *
 * @example
 * const client = new FlatClient({ accessToken: process.env.FLAT_TOKEN });
 * const me = await client.getAuthenticatedUser();
 */
export class FlatClient {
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: PathParams = {}, query?: QueryParams): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(PATH_PARAM, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(key, value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** The endpoint descriptor of an operation, or an error for unknown ids. */
  endpointForOperation(operationId: string): EndpointSpec {
    return endpointFor(operationId);
  }

  /**
   * Call any operation of {@link SDK_ENDPOINTS} by its `operationId`,
   * with path parameters, query parameters and an optional JSON body.
   */
  async call<T = unknown>(operationId: string, options: CallOptions = {}): Promise<T> {
    const endpoint = endpointFor(operationId);
    return this.request<T>(
      endpoint.method,
      endpoint.path,
      options.path ?? {},
      options.query,
      options.body,
      {
        signal: options.signal,
        headers: options.headers,
        allowText: options.allowText ?? isTextEndpoint(endpoint.path),
      }
    );
  }

  /** `GET /me` — the profile of the authenticated user. */
  async getAuthenticatedUser(
    params: { onlyId?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", "/me", {}, { onlyId: params.onlyId }, undefined, options);
  }

  /** `GET /classes` — the classes available for the current user. */
  async listClasses(
    params: { state?: "active" | "inactive" | "archived" } = {},
    options: RequestOptions = {}
  ): Promise<readonly unknown[]> {
    return this.request("GET", "/classes", {}, { state: params.state }, undefined, options);
  }

  /** `GET /classes/{class}` — the details of a single class. */
  async getClass(classId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/classes/{class}", { class: classId }, undefined, undefined, options);
  }

  /** `GET /collections` — the collections contained in `parent`. */
  async listCollections(
    params: PaginationParams & {
      parent?: string;
      sort?: "creationDate" | "title";
      direction?: SortDirection;
    } = {},
    options: RequestOptions = {}
  ): Promise<readonly unknown[]> {
    return this.request(
      "GET",
      "/collections",
      {},
      {
        parent: params.parent,
        sort: params.sort,
        direction: params.direction,
        limit: params.limit,
        next: params.next,
        previous: params.previous,
      },
      undefined,
      options
    );
  }

  /** `GET /collections/{collection}` — collection details. */
  async getCollection(
    collection: string,
    params: { sharingKey?: string } = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      "/collections/{collection}",
      { collection },
      { sharingKey: params.sharingKey },
      undefined,
      options
    );
  }

  /** `GET /collections/{collection}/scores` — the scores of a collection. */
  async listCollectionScores(
    collection: string,
    params: PaginationParams & {
      sort?: "creationDate" | "modificationDate" | "title";
      direction?: SortDirection;
      sharingKey?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<readonly unknown[]> {
    return this.request(
      "GET",
      "/collections/{collection}/scores",
      { collection },
      {
        sort: params.sort,
        direction: params.direction,
        limit: params.limit,
        next: params.next,
        previous: params.previous,
        sharingKey: params.sharingKey,
      },
      undefined,
      options
    );
  }

  /** `POST /scores` — create a new score from a MusicXML, MIDI or JSON payload. */
  async createScore(body: Record<string, unknown>, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/scores", {}, undefined, body, options);
  }

  /** `GET /scores/{score}` — the metadata of a score. */
  async getScore(
    score: string,
    params: { sharingKey?: string } = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      "/scores/{score}",
      { score },
      { sharingKey: params.sharingKey },
      undefined,
      options
    );
  }

  /** `PUT /scores/{score}` — edit the metadata of a score. */
  async editScore(
    score: string,
    body: Record<string, unknown>,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("PUT", "/scores/{score}", { score }, undefined, body, options);
  }

  /** `DELETE /scores/{score}` — trash or unshare a score. */
  async deleteScore(
    score: string,
    params: { now?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request(
      "DELETE",
      "/scores/{score}",
      { score },
      { now: params.now },
      undefined,
      options
    );
  }

  /** `POST /scores/{score}/comments` — post a document or inline comment. */
  async postScoreComment(
    score: string,
    body: Record<string, unknown>,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("POST", "/scores/{score}/comments", { score }, undefined, body, options);
  }

  /** `GET /scores/{score}/comments` — the comments of a score. */
  async getScoreComments(
    score: string,
    params: { type?: "document" | "inline"; sort?: "date"; direction?: SortDirection } = {},
    options: RequestOptions = {}
  ): Promise<readonly unknown[]> {
    return this.request(
      "GET",
      "/scores/{score}/comments",
      { score },
      { type: params.type, sort: params.sort, direction: params.direction },
      undefined,
      options
    );
  }

  /** `GET /scores/{score}/revisions` — the revisions of a score. */
  async getScoreRevisions(
    score: string,
    params: { sharingKey?: string } = {},
    options: RequestOptions = {}
  ): Promise<readonly unknown[]> {
    return this.request(
      "GET",
      "/scores/{score}/revisions",
      { score },
      { sharingKey: params.sharingKey },
      undefined,
      options
    );
  }

  /**
   * `GET /scores/{score}/revisions/{revision}/{format}` — the exported file
   * of a revision. Binary formats are returned as text.
   */
  async getScoreRevisionData(
    score: string,
    revision: string,
    format: string,
    params: { sharingKey?: string; parts?: string; onlyCached?: boolean; url?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      "/scores/{score}/revisions/{revision}/{format}",
      { score, revision, format },
      {
        sharingKey: params.sharingKey,
        parts: params.parts,
        onlyCached: params.onlyCached,
        url: params.url,
      },
      undefined,
      { ...options, allowText: true }
    );
  }

  /** `GET /organizations/users` — the users of the organization. */
  async listOrganizationUsers(
    params: PaginationParams & {
      sort?: readonly string[];
      direction?: SortDirection;
      role?: readonly string[];
      q?: string;
      group?: readonly string[];
      noActiveLicense?: boolean;
      licenseExpirationDate?: readonly string[];
      onlyIds?: boolean;
    } = {},
    options: RequestOptions = {}
  ): Promise<readonly unknown[]> {
    return this.request(
      "GET",
      "/organizations/users",
      {},
      {
        sort: params.sort,
        direction: params.direction,
        next: params.next,
        previous: params.previous,
        role: params.role,
        q: params.q,
        group: params.group,
        noActiveLicense: params.noActiveLicense,
        licenseExpirationDate: params.licenseExpirationDate,
        onlyIds: params.onlyIds,
        limit: params.limit,
      },
      undefined,
      options
    );
  }

  /** `GET /users/{user}` — the public profile of a user. */
  async getUser(user: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/users/{user}", { user }, undefined, undefined, options);
  }

  /** `GET /users/{user}/likes` — the scores liked by a user. */
  async getUserLikes(
    user: string,
    params: { ids?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<readonly unknown[]> {
    return this.request(
      "GET",
      "/users/{user}/likes",
      { user },
      { ids: params.ids },
      undefined,
      options
    );
  }

  /** `GET /users/{user}/scores` — the public scores owned by a user. */
  async getUserScores(
    user: string,
    params: { parent?: string } = {},
    options: RequestOptions = {}
  ): Promise<readonly unknown[]> {
    return this.request(
      "GET",
      "/users/{user}/scores",
      { user },
      { parent: params.parent },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: PathParams,
    query: QueryParams | undefined,
    body: unknown,
    options: RequestOptions & { allowText?: boolean }
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    const allowText = options.allowText === true;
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, allowText);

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

/** Convenience factory mirroring `new FlatClient(options)`. */
export function createClient(options: ClientOptions = {}): FlatClient {
  return new FlatClient(options);
}
