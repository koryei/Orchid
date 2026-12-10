/**
 * Zero-dependency TypeScript SDK for the ExhibitDay API
 * (`apisguru-apis-exhibitday.com-v1-swagger`).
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
  { method: "GET", path: "/api/docs/Swagger", operationId: "Swagger_Get" },
  { method: "DELETE", path: "/v1/events/", operationId: "events__3_delete" },
  { method: "GET", path: "/v1/events/", operationId: "events__0_get" },
  { method: "PATCH", path: "/v1/events/", operationId: "events__2_patch" },
  { method: "POST", path: "/v1/events/", operationId: "events__1_post" },
  { method: "GET", path: "/v1/events/info", operationId: "events_info_0_get" },
  { method: "GET", path: "/v1/financials/event_costs", operationId: "financials_event_costs_0_get" },
  {
    method: "GET",
    path: "/v1/financials/misc_annual_expense_costs",
    operationId: "financials_misc_annual_expense_costs_0_get",
  },
  { method: "GET", path: "/v1/references/event_cost_types", operationId: "references_event_cost_types_0_get" },
  { method: "GET", path: "/v1/references/event_custom_fields", operationId: "references_event_custom_fields_0_get" },
  {
    method: "GET",
    path: "/v1/references/event_participation_types",
    operationId: "references_event_participation_types_0_get",
  },
  { method: "GET", path: "/v1/references/event_tags", operationId: "references_event_tags_0_get" },
  {
    method: "GET",
    path: "/v1/references/users_and_resources",
    operationId: "references_users_and_resources_0_get",
  },
  { method: "DELETE", path: "/v1/tasks/", operationId: "tasks__3_delete" },
  { method: "GET", path: "/v1/tasks/", operationId: "tasks__0_get" },
  { method: "PATCH", path: "/v1/tasks/", operationId: "tasks__2_patch" },
  { method: "POST", path: "/v1/tasks/", operationId: "tasks__1_post" },
  { method: "DELETE", path: "/v1/tasks/comment", operationId: "tasks_comment_3_delete" },
  { method: "GET", path: "/v1/tasks/comment", operationId: "tasks_comment_0_get" },
  { method: "PATCH", path: "/v1/tasks/comment", operationId: "tasks_comment_2_patch" },
  { method: "POST", path: "/v1/tasks/comment", operationId: "tasks_comment_1_post" },
  { method: "GET", path: "/v1/tasks/comments", operationId: "tasks_comments_0_get" },
  { method: "GET", path: "/v1/tasks/info", operationId: "tasks_info_0_get" },
];

/** JSON-compatible value returned by the ExhibitDay API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Value accepted as a header or query-string parameter. */
export type ParamValue = string | number | boolean | null | undefined;

/** Loose parameter bag; header names are declared per operation. */
export type Params = Record<string, ParamValue>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A single OpenAPI operation invocation descriptor. */
export interface Operation {
  readonly method: string;
  readonly path: string;
  readonly headerParams?: readonly string[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `api_key` header. */
  apiKey?: string;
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

/** Error thrown for non-2xx responses. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: JsonValue;

  constructor(message: string, status: number, body: JsonValue) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://api.exhibitday.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const KEY = ["api_key"] as const;
const KEY_ID = ["api_key", "id"] as const;
const META_QUERY = [
  "integration_metadata_field_1",
  "integration_metadata_field_2",
  "integration_metadata_field_3",
  "integration_metadata_field_4",
  "integration_metadata_field_5",
] as const;

const EVENT_LIST_HEADERS = [
  ...KEY,
  "filter_by_event_name_contains_text",
  "filter_by_start_date_greater_than_or_equal_to",
  "filter_by_start_date_smaller_than_or_equal_to",
  "filter_by_end_date_greater_than_or_equal_to",
  "filter_by_end_date_smaller_than_or_equal_to",
  "filter_by_event_participation_type_id",
  "filter_by_event_format_id",
  "filter_by_event_star_rating",
  "filter_by_event_tag",
  "hydrate_tasks",
  "hydrate_task_sections_list",
  "hydrate_custom_fields",
] as const;

const EVENT_UPDATE_HEADERS = [
  ...KEY_ID,
  "name",
  "start_date",
  "end_date",
  "participation_type_id",
  "format_id",
  "star_rating",
  "booth_size",
  "booth_number",
  "budget_booth_reservation",
  "budget_booth_services",
  "budget_attendee_registrations",
  "budget_travel",
  "budget_giveaways",
  "budget_shipments",
  "budget_misc_expenses",
  "budget_sponsorships",
  "roi_num_leads",
  "roi_num_impressions_booth",
  "roi_num_impressions_sponsorships",
  "roi_num_impressions_media",
  "roi_num_meetings_existing_customers",
  "roi_num_meetings_new_customers",
  "roi_amount_actual_sales",
  "roi_amount_potential_sales",
] as const;

const EVENT_CREATE_HEADERS = [
  ...KEY,
  "name",
  "start_date",
  "end_date",
  "format_id",
  "participation_type_id",
] as const;

const EVENT_COST_HEADERS = [
  ...KEY,
  "filter_by_event_id",
  "filter_by_event_start_date_greater_than_or_equal_to",
  "filter_by_event_start_date_smaller_than_or_equal_to",
  "filter_by_event_end_date_greater_than_or_equal_to",
  "filter_by_event_end_date_smaller_than_or_equal_to",
] as const;

const TASK_LIST_HEADERS = [
  ...KEY,
  "filter_by_event_id",
  "filter_by_general_tasks_only",
  "filter_by_incomplete_only",
  "filter_by_completed_only",
  "filter_by_no_due_date",
  "filter_by_due_date_greater_than_or_equal_to",
  "filter_by_due_date_smaller_than_or_equal_to",
  "filter_by_has_assignee",
  "filter_by_assignee_user_id",
  "filter_by_task_name_contains_text",
  "hydrate_task_comments",
] as const;

const TASK_UPDATE_HEADERS = [...KEY_ID, "name", "task_section_id", "is_completed", "due_date", "assignee_user_id"] as const;

const TASK_CREATE_HEADERS = [
  ...KEY,
  "name",
  "event_id",
  "task_section_id",
  "is_completed",
  "due_date",
  "assignee_user_id",
] as const;

const TASK_COMMENT_CREATE_HEADERS = [...KEY, "task_id"] as const;

const TASK_COMMENT_LIST_HEADERS = [...KEY, "filter_by_event_id", "filter_by_task_id", "hydrate_task"] as const;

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

/**
 * Typed client for the ExhibitDay API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.EXHIBITDAY_API_KEY });
 * const events = await client.listEvents({ hydrate_custom_fields: "true" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, params: Params = {}, headerParams: readonly string[] = []): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const headerSet = new Set(headerParams);
    for (const [key, value] of Object.entries(params)) {
      if (headerSet.has(key) || value === undefined || value === null || value === "") {
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** Execute any operation descriptor against the API. */
  async send(op: Operation, params: Params = {}, options: RequestOptions = {}): Promise<JsonValue> {
    const headerParams = op.headerParams ?? [];
    const url = this.buildUrl(op.path, params, headerParams);
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method: op.method,
          headers: this.buildHeaders(params, headerParams),
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) {
          return parseBody(text);
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${op.method} ${op.path}`, response.status, parseBody(text));
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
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
    throw new Error(`Request failed: ${op.method} ${op.path}`);
  }

  /** `GET /api/docs/Swagger` — the API's own Swagger document. */
  getSwaggerDoc(options: RequestOptions = {}): Promise<JsonValue> {
    return this.send({ method: "GET", path: "/api/docs/Swagger" }, {}, options);
  }

  /** `GET /v1/events/` — retrieve events with optional filters and hydration. */
  listEvents(params: Params = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send({ method: "GET", path: "/v1/events/", headerParams: EVENT_LIST_HEADERS }, params, options);
  }

  /** `POST /v1/events/` — add an event. */
  createEvent(params: Params = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send({ method: "POST", path: "/v1/events/", headerParams: EVENT_CREATE_HEADERS }, params, options);
  }

  /** `PATCH /v1/events/` — update an event. */
  updateEvent(params: Params = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send({ method: "PATCH", path: "/v1/events/", headerParams: EVENT_UPDATE_HEADERS }, params, options);
  }

  /** `DELETE /v1/events/` — delete an event by id. */
  deleteEvent(params: Params = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send({ method: "DELETE", path: "/v1/events/", headerParams: KEY_ID }, params, options);
  }

  /** `GET /v1/events/info` — retrieve a single event by id. */
  getEventInfo(params: Params = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send({ method: "GET", path: "/v1/events/info", headerParams: KEY_ID }, params, options);
  }

  /** `GET /v1/financials/event_costs` — retrieve event costs. */
  listEventCosts(params: Params = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send({ method: "GET", path: "/v1/financials/event_costs", headerParams: EVENT_COST_HEADERS }, params, options);
  }

  /** `GET /v1/financials/misc_annual_expense_costs` — retrieve miscellaneous annual expense costs. */
  listMiscAnnualExpenseCosts(params: Params = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send(
      { method: "GET", path: "/v1/financials/misc_annual_expense_costs", headerParams: [...KEY, "budget_year"] },
      params,
      options
    );
  }

  /** `GET /v1/references/event_cost_types` — event cost types. */
  listEventCostTypes(params: Params = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send({ method: "GET", path: "/v1/references/event_cost_types", headerParams: KEY }, params, options);
  }

  /** `GET /v1/references/event_custom_fields` — event custom fields. */
  listEventCustomFields(params: Params = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send({ method: "GET", path: "/v1/references/event_custom_fields", headerParams: KEY }, params, options);
  }

  /** `GET /v1/references/event_participation_types` — event participation types. */
  listEventParticipationTypes(params: Params = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send(
      { method: "GET", path: "/v1/references/event_participation_types", headerParams: KEY },
      params,
      options
    );
  }

  /** `GET /v1/references/event_tags` — event tags. */
  listEventTags(params: Params = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send({ method: "GET", path: "/v1/references/event_tags", headerParams: KEY }, params, options);
  }

  /** `GET /v1/references/users_and_resources` — users and resources. */
  listUsersAndResources(params: Params = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send({ method: "GET", path: "/v1/references/users_and_resources", headerParams: KEY }, params, options);
  }

  /** `GET /v1/tasks/` — retrieve tasks with optional filters and hydration. */
  listTasks(params: Params = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send({ method: "GET", path: "/v1/tasks/", headerParams: TASK_LIST_HEADERS }, params, options);
  }

  /** `POST /v1/tasks/` — add a task. */
  createTask(params: Params = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send({ method: "POST", path: "/v1/tasks/", headerParams: TASK_CREATE_HEADERS }, params, options);
  }

  /** `PATCH /v1/tasks/` — update a task. */
  updateTask(params: Params = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send({ method: "PATCH", path: "/v1/tasks/", headerParams: TASK_UPDATE_HEADERS }, params, options);
  }

  /** `DELETE /v1/tasks/` — delete a task by id. */
  deleteTask(params: Params = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send({ method: "DELETE", path: "/v1/tasks/", headerParams: KEY_ID }, params, options);
  }

  /** `GET /v1/tasks/comment` — retrieve a single task comment by id. */
  getTaskComment(params: Params = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send({ method: "GET", path: "/v1/tasks/comment", headerParams: KEY_ID }, params, options);
  }

  /** `POST /v1/tasks/comment` — add a comment to a task. */
  createTaskComment(params: Params = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send(
      { method: "POST", path: "/v1/tasks/comment", headerParams: TASK_COMMENT_CREATE_HEADERS },
      params,
      options
    );
  }

  /** `PATCH /v1/tasks/comment` — update a task comment. */
  updateTaskComment(params: Params = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send({ method: "PATCH", path: "/v1/tasks/comment", headerParams: KEY_ID }, params, options);
  }

  /** `DELETE /v1/tasks/comment` — delete a task comment by id. */
  deleteTaskComment(params: Params = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send({ method: "DELETE", path: "/v1/tasks/comment", headerParams: KEY_ID }, params, options);
  }

  /** `GET /v1/tasks/comments` — retrieve task comments. */
  listTaskComments(params: Params = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send(
      { method: "GET", path: "/v1/tasks/comments", headerParams: TASK_COMMENT_LIST_HEADERS },
      params,
      options
    );
  }

  /** `GET /v1/tasks/info` — retrieve a single task by id. */
  getTaskInfo(params: Params = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send({ method: "GET", path: "/v1/tasks/info", headerParams: KEY_ID }, params, options);
  }

  private buildHeaders(params: Params, headerParams: readonly string[]): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    for (const name of headerParams) {
      const value = params[name];
      if (value !== undefined && value !== null && value !== "") {
        headers.set(name, sanitizeHeaderValue(String(value)));
      } else if (name === "api_key" && this.apiKey) {
        headers.set("api_key", sanitizeHeaderValue(this.apiKey));
      }
    }
    return headers;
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

export { META_QUERY };
