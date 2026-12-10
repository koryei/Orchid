/**
 * Zero-dependency TypeScript SDK for the Azure HDInsight Script Actions
 * Resource Provider
 * (`apisguru-apis-azure.com-hdinsight-scriptactions-2018-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CLUSTER_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.HDInsight/clusters/{clusterName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: `${CLUSTER_PREFIX}/executeScriptActions`,
    operationId: "Clusters_ExecuteScriptActions",
  },
  {
    method: "GET",
    path: `${CLUSTER_PREFIX}/scriptActions`,
    operationId: "ScriptActions_ListByCluster",
  },
  {
    method: "DELETE",
    path: `${CLUSTER_PREFIX}/scriptActions/{scriptName}`,
    operationId: "ScriptActions_Delete",
  },
  {
    method: "GET",
    path: `${CLUSTER_PREFIX}/scriptExecutionHistory`,
    operationId: "ScriptExecutionHistory_ListByCluster",
  },
  {
    method: "GET",
    path: `${CLUSTER_PREFIX}/scriptExecutionHistory/{scriptExecutionId}`,
    operationId: "ScriptActions_GetExecutionDetail",
  },
  {
    method: "POST",
    path: `${CLUSTER_PREFIX}/scriptExecutionHistory/{scriptExecutionId}/promote`,
    operationId: "ScriptExecutionHistory_Promote",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Describes a script action on a running cluster. */
export interface RuntimeScriptAction {
  readonly applicationName?: string;
  readonly name: string;
  readonly parameters?: string;
  readonly roles: readonly string[];
  readonly uri: string;
}

/** The parameters for executing script actions. */
export interface ExecuteScriptActionParameters {
  readonly persistOnSuccess: boolean;
  readonly scriptActions?: readonly RuntimeScriptAction[];
}

/** The execution summary of a script action. */
export interface ScriptActionExecutionSummary {
  readonly instanceCount?: number;
  readonly status?: string;
}

/** The execution details of a script action. */
export interface RuntimeScriptActionDetail extends RuntimeScriptAction {
  readonly debugInformation?: string;
  readonly endTime?: string;
  readonly executionSummary?: readonly ScriptActionExecutionSummary[];
  readonly operation?: string;
  readonly scriptExecutionId?: number;
  readonly startTime?: string;
  readonly status?: string;
}

/** The persisted script action for the cluster. */
export interface ScriptActionsList {
  readonly nextLink?: string;
  readonly value?: readonly RuntimeScriptActionDetail[];
}

/** The list script execution history response. */
export interface ScriptActionExecutionHistoryList {
  readonly nextLink?: string;
  readonly value?: readonly RuntimeScriptActionDetail[];
}

/** The persisted script action for cluster. */
export interface ScriptActionPersistedGetResponseSpec {
  readonly applicationName?: string;
  readonly name?: string;
  readonly parameters?: string;
  readonly roles?: readonly string[];
  readonly uri?: string;
}

/** Describes a script action on role on the cluster. */
export interface ScriptAction {
  readonly name: string;
  readonly parameters: string;
  readonly uri: string;
}

/** Describes the format of Error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

/** Path parameters shared by every operation of this API. */
export interface ClusterParams {
  subscriptionId: string;
  resourceGroupName: string;
  clusterName: string;
  apiVersion?: string;
}

/** Options accepted by `Clusters_ExecuteScriptActions`. */
export interface ExecuteScriptActionsParams extends ClusterParams {
  persistOnSuccess: boolean;
  scriptActions?: readonly RuntimeScriptAction[];
}

/** Options accepted by `ScriptActions_Delete`. */
export interface DeleteScriptActionParams extends ClusterParams {
  scriptName: string;
}

/** Options accepted by the script execution history operations. */
export interface ScriptExecutionHistoryParams extends ClusterParams {
  scriptExecutionId: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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

/**
 * Typed client for the Azure HDInsight Script Actions Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const actions = await client.scriptActionsListByCluster({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   clusterName: "cluster",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  /** The absolute path of a cluster sub-resource, with every segment encoded. */
  clusterPath(params: ClusterParams, suffix: string): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.HDInsight/clusters" +
      `/${encodeSegment(params.clusterName, "clusterName")}${suffix}`
    );
  }

  /**
   * `POST .../executeScriptActions` — executes script actions on the
   * specified HDInsight cluster.
   */
  async executeScriptActions(
    params: ExecuteScriptActionsParams,
    options: RequestOptions = {}
  ): Promise<void> {
    const body: ExecuteScriptActionParameters = {
      persistOnSuccess: params.persistOnSuccess,
    };
    if (params.scriptActions !== undefined) {
      return this.request<void>(
        "POST",
        this.clusterPath(params, "/executeScriptActions"),
        { "api-version": params.apiVersion ?? this.apiVersion },
        { persistOnSuccess: params.persistOnSuccess, scriptActions: params.scriptActions },
        options
      );
    }
    return this.request<void>(
      "POST",
      this.clusterPath(params, "/executeScriptActions"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /**
   * `GET .../scriptActions` — lists all the persisted script actions for the
   * specified cluster.
   */
  async scriptActionsListByCluster(
    params: ClusterParams,
    options: RequestOptions = {}
  ): Promise<ScriptActionsList> {
    return this.request<ScriptActionsList>(
      "GET",
      this.clusterPath(params, "/scriptActions"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `DELETE .../scriptActions/{scriptName}` — deletes a specified persisted
   * script action of the cluster.
   */
  async scriptActionsDelete(
    params: DeleteScriptActionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.clusterPath(params, `/scriptActions/${encodeSegment(params.scriptName, "scriptName")}`),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET .../scriptExecutionHistory` — lists all scripts' execution history
   * for the specified cluster.
   */
  async scriptExecutionHistoryListByCluster(
    params: ClusterParams,
    options: RequestOptions = {}
  ): Promise<ScriptActionExecutionHistoryList> {
    return this.request<ScriptActionExecutionHistoryList>(
      "GET",
      this.clusterPath(params, "/scriptExecutionHistory"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET .../scriptExecutionHistory/{scriptExecutionId}` — gets the script
   * execution detail for the given script execution ID.
   */
  async scriptActionsGetExecutionDetail(
    params: ScriptExecutionHistoryParams,
    options: RequestOptions = {}
  ): Promise<RuntimeScriptActionDetail> {
    return this.request<RuntimeScriptActionDetail>(
      "GET",
      this.clusterPath(
        params,
        `/scriptExecutionHistory/${encodeSegment(params.scriptExecutionId, "scriptExecutionId")}`
      ),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `POST .../scriptExecutionHistory/{scriptExecutionId}/promote` — promotes
   * the specified ad-hoc script execution to a persisted script.
   */
  async scriptExecutionHistoryPromote(
    params: ScriptExecutionHistoryParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      this.clusterPath(
        params,
        `/scriptExecutionHistory/${encodeSegment(params.scriptExecutionId, "scriptExecutionId")}/promote`
      ),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
