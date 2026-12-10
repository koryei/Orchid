/**
 * Zero-dependency TypeScript SDK for the Apache Airflow stable REST API (2.5.3).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * {@link SDK_ENDPOINTS} mirrors every `(METHOD, path)` pair declared in
 * `specs/valid/apisguru-apis-apache.org-airflow-2.5.3-openapi.json`.
 */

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
  readonly summary: string;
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

/** Configuration for {@link AirflowClient}. */
export interface AirflowClientOptions {
  /** API root; defaults to `http://localhost:8080/api/v1` (the Airflow webserver default). */
  baseUrl?: string;
  /** Bearer token, sent as `Authorization: Bearer <token>`. */
  token?: string;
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

/** Error thrown for every non-2xx response or exhausted retry. */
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

function endpoint(
  method: HttpMethod,
  path: string,
  operationId: string,
  summary: string,
  queryParams: readonly string[] = [],
  hasBody = false
): EndpointDef {
  return { method, path, operationId, summary, queryParams, hasBody };
}

/**
 * Every operation of the Airflow stable API, in specification order.
 * `pathParams` are derived from the `{placeholder}` names in `path`.
 */
export const ENDPOINTS: readonly EndpointDef[] = [
  endpoint("GET", "/config", "get_config", "Get current configuration"),
  endpoint("GET", "/connections", "get_connections", "List connections", ["limit", "offset", "order_by"]),
  endpoint("POST", "/connections", "post_connection", "Create a connection", [], true),
  endpoint("POST", "/connections/test", "test_connection", "Test a connection", [], true),
  endpoint("DELETE", "/connections/{connection_id}", "delete_connection", "Delete a connection"),
  endpoint("GET", "/connections/{connection_id}", "get_connection", "Get a connection"),
  endpoint("PATCH", "/connections/{connection_id}", "patch_connection", "Update a connection", ["update_mask"], true),
  endpoint("GET", "/dagSources/{file_token}", "get_dag_source", "Get a source code"),
  endpoint("GET", "/dagWarnings", "get_dag_warnings", "List dag warnings", ["dag_id", "warning_type", "limit", "offset", "order_by"]),
  endpoint("GET", "/dags", "get_dags", "List DAGs", ["limit", "offset", "order_by", "tags", "only_active", "dag_id_pattern"]),
  endpoint("PATCH", "/dags", "patch_dags", "Update DAGs", ["limit", "offset", "tags", "update_mask", "only_active", "dag_id_pattern"], true),
  endpoint("DELETE", "/dags/{dag_id}", "delete_dag", "Delete a DAG"),
  endpoint("GET", "/dags/{dag_id}", "get_dag", "Get basic information about a DAG"),
  endpoint("PATCH", "/dags/{dag_id}", "patch_dag", "Update a DAG", ["update_mask"], true),
  endpoint("POST", "/dags/{dag_id}/clearTaskInstances", "post_clear_task_instances", "Clear a set of task instances", [], true),
  endpoint("GET", "/dags/{dag_id}/dagRuns", "get_dag_runs", "List DAG runs", [
    "limit",
    "offset",
    "execution_date_gte",
    "execution_date_lte",
    "start_date_gte",
    "start_date_lte",
    "end_date_gte",
    "end_date_lte",
    "state",
    "order_by",
  ]),
  endpoint("POST", "/dags/{dag_id}/dagRuns", "post_dag_run", "Trigger a new DAG run", [], true),
  endpoint("DELETE", "/dags/{dag_id}/dagRuns/{dag_run_id}", "delete_dag_run", "Delete a DAG run"),
  endpoint("GET", "/dags/{dag_id}/dagRuns/{dag_run_id}", "get_dag_run", "Get a DAG run"),
  endpoint("PATCH", "/dags/{dag_id}/dagRuns/{dag_run_id}", "update_dag_run_state", "Modify a DAG run", [], true),
  endpoint("POST", "/dags/{dag_id}/dagRuns/{dag_run_id}/clear", "clear_dag_run", "Clear a DAG run", [], true),
  endpoint("PATCH", "/dags/{dag_id}/dagRuns/{dag_run_id}/setNote", "set_dag_run_note", "Update the DagRun note.", [], true),
  endpoint("GET", "/dags/{dag_id}/dagRuns/{dag_run_id}/taskInstances", "get_task_instances", "List task instances", [
    "limit",
    "offset",
    "execution_date_gte",
    "execution_date_lte",
    "start_date_gte",
    "start_date_lte",
    "end_date_gte",
    "end_date_lte",
    "duration_gte",
    "duration_lte",
    "state",
    "pool",
    "queue",
  ]),
  endpoint("GET", "/dags/{dag_id}/dagRuns/{dag_run_id}/taskInstances/{task_id}", "get_task_instance", "Get a task instance"),
  endpoint("PATCH", "/dags/{dag_id}/dagRuns/{dag_run_id}/taskInstances/{task_id}", "patch_task_instance", "Updates the state of a task instance", [], true),
  endpoint("GET", "/dags/{dag_id}/dagRuns/{dag_run_id}/taskInstances/{task_id}/links", "get_extra_links", "List extra links"),
  endpoint("GET", "/dags/{dag_id}/dagRuns/{dag_run_id}/taskInstances/{task_id}/listMapped", "get_mapped_task_instances", "List mapped task instances", [
    "limit",
    "offset",
    "execution_date_gte",
    "execution_date_lte",
    "start_date_gte",
    "start_date_lte",
    "end_date_gte",
    "end_date_lte",
    "duration_gte",
    "duration_lte",
    "state",
    "pool",
    "queue",
    "order_by",
  ]),
  endpoint("GET", "/dags/{dag_id}/dagRuns/{dag_run_id}/taskInstances/{task_id}/logs/{task_try_number}", "get_log", "Get logs", [
    "full_content",
    "map_index",
    "token",
  ]),
  endpoint("PATCH", "/dags/{dag_id}/dagRuns/{dag_run_id}/taskInstances/{task_id}/setNote", "set_task_instance_note", "Update the TaskInstance note.", [], true),
  endpoint("GET", "/dags/{dag_id}/dagRuns/{dag_run_id}/taskInstances/{task_id}/xcomEntries", "get_xcom_entries", "List XCom entries", ["limit", "offset"]),
  endpoint("GET", "/dags/{dag_id}/dagRuns/{dag_run_id}/taskInstances/{task_id}/xcomEntries/{xcom_key}", "get_xcom_entry", "Get an XCom entry", ["deserialize"]),
  endpoint("GET", "/dags/{dag_id}/dagRuns/{dag_run_id}/taskInstances/{task_id}/{map_index}", "get_mapped_task_instance", "Get a mapped task instance"),
  endpoint("PATCH", "/dags/{dag_id}/dagRuns/{dag_run_id}/taskInstances/{task_id}/{map_index}", "patch_mapped_task_instance", "Updates the state of a mapped task instance", [], true),
  endpoint("PATCH", "/dags/{dag_id}/dagRuns/{dag_run_id}/taskInstances/{task_id}/{map_index}/setNote", "set_mapped_task_instance_note", "Update the TaskInstance note.", [], true),
  endpoint("GET", "/dags/{dag_id}/dagRuns/{dag_run_id}/upstreamDatasetEvents", "get_upstream_dataset_events", "Get dataset events for a DAG run"),
  endpoint("GET", "/dags/{dag_id}/details", "get_dag_details", "Get a simplified representation of DAG"),
  endpoint("GET", "/dags/{dag_id}/tasks", "get_tasks", "Get tasks for DAG", ["order_by"]),
  endpoint("GET", "/dags/{dag_id}/tasks/{task_id}", "get_task", "Get simplified representation of a task"),
  endpoint("POST", "/dags/{dag_id}/updateTaskInstancesState", "post_set_task_instances_state", "Set a state of task instances", [], true),
  endpoint("POST", "/dags/~/dagRuns/list", "get_dag_runs_batch", "List DAG runs (batch)", [], true),
  endpoint("POST", "/dags/~/dagRuns/~/taskInstances/list", "get_task_instances_batch", "List task instances (batch)", [], true),
  endpoint("GET", "/datasets", "get_datasets", "List datasets", ["limit", "offset", "order_by", "uri_pattern"]),
  endpoint("GET", "/datasets/events", "get_dataset_events", "Get dataset events", [
    "limit",
    "offset",
    "order_by",
    "dataset_id",
    "source_dag_id",
    "source_task_id",
    "source_run_id",
    "source_map_index",
  ]),
  endpoint("GET", "/datasets/{uri}", "get_dataset", "Get a dataset"),
  endpoint("GET", "/eventLogs", "get_event_logs", "List log entries", ["limit", "offset", "order_by"]),
  endpoint("GET", "/eventLogs/{event_log_id}", "get_event_log", "Get a log entry"),
  endpoint("GET", "/health", "get_health", "Get instance status"),
  endpoint("GET", "/importErrors", "get_import_errors", "List import errors", ["limit", "offset", "order_by"]),
  endpoint("GET", "/importErrors/{import_error_id}", "get_import_error", "Get an import error"),
  endpoint("GET", "/permissions", "get_permissions", "List permissions", ["limit", "offset"]),
  endpoint("GET", "/plugins", "get_plugins", "Get a list of loaded plugins", ["limit", "offset"]),
  endpoint("GET", "/pools", "get_pools", "List pools", ["limit", "offset", "order_by"]),
  endpoint("POST", "/pools", "post_pool", "Create a pool", [], true),
  endpoint("DELETE", "/pools/{pool_name}", "delete_pool", "Delete a pool"),
  endpoint("GET", "/pools/{pool_name}", "get_pool", "Get a pool"),
  endpoint("PATCH", "/pools/{pool_name}", "patch_pool", "Update a pool", ["update_mask"], true),
  endpoint("GET", "/providers", "get_providers", "List providers"),
  endpoint("GET", "/roles", "get_roles", "List roles", ["limit", "offset", "order_by"]),
  endpoint("POST", "/roles", "post_role", "Create a role", [], true),
  endpoint("DELETE", "/roles/{role_name}", "delete_role", "Delete a role"),
  endpoint("GET", "/roles/{role_name}", "get_role", "Get a role"),
  endpoint("PATCH", "/roles/{role_name}", "patch_role", "Update a role", ["update_mask"], true),
  endpoint("GET", "/users", "get_users", "List users", ["limit", "offset", "order_by"]),
  endpoint("POST", "/users", "post_user", "Create a user", [], true),
  endpoint("DELETE", "/users/{username}", "delete_user", "Delete a user"),
  endpoint("GET", "/users/{username}", "get_user", "Get a user"),
  endpoint("PATCH", "/users/{username}", "patch_user", "Update a user", ["update_mask"], true),
  endpoint("GET", "/variables", "get_variables", "List variables", ["limit", "offset", "order_by"]),
  endpoint("POST", "/variables", "post_variables", "Create a variable", [], true),
  endpoint("DELETE", "/variables/{variable_key}", "delete_variable", "Delete a variable"),
  endpoint("GET", "/variables/{variable_key}", "get_variable", "Get a variable"),
  endpoint("PATCH", "/variables/{variable_key}", "patch_variable", "Update a variable", ["update_mask"], true),
  endpoint("GET", "/version", "get_version", "Get version information"),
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
  return err instanceof AirflowApiError && RETRYABLE_STATUS.has(err.status);
}

function basicAuthHeader(username: string, password: string): string {
  const raw = `${username}:${password}`;
  const encoded = typeof btoa === "function" ? btoa(raw) : Buffer.from(raw, "utf8").toString("base64");
  return `Basic ${encoded}`;
}

/** Typed client for the Apache Airflow stable REST API. */
export class AirflowClient {
  readonly baseUrl: string;
  private readonly authorization?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: AirflowClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.authorization =
      options.token !== undefined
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

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T = JsonValue>(method: string, pathTemplate: string, args: OperationArgs = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, args.pathParams, args.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return (await this.attempt(method, url, args)) as T;
      } catch (err) {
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
      const error = new AirflowApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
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

  getConfig(query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("get_config", { query });
  }

  getConnections(query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("get_connections", { query });
  }

  postConnection(body: unknown): Promise<JsonValue> {
    return this.callOperation("post_connection", { body });
  }

  testConnection(body: unknown): Promise<JsonValue> {
    return this.callOperation("test_connection", { body });
  }

  deleteConnection(connectionId: string): Promise<JsonValue> {
    return this.callOperation("delete_connection", { pathParams: { connection_id: connectionId } });
  }

  getConnection(connectionId: string): Promise<JsonValue> {
    return this.callOperation("get_connection", { pathParams: { connection_id: connectionId } });
  }

  patchConnection(connectionId: string, body: unknown, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("patch_connection", { pathParams: { connection_id: connectionId }, body, query });
  }

  getDagSource(fileToken: string): Promise<JsonValue> {
    return this.callOperation("get_dag_source", { pathParams: { file_token: fileToken } });
  }

  getDagWarnings(query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("get_dag_warnings", { query });
  }

  getDags(query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("get_dags", { query });
  }

  patchDags(query: QueryParams, body: unknown): Promise<JsonValue> {
    return this.callOperation("patch_dags", { query, body });
  }

  deleteDag(dagId: string): Promise<JsonValue> {
    return this.callOperation("delete_dag", { pathParams: { dag_id: dagId } });
  }

  getDag(dagId: string): Promise<JsonValue> {
    return this.callOperation("get_dag", { pathParams: { dag_id: dagId } });
  }

  patchDag(dagId: string, body: unknown, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("patch_dag", { pathParams: { dag_id: dagId }, body, query });
  }

  postClearTaskInstances(dagId: string, body: unknown): Promise<JsonValue> {
    return this.callOperation("post_clear_task_instances", { pathParams: { dag_id: dagId }, body });
  }

  getDagRuns(dagId: string, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("get_dag_runs", { pathParams: { dag_id: dagId }, query });
  }

  postDagRun(dagId: string, body: unknown): Promise<JsonValue> {
    return this.callOperation("post_dag_run", { pathParams: { dag_id: dagId }, body });
  }

  deleteDagRun(dagId: string, dagRunId: string): Promise<JsonValue> {
    return this.callOperation("delete_dag_run", { pathParams: { dag_id: dagId, dag_run_id: dagRunId } });
  }

  getDagRun(dagId: string, dagRunId: string): Promise<JsonValue> {
    return this.callOperation("get_dag_run", { pathParams: { dag_id: dagId, dag_run_id: dagRunId } });
  }

  updateDagRunState(dagId: string, dagRunId: string, body: unknown): Promise<JsonValue> {
    return this.callOperation("update_dag_run_state", { pathParams: { dag_id: dagId, dag_run_id: dagRunId }, body });
  }

  clearDagRun(dagId: string, dagRunId: string, body: unknown): Promise<JsonValue> {
    return this.callOperation("clear_dag_run", { pathParams: { dag_id: dagId, dag_run_id: dagRunId }, body });
  }

  setDagRunNote(dagId: string, dagRunId: string, body: unknown): Promise<JsonValue> {
    return this.callOperation("set_dag_run_note", { pathParams: { dag_id: dagId, dag_run_id: dagRunId }, body });
  }

  getTaskInstances(dagId: string, dagRunId: string, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("get_task_instances", { pathParams: { dag_id: dagId, dag_run_id: dagRunId }, query });
  }

  getTaskInstance(dagId: string, dagRunId: string, taskId: string): Promise<JsonValue> {
    return this.callOperation("get_task_instance", {
      pathParams: { dag_id: dagId, dag_run_id: dagRunId, task_id: taskId },
    });
  }

  patchTaskInstance(dagId: string, dagRunId: string, taskId: string, body: unknown): Promise<JsonValue> {
    return this.callOperation("patch_task_instance", {
      pathParams: { dag_id: dagId, dag_run_id: dagRunId, task_id: taskId },
      body,
    });
  }

  getExtraLinks(dagId: string, dagRunId: string, taskId: string): Promise<JsonValue> {
    return this.callOperation("get_extra_links", {
      pathParams: { dag_id: dagId, dag_run_id: dagRunId, task_id: taskId },
    });
  }

  getMappedTaskInstances(dagId: string, dagRunId: string, taskId: string, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("get_mapped_task_instances", {
      pathParams: { dag_id: dagId, dag_run_id: dagRunId, task_id: taskId },
      query,
    });
  }

  getLog(dagId: string, dagRunId: string, taskId: string, taskTryNumber: number, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("get_log", {
      pathParams: { dag_id: dagId, dag_run_id: dagRunId, task_id: taskId, task_try_number: taskTryNumber },
      query,
    });
  }

  setTaskInstanceNote(dagId: string, dagRunId: string, taskId: string, body: unknown): Promise<JsonValue> {
    return this.callOperation("set_task_instance_note", {
      pathParams: { dag_id: dagId, dag_run_id: dagRunId, task_id: taskId },
      body,
    });
  }

  getXcomEntries(dagId: string, dagRunId: string, taskId: string, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("get_xcom_entries", {
      pathParams: { dag_id: dagId, dag_run_id: dagRunId, task_id: taskId },
      query,
    });
  }

  getXcomEntry(dagId: string, dagRunId: string, taskId: string, xcomKey: string, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("get_xcom_entry", {
      pathParams: { dag_id: dagId, dag_run_id: dagRunId, task_id: taskId, xcom_key: xcomKey },
      query,
    });
  }

  getMappedTaskInstance(dagId: string, dagRunId: string, taskId: string, mapIndex: number): Promise<JsonValue> {
    return this.callOperation("get_mapped_task_instance", {
      pathParams: { dag_id: dagId, dag_run_id: dagRunId, task_id: taskId, map_index: mapIndex },
    });
  }

  patchMappedTaskInstance(dagId: string, dagRunId: string, taskId: string, mapIndex: number, body: unknown): Promise<JsonValue> {
    return this.callOperation("patch_mapped_task_instance", {
      pathParams: { dag_id: dagId, dag_run_id: dagRunId, task_id: taskId, map_index: mapIndex },
      body,
    });
  }

  setMappedTaskInstanceNote(dagId: string, dagRunId: string, taskId: string, mapIndex: number, body: unknown): Promise<JsonValue> {
    return this.callOperation("set_mapped_task_instance_note", {
      pathParams: { dag_id: dagId, dag_run_id: dagRunId, task_id: taskId, map_index: mapIndex },
      body,
    });
  }

  getUpstreamDatasetEvents(dagId: string, dagRunId: string): Promise<JsonValue> {
    return this.callOperation("get_upstream_dataset_events", { pathParams: { dag_id: dagId, dag_run_id: dagRunId } });
  }

  getDagDetails(dagId: string): Promise<JsonValue> {
    return this.callOperation("get_dag_details", { pathParams: { dag_id: dagId } });
  }

  getTasks(dagId: string, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("get_tasks", { pathParams: { dag_id: dagId }, query });
  }

  getTask(dagId: string, taskId: string): Promise<JsonValue> {
    return this.callOperation("get_task", { pathParams: { dag_id: dagId, task_id: taskId } });
  }

  postSetTaskInstancesState(dagId: string, body: unknown): Promise<JsonValue> {
    return this.callOperation("post_set_task_instances_state", { pathParams: { dag_id: dagId }, body });
  }

  getDagRunsBatch(body: unknown): Promise<JsonValue> {
    return this.callOperation("get_dag_runs_batch", { body });
  }

  getTaskInstancesBatch(body: unknown): Promise<JsonValue> {
    return this.callOperation("get_task_instances_batch", { body });
  }

  getDatasets(query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("get_datasets", { query });
  }

  getDatasetEvents(query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("get_dataset_events", { query });
  }

  getDataset(uri: string): Promise<JsonValue> {
    return this.callOperation("get_dataset", { pathParams: { uri } });
  }

  getEventLogs(query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("get_event_logs", { query });
  }

  getEventLog(eventLogId: number): Promise<JsonValue> {
    return this.callOperation("get_event_log", { pathParams: { event_log_id: eventLogId } });
  }

  getHealth(): Promise<JsonValue> {
    return this.callOperation("get_health");
  }

  getImportErrors(query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("get_import_errors", { query });
  }

  getImportError(importErrorId: number): Promise<JsonValue> {
    return this.callOperation("get_import_error", { pathParams: { import_error_id: importErrorId } });
  }

  getPermissions(query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("get_permissions", { query });
  }

  getPlugins(query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("get_plugins", { query });
  }

  getPools(query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("get_pools", { query });
  }

  postPool(body: unknown): Promise<JsonValue> {
    return this.callOperation("post_pool", { body });
  }

  deletePool(poolName: string): Promise<JsonValue> {
    return this.callOperation("delete_pool", { pathParams: { pool_name: poolName } });
  }

  getPool(poolName: string): Promise<JsonValue> {
    return this.callOperation("get_pool", { pathParams: { pool_name: poolName } });
  }

  patchPool(poolName: string, body: unknown, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("patch_pool", { pathParams: { pool_name: poolName }, body, query });
  }

  getProviders(): Promise<JsonValue> {
    return this.callOperation("get_providers");
  }

  getRoles(query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("get_roles", { query });
  }

  postRole(body: unknown): Promise<JsonValue> {
    return this.callOperation("post_role", { body });
  }

  deleteRole(roleName: string): Promise<JsonValue> {
    return this.callOperation("delete_role", { pathParams: { role_name: roleName } });
  }

  getRole(roleName: string): Promise<JsonValue> {
    return this.callOperation("get_role", { pathParams: { role_name: roleName } });
  }

  patchRole(roleName: string, body: unknown, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("patch_role", { pathParams: { role_name: roleName }, body, query });
  }

  getUsers(query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("get_users", { query });
  }

  postUser(body: unknown): Promise<JsonValue> {
    return this.callOperation("post_user", { body });
  }

  deleteUser(username: string): Promise<JsonValue> {
    return this.callOperation("delete_user", { pathParams: { username } });
  }

  getUser(username: string): Promise<JsonValue> {
    return this.callOperation("get_user", { pathParams: { username } });
  }

  patchUser(username: string, body: unknown, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("patch_user", { pathParams: { username }, body, query });
  }

  getVariables(query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("get_variables", { query });
  }

  postVariables(body: unknown): Promise<JsonValue> {
    return this.callOperation("post_variables", { body });
  }

  deleteVariable(variableKey: string): Promise<JsonValue> {
    return this.callOperation("delete_variable", { pathParams: { variable_key: variableKey } });
  }

  getVariable(variableKey: string): Promise<JsonValue> {
    return this.callOperation("get_variable", { pathParams: { variable_key: variableKey } });
  }

  patchVariable(variableKey: string, body: unknown, query?: QueryParams): Promise<JsonValue> {
    return this.callOperation("patch_variable", { pathParams: { variable_key: variableKey }, body, query });
  }

  getVersion(): Promise<JsonValue> {
    return this.callOperation("get_version");
  }
}
