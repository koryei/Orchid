/**
 * Zero-dependency TypeScript SDK for the Google Cloud Composer API (v1beta1).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * {@link SDK_ENDPOINTS} mirrors every `(METHOD, path)` pair declared in
 * `specs/valid/apisguru-apis-googleapis.com-composer-v1beta1-openapi.json`.
 */

/** HTTP methods used by the Composer API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** A JSON-compatible value returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A single query-string value; arrays are serialised as repeated parameters. */
export type QueryParamValue = string | number | boolean | readonly (string | number)[] | undefined;

/** Query parameters keyed by their OpenAPI parameter name. */
export type QueryParams = Record<string, QueryParamValue>;

/** One OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Operation metadata: everything needed to build a request or an MCP tool. */
export interface EndpointDef extends SdkEndpoint {
  readonly summary: string;
  readonly queryParams: readonly string[];
  readonly hasBody: boolean;
}

/** Arguments accepted by {@link ComposerClient.request} and {@link ComposerClient.callOperation}. */
export interface OperationArgs {
  /** Values for `{placeholders}` in the path template. */
  pathParams?: Record<string, string | number>;
  /** Query string parameters; `undefined` values are dropped. */
  query?: QueryParams;
  /** JSON body (objects are serialised) or a pre-built `BodyInit`. */
  body?: unknown;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Caller-provided abort signal. */
  signal?: AbortSignal;
}

/** Configuration for {@link ComposerClient}. */
export interface ComposerClientOptions {
  /** API root; defaults to `https://composer.googleapis.com`. */
  baseUrl?: string;
  /** OAuth 2.0 access token, sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** API key, sent as the `key` query parameter when no token is configured. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 250. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Error thrown for every non-2xx response or exhausted retry. */
export class ComposerApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ComposerApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://composer.googleapis.com";
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Query parameters shared by every method of the Google API surface. */
export const COMMON_QUERY_PARAMS: readonly string[] = [
  "$.xgafv",
  "access_token",
  "alt",
  "callback",
  "fields",
  "key",
  "oauth_token",
  "prettyPrint",
  "quotaUser",
  "upload_protocol",
  "uploadType",
];

function endpoint(
  method: HttpMethod,
  path: string,
  operationId: string,
  summary: string,
  queryParams: readonly string[] = [],
  hasBody = false
): EndpointDef {
  return { method, path, operationId, summary, queryParams: [...COMMON_QUERY_PARAMS, ...queryParams], hasBody };
}

/**
 * Every operation of the Composer v1beta1 API, in specification order.
 * `pathParams` are derived from the `{placeholder}` names in `path`.
 */
export const ENDPOINTS: readonly EndpointDef[] = [
  endpoint("POST", "/v1beta1/{environment}:checkUpgrade", "composer.projects.locations.environments.checkUpgrade", "Check if an upgrade operation on the environment will succeed", [], true),
  endpoint("POST", "/v1beta1/{environment}:databaseFailover", "composer.projects.locations.environments.databaseFailover", "Trigger database failover for a highly resilient environment", [], true),
  endpoint("POST", "/v1beta1/{environment}:executeAirflowCommand", "composer.projects.locations.environments.executeAirflowCommand", "Execute an Airflow CLI command", [], true),
  endpoint("GET", "/v1beta1/{environment}:fetchDatabaseProperties", "composer.projects.locations.environments.fetchDatabaseProperties", "Fetch database properties"),
  endpoint("POST", "/v1beta1/{environment}:loadSnapshot", "composer.projects.locations.environments.loadSnapshot", "Load a snapshot into the environment", [], true),
  endpoint("POST", "/v1beta1/{environment}:pollAirflowCommand", "composer.projects.locations.environments.pollAirflowCommand", "Poll Airflow CLI command execution and fetch logs", [], true),
  endpoint("POST", "/v1beta1/{environment}:saveSnapshot", "composer.projects.locations.environments.saveSnapshot", "Create a snapshot of the environment", [], true),
  endpoint("POST", "/v1beta1/{environment}:stopAirflowCommand", "composer.projects.locations.environments.stopAirflowCommand", "Stop Airflow CLI command execution", [], true),
  endpoint("DELETE", "/v1beta1/{name}", "composer.projects.locations.operations.delete", "Delete a long-running operation"),
  endpoint("GET", "/v1beta1/{name}", "composer.projects.locations.operations.get", "Get the latest state of a long-running operation"),
  endpoint("PATCH", "/v1beta1/{name}", "composer.projects.locations.environments.patch", "Update an environment", ["updateMask"], true),
  endpoint("PUT", "/v1beta1/{name}", "composer.projects.locations.environments.userWorkloadsSecrets.update", "Update a user workloads Secret", [], true),
  endpoint("GET", "/v1beta1/{name}/operations", "composer.projects.locations.operations.list", "List operations matching a filter", ["filter", "pageSize", "pageToken"]),
  endpoint("POST", "/v1beta1/{name}:restartWebServer", "composer.projects.locations.environments.restartWebServer", "Restart the Airflow web server", [], true),
  endpoint("GET", "/v1beta1/{parent}/environments", "composer.projects.locations.environments.list", "List environments", ["pageSize", "pageToken"]),
  endpoint("POST", "/v1beta1/{parent}/environments", "composer.projects.locations.environments.create", "Create a new environment", [], true),
  endpoint("GET", "/v1beta1/{parent}/imageVersions", "composer.projects.locations.imageVersions.list", "List ImageVersions for a location", ["includePastReleases", "pageSize", "pageToken"]),
  endpoint("GET", "/v1beta1/{parent}/userWorkloadsConfigMaps", "composer.projects.locations.environments.userWorkloadsConfigMaps.list", "List user workloads ConfigMaps", ["pageSize", "pageToken"]),
  endpoint("POST", "/v1beta1/{parent}/userWorkloadsConfigMaps", "composer.projects.locations.environments.userWorkloadsConfigMaps.create", "Create a user workloads ConfigMap", [], true),
  endpoint("GET", "/v1beta1/{parent}/userWorkloadsSecrets", "composer.projects.locations.environments.userWorkloadsSecrets.list", "List user workloads Secrets", ["pageSize", "pageToken"]),
  endpoint("POST", "/v1beta1/{parent}/userWorkloadsSecrets", "composer.projects.locations.environments.userWorkloadsSecrets.create", "Create a user workloads Secret", [], true),
  endpoint("GET", "/v1beta1/{parent}/workloads", "composer.projects.locations.environments.workloads.list", "List workloads in an environment", ["filter", "pageSize", "pageToken"]),
];

const ENDPOINT_BY_OPERATION: ReadonlyMap<string, EndpointDef> = new Map(
  ENDPOINTS.map((def) => [def.operationId, def])
);

/** Extracts the `{placeholder}` names from a path template. */
export function pathParamNames(pathTemplate: string): string[] {
  return [...pathTemplate.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/**
 * Machine-readable manifest of every operation implemented by this SDK:
 * one entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ENDPOINTS.map((def) => ({
  method: def.method,
  path: def.path,
  operationId: def.operationId,
}));

function assertHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string, name: string): string {
  if (raw.length === 0) {
    throw new Error(`Path parameter "${name}" must not be empty`);
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error(`Path parameter "${name}" must not contain CR or LF`);
  }
  if (raw.split(/[/\\]/).some((segment) => segment === "..")) {
    throw new Error(`Path parameter "${name}" must not contain traversal segments`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting input
 * that could escape the configured origin.
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number>,
  query?: QueryParams
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value), name);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): JsonValue {
  if (text.length === 0) {
    return null;
  }
  try {
    return JSON.parse(text) as JsonValue;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryable(err: unknown): boolean {
  return err instanceof ComposerApiError && RETRYABLE_STATUS.has(err.status);
}

/** Typed client for the Google Cloud Composer API. */
export class ComposerClient {
  readonly baseUrl: string;
  private readonly authorization?: string;
  private readonly apiKey?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ComposerClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.authorization = options.token !== undefined ? `Bearer ${options.token}` : undefined;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 250;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T = JsonValue>(method: string, pathTemplate: string, args: OperationArgs = {}): Promise<T> {
    const query: QueryParams = { ...(args.query ?? {}) };
    if (this.apiKey !== undefined && this.authorization === undefined && query.key === undefined) {
      query.key = this.apiKey;
    }
    const url = buildUrl(this.baseUrl, pathTemplate, args.pathParams, query);
    for (let attempt = 0; ; attempt++) {
      try {
        return (await this.attempt(method, url, args)) as T;
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof ComposerApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * 2 ** attempt;
        await sleep(hinted);
      }
    }
  }

  private async attempt(method: string, url: string, args: OperationArgs): Promise<JsonValue> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, assertHeaderValue(value));
    }
    if (args.headers) {
      for (const [key, value] of Object.entries(args.headers)) {
        headers.set(key, assertHeaderValue(value));
      }
    }
    if (this.authorization) {
      headers.set("Authorization", assertHeaderValue(this.authorization));
    }
    headers.set("Accept", "application/json");
    let payload: BodyInit | undefined;
    if (args.body !== undefined) {
      if (typeof args.body === "string" || args.body instanceof FormData || args.body instanceof URLSearchParams) {
        payload = args.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(args.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const onAbort = (): void => controller.abort();
    args.signal?.addEventListener("abort", onAbort);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed;
      }
      const error = new ComposerApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 30_000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
      args.signal?.removeEventListener("abort", onAbort);
    }
  }

  /** Invokes an operation by its OpenAPI `operationId`. */
  callOperation(operationId: string, args: OperationArgs = {}): Promise<JsonValue> {
    const def = ENDPOINT_BY_OPERATION.get(operationId);
    if (!def) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<JsonValue>(def.method, def.path, args);
  }

  /** Resolves the metadata of an operation, or `undefined` when unknown. */
  describe(operationId: string): EndpointDef | undefined {
    return ENDPOINT_BY_OPERATION.get(operationId);
  }

  checkUpgrade(environment: string, body: unknown, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("composer.projects.locations.environments.checkUpgrade", { pathParams: { environment }, body, query });
  }

  databaseFailover(environment: string, body: unknown, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("composer.projects.locations.environments.databaseFailover", { pathParams: { environment }, body, query });
  }

  executeAirflowCommand(environment: string, body: unknown, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("composer.projects.locations.environments.executeAirflowCommand", { pathParams: { environment }, body, query });
  }

  fetchDatabaseProperties(environment: string, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("composer.projects.locations.environments.fetchDatabaseProperties", { pathParams: { environment }, query });
  }

  loadSnapshot(environment: string, body: unknown, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("composer.projects.locations.environments.loadSnapshot", { pathParams: { environment }, body, query });
  }

  pollAirflowCommand(environment: string, body: unknown, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("composer.projects.locations.environments.pollAirflowCommand", { pathParams: { environment }, body, query });
  }

  saveSnapshot(environment: string, body: unknown, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("composer.projects.locations.environments.saveSnapshot", { pathParams: { environment }, body, query });
  }

  stopAirflowCommand(environment: string, body: unknown, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("composer.projects.locations.environments.stopAirflowCommand", { pathParams: { environment }, body, query });
  }

  deleteOperation(name: string, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("composer.projects.locations.operations.delete", { pathParams: { name }, query });
  }

  getOperation(name: string, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("composer.projects.locations.operations.get", { pathParams: { name }, query });
  }

  patchEnvironment(name: string, body: unknown, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("composer.projects.locations.environments.patch", { pathParams: { name }, body, query });
  }

  updateUserWorkloadsSecret(name: string, body: unknown, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("composer.projects.locations.environments.userWorkloadsSecrets.update", { pathParams: { name }, body, query });
  }

  listOperations(name: string, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("composer.projects.locations.operations.list", { pathParams: { name }, query });
  }

  restartWebServer(name: string, body: unknown, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("composer.projects.locations.environments.restartWebServer", { pathParams: { name }, body, query });
  }

  listEnvironments(parent: string, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("composer.projects.locations.environments.list", { pathParams: { parent }, query });
  }

  createEnvironment(parent: string, body: unknown, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("composer.projects.locations.environments.create", { pathParams: { parent }, body, query });
  }

  listImageVersions(parent: string, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("composer.projects.locations.imageVersions.list", { pathParams: { parent }, query });
  }

  listUserWorkloadsConfigMaps(parent: string, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("composer.projects.locations.environments.userWorkloadsConfigMaps.list", { pathParams: { parent }, query });
  }

  createUserWorkloadsConfigMap(parent: string, body: unknown, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("composer.projects.locations.environments.userWorkloadsConfigMaps.create", { pathParams: { parent }, body, query });
  }

  listUserWorkloadsSecrets(parent: string, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("composer.projects.locations.environments.userWorkloadsSecrets.list", { pathParams: { parent }, query });
  }

  createUserWorkloadsSecret(parent: string, body: unknown, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("composer.projects.locations.environments.userWorkloadsSecrets.create", { pathParams: { parent }, body, query });
  }

  listWorkloads(parent: string, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("composer.projects.locations.environments.workloads.list", { pathParams: { parent }, query });
  }
}
