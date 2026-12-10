/**
 * Zero-dependency TypeScript SDK for the DaniWeb Connect API (v4).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `URLSearchParams`,
 * `Headers`, `FormData`, `AbortController`.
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

const op = (method: HttpMethod, path: string, operationId: string): EndpointSpec => ({
  method,
  path,
  operationId,
});

/** Every OpenAPI operation, keyed by a stable short name. */
export const ENDPOINTS = {
  apps: op("GET", "/apps", "getApps"),
  appsShow: op("GET", "/apps/{ID}", "getAppsById"),
  audiences: op("GET", "/audiences", "getAudiences"),
  audiencesShow: op("GET", "/audiences/{ID}", "getAudiencesById"),
  audiencesMembershipsCreate: op("POST", "/audiences/{ID}/memberships", "postAudiencesMemberships"),
  autocompletes: op("GET", "/autocompletes", "getAutocompletes"),
  conversationsSchedules: op("POST", "/conversations/schedules", "postConversationsSchedules"),
  conversationsSearches: op("POST", "/conversations/searches", "postConversationsSearches"),
  conversationsStatuses: op("GET", "/conversations/statuses", "getConversationsStatuses"),
  conversationsShow: op("GET", "/conversations/{ID}", "getConversationsById"),
  conversationsMessages: op("GET", "/conversations/{ID}/messages", "getConversationsMessages"),
  conversationsMessagesCreate: op("POST", "/conversations/{ID}/messages", "postConversationsMessages"),
  conversationsIdSchedules: op("POST", "/conversations/{ID}/schedules", "postConversationsIdSchedules"),
  conversationsIdSearches: op("POST", "/conversations/{ID}/searches", "postConversationsIdSearches"),
  conversationsIdStatuses: op("GET", "/conversations/{ID}/statuses", "getConversationsIdStatuses"),
  conversationsIdStatusesUpdate: op("PATCH", "/conversations/{ID}/statuses", "patchConversationsIdStatuses"),
  groups: op("GET", "/groups", "getGroups"),
  groupsCreate: op("POST", "/groups", "postGroups"),
  groupsMessagesMetadataFilters: op("POST", "/groups/messages/metadata/filters", "postGroupsMessagesMetadataFilters"),
  groupsMessagesDelete: op("DELETE", "/groups/messages/{ID}", "deleteGroupsMessages"),
  groupsMessages: op("GET", "/groups/messages/{ID}", "getGroupsMessages"),
  groupsMessagesMetadata: op("GET", "/groups/messages/{ID}/metadata", "getGroupsMessagesMetadata"),
  groupsMessagesMetadataCreate: op("POST", "/groups/messages/{ID}/metadata", "postGroupsMessagesMetadata"),
  groupsMessagesMetadataCollections: op("GET", "/groups/messages/{ID}/metadata/collections", "getGroupsMessagesMetadataCollections"),
  groupsSchedules: op("POST", "/groups/schedules", "postGroupsSchedules"),
  groupsStatuses: op("GET", "/groups/statuses", "getGroupsStatuses"),
  groupsShow: op("GET", "/groups/{ID}", "getGroupsById"),
  groupsUpdate: op("PATCH", "/groups/{ID}", "patchGroupsById"),
  groupsMembershipsDelete: op("DELETE", "/groups/{ID}/memberships", "deleteGroupsMemberships"),
  groupsMemberships: op("GET", "/groups/{ID}/memberships", "getGroupsMemberships"),
  groupsMembershipsUpdate: op("PATCH", "/groups/{ID}/memberships", "patchGroupsMemberships"),
  groupsMembershipsCreate: op("POST", "/groups/{ID}/memberships", "postGroupsMemberships"),
  groupsIdMessages: op("GET", "/groups/{ID}/messages", "getGroupsIdMessages"),
  groupsIdMessagesCreate: op("POST", "/groups/{ID}/messages", "postGroupsIdMessages"),
  groupsIdSchedules: op("POST", "/groups/{ID}/schedules", "postGroupsIdSchedules"),
  groupsIdStatuses: op("GET", "/groups/{ID}/statuses", "getGroupsIdStatuses"),
  industries: op("GET", "/industries", "getIndustries"),
  markdown: op("POST", "/markdown", "postMarkdown"),
  markdownEmoticons: op("GET", "/markdown/emoticons", "getMarkdownEmoticons"),
  messagesMetadataFilters: op("POST", "/messages/metadata/filters", "postMessagesMetadataFilters"),
  messages: op("GET", "/messages/{ID}", "getMessages"),
  messagesMetadata: op("GET", "/messages/{ID}/metadata", "getMessagesMetadata"),
  messagesMetadataCreate: op("POST", "/messages/{ID}/metadata", "postMessagesMetadata"),
  messagesMetadataCollections: op("GET", "/messages/{ID}/metadata/collections", "getMessagesMetadataCollections"),
  positionsCreate: op("POST", "/positions", "postPositions"),
  positionsDelete: op("DELETE", "/positions/{ID}", "deletePositions"),
  positionsUpdate: op("PATCH", "/positions/{ID}", "patchPositions"),
  users: op("GET", "/users", "getUsers"),
  usersInvites: op("POST", "/users/invites", "postUsersInvites"),
  usersMetadataFilters: op("POST", "/users/metadata/filters", "postUsersMetadataFilters"),
  usersNearby: op("GET", "/users/nearby", "getUsersNearby"),
  usersSearches: op("POST", "/users/searches", "postUsersSearches"),
  usersShow: op("GET", "/users/{ID}", "getUsersById"),
  usersGroups: op("GET", "/users/{ID}/groups", "getUsersGroups"),
  usersGroupsMessages: op("GET", "/users/{ID}/groups/messages", "getUsersGroupsMessages"),
  usersMessagesCreate: op("POST", "/users/{ID}/messages", "postUsersMessages"),
  usersMetadata: op("GET", "/users/{ID}/metadata", "getUsersMetadata"),
  usersMetadataCreate: op("POST", "/users/{ID}/metadata", "postUsersMetadata"),
  usersMetadataCollections: op("GET", "/users/{ID}/metadata/collections", "getUsersMetadataCollections"),
  usersPositions: op("GET", "/users/{ID}/positions", "getUsersPositions"),
  usersSynergies: op("GET", "/users/{ID}/synergies", "getUsersSynergies"),
  usersSynergiesUpdate: op("PATCH", "/users/{ID}/synergies", "patchUsersSynergies"),
  usersMe: op("GET", "/users/~", "getUsersMe"),
  usersMeUpdate: op("PATCH", "/users/~", "patchUsersMe"),
  webhooks: op("GET", "/webhooks", "getWebhooks"),
  webhooksCreate: op("POST", "/webhooks", "postWebhooks"),
  webhooksDelete: op("DELETE", "/webhooks/{ID}", "deleteWebhooks"),
} as const;

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.values(ENDPOINTS);

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function encodePathValue(value: PathValue): string {
  if (typeof value === "string" || typeof value === "number") {
    const raw = String(value);
    if (raw.includes("/") || raw.includes("\\") || raw.includes("..")) {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    return encodeURIComponent(raw);
  }
  return value
    .map((item) => {
      const raw = String(item);
      if (raw.includes("/") || raw.includes("\\") || raw.includes("..")) {
        throw new Error(`Unsafe path parameter: ${raw}`);
      }
      return encodeURIComponent(raw);
    })
    .join(",");
}

function buildQuery(query: QueryParams | undefined): string {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) params.append(key, String(item));
    } else {
      params.append(key, String(value));
    }
  }
  const serialized = params.toString();
  return serialized.length > 0 ? `?${serialized}` : "";
}

function buildFormBody(form: FormFields | undefined, headers: Headers): BodyInit | undefined {
  if (!form) return undefined;
  const entries = Object.entries(form).filter((entry) => entry[1] !== undefined);
  if (entries.length === 0) return undefined;
  if (typeof FormData === "function") {
    const body = new FormData();
    for (const [key, value] of entries) {
      if (value === undefined) continue;
      const values = Array.isArray(value) ? value : [value];
      for (const item of values) {
        body.append(key, item instanceof Blob ? item : String(item));
      }
    }
    return body;
  }
  const params = new URLSearchParams();
  for (const [key, value] of entries) {
    if (value === undefined) continue;
    const values = Array.isArray(value) ? value : [value];
    for (const item of values) params.append(key, String(item));
  }
  headers.set("Content-Type", "application/x-www-form-urlencoded");
  return params;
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

  constructor(config: DaniWebClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  private async authHeader(): Promise<string | undefined> {
    const token = this.config.token;
    if (!token) return undefined;
    const value = typeof token === "function" ? await token() : token;
    return value.length > 0 ? `Bearer ${value}` : undefined;
  }

  private buildUrl(endpoint: EndpointSpec, options: RequestOptions): string {
    const origin = new URL(this.baseUrl);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const resolved = endpoint.path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = options.pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathValue(value);
    });
    const url = new URL(`${this.baseUrl}${resolved}${buildQuery(options.query)}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url.toString();
  }

  /** Execute a single OpenAPI operation with retry, timeout and JSON handling. */
  async request<T>(endpoint: EndpointSpec, options: RequestOptions = {}): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 50;
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs ?? 15_000;
    const url = this.buildUrl(endpoint, options);

    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers();
      headers.set("Accept", "application/json");
      for (const [key, value] of Object.entries(this.config.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const auth = await this.authHeader();
      if (auth) headers.set("Authorization", sanitizeHeaderValue(auth));

      let payload: BodyInit | undefined;
      if (options.form !== undefined) {
        payload = buildFormBody(options.form, headers);
      } else if (options.body !== undefined) {
        payload = JSON.stringify(options.body);
        headers.set("Content-Type", "application/json");
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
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
        const message = extractErrorMessage(parsed) ?? `HTTP ${response.status}`;
        throw new ApiError(message, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status) && error.status < 500) {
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

  /** Fetch all Daniapps that are currently in production mode. */
  getApps(query?: QueryParams, options?: RequestOptions): Promise<Envelope<readonly App[]>> {
    return this.request<Envelope<readonly App[]>>(ENDPOINTS.apps, { ...options, query });
  }

  /** Fetch an array of Daniapps by ID. */
  getAppsById(id: PathValue, options?: RequestOptions): Promise<Envelope<readonly App[]>> {
    return this.request<Envelope<readonly App[]>>(ENDPOINTS.appsShow, {
      ...options,
      pathParams: { ID: id },
    });
  }

  /** Fetch all audience segments that comprise the access token's bubble. */
  getAudiences(query?: QueryParams, options?: RequestOptions): Promise<Envelope<readonly Bubble[]>> {
    return this.request<Envelope<readonly Bubble[]>>(ENDPOINTS.audiences, { ...options, query });
  }

  /** Fetch an array of audience segments by ID. */
  getAudiencesById(id: PathValue, options?: RequestOptions): Promise<Envelope<readonly Bubble[]>> {
    return this.request<Envelope<readonly Bubble[]>>(ENDPOINTS.audiencesShow, {
      ...options,
      pathParams: { ID: id },
    });
  }

  /** Create a membership record for the OAuth'ed end-user. */
  postAudiencesMemberships(id: PathValue, options?: RequestOptions): Promise<Envelope<unknown>> {
    return this.request<Envelope<unknown>>(ENDPOINTS.audiencesMembershipsCreate, {
      ...options,
      pathParams: { ID: id },
    });
  }

  /** Retrieve names and locations beginning with a query string. */
  getAutocompletes(query?: QueryParams, options?: RequestOptions): Promise<Envelope<unknown>> {
    return this.request<Envelope<unknown>>(ENDPOINTS.autocompletes, { ...options, query });
  }

  /** Paginated report of messages contributed by conversation and date. */
  postConversationsSchedules(form?: FormFields, options?: RequestOptions): Promise<Envelope<readonly ConversationSchedule[]>> {
    return this.request<Envelope<readonly ConversationSchedule[]>>(ENDPOINTS.conversationsSchedules, {
      ...options,
      form,
    });
  }

  /** Search messages authored within the current bubble. */
  postConversationsSearches(form: FormFields, options?: RequestOptions): Promise<Envelope<readonly Scored<Message>[]>> {
    return this.request<Envelope<readonly Scored<Message>[]>>(ENDPOINTS.conversationsSearches, { ...options, form });
  }

  /** Retrieve conversations you participate in with their relationship status. */
  getConversationsStatuses(query?: QueryParams, options?: RequestOptions): Promise<Envelope<readonly unknown[]>> {
    return this.request<Envelope<readonly unknown[]>>(ENDPOINTS.conversationsStatuses, { ...options, query });
  }

  /** Fetch an array of conversations by ID. */
  getConversationsById(id: PathValue, options?: RequestOptions): Promise<Envelope<readonly Conversation[]>> {
    return this.request<Envelope<readonly Conversation[]>>(ENDPOINTS.conversationsShow, {
      ...options,
      pathParams: { ID: id },
    });
  }

  /** Retrieve the last messages in a conversation. */
  getConversationsMessages(
    id: PathValue,
    query?: QueryParams,
    options?: RequestOptions,
  ): Promise<Envelope<readonly Message[]>> {
    return this.request<Envelope<readonly Message[]>>(ENDPOINTS.conversationsMessages, {
      ...options,
      pathParams: { ID: id },
      query,
    });
  }

  /** Post a message to a conversation. */
  postConversationsMessages(id: PathValue, form: FormFields, options?: RequestOptions): Promise<Envelope<Message>> {
    return this.request<Envelope<Message>>(ENDPOINTS.conversationsMessagesCreate, {
      ...options,
      pathParams: { ID: id },
      form,
    });
  }

  /** Paginated report of messages contributed by conversation and date, for specific conversations. */
  postConversationsIdSchedules(
    id: PathValue,
    form?: FormFields,
    options?: RequestOptions,
  ): Promise<Envelope<readonly ConversationSchedule[]>> {
    return this.request<Envelope<readonly ConversationSchedule[]>>(ENDPOINTS.conversationsIdSchedules, {
      ...options,
      pathParams: { ID: id },
      form,
    });
  }

  /** Search messages authored within specified conversations. */
  postConversationsIdSearches(
    id: PathValue,
    form: FormFields,
    options?: RequestOptions,
  ): Promise<Envelope<readonly Scored<Message>[]>> {
    return this.request<Envelope<readonly Scored<Message>[]>>(ENDPOINTS.conversationsIdSearches, {
      ...options,
      pathParams: { ID: id },
      form,
    });
  }

  /** Status information about one or more conversations. */
  getConversationsIdStatuses(id: PathValue, options?: RequestOptions): Promise<Envelope<readonly unknown[]>> {
    return this.request<Envelope<readonly unknown[]>>(ENDPOINTS.conversationsIdStatuses, {
      ...options,
      pathParams: { ID: id },
    });
  }

  /** Archive or unarchive a conversation. */
  patchConversationsIdStatuses(id: PathValue, form: FormFields, options?: RequestOptions): Promise<Envelope<Conversation>> {
    return this.request<Envelope<Conversation>>(ENDPOINTS.conversationsIdStatusesUpdate, {
      ...options,
      pathParams: { ID: id },
      form,
    });
  }

  /** Fetch an array of groups. */
  getGroups(query?: QueryParams, options?: RequestOptions): Promise<Envelope<readonly Group[]>> {
    return this.request<Envelope<readonly Group[]>>(ENDPOINTS.groups, { ...options, query });
  }

  /** Create a new group. */
  postGroups(form: FormFields, options?: RequestOptions): Promise<Envelope<Group>> {
    return this.request<Envelope<Group>>(ENDPOINTS.groupsCreate, { ...options, form });
  }

  /** Filter group messages by arbitrary metadata criteria. */
  postGroupsMessagesMetadataFilters(
    form?: FormFields,
    options?: RequestOptions,
  ): Promise<Envelope<readonly MetadataMatch<GroupMessage>[]>> {
    return this.request<Envelope<readonly MetadataMatch<GroupMessage>[]>>(
      ENDPOINTS.groupsMessagesMetadataFilters,
      { ...options, form },
    );
  }

  /** Delete an array of group messages. */
  deleteGroupsMessages(id: PathValue, options?: RequestOptions): Promise<Envelope<readonly GroupMessage[]>> {
    return this.request<Envelope<readonly GroupMessage[]>>(ENDPOINTS.groupsMessagesDelete, {
      ...options,
      pathParams: { ID: id },
    });
  }

  /** Fetch an array of group messages. */
  getGroupsMessages(id: PathValue, options?: RequestOptions): Promise<Envelope<readonly GroupMessage[]>> {
    return this.request<Envelope<readonly GroupMessage[]>>(ENDPOINTS.groupsMessages, {
      ...options,
      pathParams: { ID: id },
    });
  }

  /** Retrieve metadata attached to a group message. */
  getGroupsMessagesMetadata(
    id: PathValue,
    query?: QueryParams,
    options?: RequestOptions,
  ): Promise<Envelope<readonly MetadataRecord[]>> {
    return this.request<Envelope<readonly MetadataRecord[]>>(ENDPOINTS.groupsMessagesMetadata, {
      ...options,
      pathParams: { ID: id },
      query,
    });
  }

  /** Attach metadata key/value pairs to a group message. */
  postGroupsMessagesMetadata(
    id: PathValue,
    form?: FormFields,
    options?: RequestOptions,
  ): Promise<Envelope<Record<string, readonly string[]>>> {
    return this.request<Envelope<Record<string, readonly string[]>>>(ENDPOINTS.groupsMessagesMetadataCreate, {
      ...options,
      pathParams: { ID: id },
      form,
    });
  }

  /** Retrieve metadata attached to a group message, grouped by key. */
  getGroupsMessagesMetadataCollections(
    id: PathValue,
    options?: RequestOptions,
  ): Promise<Envelope<Record<string, readonly string[]>>> {
    return this.request<Envelope<Record<string, readonly string[]>>>(ENDPOINTS.groupsMessagesMetadataCollections, {
      ...options,
      pathParams: { ID: id },
    });
  }

  /** Paginated report of messages contributed by group and date. */
  postGroupsSchedules(form?: FormFields, options?: RequestOptions): Promise<Envelope<readonly GroupSchedule[]>> {
    return this.request<Envelope<readonly GroupSchedule[]>>(ENDPOINTS.groupsSchedules, { ...options, form });
  }

  /** Retrieve groups with your current relationship status. */
  getGroupsStatuses(query?: QueryParams, options?: RequestOptions): Promise<Envelope<readonly unknown[]>> {
    return this.request<Envelope<readonly unknown[]>>(ENDPOINTS.groupsStatuses, { ...options, query });
  }

  /** Fetch an array of groups by ID. */
  getGroupsById(id: PathValue, options?: RequestOptions): Promise<Envelope<readonly Group[]>> {
    return this.request<Envelope<readonly Group[]>>(ENDPOINTS.groupsShow, { ...options, pathParams: { ID: id } });
  }

  /** Modify a group you created. */
  patchGroupsById(id: PathValue, form?: FormFields, options?: RequestOptions): Promise<Envelope<Group>> {
    return this.request<Envelope<Group>>(ENDPOINTS.groupsUpdate, {
      ...options,
      pathParams: { ID: id },
      form,
    });
  }

  /** Leave a group you are a member of. */
  deleteGroupsMemberships(id: PathValue, options?: RequestOptions): Promise<Envelope<unknown>> {
    return this.request<Envelope<unknown>>(ENDPOINTS.groupsMembershipsDelete, {
      ...options,
      pathParams: { ID: id },
    });
  }

  /** Fetch users who are members of specific groups. */
  getGroupsMemberships(id: PathValue, query?: QueryParams, options?: RequestOptions): Promise<Envelope<readonly unknown[]>> {
    return this.request<Envelope<readonly unknown[]>>(ENDPOINTS.groupsMemberships, {
      ...options,
      pathParams: { ID: id },
      query,
    });
  }

  /** Promote or demote a member's privileges within a group. */
  patchGroupsMemberships(id: PathValue, form: FormFields, options?: RequestOptions): Promise<Envelope<readonly unknown[]>> {
    return this.request<Envelope<readonly unknown[]>>(ENDPOINTS.groupsMembershipsUpdate, {
      ...options,
      pathParams: { ID: id },
      form,
    });
  }

  /** Join a group, or join other users into a group you created. */
  postGroupsMemberships(id: PathValue, form?: FormFields, options?: RequestOptions): Promise<Envelope<unknown>> {
    return this.request<Envelope<unknown>>(ENDPOINTS.groupsMembershipsCreate, {
      ...options,
      pathParams: { ID: id },
      form,
    });
  }

  /** Retrieve the last messages in a group. */
  getGroupsIdMessages(id: PathValue, query?: QueryParams, options?: RequestOptions): Promise<Envelope<readonly GroupMessage[]>> {
    return this.request<Envelope<readonly GroupMessage[]>>(ENDPOINTS.groupsIdMessages, {
      ...options,
      pathParams: { ID: id },
      query,
    });
  }

  /** Post a message to a group. */
  postGroupsIdMessages(id: PathValue, form: FormFields, options?: RequestOptions): Promise<Envelope<readonly GroupMessage[]>> {
    return this.request<Envelope<readonly GroupMessage[]>>(ENDPOINTS.groupsIdMessagesCreate, {
      ...options,
      pathParams: { ID: id },
      form,
    });
  }

  /** Paginated report of group messages for specific groups. */
  postGroupsIdSchedules(id: PathValue, form?: FormFields, options?: RequestOptions): Promise<Envelope<readonly GroupSchedule[]>> {
    return this.request<Envelope<readonly GroupSchedule[]>>(ENDPOINTS.groupsIdSchedules, {
      ...options,
      pathParams: { ID: id },
      form,
    });
  }

  /** Status information about one or more groups. */
  getGroupsIdStatuses(id: PathValue, options?: RequestOptions): Promise<Envelope<readonly unknown[]>> {
    return this.request<Envelope<readonly unknown[]>>(ENDPOINTS.groupsIdStatuses, {
      ...options,
      pathParams: { ID: id },
    });
  }

  /** Fetch the list of industries. */
  getIndustries(options?: RequestOptions): Promise<Envelope<readonly string[]>> {
    return this.request<Envelope<readonly string[]>>(ENDPOINTS.industries, options);
  }

  /** Parse raw markdown into its rendered form. */
  postMarkdown(form: FormFields, options?: RequestOptions): Promise<Envelope<{ parsed?: string; raw?: string }>> {
    return this.request<Envelope<{ parsed?: string; raw?: string }>>(ENDPOINTS.markdown, { ...options, form });
  }

  /** Fetch the supported emoticon mapping. */
  getMarkdownEmoticons(options?: RequestOptions): Promise<Envelope<readonly unknown[]>> {
    return this.request<Envelope<readonly unknown[]>>(ENDPOINTS.markdownEmoticons, options);
  }

  /** Filter messages by arbitrary metadata criteria. */
  postMessagesMetadataFilters(
    form?: FormFields,
    options?: RequestOptions,
  ): Promise<Envelope<readonly MetadataMatch<Message>[]>> {
    return this.request<Envelope<readonly MetadataMatch<Message>[]>>(ENDPOINTS.messagesMetadataFilters, {
      ...options,
      form,
    });
  }

  /** Fetch an array of messages by ID. */
  getMessages(id: PathValue, options?: RequestOptions): Promise<Envelope<readonly Message[]>> {
    return this.request<Envelope<readonly Message[]>>(ENDPOINTS.messages, { ...options, pathParams: { ID: id } });
  }

  /** Retrieve metadata attached to a message. */
  getMessagesMetadata(
    id: PathValue,
    query?: QueryParams,
    options?: RequestOptions,
  ): Promise<Envelope<readonly MetadataRecord[]>> {
    return this.request<Envelope<readonly MetadataRecord[]>>(ENDPOINTS.messagesMetadata, {
      ...options,
      pathParams: { ID: id },
      query,
    });
  }

  /** Attach metadata key/value pairs to a message. */
  postMessagesMetadata(
    id: PathValue,
    form?: FormFields,
    options?: RequestOptions,
  ): Promise<Envelope<Record<string, readonly string[]>>> {
    return this.request<Envelope<Record<string, readonly string[]>>>(ENDPOINTS.messagesMetadataCreate, {
      ...options,
      pathParams: { ID: id },
      form,
    });
  }

  /** Retrieve metadata attached to a message, grouped by key. */
  getMessagesMetadataCollections(
    id: PathValue,
    options?: RequestOptions,
  ): Promise<Envelope<Record<string, readonly string[]>>> {
    return this.request<Envelope<Record<string, readonly string[]>>>(ENDPOINTS.messagesMetadataCollections, {
      ...options,
      pathParams: { ID: id },
    });
  }

  /** Add a position to the OAuth'ed end user's CV. */
  postPositions(form: FormFields, options?: RequestOptions): Promise<Envelope<Position>> {
    return this.request<Envelope<Position>>(ENDPOINTS.positionsCreate, { ...options, form });
  }

  /** Remove an item from the OAuth'ed end user's CV. */
  deletePositions(id: PathValue, options?: RequestOptions): Promise<Envelope<unknown>> {
    return this.request<Envelope<unknown>>(ENDPOINTS.positionsDelete, { ...options, pathParams: { ID: id } });
  }

  /** Update an existing position on the OAuth'ed end user's CV. */
  patchPositions(id: PathValue, form: FormFields, options?: RequestOptions): Promise<Envelope<Position>> {
    return this.request<Envelope<Position>>(ENDPOINTS.positionsUpdate, {
      ...options,
      pathParams: { ID: id },
      form,
    });
  }

  /** Fetch users you have been matched with, connected with, skipped or muted. */
  getUsers(query?: QueryParams, options?: RequestOptions): Promise<Envelope<readonly User[]>> {
    return this.request<Envelope<readonly User[]>>(ENDPOINTS.users, { ...options, query });
  }

  /** Invite users into your current bubble by email or CSV upload. */
  postUsersInvites(form?: FormFields, options?: RequestOptions): Promise<Envelope<unknown>> {
    return this.request<Envelope<unknown>>(ENDPOINTS.usersInvites, { ...options, form });
  }

  /** Filter users by arbitrary metadata criteria. */
  postUsersMetadataFilters(
    form?: FormFields,
    options?: RequestOptions,
  ): Promise<Envelope<readonly MetadataMatch<User>[]>> {
    return this.request<Envelope<readonly MetadataMatch<User>[]>>(ENDPOINTS.usersMetadataFilters, {
      ...options,
      form,
    });
  }

  /** Fetch users geographically close to a set of coordinates. */
  getUsersNearby(query?: QueryParams, options?: RequestOptions): Promise<Envelope<readonly unknown[]>> {
    return this.request<Envelope<readonly unknown[]>>(ENDPOINTS.usersNearby, { ...options, query });
  }

  /** Weighted search across user profile, CV and metadata fields. */
  postUsersSearches(form?: FormFields, options?: RequestOptions): Promise<Envelope<readonly Scored<User>[]>> {
    return this.request<Envelope<readonly Scored<User>[]>>(ENDPOINTS.usersSearches, { ...options, form });
  }

  /** Fetch an array of users by ID. */
  getUsersById(id: PathValue, options?: RequestOptions): Promise<Envelope<readonly User[]>> {
    return this.request<Envelope<readonly User[]>>(ENDPOINTS.usersShow, { ...options, pathParams: { ID: id } });
  }

  /** Retrieve groups created by a specific user. */
  getUsersGroups(id: PathValue, options?: RequestOptions): Promise<Envelope<readonly Group[]>> {
    return this.request<Envelope<readonly Group[]>>(ENDPOINTS.usersGroups, { ...options, pathParams: { ID: id } });
  }

  /** Paginated transcript of group messages authored by a user. */
  getUsersGroupsMessages(id: PathValue, query?: QueryParams, options?: RequestOptions): Promise<Envelope<readonly GroupMessage[]>> {
    return this.request<Envelope<readonly GroupMessage[]>>(ENDPOINTS.usersGroupsMessages, {
      ...options,
      pathParams: { ID: id },
      query,
    });
  }

  /** Initiate a conversation with a user by sending an introductory message. */
  postUsersMessages(id: PathValue, form?: FormFields, options?: RequestOptions): Promise<Envelope<Message>> {
    return this.request<Envelope<Message>>(ENDPOINTS.usersMessagesCreate, {
      ...options,
      pathParams: { ID: id },
      form,
    });
  }

  /** Retrieve metadata attached to a user. */
  getUsersMetadata(
    id: PathValue,
    query?: QueryParams,
    options?: RequestOptions,
  ): Promise<Envelope<readonly MetadataRecord[]>> {
    return this.request<Envelope<readonly MetadataRecord[]>>(ENDPOINTS.usersMetadata, {
      ...options,
      pathParams: { ID: id },
      query,
    });
  }

  /** Attach metadata key/value pairs to a user. */
  postUsersMetadata(
    id: PathValue,
    form?: FormFields,
    options?: RequestOptions,
  ): Promise<Envelope<Record<string, readonly string[]>>> {
    return this.request<Envelope<Record<string, readonly string[]>>>(ENDPOINTS.usersMetadataCreate, {
      ...options,
      pathParams: { ID: id },
      form,
    });
  }

  /** Retrieve metadata attached to a user, grouped by key. */
  getUsersMetadataCollections(
    id: PathValue,
    options?: RequestOptions,
  ): Promise<Envelope<Record<string, readonly string[]>>> {
    return this.request<Envelope<Record<string, readonly string[]>>>(ENDPOINTS.usersMetadataCollections, {
      ...options,
      pathParams: { ID: id },
    });
  }

  /** Retrieve the CV of a user. */
  getUsersPositions(id: PathValue, query?: QueryParams, options?: RequestOptions): Promise<Envelope<readonly Position[]>> {
    return this.request<Envelope<readonly Position[]>>(ENDPOINTS.usersPositions, {
      ...options,
      pathParams: { ID: id },
      query,
    });
  }

  /** Determine your match relationship with one or more users. */
  getUsersSynergies(id: PathValue, options?: RequestOptions): Promise<Envelope<readonly unknown[]>> {
    return this.request<Envelope<readonly unknown[]>>(ENDPOINTS.usersSynergies, {
      ...options,
      pathParams: { ID: id },
    });
  }

  /** Skip, mute or unmute a user you have been matched with. */
  patchUsersSynergies(id: PathValue, form?: FormFields, options?: RequestOptions): Promise<Envelope<unknown>> {
    return this.request<Envelope<unknown>>(ENDPOINTS.usersSynergiesUpdate, {
      ...options,
      pathParams: { ID: id },
      form,
    });
  }

  /** Retrieve the currently OAuth'ed end-user. */
  getUsersMe(options?: RequestOptions): Promise<Envelope<Me>> {
    return this.request<Envelope<Me>>(ENDPOINTS.usersMe, options);
  }

  /** Update the OAuth'ed end user's account profile. */
  patchUsersMe(form?: FormFields, options?: RequestOptions): Promise<Envelope<Me>> {
    return this.request<Envelope<Me>>(ENDPOINTS.usersMeUpdate, { ...options, form });
  }

  /** Fetch a listing of all webhooks owned by the current user/bubble combination. */
  getWebhooks(options?: RequestOptions): Promise<Envelope<readonly Webhook[]>> {
    return this.request<Envelope<readonly Webhook[]>>(ENDPOINTS.webhooks, options);
  }

  /** Register a new webhook. */
  postWebhooks(form: FormFields, options?: RequestOptions): Promise<Envelope<Webhook>> {
    return this.request<Envelope<Webhook>>(ENDPOINTS.webhooksCreate, { ...options, form });
  }

  /** Delete a webhook. */
  deleteWebhooks(id: PathValue, options?: RequestOptions): Promise<Envelope<unknown>> {
    return this.request<Envelope<unknown>>(ENDPOINTS.webhooksDelete, { ...options, pathParams: { ID: id } });
  }
}

/** Create a {@link DaniWebClient}. */
export function createClient(config: DaniWebClientConfig = {}): DaniWebClient {
  return new DaniWebClient(config);
}
