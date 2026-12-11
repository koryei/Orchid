/**
 * Zero-dependency TypeScript SDK for the DaniWeb Connect API (v4).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `URLSearchParams`,
 * `Headers`, `FormData`, `AbortController`. Every operation is described once in
 * a compact route table; the typed method surface is declared separately and
 * generated at runtime, which keeps the shipped bundle tiny.
 */
import type {
  App,
  Bubble,
  Conversation,
  ConversationSchedule,
  Envelope,
  Group,
  GroupMessage,
  GroupSchedule,
  Me,
  Message,
  MetadataMatch,
  MetadataRecord,
  Position,
  Scored,
  User,
  Webhook,
} from "./types";
import {
  LIMITS,
  assertSafeInput,
  assertSafeKey,
  assertSafePathValue,
  redactSecret,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "./security";

/** Default API origin. */
export const DEFAULT_BASE_URL = "https://www.daniweb.com/connect/api/v4";

/** Supported HTTP verbs. */
export type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** A bearer token, or a (possibly async) provider for one. */
export type AuthToken = string | (() => string | Promise<string>);

/** A scalar or list of scalars accepted in a path template. */
export type PathValue = string | number | (string | number)[];

/** Values accepted in the query string. */
export type QueryValue = string | number | boolean | (string | number | boolean)[] | undefined;

/** Query string parameters. */
export type QueryParams = Record<string, QueryValue>;

/** A single multipart form field value. */
export type FormField = string | number | boolean | Blob;

/** Multipart form fields. */
export type FormFields = Record<string, FormField | FormField[] | undefined>;

/** Configuration for {@link DaniWebClient}. */
export interface DaniWebClientConfig {
  /** API origin, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** OAuth access token or a provider function invoked per request. */
  token?: AuthToken;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx/network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
}

/** Per-call overrides. */
export interface RequestOptions {
  /** Cancels the request when aborted. */
  signal?: AbortSignal;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Per-call timeout in milliseconds. */
  timeoutMs?: number;
  /** Query string parameters. */
  query?: QueryParams;
  /** Values for `{placeholders}` in the path template. */
  pathParams?: Record<string, PathValue>;
  /** Multipart form fields. */
  form?: FormFields;
  /** JSON request body. */
  body?: unknown;
}

/** Error thrown for non-2xx responses and malformed payloads. */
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

/** `[key, method, path, operationId, methodName, argumentKind]`. */
type Route = readonly [string, HttpMethod, string, string, string, "" | "q" | "f"];

/** Every OpenAPI operation: key, verb, path template, operation id, SDK method, argument kind. */
const ROUTES: readonly Route[] = [
  ["apps", "GET", "/apps", "getApps", "getApps", "q"],
  ["appsShow", "GET", "/apps/{ID}", "getAppsById", "getAppsById", ""],
  ["audiences", "GET", "/audiences", "getAudiences", "getAudiences", "q"],
  ["audiencesShow", "GET", "/audiences/{ID}", "getAudiencesById", "getAudiencesById", ""],
  ["audiencesMembershipsCreate", "POST", "/audiences/{ID}/memberships", "postAudiencesMemberships", "postAudiencesMemberships", ""],
  ["autocompletes", "GET", "/autocompletes", "getAutocompletes", "getAutocompletes", "q"],
  ["conversationsSchedules", "POST", "/conversations/schedules", "postConversationsSchedules", "postConversationsSchedules", "f"],
  ["conversationsSearches", "POST", "/conversations/searches", "postConversationsSearches", "postConversationsSearches", "f"],
  ["conversationsStatuses", "GET", "/conversations/statuses", "getConversationsStatuses", "getConversationsStatuses", "q"],
  ["conversationsShow", "GET", "/conversations/{ID}", "getConversationsById", "getConversationsById", ""],
  ["conversationsMessages", "GET", "/conversations/{ID}/messages", "getConversationsMessages", "getConversationsMessages", "q"],
  ["conversationsMessagesCreate", "POST", "/conversations/{ID}/messages", "postConversationsMessages", "postConversationsMessages", "f"],
  ["conversationsIdSchedules", "POST", "/conversations/{ID}/schedules", "postConversationsIdSchedules", "postConversationsIdSchedules", "f"],
  ["conversationsIdSearches", "POST", "/conversations/{ID}/searches", "postConversationsIdSearches", "postConversationsIdSearches", "f"],
  ["conversationsIdStatuses", "GET", "/conversations/{ID}/statuses", "getConversationsIdStatuses", "getConversationsIdStatuses", ""],
  ["conversationsIdStatusesUpdate", "PATCH", "/conversations/{ID}/statuses", "patchConversationsIdStatuses", "patchConversationsIdStatuses", "f"],
  ["groups", "GET", "/groups", "getGroups", "getGroups", "q"],
  ["groupsCreate", "POST", "/groups", "postGroups", "postGroups", "f"],
  ["groupsMessagesMetadataFilters", "POST", "/groups/messages/metadata/filters", "postGroupsMessagesMetadataFilters", "postGroupsMessagesMetadataFilters", "f"],
  ["groupsMessagesDelete", "DELETE", "/groups/messages/{ID}", "deleteGroupsMessages", "deleteGroupsMessages", ""],
  ["groupsMessages", "GET", "/groups/messages/{ID}", "getGroupsMessages", "getGroupsMessages", ""],
  ["groupsMessagesMetadata", "GET", "/groups/messages/{ID}/metadata", "getGroupsMessagesMetadata", "getGroupsMessagesMetadata", "q"],
  ["groupsMessagesMetadataCreate", "POST", "/groups/messages/{ID}/metadata", "postGroupsMessagesMetadata", "postGroupsMessagesMetadata", "f"],
  ["groupsMessagesMetadataCollections", "GET", "/groups/messages/{ID}/metadata/collections", "getGroupsMessagesMetadataCollections", "getGroupsMessagesMetadataCollections", ""],
  ["groupsSchedules", "POST", "/groups/schedules", "postGroupsSchedules", "postGroupsSchedules", "f"],
  ["groupsStatuses", "GET", "/groups/statuses", "getGroupsStatuses", "getGroupsStatuses", "q"],
  ["groupsShow", "GET", "/groups/{ID}", "getGroupsById", "getGroupsById", ""],
  ["groupsUpdate", "PATCH", "/groups/{ID}", "patchGroupsById", "patchGroupsById", "f"],
  ["groupsMembershipsDelete", "DELETE", "/groups/{ID}/memberships", "deleteGroupsMemberships", "deleteGroupsMemberships", ""],
  ["groupsMemberships", "GET", "/groups/{ID}/memberships", "getGroupsMemberships", "getGroupsMemberships", "q"],
  ["groupsMembershipsUpdate", "PATCH", "/groups/{ID}/memberships", "patchGroupsMemberships", "patchGroupsMemberships", "f"],
  ["groupsMembershipsCreate", "POST", "/groups/{ID}/memberships", "postGroupsMemberships", "postGroupsMemberships", "f"],
  ["groupsIdMessages", "GET", "/groups/{ID}/messages", "getGroupsIdMessages", "getGroupsIdMessages", "q"],
  ["groupsIdMessagesCreate", "POST", "/groups/{ID}/messages", "postGroupsIdMessages", "postGroupsIdMessages", "f"],
  ["groupsIdSchedules", "POST", "/groups/{ID}/schedules", "postGroupsIdSchedules", "postGroupsIdSchedules", "f"],
  ["groupsIdStatuses", "GET", "/groups/{ID}/statuses", "getGroupsIdStatuses", "getGroupsIdStatuses", ""],
  ["industries", "GET", "/industries", "getIndustries", "getIndustries", ""],
  ["markdown", "POST", "/markdown", "postMarkdown", "postMarkdown", "f"],
  ["markdownEmoticons", "GET", "/markdown/emoticons", "getMarkdownEmoticons", "getMarkdownEmoticons", ""],
  ["messagesMetadataFilters", "POST", "/messages/metadata/filters", "postMessagesMetadataFilters", "postMessagesMetadataFilters", "f"],
  ["messages", "GET", "/messages/{ID}", "getMessages", "getMessages", ""],
  ["messagesMetadata", "GET", "/messages/{ID}/metadata", "getMessagesMetadata", "getMessagesMetadata", "q"],
  ["messagesMetadataCreate", "POST", "/messages/{ID}/metadata", "postMessagesMetadata", "postMessagesMetadata", "f"],
  ["messagesMetadataCollections", "GET", "/messages/{ID}/metadata/collections", "getMessagesMetadataCollections", "getMessagesMetadataCollections", ""],
  ["positionsCreate", "POST", "/positions", "postPositions", "postPositions", "f"],
  ["positionsDelete", "DELETE", "/positions/{ID}", "deletePositions", "deletePositions", ""],
  ["positionsUpdate", "PATCH", "/positions/{ID}", "patchPositions", "patchPositions", "f"],
  ["users", "GET", "/users", "getUsers", "getUsers", "q"],
  ["usersInvites", "POST", "/users/invites", "postUsersInvites", "postUsersInvites", "f"],
  ["usersMetadataFilters", "POST", "/users/metadata/filters", "postUsersMetadataFilters", "postUsersMetadataFilters", "f"],
  ["usersNearby", "GET", "/users/nearby", "getUsersNearby", "getUsersNearby", "q"],
  ["usersSearches", "POST", "/users/searches", "postUsersSearches", "postUsersSearches", "f"],
  ["usersShow", "GET", "/users/{ID}", "getUsersById", "getUsersById", ""],
  ["usersGroups", "GET", "/users/{ID}/groups", "getUsersGroups", "getUsersGroups", ""],
  ["usersGroupsMessages", "GET", "/users/{ID}/groups/messages", "getUsersGroupsMessages", "getUsersGroupsMessages", "q"],
  ["usersMessagesCreate", "POST", "/users/{ID}/messages", "postUsersMessages", "postUsersMessages", "f"],
  ["usersMetadata", "GET", "/users/{ID}/metadata", "getUsersMetadata", "getUsersMetadata", "q"],
  ["usersMetadataCreate", "POST", "/users/{ID}/metadata", "postUsersMetadata", "postUsersMetadata", "f"],
  ["usersMetadataCollections", "GET", "/users/{ID}/metadata/collections", "getUsersMetadataCollections", "getUsersMetadataCollections", ""],
  ["usersPositions", "GET", "/users/{ID}/positions", "getUsersPositions", "getUsersPositions", "q"],
  ["usersSynergies", "GET", "/users/{ID}/synergies", "getUsersSynergies", "getUsersSynergies", ""],
  ["usersSynergiesUpdate", "PATCH", "/users/{ID}/synergies", "patchUsersSynergies", "patchUsersSynergies", "f"],
  ["usersMe", "GET", "/users/~", "getUsersMe", "getUsersMe", ""],
  ["usersMeUpdate", "PATCH", "/users/~", "patchUsersMe", "patchUsersMe", "f"],
  ["webhooks", "GET", "/webhooks", "getWebhooks", "getWebhooks", ""],
  ["webhooksCreate", "POST", "/webhooks", "postWebhooks", "postWebhooks", "f"],
  ["webhooksDelete", "DELETE", "/webhooks/{ID}", "deleteWebhooks", "deleteWebhooks", ""],
];

/** Every OpenAPI operation, keyed by a stable short name. */
export const ENDPOINTS: Readonly<Record<string, EndpointSpec>> = Object.fromEntries(
  ROUTES.map(([key, method, path, operationId]) => [key, { method, path, operationId }]),
);

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.values(ENDPOINTS);

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function encodePathValue(value: PathValue): string {
  const items = Array.isArray(value) ? value : [value];
  if (items.length === 0) throw new Error("Empty path parameter list");
  return items
    .map((item) => encodeURIComponent(assertSafePathValue(String(item))))
    .join(",");
}

function buildQuery(query: QueryParams | undefined): string {
  if (!query) return "";
  const params = new URLSearchParams();
  let budget = 0;
  for (const [rawKey, value] of Object.entries(query)) {
    if (value === undefined) continue;
    const key = assertSafeKey(rawKey);
    const values = Array.isArray(value) ? value : [value];
    budget += values.length;
    if (budget > LIMITS.fields) throw new Error("Too many query values");
    for (const item of values) {
      const text = String(item);
      if (text.length > LIMITS.stringValue) throw new Error("Query value exceeds maximum length");
      params.append(key, text);
    }
  }
  const serialized = params.toString();
  if (serialized.length > LIMITS.queryLength) throw new Error("Query string too long");
  return serialized.length > 0 ? `?${serialized}` : "";
}

function buildFormBody(form: FormFields | undefined, headers: Headers): BodyInit | undefined {
  if (!form) return undefined;
  const entries: Array<[string, FormField | FormField[]]> = [];
  let budget = 0;
  for (const [rawKey, value] of Object.entries(form)) {
    if (value === undefined) continue;
    const key = assertSafeKey(rawKey);
    const values = Array.isArray(value) ? value : [value];
    budget += values.length;
    if (budget > LIMITS.fields) throw new Error("Too many form values");
    entries.push([key, value]);
  }
  if (entries.length === 0) return undefined;
  if (typeof FormData === "function") {
    const body = new FormData();
    for (const [key, value] of entries) {
      const values = Array.isArray(value) ? value : [value];
      for (const item of values) {
        body.append(key, item instanceof Blob ? item : String(item));
      }
    }
    return body;
  }
  const params = new URLSearchParams();
  for (const [key, value] of entries) {
    const values = Array.isArray(value) ? value : [value];
    for (const item of values) params.append(key, String(item));
  }
  headers.set("Content-Type", "application/x-www-form-urlencoded");
  return params;
}

function applyHeaders(target: Headers, source: Record<string, string> | undefined): void {
  for (const [name, value] of Object.entries(source ?? {})) {
    target.set(sanitizeHeaderName(name), sanitizeHeaderValue(value));
  }
}

function extractErrorMessage(body: unknown): string | undefined {
  if (body && typeof body === "object") {
    const record = body as { error?: unknown; message?: unknown; Error?: unknown };
    for (const candidate of [record.error, record.message, record.Error]) {
      if (typeof candidate === "string" && candidate.length > 0) return candidate;
    }
  }
  return undefined;
}

/** Client for the DaniWeb Connect API. */
export class DaniWebClient {
  readonly baseUrl: string;
  private readonly config: DaniWebClientConfig;
  private readonly origin: string;
  private inflightAuth: Promise<string | undefined> | null = null;

  constructor(config: DaniWebClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.origin = new URL(this.baseUrl).origin;
    const methods = this as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
    for (const [, method, path, operationId, name, kind] of ROUTES) {
      const endpoint: EndpointSpec = { method, path, operationId };
      const hasId = path.includes("{ID}");
      methods[name] = (...args: unknown[]): Promise<unknown> => {
        let index = 0;
        const id = hasId ? args[index++] : undefined;
        const payload = kind ? args[index++] : undefined;
        const options: RequestOptions = { ...(args[index] as RequestOptions | undefined) };
        if (id !== undefined) options.pathParams = { ID: id as PathValue };
        if (kind === "q") options.query = payload as QueryParams | undefined;
        else if (kind === "f") options.form = payload as FormFields | undefined;
        return this.request(endpoint, options);
      };
    }
  }

  /**
   * Resolve the bearer token, sharing one in-flight refresh across concurrent
   * calls. A refresh that throws (synchronously or not) is never cached, so the
   * next call starts a fresh attempt.
   */
  private async authHeader(): Promise<string | undefined> {
    const token = this.config.token;
    if (!token) return undefined;
    if (typeof token !== "function") return token.length > 0 ? `Bearer ${token}` : undefined;
    if (this.inflightAuth === null) {
      try {
        this.inflightAuth = Promise.resolve(token()).then(
          (value: string): string | undefined => (value.length > 0 ? `Bearer ${value}` : undefined),
        );
      } catch (error) {
        this.inflightAuth = null;
        throw error;
      }
      const settle = (): void => {
        this.inflightAuth = null;
      };
      this.inflightAuth.then(settle, settle);
    }
    return this.inflightAuth;
  }

  private buildUrl(endpoint: EndpointSpec, options: RequestOptions): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = endpoint.path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = options.pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathValue(value);
    });
    const url = new URL(`${this.baseUrl}${resolved}${buildQuery(options.query)}`);
    if (url.origin !== this.origin || url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL credentials are not allowed (SSRF blocked)");
    }
    return url.toString();
  }

  /** Execute a single OpenAPI operation with retry, timeout and JSON handling. */
  async request<T>(endpoint: EndpointSpec, options: RequestOptions = {}): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 50;
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs ?? 15_000;
    if (options.body !== undefined) assertSafeInput(options.body);
    if (options.form !== undefined) assertSafeInput(options.form);
    if (options.signal?.aborted) throw new Error("Request aborted by caller");
    const url = this.buildUrl(endpoint, options);
    // One token resolution per logical request: every retry reuses it.
    const auth = await this.authHeader();

    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers();
      headers.set("Accept", "application/json");
      applyHeaders(headers, this.config.headers);
      applyHeaders(headers, options.headers);
      if (auth) headers.set("Authorization", sanitizeHeaderValue(auth));

      let payload: BodyInit | undefined;
      if (options.form !== undefined) {
        payload = buildFormBody(options.form, headers);
      } else if (options.body !== undefined) {
        payload = JSON.stringify(options.body);
        headers.set("Content-Type", "application/json");
      }

      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });

      try {
        const requestInit: RequestInit = {
          method: endpoint.method,
          headers,
          signal: controller.signal,
        };
        if (payload !== undefined) requestInit.body = payload;
        const response = await fetchFn(url, requestInit);
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        const rawMessage = extractErrorMessage(parsed) ?? `HTTP ${response.status}`;
        const message = redactSecret(rawMessage, auth?.slice(7));
        throw new ApiError(message, response.status, parsed);
      } catch (error) {
        if (
          error instanceof ApiError &&
          error.status >= 400 &&
          error.status < 500 &&
          !RETRYABLE_STATUS.has(error.status)
        ) {
          throw error;
        }
        // A caller-initiated cancellation is terminal; a timeout is retried.
        if (options.signal?.aborted && !timedOut) {
          throw error;
        }
        if (attempt >= maxRetries) {
          throw error;
        }
        await sleep(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
  }
}

/** Typed method surface of {@link DaniWebClient}, generated from {@link ROUTES}. */
export interface DaniWebClient {
  /** Fetch all Daniapps that are currently in production mode. */
  getApps(query?: QueryParams, options?: RequestOptions): Promise<Envelope<readonly App[]>>;
  /** Fetch an array of Daniapps by ID. */
  getAppsById(id: PathValue, options?: RequestOptions): Promise<Envelope<readonly App[]>>;
  /** Fetch all audience segments that comprise the access token's bubble. */
  getAudiences(query?: QueryParams, options?: RequestOptions): Promise<Envelope<readonly Bubble[]>>;
  /** Fetch an array of audience segments by ID. */
  getAudiencesById(id: PathValue, options?: RequestOptions): Promise<Envelope<readonly Bubble[]>>;
  /** Create a membership record for the OAuth'ed end-user. */
  postAudiencesMemberships(id: PathValue, options?: RequestOptions): Promise<Envelope<unknown>>;
  /** Retrieve names and locations beginning with a query string. */
  getAutocompletes(query?: QueryParams, options?: RequestOptions): Promise<Envelope<unknown>>;
  /** Paginated report of messages contributed by conversation and date. */
  postConversationsSchedules(form?: FormFields, options?: RequestOptions): Promise<Envelope<readonly ConversationSchedule[]>>;
  /** Search messages authored within the current bubble. */
  postConversationsSearches(form: FormFields, options?: RequestOptions): Promise<Envelope<readonly Scored<Message>[]>>;
  /** Retrieve conversations you participate in with their relationship status. */
  getConversationsStatuses(query?: QueryParams, options?: RequestOptions): Promise<Envelope<readonly unknown[]>>;
  /** Fetch an array of conversations by ID. */
  getConversationsById(id: PathValue, options?: RequestOptions): Promise<Envelope<readonly Conversation[]>>;
  /** Retrieve the last messages in a conversation. */
  getConversationsMessages(id: PathValue, query?: QueryParams, options?: RequestOptions): Promise<Envelope<readonly Message[]>>;
  /** Post a message to a conversation. */
  postConversationsMessages(id: PathValue, form: FormFields, options?: RequestOptions): Promise<Envelope<Message>>;
  /** Paginated report of messages contributed by conversation and date, for specific conversations. */
  postConversationsIdSchedules(id: PathValue, form?: FormFields, options?: RequestOptions): Promise<Envelope<readonly ConversationSchedule[]>>;
  /** Search messages authored within specified conversations. */
  postConversationsIdSearches(id: PathValue, form: FormFields, options?: RequestOptions): Promise<Envelope<readonly Scored<Message>[]>>;
  /** Status information about one or more conversations. */
  getConversationsIdStatuses(id: PathValue, options?: RequestOptions): Promise<Envelope<readonly unknown[]>>;
  /** Archive or unarchive a conversation. */
  patchConversationsIdStatuses(id: PathValue, form: FormFields, options?: RequestOptions): Promise<Envelope<Conversation>>;
  /** Fetch an array of groups. */
  getGroups(query?: QueryParams, options?: RequestOptions): Promise<Envelope<readonly Group[]>>;
  /** Create a new group. */
  postGroups(form: FormFields, options?: RequestOptions): Promise<Envelope<Group>>;
  /** Filter group messages by arbitrary metadata criteria. */
  postGroupsMessagesMetadataFilters(form?: FormFields, options?: RequestOptions): Promise<Envelope<readonly MetadataMatch<GroupMessage>[]>>;
  /** Delete an array of group messages. */
  deleteGroupsMessages(id: PathValue, options?: RequestOptions): Promise<Envelope<readonly GroupMessage[]>>;
  /** Fetch an array of group messages. */
  getGroupsMessages(id: PathValue, options?: RequestOptions): Promise<Envelope<readonly GroupMessage[]>>;
  /** Retrieve metadata attached to a group message. */
  getGroupsMessagesMetadata(id: PathValue, query?: QueryParams, options?: RequestOptions): Promise<Envelope<readonly MetadataRecord[]>>;
  /** Attach metadata key/value pairs to a group message. */
  postGroupsMessagesMetadata(id: PathValue, form?: FormFields, options?: RequestOptions): Promise<Envelope<Record<string, readonly string[]>>>;
  /** Retrieve metadata attached to a group message, grouped by key. */
  getGroupsMessagesMetadataCollections(id: PathValue, options?: RequestOptions): Promise<Envelope<Record<string, readonly string[]>>>;
  /** Paginated report of messages contributed by group and date. */
  postGroupsSchedules(form?: FormFields, options?: RequestOptions): Promise<Envelope<readonly GroupSchedule[]>>;
  /** Retrieve groups with your current relationship status. */
  getGroupsStatuses(query?: QueryParams, options?: RequestOptions): Promise<Envelope<readonly unknown[]>>;
  /** Fetch an array of groups by ID. */
  getGroupsById(id: PathValue, options?: RequestOptions): Promise<Envelope<readonly Group[]>>;
  /** Modify a group you created. */
  patchGroupsById(id: PathValue, form?: FormFields, options?: RequestOptions): Promise<Envelope<Group>>;
  /** Leave a group you are a member of. */
  deleteGroupsMemberships(id: PathValue, options?: RequestOptions): Promise<Envelope<unknown>>;
  /** Fetch users who are members of specific groups. */
  getGroupsMemberships(id: PathValue, query?: QueryParams, options?: RequestOptions): Promise<Envelope<readonly unknown[]>>;
  /** Promote or demote a member's privileges within a group. */
  patchGroupsMemberships(id: PathValue, form: FormFields, options?: RequestOptions): Promise<Envelope<readonly unknown[]>>;
  /** Join a group, or join other users into a group you created. */
  postGroupsMemberships(id: PathValue, form?: FormFields, options?: RequestOptions): Promise<Envelope<unknown>>;
  /** Retrieve the last messages in a group. */
  getGroupsIdMessages(id: PathValue, query?: QueryParams, options?: RequestOptions): Promise<Envelope<readonly GroupMessage[]>>;
  /** Post a message to a group. */
  postGroupsIdMessages(id: PathValue, form: FormFields, options?: RequestOptions): Promise<Envelope<readonly GroupMessage[]>>;
  /** Paginated report of group messages for specific groups. */
  postGroupsIdSchedules(id: PathValue, form?: FormFields, options?: RequestOptions): Promise<Envelope<readonly GroupSchedule[]>>;
  /** Status information about one or more groups. */
  getGroupsIdStatuses(id: PathValue, options?: RequestOptions): Promise<Envelope<readonly unknown[]>>;
  /** Fetch the list of industries. */
  getIndustries(options?: RequestOptions): Promise<Envelope<readonly string[]>>;
  /** Parse raw markdown into its rendered form. */
  postMarkdown(form: FormFields, options?: RequestOptions): Promise<Envelope<{ parsed?: string; raw?: string }>>;
  /** Fetch the supported emoticon mapping. */
  getMarkdownEmoticons(options?: RequestOptions): Promise<Envelope<readonly unknown[]>>;
  /** Filter messages by arbitrary metadata criteria. */
  postMessagesMetadataFilters(form?: FormFields, options?: RequestOptions): Promise<Envelope<readonly MetadataMatch<Message>[]>>;
  /** Fetch an array of messages by ID. */
  getMessages(id: PathValue, options?: RequestOptions): Promise<Envelope<readonly Message[]>>;
  /** Retrieve metadata attached to a message. */
  getMessagesMetadata(id: PathValue, query?: QueryParams, options?: RequestOptions): Promise<Envelope<readonly MetadataRecord[]>>;
  /** Attach metadata key/value pairs to a message. */
  postMessagesMetadata(id: PathValue, form?: FormFields, options?: RequestOptions): Promise<Envelope<Record<string, readonly string[]>>>;
  /** Retrieve metadata attached to a message, grouped by key. */
  getMessagesMetadataCollections(id: PathValue, options?: RequestOptions): Promise<Envelope<Record<string, readonly string[]>>>;
  /** Add a position to the OAuth'ed end user's CV. */
  postPositions(form: FormFields, options?: RequestOptions): Promise<Envelope<Position>>;
  /** Remove an item from the OAuth'ed end user's CV. */
  deletePositions(id: PathValue, options?: RequestOptions): Promise<Envelope<unknown>>;
  /** Update an existing position on the OAuth'ed end user's CV. */
  patchPositions(id: PathValue, form: FormFields, options?: RequestOptions): Promise<Envelope<Position>>;
  /** Fetch users you have been matched with, connected with, skipped or muted. */
  getUsers(query?: QueryParams, options?: RequestOptions): Promise<Envelope<readonly User[]>>;
  /** Invite users into your current bubble by email or CSV upload. */
  postUsersInvites(form?: FormFields, options?: RequestOptions): Promise<Envelope<unknown>>;
  /** Filter users by arbitrary metadata criteria. */
  postUsersMetadataFilters(form?: FormFields, options?: RequestOptions): Promise<Envelope<readonly MetadataMatch<User>[]>>;
  /** Fetch users geographically close to a set of coordinates. */
  getUsersNearby(query?: QueryParams, options?: RequestOptions): Promise<Envelope<readonly unknown[]>>;
  /** Weighted search across user profile, CV and metadata fields. */
  postUsersSearches(form?: FormFields, options?: RequestOptions): Promise<Envelope<readonly Scored<User>[]>>;
  /** Fetch an array of users by ID. */
  getUsersById(id: PathValue, options?: RequestOptions): Promise<Envelope<readonly User[]>>;
  /** Retrieve groups created by a specific user. */
  getUsersGroups(id: PathValue, options?: RequestOptions): Promise<Envelope<readonly Group[]>>;
  /** Paginated transcript of group messages authored by a user. */
  getUsersGroupsMessages(id: PathValue, query?: QueryParams, options?: RequestOptions): Promise<Envelope<readonly GroupMessage[]>>;
  /** Initiate a conversation with a user by sending an introductory message. */
  postUsersMessages(id: PathValue, form?: FormFields, options?: RequestOptions): Promise<Envelope<Message>>;
  /** Retrieve metadata attached to a user. */
  getUsersMetadata(id: PathValue, query?: QueryParams, options?: RequestOptions): Promise<Envelope<readonly MetadataRecord[]>>;
  /** Attach metadata key/value pairs to a user. */
  postUsersMetadata(id: PathValue, form?: FormFields, options?: RequestOptions): Promise<Envelope<Record<string, readonly string[]>>>;
  /** Retrieve metadata attached to a user, grouped by key. */
  getUsersMetadataCollections(id: PathValue, options?: RequestOptions): Promise<Envelope<Record<string, readonly string[]>>>;
  /** Retrieve the CV of a user. */
  getUsersPositions(id: PathValue, query?: QueryParams, options?: RequestOptions): Promise<Envelope<readonly Position[]>>;
  /** Determine your match relationship with one or more users. */
  getUsersSynergies(id: PathValue, options?: RequestOptions): Promise<Envelope<readonly unknown[]>>;
  /** Skip, mute or unmute a user you have been matched with. */
  patchUsersSynergies(id: PathValue, form?: FormFields, options?: RequestOptions): Promise<Envelope<unknown>>;
  /** Retrieve the currently OAuth'ed end-user. */
  getUsersMe(options?: RequestOptions): Promise<Envelope<Me>>;
  /** Update the OAuth'ed end user's account profile. */
  patchUsersMe(form?: FormFields, options?: RequestOptions): Promise<Envelope<Me>>;
  /** Fetch a listing of all webhooks owned by the current user/bubble combination. */
  getWebhooks(options?: RequestOptions): Promise<Envelope<readonly Webhook[]>>;
  /** Register a new webhook. */
  postWebhooks(form: FormFields, options?: RequestOptions): Promise<Envelope<Webhook>>;
  /** Delete a webhook. */
  deleteWebhooks(id: PathValue, options?: RequestOptions): Promise<Envelope<unknown>>;
}

/** Create a {@link DaniWebClient}. */
export function createClient(config: DaniWebClientConfig = {}): DaniWebClient {
  return new DaniWebClient(config);
}
