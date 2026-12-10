/**
 * Zero-dependency TypeScript SDK for the Vonage Conversation API
 * (`apisguru-apis-nexmo.com-conversation.v2-1.0.1-openapi`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/conversations", operationId: "get-conversations" },
  { method: "GET", path: "/conversations/{conversation_id}/events", operationId: "get-events" },
  { method: "GET", path: "/conversations/{conversation_id}/members", operationId: "get-members" },
  { method: "GET", path: "/users", operationId: "get-users" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Sort direction accepted by every list endpoint. */
export type SortOrder = "asc" | "desc";

/** Cursor pagination shared by every list endpoint. */
export interface PaginationParams {
  /** Number of results per page (default 10, maximum 100). */
  pageSize?: number;
  /** Show the most (`desc`) / least (`asc`) recently created entries first. */
  order?: SortOrder;
  /** Opaque cursor taken from `_links.next.href` of a previous response. */
  cursor?: string;
}

/** Parameters for `GET /conversations`. */
export interface ListConversationsParams extends PaginationParams {
  /** Only conversations created after this ISO8601 date. */
  dateStart?: string;
  /** Only conversations created before this ISO8601 date. */
  dateEnd?: string;
}

/** Parameters for `GET /conversations/{conversation_id}/events`. */
export interface ListEventsParams extends PaginationParams {
  /** The ID of the conversation. */
  conversationId: string;
  /** The ID to start returning events at. */
  startId?: string;
  /** The ID to stop returning events at. */
  endId?: string;
  /** The type of event to search for. */
  eventType?: string;
}

/** Parameters for `GET /conversations/{conversation_id}/members`. */
export interface ListMembersParams extends PaginationParams {
  /** The ID of the conversation. */
  conversationId: string;
}

/** Hypermedia link block returned by the API. */
export interface Links {
  readonly self?: { readonly href?: string };
  readonly first?: { readonly href?: string };
  readonly next?: { readonly href?: string };
  readonly prev?: { readonly href?: string };
}

/** A conversation summary as returned by the list endpoint. */
export interface ConversationSummary {
  readonly id?: string;
  readonly name?: string;
  readonly display_name?: string;
  readonly image_url?: string;
  readonly timestamp?: { readonly created?: string };
  readonly _links?: Links;
}

/** A user summary as returned by the list endpoint. */
export interface UserSummary {
  readonly id?: string;
  readonly name?: string;
  readonly _links?: Links;
}

/** A membership summary as returned by the list endpoint. */
export interface MemberSummary {
  readonly id?: string;
  readonly name?: string;
  readonly display_name?: string;
  readonly state?: "INVITED" | "JOINED";
  readonly user_id?: string;
  readonly _links?: Links;
  readonly channel?: { readonly type?: string };
  readonly initiator?: {
    readonly invited?: { readonly is_system?: boolean };
    readonly joined?: { readonly is_system?: boolean };
  };
  readonly media?: {
    readonly audio_settings?: {
      readonly earmuffed?: boolean;
      readonly enabled?: boolean;
      readonly muted?: boolean;
    };
  };
  readonly timestamp?: {
    readonly invited?: string;
    readonly joined?: string;
    readonly left?: string;
  };
}

/** An event of any supported type. */
export interface ConversationEvent {
  readonly id?: number;
  readonly from?: string;
  readonly type?: string;
  readonly timestamp?: string;
  readonly body?: unknown;
  readonly conversation_id?: string;
  readonly _links?: Links;
}

/** Envelope shared by every paginated list response. */
export interface PagedResponse<T> {
  readonly page_size?: number;
  readonly cursor?: string;
  readonly _links?: Links;
  readonly _embedded?: { readonly data?: { readonly [key: string]: readonly T[] | undefined } };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token (a Vonage JWT) sent as `Authorization: Bearer <token>`. */
  bearerToken?: string;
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

const DEFAULT_BASE_URL = "https://api.nexmo.com/v0.2";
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

function paginationQuery(params: PaginationParams): Record<string, QueryValue> {
  return { page_size: params.pageSize, order: params.order, cursor: params.cursor };
}

/**
 * Typed client for the Vonage Conversation API.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: process.env.VONAGE_JWT });
 * const users = await client.listUsers({ pageSize: 20 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.bearerToken = options.bearerToken;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /conversations` — list conversations, newest or oldest first. */
  listConversations(
    params: ListConversationsParams = {},
    options: RequestOptions = {}
  ): Promise<PagedResponse<ConversationSummary>> {
    return this.request<PagedResponse<ConversationSummary>>(
      "GET",
      "/conversations",
      { ...paginationQuery(params), date_start: params.dateStart, date_end: params.dateEnd },
      options
    );
  }

  /** `GET /conversations/{conversation_id}/events` — list the events of a conversation. */
  listEvents(
    params: ListEventsParams,
    options: RequestOptions = {}
  ): Promise<PagedResponse<ConversationEvent>> {
    return this.request<PagedResponse<ConversationEvent>>(
      "GET",
      `/conversations/${encodeURIComponent(params.conversationId)}/events`,
      {
        ...paginationQuery(params),
        start_id: params.startId,
        end_id: params.endId,
        event_type: params.eventType,
      },
      options
    );
  }

  /** `GET /conversations/{conversation_id}/members` — list the members of a conversation. */
  listMembers(
    params: ListMembersParams,
    options: RequestOptions = {}
  ): Promise<PagedResponse<MemberSummary>> {
    return this.request<PagedResponse<MemberSummary>>(
      "GET",
      `/conversations/${encodeURIComponent(params.conversationId)}/members`,
      paginationQuery(params),
      options
    );
  }

  /** `GET /users` — list users. */
  listUsers(
    params: PaginationParams = {},
    options: RequestOptions = {}
  ): Promise<PagedResponse<UserSummary>> {
    return this.request<PagedResponse<UserSummary>>("GET", "/users", paginationQuery(params), options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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
        if (this.bearerToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
