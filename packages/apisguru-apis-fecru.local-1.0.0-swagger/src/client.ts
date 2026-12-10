/**
 * Zero-dependency TypeScript SDK for the Fisheye Crucible REST API
 * (`apisguru-apis-fecru.local-1.0.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Parameters accepted by every SDK operation. */
export interface CallParams {
  /** Values for the `{placeholders}` of the operation path. */
  pathParams?: Record<string, string | number>;
  /** Query-string parameters. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Extra request headers for this call. */
  headers?: Record<string, string>;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Constructor options for {@link FecruClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** HTTP basic-auth user name. */
  username?: string;
  /** HTTP basic-auth password. */
  password?: string;
  /** Bearer token forwarded as `Authorization`. */
  token?: string;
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

const DEFAULT_BASE_URL = "http://fecru.local/context";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function op(method: string, path: string, operationId?: string): EndpointSpec {
  return { method, path, operationId: operationId ?? `${method.toLowerCase()}_${path}` };
}

const R = "/rest-service-fecru";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  op("GET", `${R}/admin/groups/`),
  op("POST", `${R}/admin/groups/`),
  op("DELETE", `${R}/admin/groups/{name}`),
  op("GET", `${R}/admin/groups/{name}`),
  op("PUT", `${R}/admin/groups/{name}`),
  op("DELETE", `${R}/admin/groups/{name}/users`),
  op("GET", `${R}/admin/groups/{name}/users`, "listGroupUsers"),
  op("PUT", `${R}/admin/groups/{name}/users`),
  op("GET", `${R}/admin/permission-schemes`),
  op("POST", `${R}/admin/permission-schemes`),
  op("DELETE", `${R}/admin/permission-schemes/{name}`),
  op("GET", `${R}/admin/permission-schemes/{name}`),
  op("PUT", `${R}/admin/permission-schemes/{name}`),
  op("DELETE", `${R}/admin/permission-schemes/{name}/anonymous-users`, "deletePermissionSchemeAnonymousUsers"),
  op("GET", `${R}/admin/permission-schemes/{name}/anonymous-users`, "listAnonymousUsersPrincipalAssociation"),
  op("PUT", `${R}/admin/permission-schemes/{name}/anonymous-users`, "addPermissionSchemeAnonymousUsers"),
  op("DELETE", `${R}/admin/permission-schemes/{name}/groups`, "deletePermissionSchemeGroup"),
  op("GET", `${R}/admin/permission-schemes/{name}/groups`, "listGroupPrincipalAssociation"),
  op("PUT", `${R}/admin/permission-schemes/{name}/groups`, "addPermissionSchemeGroup"),
  op("DELETE", `${R}/admin/permission-schemes/{name}/logged-in-users`, "deletePermissionSchemeLoggedUsers"),
  op("GET", `${R}/admin/permission-schemes/{name}/logged-in-users`, "listLoggedUsersPrincipalAssociation"),
  op("PUT", `${R}/admin/permission-schemes/{name}/logged-in-users`, "addPermissionSchemeLoggedUsers"),
  op("GET", `${R}/admin/permission-schemes/{name}/projects`, "listProjects"),
  op("DELETE", `${R}/admin/permission-schemes/{name}/review-roles`, "deletePermissionSchemeRole"),
  op("GET", `${R}/admin/permission-schemes/{name}/review-roles`, "listRolesPrincipalAssociation"),
  op("PUT", `${R}/admin/permission-schemes/{name}/review-roles`, "addPermissionSchemeReviewRole"),
  op("DELETE", `${R}/admin/permission-schemes/{name}/users`, "deletePermissionSchemeUser"),
  op("GET", `${R}/admin/permission-schemes/{name}/users`, "listUserPrincipalAssociation"),
  op("PUT", `${R}/admin/permission-schemes/{name}/users`, "addPermissionSchemeUser"),
  op("GET", `${R}/admin/projects`),
  op("POST", `${R}/admin/projects`),
  op("DELETE", `${R}/admin/projects/{key}`),
  op("GET", `${R}/admin/projects/{key}`),
  op("PUT", `${R}/admin/projects/{key}`),
  op("DELETE", `${R}/admin/projects/{key}/allowed-reviewer-groups`, "deleteAllowedReviewerGroup"),
  op("GET", `${R}/admin/projects/{key}/allowed-reviewer-groups`, "allowedReviewerGroups"),
  op("PUT", `${R}/admin/projects/{key}/allowed-reviewer-groups`, "addAllowedReviewerGroup"),
  op("DELETE", `${R}/admin/projects/{key}/allowed-reviewer-users`, "deleteAllowedReviewerUser"),
  op("GET", `${R}/admin/projects/{key}/allowed-reviewer-users`, "allowedReviewerUsers"),
  op("PUT", `${R}/admin/projects/{key}/allowed-reviewer-users`, "addAllowedReviewerUser"),
  op("DELETE", `${R}/admin/projects/{key}/default-reviewer-groups`, "deleteDefaultReviewerGroup"),
  op("GET", `${R}/admin/projects/{key}/default-reviewer-groups`, "defaultReviewerGroups"),
  op("PUT", `${R}/admin/projects/{key}/default-reviewer-groups`, "addDefaultReviewerGroup"),
  op("DELETE", `${R}/admin/projects/{key}/default-reviewer-users`, "deleteDefaultReviewerUser"),
  op("GET", `${R}/admin/projects/{key}/default-reviewer-users`, "listDefaultReviewerUsers"),
  op("PUT", `${R}/admin/projects/{key}/default-reviewer-users`, "addDefaultReviewerUser"),
  op("PUT", `${R}/admin/projects/{sourceProjectKey}/move-reviews/{destinationProjectKey}`, "moveAllReviews"),
  op("GET", `${R}/admin/repositories`),
  op("POST", `${R}/admin/repositories`),
  op("POST", `${R}/admin/repositories-v1`, "addRepository"),
  op("GET", `${R}/admin/repositories-v1/{repository}`),
  op("DELETE", `${R}/admin/repositories-v1/{repository}/`, "deleteRepository"),
  op("POST", `${R}/admin/repositories-v1/{repository}/disable`, "disableRepository"),
  op("POST", `${R}/admin/repositories-v1/{repository}/enable`, "enableRepository"),
  op("POST", `${R}/admin/repositories-v1/{repository}/reindex-discussions`, "reindexChangesetComments"),
  op("POST", `${R}/admin/repositories-v1/{repository}/reindex-linecount`),
  op("POST", `${R}/admin/repositories-v1/{repository}/reindex-reviews`, "doReviewRevisionReindex"),
  op("POST", `${R}/admin/repositories-v1/{repository}/reindex-search`, "rebuildSearchIndex"),
  op("POST", `${R}/admin/repositories-v1/{repository}/reindex-source`),
  op("POST", `${R}/admin/repositories-v1/{repository}/rescan-metadata`),
  op("POST", `${R}/admin/repositories-v1/{repository}/scan`, "scan"),
  op("POST", `${R}/admin/repositories-v1/{repository}/scan-cvs`, "scanCvs"),
  op("POST", `${R}/admin/repositories-v1/{repository}/start`, "startRepository"),
  op("POST", `${R}/admin/repositories-v1/{repository}/stop`, "stopRepository"),
  op("DELETE", `${R}/admin/repositories/{repository}`),
  op("GET", `${R}/admin/repositories/{repository}`),
  op("PUT", `${R}/admin/repositories/{repository}`),
  op("PUT", `${R}/admin/repositories/{repository}/full-incremental-index`, "fullIncrementalIndex"),
  op("PUT", `${R}/admin/repositories/{repository}/incremental-index`, "incrementalIndex"),
  op("GET", `${R}/admin/repositories/{repository}/permissions`, "permissions"),
  op("PUT", `${R}/admin/repositories/{repository}/permissions`, "updatePermissions"),
  op("DELETE", `${R}/admin/repositories/{repository}/permissions/groups`, "removeGroupToPermissions"),
  op("GET", `${R}/admin/repositories/{repository}/permissions/groups`, "permissionsGroups"),
  op("PUT", `${R}/admin/repositories/{repository}/permissions/groups`, "addGroupToPermissions"),
  op("PUT", `${R}/admin/repositories/{repository}/reindex-changeset-discussion`, "reindexChangesetDiscussion"),
  op("PUT", `${R}/admin/repositories/{repository}/reindex-linecount`),
  op("PUT", `${R}/admin/repositories/{repository}/reindex-reviews`, "reindexReviews"),
  op("PUT", `${R}/admin/repositories/{repository}/reindex-search`, "reindexSearch"),
  op("PUT", `${R}/admin/repositories/{repository}/reindex-source`),
  op("PUT", `${R}/admin/repositories/{repository}/rescan-metadata`),
  op("PUT", `${R}/admin/repositories/{repository}/start`, "start"),
  op("PUT", `${R}/admin/repositories/{repository}/stop`, "stop"),
  op("GET", `${R}/admin/repositories/{repository}/updates`, "repositoryUpdates"),
  op("PUT", `${R}/admin/repositories/{repository}/updates`, "updateRepositoryUpdates"),
  op("GET", `${R}/admin/repositories/~defaults/permissions`, "defaultPermissions"),
  op("PUT", `${R}/admin/repositories/~defaults/permissions`, "updateDefaultPermissions"),
  op("GET", `${R}/admin/users/`),
  op("POST", `${R}/admin/users/`),
  op("DELETE", `${R}/admin/users/{name}`),
  op("GET", `${R}/admin/users/{name}`),
  op("PUT", `${R}/admin/users/{name}`),
  op("DELETE", `${R}/admin/users/{name}/groups`),
  op("GET", `${R}/admin/users/{name}/groups`, "listUserGroups"),
  op("PUT", `${R}/admin/users/{name}/groups`),
  op("POST", `${R}/auth/login`, "login"),
  op("GET", `${R}/indexing-status-v1/status/{repository}`),
  op("GET", `${R}/recently-visited-v1`, "getRecent"),
  op("GET", `${R}/recently-visited-v1/detailed`, "getRecentDetailed"),
  op("GET", `${R}/recently-visited-v1/projects`, "getRecentProjects"),
  op("GET", `${R}/recently-visited-v1/projects/detailed`, "getRecentProjectsDetailed"),
  op("GET", `${R}/recently-visited-v1/repositories`, "getRecentRepositories"),
  op("GET", `${R}/recently-visited-v1/repositories/detailed`, "getRecentRepositoriesDetailed"),
  op("GET", `${R}/recently-visited-v1/reviews`, "getRecentReviews"),
  op("GET", `${R}/recently-visited-v1/reviews/detailed`, "getRecentReviewsDetailed"),
  op("GET", `${R}/recently-visited-v1/snippets`, "getRecentSnippets"),
  op("GET", `${R}/recently-visited-v1/snippets/detailed`, "getRecentSnippetsDetailed"),
  op("GET", `${R}/recently-visited-v1/users`, "getRecentUsers"),
  op("GET", `${R}/recently-visited-v1/users/detailed`, "getRecentUsersDetailed"),
  op("GET", `${R}/server-v1`, "getInfo"),
  op("POST", `${R}/share-content-v1/share`, "doShareContent"),
  op("POST", `${R}/user-prefs-v1`, "setPref"),
  op("GET", `${R}/user-prefs-v1/{property}`, "getGlobalPref"),
  op("GET", `${R}/user-prefs-v1/{repository}/{property}`, "getRepoPref"),
];

const ENDPOINTS_BY_ID = new Map<string, EndpointSpec>(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));

/** Names of the `{placeholders}` contained in a path template. */
export function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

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

function encodeBasic(username: string, password: string): string {
  const raw = `${username}:${password}`;
  if (typeof globalThis.btoa === "function") {
    return globalThis.btoa(raw);
  }
  return Buffer.from(raw, "utf8").toString("base64");
}

function parseBody(text: string, contentType: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (contentType.includes("json")) {
    try {
      return JSON.parse(text);
    } catch {
      if (ok) {
        throw new ApiError("Malformed JSON response", 200, text);
      }
      return text;
    }
  }
  return text;
}

/**
 * Typed client for the Fisheye Crucible REST API.
 *
 * @example
 * const client = new FecruClient({ username, password });
 * const info = await client.call("getInfo");
 */
export class FecruClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly username: string | undefined;
  private readonly password: string | undefined;
  private readonly token: string | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.username = options.username;
    this.password = options.password;
    this.token = options.token;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Resolve an operation id to its OpenAPI method/path pair. */
  endpoint(operationId: string): EndpointSpec {
    const found = ENDPOINTS_BY_ID.get(operationId);
    if (!found) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return found;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, string | number> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const filled = path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined || value === null) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute one operation by its OpenAPI operation id. */
  async call<T = unknown>(operationId: string, params: CallParams = {}): Promise<T> {
    const endpoint = this.endpoint(operationId);
    return this.request<T>(endpoint.method, endpoint.path, params);
  }

  /** Execute an HTTP method/path pair directly. */
  async request<T>(
    method: string,
    path: string,
    params: CallParams = {}
  ): Promise<T> {
    const url = this.buildUrl(path, params.pathParams, params.query);
    const payload =
      params.body === undefined
        ? undefined
        : typeof params.body === "string"
          ? params.body
          : JSON.stringify(params.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(params.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${this.token}`);
        } else if (this.username !== undefined && this.password !== undefined) {
          headers.set("Authorization", `Basic ${encodeBasic(this.username, this.password)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const contentType = response.headers.get("Content-Type") ?? "";
        const parsed = parseBody(text, contentType, response.ok);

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
        if (params.signal?.aborted) {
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
        params.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new FecruClient(options)`. */
export function createClient(options: ClientOptions = {}): FecruClient {
  return new FecruClient(options);
}
