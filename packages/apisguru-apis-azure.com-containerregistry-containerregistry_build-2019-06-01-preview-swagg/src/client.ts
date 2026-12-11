/**
 * Zero-dependency TypeScript SDK for the Azure Container Registry Build API.
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import type {
  ClientOptions,
  EndpointSpec,
  FetchLike,
  QueryValue,
  RegistryScope,
  RequestOptions,
  RunsListParams,
  Run,
  RunGetLogResult,
  RunListResult,
  RunRequest,
  RunUpdateParameters,
  SourceUploadDefinition,
  Task,
  TaskListResult,
  TaskRun,
  TaskRunListResult,
  TaskRunUpdateParameters,
  TaskUpdateParameters,
} from "./models";

export * from "./models";

/** Registry scoped prefix shared by every operation of this API. */
const U =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}";

/** One short row per OpenAPI operation: method, path suffix, operationId. */
const ROWS: readonly (readonly [string, string, string])[] = [
  ["POST", "/listBuildSourceUploadUrl", "Registries_GetBuildSourceUploadUrl"],
  ["GET", "/runs", "Runs_List"],
  ["GET", "/runs/{runId}", "Runs_Get"],
  ["PATCH", "/runs/{runId}", "Runs_Update"],
  ["POST", "/runs/{runId}/cancel", "Runs_Cancel"],
  ["POST", "/runs/{runId}/listLogSasUrl", "Runs_GetLogSasUrl"],
  ["POST", "/scheduleRun", "Registries_ScheduleRun"],
  ["GET", "/taskRuns", "TaskRuns_List"],
  ["DELETE", "/taskRuns/{taskRunName}", "TaskRuns_Delete"],
  ["GET", "/taskRuns/{taskRunName}", "TaskRuns_Get"],
  ["PATCH", "/taskRuns/{taskRunName}", "TaskRuns_Update"],
  ["PUT", "/taskRuns/{taskRunName}", "TaskRuns_Create"],
  ["GET", "/tasks", "Tasks_List"],
  ["DELETE", "/tasks/{taskName}", "Tasks_Delete"],
  ["GET", "/tasks/{taskName}", "Tasks_Get"],
  ["PATCH", "/tasks/{taskName}", "Tasks_Update"],
  ["PUT", "/tasks/{taskName}", "Tasks_Create"],
  ["POST", "/tasks/{taskName}/listDetails", "Tasks_GetDetails"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, suffix, operationId]) => ({
  method,
  path: U + suffix,
  operationId,
}));

/** Maximum accepted response/request payload size in characters. */
export const MAX_PAYLOAD_CHARS = 4 * 1024 * 1024;
/** Maximum accepted object/array nesting depth for JSON payloads. */
export const MAX_JSON_DEPTH = 32;

const SLOT = /\{(\w+)\}/g;
const CRLF = /[\r\n\u0000]/;
const BAD_HEADER = /[^!#$%&'*+.^_`|~0-9A-Za-z-]/;
const BAD_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const SECRET =
  /(token|password|secret|authorization|signature|sig|bearer|basic|sharedkey)(\s*[:=]\s*|\s+)([^\s,;&"']+)/gi;
const POLLUTION = "Prototype pollution vector rejected: ";
const UNSAFE_PATH = "Unsafe path parameter: ";
const TRAVERSAL = /\.\.|\\|%2e|%2f|%5c/;

/** Thrown when an input value could escape its URL, header or schema slot. */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends UnsafeInputError {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Strip credentials from arbitrary text before it reaches a log or error message. */
export function redactSecrets(text: string): string {
  return text.replace(SECRET, "$1$2[REDACTED]");
}

/** Reject payloads carrying `__proto__`, `constructor` or `prototype` keys. */
export function assertNoPrototypePollution<T>(value: T, depth = 0): T {
  if (depth > MAX_JSON_DEPTH) throw new UnsafeInputError(POLLUTION + "<max-depth>");
  if (value !== null && typeof value === "object") {
    for (const key of Object.keys(value)) {
      if (BAD_KEYS.has(key)) throw new UnsafeInputError(POLLUTION + key);
      assertNoPrototypePollution((value as Record<string, unknown>)[key], depth + 1);
    }
  }
  return value;
}

/** Validate a header name and value; rejects CRLF, control characters and separators. */
export function sanitizeHeader(name: string, value: string): [string, string] {
  if (!name || BAD_HEADER.test(name)) throw new UnsafeInputError(`Invalid header name: ${redactSecrets(name)}`);
  if (CRLF.test(value)) throw new UnsafeInputError(`CRLF in header ${name}`);
  return [name, value];
}

/** Validate and percent-encode one path segment. */
export function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (CRLF.test(raw)) throw new UnsafeInputError("CRLF in path parameter");
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  if (TRAVERSAL.test((raw + "\n" + decoded).toLowerCase())) {
    throw new UnsafeInputError(UNSAFE_PATH + redactSecrets(raw));
  }
  return encodeURIComponent(raw);
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length > MAX_PAYLOAD_CHARS) throw new ApiError("Response payload too large", 200, undefined);
  if (!text) return undefined;
  try {
    return assertNoPrototypePollution(JSON.parse(text) as unknown);
  } catch (error) {
    if (error instanceof UnsafeInputError) throw error;
    if (ok) throw new ApiError("Malformed JSON response", 200, undefined);
    return redactSecrets(text);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Typed client for the Azure Container Registry Build API. */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly h: Record<string, string>;
  private readonly to: number;
  private readonly r: number;
  private readonly d: number;
  private readonly f: FetchLike;
  private readonly g: (() => Promise<string>) | undefined;
  private p: Promise<string> | null = null;
  private k: string | null = null;

  constructor(options: ClientOptions = {}) {
    const base = options.baseUrl ?? "https://management.azure.com";
    const protocol = new URL(base).protocol;
    if (protocol !== "https:" && protocol !== "http:") {
      throw new UnsafeInputError(`Unsupported protocol: ${protocol}`);
    }
    this.baseUrl = base;
    this.apiVersion = options.apiVersion ?? "2019-06-01-preview";
    this.subscriptionId = options.subscriptionId;
    this.h = options.headers ?? {};
    for (const [name, value] of Object.entries(this.h)) sanitizeHeader(name, value);
    this.to = options.timeoutMs ?? 15_000;
    this.r = options.maxRetries ?? 2;
    this.d = options.baseDelayMs ?? 50;
    this.f = options.fetch ?? globalThis.fetch;
    this.g = options.getToken;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (CRLF.test(path)) throw new UnsafeInputError("CRLF in request path");
    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(base + (path.startsWith("/") ? path : `/${path}`));
    if (url.origin !== new URL(base).origin || url.username || url.password) {
      throw new UnsafeInputError("URL origin mismatch (SSRF blocked)");
    }
    if (!url.pathname.startsWith("/subscriptions/")) {
      throw new UnsafeInputError("Request path escaped the API root");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
    }
    return url;
  }

  private authToken(): Promise<string | null> | string | null {
    if (!this.g) return null;
    if (this.k) return this.k;
    if (!this.p) {
      this.p = this.g()
        .then((issued) => {
          if (CRLF.test(issued)) throw new UnsafeInputError("CRLF in bearer token");
          this.k = issued;
          return issued;
        })
        .finally(() => {
          this.p = null;
        });
    }
    return this.p;
  }

  /** Dispatch one operation described by its path suffix (table-driven core). */
  async call<T>(
    method: string,
    suffix: string,
    scope: RegistryScope,
    values: readonly (string | number | boolean | undefined)[] = [],
    body?: unknown,
    options: RequestOptions = {},
    query?: Record<string, QueryValue>
  ): Promise<T> {
    const sub = scope.subscriptionId ?? this.subscriptionId;
    if (!sub) throw new UnsafeInputError("Missing required path parameter: subscriptionId");
    const all = [sub, scope.resourceGroupName, scope.registryName, ...values];
    let index = 0;
    const path = (U + suffix).replace(SLOT, () => encodeSegment(all[index++] ?? ""));
    return this.request<T>(method, path, query ?? {}, body, options);
  }

  /** List all runs of a registry. */
  runsList(params: RunsListParams, options: RequestOptions = {}): Promise<RunListResult> {
    return this.call<RunListResult>("GET", "/runs", params, [], undefined, options, {
      $filter: params.filter,
      $top: params.top,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    const token = await this.authToken();
    const outer = options.signal;

    for (let attempt = 0; attempt <= this.r; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.to);
      if (outer?.aborted) controller.abort();
      outer?.addEventListener("abort", () => controller.abort(), { once: true });
      try {
        const headers = new Headers(this.h);
        headers.set("Accept", "application/json");
        if (token) headers.set("Authorization", `Bearer ${token}`);
        let payload: string | undefined;
        if (body !== undefined) {
          const text = JSON.stringify(assertNoPrototypePollution(body));
          if (text.length > MAX_PAYLOAD_CHARS) throw new UnsafeInputError("Request payload too large");
          headers.set("Content-Type", "application/json");
          payload = text;
        }

        const response = await this.f(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) return parsed as T;
        const status = response.status;
        if ((status === 429 || (status > 501 && status < 505)) && attempt < this.r) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? 0);
          await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.d * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${status} for ${method} ${redactSecrets(path)}`, status, parsed);
      } catch (error) {
        if (error instanceof UnsafeInputError) throw error;
        if (outer?.aborted === true) throw error;
        if (attempt < this.r) {
          await sleep(this.d * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }

    throw new Error(`Request failed: ${method}`);
  }
}

/** Operation methods, generated from the ROWS table and merged into the class. */
export interface OrchidClient {
  registriesGetBuildSourceUploadUrl(scope: RegistryScope, options?: RequestOptions): Promise<SourceUploadDefinition>;
  runsGet(scope: RegistryScope, runId: string, options?: RequestOptions): Promise<Run>;
  runsUpdate(scope: RegistryScope, runId: string, body: RunUpdateParameters, options?: RequestOptions): Promise<Run>;
  runsCancel(scope: RegistryScope, runId: string, options?: RequestOptions): Promise<unknown>;
  runsGetLogSasUrl(scope: RegistryScope, runId: string, options?: RequestOptions): Promise<RunGetLogResult>;
  registriesScheduleRun(scope: RegistryScope, body: RunRequest, options?: RequestOptions): Promise<Run>;
  taskRunsList(scope: RegistryScope, options?: RequestOptions): Promise<TaskRunListResult>;
  taskRunsDelete(scope: RegistryScope, taskRunName: string, options?: RequestOptions): Promise<unknown>;
  taskRunsGet(scope: RegistryScope, taskRunName: string, options?: RequestOptions): Promise<TaskRun>;
  taskRunsUpdate(
    scope: RegistryScope,
    taskRunName: string,
    body: TaskRunUpdateParameters,
    options?: RequestOptions
  ): Promise<TaskRun>;
  taskRunsCreate(scope: RegistryScope, taskRunName: string, body: TaskRun, options?: RequestOptions): Promise<TaskRun>;
  tasksList(scope: RegistryScope, options?: RequestOptions): Promise<TaskListResult>;
  tasksDelete(scope: RegistryScope, taskName: string, options?: RequestOptions): Promise<unknown>;
  tasksGet(scope: RegistryScope, taskName: string, options?: RequestOptions): Promise<Task>;
  tasksUpdate(scope: RegistryScope, taskName: string, body: TaskUpdateParameters, options?: RequestOptions): Promise<Task>;
  tasksCreate(scope: RegistryScope, taskName: string, body: Task, options?: RequestOptions): Promise<Task>;
  tasksGetDetails(scope: RegistryScope, taskName: string, options?: RequestOptions): Promise<Task>;
}

const proto = OrchidClient.prototype as unknown as Record<string, unknown>;
for (const [method, suffix, operationId] of ROWS) {
  if (operationId === "Runs_List") continue;
  const slots = [...suffix.matchAll(SLOT)].length;
  const hasBody = method === "PUT" || method === "PATCH" || suffix === "/scheduleRun";
  const name = operationId.replace(/_/g, "").replace(/^./, (c) => c.toLowerCase());
  proto[name] = function (this: OrchidClient, scope: RegistryScope, ...args: unknown[]): Promise<unknown> {
    const values = args.splice(0, slots) as string[];
    const body = hasBody ? args.shift() : undefined;
    return this.call(method, suffix, scope, values, body, (args[0] as RequestOptions | undefined) ?? {});
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
