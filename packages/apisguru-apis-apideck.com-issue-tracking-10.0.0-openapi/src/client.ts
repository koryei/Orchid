/**
 * Zero-dependency TypeScript SDK for the Apideck Issue Tracking API
 * (`apisguru-apis-apideck.com-issue-tracking-10.0.0-openapi`).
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
  { method: "GET", path: "/issue-tracking/collections", operationId: "collectionsAll" },
  {
    method: "GET",
    path: "/issue-tracking/collections/{collection_id}",
    operationId: "collectionsOne",
  },
  {
    method: "GET",
    path: "/issue-tracking/collections/{collection_id}/tags",
    operationId: "collectionTagsAll",
  },
  {
    method: "GET",
    path: "/issue-tracking/collections/{collection_id}/tickets",
    operationId: "collectionTicketsAll",
  },
  {
    method: "POST",
    path: "/issue-tracking/collections/{collection_id}/tickets",
    operationId: "collectionTicketsAdd",
  },
  {
    method: "DELETE",
    path: "/issue-tracking/collections/{collection_id}/tickets/{ticket_id}",
    operationId: "collectionTicketsDelete",
  },
  {
    method: "GET",
    path: "/issue-tracking/collections/{collection_id}/tickets/{ticket_id}",
    operationId: "collectionTicketsOne",
  },
  {
    method: "PATCH",
    path: "/issue-tracking/collections/{collection_id}/tickets/{ticket_id}",
    operationId: "collectionTicketsUpdate",
  },
  {
    method: "GET",
    path: "/issue-tracking/collections/{collection_id}/tickets/{ticket_id}/comments",
    operationId: "collectionTicketCommentsAll",
  },
  {
    method: "POST",
    path: "/issue-tracking/collections/{collection_id}/tickets/{ticket_id}/comments",
    operationId: "collectionTicketCommentsAdd",
  },
  {
    method: "DELETE",
    path: "/issue-tracking/collections/{collection_id}/tickets/{ticket_id}/comments/{id}",
    operationId: "collectionTicketCommentsDelete",
  },
  {
    method: "GET",
    path: "/issue-tracking/collections/{collection_id}/tickets/{ticket_id}/comments/{id}",
    operationId: "collectionTicketCommentsOne",
  },
  {
    method: "PATCH",
    path: "/issue-tracking/collections/{collection_id}/tickets/{ticket_id}/comments/{id}",
    operationId: "collectionTicketCommentsUpdate",
  },
  {
    method: "GET",
    path: "/issue-tracking/collections/{collection_id}/users",
    operationId: "collectionUsersAll",
  },
  {
    method: "GET",
    path: "/issue-tracking/collections/{collection_id}/users/{id}",
    operationId: "collectionUsersOne",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query object: plain values plus `deepObject` style nested filters. */
export type QueryParams = Readonly<
  Record<string, QueryValue | Readonly<Record<string, QueryValue>>>
>;

/** Path template values keyed by the OpenAPI template name. */
export type PathParams = Readonly<Record<string, string | number>>;

/** JSON object shape shared by the loosely typed OpenAPI payloads. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Apply sorting (`sort` deepObject) for collection listings. */
export type CollectionsSort = Readonly<Record<string, QueryValue>>;

/** Apply sorting (`sort` deepObject) for ticket listings. */
export type TicketsSort = Readonly<Record<string, QueryValue>>;

/** Apply sorting (`sort` deepObject) for comment listings. */
export type CommentsSort = Readonly<Record<string, QueryValue>>;

/** Filter accepted by `GET .../tickets` (`filter` deepObject). */
export type IssuesFilter = Readonly<Record<string, QueryValue | readonly string[]>>;

/** Optional unmapped key/values forwarded downstream (`pass_through` deepObject). */
export type PassThroughQuery = Readonly<Record<string, QueryValue>>;

/** A collection grouping tickets. */
export interface Collection extends JsonObject {
  readonly id?: string;
  readonly name?: string | null;
  readonly description?: string | null;
  readonly type?: string | null;
  readonly parent_id?: string | null;
}

/** A tag attached to a collection ticket. */
export interface CollectionTag extends JsonObject {
  readonly id?: string | null;
  readonly name?: string | null;
}

/** A user of a collection. */
export interface CollectionUser extends JsonObject {
  readonly id?: string | null;
  readonly name?: string | null;
  readonly first_name?: string | null;
  readonly last_name?: string | null;
  readonly email?: string | null;
}

/** A comment on a ticket. */
export interface CollectionTicketComment extends JsonObject {
  readonly id?: string;
  readonly body?: string | null;
  readonly created_by?: string | null;
}

/** A support ticket. */
export interface Ticket extends JsonObject {
  readonly id?: string;
  readonly subject?: string | null;
  readonly description?: string | null;
  readonly status?: string | null;
  readonly priority?: string | null;
  readonly collection_id?: string | null;
  readonly parent_id?: string | null;
  readonly type?: string | null;
  readonly assignees?: readonly JsonObject[];
  readonly tags?: readonly CollectionTag[];
}

/** Identifier envelope returned by write operations. */
export interface UnifiedId extends JsonObject {
  readonly id: string;
}

/** Standard Apideck response envelope. */
export interface ApideckResponse<T> extends JsonObject {
  readonly status_code?: number;
  readonly status?: string;
  readonly service?: string;
  readonly resource?: string;
  readonly operation?: string;
  readonly data?: T;
  readonly meta?: JsonObject;
  readonly links?: JsonObject;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://unify.apideck.com`. */
  baseUrl?: string;
  /** Apideck application id sent as `x-apideck-app-id`. */
  appId?: string;
  /** Apideck API key sent as a bearer `Authorization` header. */
  apiKey?: string;
  /** Consumer id sent as `x-apideck-consumer-id`. */
  consumerId?: string;
  /** Service id sent as `x-apideck-service-id`. */
  serviceId?: string;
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

/** Common listing parameters (cursor pagination, raw flag, sparse fields). */
export interface ListParams {
  readonly cursor?: string | null;
  readonly limit?: number;
  readonly raw?: boolean;
  readonly fields?: string | null;
  readonly passThrough?: PassThroughQuery;
}

/** Parameters for collection-scoped lookups. */
export interface CollectionParams {
  readonly collectionId: string;
}

/** Parameters for ticket-scoped lookups. */
export interface TicketParams extends CollectionParams {
  readonly ticketId: string;
}

/** Parameters for comment-scoped lookups. */
export interface CommentParams extends TicketParams {
  readonly id: string;
}

/** Parameters for `GET /issue-tracking/collections`. */
export interface CollectionsAllParams extends ListParams {
  readonly sort?: CollectionsSort;
}

/** Parameters for `GET /issue-tracking/collections/{collection_id}`. */
export interface CollectionsOneParams extends CollectionParams {
  readonly raw?: boolean;
  readonly fields?: string | null;
}

/** Parameters for `GET .../collections/{collection_id}/tags`. */
export interface CollectionTagsAllParams extends ListParams {
  readonly collectionId: string;
}

/** Parameters for `GET .../collections/{collection_id}/tickets`. */
export interface CollectionTicketsAllParams extends ListParams {
  readonly collectionId: string;
  readonly sort?: TicketsSort;
  readonly filter?: IssuesFilter;
}

/** Parameters for `POST .../collections/{collection_id}/tickets`. */
export interface CollectionTicketsAddParams extends CollectionParams {
  readonly ticket: Ticket;
  readonly raw?: boolean;
}

/** Parameters for `DELETE .../tickets/{ticket_id}`. */
export interface CollectionTicketsDeleteParams extends TicketParams {
  readonly raw?: boolean;
}

/** Parameters for `GET .../tickets/{ticket_id}`. */
export interface CollectionTicketsOneParams extends TicketParams {
  readonly raw?: boolean;
  readonly fields?: string | null;
}

/** Parameters for `PATCH .../tickets/{ticket_id}`. */
export interface CollectionTicketsUpdateParams extends TicketParams {
  readonly ticket: Ticket;
  readonly raw?: boolean;
}

/** Parameters for `GET .../tickets/{ticket_id}/comments`. */
export interface CollectionTicketCommentsAllParams extends ListParams {
  readonly collectionId: string;
  readonly ticketId: string;
  readonly sort?: CommentsSort;
}

/** Parameters for `POST .../tickets/{ticket_id}/comments`. */
export interface CollectionTicketCommentsAddParams extends TicketParams {
  readonly comment: CollectionTicketComment;
  readonly raw?: boolean;
}

/** Parameters for `DELETE .../comments/{id}`. */
export interface CollectionTicketCommentsDeleteParams extends CommentParams {
  readonly raw?: boolean;
}

/** Parameters for `GET .../comments/{id}`. */
export interface CollectionTicketCommentsOneParams extends CommentParams {
  readonly raw?: boolean;
  readonly cursor?: string | null;
  readonly limit?: number;
  readonly fields?: string | null;
}

/** Parameters for `PATCH .../comments/{id}`. */
export interface CollectionTicketCommentsUpdateParams extends CommentParams {
  readonly comment: CollectionTicketComment;
  readonly raw?: boolean;
}

/** Parameters for `GET .../collections/{collection_id}/users`. */
export interface CollectionUsersAllParams extends ListParams {
  readonly collectionId: string;
}

/** Parameters for `GET .../collections/{collection_id}/users/{id}`. */
export interface CollectionUsersOneParams extends CollectionParams {
  readonly id: string;
  readonly raw?: boolean;
  readonly fields?: string | null;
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

const DEFAULT_BASE_URL = "https://unify.apideck.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface CallParams {
  readonly path?: PathParams;
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

interface RawResponse {
  readonly text: string;
  readonly contentType: string;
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

function fillPath(template: string, params: PathParams | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params?.[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

function appendQuery(url: URL, query: QueryParams | undefined): void {
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item === undefined || item === null || item === "") {
          continue;
        }
        url.searchParams.append(key, String(item));
      }
      continue;
    }
    if (typeof value === "object") {
      for (const [subKey, subValue] of Object.entries(value)) {
        if (subValue === undefined || subValue === null || subValue === "") {
          continue;
        }
        url.searchParams.set(`${key}[${subKey}]`, String(subValue));
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

/**
 * Typed client for the Apideck Issue Tracking API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.APIDECK_KEY, appId: "app" });
 * const collections = await client.collectionsAll({ limit: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly appId: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly consumerId: string | undefined;
  private readonly serviceId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.appId = options.appId;
    this.apiKey = options.apiKey;
    this.consumerId = options.consumerId;
    this.serviceId = options.serviceId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams?: PathParams, query?: QueryParams): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = fillPath(path.startsWith("/") ? path : `/${path}`, pathParams);
    const url = new URL(`${base}${filled}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  /** `GET /issue-tracking/collections` — list collections. */
  async collectionsAll(
    params: CollectionsAllParams = {},
    options: RequestOptions = {}
  ): Promise<ApideckResponse<readonly Collection[]>> {
    return this.requestJson("GET", "/issue-tracking/collections", {
      query: this.listQuery(params, { sort: params.sort }),
      signal: options.signal,
    });
  }

  /** `GET /issue-tracking/collections/{collection_id}` — get one collection. */
  async collectionsOne(
    params: CollectionsOneParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<Collection>> {
    return this.requestJson("GET", "/issue-tracking/collections/{collection_id}", {
      path: { collection_id: params.collectionId },
      query: { raw: params.raw, fields: params.fields },
      signal: options.signal,
    });
  }

  /** `GET .../collections/{collection_id}/tags` — list collection tags. */
  async collectionTagsAll(
    params: CollectionTagsAllParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<readonly CollectionTag[]>> {
    return this.requestJson("GET", "/issue-tracking/collections/{collection_id}/tags", {
      path: { collection_id: params.collectionId },
      query: this.listQuery(params),
      signal: options.signal,
    });
  }

  /** `GET .../collections/{collection_id}/tickets` — list tickets. */
  async collectionTicketsAll(
    params: CollectionTicketsAllParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<readonly Ticket[]>> {
    return this.requestJson("GET", "/issue-tracking/collections/{collection_id}/tickets", {
      path: { collection_id: params.collectionId },
      query: this.listQuery(params, { sort: params.sort, filter: params.filter }),
      signal: options.signal,
    });
  }

  /** `POST .../collections/{collection_id}/tickets` — create a ticket. */
  async collectionTicketsAdd(
    params: CollectionTicketsAddParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<UnifiedId>> {
    return this.requestJson("POST", "/issue-tracking/collections/{collection_id}/tickets", {
      path: { collection_id: params.collectionId },
      query: { raw: params.raw },
      body: params.ticket,
      signal: options.signal,
    });
  }

  /** `DELETE .../tickets/{ticket_id}` — delete a ticket. */
  async collectionTicketsDelete(
    params: CollectionTicketsDeleteParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<UnifiedId>> {
    return this.requestJson(
      "DELETE",
      "/issue-tracking/collections/{collection_id}/tickets/{ticket_id}",
      {
        path: { collection_id: params.collectionId, ticket_id: params.ticketId },
        query: { raw: params.raw },
        signal: options.signal,
      }
    );
  }

  /** `GET .../tickets/{ticket_id}` — get one ticket. */
  async collectionTicketsOne(
    params: CollectionTicketsOneParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<Ticket>> {
    return this.requestJson(
      "GET",
      "/issue-tracking/collections/{collection_id}/tickets/{ticket_id}",
      {
        path: { collection_id: params.collectionId, ticket_id: params.ticketId },
        query: { raw: params.raw, fields: params.fields },
        signal: options.signal,
      }
    );
  }

  /** `PATCH .../tickets/{ticket_id}` — update a ticket. */
  async collectionTicketsUpdate(
    params: CollectionTicketsUpdateParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<UnifiedId>> {
    return this.requestJson(
      "PATCH",
      "/issue-tracking/collections/{collection_id}/tickets/{ticket_id}",
      {
        path: { collection_id: params.collectionId, ticket_id: params.ticketId },
        query: { raw: params.raw },
        body: params.ticket,
        signal: options.signal,
      }
    );
  }

  /** `GET .../tickets/{ticket_id}/comments` — list comments. */
  async collectionTicketCommentsAll(
    params: CollectionTicketCommentsAllParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<readonly CollectionTicketComment[]>> {
    return this.requestJson(
      "GET",
      "/issue-tracking/collections/{collection_id}/tickets/{ticket_id}/comments",
      {
        path: { collection_id: params.collectionId, ticket_id: params.ticketId },
        query: this.listQuery(params, { sort: params.sort }),
        signal: options.signal,
      }
    );
  }

  /** `POST .../tickets/{ticket_id}/comments` — create a comment. */
  async collectionTicketCommentsAdd(
    params: CollectionTicketCommentsAddParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<UnifiedId>> {
    return this.requestJson(
      "POST",
      "/issue-tracking/collections/{collection_id}/tickets/{ticket_id}/comments",
      {
        path: { collection_id: params.collectionId, ticket_id: params.ticketId },
        query: { raw: params.raw },
        body: params.comment,
        signal: options.signal,
      }
    );
  }

  /** `DELETE .../comments/{id}` — delete a comment. */
  async collectionTicketCommentsDelete(
    params: CollectionTicketCommentsDeleteParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<UnifiedId>> {
    return this.requestJson(
      "DELETE",
      "/issue-tracking/collections/{collection_id}/tickets/{ticket_id}/comments/{id}",
      {
        path: {
          collection_id: params.collectionId,
          ticket_id: params.ticketId,
          id: params.id,
        },
        query: { raw: params.raw },
        signal: options.signal,
      }
    );
  }

  /** `GET .../comments/{id}` — get one comment. */
  async collectionTicketCommentsOne(
    params: CollectionTicketCommentsOneParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<CollectionTicketComment>> {
    return this.requestJson(
      "GET",
      "/issue-tracking/collections/{collection_id}/tickets/{ticket_id}/comments/{id}",
      {
        path: {
          collection_id: params.collectionId,
          ticket_id: params.ticketId,
          id: params.id,
        },
        query: {
          raw: params.raw,
          cursor: params.cursor,
          limit: params.limit,
          fields: params.fields,
        },
        signal: options.signal,
      }
    );
  }

  /** `PATCH .../comments/{id}` — update a comment. */
  async collectionTicketCommentsUpdate(
    params: CollectionTicketCommentsUpdateParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<UnifiedId>> {
    return this.requestJson(
      "PATCH",
      "/issue-tracking/collections/{collection_id}/tickets/{ticket_id}/comments/{id}",
      {
        path: {
          collection_id: params.collectionId,
          ticket_id: params.ticketId,
          id: params.id,
        },
        query: { raw: params.raw },
        body: params.comment,
        signal: options.signal,
      }
    );
  }

  /** `GET .../collections/{collection_id}/users` — list collection users. */
  async collectionUsersAll(
    params: CollectionUsersAllParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<readonly CollectionUser[]>> {
    return this.requestJson("GET", "/issue-tracking/collections/{collection_id}/users", {
      path: { collection_id: params.collectionId },
      query: this.listQuery(params),
      signal: options.signal,
    });
  }

  /** `GET .../collections/{collection_id}/users/{id}` — get one collection user. */
  async collectionUsersOne(
    params: CollectionUsersOneParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<CollectionUser>> {
    return this.requestJson("GET", "/issue-tracking/collections/{collection_id}/users/{id}", {
      path: { collection_id: params.collectionId, id: params.id },
      query: { raw: params.raw, fields: params.fields },
      signal: options.signal,
    });
  }

  private listQuery(
    params: ListParams,
    extra: Readonly<Record<string, QueryValue | object | undefined>> = {}
  ): QueryParams {
    return {
      cursor: params.cursor,
      limit: params.limit,
      raw: params.raw,
      fields: params.fields,
      pass_through: params.passThrough,
      ...extra,
    };
  }

  private buildHeaders(accept: string, hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.appId !== undefined) {
      headers.set("x-apideck-app-id", sanitizeHeaderValue(this.appId));
    }
    if (this.consumerId !== undefined) {
      headers.set("x-apideck-consumer-id", sanitizeHeaderValue(this.consumerId));
    }
    if (this.serviceId !== undefined) {
      headers.set("x-apideck-service-id", sanitizeHeaderValue(this.serviceId));
    }
    if (this.apiKey !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.apiKey)}`);
    }
    headers.set("Accept", accept);
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private async requestJson<T>(method: string, path: string, params: CallParams): Promise<T> {
    const url = this.buildUrl(path, params.path, params.query);
    const response = await this.send(method, url, "application/json", params.body, params.signal);
    let parsed: unknown;
    try {
      parsed = response.text.length === 0 ? undefined : JSON.parse(response.text);
    } catch {
      throw new ApiError("Malformed JSON response", 200, response.text);
    }
    return parsed as T;
  }

  private async send(
    method: string,
    url: URL,
    accept: string,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<RawResponse> {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders(accept, payload !== undefined);
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) {
          return { text, contentType: response.headers.get("Content-Type") ?? "" };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${url.pathname}`,
          response.status,
          parseBody(text)
        );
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${url.pathname}`);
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
