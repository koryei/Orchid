/**
 * Zero-dependency TypeScript SDK for the Apache Airflow stable REST API (2.5.3).
 *
 * Every operation lives in the compact route table below and the request
 * methods are generated from it, so the SDK stays tiny while covering 100% of
 * the OpenAPI `(METHOD, path)` pairs. Pure Web Standards only: `fetch`, `URL`,
 * `Headers`, `AbortController`.
 */
import {
  assertHeaderName,
  assertHeaderValue,
  assertSafeJson,
  assertSafePathValue,
  isForbiddenKey,
  redactUrl,
} from "./security";

/** HTTP methods supported by the Airflow REST API. */
export type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

/** A JSON-compatible value returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A single query-string value; arrays are serialised as repeated parameters. */
export type QueryParamValue = string | number | boolean | readonly string[] | undefined;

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
  readonly queryParams: readonly string[];
  readonly hasBody: boolean;
}

/** Arguments accepted by {@link AirflowClient.request} and {@link AirflowClient.callOperation}. */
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

/** Supplies a fresh access token; may be async and is de-duplicated per flight. */
export type TokenProvider = () => string | Promise<string>;

/** Configuration for {@link AirflowClient}. */
export interface AirflowClientOptions {
  /** API root; defaults to `http://localhost:8080/api/v1` (the Airflow webserver default). */
  baseUrl?: string;
  /** Bearer token, sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Rotating bearer token source; takes precedence over `token` when set. */
  getToken?: TokenProvider;
  /** Basic-auth credentials, sent as `Authorization: Basic <base64>`. */
  username?: string;
  password?: string;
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

/**
 * Error thrown for every non-2xx response or exhausted retry. Messages are
 * always credential-free: URLs are redacted before they are embedded.
 */
export class AirflowApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AirflowApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "http://localhost:8080/api/v1";
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/**
 * Route table. Each row is `METHOD|path|operationId|query,params` (the query
 * list is optional). Operations with a request body are exactly the `POST`
 * and `PATCH` rows.
 */
const ROWS: readonly string[] = [
  "GET|/config|get_config",
  "GET|/connections|get_connections|limit,offset,order_by",
  "POST|/connections|post_connection",
  "POST|/connections/test|test_connection",
  "DELETE|/connections/{connection_id}|delete_connection",
  "GET|/connections/{connection_id}|get_connection",
  "PATCH|/connections/{connection_id}|patch_connection|update_mask",
  "GET|/dagSources/{file_token}|get_dag_source",
  "GET|/dagWarnings|get_dag_warnings|dag_id,warning_type,limit,offset,order_by",
  "GET|/dags|get_dags|limit,offset,order_by,tags,only_active,dag_id_pattern",
  "PATCH|/dags|patch_dags|limit,offset,tags,update_mask,only_active,dag_id_pattern",
  "DELETE|/dags/{dag_id}|delete_dag",
  "GET|/dags/{dag_id}|get_dag",
  "PATCH|/dags/{dag_id}|patch_dag|update_mask",
  "POST|/dags/{dag_id}/clearTaskInstances|post_clear_task_instances",
  "GET|/dags/{dag_id}/dagRuns|get_dag_runs|limit,offset,execution_date_gte,execution_date_lte,start_date_gte,start_date_lte,end_date_gte,end_date_lte,state,order_by",
  "POST|/dags/{dag_id}/dagRuns|post_dag_run",
  "DELETE|/dags/{dag_id}/dagRuns/{dag_run_id}|delete_dag_run",
  "GET|/dags/{dag_id}/dagRuns/{dag_run_id}|get_dag_run",
  "PATCH|/dags/{dag_id}/dagRuns/{dag_run_id}|update_dag_run_state",
  "POST|/dags/{dag_id}/dagRuns/{dag_run_id}/clear|clear_dag_run",
  "PATCH|/dags/{dag_id}/dagRuns/{dag_run_id}/setNote|set_dag_run_note",
  "GET|/dags/{dag_id}/dagRuns/{dag_run_id}/taskInstances|get_task_instances|limit,offset,execution_date_gte,execution_date_lte,start_date_gte,start_date_lte,end_date_gte,end_date_lte,duration_gte,duration_lte,state,pool,queue",
  "GET|/dags/{dag_id}/dagRuns/{dag_run_id}/taskInstances/{task_id}|get_task_instance",
  "PATCH|/dags/{dag_id}/dagRuns/{dag_run_id}/taskInstances/{task_id}|patch_task_instance",
  "GET|/dags/{dag_id}/dagRuns/{dag_run_id}/taskInstances/{task_id}/links|get_extra_links",
  "GET|/dags/{dag_id}/dagRuns/{dag_run_id}/taskInstances/{task_id}/listMapped|get_mapped_task_instances|limit,offset,execution_date_gte,execution_date_lte,start_date_gte,start_date_lte,end_date_gte,end_date_lte,duration_gte,duration_lte,state,pool,queue,order_by",
  "GET|/dags/{dag_id}/dagRuns/{dag_run_id}/taskInstances/{task_id}/logs/{task_try_number}|get_log|full_content,map_index,token",
  "PATCH|/dags/{dag_id}/dagRuns/{dag_run_id}/taskInstances/{task_id}/setNote|set_task_instance_note",
  "GET|/dags/{dag_id}/dagRuns/{dag_run_id}/taskInstances/{task_id}/xcomEntries|get_xcom_entries|limit,offset",
  "GET|/dags/{dag_id}/dagRuns/{dag_run_id}/taskInstances/{task_id}/xcomEntries/{xcom_key}|get_xcom_entry|deserialize",
  "GET|/dags/{dag_id}/dagRuns/{dag_run_id}/taskInstances/{task_id}/{map_index}|get_mapped_task_instance",
  "PATCH|/dags/{dag_id}/dagRuns/{dag_run_id}/taskInstances/{task_id}/{map_index}|patch_mapped_task_instance",
  "PATCH|/dags/{dag_id}/dagRuns/{dag_run_id}/taskInstances/{task_id}/{map_index}/setNote|set_mapped_task_instance_note",
  "GET|/dags/{dag_id}/dagRuns/{dag_run_id}/upstreamDatasetEvents|get_upstream_dataset_events",
  "GET|/dags/{dag_id}/details|get_dag_details",
  "GET|/dags/{dag_id}/tasks|get_tasks|order_by",
  "GET|/dags/{dag_id}/tasks/{task_id}|get_task",
  "POST|/dags/{dag_id}/updateTaskInstancesState|post_set_task_instances_state",
  "POST|/dags/~/dagRuns/list|get_dag_runs_batch",
  "POST|/dags/~/dagRuns/~/taskInstances/list|get_task_instances_batch",
  "GET|/datasets|get_datasets|limit,offset,order_by,uri_pattern",
  "GET|/datasets/events|get_dataset_events|limit,offset,order_by,dataset_id,source_dag_id,source_task_id,source_run_id,source_map_index",
  "GET|/datasets/{uri}|get_dataset",
  "GET|/eventLogs|get_event_logs|limit,offset,order_by",
  "GET|/eventLogs/{event_log_id}|get_event_log",
  "GET|/health|get_health",
  "GET|/importErrors|get_import_errors|limit,offset,order_by",
  "GET|/importErrors/{import_error_id}|get_import_error",
  "GET|/permissions|get_permissions|limit,offset",
  "GET|/plugins|get_plugins|limit,offset",
  "GET|/pools|get_pools|limit,offset,order_by",
  "POST|/pools|post_pool",
  "DELETE|/pools/{pool_name}|delete_pool",
  "GET|/pools/{pool_name}|get_pool",
  "PATCH|/pools/{pool_name}|patch_pool|update_mask",
  "GET|/providers|get_providers",
  "GET|/roles|get_roles|limit,offset,order_by",
  "POST|/roles|post_role",
  "DELETE|/roles/{role_name}|delete_role",
  "GET|/roles/{role_name}|get_role",
  "PATCH|/roles/{role_name}|patch_role|update_mask",
  "GET|/users|get_users|limit,offset,order_by",
  "POST|/users|post_user",
  "DELETE|/users/{username}|delete_user",
  "GET|/users/{username}|get_user",
  "PATCH|/users/{username}|patch_user|update_mask",
  "GET|/variables|get_variables|limit,offset,order_by",
  "POST|/variables|post_variables",
  "DELETE|/variables/{variable_key}|delete_variable",
  "GET|/variables/{variable_key}|get_variable",
  "PATCH|/variables/{variable_key}|patch_variable|update_mask",
  "GET|/version|get_version",
];

function parseRow(row: string): EndpointDef {
  const [method = "", path = "", operationId = "", query = ""] = row.split("|");
  return {
    method,
    path,
    operationId,
    queryParams: query ? query.split(",") : [],
    hasBody: method === "POST" || method === "PATCH",
  };
}

/** Every operation of the Airflow stable API, in specification order. */
export const ENDPOINTS: readonly EndpointDef[] = ROWS.map(parseRow);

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
  if (base.username || base.password) {
    throw new Error("Refusing to use a base URL containing credentials");
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return assertSafePathValue(String(value), name);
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
      if (isForbiddenKey(key)) {
        throw new Error(`Refusing query parameter "${key}": prototype pollution vector`);
      }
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
  return err instanceof AirflowApiError && RETRYABLE_STATUS.has(err.status);
}

function basicAuthHeader(username: string, password: string): string {
  const raw = `${username}:${password}`;
  const encoded = typeof btoa === "function" ? btoa(raw) : Buffer.from(raw, "utf8").toString("base64");
  return `Basic ${encoded}`;
}

function headerBag(source: Record<string, string> | undefined): [string, string][] {
  if (!source) return [];
  return Object.entries(source).map(([name, value]) => [assertHeaderName(name), assertHeaderValue(value)]);
}

/**
 * Serialises token refreshes: concurrent callers share one in-flight refresh,
 * so a burst of 401s can never mint (or leak) more than one token at a time.
 */
export class TokenManager {
  private readonly provider: TokenProvider;
  private current?: string;
  private inflight?: Promise<string>;
  private refreshes = 0;

  constructor(provider: TokenProvider, initial?: string) {
    this.provider = provider;
    this.current = initial;
  }

  /** Number of provider invocations performed so far. */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** The cached token, refreshed at most once per concurrent flight. */
  async get(force = false): Promise<string> {
    if (!force && this.current !== undefined) {
      return this.current;
    }
    if (this.inflight) {
      return this.inflight;
    }
    this.refreshes += 1;
    this.inflight = Promise.resolve()
      .then(() => this.provider())
      .then((token) => {
        const value = assertHeaderValue(token);
        if (value.length === 0) {
          throw new Error("Token provider returned an empty token");
        }
        this.current = value;
        return value;
      })
      .finally(() => {
        this.inflight = undefined;
      });
    return this.inflight;
  }

  /** Drops the cached token so the next {@link get} refreshes it. */
  invalidate(): void {
    this.current = undefined;
  }
}

/** Typed client for the Apache Airflow stable REST API. */
export class AirflowClient {
  readonly baseUrl: string;
  readonly tokens?: TokenManager;
  private readonly authorization?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: AirflowClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    if (options.getToken) {
      this.tokens = new TokenManager(options.getToken, options.token);
    }
    this.authorization =
      options.token !== undefined && !options.getToken
        ? `Bearer ${options.token}`
        : options.username !== undefined
          ? basicAuthHeader(options.username, options.password ?? "")
          : undefined;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 250;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /**
   * Low-level JSON transport with retries, timeouts and abort support. A 401
   * on a token-managed client invalidates the cached token and re-authorizes
   * once, so a concurrent burst still performs a single refresh flight.
   */
  async request<T = JsonValue>(method: string, pathTemplate: string, args: OperationArgs = {}): Promise<T> {
    if (args.body !== undefined && typeof args.body === "object") {
      assertSafeJson(args.body);
    }
    const url = buildUrl(this.baseUrl, pathTemplate, args.pathParams, args.query);
    let reauthorized = false;
    for (let attempt = 0; ; attempt++) {
      try {
        return (await this.attempt(method, url, args)) as T;
      } catch (err) {
        if (err instanceof AirflowApiError && err.status === 401 && this.tokens && !reauthorized) {
          reauthorized = true;
          this.tokens.invalidate();
          await this.tokens.get();
          continue;
        }
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof AirflowApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * 2 ** attempt;
        await sleep(hinted);
      }
    }
  }

  private async attempt(method: string, url: string, args: OperationArgs): Promise<JsonValue> {
    const headers = new Headers();
    for (const [key, value] of headerBag(this.headers)) {
      headers.set(key, value);
    }
    for (const [key, value] of headerBag(args.headers)) {
      headers.set(key, value);
    }
    const bearer = this.tokens ? await this.tokens.get() : undefined;
    const authorization = bearer !== undefined ? `Bearer ${bearer}` : this.authorization;
    if (authorization !== undefined) {
      headers.set("Authorization", assertHeaderValue(authorization));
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
      const error = new AirflowApiError(
        `HTTP ${response.status} for ${method} ${redactUrl(url)}`,
        response.status,
        parsed
      );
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
}

/**
 * Typed convenience methods generated from the route table. The declarations
 * are compile-time only (erased from the bundle); the implementations are
 * installed on the prototype below.
 */
export interface AirflowClient {
  getDags(query?: QueryParams): Promise<JsonValue>;
  getDag(dagId: string): Promise<JsonValue>;
  patchDag(dagId: string, body: unknown, query?: QueryParams): Promise<JsonValue>;
  getLog(
    dagId: string,
    dagRunId: string,
    taskId: string,
    taskTryNumber: number,
    query?: QueryParams
  ): Promise<JsonValue>;
  deletePool(poolName: string): Promise<JsonValue>;
  getVersion(): Promise<JsonValue>;
}

function camelCase(operationId: string): string {
  return operationId.replace(/_([a-z])/g, (_match, letter: string) => letter.toUpperCase());
}

const PROTOTYPE = AirflowClient.prototype as unknown as Record<string, unknown>;

for (const def of ENDPOINTS) {
  const names = pathParamNames(def.path);
  PROTOTYPE[camelCase(def.operationId)] = function generated(
    this: AirflowClient,
    ...args: unknown[]
  ): Promise<JsonValue> {
    const pathParams: Record<string, string | number> = {};
    names.forEach((name, index) => {
      const value = args[index];
      if (typeof value === "string" || typeof value === "number") {
        pathParams[name] = value;
      }
    });
    const rest = args.slice(names.length);
    return this.request(def.method, def.path, {
      pathParams,
      body: def.hasBody ? rest[0] : undefined,
      query: (def.hasBody ? rest[1] : rest[0]) as QueryParams | undefined,
    });
  };
}
