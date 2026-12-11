/**
 * Zero-dependency TypeScript SDK for the uebermaps API v2
 * (`apisguru-apis-uebermaps.com-2.0-swagger`).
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
  { method: "PATCH", path: "/account", operationId: "updateAccount" },
  { method: "DELETE", path: "/attachments/{id}", operationId: "deleteAttachment" },
  { method: "POST", path: "/authentication", operationId: "signIn" },
  { method: "GET", path: "/collaborator_invitations", operationId: "listCollaboratorInvitations" },
  { method: "POST", path: "/collaborator_invitations", operationId: "inviteCollaborator" },
  { method: "DELETE", path: "/collaborator_invitations/{id}", operationId: "deleteCollaboratorInvitation" },
  { method: "GET", path: "/collaborator_invitations/{id}", operationId: "getCollaboratorInvitation" },
  { method: "PATCH", path: "/collaborator_invitations/{id}", operationId: "acceptCollaboratorInvitation" },
  { method: "DELETE", path: "/comments/{id}", operationId: "deleteComment" },
  { method: "PATCH", path: "/comments/{id}", operationId: "updateComment" },
  { method: "GET", path: "/events", operationId: "listMyEvents" },
  { method: "DELETE", path: "/events/{id}", operationId: "deleteEvent" },
  { method: "GET", path: "/events/{id}", operationId: "getEvent" },
  { method: "PATCH", path: "/events/{id}", operationId: "updateEvent" },
  { method: "GET", path: "/maps", operationId: "listMyMaps" },
  { method: "POST", path: "/maps", operationId: "createMap" },
  { method: "GET", path: "/maps/search", operationId: "searchMaps" },
  { method: "DELETE", path: "/maps/{id}", operationId: "deleteMap" },
  { method: "GET", path: "/maps/{id}", operationId: "getMap" },
  { method: "PATCH", path: "/maps/{id}", operationId: "updateMap" },
  { method: "GET", path: "/maps/{id}/attachments", operationId: "listMapAttachments" },
  { method: "POST", path: "/maps/{id}/attachments", operationId: "uploadMapAttachment" },
  { method: "GET", path: "/maps/{id}/collaborators/", operationId: "listMapCollaborators" },
  { method: "DELETE", path: "/maps/{id}/collaborators/{user_id}", operationId: "deleteMapCollaborator" },
  { method: "PATCH", path: "/maps/{id}/collaborators/{user_id}", operationId: "updateMapCollaborator" },
  { method: "GET", path: "/maps/{id}/comments", operationId: "listMapComments" },
  { method: "POST", path: "/maps/{id}/comments", operationId: "createMapComment" },
  { method: "GET", path: "/maps/{id}/respots", operationId: "listMapRespots" },
  { method: "GET", path: "/maps/{id}/spots", operationId: "listMapSpots" },
  { method: "POST", path: "/maps/{id}/spots", operationId: "createMapSpot" },
  { method: "DELETE", path: "/maps/{id}/subscriptions", operationId: "unsubscribeFromMap" },
  { method: "GET", path: "/maps/{id}/subscriptions", operationId: "listMapSubscriptions" },
  { method: "GET", path: "/maps/{map_id}/spots/{id}", operationId: "getSpot" },
  { method: "DELETE", path: "/maps/{map_id}/spots/{spot_id}/respot", operationId: "deleteRespotFromMap" },
  { method: "GET", path: "/respot_maps", operationId: "listRespotMaps" },
  { method: "DELETE", path: "/respots/{id}", operationId: "deleteRespot" },
  { method: "GET", path: "/respots/{id}", operationId: "getRespot" },
  { method: "GET", path: "/share/map/{id}", operationId: "getMapShareToken" },
  { method: "GET", path: "/spots", operationId: "listMySpots" },
  { method: "GET", path: "/spots/search", operationId: "searchSpots" },
  { method: "DELETE", path: "/spots/{id}", operationId: "deleteSpot" },
  { method: "PATCH", path: "/spots/{id}", operationId: "updateSpot" },
  { method: "GET", path: "/spots/{id}/attachments", operationId: "listSpotAttachments" },
  { method: "POST", path: "/spots/{id}/attachments", operationId: "uploadSpotAttachment" },
  { method: "GET", path: "/spots/{id}/comments", operationId: "listSpotComments" },
  { method: "POST", path: "/spots/{id}/comments", operationId: "createSpotComment" },
  { method: "GET", path: "/spots/{id}/events", operationId: "listSpotEvents" },
  { method: "POST", path: "/spots/{id}/events", operationId: "createSpotEvent" },
  { method: "POST", path: "/spots/{id}/respots", operationId: "respotSpot" },
  { method: "GET", path: "/subscriptions", operationId: "listSubscriptions" },
  { method: "POST", path: "/subscriptions", operationId: "createSubscription" },
  { method: "GET", path: "/trends/latest", operationId: "listLatestMaps" },
  { method: "GET", path: "/trends/recommended", operationId: "listRecommendedMaps" },
  { method: "GET", path: "/users/search", operationId: "searchUsers" },
  { method: "GET", path: "/users/{id}", operationId: "getUser" },
  { method: "GET", path: "/users/{user_id}/maps", operationId: "listUserMaps" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into an endpoint template. */
export type PathParams = Readonly<Record<string, string | number>>;

/** Query string parameters of one call. */
export type Query = Readonly<Record<string, QueryValue>>;

/** Per-call options shared by every SDK method. */
export interface Call<Body = unknown> {
  readonly path?: PathParams;
  readonly query?: Query;
  readonly body?: Body;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link UebermapsClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Authentication token sent as `Authorization: Token token=<token>`. */
  authToken?: string;
  /**
   * Supplies a fresh authentication token on demand. Concurrent requests share a
   * single in-flight refresh (single-flight mutex), so a token refresh can never
   * race with itself and hand out a stale token.
   */
  tokenProvider?: () => Promise<string> | string;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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

/** Map visibility setting. */
export type Visibility = "public" | "link" | "private";

/** Spot moderation status. */
export type SpotStatus = "approved" | "unapproved";

/** Collaborator permission group. */
export type CollaboratorGroup = "admin" | "editor";

/** Relation of the current user to a map. */
export type AccessGroup = "visitor" | "editor" | "admin";

/** Supported spot ordering. */
export type SpotOrder =
  | "created_at_asc"
  | "created_at_desc"
  | "updated_at_asc"
  | "updated_at_desc"
  | "title_asc"
  | "title_desc";

/** Map counter block. */
export interface MapCounts {
  readonly attachments?: number;
  readonly comments?: number;
  readonly impressions?: number;
  readonly respots?: number;
  readonly spots?: number;
  readonly subscriptions?: number;
}

/** Spot counter block. */
export interface SpotCounts {
  readonly attachments?: number;
  readonly comments?: number;
  readonly respot?: number;
}

/** Event counter block. */
export interface EventCounts {
  readonly attachments?: number;
  readonly comments?: number;
}

/** Per-map permission settings. */
export interface MapSettings {
  readonly editor_access?: string;
  readonly respotting_to_this_map?: boolean;
  readonly visitor_access?: string;
}

/** Relation of the authenticated user to a map. */
export interface MapRelation {
  readonly access?: string;
  readonly access_group?: AccessGroup;
  readonly subscribed?: boolean;
}

/** User counter block. */
export interface UserCounts {
  readonly maps?: number;
}

/** Public user profile. */
export interface User {
  readonly about?: string;
  readonly counts?: UserCounts;
  readonly header_picture?: string;
  readonly id?: number;
  readonly location?: string;
  readonly name?: string;
  readonly picture_url?: string;
  readonly screen_name?: string;
  readonly url?: string;
}

/** User profile returned by the authentication endpoint. */
export interface UserFullProfile extends User {
  readonly auth_token?: string;
  readonly language?: string;
  readonly time_zone?: string;
}

/** Map resource. */
export interface MapResource {
  readonly counts?: MapCounts;
  readonly created_at?: string;
  readonly description?: string;
  readonly id?: number;
  readonly map_settings?: MapSettings;
  readonly owner_id?: number;
  readonly picture_url?: string;
  readonly title?: string;
  readonly updated_at?: string;
  readonly visibility?: Visibility;
}

/** Map resource including the relation of the current user. */
export interface MapWithRelation extends MapResource {
  readonly relation?: MapRelation;
}

/** Map resource including a secret access token. */
export interface MapWithAuthToken {
  readonly counts?: MapCounts;
  readonly created_at?: string;
  readonly description?: string;
  readonly id?: number;
  readonly owner_id?: number;
  readonly picture_url?: string;
  readonly title?: string;
  readonly token?: string;
  readonly updated_at?: string;
  readonly visibility?: Visibility;
}

/** Spot resource. */
export interface Spot {
  readonly counts?: SpotCounts;
  readonly created_at?: string;
  readonly description?: string;
  readonly id?: number;
  readonly lat?: number;
  readonly lon?: number;
  readonly map_id?: number;
  readonly picture_url?: string;
  readonly status?: SpotStatus;
  readonly time_zone?: string;
  readonly title?: string;
  readonly updated_at?: string;
  readonly user?: User;
}

/** Event resource. */
export interface Event {
  readonly counts?: EventCounts;
  readonly created_at?: string;
  readonly description?: string;
  readonly ends_at?: string;
  readonly id?: number;
  readonly lat?: number;
  readonly lon?: number;
  readonly owner_id?: number;
  readonly picture_url?: string;
  readonly spot?: Spot;
  readonly starts_at?: string;
  readonly time_zone?: string;
  readonly title?: string;
  readonly updated_at?: string;
  readonly user?: User;
}

/** Comment resource. */
export interface Comment {
  readonly body?: string;
  readonly created_at?: string;
  readonly id?: number;
  readonly status?: SpotStatus;
  readonly updated_at?: string;
  readonly user?: User;
}

/** Attachment resource. */
export interface Attachment {
  readonly attachable_id?: number;
  readonly attachable_type?: string;
  readonly created_at?: string;
  readonly description?: string;
  readonly file_url?: string;
  readonly id?: number;
  readonly map_id?: number;
  readonly sizes?: Readonly<Record<string, { readonly w?: number; readonly h?: number }>>;
  readonly spot?: Spot;
  readonly status?: SpotStatus;
  readonly user?: User;
}

/** Map collaborator resource. */
export interface Collaborator {
  readonly created_at?: string;
  readonly group?: CollaboratorGroup;
  readonly id?: number;
  readonly is_admin?: boolean;
  readonly map?: MapResource;
  readonly map_id?: number;
  readonly updated_at?: string;
  readonly user?: User;
  readonly user_id?: number;
}

/** Collaborator invitation resource. */
export interface CollaboratorInvitation {
  readonly accepted?: boolean;
  readonly created_at?: string;
  readonly email?: string;
  readonly group?: CollaboratorGroup;
  readonly id?: number;
  readonly invited_by_user?: User;
  readonly map?: MapResource;
  readonly sent?: boolean;
  readonly updated_at?: string;
  readonly user?: User;
}

/** Respot resource. */
export interface Respot {
  readonly created_at?: string;
  readonly id?: number;
  readonly map?: MapResource;
  readonly map_id?: number;
  readonly spot?: Spot;
  readonly updated_at?: string;
  readonly user?: User;
}

/** Subscription resource. */
export interface Subscription {
  readonly created_at?: string;
  readonly id?: number;
  readonly map?: MapResource;
  readonly updated_at?: string;
  readonly user?: User;
  readonly user_id?: number;
}

/** Editable user attributes. */
export interface UserEditable {
  readonly about?: string;
  readonly header?: string;
  readonly language?: string;
  readonly location?: string;
  readonly name?: string;
  readonly picture?: string;
  readonly screen_name?: string;
  readonly time_zone?: string;
  readonly url?: string;
}

/** Sign-in credentials. */
export interface UserAuthentication {
  readonly email: string;
  readonly password: string;
}

/** Editable map attributes. */
export interface MapEditable {
  readonly description?: string;
  readonly map_settings?: MapSettings;
  readonly picture?: string;
  readonly title?: string;
  readonly visibility?: Visibility;
}

/** Editable spot attributes. */
export interface SpotEditable {
  readonly description?: string;
  readonly lat?: number;
  readonly lon?: number;
  readonly picture?: string;
  readonly time_zone?: string;
  readonly title?: string;
}

/** Editable comment attributes. */
export interface CommentEditable {
  readonly body?: string;
}

/** Editable collaborator attributes. */
export interface CollaboratorEditable {
  readonly group?: CollaboratorGroup;
}

/** Editable event attributes. */
export interface EventEditable {
  readonly description?: string;
  readonly ends_at?: string;
  readonly lat?: number;
  readonly lon?: number;
  readonly picture?: string;
  readonly starts_at?: string;
  readonly time_zone?: string;
  readonly title?: string;
  readonly user_id?: number;
}

/** Collaborator invitation payload. */
export interface CollaboratorInvitationCreate {
  readonly emails?: string;
  readonly is_admin?: boolean;
  readonly map_id?: number;
  readonly user_ids?: string;
}

/** Query filters of the event listings. */
export interface EventFilters {
  readonly timeframe_start?: string;
  readonly timeframe_end?: string;
  readonly bounds?: string;
}

/** Query filters of the map search. */
export interface GeoSearch {
  readonly q?: string;
  readonly d?: number;
  readonly lat?: number;
  readonly lon?: number;
}

/** Query filters of the spot listings. */
export interface SpotFilters {
  readonly order?: SpotOrder;
}

/** Query filters of the subscription listing. */
export interface SubscriptionFilters {
  readonly user_id?: number;
  readonly map_id?: number;
}

const DEFAULT_BASE_URL = "https://uebermaps.com/api/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const MAX_JSON_DEPTH = 64;
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Reject header names that are not RFC 7230 tokens (blocks header splitting). */
function sanitizeHeaderName(name: string): string {
  if (name.length === 0 || !HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject CR/LF/NUL in header values (blocks header injection). */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\0]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Settle with `promise`, or reject as soon as `signal` aborts. */
function raceAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) {
    return Promise.reject(new Error("Request aborted"));
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = (): void => reject(new Error("Request aborted"));
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener("abort", onAbort);
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    );
  });
}

/**
 * Encode one path parameter. Pre-encoded traversal payloads (`%2e%2e`, `%2f`)
 * are detected after decoding and rejected, and `%` is always escaped again,
 * so a parameter can never widen or climb the request path.
 */
function encodeSegment(key: string, params: PathParams): string {
  const value = params[key];
  if (value === undefined) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  const raw = String(value);
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  const segments = decoded.split(/[\/\\]/);
  if (
    /[\u0000]/.test(decoded) ||
    segments.some((part) => part === "." || part === "..")
  ) {
    throw new Error(`Invalid path parameter: ${key}`);
  }
  return encodeURIComponent(raw);
}

/** Substitute `{name}` placeholders of an endpoint template. */
export function fillPath(template: string, params: PathParams = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) =>
    encodeSegment(key, params)
  );
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return null;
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
 * Reject prototype-pollution keys and pathologically deep payloads before
 * anything is serialized into a request body.
 */
function assertSafePayload(value: unknown, depth = 0): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafePayload(item, depth + 1);
    }
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (UNSAFE_KEYS.has(key)) {
      throw new Error(`Unsafe payload key: ${key}`);
    }
    assertSafePayload(record[key], depth + 1);
  }
}

/** Typed client for the uebermaps API v2. */
export class UebermapsClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly tokenProvider: (() => Promise<string> | string) | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refresh: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.authToken !== undefined) {
      headers.Authorization = `Token token=${options.authToken}`;
    }
    this.headers = headers;
    this.tokenProvider = options.tokenProvider;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path (SSRF-safe). */
  buildUrl(path: string, query?: Query): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || /^\/[^/]*:/.test(relative)) {
      throw new Error("Absolute or protocol-relative path rejected (SSRF blocked)");
    }
    const baseUrl = new URL(base);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("Credentials in URL rejected (SSRF blocked)");
    }
    const basePath = baseUrl.pathname.endsWith("/")
      ? baseUrl.pathname.slice(0, -1)
      : baseUrl.pathname;
    if (url.pathname !== basePath && !url.pathname.startsWith(`${basePath}/`)) {
      throw new Error("Path escapes base path (traversal blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Resolve the auth token, sharing one in-flight refresh across concurrent callers. */
  private async authToken(): Promise<string> {
    const provider = this.tokenProvider;
    if (!provider) {
      return "";
    }
    if (this.refresh === null) {
      this.refresh = Promise.resolve()
        .then(() => provider())
        .then(
          (token: string) => {
            this.refresh = null;
            return token;
          },
          (error: unknown) => {
            this.refresh = null;
            throw error;
          }
        );
    }
    return this.refresh;
  }

  /** Execute one OpenAPI operation with retries, timeouts and JSON decoding. */
  async request<T>(method: string, template: string, call: Call = {}): Promise<T> {
    const url = this.buildUrl(fillPath(template, call.path), call.query);
    if (call.body !== undefined) {
      assertSafePayload(call.body);
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (call.signal?.aborted === true) {
        throw new Error("Request aborted");
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      call.signal?.addEventListener("abort", forwardAbort, { once: true });
      const describe = (error: unknown): Error => {
        if (call.signal?.aborted === true) {
          return new Error("Request aborted");
        }
        if (timedOut) {
          return new Error(`Request timed out after ${this.timeoutMs}ms`);
        }
        return error instanceof Error ? error : new Error(String(error));
      };
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(call.headers ?? {})) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        const provided = await this.authToken();
        if (provided.length > 0) {
          headers.set("Authorization", `Token token=${sanitizeHeaderValue(provided)}`);
        }
        if (!headers.has("Accept")) {
          headers.set("Accept", "application/json");
        }
        let body: string | undefined;
        if (call.body !== undefined && method !== "GET" && method !== "HEAD") {
          body = JSON.stringify(call.body);
          headers.set("Content-Type", "application/json");
        }

        const pending = this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const response = await raceAbort(pending, controller.signal);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${template}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        const described = describe(error);
        if (described.message === "Request aborted" || attempt >= this.maxRetries) {
          throw described;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        call.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** Update account. */
  updateAccount(attributes: UserEditable): Promise<User> {
    return this.request<User>("PATCH", "/account", { body: { user: attributes } });
  }

  /** Delete attachment. */
  deleteAttachment(id: number): Promise<Attachment> {
    return this.request<Attachment>("DELETE", "/attachments/{id}", { path: { id } });
  }

  /** Sign in user. */
  signIn(credentials: UserAuthentication): Promise<UserFullProfile> {
    return this.request<UserFullProfile>("POST", "/authentication", {
      body: { user: credentials },
    });
  }

  /** List your collaborator invitations. */
  listCollaboratorInvitations(): Promise<CollaboratorInvitation[]> {
    return this.request<CollaboratorInvitation[]>("GET", "/collaborator_invitations");
  }

  /** Invite user to collaborate on map. */
  inviteCollaborator(payload: CollaboratorInvitationCreate): Promise<CollaboratorInvitation> {
    return this.request<CollaboratorInvitation>("POST", "/collaborator_invitations", {
      body: payload,
    });
  }

  /** Delete collaborator invitation. */
  deleteCollaboratorInvitation(id: number): Promise<CollaboratorInvitation> {
    return this.request<CollaboratorInvitation>("DELETE", "/collaborator_invitations/{id}", {
      path: { id },
    });
  }

  /** Show collaborator invitation. */
  getCollaboratorInvitation(id: number): Promise<CollaboratorInvitation> {
    return this.request<CollaboratorInvitation>("GET", "/collaborator_invitations/{id}", {
      path: { id },
    });
  }

  /** Accept collaborator invitation. */
  acceptCollaboratorInvitation(id: number): Promise<CollaboratorInvitation> {
    return this.request<CollaboratorInvitation>("PATCH", "/collaborator_invitations/{id}", {
      path: { id },
    });
  }

  /** Delete comment. */
  deleteComment(id: number): Promise<Comment> {
    return this.request<Comment>("DELETE", "/comments/{id}", { path: { id } });
  }

  /** Update comment. */
  updateComment(id: number, attributes: CommentEditable): Promise<Comment> {
    return this.request<Comment>("PATCH", "/comments/{id}", {
      path: { id },
      body: { comment: attributes },
    });
  }

  /** List your own events. */
  listMyEvents(filters: EventFilters = {}): Promise<Event[]> {
    return this.request<Event[]>("GET", "/events", { query: { ...filters } });
  }

  /** Delete event. */
  deleteEvent(id: number): Promise<Event> {
    return this.request<Event>("DELETE", "/events/{id}", { path: { id } });
  }

  /** Get event. */
  getEvent(id: number): Promise<Event> {
    return this.request<Event>("GET", "/events/{id}", { path: { id } });
  }

  /** Update event. */
  updateEvent(id: number, attributes: EventEditable): Promise<MapResource> {
    return this.request<MapResource>("PATCH", "/events/{id}", {
      path: { id },
      body: { event: attributes },
    });
  }

  /** List your own maps. */
  listMyMaps(): Promise<MapResource[]> {
    return this.request<MapResource[]>("GET", "/maps");
  }

  /** Create map. */
  createMap(attributes: MapEditable): Promise<MapResource> {
    return this.request<MapResource>("POST", "/maps", { body: { map: attributes } });
  }

  /** Search maps. */
  searchMaps(filters: GeoSearch = {}): Promise<MapResource> {
    return this.request<MapResource>("GET", "/maps/search", { query: { ...filters } });
  }

  /** Delete map. */
  deleteMap(id: number): Promise<MapResource> {
    return this.request<MapResource>("DELETE", "/maps/{id}", { path: { id } });
  }

  /** Get map. */
  getMap(id: number): Promise<MapWithRelation> {
    return this.request<MapWithRelation>("GET", "/maps/{id}", { path: { id } });
  }

  /** Update map. */
  updateMap(id: number, attributes: MapEditable): Promise<MapResource> {
    return this.request<MapResource>("PATCH", "/maps/{id}", {
      path: { id },
      body: { map: attributes },
    });
  }

  /** List attachments for a given map. */
  listMapAttachments(id: number): Promise<Attachment[]> {
    return this.request<Attachment[]>("GET", "/maps/{id}/attachments", { path: { id } });
  }

  /** Upload map attachment (base64 encoded image). */
  uploadMapAttachment(id: number, image: string): Promise<Attachment> {
    return this.request<Attachment>("POST", "/maps/{id}/attachments", {
      path: { id },
      body: { attachment: image },
    });
  }

  /** List collaborators of a map. */
  listMapCollaborators(id: number): Promise<Collaborator[]> {
    return this.request<Collaborator[]>("GET", "/maps/{id}/collaborators/", { path: { id } });
  }

  /** Delete collaboration. */
  deleteMapCollaborator(id: number, userId: number): Promise<Collaborator> {
    return this.request<Collaborator>("DELETE", "/maps/{id}/collaborators/{user_id}", {
      path: { id, user_id: userId },
    });
  }

  /** Update collaborator. */
  updateMapCollaborator(
    id: number,
    userId: number,
    attributes: CollaboratorEditable
  ): Promise<Collaborator> {
    return this.request<Collaborator>("PATCH", "/maps/{id}/collaborators/{user_id}", {
      path: { id, user_id: userId },
      body: { collaborator: attributes },
    });
  }

  /** List comments for a given map. */
  listMapComments(id: number): Promise<Comment[]> {
    return this.request<Comment[]>("GET", "/maps/{id}/comments", { path: { id } });
  }

  /** Create map comment. */
  createMapComment(id: number, attributes: CommentEditable): Promise<Comment> {
    return this.request<Comment>("POST", "/maps/{id}/comments", {
      path: { id },
      body: { comment: attributes },
    });
  }

  /** List respots of a map. */
  listMapRespots(id: number): Promise<Respot[]> {
    return this.request<Respot[]>("GET", "/maps/{id}/respots", { path: { id } });
  }

  /** List spots for a given map. */
  listMapSpots(id: number, filters: SpotFilters = {}): Promise<Spot[]> {
    return this.request<Spot[]>("GET", "/maps/{id}/spots", {
      path: { id },
      query: { order: filters.order },
    });
  }

  /** Create spot. */
  createMapSpot(id: number, attributes: SpotEditable): Promise<Spot> {
    return this.request<Spot>("POST", "/maps/{id}/spots", {
      path: { id },
      body: { spot: attributes },
    });
  }

  /** Unsubscribe from map. */
  unsubscribeFromMap(id: number): Promise<Subscription> {
    return this.request<Subscription>("DELETE", "/maps/{id}/subscriptions", { path: { id } });
  }

  /** List subscriptions for a given map. */
  listMapSubscriptions(id: number): Promise<Subscription[]> {
    return this.request<Subscription[]>("GET", "/maps/{id}/subscriptions", { path: { id } });
  }

  /** Get spot. */
  getSpot(mapId: number, id: number): Promise<Spot> {
    return this.request<Spot>("GET", "/maps/{map_id}/spots/{id}", {
      path: { map_id: mapId, id },
    });
  }

  /** Delete respot from map by spot id. */
  deleteRespotFromMap(mapId: number, spotId: number): Promise<Respot> {
    return this.request<Respot>("DELETE", "/maps/{map_id}/spots/{spot_id}/respot", {
      path: { map_id: mapId, spot_id: spotId },
    });
  }

  /** List maps that user can respot to. */
  listRespotMaps(): Promise<MapResource[]> {
    return this.request<MapResource[]>("GET", "/respot_maps");
  }

  /** Delete respot. */
  deleteRespot(id: number): Promise<Respot> {
    return this.request<Respot>("DELETE", "/respots/{id}", { path: { id } });
  }

  /** Get respot. */
  getRespot(id: number): Promise<Respot> {
    return this.request<Respot>("GET", "/respots/{id}", { path: { id } });
  }

  /** Get secret access token to share map. */
  getMapShareToken(id: number): Promise<MapWithAuthToken> {
    return this.request<MapWithAuthToken>("GET", "/share/map/{id}", { path: { id } });
  }

  /** List your own spots. */
  listMySpots(filters: SpotFilters = {}): Promise<Spot[]> {
    return this.request<Spot[]>("GET", "/spots", { query: { order: filters.order } });
  }

  /** Search spots. */
  searchSpots(filters: GeoSearch = {}): Promise<Spot> {
    return this.request<Spot>("GET", "/spots/search", { query: { ...filters } });
  }

  /** Delete spot. */
  deleteSpot(id: number): Promise<Spot> {
    return this.request<Spot>("DELETE", "/spots/{id}", { path: { id } });
  }

  /** Update spot. */
  updateSpot(id: number, attributes: SpotEditable): Promise<Spot> {
    return this.request<Spot>("PATCH", "/spots/{id}", {
      path: { id },
      body: { spot: attributes },
    });
  }

  /** List attachments for a given spot. */
  listSpotAttachments(id: number): Promise<Attachment[]> {
    return this.request<Attachment[]>("GET", "/spots/{id}/attachments", { path: { id } });
  }

  /** Upload spot attachment (base64 encoded image). */
  uploadSpotAttachment(id: number, image: string): Promise<Attachment> {
    return this.request<Attachment>("POST", "/spots/{id}/attachments", {
      path: { id },
      body: { attachment: image },
    });
  }

  /** List comments for a given spot. */
  listSpotComments(id: number): Promise<Comment[]> {
    return this.request<Comment[]>("GET", "/spots/{id}/comments", { path: { id } });
  }

  /** Create spot comment. */
  createSpotComment(id: number, attributes: CommentEditable): Promise<Comment> {
    return this.request<Comment>("POST", "/spots/{id}/comments", {
      path: { id },
      body: { comment: attributes },
    });
  }

  /** List events for a given spot. */
  listSpotEvents(id: number, filters: EventFilters = {}): Promise<Event[]> {
    return this.request<Event[]>("GET", "/spots/{id}/events", {
      path: { id },
      query: { ...filters },
    });
  }

  /** Create event. */
  createSpotEvent(id: number, attributes: EventEditable): Promise<Event> {
    return this.request<Event>("POST", "/spots/{id}/events", {
      path: { id },
      body: { event: attributes },
    });
  }

  /** Respot a spot onto a map. */
  respotSpot(id: number, mapId: number): Promise<Respot> {
    return this.request<Respot>("POST", "/spots/{id}/respots", {
      path: { id },
      body: mapId,
    });
  }

  /** List subscriptions. */
  listSubscriptions(filters: SubscriptionFilters = {}): Promise<Subscription[]> {
    return this.request<Subscription[]>("GET", "/subscriptions", { query: { ...filters } });
  }

  /** Create map subscription. */
  createSubscription(mapId: number): Promise<Subscription> {
    return this.request<Subscription>("POST", "/subscriptions", { body: mapId });
  }

  /** List latest maps. */
  listLatestMaps(): Promise<MapResource[]> {
    return this.request<MapResource[]>("GET", "/trends/latest");
  }

  /** List recommended maps. */
  listRecommendedMaps(): Promise<MapResource[]> {
    return this.request<MapResource[]>("GET", "/trends/recommended");
  }

  /** Search users. */
  searchUsers(q?: string): Promise<User> {
    return this.request<User>("GET", "/users/search", { query: { q } });
  }

  /** Get user profile. */
  getUser(id: number): Promise<User> {
    return this.request<User>("GET", "/users/{id}", { path: { id } });
  }

  /** List maps for a given user. */
  listUserMaps(userId: number): Promise<MapResource[]> {
    return this.request<MapResource[]>("GET", "/users/{user_id}/maps", {
      path: { user_id: userId },
    });
  }
}

/** Convenience factory mirroring `new UebermapsClient(options)`. */
export function createClient(options: ClientOptions = {}): UebermapsClient {
  return new UebermapsClient(options);
}
