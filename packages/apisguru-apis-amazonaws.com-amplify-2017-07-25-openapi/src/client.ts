/**
 * Zero-dependency TypeScript SDK for the AWS Amplify API (2017-07-25).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is one row of a compact route table, so the
 * whole surface is dispatched by a single generic request function.
 */
import {
  assertSafeHeader,
  assertSafePathValue,
  collectSecrets,
  redactSecrets,
  sanitizePayload,
  scrubSecrets,
  TokenRefresher,
} from "./security";
import type * as T from "./types";
import type {
  AmplifyClientConfig,
  EndpointSpec,
  JsonObject,
  QueryParams,
  RequestOptions,
  SdkEndpoint,
} from "./types";

export * from "./types";

/** Error thrown for every non-2xx response. */
export class AmplifyApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AmplifyApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";

/** Base URL for the default region. */
export const DEFAULT_BASE_URL = `https://amplify.${DEFAULT_REGION}.amazonaws.com`;

/**
 * Compact route table: one tuple per operation, in the order
 * `[method, operationId, path]`. {@link SDK_ENDPOINTS} expands it into the
 * public manifest shape.
 */
export const ROUTES: ReadonlyArray<SdkEndpoint> = [
  ["POST", "CreateApp", "/apps"],
  ["GET", "ListApps", "/apps"],
  ["POST", "CreateBackendEnvironment", "/apps/{appId}/backendenvironments"],
  ["GET", "ListBackendEnvironments", "/apps/{appId}/backendenvironments"],
  ["POST", "CreateBranch", "/apps/{appId}/branches"],
  ["GET", "ListBranches", "/apps/{appId}/branches"],
  ["POST", "CreateDeployment", "/apps/{appId}/branches/{branchName}/deployments"],
  ["POST", "CreateDomainAssociation", "/apps/{appId}/domains"],
  ["GET", "ListDomainAssociations", "/apps/{appId}/domains"],
  ["POST", "CreateWebhook", "/apps/{appId}/webhooks"],
  ["GET", "ListWebhooks", "/apps/{appId}/webhooks"],
  ["DELETE", "DeleteApp", "/apps/{appId}"],
  ["GET", "GetApp", "/apps/{appId}"],
  ["POST", "UpdateApp", "/apps/{appId}"],
  ["DELETE", "DeleteBackendEnvironment", "/apps/{appId}/backendenvironments/{environmentName}"],
  ["GET", "GetBackendEnvironment", "/apps/{appId}/backendenvironments/{environmentName}"],
  ["DELETE", "DeleteBranch", "/apps/{appId}/branches/{branchName}"],
  ["GET", "GetBranch", "/apps/{appId}/branches/{branchName}"],
  ["POST", "UpdateBranch", "/apps/{appId}/branches/{branchName}"],
  ["DELETE", "DeleteDomainAssociation", "/apps/{appId}/domains/{domainName}"],
  ["GET", "GetDomainAssociation", "/apps/{appId}/domains/{domainName}"],
  ["POST", "UpdateDomainAssociation", "/apps/{appId}/domains/{domainName}"],
  ["DELETE", "DeleteJob", "/apps/{appId}/branches/{branchName}/jobs/{jobId}"],
  ["GET", "GetJob", "/apps/{appId}/branches/{branchName}/jobs/{jobId}"],
  ["DELETE", "DeleteWebhook", "/webhooks/{webhookId}"],
  ["GET", "GetWebhook", "/webhooks/{webhookId}"],
  ["POST", "UpdateWebhook", "/webhooks/{webhookId}"],
  ["POST", "GenerateAccessLogs", "/apps/{appId}/accesslogs"],
  ["GET", "GetArtifactUrl", "/artifacts/{artifactId}"],
  ["GET", "ListArtifacts", "/apps/{appId}/branches/{branchName}/jobs/{jobId}/artifacts"],
  ["GET", "ListJobs", "/apps/{appId}/branches/{branchName}/jobs"],
  ["POST", "StartJob", "/apps/{appId}/branches/{branchName}/jobs"],
  ["GET", "ListTagsForResource", "/tags/{resourceArn}"],
  ["POST", "TagResource", "/tags/{resourceArn}"],
  ["POST", "StartDeployment", "/apps/{appId}/branches/{branchName}/deployments/start"],
  ["DELETE", "StopJob", "/apps/{appId}/branches/{branchName}/jobs/{jobId}/stop"],
  ["DELETE", "UntagResource", "/tags/{resourceArn}#tagKeys"],
];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: ReadonlyArray<EndpointSpec> = ROUTES.map(
  ([method, operationId, path]): EndpointSpec => ({ method, path, operationId })
);

/**
 * Substitutes `{name}` placeholders in a path template with URL-encoded values.
 *
 * Values are refused when they would escape their path segment (traversal,
 * encoded dot segments, control characters) once decoded.
 *
 * @throws Error when a placeholder has no matching value or is unsafe.
 */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    assertSafePathValue(key, value);
    return encodeURIComponent(value);
  });
}

/**
 * Appends query parameters before the `#fragment` of `path`. `undefined` and
 * empty values are dropped so callers can pass optional fields directly.
 */
export function appendQuery(path: string, params: QueryParams = {}): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        query.append(key, item);
      }
      continue;
    }
    query.append(key, String(value));
  }
  const qs = query.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

/**
 * Resolves `path` against `baseUrl`, refusing absolute, protocol-relative or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const url = new URL(path, base);
  if (
    path.includes("\\") ||
    url.origin !== base.origin ||
    url.username !== "" ||
    url.password !== ""
  ) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Builds a `Headers` instance, refusing CRLF / control characters in names and
 * values so a header cannot be split into an injected response.
 *
 * @throws Error when any header is unsafe.
 */
export function buildHeaders(entries: Iterable<[string, string]>): Headers {
  const headers = new Headers();
  for (const [name, value] of entries) {
    assertSafeHeader(name, value);
    headers.set(name, value);
  }
  return headers;
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

const RETRYABLE_STATUS = [429, 500, 502, 503, 504];

function backoffMs(attempt: number, retryAfter?: string | null): number {
  const seconds = Number(retryAfter);
  return Number.isFinite(seconds) && seconds > 0
    ? Math.min(seconds * 1000, 2000)
    : 50 * (attempt + 1);
}

/** Validates a header map, returning it as ordered pairs. */
function assertHeaderMap(headers: Record<string, string> | undefined): Array<[string, string]> {
  const pairs: Array<[string, string]> = [];
  for (const [name, value] of Object.entries(headers ?? {})) {
    assertSafeHeader(name, value);
    pairs.push([name, value]);
  }
  return pairs;
}

/**
 * Client for the AWS Amplify API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so every endpoint stays a single row of {@link ROUTES}.
 */
export class AmplifyClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly refresher: TokenRefresher | null;

  constructor(config: AmplifyClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://amplify.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    assertHeaderMap(this.defaultHeaders);
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.refresher = config.tokenExchange ? new TokenRefresher(config.tokenExchange) : null;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** True while a shared token exchange is in flight. */
  get refreshing(): boolean {
    return this.refresher !== null && this.refresher.inFlight;
  }

  /**
   * Exchanges the configured credential for a fresh token. Concurrent callers
   * share one exchange, so a burst of expired-token responses cannot race.
   */
  refreshToken(): Promise<string> {
    if (this.refresher === null) {
      throw new Error("No token exchange configured");
    }
    return this.refresher.refresh();
  }

  private async dispatch(
    method: string,
    path: string,
    payload: string | undefined,
    extraHeaders: Record<string, string>,
    controller: AbortController
  ): Promise<Response> {
    const headers = buildHeaders([
      ...Object.entries(this.defaultHeaders),
      ...(payload === undefined ? [] : [["Content-Type", "application/json"] as [string, string]]),
      ...Object.entries(extraHeaders),
    ]);
    return this.fetchImpl(this.buildUrl(path), {
      method,
      headers,
      signal: controller.signal,
      body: payload,
    });
  }

  private async request<U>(
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<U> {
    const payload = body === undefined ? undefined : JSON.stringify(sanitizePayload(body));
    const extraHeaders = assertHeaderMap(options?.headers);
    const secrets = collectSecrets([
      ...Object.entries(this.defaultHeaders),
      ...extraHeaders,
    ]);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const response = await this.dispatch(method, path, payload, options?.headers ?? {}, controller);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as U;
        }
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new AmplifyApiError(
          scrubSecrets(`HTTP ${response.status} for ${method} ${path}`, secrets),
          response.status,
          redactSecrets(parsed, secrets)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof AmplifyApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt));
          continue;
        }
        const message = error instanceof Error ? error.message : "request failed";
        throw new Error(scrubSecrets(`${method} ${path} failed: ${message}`, secrets));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /**
   * Runs one operation: fills path parameters, appends query parameters and
   * sends the optional JSON body through the shared retrying transport.
   */
  async call<U = unknown>(
    method: string,
    template: string,
    params: Record<string, string> = {},
    options?: RequestOptions,
    body?: JsonObject,
    query?: QueryParams
  ): Promise<U> {
    return this.request<U>(method, appendQuery(fillPath(template, params), query), body, options);
  }
}

/**
 * Typed surface of the generated endpoint methods. Declared as an interface so
 * it merges into {@link AmplifyClient} without emitting any runtime code: the
 * implementation is installed once from {@link ROUTES}.
 */
export interface ApiMethods {
  createApp(body: T.CreateAppRequest, options?: RequestOptions): Promise<T.AppResult>;
  listApps(query?: T.PageQuery, options?: RequestOptions): Promise<T.AppsResult>;
  createBackendEnvironment(
    appId: string,
    body: T.CreateBackendEnvironmentRequest,
    options?: RequestOptions
  ): Promise<T.BackendEnvironmentResult>;
  listBackendEnvironments(
    appId: string,
    query?: T.PageQuery & { environmentName?: string },
    options?: RequestOptions
  ): Promise<T.BackendEnvironmentsResult>;
  createBranch(
    appId: string,
    body: T.CreateBranchRequest,
    options?: RequestOptions
  ): Promise<T.BranchResult>;
  listBranches(
    appId: string,
    query?: T.PageQuery,
    options?: RequestOptions
  ): Promise<T.BranchesResult>;
  createDeployment(
    appId: string,
    branchName: string,
    body?: T.CreateDeploymentRequest,
    options?: RequestOptions
  ): Promise<T.DeploymentResult>;
  createDomainAssociation(
    appId: string,
    body: T.CreateDomainAssociationRequest,
    options?: RequestOptions
  ): Promise<T.DomainAssociationResult>;
  listDomainAssociations(
    appId: string,
    query?: T.PageQuery,
    options?: RequestOptions
  ): Promise<T.DomainAssociationsResult>;
  createWebhook(
    appId: string,
    body: T.CreateWebhookRequest,
    options?: RequestOptions
  ): Promise<T.WebhookResult>;
  listWebhooks(
    appId: string,
    query?: T.PageQuery,
    options?: RequestOptions
  ): Promise<T.WebhooksResult>;
  deleteApp(appId: string, options?: RequestOptions): Promise<T.AppResult>;
  getApp(appId: string, options?: RequestOptions): Promise<T.AppResult>;
  updateApp(
    appId: string,
    body: T.UpdateAppRequest,
    options?: RequestOptions
  ): Promise<T.AppResult>;
  deleteBackendEnvironment(
    appId: string,
    environmentName: string,
    options?: RequestOptions
  ): Promise<T.BackendEnvironmentResult>;
  getBackendEnvironment(
    appId: string,
    environmentName: string,
    options?: RequestOptions
  ): Promise<T.BackendEnvironmentResult>;
  deleteBranch(
    appId: string,
    branchName: string,
    options?: RequestOptions
  ): Promise<T.BranchResult>;
  getBranch(appId: string, branchName: string, options?: RequestOptions): Promise<T.BranchResult>;
  updateBranch(
    appId: string,
    branchName: string,
    body: T.UpdateBranchRequest,
    options?: RequestOptions
  ): Promise<T.BranchResult>;
  deleteDomainAssociation(
    appId: string,
    domainName: string,
    options?: RequestOptions
  ): Promise<T.DomainAssociationResult>;
  getDomainAssociation(
    appId: string,
    domainName: string,
    options?: RequestOptions
  ): Promise<T.DomainAssociationResult>;
  updateDomainAssociation(
    appId: string,
    domainName: string,
    body: T.UpdateDomainAssociationRequest,
    options?: RequestOptions
  ): Promise<T.DomainAssociationResult>;
  deleteJob(
    appId: string,
    branchName: string,
    jobId: string,
    options?: RequestOptions
  ): Promise<T.JobSummaryResult>;
  getJob(
    appId: string,
    branchName: string,
    jobId: string,
    options?: RequestOptions
  ): Promise<T.JobResult>;
  deleteWebhook(webhookId: string, options?: RequestOptions): Promise<T.WebhookResult>;
  getWebhook(webhookId: string, options?: RequestOptions): Promise<T.WebhookResult>;
  updateWebhook(
    webhookId: string,
    body: T.UpdateWebhookRequest,
    options?: RequestOptions
  ): Promise<T.WebhookResult>;
  generateAccessLogs(
    appId: string,
    body: T.GenerateAccessLogsRequest,
    options?: RequestOptions
  ): Promise<T.AccessLogsResult>;
  getArtifactUrl(artifactId: string, options?: RequestOptions): Promise<T.ArtifactUrlResult>;
  listArtifacts(
    appId: string,
    branchName: string,
    jobId: string,
    query?: T.PageQuery,
    options?: RequestOptions
  ): Promise<T.ArtifactsResult>;
  listJobs(
    appId: string,
    branchName: string,
    query?: T.PageQuery,
    options?: RequestOptions
  ): Promise<T.JobSummariesResult>;
  startJob(
    appId: string,
    branchName: string,
    body: T.StartJobRequest,
    options?: RequestOptions
  ): Promise<T.JobSummaryResult>;
  listTagsForResource(resourceArn: string, options?: RequestOptions): Promise<T.TagsResult>;
  tagResource(
    resourceArn: string,
    body: T.TagResourceRequest,
    options?: RequestOptions
  ): Promise<T.EmptyResult>;
  startDeployment(
    appId: string,
    branchName: string,
    body?: T.StartDeploymentRequest,
    options?: RequestOptions
  ): Promise<T.JobSummaryResult>;
  stopJob(
    appId: string,
    branchName: string,
    jobId: string,
    options?: RequestOptions
  ): Promise<T.JobSummaryResult>;
  untagResource(
    resourceArn: string,
    tagKeys: readonly string[],
    options?: RequestOptions
  ): Promise<T.EmptyResult>;
}

function pathKeys(template: string): string[] {
  return Array.from(template.matchAll(/\{([A-Za-z0-9_]+)\}/g), (match) => match[1] ?? "");
}

for (const [method, operationId, template] of ROUTES) {
  const name = operationId.charAt(0).toLowerCase() + operationId.slice(1);
  const keys = pathKeys(template);
  const kind =
    method === "POST"
      ? "b"
      : template.includes("#")
        ? "t"
        : operationId.startsWith("List") && !operationId.includes("Tags")
          ? "q"
          : "n";
  Object.defineProperty(AmplifyClient.prototype, name, {
    value: function (this: AmplifyClient, ...args: unknown[]): Promise<unknown> {
      const params: Record<string, string> = {};
      keys.forEach((key, index) => {
        const value = args[index];
        if (value !== undefined) {
          params[key] = String(value);
        }
      });
      const rest = args.slice(keys.length);
      const extra = rest[0];
      const query =
        kind === "q"
          ? (extra as QueryParams | undefined)
          : kind === "t"
            ? { tagKeys: extra as string[] }
            : undefined;
      const body = kind === "b" ? ((extra ?? {}) as JsonObject) : undefined;
      const options = rest[kind === "n" ? 0 : 1] as RequestOptions | undefined;
      return this.call(method, template, params, options, body, query);
    },
  });
}

/** Creates a client with the given configuration. */
export function createClient(config: AmplifyClientConfig = {}): AmplifyClient {
  return new AmplifyClient(config);
}

/**
 * Merges the typed endpoint methods into {@link AmplifyClient}: the interface
 * carries the signatures, the prototype loop above installs the one shared
 * implementation, so nothing is duplicated per endpoint.
 */
export interface AmplifyClient extends ApiMethods {}
