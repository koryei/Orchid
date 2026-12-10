/**
 * Zero-dependency TypeScript SDK for the Azure HDInsight script actions API
 * (`apisguru-apis-azure.com-hdinsight-scriptactions-2015-03-01-preview-swagger`).
 *
 * Script action execution, persisted script action management and script
 * execution history over Azure Resource Manager, using only Web Standards:
 * `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CLUSTER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}";
const EXECUTE_SCRIPT_ACTIONS_PATH = `${CLUSTER_PATH}/executeScriptActions`;
const SCRIPT_ACTIONS_PATH = `${CLUSTER_PATH}/scriptActions`;
const SCRIPT_ACTION_PATH = `${SCRIPT_ACTIONS_PATH}/{scriptName}`;
const SCRIPT_EXECUTION_HISTORY_PATH = `${CLUSTER_PATH}/scriptExecutionHistory`;
const SCRIPT_EXECUTION_DETAIL_PATH = `${SCRIPT_EXECUTION_HISTORY_PATH}/{scriptExecutionId}`;
const PROMOTE_SCRIPT_EXECUTION_PATH = `${SCRIPT_EXECUTION_DETAIL_PATH}/promote`;

/** 100% of the operations defined in the HDInsight script actions OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: EXECUTE_SCRIPT_ACTIONS_PATH, operationId: "Clusters_ExecuteScriptActions" },
  { method: "GET", path: SCRIPT_ACTIONS_PATH, operationId: "ScriptActions_ListPersistedScripts" },
  { method: "DELETE", path: SCRIPT_ACTION_PATH, operationId: "ScriptActions_Delete" },
  { method: "GET", path: SCRIPT_EXECUTION_HISTORY_PATH, operationId: "ScriptExecutionHistory_List" },
  { method: "GET", path: SCRIPT_EXECUTION_DETAIL_PATH, operationId: "ScriptActions_GetExecutionDetail" },
  { method: "POST", path: PROMOTE_SCRIPT_EXECUTION_PATH, operationId: "ScriptExecutionHistory_Promote" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Describes the format of an error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Describes a script action on a running cluster. */
export interface ScriptAction {
  readonly applicationName?: string;
  readonly name: string;
  readonly parameters?: string;
  readonly roles: readonly string[];
  readonly uri: string;
}

/** The execution summary of a script action. */
export interface ScriptActionExecutionSummary {
  readonly instanceCount?: number;
  readonly status?: string;
}

/** The execution details of a script action. */
export interface RuntimeScriptActionDetail extends ScriptAction {
  readonly debugInformation?: string;
  readonly endTime?: string;
  readonly executionSummary?: readonly ScriptActionExecutionSummary[];
  readonly operation?: string;
  readonly scriptExecutionId?: number;
  readonly startTime?: string;
  readonly status?: string;
}

/** The persisted script action for a cluster. */
export interface ScriptActionPersistedGetResponseSpec {
  readonly applicationName?: string;
  readonly name?: string;
  readonly parameters?: string;
  readonly roles?: readonly string[];
  readonly uri?: string;
}

/** The persisted script action list for a cluster. */
export interface ScriptActionsList {
  readonly nextLink?: string;
  readonly value?: readonly RuntimeScriptActionDetail[];
}

/** The script execution history list for a cluster. */
export interface ScriptActionExecutionHistoryList {
  readonly nextLink?: string;
  readonly value?: readonly RuntimeScriptActionDetail[];
}

/** The list runtime script action detail response. */
export interface ClusterListRuntimeScriptActionDetailResult {
  readonly nextLink?: string;
  readonly value?: readonly RuntimeScriptActionDetail[];
}

/** A run time script action submitted for execution. */
export interface RuntimeScriptAction {
  readonly applicationName?: string;
  readonly name: string;
  readonly parameters?: string;
  readonly roles: readonly string[];
  readonly uri: string;
}

/** The parameters for executing script actions on a running cluster. */
export interface ExecuteScriptActionParameters {
  readonly persistOnSuccess: boolean;
  readonly scriptActions?: readonly RuntimeScriptAction[];
}

/** Constructor options for {@link ScriptActionsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-03-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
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
  readonly signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2015-03-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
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

function encodeSegment(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    return encodeSegment(key, params[key] ?? "");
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
 * Typed client for the Azure HDInsight script actions API.
 *
 * @example
 * const client = new ScriptActionsClient({ token: process.env.AZURE_TOKEN });
 * const actions = await client.listPersistedScriptActions("subid", "rg1", "cluster1");
 */
export class ScriptActionsClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${origin}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST .../clusters/{clusterName}/executeScriptActions` - executes script actions on a cluster. */
  async executeScriptActions(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    body: ExecuteScriptActionParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(EXECUTE_SCRIPT_ACTIONS_PATH, { subscriptionId, resourceGroupName, clusterName });
    await this.sendRaw("POST", path, { body, signal: options.signal });
  }

  /** `GET .../clusters/{clusterName}/scriptActions` - lists the persisted script actions of a cluster. */
  async listPersistedScriptActions(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<ScriptActionsList> {
    const path = fillPath(SCRIPT_ACTIONS_PATH, { subscriptionId, resourceGroupName, clusterName });
    return this.send<ScriptActionsList>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../clusters/{clusterName}/scriptActions/{scriptName}` - deletes a persisted script action. */
  async deleteScriptAction(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    scriptName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(SCRIPT_ACTION_PATH, { subscriptionId, resourceGroupName, clusterName, scriptName });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../clusters/{clusterName}/scriptExecutionHistory` - lists the scripts execution history. */
  async listScriptExecutionHistory(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    options: RequestOptions = {}
  ): Promise<ScriptActionExecutionHistoryList> {
    const path = fillPath(SCRIPT_EXECUTION_HISTORY_PATH, { subscriptionId, resourceGroupName, clusterName });
    return this.send<ScriptActionExecutionHistoryList>("GET", path, { signal: options.signal });
  }

  /** `GET .../scriptExecutionHistory/{scriptExecutionId}` - gets one script execution detail. */
  async getScriptExecutionDetail(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    scriptExecutionId: string,
    options: RequestOptions = {}
  ): Promise<RuntimeScriptActionDetail> {
    const path = fillPath(SCRIPT_EXECUTION_DETAIL_PATH, {
      subscriptionId,
      resourceGroupName,
      clusterName,
      scriptExecutionId,
    });
    return this.send<RuntimeScriptActionDetail>("GET", path, { signal: options.signal });
  }

  /** `POST .../scriptExecutionHistory/{scriptExecutionId}/promote` - promotes an ad-hoc execution to persisted. */
  async promoteScriptExecution(
    subscriptionId: string,
    resourceGroupName: string,
    clusterName: string,
    scriptExecutionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(PROMOTE_SCRIPT_EXECUTION_PATH, {
      subscriptionId,
      resourceGroupName,
      clusterName,
      scriptExecutionId,
    });
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new ScriptActionsClient(options)`. */
export function createClient(options: ClientOptions = {}): ScriptActionsClient {
  return new ScriptActionsClient(options);
}
