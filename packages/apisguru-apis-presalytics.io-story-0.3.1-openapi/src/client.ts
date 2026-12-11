/**
 * Zero-dependency TypeScript SDK for the Presalytics Story API
 * (`apisguru-apis-presalytics.io-story-0.3.1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData` and
 * `AbortController`. No runtime npm dependencies.
 */

import {
  assertPayloadSize,
  assertSafeBaseUrl,
  assertSafeJson,
  assertSafeKey,
  redactSecrets,
  safePathSegment,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/", operationId: "story_get" },
  { method: "POST", path: "/", operationId: "story_post" },
  { method: "POST", path: "/cache", operationId: "cache_post" },
  { method: "GET", path: "/cache/{nonce}", operationId: "cache_nonce_get" },
  { method: "POST", path: "/collaborators", operationId: "collaborators_post" },
  { method: "GET", path: "/environment/", operationId: "get_environment" },
  { method: "POST", path: "/file", operationId: "story_post_file" },
  { method: "POST", path: "/file/json", operationId: "story_post_file_json" },
  { method: "GET", path: "/no_tags_spec", operationId: "spec_no_tags" },
  {
    method: "GET",
    path: "/outline-schema/{schema_version}/story-outline.json",
    operationId: "story_outline_schema",
  },
  { method: "GET", path: "/permission_types", operationId: "story_permission_types_get" },
  { method: "DELETE", path: "/sessions/{session_id}", operationId: "session_id_delete" },
  { method: "GET", path: "/sessions/{session_id}", operationId: "session_id_get" },
  { method: "GET", path: "/sessions/{session_id}/views", operationId: "sessions_id_views_get" },
  { method: "POST", path: "/sessions/{session_id}/views", operationId: "sessions_id_views_post" },
  { method: "DELETE", path: "/views/{view_id}", operationId: "views_id_delete" },
  { method: "GET", path: "/views/{view_id}", operationId: "views_id_get" },
  { method: "DELETE", path: "/{id}", operationId: "story_id_delete" },
  { method: "GET", path: "/{id}", operationId: "story_id_get" },
  { method: "PUT", path: "/{id}", operationId: "story_id_put" },
  { method: "GET", path: "/{id}/analytics", operationId: "story_id_analytics" },
  { method: "GET", path: "/{id}/collaborators", operationId: "story_id_collaborators_get" },
  { method: "POST", path: "/{id}/collaborators", operationId: "story_id_collaborators_post" },
  {
    method: "GET",
    path: "/{id}/collaborators/authorize/{story_collaborator_userid}/{permissiontype}",
    operationId: "story_id_collaborators_userid_permissiontype_get",
  },
  {
    method: "POST",
    path: "/{id}/collaborators/inactive",
    operationId: "story_id_collaborators_inactive_post",
  },
  {
    method: "DELETE",
    path: "/{id}/collaborators/{story_collaborator_userid}",
    operationId: "story_id_collaborators_userid_delete",
  },
  {
    method: "GET",
    path: "/{id}/collaborators/{story_collaborator_userid}",
    operationId: "story_id_collaborators_userid_get",
  },
  {
    method: "PUT",
    path: "/{id}/collaborators/{story_collaborator_userid}",
    operationId: "story_id_collaborators_userid_put",
  },
  { method: "GET", path: "/{id}/events", operationId: "story_id_events_get" },
  { method: "POST", path: "/{id}/events", operationId: "story_id_events_post" },
  { method: "POST", path: "/{id}/file", operationId: "story_id_file_post" },
  {
    method: "DELETE",
    path: "/{id}/file/{ooxml_automation_id}",
    operationId: "story_id_file_ooxmlautomationid_delete",
  },
  {
    method: "GET",
    path: "/{id}/file/{ooxml_automation_id}",
    operationId: "story_id_file_ooxmlautomationid_get",
  },
  { method: "GET", path: "/{id}/messages", operationId: "story_id_messages_get" },
  { method: "POST", path: "/{id}/messages", operationId: "story_id_messages_post" },
  { method: "GET", path: "/{id}/outline", operationId: "story_id_outline_get" },
  { method: "POST", path: "/{id}/outline", operationId: "story_id_outline_post" },
  { method: "GET", path: "/{id}/public/", operationId: "story_id_public" },
  { method: "GET", path: "/{id}/reveal", operationId: "story_id_reveal" },
  { method: "GET", path: "/{id}/sessions", operationId: "story_id_sessions_get" },
  { method: "POST", path: "/{id}/sessions", operationId: "story_id_session_post" },
  { method: "GET", path: "/{id}/status", operationId: "story_id_status_get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON primitive. */
export type JsonPrimitive = string | number | boolean | null;

/** Any JSON value. */
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object payload. */
export interface JsonObject {
  [key: string]: JsonValue;
}

/** Error response model returned by the API (`problem_detail`). */
export interface ProblemDetail {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
}

/** Base model shared by most resources. */
export interface BaseModel {
  id?: string;
  created_at?: string | null;
  created_by?: string | null;
  updated_at?: string | null;
  updated_by?: string | null;
}

/** A permission type that can be applied to a story collaborator. */
export interface PermissionType extends BaseModel {
  name?: string;
  can_view?: boolean;
  can_edit?: boolean;
  can_delete?: boolean;
  can_add_collaborators?: boolean;
}

/** Description of a user that can collaborate on a story. */
export interface StoryCollaborator extends BaseModel {
  active?: boolean | null;
  email?: string;
  lead_id?: number | null;
  name?: string;
  permission_type?: PermissionType | null;
  permission_type_id?: string;
  story_id?: string;
  user_id?: string;
}

/** A page view within a session. */
export interface View extends BaseModel {
  active_msecs?: number;
  additional?: string;
  end_time?: string;
  page_number?: number;
  session_id?: string;
  start_time?: string;
  total_msecs?: number;
}

/** A user session with an open story. */
export interface Session extends BaseModel {
  collaborator?: StoryCollaborator;
  collaborator_id?: string;
  host?: string;
  outline_revision?: number;
  views?: View[];
}

/** A revision of a story outline. */
export interface StoryOutlineHistory extends BaseModel {
  collaborator_user_id?: string;
  outline?: string;
  revision_number?: number;
  story_id?: string;
}

/** A reference to an Ooxml Automation document. */
export interface OoxmlDocument extends BaseModel {
  delete_target_on_story_delete?: boolean;
  ooxml_automation_id?: string;
  story_id?: string;
}

/** Model for story objects. */
export interface Story extends BaseModel {
  title?: string | null;
  outline?: string | null;
  is_public?: boolean | null;
  revision?: number | null;
  collaborators?: StoryCollaborator[] | null;
  ooxml_documents?: OoxmlDocument[] | null;
  outline_history?: StoryOutlineHistory[] | null;
}

/** An event available to users of a story. */
export interface Event extends BaseModel {
  attributes?: string;
  chat_prompt?: string;
  conversation_id?: string;
  dom_selectors?: string;
  is_chat_hidden?: boolean;
  is_notify_enabled?: boolean;
  name?: string;
}

/** A conversation message. */
export interface Message {
  id?: string;
  body?: string;
  remote?: boolean;
  timestamp?: string;
  userId?: string;
  userName?: string;
}

/** Status response returned for 202 responses. */
export interface Status {
  status?: string;
}

/** A Base64 encoded file object. */
export interface FileUpload {
  content_length?: number;
  file?: string;
  file_name?: string;
  mimetype?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server URL (`https://api.presalytics.io/story`). */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header. */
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

/** Query flags shared by many list operations. */
export interface RelationshipQuery {
  include_relationships?: boolean;
}

/** Query flags controlling outline inclusion. */
export interface OutlineQuery {
  include_outline?: boolean;
}

/** Query flags for `GET /{id}`. */
export interface GetStoryQuery extends RelationshipQuery, OutlineQuery {
  full?: boolean;
  refresh_cache?: boolean;
}

/** Options for uploading a file to an existing story. */
export interface StoryFileUploadOptions extends OutlineQuery {
  replace_existing?: boolean;
  obsolete_id?: string;
}

/** Request body for `POST /sessions/{session_id}/views`. */
export interface CreateViewRequest {
  pageNumber: number;
  startTime: string;
  endTime: string;
  activeMSecs?: number;
  additional?: string;
}

/** Request body for `POST /{id}/sessions`. */
export interface CreateSessionRequest {
  collaboratorUserId?: string;
  host?: string;
}

/** Request body for `POST /collaborators`. */
export interface CollaboratorBulkUpdateRequest {
  active?: boolean;
  lead_id?: number;
  user_id?: string;
}

/** Request body for `POST /{id}/collaborators/inactive`. */
export interface ModifyInactiveCollaborator {
  action?: string;
  lead_id?: number;
  user_id?: string;
}

/** Request body for `POST /{id}/collaborators`. */
export interface AddNewCollaboratorRequest {
  collaborator_type?: string;
  user_email?: string;
  user_id?: string;
}

/** Request body for `POST /cache`. */
export interface CachePostRequest {
  current_user_id?: string;
  nonce?: string;
  subdocument?: string;
}

/** Request body for `POST /{id}/events`. */
export interface ManageEvent {
  action: "create" | "fire" | "change" | "delete";
  action_params?: JsonObject;
  name?: string | null;
}

/** Path parameters for operations scoped to a story id. */
export interface StoryIdParams {
  id: string;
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

const DEFAULT_BASE_URL = "https://api.presalytics.io/story";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

type ResponseKind = "auto" | "text" | "blob";

interface RequestSpec {
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  form?: FormData;
  contentType?: string;
  responseKind?: ResponseKind;
}

/**
 * Typed client for the Presalytics Story API.
 *
 * Untrusted input is validated before use: base URLs cannot be overridden to
 * another origin, path parameters cannot traverse, JSON bodies cannot pollute
 * prototypes or nest without bound, headers cannot be split, and the bearer
 * token is redacted from every surfaced error.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.STORY_TOKEN });
 * const stories = await client.getStories();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = assertSafeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: Record<string, string> = {}, query: Record<string, QueryValue> = {}): URL {
    if (/\.\.|%2e|%2f|%5c|[\r\n\u0000]/i.test(path)) {
      throw new Error("Invalid endpoint path");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return safePathSegment(value);
    });
    const suffix = resolved === "/" ? "" : resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${suffix}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      assertSafeKey(key);
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (CONTROL_CHARACTERS.test(text)) {
          throw new Error("Invalid query value");
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Redact the bearer token from a message before it leaves the client. */
  private redact(message: string): string {
    return redactSecrets(message, [this.token]);
  }

  /** Serialize a JSON body after rejecting unsafe keys and unbounded depth. */
  private serializeBody(body: unknown): string {
    assertSafeJson(body);
    const serialized = JSON.stringify(body);
    assertPayloadSize(serialized);
    return serialized;
  }

  // ---------------------------------------------------------------- Story ---

  /** `GET /` — list of stories for the authenticated user. */
  async getStories(query: RelationshipQuery & OutlineQuery = {}, options: RequestOptions = {}): Promise<Story[]> {
    return this.request<Story[]>("GET", "/", { query: { ...query } }, options);
  }

  /** `POST /` — upload a new story from an outline object. */
  async createStory(outline: JsonObject, query: OutlineQuery = {}, options: RequestOptions = {}): Promise<Story> {
    return this.request<Story>("POST", "/", { query: { ...query }, body: outline }, options);
  }

  /** `GET /{id}` — story metadata including the outline. */
  async getStory(id: string, query: GetStoryQuery = {}, options: RequestOptions = {}): Promise<Story> {
    return this.request<Story>("GET", "/{id}", { pathParams: { id }, query: { ...query } }, options);
  }

  /** `PUT /{id}` — update story metadata and outline. */
  async updateStory(id: string, story: Story, query: OutlineQuery = {}, options: RequestOptions = {}): Promise<Story> {
    return this.request<Story>("PUT", "/{id}", { pathParams: { id }, query: { ...query }, body: story }, options);
  }

  /** `DELETE /{id}` — remove a story and its dependent data. */
  async deleteStory(id: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/{id}", { pathParams: { id } }, options);
  }

  /** `GET /{id}/analytics` — html document with session and event metrics. */
  async getStoryAnalytics(id: string, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/{id}/analytics", { pathParams: { id }, responseKind: "text" }, options);
  }

  /** `GET /{id}/public/` — public reveal.js document for a public story. */
  async getPublicStory(id: string, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/{id}/public/", { pathParams: { id }, responseKind: "text" }, options);
  }

  /** `GET /{id}/reveal` — reveal.js document for a story. */
  async getStoryReveal(id: string, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/{id}/reveal", { pathParams: { id }, responseKind: "text" }, options);
  }

  /** `GET /{id}/status` — background processing status of a story. */
  async getStoryStatus(id: string, options: RequestOptions = {}): Promise<Status | undefined> {
    return this.request<Status | undefined>("GET", "/{id}/status", { pathParams: { id } }, options);
  }

  /** `GET /{id}/outline` — stringified story outline. */
  async getStoryOutline(id: string, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/{id}/outline", { pathParams: { id }, responseKind: "text" }, options);
  }

  /** `POST /{id}/outline` — replace the story outline. */
  async postStoryOutline(id: string, outline: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/{id}/outline", { pathParams: { id }, body: outline }, options);
  }

  /** `POST /file` — upload a new story from an Open Office Xml file. */
  async uploadStoryFile(file: Blob, query: OutlineQuery = {}, options: RequestOptions = {}): Promise<Story> {
    const form = new FormData();
    form.append("file", file);
    return this.request<Story>("POST", "/file", { query: { ...query }, form }, options);
  }

  /** `POST /file/json` — upload a new story from a base64 encoded file. */
  async uploadStoryFileJson(upload: FileUpload, query: OutlineQuery = {}, options: RequestOptions = {}): Promise<Story> {
    return this.request<Story>("POST", "/file/json", { query: { ...query }, body: upload }, options);
  }

  /** `POST /{id}/file` — upload a file to an existing story. */
  async uploadStoryFileToStory(
    id: string,
    file: Blob,
    query: StoryFileUploadOptions = {},
    options: RequestOptions = {}
  ): Promise<Story> {
    const form = new FormData();
    form.append("file", file);
    return this.request<Story>("POST", "/{id}/file", { pathParams: { id }, query: { ...query }, form }, options);
  }

  /** `GET /{id}/file/{ooxml_automation_id}` — download the updated story file. */
  async downloadStoryFile(id: string, ooxmlAutomationId: string, options: RequestOptions = {}): Promise<Blob> {
    return this.request<Blob>(
      "GET",
      "/{id}/file/{ooxml_automation_id}",
      { pathParams: { id, ooxml_automation_id: ooxmlAutomationId }, responseKind: "blob" },
      options
    );
  }

  /** `DELETE /{id}/file/{ooxml_automation_id}` — delete a story subdocument. */
  async deleteStorySubdocument(id: string, ooxmlAutomationId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/{id}/file/{ooxml_automation_id}",
      { pathParams: { id, ooxml_automation_id: ooxmlAutomationId } },
      options
    );
  }

  // ------------------------------------------------------------- Sessions ---

  /** `GET /{id}/sessions` — sessions associated with a story. */
  async getStorySessions(id: string, query: RelationshipQuery = {}, options: RequestOptions = {}): Promise<Session[]> {
    return this.request<Session[]>("GET", "/{id}/sessions", { pathParams: { id }, query: { ...query } }, options);
  }

  /** `POST /{id}/sessions` — create a new session. */
  async createStorySession(id: string, body: CreateSessionRequest, options: RequestOptions = {}): Promise<Session> {
    return this.request<Session>("POST", "/{id}/sessions", { pathParams: { id }, body }, options);
  }

  /** `GET /sessions/{session_id}` — session metadata. */
  async getSession(sessionId: string, query: RelationshipQuery = {}, options: RequestOptions = {}): Promise<Session> {
    return this.request<Session>(
      "GET",
      "/sessions/{session_id}",
      { pathParams: { session_id: sessionId }, query: { ...query } },
      options
    );
  }

  /** `DELETE /sessions/{session_id}` — remove a session and dependent data. */
  async deleteSession(sessionId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/sessions/{session_id}", { pathParams: { session_id: sessionId } }, options);
  }

  /** `GET /sessions/{session_id}/views` — all views in a session. */
  async getSessionViews(sessionId: string, options: RequestOptions = {}): Promise<View[]> {
    return this.request<View[]>("GET", "/sessions/{session_id}/views", { pathParams: { session_id: sessionId } }, options);
  }

  /** `POST /sessions/{session_id}/views` — create a page view. */
  async createSessionView(sessionId: string, body: CreateViewRequest, options: RequestOptions = {}): Promise<View> {
    return this.request<View>("POST", "/sessions/{session_id}/views", { pathParams: { session_id: sessionId }, body }, options);
  }

  /** `GET /views/{view_id}` — view metadata. */
  async getView(viewId: string, options: RequestOptions = {}): Promise<View> {
    return this.request<View>("GET", "/views/{view_id}", { pathParams: { view_id: viewId } }, options);
  }

  /** `DELETE /views/{view_id}` — remove a view and dependent data. */
  async deleteView(viewId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/views/{view_id}", { pathParams: { view_id: viewId } }, options);
  }

  // -------------------------------------------------------- Collaborators ---

  /** `GET /{id}/collaborators` — users that can read or edit the story. */
  async getStoryCollaborators(id: string, options: RequestOptions = {}): Promise<StoryCollaborator[]> {
    return this.request<StoryCollaborator[]>("GET", "/{id}/collaborators", { pathParams: { id } }, options);
  }

  /** `POST /{id}/collaborators` — add a collaborator to the story. */
  async addStoryCollaborator(
    id: string,
    body: AddNewCollaboratorRequest,
    options: RequestOptions = {}
  ): Promise<StoryCollaborator> {
    return this.request<StoryCollaborator>("POST", "/{id}/collaborators", { pathParams: { id }, body }, options);
  }

  /** `GET /{id}/collaborators/{story_collaborator_userid}` — access rights of one collaborator. */
  async getStoryCollaborator(id: string, userId: string, options: RequestOptions = {}): Promise<StoryCollaborator> {
    return this.request<StoryCollaborator>(
      "GET",
      "/{id}/collaborators/{story_collaborator_userid}",
      { pathParams: { id, story_collaborator_userid: userId } },
      options
    );
  }

  /** `PUT /{id}/collaborators/{story_collaborator_userid}` — edit access rights. */
  async updateStoryCollaboratorPermissions(
    id: string,
    userId: string,
    body: StoryCollaborator,
    options: RequestOptions = {}
  ): Promise<StoryCollaborator> {
    return this.request<StoryCollaborator>(
      "PUT",
      "/{id}/collaborators/{story_collaborator_userid}",
      { pathParams: { id, story_collaborator_userid: userId }, body },
      options
    );
  }

  /** `DELETE /{id}/collaborators/{story_collaborator_userid}` — remove a collaborator. */
  async removeStoryCollaborator(id: string, userId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/{id}/collaborators/{story_collaborator_userid}",
      { pathParams: { id, story_collaborator_userid: userId } },
      options
    );
  }

  /** `POST /{id}/collaborators/inactive` — edit permissions of inactive users. */
  async editInactiveCollaborator(
    id: string,
    body: ModifyInactiveCollaborator,
    options: RequestOptions = {}
  ): Promise<StoryCollaborator> {
    return this.request<StoryCollaborator>("POST", "/{id}/collaborators/inactive", { pathParams: { id }, body }, options);
  }

  /** `GET /{id}/collaborators/authorize/{story_collaborator_userid}/{permissiontype}` — permission probe (204 = granted). */
  async checkStoryAuthorization(
    id: string,
    userId: string,
    permissionType: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "GET",
      "/{id}/collaborators/authorize/{story_collaborator_userid}/{permissiontype}",
      { pathParams: { id, story_collaborator_userid: userId, permissiontype: permissionType } },
      options
    );
  }

  /** `POST /collaborators` — bulk update collaborator metadata (admin only). */
  async bulkUpdateCollaborators(
    body: CollaboratorBulkUpdateRequest,
    options: RequestOptions = {}
  ): Promise<PermissionType[]> {
    return this.request<PermissionType[]>("POST", "/collaborators", { body }, options);
  }

  /** `GET /permission_types` — list of possible permission types. */
  async getPermissionTypes(options: RequestOptions = {}): Promise<PermissionType[]> {
    return this.request<PermissionType[]>("GET", "/permission_types", {}, options);
  }

  // ----------------------------------------------------- Events & messages ---

  /** `GET /{id}/events` — events available to users of this story. */
  async getStoryEvents(id: string, options: RequestOptions = {}): Promise<Event[]> {
    return this.request<Event[]>("GET", "/{id}/events", { pathParams: { id } }, options);
  }

  /** `POST /{id}/events` — manage story events. */
  async manageStoryEvent(id: string, body: ManageEvent, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/{id}/events", { pathParams: { id }, body }, options);
  }

  /** `GET /{id}/messages` — conversation messages of this story. */
  async getStoryMessages(id: string, options: RequestOptions = {}): Promise<Message[]> {
    return this.request<Message[]>("GET", "/{id}/messages", { pathParams: { id } }, options);
  }

  /** `POST /{id}/messages` — send a message to the story conversation. */
  async postStoryMessage(id: string, message: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/{id}/messages", { pathParams: { id }, body: message }, options);
  }

  // --------------------------------------------------------------- Cache ---

  /** `POST /cache` — cache an html subdocument for later retrieval. */
  async cacheSubdocument(body: CachePostRequest, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/cache", { body }, options);
  }

  /** `GET /cache/{nonce}` — retrieve a cached html subdocument. */
  async getCachedSubdocument(nonce: string, options: RequestOptions = {}): Promise<string> {
    return this.request<string>(
      "GET",
      "/cache/{nonce}",
      { pathParams: { nonce }, responseKind: "text" },
      options
    );
  }

  // ------------------------------------------------------------ Misc/spec ---

  /** `GET /environment/` — rendering metadata for client-side scripts. */
  async getEnvironment(options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/environment/", {}, options);
  }

  /** `GET /no_tags_spec` — this specification with tags removed. */
  async getSpecNoTags(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/no_tags_spec", {}, options);
  }

  /** `GET /outline-schema/{schema_version}/story-outline.json` — outline JSON schema. */
  async getStoryOutlineSchema(schemaVersion: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>(
      "GET",
      "/outline-schema/{schema_version}/story-outline.json",
      { pathParams: { schema_version: schemaVersion } },
      options
    );
  }

  // -------------------------------------------------------------- Private ---

  private async request<T>(method: string, path: string, spec: RequestSpec, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(path, spec.pathParams ?? {}, spec.query ?? {});
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        headers.set("Accept", "application/json");

        let body: BodyInit | undefined;
        if (spec.form !== undefined) {
          body = spec.form;
        } else if (spec.body !== undefined) {
          if (typeof spec.body === "string") {
            body = spec.body;
            headers.set("Content-Type", spec.contentType ?? "text/plain");
          } else {
            body = this.serializeBody(spec.body);
            headers.set("Content-Type", spec.contentType ?? "application/json");
          }
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const kind = spec.responseKind ?? "auto";
        const payload = await readResponse(response, kind);

        if (response.ok) {
          return payload as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(this.redact(`HTTP ${response.status} for ${method} ${path}`), response.status, payload);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          throw new Error(this.redact(error.message));
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(this.redact(lastError.message));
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

async function readResponse(response: Response, kind: ResponseKind): Promise<unknown> {
  if (kind === "blob") {
    return response.blob();
  }
  const text = await response.text();
  if (kind === "text") {
    return text;
  }
  if (text.length === 0) {
    return undefined;
  }
  const contentType = response.headers.get("Content-Type") ?? "";
  const looksJson = contentType.includes("json") || /^[[{]/.test(text.trim());
  if (!looksJson) {
    return text;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (response.ok) {
      throw new ApiError("Malformed JSON response", response.status, text);
    }
    return text;
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
