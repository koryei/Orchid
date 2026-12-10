/**
 * Zero-dependency TypeScript SDK for the VTEX Do API
 * (`apisguru-apis-vtex.local-vtex-do-api-1.0-openapi`).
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
  { method: "GET", path: "/notes", operationId: "GetNotesbyorderId" },
  { method: "POST", path: "/notes", operationId: "NewNote" },
  { method: "GET", path: "/notes/{noteId}", operationId: "GetNote" },
  { method: "GET", path: "/tasks", operationId: "Listtasksbyassignee" },
  { method: "POST", path: "/tasks", operationId: "NewTask" },
  { method: "GET", path: "/tasks/{taskId}", operationId: "GetTask" },
  { method: "PUT", path: "/tasks/{taskId}", operationId: "EditTask" },
  { method: "POST", path: "/tasks/{taskId}/comments", operationId: "AddComment" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** Target of a note or task (order, marketplace order, ...). */
export interface Target {
  id: string;
  type: string;
  url?: string;
}

/** Person a task is assigned to. */
export interface Assignee {
  email: string;
  id?: string | null;
  name?: string | null;
}

/** Person following a task. */
export interface Follower {
  email: string;
  id?: string | null;
  name?: string | null;
}

/** Body of `POST /notes`. */
export interface NewNoteRequest {
  target: Target;
  domain: string;
  description: string;
}

/** Body of `POST /tasks`. */
export interface NewTaskRequest {
  target: Target[];
  domain: string;
  context: string;
  name: string;
  priority: string;
  surrogateKey: string;
  description: string;
  dueDate: string;
  assignee: Assignee;
  followers: Follower[];
  parentTaskId?: string | null;
}

/** Body of `PUT /tasks/{taskId}`. */
export interface EditTaskRequest {
  status: string;
}

/** Body of `POST /tasks/{taskId}/comments`. */
export interface AddCommentRequest {
  text: string;
}

/** Query parameters of `GET /notes`. */
export interface GetNotesParams {
  /** ID of the order. */
  targetId: string;
  /** Number of notes per page. Maximum: 30. */
  perPage?: number;
  /** Number of the page to be retrieved. */
  page?: number;
  /** Reason for requesting unmasked PII data (PII-compliant accounts only). */
  reason?: string;
}

/** Query parameters of `GET /tasks`. */
export interface ListTasksParams {
  /** Assignee e-mail address. */
  assigneeEmail?: string;
  /** Target ID (order, note, ...). */
  targetId?: string;
  /** Task context. */
  context?: string;
  page?: string;
  perPage?: string;
  status?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** VTEX application key, sent as `X-VTEX-API-AppKey`. */
  appKey?: string;
  /** VTEX application token, sent as `X-VTEX-API-AppToken`. */
  appToken?: string;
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

const DEFAULT_BASE_URL = "https://vtex.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the VTEX Do task management API.
 *
 * @example
 * const client = new OrchidClient({ appKey, appToken });
 * const notes = await client.getNotes({ targetId: "1172452900788-01" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.appKey) {
      headers["X-VTEX-API-AppKey"] = options.appKey;
    }
    if (options.appToken) {
      headers["X-VTEX-API-AppToken"] = options.appToken;
    }
    this.headers = headers;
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
    const origin = new URL(base).origin;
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

  /** `GET /notes` — retrieve notes related to a specific order ID. */
  async getNotes(params: GetNotesParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/notes",
      {
        "target.id": params.targetId,
        perPage: params.perPage,
        page: params.page,
        reason: params.reason,
      },
      undefined,
      options
    );
  }

  /** `POST /notes` — create a new note. */
  async createNote(body: NewNoteRequest, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/notes", {}, body, options);
  }

  /** `GET /notes/{noteId}` — retrieve a given note by ID. */
  async getNote(noteId: string, reason?: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      `/notes/${encodeURIComponent(noteId)}`,
      { reason },
      undefined,
      options
    );
  }

  /** `GET /tasks` — list tasks filtered by assignee, target, context or paging. */
  async listTasks(params: ListTasksParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/tasks",
      {
        "assignee.email": params.assigneeEmail,
        "target.id": params.targetId,
        context: params.context,
        page: params.page,
        perPage: params.perPage,
        status: params.status,
      },
      undefined,
      options
    );
  }

  /** `POST /tasks` — create a new task. */
  async createTask(body: NewTaskRequest, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/tasks", {}, body, options);
  }

  /** `GET /tasks/{taskId}` — retrieve a given task by ID. */
  async getTask(taskId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      `/tasks/${encodeURIComponent(taskId)}`,
      {},
      undefined,
      options
    );
  }

  /** `PUT /tasks/{taskId}` — update a task's status. */
  async editTask(
    taskId: string,
    body: EditTaskRequest,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PUT",
      `/tasks/${encodeURIComponent(taskId)}`,
      {},
      body,
      options
    );
  }

  /** `POST /tasks/{taskId}/comments` — add a comment to a task. */
  async addComment(
    taskId: string,
    body: AddCommentRequest,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      `/tasks/${encodeURIComponent(taskId)}/comments`,
      {},
      body,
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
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
