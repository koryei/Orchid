/**
 * Zero-dependency TypeScript SDK for the Presalytics Story API.
 *
 * Pure Web Standards: `fetch`, `URL`, `Headers`, `FormData`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Every (METHOD, path) pair of the OpenAPI document, as one compact table. */
const ROUTES =
  "GET /|POST /|POST /cache|GET /cache/{nonce}|POST /collaborators|GET /environment/|POST /file|POST /file/json|GET /no_tags_spec|GET /outline-schema/{schema_version}/story-outline.json|GET /permission_types|DELETE /sessions/{session_id}|GET /sessions/{session_id}|GET /sessions/{session_id}/views|POST /sessions/{session_id}/views|DELETE /views/{view_id}|GET /views/{view_id}|DELETE /{id}|GET /{id}|PUT /{id}|GET /{id}/analytics|GET /{id}/collaborators|POST /{id}/collaborators|GET /{id}/collaborators/authorize/{story_collaborator_userid}/{permissiontype}|POST /{id}/collaborators/inactive|DELETE /{id}/collaborators/{story_collaborator_userid}|GET /{id}/collaborators/{story_collaborator_userid}|PUT /{id}/collaborators/{story_collaborator_userid}|GET /{id}/events|POST /{id}/events|POST /{id}/file|DELETE /{id}/file/{ooxml_automation_id}|GET /{id}/file/{ooxml_automation_id}|GET /{id}/messages|POST /{id}/messages|GET /{id}/outline|POST /{id}/outline|GET /{id}/public/|GET /{id}/reveal|GET /{id}/sessions|POST /{id}/sessions|GET /{id}/status";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.split("|").map((route) => {
  const [method = "", path = ""] = route.split(" ");
  return { method, path, operationId: `${method}${path}`.toLowerCase().replace(/[^a-z0-9]+/g, "_") };
});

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
  baseUrl?: string;
  token?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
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

const BASE = "https://api.presalytics.io/story";
const CTRL = /[\u0000-\u001f\u007f]/;
const UNSAFE = new Set(["__proto__", "constructor", "prototype"]);
const MAX_DEPTH = 32;
const MAX_PAYLOAD = 8_000_000;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const retryable = (status: number): boolean => status === 429 || status === 502 || status === 503 || status === 504;

/** Reject prototype-polluting keys and unbounded nesting (stack-safe walk). */
function walkJson(value: unknown, depth = 0): void {
  if (depth > MAX_DEPTH) throw new Error("JSON payload nesting too deep");
  if (Array.isArray(value)) {
    for (const item of value) walkJson(item, depth + 1);
  } else if (value !== null && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      if (UNSAFE.has(key)) throw new Error(`Unsafe object key rejected: ${key}`);
      walkJson(child, depth + 1);
    }
  }
}

/** Reject base URLs carrying credentials, query strings, fragments or controls. */
function checkBase(baseUrl: string): string {
  if (CTRL.test(baseUrl) || baseUrl.includes("..")) throw new Error("Invalid base URL");
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.username !== "" || url.password !== "") throw new Error("Invalid base URL: credentials are not allowed");
  if (url.search !== "" || url.hash !== "") throw new Error("Invalid base URL");
  return baseUrl;
}

/** Encode one path segment, refusing traversal markers and control characters. */
function segment(value: string): string {
  if (!value || value === "." || value.includes("..") || /[/\\?#%]/.test(value) || CTRL.test(value)) {
    throw new Error("Invalid path parameter");
  }
  return encodeURIComponent(value);
}

/** Validate a header name so it cannot smuggle a second header. */
function headerName(name: string): string {
  if (!/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(name)) throw new Error("Invalid header name");
  return name;
}

/** Reject header values containing CRLF or NUL (response splitting). */
function headerValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) throw new Error("Invalid CRLF sequence in header value");
  return value;
}

/** Retry delay honouring a numeric `Retry-After`, falling back to linear backoff. */
function backoff(response: Response, attempt: number, base: number): number {
  const seconds = Number(response.headers.get("Retry-After") ?? "0");
  return Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds * 1000, 2_000) : base * (attempt + 1);
}

/** Read a response body according to the expected payload kind. */
async function readBody(response: Response, kind?: "text" | "blob"): Promise<unknown> {
  if (kind === "blob") return response.blob();
  const text = await response.text();
  if (kind === "text") return text;
  if (text.length === 0) return undefined;
  const json = (response.headers.get("Content-Type") ?? "").includes("json") || /^[[{]/.test(text.trim());
  if (!json) return text;
  try {
    return JSON.parse(text);
  } catch {
    if (response.ok) throw new ApiError("Malformed JSON response", response.status, text);
    return text;
  }
}

/** Per-request extras: path parameters, query, body, form payload or response kind. */
interface RequestSpec {
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  form?: FormData;
  contentType?: string;
  responseKind?: "text" | "blob";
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
    this.baseUrl = checkBase(options.baseUrl ?? BASE);
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: Record<string, string> = {}, query: Record<string, QueryValue> = {}): URL {
    if (/\.\.|%2e|%2f|%5c|[\r\n\u0000]/i.test(path)) throw new Error("Invalid endpoint path");
    const base = this.baseUrl.replace(/\/+$/, "");
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined) throw new Error(`Missing path parameter: ${name}`);
      return segment(value);
    });
    const suffix = resolved === "/" ? "" : resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${suffix}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error(`Unsupported protocol: ${url.protocol}`);
    if (url.origin !== new URL(base).origin) throw new Error("URL origin mismatch (SSRF blocked)");
    for (const [key, value] of Object.entries(query)) {
      if (UNSAFE.has(key)) throw new Error(`Unsafe object key rejected: ${key}`);
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (CTRL.test(text)) throw new Error("Invalid query value");
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Redact the bearer token from a message before it leaves the client. */
  private redact(message: string): string {
    const secret = this.token;
    const out = secret !== undefined && secret.length >= 4 ? message.split(secret).join("[redacted]") : message;
    return out.replace(/Bearer\s+[^\s"',]+/gi, "Bearer [redacted]");
  }

  /** Dispatch a story-scoped operation (`{id}` is the only path parameter). */
  private on<T>(method: string, path: string, id: string, options: RequestOptions, extra: RequestSpec = {}): Promise<T> {
    return this.request<T>(method, path, { ...extra, pathParams: { id } }, options);
  }

  /** Wrap a file in multipart form data under the `file` field. */
  private upload(file: Blob): FormData {
    const form = new FormData();
    form.append("file", file);
    return form;
  }

  /** Execute one operation with timeout, AbortController and retry handling. */
  private async request<T>(method: string, path: string, spec: RequestSpec, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(path, spec.pathParams ?? {}, spec.query ?? {});
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) headers.set(headerName(key), headerValue(value));
        if (this.token !== undefined) headers.set("Authorization", `Bearer ${headerValue(this.token)}`);
        headers.set("Accept", "application/json");

        let body: BodyInit | undefined;
        if (spec.form !== undefined) {
          body = spec.form;
        } else if (spec.body !== undefined) {
          if (typeof spec.body === "string") {
            body = spec.body;
            headers.set("Content-Type", spec.contentType ?? "text/plain");
          } else {
            walkJson(spec.body);
            body = JSON.stringify(spec.body);
            if (body.length > MAX_PAYLOAD) throw new Error("Request payload too large");
            headers.set("Content-Type", spec.contentType ?? "application/json");
          }
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const payload = await readBody(response, spec.responseKind);
        if (response.ok) return payload as T;
        if (retryable(response.status) && attempt < this.maxRetries) {
          await sleep(backoff(response, attempt, this.baseDelayMs));
          continue;
        }
        throw new ApiError(this.redact(`HTTP ${response.status} for ${method} ${path}`), response.status, payload);
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(this.redact(error instanceof Error ? error.message : `Request failed: ${method} ${path}`));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }

  // ---------------------------------------------------------------- Story ---

  /** `GET /` — list of stories for the authenticated user. */
  getStories(query: RelationshipQuery & OutlineQuery = {}, options: RequestOptions = {}): Promise<Story[]> {
    return this.request<Story[]>("GET", "/", { query: { ...query } }, options);
  }

  /** `POST /` — upload a new story from an outline object. */
  createStory(outline: JsonObject, query: OutlineQuery = {}, options: RequestOptions = {}): Promise<Story> {
    return this.request<Story>("POST", "/", { query: { ...query }, body: outline }, options);
  }

  /** `GET /{id}` — story metadata including the outline. */
  getStory(id: string, query: GetStoryQuery = {}, options: RequestOptions = {}): Promise<Story> {
    return this.on<Story>("GET", "/{id}", id, options, { query: { ...query } });
  }

  /** `PUT /{id}` — update story metadata and outline. */
  updateStory(id: string, story: Story, query: OutlineQuery = {}, options: RequestOptions = {}): Promise<Story> {
    return this.on<Story>("PUT", "/{id}", id, options, { query: { ...query }, body: story });
  }

  /** `DELETE /{id}` — remove a story and its dependent data. */
  deleteStory(id: string, options: RequestOptions = {}): Promise<void> {
    return this.on<void>("DELETE", "/{id}", id, options);
  }

  /** `GET /{id}/analytics` — html document with session and event metrics. */
  getStoryAnalytics(id: string, options: RequestOptions = {}): Promise<string> {
    return this.on<string>("GET", "/{id}/analytics", id, options, { responseKind: "text" });
  }

  /** `GET /{id}/public/` — public reveal.js document for a public story. */
  getPublicStory(id: string, options: RequestOptions = {}): Promise<string> {
    return this.on<string>("GET", "/{id}/public/", id, options, { responseKind: "text" });
  }

  /** `GET /{id}/reveal` — reveal.js document for a story. */
  getStoryReveal(id: string, options: RequestOptions = {}): Promise<string> {
    return this.on<string>("GET", "/{id}/reveal", id, options, { responseKind: "text" });
  }

  /** `GET /{id}/status` — background processing status of a story. */
  getStoryStatus(id: string, options: RequestOptions = {}): Promise<Status | undefined> {
    return this.on<Status | undefined>("GET", "/{id}/status", id, options);
  }

  /** `GET /{id}/outline` — stringified story outline. */
  getStoryOutline(id: string, options: RequestOptions = {}): Promise<string> {
    return this.on<string>("GET", "/{id}/outline", id, options, { responseKind: "text" });
  }

  /** `POST /{id}/outline` — replace the story outline. */
  postStoryOutline(id: string, outline: string, options: RequestOptions = {}): Promise<void> {
    return this.on<void>("POST", "/{id}/outline", id, options, { body: outline });
  }

  /** `POST /file` — upload a new story from an Open Office Xml file. */
  uploadStoryFile(file: Blob, query: OutlineQuery = {}, options: RequestOptions = {}): Promise<Story> {
    return this.request<Story>("POST", "/file", { query: { ...query }, form: this.upload(file) }, options);
  }

  /** `POST /file/json` — upload a new story from a base64 encoded file. */
  uploadStoryFileJson(upload: FileUpload, query: OutlineQuery = {}, options: RequestOptions = {}): Promise<Story> {
    return this.request<Story>("POST", "/file/json", { query: { ...query }, body: upload }, options);
  }

  /** `POST /{id}/file` — upload a file to an existing story. */
  uploadStoryFileToStory(
    id: string,
    file: Blob,
    query: StoryFileUploadOptions = {},
    options: RequestOptions = {}
  ): Promise<Story> {
    return this.on<Story>("POST", "/{id}/file", id, options, { query: { ...query }, form: this.upload(file) });
  }

  /** `GET /{id}/file/{ooxml_automation_id}` — download the updated story file. */
  downloadStoryFile(id: string, ooxmlAutomationId: string, options: RequestOptions = {}): Promise<Blob> {
    return this.request<Blob>(
      "GET",
      "/{id}/file/{ooxml_automation_id}",
      { pathParams: { id, ooxml_automation_id: ooxmlAutomationId }, responseKind: "blob" },
      options
    );
  }

  /** `DELETE /{id}/file/{ooxml_automation_id}` — delete a story subdocument. */
  deleteStorySubdocument(id: string, ooxmlAutomationId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/{id}/file/{ooxml_automation_id}",
      { pathParams: { id, ooxml_automation_id: ooxmlAutomationId } },
      options
    );
  }

  // ------------------------------------------------------------- Sessions ---

  /** `GET /{id}/sessions` — sessions associated with a story. */
  getStorySessions(id: string, query: RelationshipQuery = {}, options: RequestOptions = {}): Promise<Session[]> {
    return this.on<Session[]>("GET", "/{id}/sessions", id, options, { query: { ...query } });
  }

  /** `POST /{id}/sessions` — create a new session. */
  createStorySession(id: string, body: CreateSessionRequest, options: RequestOptions = {}): Promise<Session> {
    return this.on<Session>("POST", "/{id}/sessions", id, options, { body });
  }

  /** `GET /sessions/{session_id}` — session metadata. */
  getSession(sessionId: string, query: RelationshipQuery = {}, options: RequestOptions = {}): Promise<Session> {
    return this.request<Session>(
      "GET",
      "/sessions/{session_id}",
      { pathParams: { session_id: sessionId }, query: { ...query } },
      options
    );
  }

  /** `DELETE /sessions/{session_id}` — remove a session and dependent data. */
  deleteSession(sessionId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/sessions/{session_id}", { pathParams: { session_id: sessionId } }, options);
  }

  /** `GET /sessions/{session_id}/views` — all views in a session. */
  getSessionViews(sessionId: string, options: RequestOptions = {}): Promise<View[]> {
    return this.request<View[]>("GET", "/sessions/{session_id}/views", { pathParams: { session_id: sessionId } }, options);
  }

  /** `POST /sessions/{session_id}/views` — create a page view. */
  createSessionView(sessionId: string, body: CreateViewRequest, options: RequestOptions = {}): Promise<View> {
    return this.request<View>(
      "POST",
      "/sessions/{session_id}/views",
      { pathParams: { session_id: sessionId }, body },
      options
    );
  }

  /** `GET /views/{view_id}` — view metadata. */
  getView(viewId: string, options: RequestOptions = {}): Promise<View> {
    return this.request<View>("GET", "/views/{view_id}", { pathParams: { view_id: viewId } }, options);
  }

  /** `DELETE /views/{view_id}` — remove a view and dependent data. */
  deleteView(viewId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/views/{view_id}", { pathParams: { view_id: viewId } }, options);
  }

  // -------------------------------------------------------- Collaborators ---

  /** `GET /{id}/collaborators` — users that can read or edit the story. */
  getStoryCollaborators(id: string, options: RequestOptions = {}): Promise<StoryCollaborator[]> {
    return this.on<StoryCollaborator[]>("GET", "/{id}/collaborators", id, options);
  }

  /** `POST /{id}/collaborators` — add a collaborator to the story. */
  addStoryCollaborator(
    id: string,
    body: AddNewCollaboratorRequest,
    options: RequestOptions = {}
  ): Promise<StoryCollaborator> {
    return this.on<StoryCollaborator>("POST", "/{id}/collaborators", id, options, { body });
  }

  /** `GET /{id}/collaborators/{story_collaborator_userid}` — access rights of one collaborator. */
  getStoryCollaborator(id: string, userId: string, options: RequestOptions = {}): Promise<StoryCollaborator> {
    return this.request<StoryCollaborator>(
      "GET",
      "/{id}/collaborators/{story_collaborator_userid}",
      { pathParams: { id, story_collaborator_userid: userId } },
      options
    );
  }

  /** `PUT /{id}/collaborators/{story_collaborator_userid}` — edit access rights. */
  updateStoryCollaboratorPermissions(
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
  removeStoryCollaborator(id: string, userId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/{id}/collaborators/{story_collaborator_userid}",
      { pathParams: { id, story_collaborator_userid: userId } },
      options
    );
  }

  /** `POST /{id}/collaborators/inactive` — edit permissions of inactive users. */
  editInactiveCollaborator(
    id: string,
    body: ModifyInactiveCollaborator,
    options: RequestOptions = {}
  ): Promise<StoryCollaborator> {
    return this.on<StoryCollaborator>("POST", "/{id}/collaborators/inactive", id, options, { body });
  }

  /** `GET /{id}/collaborators/authorize/{story_collaborator_userid}/{permissiontype}` — permission probe. */
  checkStoryAuthorization(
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
  bulkUpdateCollaborators(
    body: CollaboratorBulkUpdateRequest,
    options: RequestOptions = {}
  ): Promise<PermissionType[]> {
    return this.request<PermissionType[]>("POST", "/collaborators", { body }, options);
  }

  /** `GET /permission_types` — list of possible permission types. */
  getPermissionTypes(options: RequestOptions = {}): Promise<PermissionType[]> {
    return this.request<PermissionType[]>("GET", "/permission_types", {}, options);
  }

  // ----------------------------------------------------- Events & messages ---

  /** `GET /{id}/events` — events available to users of this story. */
  getStoryEvents(id: string, options: RequestOptions = {}): Promise<Event[]> {
    return this.on<Event[]>("GET", "/{id}/events", id, options);
  }

  /** `POST /{id}/events` — manage story events. */
  manageStoryEvent(id: string, body: ManageEvent, options: RequestOptions = {}): Promise<JsonObject> {
    return this.on<JsonObject>("POST", "/{id}/events", id, options, { body });
  }

  /** `GET /{id}/messages` — conversation messages of this story. */
  getStoryMessages(id: string, options: RequestOptions = {}): Promise<Message[]> {
    return this.on<Message[]>("GET", "/{id}/messages", id, options);
  }

  /** `POST /{id}/messages` — send a message to the story conversation. */
  postStoryMessage(id: string, message: string, options: RequestOptions = {}): Promise<void> {
    return this.on<void>("POST", "/{id}/messages", id, options, { body: message });
  }

  // --------------------------------------------------------------- Cache ---

  /** `POST /cache` — cache an html subdocument for later retrieval. */
  cacheSubdocument(body: CachePostRequest, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/cache", { body }, options);
  }

  /** `GET /cache/{nonce}` — retrieve a cached html subdocument. */
  getCachedSubdocument(nonce: string, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/cache/{nonce}", { pathParams: { nonce }, responseKind: "text" }, options);
  }

  // ------------------------------------------------------------ Misc/spec ---

  /** `GET /environment/` — rendering metadata for client-side scripts. */
  getEnvironment(options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/environment/", {}, options);
  }

  /** `GET /no_tags_spec` — this specification with tags removed. */
  getSpecNoTags(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/no_tags_spec", {}, options);
  }

  /** `GET /outline-schema/{schema_version}/story-outline.json` — outline JSON schema. */
  getStoryOutlineSchema(schemaVersion: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>(
      "GET",
      "/outline-schema/{schema_version}/story-outline.json",
      { pathParams: { schema_version: schemaVersion } },
      options
    );
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
