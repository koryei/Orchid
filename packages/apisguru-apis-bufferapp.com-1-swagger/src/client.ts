/**
 * Zero-dependency TypeScript SDK for the Buffer API
 * (`apisguru-apis-bufferapp.com-1-swagger`).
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
  { method: "GET", path: "/info/configuration{mediaTypeExtension}", operationId: "getConfiguration" },
  { method: "GET", path: "/links/shares{mediaTypeExtension}", operationId: "getLinkShares" },
  {
    method: "POST",
    path: "/profiles/{id}/schedules/update{mediaTypeExtension}",
    operationId: "updateProfileSchedules",
  },
  { method: "GET", path: "/profiles/{id}/schedules{mediaTypeExtension}", operationId: "getProfileSchedules" },
  {
    method: "GET",
    path: "/profiles/{id}/updates/pending{mediaTypeExtension}",
    operationId: "getPendingUpdates",
  },
  {
    method: "POST",
    path: "/profiles/{id}/updates/reorder{mediaTypeExtension}",
    operationId: "reorderUpdates",
  },
  { method: "GET", path: "/profiles/{id}/updates/sent{mediaTypeExtension}", operationId: "getSentUpdates" },
  {
    method: "POST",
    path: "/profiles/{id}/updates/shuffle{mediaTypeExtension}",
    operationId: "shuffleUpdates",
  },
  { method: "GET", path: "/profiles/{id}{mediaTypeExtension}", operationId: "getProfile" },
  { method: "GET", path: "/profiles{mediaTypeExtension}", operationId: "getProfiles" },
  { method: "POST", path: "/updates/create{mediaTypeExtension}", operationId: "createUpdate" },
  { method: "POST", path: "/updates/{id}/destroy{mediaTypeExtension}", operationId: "destroyUpdate" },
  { method: "GET", path: "/updates/{id}/interactions{mediaTypeExtension}", operationId: "getUpdateInteractions" },
  { method: "POST", path: "/updates/{id}/move_to_top{mediaTypeExtension}", operationId: "moveUpdateToTop" },
  { method: "POST", path: "/updates/{id}/share{mediaTypeExtension}", operationId: "shareUpdate" },
  { method: "POST", path: "/updates/{id}/update{mediaTypeExtension}", operationId: "editUpdate" },
  { method: "GET", path: "/updates/{id}{mediaTypeExtension}", operationId: "getUpdate" },
  { method: "GET", path: "/user{mediaTypeExtension}", operationId: "getUser" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON value accepted in request bodies. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Media attachment of an update. */
export interface MediaAttachment {
  link?: string;
  title?: string;
  description?: string;
  picture?: string;
  thumbnail?: string;
}

/** Body accepted when creating or editing an update. */
export interface UpdateBody {
  text?: string;
  profile_ids?: readonly string[];
  shorten?: boolean;
  now?: boolean;
  top?: boolean;
  scheduled_at?: number;
  media?: MediaAttachment;
}

/** Body accepted when replacing a profile posting schedule. */
export interface ScheduleBody {
  days?: readonly string[];
  times?: readonly string[];
}

/** Body accepted when re-ordering a profile queue. */
export interface ReorderBody {
  ids?: readonly string[];
  offset?: number;
  utc?: boolean;
}

/** Single status update. */
export interface Update {
  id?: string;
  text?: string;
  text_formatted?: string;
  status?: string;
  profile_id?: string;
  profile_service?: string;
  user_id?: string;
  via?: string;
  day?: string;
  created_at?: number;
  due_at?: number;
  due_time?: string;
  sent_at?: number;
  service_update_id?: string;
  media?: MediaAttachment;
  statistics?: {
    clicks?: number;
    favorites?: number;
    mentions?: number;
    reach?: number;
    retweets?: number;
  };
}

/** Envelope returned by the update listing endpoints. */
export interface UpdateList {
  total?: number;
  updates?: Update[];
}

/** Envelope returned by the update creation endpoint. */
export interface NewUpdate {
  success?: boolean;
  buffer_count?: number;
  buffer_percentage?: number;
  updates?: Update[];
}

/** Envelope returned by the single update edit endpoint. */
export interface IndividualUpdate {
  success?: boolean;
  buffer_count?: number;
  buffer_percentage?: number;
  update?: Update;
}

/** Social media profile. */
export interface Profile {
  id?: string;
  service?: string;
  service_id?: string;
  service_username?: string;
  formatted_username?: string;
  user_id?: string;
  avatar?: string;
  default?: boolean;
  created_at?: number;
  timezone?: string;
  schedules?: ScheduleEntry[];
  statistics?: { followers?: number; connections?: number };
  team_members?: string[];
}

/** One day/time posting schedule of a profile. */
export interface ScheduleEntry {
  days?: string[];
  times?: string[];
}

/** Profile entry of the profile listing endpoint. */
export interface ProfileSummary extends Profile {
  _id?: string;
  avatar_https?: string;
  cover_photo?: string;
  counts?: { daily_suggestions?: number; drafts?: number; pending?: number; sent?: number };
  disconnected?: string;
  formatted_service?: string;
  service_type?: string;
  shortener?: { domain?: string };
  utm_tracking?: string;
  verb?: string;
}

/** Posting schedule of a single profile. */
export interface Schedules {
  days?: string[];
  times?: string[];
}

/** Authenticated Buffer user. */
export interface User {
  _id?: string;
  id?: string;
  plan?: string;
  timezone?: string;
  created_at?: number;
  activity_at?: number;
  referral_link?: string;
  referral_token?: string;
  secret_email?: string;
}

/** Buffer service configuration document. */
export interface Configuration {
  media?: {
    picture_filetypes?: string[];
    picture_size_max?: number;
    picture_size_min?: number;
  };
  services?: { [key: string]: unknown };
}

/** Number of shares of a link. */
export interface Shares {
  shares?: number;
}

/** Generic success envelope. */
export interface Success {
  success?: boolean;
}

/** Interaction (favorite, retweet, like, comment) of an update. */
export interface Interactions {
  total?: number;
  interactions?: {
    _id?: string;
    id?: string;
    interaction_id?: string;
    event?: string;
    created_at?: number;
    user?: { avatar?: string; avatar_https?: string; followers?: number; twitter_id?: string; username?: string };
  }[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 bearer access token. */
  accessToken?: string;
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

/** Options shared by every endpoint call. */
export interface ExtensionParams {
  /** Response format suffix; the API only supports `.json`. */
  mediaTypeExtension?: string;
}

/** Parameters of endpoints scoped to a profile or update id. */
export interface IdParams extends ExtensionParams {
  id: string;
}

/** Paging parameters of the update listing endpoints. */
export interface PagingParams {
  page?: number;
  count?: number;
  since?: string;
  utc?: boolean;
}

/** Internal options of the request pipeline. */
interface SendOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: Record<string, QueryValue>;
  body?: unknown;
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

const DEFAULT_BASE_URL = "https://api.bufferapp.com/1";
const DEFAULT_EXTENSION = ".json";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("\r") || raw.includes("\n")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function extension(value: string | undefined): string {
  return value === undefined || value === "" ? DEFAULT_EXTENSION : value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parsePayload(text: string): unknown {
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
 * Typed client for the Buffer API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.BUFFER_TOKEN });
 * const profiles = await client.getProfiles();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Record<string, string>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string | number | boolean | undefined> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined || value === null || String(value) === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const baseUrl = new URL(base);
    const url = new URL(`${baseUrl.origin}${baseUrl.pathname.replace(/\/+$/, "")}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /info/configuration` — supported services, icons and limits. */
  getConfiguration(params: ExtensionParams = {}, options: RequestOptions = {}): Promise<Configuration> {
    return this.send<Configuration>("GET", "/info/configuration{mediaTypeExtension}", {
      pathParams: { mediaTypeExtension: extension(params.mediaTypeExtension) },
      signal: options.signal,
    });
  }

  /** `GET /links/shares` — number of Buffer shares of a link. */
  getLinkShares(params: ExtensionParams & { url: string }, options: RequestOptions = {}): Promise<Shares> {
    return this.send<Shares>("GET", "/links/shares{mediaTypeExtension}", {
      pathParams: { mediaTypeExtension: extension(params.mediaTypeExtension) },
      query: { url: params.url },
      signal: options.signal,
    });
  }

  /** `POST /profiles/{id}/schedules/update` — set the posting schedule of a profile. */
  updateProfileSchedules(
    params: IdParams & { body?: ScheduleBody },
    options: RequestOptions = {}
  ): Promise<Success> {
    return this.send<Success>("POST", "/profiles/{id}/schedules/update{mediaTypeExtension}", {
      pathParams: { id: params.id, mediaTypeExtension: extension(params.mediaTypeExtension) },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET /profiles/{id}/schedules` — posting schedule of a profile. */
  getProfileSchedules(params: IdParams, options: RequestOptions = {}): Promise<Schedules> {
    return this.send<Schedules>("GET", "/profiles/{id}/schedules{mediaTypeExtension}", {
      pathParams: { id: params.id, mediaTypeExtension: extension(params.mediaTypeExtension) },
      signal: options.signal,
    });
  }

  /** `GET /profiles/{id}/updates/pending` — updates currently buffered for a profile. */
  getPendingUpdates(params: IdParams & PagingParams, options: RequestOptions = {}): Promise<UpdateList> {
    return this.send<UpdateList>("GET", "/profiles/{id}/updates/pending{mediaTypeExtension}", {
      pathParams: { id: params.id, mediaTypeExtension: extension(params.mediaTypeExtension) },
      query: { page: params.page, count: params.count, since: params.since, utc: params.utc },
      signal: options.signal,
    });
  }

  /** `POST /profiles/{id}/updates/reorder` — re-order the profile queue. */
  reorderUpdates(params: IdParams & { body?: ReorderBody }, options: RequestOptions = {}): Promise<UpdateList> {
    return this.send<UpdateList>("POST", "/profiles/{id}/updates/reorder{mediaTypeExtension}", {
      pathParams: { id: params.id, mediaTypeExtension: extension(params.mediaTypeExtension) },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET /profiles/{id}/updates/sent` — updates already sent from a profile. */
  getSentUpdates(params: IdParams & PagingParams, options: RequestOptions = {}): Promise<UpdateList> {
    return this.send<UpdateList>("GET", "/profiles/{id}/updates/sent{mediaTypeExtension}", {
      pathParams: { id: params.id, mediaTypeExtension: extension(params.mediaTypeExtension) },
      query: { page: params.page, count: params.count, since: params.since, utc: params.utc },
      signal: options.signal,
    });
  }

  /** `POST /profiles/{id}/updates/shuffle` — randomize the profile queue. */
  shuffleUpdates(params: IdParams, options: RequestOptions = {}): Promise<UpdateList> {
    return this.send<UpdateList>("POST", "/profiles/{id}/updates/shuffle{mediaTypeExtension}", {
      pathParams: { id: params.id, mediaTypeExtension: extension(params.mediaTypeExtension) },
      signal: options.signal,
    });
  }

  /** `GET /profiles/{id}` — details of a single profile. */
  getProfile(params: IdParams, options: RequestOptions = {}): Promise<Profile> {
    return this.send<Profile>("GET", "/profiles/{id}{mediaTypeExtension}", {
      pathParams: { id: params.id, mediaTypeExtension: extension(params.mediaTypeExtension) },
      signal: options.signal,
    });
  }

  /** `GET /profiles` — profiles connected to the account. */
  getProfiles(params: ExtensionParams = {}, options: RequestOptions = {}): Promise<ProfileSummary[]> {
    return this.send<ProfileSummary[]>("GET", "/profiles{mediaTypeExtension}", {
      pathParams: { mediaTypeExtension: extension(params.mediaTypeExtension) },
      signal: options.signal,
    });
  }

  /** `POST /updates/create` — create one or more status updates. */
  createUpdate(params: ExtensionParams & { body?: UpdateBody }, options: RequestOptions = {}): Promise<NewUpdate> {
    return this.send<NewUpdate>("POST", "/updates/create{mediaTypeExtension}", {
      pathParams: { mediaTypeExtension: extension(params.mediaTypeExtension) },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `POST /updates/{id}/destroy` — permanently delete an update. */
  destroyUpdate(params: IdParams, options: RequestOptions = {}): Promise<Success> {
    return this.send<Success>("POST", "/updates/{id}/destroy{mediaTypeExtension}", {
      pathParams: { id: params.id, mediaTypeExtension: extension(params.mediaTypeExtension) },
      signal: options.signal,
    });
  }

  /** `GET /updates/{id}/interactions` — interactions with a sent update. */
  getUpdateInteractions(
    params: IdParams & { event: string; page?: number; count?: number },
    options: RequestOptions = {}
  ): Promise<Interactions> {
    return this.send<Interactions>("GET", "/updates/{id}/interactions{mediaTypeExtension}", {
      pathParams: { id: params.id, mediaTypeExtension: extension(params.mediaTypeExtension) },
      query: { event: params.event, page: params.page, count: params.count },
      signal: options.signal,
    });
  }

  /** `POST /updates/{id}/move_to_top` — move an update to the top of the queue. */
  moveUpdateToTop(params: IdParams, options: RequestOptions = {}): Promise<Update> {
    return this.send<Update>("POST", "/updates/{id}/move_to_top{mediaTypeExtension}", {
      pathParams: { id: params.id, mediaTypeExtension: extension(params.mediaTypeExtension) },
      signal: options.signal,
    });
  }

  /** `POST /updates/{id}/share` — share a pending update immediately. */
  shareUpdate(params: IdParams, options: RequestOptions = {}): Promise<Success> {
    return this.send<Success>("POST", "/updates/{id}/share{mediaTypeExtension}", {
      pathParams: { id: params.id, mediaTypeExtension: extension(params.mediaTypeExtension) },
      signal: options.signal,
    });
  }

  /** `POST /updates/{id}/update` — edit an existing update. */
  editUpdate(params: IdParams & { body?: UpdateBody }, options: RequestOptions = {}): Promise<IndividualUpdate> {
    return this.send<IndividualUpdate>("POST", "/updates/{id}/update{mediaTypeExtension}", {
      pathParams: { id: params.id, mediaTypeExtension: extension(params.mediaTypeExtension) },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET /updates/{id}` — a single update. */
  getUpdate(params: IdParams, options: RequestOptions = {}): Promise<Update> {
    return this.send<Update>("GET", "/updates/{id}{mediaTypeExtension}", {
      pathParams: { id: params.id, mediaTypeExtension: extension(params.mediaTypeExtension) },
      signal: options.signal,
    });
  }

  /** `GET /user` — the authenticated user. */
  getUser(params: ExtensionParams = {}, options: RequestOptions = {}): Promise<User> {
    return this.send<User>("GET", "/user{mediaTypeExtension}", {
      pathParams: { mediaTypeExtension: extension(params.mediaTypeExtension) },
      signal: options.signal,
    });
  }

  private async send<T>(method: string, pathTemplate: string, opts: SendOptions = {}): Promise<T> {
    const url = this.buildUrl(pathTemplate, opts.pathParams, opts.query);
    let attempt = 0;
    let lastError: unknown = null;

    while (attempt <= this.maxRetries) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      opts.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (opts.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(opts.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const payload = parsePayload(text);

        if (response.ok) {
          if (typeof payload === "string" && text.length > 0) {
            throw new ApiError("Malformed JSON response", response.status, text);
          }
          return payload as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await delay(this.retryDelay(response, attempt));
          attempt += 1;
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, payload);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          attempt += 1;
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        opts.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
