/**
 * Zero-dependency TypeScript SDK for the FishEye API
 * (`apisguru-apis-fisheye.local-1.0.0-swagger`).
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
  { method: "GET", path: "/rest-service-fe/changeset-v1/listChangesets", operationId: "getChangesetsForText" },
  { method: "POST", path: "/rest-service-fe/commit-graph-v1/details/{repository}", operationId: "getChangesetDetails" },
  { method: "GET", path: "/rest-service-fe/commit-graph-v1/slice/{repository}", operationId: "findSliceData" },
  { method: "GET", path: "/rest-service-fe/repositories-v1", operationId: "getAllRepositories" },
  { method: "GET", path: "/rest-service-fe/repositories-v1/{repository}", operationId: "getRepositoryInfo" },
  { method: "GET", path: "/rest-service-fe/revisionData-v1/changeset/{repository}/{csid}", operationId: "getChangeset" },
  { method: "GET", path: "/rest-service-fe/revisionData-v1/changesetList/{repository}", operationId: "listChangesets" },
  { method: "GET", path: "/rest-service-fe/revisionData-v1/pathHistory/{repository}", operationId: "listPathHistory" },
  { method: "GET", path: "/rest-service-fe/revisionData-v1/pathList/{repository}", operationId: "getPathList" },
  { method: "GET", path: "/rest-service-fe/revisionData-v1/revisionInfo/{repository}", operationId: "getRevisionInfo" },
  { method: "GET", path: "/rest-service-fe/revisionData-v1/revisionTags/{repository}", operationId: "listTagsForRevision" },
  { method: "GET", path: "/rest-service-fe/search-v1/crossRepositoryQuery", operationId: "getCrossRepositoryQuery" },
  { method: "GET", path: "/rest-service-fe/search-v1/query/{repository}", operationId: "getQuery" },
  { method: "GET", path: "/rest-service-fe/search-v1/queryAsRows/{repository}", operationId: "getQueryAsRows" },
  { method: "POST", path: "/rest-service-fe/search-v1/reviewsForChangeset/{repository}", operationId: "getReviewsForChangeset" },
  { method: "POST", path: "/rest-service-fe/search-v1/reviewsForChangesets/{repository}", operationId: "getReviewsForChangesets" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into an endpoint template. */
export type PathParams = Readonly<Record<string, string | number>>;

/** A generic JSON document returned by the FishEye REST endpoints. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

/** Per-call options shared by every SDK method. */
export interface Call<Body = unknown> {
  readonly path?: PathParams;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: Body;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
  readonly raw?: boolean;
}

/** Constructor options for {@link FishEyeClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

/** Options for `GET /rest-service-fe/changeset-v1/listChangesets`. */
export interface ListChangesetsForTextOptions {
  /** The key of the repository. */
  readonly rep?: string;
  /** Repository path. */
  readonly path?: string;
  /** ID of the committer. */
  readonly committer?: string;
  /** Comment to match. */
  readonly comment?: string;
  /** Perforce option to select the changesets marked as fixing. */
  readonly p4JobFixed?: string;
  /** Expand query parameter to specify the maximum number of results. */
  readonly expand?: string;
  /** Parent of the changesets. */
  readonly beforeCsid?: string;
  readonly signal?: AbortSignal;
}

/** Options for `GET /rest-service-fe/commit-graph-v1/slice/{repository}`. */
export interface SliceDataOptions {
  /** The set of branches to search. If not specified, will search all branches. */
  readonly branch?: string;
  /** The id of the changeset which we are. */
  readonly id?: string;
  /** The direction to traverse. May be "before", "after" or "around". */
  readonly direction?: string;
  /** The number of changesets to return in the slice. */
  readonly size?: number;
  readonly signal?: AbortSignal;
}

/** Options for `GET /rest-service-fe/revisionData-v1/changesetList/{repository}`. */
export interface ChangesetListOptions {
  /** Restrict the changesets to those in this path, should be "/" to look at the whole repository. */
  readonly path?: string;
  /** Only return changesets after this date. */
  readonly start?: string;
  /** Only return changesets before this date. */
  readonly end?: string;
  /** The maximum number of changesets to return. */
  readonly maxReturn?: string;
  readonly signal?: AbortSignal;
}

/** Options for path and revision scoped endpoints. */
export interface PathRevisionOptions {
  /** The path, with respect to the fisheye repository root. */
  readonly path?: string;
  /** The id of the filerevision to retrieve. */
  readonly revision?: string;
  readonly signal?: AbortSignal;
}

/** Options for `GET /rest-service-fe/search-v1/crossRepositoryQuery`. */
export interface CrossRepositoryQueryOptions {
  /** Text to search for in commit message and p4 jobId. Must not be empty. */
  readonly query?: string;
  /** Restrict search to only these repositories (by their keys). */
  readonly repository?: string;
  /** Expand query parameter to specify the maximum number of results. */
  readonly expand?: string;
  readonly signal?: AbortSignal;
}

/** Options for `GET /rest-service-fe/search-v1/query/{repository}`. */
export interface QueryOptions {
  /** FishEye query to execute. */
  readonly query?: string;
  /** Maximum number of results. */
  readonly maxReturn?: string;
  readonly signal?: AbortSignal;
}

const DEFAULT_BASE_URL = "http://fisheye.local/context";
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

function encodeSegment(key: string, params: PathParams): string {
  const value = params[key];
  if (value === undefined) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return String(value)
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}

/** Substitute `{name}` placeholders of an endpoint template, keeping `/` separators. */
export function fillPath(template: string, params: PathParams = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) =>
    encodeSegment(key, params)
  );
}

function parseBody(text: string, ok: boolean, raw: boolean): unknown {
  if (raw || text.length === 0) {
    return text;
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
 * Typed client for the FishEye API.
 *
 * @example
 * const client = new FishEyeClient();
 * const repos = await client.getAllRepositories();
 */
export class FishEyeClient {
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
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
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
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /rest-service-fe/changeset-v1/listChangesets` - list of changesets from a repository. */
  async getChangesetsForText(options: ListChangesetsForTextOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/rest-service-fe/changeset-v1/listChangesets", {
      query: {
        rep: options.rep,
        path: options.path,
        committer: options.committer,
        comment: options.comment,
        p4JobFixed: options.p4JobFixed,
        expand: options.expand,
        beforeCsid: options.beforeCsid,
      },
      signal: options.signal,
    });
  }

  /** `POST /rest-service-fe/commit-graph-v1/details/{repository}` - changeset details for the commit graph. */
  async getChangesetDetails(
    repository: string,
    body?: JsonValue,
    signal?: AbortSignal
  ): Promise<unknown> {
    return this.request<unknown>(
      "POST",
      "/rest-service-fe/commit-graph-v1/details/{repository}",
      { path: { repository }, body, signal }
    );
  }

  /** `GET /rest-service-fe/commit-graph-v1/slice/{repository}` - find slice data for a query. */
  async findSliceData(
    repository: string,
    options: SliceDataOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>("GET", "/rest-service-fe/commit-graph-v1/slice/{repository}", {
      path: { repository },
      query: {
        branch: options.branch,
        id: options.id,
        direction: options.direction,
        size: options.size,
      },
      signal: options.signal,
    });
  }

  /** `GET /rest-service-fe/repositories-v1` - list all the repositories. */
  async getAllRepositories(signal?: AbortSignal): Promise<unknown> {
    return this.request<unknown>("GET", "/rest-service-fe/repositories-v1", { signal });
  }

  /** `GET /rest-service-fe/repositories-v1/{repository}` - information about one repository. */
  async getRepositoryInfo(repository: string, signal?: AbortSignal): Promise<unknown> {
    return this.request<unknown>("GET", "/rest-service-fe/repositories-v1/{repository}", {
      path: { repository },
      signal,
    });
  }

  /** `GET /rest-service-fe/revisionData-v1/changeset/{repository}/{csid}` - one changeset. */
  async getChangeset(repository: string, csid: string, signal?: AbortSignal): Promise<unknown> {
    return this.request<unknown>(
      "GET",
      "/rest-service-fe/revisionData-v1/changeset/{repository}/{csid}",
      { path: { repository, csid }, signal }
    );
  }

  /** `GET /rest-service-fe/revisionData-v1/changesetList/{repository}` - list changesets on a repository. */
  async listChangesets(
    repository: string,
    options: ChangesetListOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>("GET", "/rest-service-fe/revisionData-v1/changesetList/{repository}", {
      path: { repository },
      query: {
        path: options.path,
        start: options.start,
        end: options.end,
        maxReturn: options.maxReturn,
      },
      signal: options.signal,
    });
  }

  /** `GET /rest-service-fe/revisionData-v1/pathHistory/{repository}` - file revisions for a path. */
  async listPathHistory(
    repository: string,
    options: PathRevisionOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>("GET", "/rest-service-fe/revisionData-v1/pathHistory/{repository}", {
      path: { repository },
      query: { path: options.path },
      signal: options.signal,
    });
  }

  /** `GET /rest-service-fe/revisionData-v1/pathList/{repository}` - files and directories in a path. */
  async getPathList(repository: string, options: PathRevisionOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/rest-service-fe/revisionData-v1/pathList/{repository}", {
      path: { repository },
      query: { path: options.path },
      signal: options.signal,
    });
  }

  /** `GET /rest-service-fe/revisionData-v1/revisionInfo/{repository}` - revision information. */
  async getRevisionInfo(
    repository: string,
    options: PathRevisionOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>("GET", "/rest-service-fe/revisionData-v1/revisionInfo/{repository}", {
      path: { repository },
      query: { path: options.path, revision: options.revision },
      signal: options.signal,
    });
  }

  /** `GET /rest-service-fe/revisionData-v1/revisionTags/{repository}` - tags for a file revision. */
  async listTagsForRevision(
    repository: string,
    options: PathRevisionOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>("GET", "/rest-service-fe/revisionData-v1/revisionTags/{repository}", {
      path: { repository },
      query: { path: options.path, revision: options.revision },
      signal: options.signal,
    });
  }

  /** `GET /rest-service-fe/search-v1/crossRepositoryQuery` - execute a query across repositories. */
  async getCrossRepositoryQuery(
    options: CrossRepositoryQueryOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>("GET", "/rest-service-fe/search-v1/crossRepositoryQuery", {
      query: {
        query: options.query,
        repository: options.repository,
        expand: options.expand,
      },
      signal: options.signal,
    });
  }

  /** `GET /rest-service-fe/search-v1/query/{repository}` - execute a query against one repository. */
  async getQuery(repository: string, options: QueryOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/rest-service-fe/search-v1/query/{repository}", {
      path: { repository },
      query: { query: options.query, maxReturn: options.maxReturn },
      signal: options.signal,
    });
  }

  /** `GET /rest-service-fe/search-v1/queryAsRows/{repository}` - execute a row query. */
  async getQueryAsRows(repository: string, options: QueryOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/rest-service-fe/search-v1/queryAsRows/{repository}", {
      path: { repository },
      query: { query: options.query, maxReturn: options.maxReturn },
      signal: options.signal,
    });
  }

  /** `POST /rest-service-fe/search-v1/reviewsForChangeset/{repository}` - reviews for a changeset. */
  async getReviewsForChangeset(
    repository: string,
    body?: JsonValue,
    signal?: AbortSignal
  ): Promise<unknown> {
    return this.request<unknown>(
      "POST",
      "/rest-service-fe/search-v1/reviewsForChangeset/{repository}",
      { path: { repository }, body, signal }
    );
  }

  /** `POST /rest-service-fe/search-v1/reviewsForChangesets/{repository}` - reviews for each changeset. */
  async getReviewsForChangesets(
    repository: string,
    body?: JsonValue,
    signal?: AbortSignal
  ): Promise<unknown> {
    return this.request<unknown>(
      "POST",
      "/rest-service-fe/search-v1/reviewsForChangesets/{repository}",
      { path: { repository }, body, signal }
    );
  }

  /** Execute one OpenAPI operation with retries, timeouts and JSON decoding. */
  async request<T>(method: string, template: string, call: Call = {}): Promise<T> {
    const url = this.buildUrl(fillPath(template, call.path), call.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      call.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(call.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (!headers.has("Accept")) {
          headers.set("Accept", "application/json");
        }

        let body: string | undefined;
        if (call.body !== undefined && method !== "GET" && method !== "HEAD") {
          body = JSON.stringify(call.body);
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });

        const text = await response.text();
        const parsed = parseBody(text, response.ok, call.raw === true);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${template}`,
          response.status,
          parsed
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
        call.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new FishEyeClient(options)`. */
export function createClient(options: ClientOptions = {}): FishEyeClient {
  return new FishEyeClient(options);
}
