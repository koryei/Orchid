/**
 * Zero-dependency TypeScript SDK for the Google Groups Settings API
 * (`apisguru-apis-googleapis.com-groupssettings-v1-openapi`).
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
  { method: "GET", path: "/{groupUniqueId}", operationId: "groupsSettings.groups.get" },
  { method: "PATCH", path: "/{groupUniqueId}", operationId: "groupsSettings.groups.patch" },
  { method: "PUT", path: "/{groupUniqueId}", operationId: "groupsSettings.groups.update" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A group settings resource (`groupsSettings#groups`). */
export interface Groups {
  readonly kind?: string;
  readonly email?: string;
  readonly name?: string;
  readonly description?: string;
  readonly whoCanJoin?: string;
  readonly whoCanViewMembership?: string;
  readonly whoCanViewGroup?: string;
  readonly whoCanInvite?: string;
  readonly whoCanAdd?: string;
  readonly allowExternalMembers?: string;
  readonly whoCanPostMessage?: string;
  readonly allowWebPosting?: string;
  readonly primaryLanguage?: string;
  readonly maxMessageBytes?: number;
  readonly isArchived?: string;
  readonly archiveOnly?: string;
  readonly messageModerationLevel?: string;
  readonly spamModerationLevel?: string;
  readonly replyTo?: string;
  readonly customReplyTo?: string;
  readonly includeCustomFooter?: string;
  readonly customFooterText?: string;
  readonly sendMessageDenyNotification?: string;
  readonly defaultMessageDenyNotificationText?: string;
  readonly showInGroupDirectory?: string;
  readonly allowGoogleCommunication?: string;
  readonly membersCanPostAsTheGroup?: string;
  readonly messageDisplayFont?: string;
  readonly default_sender?: string;
  readonly whoCanContactOwner?: string;
  readonly whoCanLeaveGroup?: string;
  readonly whoCanApproveMembers?: string;
  readonly whoCanBanUsers?: string;
  readonly whoCanModerateMembers?: string;
  readonly whoCanModerateContent?: string;
  readonly whoCanAssistContent?: string;
  readonly whoCanDiscoverGroup?: string;
  readonly whoCanAddReferences?: string;
  readonly whoCanAssignTopics?: string;
  readonly whoCanEnterFreeFormTags?: string;
  readonly whoCanMarkDuplicate?: string;
  readonly whoCanMarkFavoriteReplyOnAnyTopic?: string;
  readonly whoCanMarkFavoriteReplyOnOwnTopic?: string;
  readonly whoCanMarkNoResponseNeeded?: string;
  readonly whoCanModifyTagsAndCategories?: string;
  readonly whoCanTakeTopics?: string;
  readonly whoCanUnassignTopic?: string;
  readonly whoCanUnmarkFavoriteReplyOnAnyTopic?: string;
  readonly whoCanApproveMessages?: string;
  readonly whoCanDeleteAnyPost?: string;
  readonly whoCanDeleteTopics?: string;
  readonly whoCanLockTopics?: string;
  readonly whoCanMakeTopicsSticky?: string;
  readonly whoCanMoveTopicsIn?: string;
  readonly whoCanMoveTopicsOut?: string;
  readonly whoCanPostAnnouncements?: string;
  readonly whoCanHideAbuse?: string;
  readonly whoCanModifyMembers?: string;
  readonly customRolesEnabledForSettingsToBeMerged?: string;
  readonly enableCollaborativeInbox?: string;
  readonly favoriteRepliesOnTop?: string;
  readonly includeInGlobalAddressList?: string;
}

/** Common Google API query parameters (`alt`, `fields`, `key`, ...). */
export interface GoogleQueryParams {
  /** Data format for the response (`atom` or `json`). */
  alt?: "atom" | "json";
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying your project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Opaque string representing a user for quota purposes (max 40 chars). */
  quotaUser?: string;
  /** Deprecated, use `quotaUser` instead. */
  userIp?: string;
}

/** Parameters accepted by {@link OrchidClient.getGroup}. */
export interface GetGroupParams extends GoogleQueryParams {
  /** The group's email address. */
  groupUniqueId: string;
}

/** Parameters accepted by {@link OrchidClient.patchGroup}. */
export interface PatchGroupParams extends GoogleQueryParams {
  /** The group's email address. */
  groupUniqueId: string;
  /** Partial group settings applied with patch semantics. */
  body: Groups;
}

/** Parameters accepted by {@link OrchidClient.updateGroup}. */
export interface UpdateGroupParams extends GoogleQueryParams {
  /** The group's email address. */
  groupUniqueId: string;
  /** Full group settings resource replacing the existing one. */
  body: Groups;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth 2.0 access token sent as an `Authorization: Bearer` header. */
  accessToken?: string;
  /** Optional API key sent as the `key` query parameter. */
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

const DEFAULT_BASE_URL = "https://www.googleapis.com/groups/v1/groups";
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

function googleQuery(params: GoogleQueryParams): Record<string, QueryValue> {
  return {
    alt: params.alt,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    userIp: params.userIp,
  };
}

/**
 * Typed client for the Google Groups Settings API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ACCESS_TOKEN });
 * const group = await client.getGroup({ groupUniqueId: "team@example.com" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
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
    return url;
  }

  /** `GET /{groupUniqueId}` — gets one group resource by id. */
  async getGroup(params: GetGroupParams, options: RequestOptions = {}): Promise<Groups> {
    return this.request<Groups>(
      "GET",
      `/${encodeURIComponent(params.groupUniqueId)}`,
      this.withKey(googleQuery(params)),
      undefined,
      options
    );
  }

  /** `PATCH /{groupUniqueId}` — updates a group with patch semantics. */
  async patchGroup(params: PatchGroupParams, options: RequestOptions = {}): Promise<Groups> {
    return this.request<Groups>(
      "PATCH",
      `/${encodeURIComponent(params.groupUniqueId)}`,
      this.withKey(googleQuery(params)),
      params.body,
      options
    );
  }

  /** `PUT /{groupUniqueId}` — updates a group resource. */
  async updateGroup(params: UpdateGroupParams, options: RequestOptions = {}): Promise<Groups> {
    return this.request<Groups>(
      "PUT",
      `/${encodeURIComponent(params.groupUniqueId)}`,
      this.withKey(googleQuery(params)),
      params.body,
      options
    );
  }

  private withKey(query: Record<string, QueryValue>): Record<string, QueryValue> {
    if (query.key === undefined) {
      query.key = this.apiKey;
    }
    return query;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
