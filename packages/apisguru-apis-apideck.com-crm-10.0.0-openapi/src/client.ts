/**
 * Zero-dependency TypeScript SDK for the Apideck CRM API
 * (`apisguru-apis-apideck.com-crm-10.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document (40 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/crm/activities", operationId: "activitiesAll" },
  { method: "POST", path: "/crm/activities", operationId: "activitiesAdd" },
  { method: "DELETE", path: "/crm/activities/{id}", operationId: "activitiesDelete" },
  { method: "GET", path: "/crm/activities/{id}", operationId: "activitiesOne" },
  { method: "PATCH", path: "/crm/activities/{id}", operationId: "activitiesUpdate" },
  { method: "GET", path: "/crm/companies", operationId: "companiesAll" },
  { method: "POST", path: "/crm/companies", operationId: "companiesAdd" },
  { method: "DELETE", path: "/crm/companies/{id}", operationId: "companiesDelete" },
  { method: "GET", path: "/crm/companies/{id}", operationId: "companiesOne" },
  { method: "PATCH", path: "/crm/companies/{id}", operationId: "companiesUpdate" },
  { method: "GET", path: "/crm/contacts", operationId: "contactsAll" },
  { method: "POST", path: "/crm/contacts", operationId: "contactsAdd" },
  { method: "DELETE", path: "/crm/contacts/{id}", operationId: "contactsDelete" },
  { method: "GET", path: "/crm/contacts/{id}", operationId: "contactsOne" },
  { method: "PATCH", path: "/crm/contacts/{id}", operationId: "contactsUpdate" },
  { method: "GET", path: "/crm/leads", operationId: "leadsAll" },
  { method: "POST", path: "/crm/leads", operationId: "leadsAdd" },
  { method: "DELETE", path: "/crm/leads/{id}", operationId: "leadsDelete" },
  { method: "GET", path: "/crm/leads/{id}", operationId: "leadsOne" },
  { method: "PATCH", path: "/crm/leads/{id}", operationId: "leadsUpdate" },
  { method: "GET", path: "/crm/notes", operationId: "notesAll" },
  { method: "POST", path: "/crm/notes", operationId: "notesAdd" },
  { method: "DELETE", path: "/crm/notes/{id}", operationId: "notesDelete" },
  { method: "GET", path: "/crm/notes/{id}", operationId: "notesOne" },
  { method: "PATCH", path: "/crm/notes/{id}", operationId: "notesUpdate" },
  { method: "GET", path: "/crm/opportunities", operationId: "opportunitiesAll" },
  { method: "POST", path: "/crm/opportunities", operationId: "opportunitiesAdd" },
  { method: "DELETE", path: "/crm/opportunities/{id}", operationId: "opportunitiesDelete" },
  { method: "GET", path: "/crm/opportunities/{id}", operationId: "opportunitiesOne" },
  { method: "PATCH", path: "/crm/opportunities/{id}", operationId: "opportunitiesUpdate" },
  { method: "GET", path: "/crm/pipelines", operationId: "pipelinesAll" },
  { method: "POST", path: "/crm/pipelines", operationId: "pipelinesAdd" },
  { method: "DELETE", path: "/crm/pipelines/{id}", operationId: "pipelinesDelete" },
  { method: "GET", path: "/crm/pipelines/{id}", operationId: "pipelinesOne" },
  { method: "PATCH", path: "/crm/pipelines/{id}", operationId: "pipelinesUpdate" },
  { method: "GET", path: "/crm/users", operationId: "usersAll" },
  { method: "POST", path: "/crm/users", operationId: "usersAdd" },
  { method: "DELETE", path: "/crm/users/{id}", operationId: "usersDelete" },
  { method: "GET", path: "/crm/users/{id}", operationId: "usersOne" },
  { method: "PATCH", path: "/crm/users/{id}", operationId: "usersUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any nested deepObject query value (Apideck `filter`, `sort`, `pass_through`). */
export type DeepObject = Record<string, QueryValue>;

/** A JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** Cursor pagination metadata returned by list operations. */
export interface Meta {
  readonly cursors?: {
    readonly current?: string | null;
    readonly next?: string | null;
    readonly previous?: string | null;
  };
  readonly items_on_page?: number;
}

/** Page links returned by list operations. */
export interface Links {
  readonly current?: string;
  readonly next?: string | null;
  readonly previous?: string | null;
}

/** Envelope shared by every Apideck CRM response. */
export interface ApiResponse<T> {
  readonly status_code: number;
  readonly status: string;
  readonly service: string;
  readonly resource: string;
  readonly operation: string;
  readonly data: T;
  readonly meta?: Meta;
  readonly links?: Links;
}

/** Reference to a created/updated/deleted resource. */
export interface UnifiedId {
  readonly id: string;
}

/** Parameters accepted by every CRM operation. */
export interface CrmParams {
  /** Include the raw downstream response. */
  raw?: boolean;
  /** Cursor for the next page of results. */
  cursor?: string;
  /** Page size, 1-200 (default 20). */
  limit?: number;
  /** Comma separated field projection, e.g. `id,updated_at`. */
  fields?: string;
  /** Deep-object `filter[...]` query parameters. */
  filter?: DeepObject;
  /** Deep-object `sort[...]` query parameters. */
  sort?: DeepObject;
  /** Deep-object `pass_through[...]` query parameters. */
  passThrough?: DeepObject;
  /** Overrides `consumerId` for this call. */
  consumerId?: string;
  /** Overrides `serviceId` for this call. */
  serviceId?: string;
}

/** Parameters accepted by operations addressing one record. */
export interface RecordParams {
  raw?: boolean;
  fields?: string;
  consumerId?: string;
  serviceId?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Apideck Unify production server. */
  baseUrl?: string;
  /** Apideck API key sent as `Authorization: Bearer <key>`. */
  apiKey?: string;
  /** Apideck application id header (`x-apideck-app-id`). */
  appId?: string;
  /** Apideck consumer id header (`x-apideck-consumer-id`). */
  consumerId?: string;
  /** Optional connector service id header (`x-apideck-service-id`). */
  serviceId?: string;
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

const DEFAULT_BASE_URL = "https://unify.apideck.com";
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

function appendDeep(url: URL, key: string, value: DeepObject | undefined): void {
  if (!value) {
    return;
  }
  for (const [inner, innerValue] of Object.entries(value)) {
    if (innerValue !== undefined && innerValue !== null && innerValue !== "") {
      url.searchParams.set(`${key}[${inner}]`, String(innerValue));
    }
  }
}

/**
 * Typed client for the Apideck CRM API.
 *
 * @example
 * const client = new OrchidClient({ apiKey, appId, consumerId });
 * const contacts = await client.contactsAll({ limit: 50 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly appId: string | undefined;
  private readonly consumerId: string | undefined;
  private readonly serviceId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.appId = options.appId;
    this.consumerId = options.consumerId;
    this.serviceId = options.serviceId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>, deep?: Record<string, DeepObject | undefined>): URL {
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
    for (const [key, value] of Object.entries(deep ?? {})) {
      appendDeep(url, key, value);
    }
    return url;
  }

  // --- Activities ---------------------------------------------------------

  /** `GET /crm/activities` — list activities. */
  activitiesAll(params: CrmParams = {}, options: RequestOptions = {}): Promise<ApiResponse<JsonObject[]>> {
    return this.list<JsonObject>("/crm/activities", params, options);
  }

  /** `POST /crm/activities` — create an activity. */
  activitiesAdd(activity: JsonObject, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<UnifiedId>> {
    return this.create("/crm/activities", activity, params, options);
  }

  /** `GET /crm/activities/{id}` — get one activity. */
  activitiesOne(id: string, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<JsonObject>> {
    return this.one("/crm/activities", id, params, options);
  }

  /** `PATCH /crm/activities/{id}` — update an activity. */
  activitiesUpdate(id: string, activity: JsonObject, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<UnifiedId>> {
    return this.update("/crm/activities", id, activity, params, options);
  }

  /** `DELETE /crm/activities/{id}` — delete an activity. */
  activitiesDelete(id: string, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<UnifiedId>> {
    return this.remove("/crm/activities", id, params, options);
  }

  // --- Companies ----------------------------------------------------------

  /** `GET /crm/companies` — list companies. */
  companiesAll(params: CrmParams = {}, options: RequestOptions = {}): Promise<ApiResponse<JsonObject[]>> {
    return this.list<JsonObject>("/crm/companies", params, options);
  }

  /** `POST /crm/companies` — create a company. */
  companiesAdd(company: JsonObject, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<UnifiedId>> {
    return this.create("/crm/companies", company, params, options);
  }

  /** `GET /crm/companies/{id}` — get one company. */
  companiesOne(id: string, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<JsonObject>> {
    return this.one("/crm/companies", id, params, options);
  }

  /** `PATCH /crm/companies/{id}` — update a company. */
  companiesUpdate(id: string, company: JsonObject, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<UnifiedId>> {
    return this.update("/crm/companies", id, company, params, options);
  }

  /** `DELETE /crm/companies/{id}` — delete a company. */
  companiesDelete(id: string, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<UnifiedId>> {
    return this.remove("/crm/companies", id, params, options);
  }

  // --- Contacts -----------------------------------------------------------

  /** `GET /crm/contacts` — list contacts. */
  contactsAll(params: CrmParams = {}, options: RequestOptions = {}): Promise<ApiResponse<JsonObject[]>> {
    return this.list<JsonObject>("/crm/contacts", params, options);
  }

  /** `POST /crm/contacts` — create a contact. */
  contactsAdd(contact: JsonObject, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<UnifiedId>> {
    return this.create("/crm/contacts", contact, params, options);
  }

  /** `GET /crm/contacts/{id}` — get one contact. */
  contactsOne(id: string, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<JsonObject>> {
    return this.one("/crm/contacts", id, params, options);
  }

  /** `PATCH /crm/contacts/{id}` — update a contact. */
  contactsUpdate(id: string, contact: JsonObject, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<UnifiedId>> {
    return this.update("/crm/contacts", id, contact, params, options);
  }

  /** `DELETE /crm/contacts/{id}` — delete a contact. */
  contactsDelete(id: string, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<UnifiedId>> {
    return this.remove("/crm/contacts", id, params, options);
  }

  // --- Leads --------------------------------------------------------------

  /** `GET /crm/leads` — list leads. */
  leadsAll(params: CrmParams = {}, options: RequestOptions = {}): Promise<ApiResponse<JsonObject[]>> {
    return this.list<JsonObject>("/crm/leads", params, options);
  }

  /** `POST /crm/leads` — create a lead. */
  leadsAdd(lead: JsonObject, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<UnifiedId>> {
    return this.create("/crm/leads", lead, params, options);
  }

  /** `GET /crm/leads/{id}` — get one lead. */
  leadsOne(id: string, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<JsonObject>> {
    return this.one("/crm/leads", id, params, options);
  }

  /** `PATCH /crm/leads/{id}` — update a lead. */
  leadsUpdate(id: string, lead: JsonObject, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<UnifiedId>> {
    return this.update("/crm/leads", id, lead, params, options);
  }

  /** `DELETE /crm/leads/{id}` — delete a lead. */
  leadsDelete(id: string, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<UnifiedId>> {
    return this.remove("/crm/leads", id, params, options);
  }

  // --- Notes --------------------------------------------------------------

  /** `GET /crm/notes` — list notes. */
  notesAll(params: CrmParams = {}, options: RequestOptions = {}): Promise<ApiResponse<JsonObject[]>> {
    return this.list<JsonObject>("/crm/notes", params, options);
  }

  /** `POST /crm/notes` — create a note. */
  notesAdd(note: JsonObject, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<UnifiedId>> {
    return this.create("/crm/notes", note, params, options);
  }

  /** `GET /crm/notes/{id}` — get one note. */
  notesOne(id: string, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<JsonObject>> {
    return this.one("/crm/notes", id, params, options);
  }

  /** `PATCH /crm/notes/{id}` — update a note. */
  notesUpdate(id: string, note: JsonObject, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<UnifiedId>> {
    return this.update("/crm/notes", id, note, params, options);
  }

  /** `DELETE /crm/notes/{id}` — delete a note. */
  notesDelete(id: string, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<UnifiedId>> {
    return this.remove("/crm/notes", id, params, options);
  }

  // --- Opportunities ------------------------------------------------------

  /** `GET /crm/opportunities` — list opportunities. */
  opportunitiesAll(params: CrmParams = {}, options: RequestOptions = {}): Promise<ApiResponse<JsonObject[]>> {
    return this.list<JsonObject>("/crm/opportunities", params, options);
  }

  /** `POST /crm/opportunities` — create an opportunity. */
  opportunitiesAdd(opportunity: JsonObject, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<UnifiedId>> {
    return this.create("/crm/opportunities", opportunity, params, options);
  }

  /** `GET /crm/opportunities/{id}` — get one opportunity. */
  opportunitiesOne(id: string, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<JsonObject>> {
    return this.one("/crm/opportunities", id, params, options);
  }

  /** `PATCH /crm/opportunities/{id}` — update an opportunity. */
  opportunitiesUpdate(id: string, opportunity: JsonObject, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<UnifiedId>> {
    return this.update("/crm/opportunities", id, opportunity, params, options);
  }

  /** `DELETE /crm/opportunities/{id}` — delete an opportunity. */
  opportunitiesDelete(id: string, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<UnifiedId>> {
    return this.remove("/crm/opportunities", id, params, options);
  }

  // --- Pipelines ----------------------------------------------------------

  /** `GET /crm/pipelines` — list pipelines. */
  pipelinesAll(params: CrmParams = {}, options: RequestOptions = {}): Promise<ApiResponse<JsonObject[]>> {
    return this.list<JsonObject>("/crm/pipelines", params, options);
  }

  /** `POST /crm/pipelines` — create a pipeline. */
  pipelinesAdd(pipeline: JsonObject, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<UnifiedId>> {
    return this.create("/crm/pipelines", pipeline, params, options);
  }

  /** `GET /crm/pipelines/{id}` — get one pipeline. */
  pipelinesOne(id: string, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<JsonObject>> {
    return this.one("/crm/pipelines", id, params, options);
  }

  /** `PATCH /crm/pipelines/{id}` — update a pipeline. */
  pipelinesUpdate(id: string, pipeline: JsonObject, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<UnifiedId>> {
    return this.update("/crm/pipelines", id, pipeline, params, options);
  }

  /** `DELETE /crm/pipelines/{id}` — delete a pipeline. */
  pipelinesDelete(id: string, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<UnifiedId>> {
    return this.remove("/crm/pipelines", id, params, options);
  }

  // --- Users --------------------------------------------------------------

  /** `GET /crm/users` — list users. */
  usersAll(params: CrmParams = {}, options: RequestOptions = {}): Promise<ApiResponse<JsonObject[]>> {
    return this.list<JsonObject>("/crm/users", params, options);
  }

  /** `POST /crm/users` — create a user. */
  usersAdd(user: JsonObject, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<UnifiedId>> {
    return this.create("/crm/users", user, params, options);
  }

  /** `GET /crm/users/{id}` — get one user. */
  usersOne(id: string, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<JsonObject>> {
    return this.one("/crm/users", id, params, options);
  }

  /** `PATCH /crm/users/{id}` — update a user. */
  usersUpdate(id: string, user: JsonObject, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<UnifiedId>> {
    return this.update("/crm/users", id, user, params, options);
  }

  /** `DELETE /crm/users/{id}` — delete a user. */
  usersDelete(id: string, params: RecordParams = {}, options: RequestOptions = {}): Promise<ApiResponse<UnifiedId>> {
    return this.remove("/crm/users", id, params, options);
  }

  // --- Shared operation implementations -----------------------------------

  private list<T>(path: string, params: CrmParams, options: RequestOptions): Promise<ApiResponse<T[]>> {
    return this.request<ApiResponse<T[]>>(
      "GET",
      path,
      {
        raw: params.raw,
        cursor: params.cursor,
        limit: params.limit,
        fields: params.fields,
      },
      { filter: params.filter, sort: params.sort, pass_through: params.passThrough },
      undefined,
      params,
      options
    );
  }

  private create(path: string, body: JsonObject, params: RecordParams, options: RequestOptions): Promise<ApiResponse<UnifiedId>> {
    return this.request<ApiResponse<UnifiedId>>("POST", path, { raw: params.raw }, {}, body, params, options);
  }

  private one(path: string, id: string, params: RecordParams, options: RequestOptions): Promise<ApiResponse<JsonObject>> {
    return this.request<ApiResponse<JsonObject>>(
      "GET",
      `${path}/${encodeURIComponent(id)}`,
      { raw: params.raw, fields: params.fields },
      {},
      undefined,
      params,
      options
    );
  }

  private update(path: string, id: string, body: JsonObject, params: RecordParams, options: RequestOptions): Promise<ApiResponse<UnifiedId>> {
    return this.request<ApiResponse<UnifiedId>>(
      "PATCH",
      `${path}/${encodeURIComponent(id)}`,
      { raw: params.raw },
      {},
      body,
      params,
      options
    );
  }

  private remove(path: string, id: string, params: RecordParams, options: RequestOptions): Promise<ApiResponse<UnifiedId>> {
    return this.request<ApiResponse<UnifiedId>>(
      "DELETE",
      `${path}/${encodeURIComponent(id)}`,
      { raw: params.raw },
      {},
      undefined,
      params,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    deep: Record<string, DeepObject | undefined>,
    body: JsonObject | undefined,
    params: { consumerId?: string; serviceId?: string },
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query, deep);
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.apiKey) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.apiKey}`));
        }
        if (this.appId) {
          headers.set("x-apideck-app-id", sanitizeHeaderValue(this.appId));
        }
        const consumerId = params.consumerId ?? this.consumerId;
        if (consumerId) {
          headers.set("x-apideck-consumer-id", sanitizeHeaderValue(consumerId));
        }
        const serviceId = params.serviceId ?? this.serviceId;
        if (serviceId) {
          headers.set("x-apideck-service-id", sanitizeHeaderValue(serviceId));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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
