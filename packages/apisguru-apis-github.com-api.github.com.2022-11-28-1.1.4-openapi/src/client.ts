/**
 * Zero-dependency TypeScript SDK for the GitHub REST API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */
import operationTable from "./endpoints.json";

export type OperationTuple = readonly [method: string, path: string, operationId: string];

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ClientOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  accept?: string;
  contentType?: string;
}

export interface User {
  login: string;
  id: number;
  node_id?: string;
  avatar_url?: string;
  type?: string;
  site_admin?: boolean;
}

export interface Repository {
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  owner?: User;
  description?: string | null;
  default_branch?: string;
  html_url?: string;
  fork?: boolean;
  stargazers_count?: number;
}

export interface Issue {
  id: number;
  number: number;
  title: string;
  state: string;
  body?: string | null;
  user?: User | null;
  labels?: unknown[];
  html_url?: string;
}

export interface PullRequest {
  id: number;
  number: number;
  title: string;
  state: string;
  draft?: boolean;
  merged?: boolean | null;
  user?: User | null;
  head?: { ref?: string; sha?: string };
  base?: { ref?: string; sha?: string };
}

export interface RepoRef {
  owner: string;
  repo: string;
}

export interface IssueRef extends RepoRef {
  issue_number: number;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly requestUrl: string;

  constructor(message: string, status: number, body: unknown, requestUrl = "") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.requestUrl = requestUrl;
  }
}

/**
 * Decode the compact endpoint table: one operation per line as
 * `<method code>|<path>|<operationId>`.
 */
export function decodeOperations(table: string): OperationTuple[] {
  const decoded: OperationTuple[] = [];
  for (const line of table.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.length === 0) continue;
    const first = trimmed.indexOf("|");
    const second = trimmed.indexOf("|", first + 1);
    if (first < 0 || second < 0) continue;
    decoded.push([trimmed.slice(0, first), trimmed.slice(first + 1, second), trimmed.slice(second + 1)]);
  }
  return decoded;
}

/** Every operation of the GitHub REST API, as `[METHOD, path, operationId]`. */
export const OPERATIONS: readonly OperationTuple[] = decodeOperations(operationTable);

/** Flat manifest of every `(METHOD, path)` pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = OPERATIONS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const DEFAULT_BASE_URL = "https://api.github.com";
const DEFAULT_API_VERSION = "2022-11-28";
const RETRYABLE_STATUSES: readonly number[] = [429, 500, 502, 503, 504];

/** Substitute `{name}` path placeholders with URI-encoded parameter values. */
export function fillPath(template: string, params: Record<string, string | number> = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function resolveBase(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

/** Build the absolute request URL, refusing anything that escapes the configured origin. */
export function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string | number | boolean | undefined | null> = {}
): string {
  const base = resolveBase(baseUrl);
  const prefix = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${prefix}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Find an endpoint descriptor by OpenAPI `operationId`. */
export function findEndpoint(operationId: string): SdkEndpoint | undefined {
  return SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
}

export class GitHubClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Look up an operation by its OpenAPI `operationId` and execute it. */
  async operation<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<T> {
    const endpoint = findEndpoint(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, options);
  }

  /** Execute any `(METHOD, path)` pair of the GitHub REST API. */
  async request<T = unknown>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, fillPath(path, options.pathParams), options.query);
    const upperMethod = method.toUpperCase();
    const hasBody = options.body !== undefined && upperMethod !== "GET" && upperMethod !== "HEAD";
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Accept", options.accept ?? "application/vnd.github+json");
      headers.set("X-GitHub-Api-Version", DEFAULT_API_VERSION);
      headers.set("User-Agent", "orchid-github-sdk");
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (hasBody) {
        headers.set("Content-Type", options.contentType ?? "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort);
      try {
        const response = await this.fetchFn(url, {
          method: upperMethod,
          headers,
          body: hasBody ? JSON.stringify(options.body) : undefined,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text, url);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUSES.includes(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const backoff = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * 2 ** attempt;
          await wait(backoff);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed, url);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && !RETRYABLE_STATUSES.includes(error.status)) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await wait(this.baseDelayMs * 2 ** attempt);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** `GET /` - the GitHub API root document. */
  getRoot(): Promise<Record<string, string>> {
    return this.request<Record<string, string>>("GET", "/");
  }

  /** `GET /user` - the authenticated user. */
  getAuthenticatedUser(): Promise<User> {
    return this.request<User>("GET", "/user");
  }

  /** `GET /repos/{owner}/{repo}` - a single repository. */
  getRepository(params: RepoRef): Promise<Repository> {
    return this.request<Repository>("GET", "/repos/{owner}/{repo}", { pathParams: { ...params } });
  }

  /** `GET /repos/{owner}/{repo}/issues` - issues of a repository. */
  listIssues(params: RepoRef & { state?: string; per_page?: number }): Promise<Issue[]> {
    const { owner, repo, ...query } = params;
    return this.request<Issue[]>("GET", "/repos/{owner}/{repo}/issues", {
      pathParams: { owner, repo },
      query,
    });
  }

  /** `POST /repos/{owner}/{repo}/issues` - open an issue. */
  createIssue(params: RepoRef & { title: string; body?: string }): Promise<Issue> {
    const { owner, repo, title, body } = params;
    return this.request<Issue>("POST", "/repos/{owner}/{repo}/issues", {
      pathParams: { owner, repo },
      body: { title, body },
    });
  }

  /** `GET /repos/{owner}/{repo}/issues/{issue_number}` - one issue. */
  getIssue(params: IssueRef): Promise<Issue> {
    return this.request<Issue>("GET", "/repos/{owner}/{repo}/issues/{issue_number}", {
      pathParams: { ...params },
    });
  }

  /** `GET /repos/{owner}/{repo}/pulls` - pull requests of a repository. */
  listPullRequests(params: RepoRef & { state?: string; per_page?: number }): Promise<PullRequest[]> {
    const { owner, repo, ...query } = params;
    return this.request<PullRequest[]>("GET", "/repos/{owner}/{repo}/pulls", {
      pathParams: { owner, repo },
      query,
    });
  }
}

export function createClient(options: ClientOptions = {}): GitHubClient {
  return new GitHubClient(options);
}
