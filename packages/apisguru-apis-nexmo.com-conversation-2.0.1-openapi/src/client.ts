/**
 * Zero-dependency TypeScript SDK for the Vonage Conversation API
 * (`apisguru-apis-nexmo.com-conversation-2.0.1-openapi`).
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
  { method: "GET", path: "/conversations", operationId: "listConversations" },
  { method: "POST", path: "/conversations", operationId: "createConversation" },
  { method: "DELETE", path: "/conversations/{conversation_id}", operationId: "deleteConversation" },
  { method: "GET", path: "/conversations/{conversation_id}", operationId: "retrieveConversation" },
  { method: "PUT", path: "/conversations/{conversation_id}", operationId: "replaceConversation" },
  { method: "GET", path: "/conversations/{conversation_id}/events", operationId: "getEvents" },
  { method: "POST", path: "/conversations/{conversation_id}/events", operationId: "createEvent" },
  {
    method: "DELETE",
    path: "/conversations/{conversation_id}/events/{event_id}",
    operationId: "deleteEvent",
  },
  { method: "GET", path: "/conversations/{conversation_id}/events/{event_id}", operationId: "getEvent" },
  { method: "GET", path: "/conversations/{conversation_id}/members", operationId: "getMembers" },
  { method: "POST", path: "/conversations/{conversation_id}/members", operationId: "createMember" },
  {
    method: "DELETE",
    path: "/conversations/{conversation_id}/members/{member_id}",
    operationId: "deleteMember",
  },
  {
    method: "GET",
    path: "/conversations/{conversation_id}/members/{member_id}",
    operationId: "getMember",
  },
  {
    method: "PUT",
    path: "/conversations/{conversation_id}/members/{member_id}",
    operationId: "updateMember",
  },
  { method: "PUT", path: "/conversations/{conversation_id}/record", operationId: "recordConversation" },
  { method: "GET", path: "/legs", operationId: "listLegs" },
  { method: "DELETE", path: "/legs/{leg_id}", operationId: "deleteLeg" },
  { method: "GET", path: "/users", operationId: "getUsers" },
  { method: "POST", path: "/users", operationId: "createUser" },
  { method: "DELETE", path: "/users/{user_id}", operationId: "deleteUser" },
  { method: "GET", path: "/users/{user_id}", operationId: "getUser" },
  { method: "PUT", path: "/users/{user_id}", operationId: "updateUser" },
  { method: "GET", path: "/users/{user_id}/conversations", operationId: "getuserConversations" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON object payload used by request bodies and responses. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Base URL used by the recording endpoint (server override in the document). */
  recordBaseUrl?: string;
  /** Bearer JWT sent as `Authorization` when provided. */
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

/** Pagination / ordering filters for `GET /conversations`. */
export interface ListConversationsParams {
  date_start?: string;
  date_end?: string;
  page_size?: number;
  record_index?: number;
  order?: "asc" | "desc" | "ASC" | "DESC";
}

/** Conversation creation / replacement payload. */
export interface ConversationPayload {
  name?: string;
  display_name?: string;
  image_url?: string;
  properties?: JsonObject;
}

/** Event creation payload. */
export interface EventPayload {
  type: string;
  from: string;
  to?: string;
  body?: JsonObject;
}

/** Member creation payload. */
export interface MemberPayload {
  user_id: string;
  channel: JsonObject;
  action?: "invite" | "join";
  member_id?: string;
  member_id_inviting?: string;
  knocking_id?: string;
  media?: JsonObject;
}

/** Member update payload. */
export interface MemberUpdatePayload {
  action?: "invite" | "join";
  channel?: JsonObject;
}

/** Recording payload for `PUT /conversations/{conversation_id}/record`. */
export interface RecordPayload {
  action: "start" | "stop";
  event_method?: string;
  event_url?: string[];
  format?: "mp3" | "wav";
  split?: string;
}

/** User creation payload. */
export interface UserPayload {
  name?: string;
  display_name?: string;
  image_url?: string;
}

/** User update payload. */
export interface UserUpdatePayload extends UserPayload {
  channels?: JsonObject;
}

const DEFAULT_BASE_URL = "https://api.nexmo.com/v0.1";
const DEFAULT_RECORD_BASE_URL = "https://api.nexmo.com/v1";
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Vonage Conversation API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.JWT });
 * const conversation = await client.retrieveConversation("CON-123");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly recordBaseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.recordBaseUrl = options.recordBaseUrl ?? DEFAULT_RECORD_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>, base?: string): URL {
    const root = base ?? this.baseUrl;
    const trimmed = root.endsWith("/") ? root.slice(0, -1) : root;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${trimmed}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(trimmed).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /conversations` — list conversations (deprecated in the API). */
  async listConversations(
    params: ListConversationsParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/conversations", {
      query: params as Record<string, QueryValue>,
      options,
    });
  }

  /** `POST /conversations` — create a conversation. */
  async createConversation(
    payload: ConversationPayload,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/conversations", { body: payload, options });
  }

  /** `GET /conversations/{conversation_id}` — retrieve a conversation. */
  async retrieveConversation(id: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/conversations/{conversation_id}", {
      pathParams: { conversation_id: id },
      options,
    });
  }

  /** `PUT /conversations/{conversation_id}` — replace a conversation. */
  async replaceConversation(
    id: string,
    payload: ConversationPayload,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", "/conversations/{conversation_id}", {
      pathParams: { conversation_id: id },
      body: payload,
      options,
    });
  }

  /** `DELETE /conversations/{conversation_id}` — delete a conversation. */
  async deleteConversation(id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("DELETE", "/conversations/{conversation_id}", {
      pathParams: { conversation_id: id },
      options,
    });
  }

  /** `GET /conversations/{conversation_id}/events` — list events (deprecated). */
  async getEvents(id: string, options: RequestOptions = {}): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/conversations/{conversation_id}/events", {
      pathParams: { conversation_id: id },
      options,
    });
  }

  /** `POST /conversations/{conversation_id}/events` — create an event. */
  async createEvent(
    id: string,
    payload: EventPayload,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/conversations/{conversation_id}/events", {
      pathParams: { conversation_id: id },
      body: payload,
      options,
    });
  }

  /** `GET /conversations/{conversation_id}/events/{event_id}` — retrieve an event. */
  async getEvent(id: string, eventId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/conversations/{conversation_id}/events/{event_id}", {
      pathParams: { conversation_id: id, event_id: eventId },
      options,
    });
  }

  /** `DELETE /conversations/{conversation_id}/events/{event_id}` — delete an event. */
  async deleteEvent(id: string, eventId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("DELETE", "/conversations/{conversation_id}/events/{event_id}", {
      pathParams: { conversation_id: id, event_id: eventId },
      options,
    });
  }

  /** `GET /conversations/{conversation_id}/members` — list members (deprecated). */
  async getMembers(id: string, options: RequestOptions = {}): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/conversations/{conversation_id}/members", {
      pathParams: { conversation_id: id },
      options,
    });
  }

  /** `POST /conversations/{conversation_id}/members` — create or invite a member. */
  async createMember(
    id: string,
    payload: MemberPayload,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/conversations/{conversation_id}/members", {
      pathParams: { conversation_id: id },
      body: payload,
      options,
    });
  }

  /** `GET /conversations/{conversation_id}/members/{member_id}` — retrieve a member. */
  async getMember(
    id: string,
    memberId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/conversations/{conversation_id}/members/{member_id}", {
      pathParams: { conversation_id: id, member_id: memberId },
      options,
    });
  }

  /** `PUT /conversations/{conversation_id}/members/{member_id}` — update a member. */
  async updateMember(
    id: string,
    memberId: string,
    payload: MemberUpdatePayload,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", "/conversations/{conversation_id}/members/{member_id}", {
      pathParams: { conversation_id: id, member_id: memberId },
      body: payload,
      options,
    });
  }

  /** `DELETE /conversations/{conversation_id}/members/{member_id}` — delete a member. */
  async deleteMember(
    id: string,
    memberId: string,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>(
      "DELETE",
      "/conversations/{conversation_id}/members/{member_id}",
      { pathParams: { conversation_id: id, member_id: memberId }, options }
    );
  }

  /** `PUT /conversations/{conversation_id}/record` — start/stop recording (v1 server). */
  async recordConversation(
    id: string,
    payload: RecordPayload,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>("PUT", "/conversations/{conversation_id}/record", {
      pathParams: { conversation_id: id },
      body: payload,
      base: this.recordBaseUrl,
      options,
    });
  }

  /** `GET /legs` — list legs. */
  async listLegs(options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/legs", { options });
  }

  /** `DELETE /legs/{leg_id}` — delete a leg. */
  async deleteLeg(legId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("DELETE", "/legs/{leg_id}", {
      pathParams: { leg_id: legId },
      options,
    });
  }

  /** `GET /users` — list users (deprecated). */
  async getUsers(options: RequestOptions = {}): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/users", { options });
  }

  /** `POST /users` — create a user. */
  async createUser(payload: UserPayload, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/users", { body: payload, options });
  }

  /** `GET /users/{user_id}` — retrieve a user. */
  async getUser(userId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/users/{user_id}", {
      pathParams: { user_id: userId },
      options,
    });
  }

  /** `PUT /users/{user_id}` — update a user. */
  async updateUser(
    userId: string,
    payload: UserUpdatePayload,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", "/users/{user_id}", {
      pathParams: { user_id: userId },
      body: payload,
      options,
    });
  }

  /** `DELETE /users/{user_id}` — delete a user. */
  async deleteUser(userId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("DELETE", "/users/{user_id}", {
      pathParams: { user_id: userId },
      options,
    });
  }

  /** `GET /users/{user_id}/conversations` — conversations of a user. */
  async getuserConversations(userId: string, options: RequestOptions = {}): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/users/{user_id}/conversations", {
      pathParams: { user_id: userId },
      options,
    });
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    config: {
      pathParams?: Record<string, string>;
      query?: Record<string, QueryValue>;
      body?: unknown;
      base?: string;
      options: RequestOptions;
    }
  ): Promise<T> {
    const path = fillPath(pathTemplate, config.pathParams ?? {});
    const url = this.buildUrl(path, config.query, config.base);
    const { options } = config;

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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        let body: string | undefined;
        if (config.body !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(config.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          ...(body === undefined ? {} : { body }),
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
