/**
 * Zero-dependency TypeScript SDK for the Discourse API
 * (`apisguru-apis-discourse.local-latest-openapi`).
 *
 * Built purely on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation of the OpenAPI document is exposed through {@link SDK_ENDPOINTS}
 * and dispatched by {@link OrchidClient.request}.
 */

/** HTTP verb used by an OpenAPI operation. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Discourse OpenAPI document. */
export const SDK_ENDPOINTS = [
  { method: "GET", path: "/admin/backups.json", operationId: "getBackups" },
  { method: "POST", path: "/admin/backups.json", operationId: "createBackup" },
  { method: "GET", path: "/admin/backups/{filename}", operationId: "downloadBackup" },
  { method: "PUT", path: "/admin/backups/{filename}", operationId: "sendDownloadBackupEmail" },
  { method: "GET", path: "/admin/badges.json", operationId: "adminListBadges" },
  { method: "POST", path: "/admin/badges.json", operationId: "createBadge" },
  { method: "DELETE", path: "/admin/badges/{id}.json", operationId: "deleteBadge" },
  { method: "PUT", path: "/admin/badges/{id}.json", operationId: "updateBadge" },
  { method: "POST", path: "/admin/groups.json", operationId: "createGroup" },
  { method: "DELETE", path: "/admin/groups/{id}.json", operationId: "deleteGroup" },
  { method: "GET", path: "/admin/users/list/{flag}.json", operationId: "adminListUsers" },
  { method: "DELETE", path: "/admin/users/{id}.json", operationId: "deleteUser" },
  { method: "GET", path: "/admin/users/{id}.json", operationId: "adminGetUser" },
  { method: "PUT", path: "/admin/users/{id}/anonymize.json", operationId: "anonymizeUser" },
  { method: "POST", path: "/admin/users/{id}/log_out.json", operationId: "logOutUser" },
  { method: "PUT", path: "/admin/users/{id}/silence.json", operationId: "silenceUser" },
  { method: "PUT", path: "/admin/users/{id}/suspend.json", operationId: "suspendUser" },
  { method: "GET", path: "/c/{id}/show.json", operationId: "getCategory" },
  { method: "GET", path: "/c/{slug}/{id}.json", operationId: "listCategoryTopics" },
  { method: "GET", path: "/categories.json", operationId: "listCategories" },
  { method: "POST", path: "/categories.json", operationId: "createCategory" },
  { method: "PUT", path: "/categories/{id}.json", operationId: "updateCategory" },
  { method: "GET", path: "/directory_items.json", operationId: "listUsersPublic" },
  { method: "GET", path: "/groups.json", operationId: "listGroups" },
  { method: "GET", path: "/groups/{id}.json", operationId: "getGroup" },
  { method: "PUT", path: "/groups/{id}.json", operationId: "updateGroup" },
  { method: "DELETE", path: "/groups/{id}/members.json", operationId: "removeGroupMembers" },
  { method: "GET", path: "/groups/{id}/members.json", operationId: "listGroupMembers" },
  { method: "PUT", path: "/groups/{id}/members.json", operationId: "addGroupMembers" },
  { method: "POST", path: "/invites.json", operationId: "createInvite" },
  { method: "GET", path: "/latest.json", operationId: "listLatestTopics" },
  { method: "GET", path: "/notifications.json", operationId: "getNotifications" },
  { method: "PUT", path: "/notifications/mark-read.json", operationId: "markNotificationsAsRead" },
  { method: "POST", path: "/post_actions.json", operationId: "performPostAction" },
  { method: "GET", path: "/posts.json", operationId: "listPosts" },
  { method: "POST", path: "/posts.json", operationId: "createTopicPostPM" },
  { method: "DELETE", path: "/posts/{id}.json", operationId: "deletePost" },
  { method: "GET", path: "/posts/{id}.json", operationId: "getPost" },
  { method: "PUT", path: "/posts/{id}.json", operationId: "updatePost" },
  { method: "PUT", path: "/posts/{id}/locked.json", operationId: "lockPost" },
  { method: "GET", path: "/posts/{id}/replies.json", operationId: "postReplies" },
  { method: "GET", path: "/search.json", operationId: "search" },
  { method: "POST", path: "/session/forgot_password.json", operationId: "sendPasswordResetEmail" },
  { method: "GET", path: "/site.json", operationId: "getSite" },
  { method: "PUT", path: "/t/-/{id}.json", operationId: "updateTopic" },
  { method: "GET", path: "/t/external_id/{external_id}.json", operationId: "getTopicByExternalId" },
  { method: "DELETE", path: "/t/{id}.json", operationId: "removeTopic" },
  { method: "GET", path: "/t/{id}.json", operationId: "getTopic" },
  { method: "PUT", path: "/t/{id}/bookmark.json", operationId: "bookmarkTopic" },
  { method: "PUT", path: "/t/{id}/change-timestamp.json", operationId: "updateTopicTimestamp" },
  { method: "POST", path: "/t/{id}/invite.json", operationId: "inviteToTopic" },
  { method: "POST", path: "/t/{id}/notifications.json", operationId: "setNotificationLevel" },
  { method: "GET", path: "/t/{id}/posts.json", operationId: "getSpecificPostsFromTopic" },
  { method: "PUT", path: "/t/{id}/status.json", operationId: "updateTopicStatus" },
  { method: "POST", path: "/t/{id}/timer.json", operationId: "createTopicTimer" },
  { method: "GET", path: "/tag/{name}.json", operationId: "getTag" },
  { method: "GET", path: "/tag_groups.json", operationId: "listTagGroups" },
  { method: "POST", path: "/tag_groups.json", operationId: "createTagGroup" },
  { method: "GET", path: "/tag_groups/{id}.json", operationId: "getTagGroup" },
  { method: "PUT", path: "/tag_groups/{id}.json", operationId: "updateTagGroup" },
  { method: "GET", path: "/tags.json", operationId: "listTags" },
  { method: "GET", path: "/top.json", operationId: "listTopTopics" },
  {
    method: "GET",
    path: "/topics/private-messages-sent/{username}.json",
    operationId: "getUserSentPrivateMessages",
  },
  {
    method: "GET",
    path: "/topics/private-messages/{username}.json",
    operationId: "listUserPrivateMessages",
  },
  { method: "GET", path: "/u/by-external/{external_id}.json", operationId: "getUserExternalId" },
  {
    method: "GET",
    path: "/u/by-external/{provider}/{external_id}.json",
    operationId: "getUserIdentiyProviderExternalId",
  },
  { method: "GET", path: "/u/{username}.json", operationId: "getUser" },
  { method: "PUT", path: "/u/{username}.json", operationId: "updateUser" },
  { method: "GET", path: "/u/{username}/emails.json", operationId: "getUserEmails" },
  { method: "PUT", path: "/u/{username}/preferences/avatar/pick.json", operationId: "updateAvatar" },
  { method: "PUT", path: "/u/{username}/preferences/email.json", operationId: "updateEmail" },
  { method: "PUT", path: "/u/{username}/preferences/username.json", operationId: "updateUsername" },
  { method: "POST", path: "/uploads.json", operationId: "createUpload" },
  { method: "POST", path: "/uploads/abort-multipart.json", operationId: "abortMultipart" },
  {
    method: "POST",
    path: "/uploads/batch-presign-multipart-parts.json",
    operationId: "batchPresignMultipartParts",
  },
  {
    method: "POST",
    path: "/uploads/complete-external-upload.json",
    operationId: "completeExternalUpload",
  },
  { method: "POST", path: "/uploads/complete-multipart.json", operationId: "completeMultipart" },
  { method: "POST", path: "/uploads/create-multipart.json", operationId: "createMultipartUpload" },
  { method: "POST", path: "/uploads/generate-presigned-put.json", operationId: "generatePresignedPut" },
  { method: "GET", path: "/user-badges/{username}.json", operationId: "listUserBadges" },
  { method: "GET", path: "/user_actions.json", operationId: "listUserActions" },
  { method: "POST", path: "/user_avatar/{username}/refresh_gravatar.json", operationId: "refreshGravatar" },
  { method: "POST", path: "/users.json", operationId: "createUser" },
  { method: "PUT", path: "/users/password-reset/{token}.json", operationId: "changePassword" },
] as const satisfies readonly EndpointSpec[];

/** Every operation id of the OpenAPI document. */
export type OperationId = (typeof SDK_ENDPOINTS)[number]["operationId"];

/** A JSON value returned by the API. */
export type Json = string | number | boolean | null | JsonObject | JsonArray;

/** A JSON object returned by the API. */
export interface JsonObject {
  readonly [key: string]: Json;
}

/** A JSON array returned by the API. */
export interface JsonArray extends ReadonlyArray<Json> {}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | readonly (string | number | boolean)[]
  | null
  | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://discourse.example.com`. */
  baseUrl?: string;
  /** Discourse API key, sent as the `Api-Key` header. */
  apiKey?: string;
  /** Discourse API username, sent as the `Api-Username` header. */
  apiUsername?: string;
  /** Extra headers merged into every request. */
  headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Input accepted by {@link OrchidClient.request}. */
export interface RequestInput {
  /** Values for the `{placeholders}` of the operation path. */
  path?: Readonly<Record<string, string | number>>;
  /** Query-string parameters; arrays are repeated. */
  query?: Readonly<Record<string, QueryValue>>;
  /** JSON body, `FormData`, `URLSearchParams`, `Blob` or a raw string. */
  body?: unknown;
  /** Extra headers for this call. */
  headers?: Readonly<Record<string, string>>;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses. */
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

const DEFAULT_BASE_URL = "https://discourse.example.com";
const JSON_CONTENT_TYPE = "application/json";
const IDEMPOTENT_METHODS: ReadonlySet<string> = new Set(["GET", "HEAD", "PUT", "DELETE", "OPTIONS"]);

const ENDPOINTS_BY_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((spec) => [spec.operationId, spec])
);

/** Look up an operation descriptor by its OpenAPI operation id. */
export function endpointFor(operationId: string): EndpointSpec | undefined {
  return ENDPOINTS_BY_ID.get(operationId);
}

/** Names of the `{placeholders}` used by a path template. */
export function pathParameterNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^{}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && name.length > 0 && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

function fillPath(
  template: string,
  params: Readonly<Record<string, string | number>> | undefined
): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, name: string) => {
    const value = params?.[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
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

function isAbort(error: unknown): boolean {
  return error instanceof Error && (error.name === "AbortError" || error.message === "aborted");
}

function toQueryValue(value: unknown): QueryValue {
  if (value === null || value === undefined) {
    return undefined;
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (Array.isArray(value)) {
    const items = value.filter(
      (item): item is string | number | boolean =>
        typeof item === "string" || typeof item === "number" || typeof item === "boolean"
    );
    return items.length > 0 ? items : undefined;
  }
  return JSON.stringify(value);
}

function bodyAsQuery(body: unknown): Record<string, QueryValue> {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return {};
  }
  if (body instanceof FormData || body instanceof URLSearchParams || body instanceof Blob) {
    return {};
  }
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(body)) {
    const normalized = toQueryValue(value);
    if (normalized !== undefined) {
      out[key] = normalized;
    }
  }
  return out;
}

function encodeBody(body: unknown, headers: Headers): BodyInit | undefined {
  if (body === undefined || body === null) {
    return undefined;
  }
  if (typeof body === "string") {
    if (!headers.has("Content-Type")) {
      headers.set("Content-Type", JSON_CONTENT_TYPE);
    }
    return body;
  }
  if (body instanceof FormData || body instanceof URLSearchParams || body instanceof Blob) {
    return body;
  }
  if (body instanceof ArrayBuffer) {
    return body;
  }
  headers.set("Content-Type", JSON_CONTENT_TYPE);
  return JSON.stringify(body);
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Typed client for the Discourse API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.DISCOURSE_KEY, apiUsername: "system" });
 * const site = await client.getSite();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly apiUsername: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.apiUsername = options.apiUsername;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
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
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** Dispatch any OpenAPI operation by its operation id. */
  async request<T = Json>(operationId: OperationId, input: RequestInput = {}): Promise<T> {
    const spec = ENDPOINTS_BY_ID.get(operationId);
    if (spec === undefined) {
      throw new Error(`Unknown operation: ${String(operationId)}`);
    }
    return this.send<T>(spec, input);
  }

  private async send<T>(spec: EndpointSpec, input: RequestInput): Promise<T> {
    const path = fillPath(spec.path, input.path);
    const bodyless = spec.method === "GET" || spec.method === "HEAD";
    const query: Record<string, QueryValue> = { ...input.query };
    if (bodyless) {
      for (const [key, value] of Object.entries(bodyAsQuery(input.body))) {
        query[key] = value;
      }
    }
    const url = this.buildUrl(path, query);

    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    for (const [key, value] of Object.entries(input.headers ?? {})) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", JSON_CONTENT_TYPE);
    if (this.apiKey !== undefined) {
      headers.set("Api-Key", sanitizeHeaderValue(this.apiKey));
    }
    if (this.apiUsername !== undefined) {
      headers.set("Api-Username", sanitizeHeaderValue(this.apiUsername));
    }
    const body = bodyless ? undefined : encodeBody(input.body, headers);
    const idempotent = IDEMPOTENT_METHODS.has(spec.method);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      input.signal?.addEventListener("abort", forwardAbort, { once: true });
      if (input.signal?.aborted === true) {
        controller.abort();
      }
      try {
        const response = await this.fetchFn(url, {
          method: spec.method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 || (idempotent && response.status >= 500 && response.status <= 504);
        if (retryable && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${spec.method} ${spec.path}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries && idempotent && !isAbort(error)) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        input.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${spec.method} ${spec.path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `GET /site.json` — site metadata, categories and configuration. */
  getSite(input: RequestInput = {}): Promise<Json> {
    return this.request("getSite", input);
  }

  /** `GET /categories.json` — every visible category. */
  listCategories(input: RequestInput = {}): Promise<Json> {
    return this.request("listCategories", input);
  }

  /** `GET /latest.json` — most recently bumped topics. */
  listLatestTopics(input: RequestInput = {}): Promise<Json> {
    return this.request("listLatestTopics", input);
  }

  /** `GET /t/{id}.json` — a single topic with its post stream. */
  getTopic(id: string | number, input: RequestInput = {}): Promise<Json> {
    return this.request("getTopic", { ...input, path: { ...input.path, id } });
  }

  /** `POST /posts.json` — create a topic, a reply or a private message. */
  createTopicPostPM(body: unknown, input: RequestInput = {}): Promise<Json> {
    return this.request("createTopicPostPM", { ...input, body });
  }

  /** `GET /posts/{id}.json` — a single post. */
  getPost(id: string | number, input: RequestInput = {}): Promise<Json> {
    return this.request("getPost", { ...input, path: { ...input.path, id } });
  }

  /** `PUT /posts/{id}.json` — edit a post. */
  updatePost(id: string | number, body: unknown, input: RequestInput = {}): Promise<Json> {
    return this.request("updatePost", { ...input, path: { ...input.path, id }, body });
  }

  /** `DELETE /posts/{id}.json` — delete a post. */
  deletePost(id: string | number, input: RequestInput = {}): Promise<Json> {
    return this.request("deletePost", { ...input, path: { ...input.path, id } });
  }

  /** `GET /u/{username}.json` — a user profile. */
  getUser(username: string, input: RequestInput = {}): Promise<Json> {
    return this.request("getUser", { ...input, path: { ...input.path, username } });
  }

  /** `POST /users.json` — create a user. */
  createUser(body: unknown, input: RequestInput = {}): Promise<Json> {
    return this.request("createUser", { ...input, body });
  }

  /** `GET /search.json` — full-text search. */
  search(query: string, input: RequestInput = {}): Promise<Json> {
    return this.request("search", { ...input, query: { ...input.query, q: query } });
  }

  /** `GET /groups.json` — list groups. */
  listGroups(input: RequestInput = {}): Promise<Json> {
    return this.request("listGroups", input);
  }

  /** `GET /notifications.json` — notifications of the current user. */
  getNotifications(input: RequestInput = {}): Promise<Json> {
    return this.request("getNotifications", input);
  }

  /** `POST /uploads.json` — upload a file (multipart or JSON). */
  createUpload(body: unknown, input: RequestInput = {}): Promise<Json> {
    return this.request("createUpload", { ...input, body });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
