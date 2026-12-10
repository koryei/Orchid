/**
 * Zero-dependency TypeScript SDK for the Google Tasks API (v1).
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
  { method: "POST", path: "/tasks/v1/lists/{tasklist}/clear", operationId: "tasks.tasks.clear" },
  { method: "GET", path: "/tasks/v1/lists/{tasklist}/tasks", operationId: "tasks.tasks.list" },
  { method: "POST", path: "/tasks/v1/lists/{tasklist}/tasks", operationId: "tasks.tasks.insert" },
  { method: "DELETE", path: "/tasks/v1/lists/{tasklist}/tasks/{task}", operationId: "tasks.tasks.delete" },
  { method: "GET", path: "/tasks/v1/lists/{tasklist}/tasks/{task}", operationId: "tasks.tasks.get" },
  { method: "PATCH", path: "/tasks/v1/lists/{tasklist}/tasks/{task}", operationId: "tasks.tasks.patch" },
  { method: "PUT", path: "/tasks/v1/lists/{tasklist}/tasks/{task}", operationId: "tasks.tasks.update" },
  { method: "POST", path: "/tasks/v1/lists/{tasklist}/tasks/{task}/move", operationId: "tasks.tasks.move" },
  { method: "GET", path: "/tasks/v1/users/@me/lists", operationId: "tasks.tasklists.list" },
  { method: "POST", path: "/tasks/v1/users/@me/lists", operationId: "tasks.tasklists.insert" },
  { method: "DELETE", path: "/tasks/v1/users/@me/lists/{tasklist}", operationId: "tasks.tasklists.delete" },
  { method: "GET", path: "/tasks/v1/users/@me/lists/{tasklist}", operationId: "tasks.tasklists.get" },
  { method: "PATCH", path: "/tasks/v1/users/@me/lists/{tasklist}", operationId: "tasks.tasklists.patch" },
  { method: "PUT", path: "/tasks/v1/users/@me/lists/{tasklist}", operationId: "tasks.tasklists.update" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A loose JSON object as returned by Google APIs. */
export type JsonObject = Record<string, unknown>;

/** A task resource. */
export interface Task {
  id?: string;
  title?: string;
  notes?: string;
  status?: string;
  due?: string;
  completed?: string;
  deleted?: boolean;
  hidden?: boolean;
  parent?: string;
  position?: string;
  updated?: string;
  etag?: string;
  kind?: string;
  selfLink?: string;
  links?: { description?: string; link?: string; type?: string }[];
}

/** A task list resource. */
export interface TaskList {
  id?: string;
  title?: string;
  updated?: string;
  etag?: string;
  kind?: string;
  selfLink?: string;
}

/** A page of task lists. */
export interface TaskLists {
  kind?: string;
  etag?: string;
  nextPageToken?: string;
  items?: TaskList[];
}

/** A page of tasks. */
export interface Tasks {
  kind?: string;
  etag?: string;
  nextPageToken?: string;
  items?: Task[];
}

/** Constructor options for {@link TasksClient}. */
export interface ClientOptions {
  /** API root; defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  /** Query parameters appended to the request URL. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Caller cancellation signal. */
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

const DEFAULT_BASE_URL = "https://tasks.googleapis.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const UNSAFE_PATH = /(\.\.|[/\\]|%2e|%2f|[\u0000-\u001f\u007f])/i;
const CRLF = /[\r\n\u0000]/;

function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(name: string, value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (UNSAFE_PATH.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (status >= 200 && status < 300) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/** Typed client for the Google Tasks API. */
export class TasksClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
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
      return sanitizePathParam(key, value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Look up the manifest entry for an operation id. */
  endpoint(operationId: string): EndpointSpec {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return found;
  }

  /** Execute any operation of the API by id with path, query and body inputs. */
  async call<T = JsonObject>(
    operationId: string,
    params: {
      path?: Record<string, PathValue>;
      query?: Record<string, QueryValue>;
      body?: unknown;
      signal?: AbortSignal;
    } = {}
  ): Promise<T> {
    const endpoint = this.endpoint(operationId);
    return this.request<T>(endpoint.method, endpoint.path, params.path ?? {}, {
      query: params.query,
      body: params.body,
      signal: params.signal,
    });
  }

  /** Low-level request helper used by {@link call} and the typed methods. */
  async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, options.query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.status);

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

  /** `POST /tasks/v1/lists/{tasklist}/clear` (`tasks.tasks.clear`). */
  clearTasks(tasklist: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/tasks/v1/lists/{tasklist}/clear", { tasklist }, options);
  }

  /** `GET /tasks/v1/lists/{tasklist}/tasks` (`tasks.tasks.list`). */
  listTasks(tasklist: string, options: RequestOptions = {}): Promise<Tasks> {
    return this.request<Tasks>("GET", "/tasks/v1/lists/{tasklist}/tasks", { tasklist }, options);
  }

  /** `POST /tasks/v1/lists/{tasklist}/tasks` (`tasks.tasks.insert`). */
  insertTask(tasklist: string, task: Task, options: RequestOptions = {}): Promise<Task> {
    return this.request<Task>("POST", "/tasks/v1/lists/{tasklist}/tasks", { tasklist }, {
      ...options,
      body: task,
    });
  }

  /** `DELETE /tasks/v1/lists/{tasklist}/tasks/{task}` (`tasks.tasks.delete`). */
  deleteTask(tasklist: string, task: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/tasks/v1/lists/{tasklist}/tasks/{task}", { tasklist, task }, options);
  }

  /** `GET /tasks/v1/lists/{tasklist}/tasks/{task}` (`tasks.tasks.get`). */
  getTask(tasklist: string, task: string, options: RequestOptions = {}): Promise<Task> {
    return this.request<Task>("GET", "/tasks/v1/lists/{tasklist}/tasks/{task}", { tasklist, task }, options);
  }

  /** `PATCH /tasks/v1/lists/{tasklist}/tasks/{task}` (`tasks.tasks.patch`). */
  patchTask(tasklist: string, task: string, patch: Task, options: RequestOptions = {}): Promise<Task> {
    return this.request<Task>("PATCH", "/tasks/v1/lists/{tasklist}/tasks/{task}", { tasklist, task }, {
      ...options,
      body: patch,
    });
  }

  /** `PUT /tasks/v1/lists/{tasklist}/tasks/{task}` (`tasks.tasks.update`). */
  updateTask(tasklist: string, task: string, update: Task, options: RequestOptions = {}): Promise<Task> {
    return this.request<Task>("PUT", "/tasks/v1/lists/{tasklist}/tasks/{task}", { tasklist, task }, {
      ...options,
      body: update,
    });
  }

  /** `POST /tasks/v1/lists/{tasklist}/tasks/{task}/move` (`tasks.tasks.move`). */
  moveTask(tasklist: string, task: string, options: RequestOptions = {}): Promise<Task> {
    return this.request<Task>("POST", "/tasks/v1/lists/{tasklist}/tasks/{task}/move", { tasklist, task }, options);
  }

  /** `GET /tasks/v1/users/@me/lists` (`tasks.tasklists.list`). */
  listTaskLists(options: RequestOptions = {}): Promise<TaskLists> {
    return this.request<TaskLists>("GET", "/tasks/v1/users/@me/lists", {}, options);
  }

  /** `POST /tasks/v1/users/@me/lists` (`tasks.tasklists.insert`). */
  insertTaskList(taskList: TaskList, options: RequestOptions = {}): Promise<TaskList> {
    return this.request<TaskList>("POST", "/tasks/v1/users/@me/lists", {}, {
      ...options,
      body: taskList,
    });
  }

  /** `DELETE /tasks/v1/users/@me/lists/{tasklist}` (`tasks.tasklists.delete`). */
  deleteTaskList(tasklist: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/tasks/v1/users/@me/lists/{tasklist}", { tasklist }, options);
  }

  /** `GET /tasks/v1/users/@me/lists/{tasklist}` (`tasks.tasklists.get`). */
  getTaskList(tasklist: string, options: RequestOptions = {}): Promise<TaskList> {
    return this.request<TaskList>("GET", "/tasks/v1/users/@me/lists/{tasklist}", { tasklist }, options);
  }

  /** `PATCH /tasks/v1/users/@me/lists/{tasklist}` (`tasks.tasklists.patch`). */
  patchTaskList(tasklist: string, patch: TaskList, options: RequestOptions = {}): Promise<TaskList> {
    return this.request<TaskList>("PATCH", "/tasks/v1/users/@me/lists/{tasklist}", { tasklist }, {
      ...options,
      body: patch,
    });
  }

  /** `PUT /tasks/v1/users/@me/lists/{tasklist}` (`tasks.tasklists.update`). */
  updateTaskList(tasklist: string, update: TaskList, options: RequestOptions = {}): Promise<TaskList> {
    return this.request<TaskList>("PUT", "/tasks/v1/users/@me/lists/{tasklist}", { tasklist }, {
      ...options,
      body: update,
    });
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new TasksClient(options)`. */
export function createClient(options: ClientOptions = {}): TasksClient {
  return new TasksClient(options);
}
