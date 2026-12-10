/**
 * Zero-dependency TypeScript SDK for the CircleCI REST API v1
 * (`apisguru-apis-circleci.com-v1-openapi`).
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
  { method: "GET", path: "/me", operationId: "get_me" },
  { method: "GET", path: "/project/{username}/{project}", operationId: "get_project_builds" },
  { method: "POST", path: "/project/{username}/{project}", operationId: "trigger_build" },
  { method: "DELETE", path: "/project/{username}/{project}/build-cache", operationId: "clear_build_cache" },
  { method: "GET", path: "/project/{username}/{project}/checkout-key", operationId: "list_checkout_keys" },
  { method: "POST", path: "/project/{username}/{project}/checkout-key", operationId: "create_checkout_key" },
  {
    method: "DELETE",
    path: "/project/{username}/{project}/checkout-key/{fingerprint}",
    operationId: "delete_checkout_key",
  },
  {
    method: "GET",
    path: "/project/{username}/{project}/checkout-key/{fingerprint}",
    operationId: "get_checkout_key",
  },
  { method: "GET", path: "/project/{username}/{project}/envvar", operationId: "list_envvars" },
  { method: "POST", path: "/project/{username}/{project}/envvar", operationId: "create_envvar" },
  { method: "DELETE", path: "/project/{username}/{project}/envvar/{name}", operationId: "delete_envvar" },
  { method: "GET", path: "/project/{username}/{project}/envvar/{name}", operationId: "get_envvar" },
  { method: "POST", path: "/project/{username}/{project}/ssh-key", operationId: "create_ssh_key" },
  { method: "POST", path: "/project/{username}/{project}/tree/{branch}", operationId: "trigger_build_branch" },
  { method: "GET", path: "/project/{username}/{project}/{build_num}", operationId: "get_build" },
  {
    method: "GET",
    path: "/project/{username}/{project}/{build_num}/artifacts",
    operationId: "get_build_artifacts",
  },
  { method: "POST", path: "/project/{username}/{project}/{build_num}/cancel", operationId: "cancel_build" },
  { method: "POST", path: "/project/{username}/{project}/{build_num}/retry", operationId: "retry_build" },
  { method: "GET", path: "/project/{username}/{project}/{build_num}/tests", operationId: "get_build_tests" },
  { method: "GET", path: "/projects", operationId: "list_projects" },
  { method: "GET", path: "/recent-builds", operationId: "get_recent_builds" },
  { method: "POST", path: "/user/heroku-key", operationId: "add_heroku_key" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Authenticated CircleCI user. */
export interface User {
  readonly login?: string;
  readonly name?: string;
  readonly admin?: boolean;
  readonly avatar_url?: string;
  readonly selected_email?: string;
  readonly sign_in_count?: number;
  readonly [key: string]: unknown;
}

/** Summary of one build. */
export interface Build {
  readonly build_num?: number;
  readonly status?: string;
  readonly branch?: string;
  readonly build_url?: string;
  readonly subject?: string;
  readonly username?: string;
  readonly reponame?: string;
  readonly vcs_url?: string;
  readonly queued_at?: string;
  readonly start_time?: string;
  readonly stop_time?: string;
  readonly build_time_millis?: number;
  readonly [key: string]: unknown;
}

/** Full detail payload for a single build. */
export interface BuildDetail extends Build {
  readonly job_name?: string;
  readonly usage_queued_at?: string;
  readonly user?: User;
  readonly [key: string]: unknown;
}

/** Build summary returned when a build is created. */
export interface BuildSummary {
  readonly build_num?: number;
  readonly status?: string;
  readonly outcome?: string;
  readonly added_at?: string;
  readonly pushed_at?: string;
  readonly vcs_revision?: string;
  readonly [key: string]: unknown;
}

/** Artifact produced by a build. */
export interface Artifact {
  readonly path?: string;
  readonly pretty_path?: string;
  readonly url?: string;
  readonly node_index?: number;
}

/** Environment variable of a project. */
export interface EnvVar {
  readonly name: string;
  readonly value: string;
}

/** Checkout (deploy or user) key of a project. */
export interface CheckoutKey {
  readonly fingerprint?: string;
  readonly preferred?: boolean;
  readonly public_key?: string;
  readonly time?: string;
  readonly type?: string;
  readonly [key: string]: unknown;
}

/** A project the signed in user follows. */
export interface Project {
  readonly reponame?: string;
  readonly username?: string;
  readonly vcs_type?: string;
  readonly vcs_url?: string;
  readonly default_branch?: string;
  readonly language?: string;
  readonly [key: string]: unknown;
}

/** Test metadata entry of a build. */
export interface TestCase {
  readonly name?: string;
  readonly classname?: string;
  readonly file?: string;
  readonly message?: string;
  readonly result?: string;
  readonly run_time?: number;
  readonly source?: string;
}

/** Test metadata envelope of a build. */
export interface TestMetadata {
  readonly tests?: readonly TestCase[];
}

/** Generic status envelope returned by destructive operations. */
export interface StatusMessage {
  readonly status?: string;
  readonly message?: string;
  readonly [key: string]: unknown;
}

/** Optional build parameters injected into a triggered build. */
export type BuildParameters = Record<string, string>;

/** Body accepted when triggering a build. */
export interface TriggerBuildBody {
  readonly build_parameters?: BuildParameters;
  readonly parallel?: string | number;
  readonly revision?: string;
  readonly tag?: string;
}

/** Body accepted when triggering a build on a branch. */
export interface TriggerBranchBuildBody {
  readonly build_parameters?: BuildParameters;
  readonly parallel?: string | number;
  readonly revision?: string;
}

/** Body accepted when creating an SSH key. */
export interface SshKeyBody {
  readonly hostname: string;
  readonly private_key: string;
}

/** Type of checkout key that can be created. */
export type CheckoutKeyType = "deploy-key" | "github-user-key";

/** Query parameters shared by the build listing endpoints. */
export interface BuildListQuery {
  readonly limit?: number;
  readonly offset?: number;
  readonly filter?: "completed" | "successful" | "failed" | "running";
}

/** Constructor options for {@link CircleCIClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** CircleCI API token, sent as the `circle-token` query parameter. */
  token?: string;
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

const DEFAULT_BASE_URL = "https://circleci.com/api/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw === "." || raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sanitizeBranch(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  return raw
    .split("/")
    .map((part) => sanitizePathParam(part))
    .join("/");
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

interface RequestArgs {
  readonly method: string;
  readonly path: string;
  readonly pathParams?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly contentType?: string;
  readonly signal?: AbortSignal;
}

/**
 * Typed client for the CircleCI REST API v1.
 *
 * @example
 * const client = new CircleCIClient({ token: process.env.CIRCLECI_TOKEN });
 * const me = await client.getMe();
 */
export class CircleCIClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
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
      return key === "branch" ? sanitizeBranch(value) : sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (this.token !== undefined && this.token.length > 0) {
      url.searchParams.set("circle-token", this.token);
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /me` - information about the signed in user. */
  async getMe(options: RequestOptions = {}): Promise<User> {
    return this.request<User>({ method: "GET", path: "/me", signal: options.signal });
  }

  /** `GET /project/{username}/{project}` - build summary of the last 30 builds. */
  async getProjectBuilds(
    username: string,
    project: string,
    query: BuildListQuery = {},
    options: RequestOptions = {}
  ): Promise<Build[]> {
    return this.request<Build[]>({
      method: "GET",
      path: "/project/{username}/{project}",
      pathParams: { username, project },
      query: { ...query },
      signal: options.signal,
    });
  }

  /** `POST /project/{username}/{project}` - trigger a new build. */
  async triggerBuild(
    username: string,
    project: string,
    body: TriggerBuildBody = {},
    options: RequestOptions = {}
  ): Promise<BuildSummary> {
    return this.request<BuildSummary>({
      method: "POST",
      path: "/project/{username}/{project}",
      pathParams: { username, project },
      body,
      signal: options.signal,
    });
  }

  /** `DELETE /project/{username}/{project}/build-cache` - clear the project cache. */
  async clearBuildCache(
    username: string,
    project: string,
    options: RequestOptions = {}
  ): Promise<StatusMessage> {
    return this.request<StatusMessage>({
      method: "DELETE",
      path: "/project/{username}/{project}/build-cache",
      pathParams: { username, project },
      signal: options.signal,
    });
  }

  /** `GET /project/{username}/{project}/checkout-key` - list checkout keys. */
  async listCheckoutKeys(
    username: string,
    project: string,
    options: RequestOptions = {}
  ): Promise<CheckoutKey[]> {
    return this.request<CheckoutKey[]>({
      method: "GET",
      path: "/project/{username}/{project}/checkout-key",
      pathParams: { username, project },
      signal: options.signal,
    });
  }

  /** `POST /project/{username}/{project}/checkout-key` - create a checkout key. */
  async createCheckoutKey(
    username: string,
    project: string,
    type: CheckoutKeyType,
    options: RequestOptions = {}
  ): Promise<CheckoutKey> {
    return this.request<CheckoutKey>({
      method: "POST",
      path: "/project/{username}/{project}/checkout-key",
      pathParams: { username, project },
      body: type,
      signal: options.signal,
    });
  }

  /** `DELETE /project/{username}/{project}/checkout-key/{fingerprint}` - delete a checkout key. */
  async deleteCheckoutKey(
    username: string,
    project: string,
    fingerprint: string,
    options: RequestOptions = {}
  ): Promise<StatusMessage> {
    return this.request<StatusMessage>({
      method: "DELETE",
      path: "/project/{username}/{project}/checkout-key/{fingerprint}",
      pathParams: { username, project, fingerprint },
      signal: options.signal,
    });
  }

  /** `GET /project/{username}/{project}/checkout-key/{fingerprint}` - get a checkout key. */
  async getCheckoutKey(
    username: string,
    project: string,
    fingerprint: string,
    options: RequestOptions = {}
  ): Promise<CheckoutKey> {
    return this.request<CheckoutKey>({
      method: "GET",
      path: "/project/{username}/{project}/checkout-key/{fingerprint}",
      pathParams: { username, project, fingerprint },
      signal: options.signal,
    });
  }

  /** `GET /project/{username}/{project}/envvar` - list environment variables. */
  async listEnvVars(
    username: string,
    project: string,
    options: RequestOptions = {}
  ): Promise<EnvVar[]> {
    return this.request<EnvVar[]>({
      method: "GET",
      path: "/project/{username}/{project}/envvar",
      pathParams: { username, project },
      signal: options.signal,
    });
  }

  /** `POST /project/{username}/{project}/envvar` - create an environment variable. */
  async createEnvVar(
    username: string,
    project: string,
    name: string,
    value: string,
    options: RequestOptions = {}
  ): Promise<EnvVar> {
    return this.request<EnvVar>({
      method: "POST",
      path: "/project/{username}/{project}/envvar",
      pathParams: { username, project },
      body: { name, value },
      signal: options.signal,
    });
  }

  /** `DELETE /project/{username}/{project}/envvar/{name}` - delete an environment variable. */
  async deleteEnvVar(
    username: string,
    project: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<StatusMessage> {
    return this.request<StatusMessage>({
      method: "DELETE",
      path: "/project/{username}/{project}/envvar/{name}",
      pathParams: { username, project, name },
      signal: options.signal,
    });
  }

  /** `GET /project/{username}/{project}/envvar/{name}` - read an environment variable. */
  async getEnvVar(
    username: string,
    project: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<EnvVar> {
    return this.request<EnvVar>({
      method: "GET",
      path: "/project/{username}/{project}/envvar/{name}",
      pathParams: { username, project, name },
      signal: options.signal,
    });
  }

  /** `POST /project/{username}/{project}/ssh-key` - create an SSH key. */
  async createSshKey(
    username: string,
    project: string,
    body: SshKeyBody,
    options: RequestOptions = {}
  ): Promise<StatusMessage> {
    return this.request<StatusMessage>({
      method: "POST",
      path: "/project/{username}/{project}/ssh-key",
      pathParams: { username, project },
      body,
      contentType: "application/json",
      signal: options.signal,
    });
  }

  /** `POST /project/{username}/{project}/tree/{branch}` - trigger a build for a branch. */
  async triggerBuildByBranch(
    username: string,
    project: string,
    branch: string,
    body: TriggerBranchBuildBody = {},
    options: RequestOptions = {}
  ): Promise<Build> {
    return this.request<Build>({
      method: "POST",
      path: "/project/{username}/{project}/tree/{branch}",
      pathParams: { username, project, branch },
      body,
      signal: options.signal,
    });
  }

  /** `GET /project/{username}/{project}/{build_num}` - full details of a build. */
  async getBuild(
    username: string,
    project: string,
    buildNum: number,
    options: RequestOptions = {}
  ): Promise<BuildDetail> {
    return this.request<BuildDetail>({
      method: "GET",
      path: "/project/{username}/{project}/{build_num}",
      pathParams: { username, project, build_num: buildNum },
      signal: options.signal,
    });
  }

  /** `GET /project/{username}/{project}/{build_num}/artifacts` - list build artifacts. */
  async getBuildArtifacts(
    username: string,
    project: string,
    buildNum: number,
    options: RequestOptions = {}
  ): Promise<Artifact[]> {
    return this.request<Artifact[]>({
      method: "GET",
      path: "/project/{username}/{project}/{build_num}/artifacts",
      pathParams: { username, project, build_num: buildNum },
      signal: options.signal,
    });
  }

  /** `POST /project/{username}/{project}/{build_num}/cancel` - cancel a build. */
  async cancelBuild(
    username: string,
    project: string,
    buildNum: number,
    options: RequestOptions = {}
  ): Promise<Build> {
    return this.request<Build>({
      method: "POST",
      path: "/project/{username}/{project}/{build_num}/cancel",
      pathParams: { username, project, build_num: buildNum },
      signal: options.signal,
    });
  }

  /** `POST /project/{username}/{project}/{build_num}/retry` - retry a build. */
  async retryBuild(
    username: string,
    project: string,
    buildNum: number,
    options: RequestOptions = {}
  ): Promise<Build> {
    return this.request<Build>({
      method: "POST",
      path: "/project/{username}/{project}/{build_num}/retry",
      pathParams: { username, project, build_num: buildNum },
      signal: options.signal,
    });
  }

  /** `GET /project/{username}/{project}/{build_num}/tests` - test metadata of a build. */
  async getBuildTests(
    username: string,
    project: string,
    buildNum: number,
    options: RequestOptions = {}
  ): Promise<TestMetadata> {
    return this.request<TestMetadata>({
      method: "GET",
      path: "/project/{username}/{project}/{build_num}/tests",
      pathParams: { username, project, build_num: buildNum },
      signal: options.signal,
    });
  }

  /** `GET /projects` - projects the user follows. */
  async listProjects(options: RequestOptions = {}): Promise<Project[]> {
    return this.request<Project[]>({ method: "GET", path: "/projects", signal: options.signal });
  }

  /** `GET /recent-builds` - the last 30 recent builds. */
  async getRecentBuilds(
    query: Pick<BuildListQuery, "limit" | "offset"> = {},
    options: RequestOptions = {}
  ): Promise<Build[]> {
    return this.request<Build[]>({
      method: "GET",
      path: "/recent-builds",
      query: { ...query },
      signal: options.signal,
    });
  }

  /** `POST /user/heroku-key` - register a Heroku API key. */
  async addHerokuKey(apiKey: string, options: RequestOptions = {}): Promise<StatusMessage> {
    return this.request<StatusMessage>({
      method: "POST",
      path: "/user/heroku-key",
      body: `apikey=${encodeURIComponent(apiKey)}`,
      contentType: "application/x-www-form-urlencoded",
      signal: options.signal,
    });
  }

  private async request<T>(args: RequestArgs): Promise<T> {
    const url = this.buildUrl(args.path, args.pathParams, args.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      args.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (args.body !== undefined) {
          if (typeof args.body === "string") {
            payload = args.body;
          } else {
            payload = JSON.stringify(args.body);
          }
          headers.set("Content-Type", args.contentType ?? "application/json");
        }

        const response = await this.fetchFn(url, {
          method: args.method,
          headers,
          body: payload,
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
        throw new ApiError(`HTTP ${response.status} for ${args.method} ${args.path}`, response.status, parsed);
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
        args.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${args.method} ${args.path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new CircleCIClient(options)`. */
export function createClient(options: ClientOptions = {}): CircleCIClient {
  return new CircleCIClient(options);
}
