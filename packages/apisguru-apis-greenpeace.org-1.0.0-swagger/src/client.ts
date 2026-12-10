/**
 * Zero-dependency TypeScript SDK for the Greenpeace Greenwire Public API
 * (`apisguru-apis-greenpeace.org-1.0.0-swagger`).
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
  { method: "GET", path: "/events", operationId: "get_events" },
  { method: "GET", path: "/events/{UUID}", operationId: "get_events_UUID" },
  { method: "GET", path: "/groups", operationId: "get_groups" },
  { method: "GET", path: "/groups/{UUID}", operationId: "get_groups_UUID" },
  { method: "GET", path: "/volunteers", operationId: "get_volunteers" },
  { method: "GET", path: "/volunteers/{UUID}", operationId: "get_volunteers_UUID" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Pagination metadata returned in every response header. */
export interface Pagination {
  readonly limit?: number;
  readonly page?: number;
  readonly total?: number;
}

/** Success envelope header shared by every 200 response. */
export interface HeaderSuccess {
  readonly code?: string;
  readonly error?: null;
  readonly id?: number;
  readonly pagination?: Pagination;
  readonly resources?: ResourceType;
  readonly status?: number;
}

/** Error envelope header returned by 400 responses. */
export interface HeaderError {
  readonly code?: string;
  readonly error?: string;
  readonly id?: number;
  readonly pagination?: Record<string, unknown>;
  readonly resources?: ResourceType;
  readonly status?: number;
}

/** Name of the requested object/model/resource. */
export type ResourceType = "group" | "groups" | "event" | "events" | "volunteer" | "volunteers";

/** Geo coordinates of a location. */
export interface Coordinates {
  readonly latitude?: string;
  readonly longitude?: string;
}

/** Full postal address of a group or event. */
export interface Location {
  readonly city?: string;
  readonly coordinates?: Coordinates;
  readonly country?: string;
  readonly postcode?: string;
  readonly state?: string;
  readonly streetname?: string;
}

/** Lightweight location carrying only the ISO 3166-1 alpha-2 country code. */
export interface LocationSimple {
  readonly country?: string;
}

/** Group type enumeration of the Greenwire platform. */
export type GroupType =
  | "Country group"
  | "Campaign Project group"
  | "Local group"
  | "Discussion group"
  | "Interest group"
  | "Skills-based group";

/** Compact group reference embedded in events. */
export interface GroupLite {
  readonly name?: string;
  readonly serial?: string;
  readonly uuid?: string;
}

/** Compact volunteer reference embedded in events. */
export interface VolunteerLite {
  readonly serial?: string;
  readonly uuid?: string;
}

/** A Greenwire volunteer. */
export interface Volunteer {
  readonly avatar?: string;
  readonly locations?: readonly LocationSimple[];
  readonly uuid?: string;
}

/** A Greenwire group. */
export interface Group {
  readonly created?: string;
  readonly description?: string;
  readonly group_type?: GroupType;
  readonly location?: Location;
  readonly mission?: string;
  readonly modified?: string;
  readonly name?: string;
  readonly picture?: string;
  readonly serial?: string;
  readonly uuid?: string;
}

/** A Greenwire event. */
export interface Event {
  readonly created?: string;
  readonly description?: string;
  readonly end_date?: string;
  readonly groups?: readonly GroupLite[];
  readonly location?: Location;
  readonly modified?: string;
  readonly name?: string;
  readonly organizers?: readonly VolunteerLite[];
  readonly picture?: string;
  readonly serial?: string;
  readonly start_date?: string;
  readonly uuid?: string;
}

/** Collection response envelope (`body` array). */
export interface CollectionResponse<T> {
  readonly body?: readonly T[];
  readonly header?: HeaderSuccess;
}

/** Single-resource response envelope (`data` object). */
export interface ItemResponse<T> {
  readonly data?: T;
  readonly body?: T;
  readonly header?: HeaderSuccess;
}

/** Query parameters accepted by `GET /events`. */
export interface EventsParams {
  /** The site the events belong to, e.g. `netherlands`. */
  domain: string;
  /** The number of desired records. */
  limit?: string;
}

/** Query parameters accepted by `GET /groups`. */
export interface GroupsParams {
  /** The site the groups belong to, e.g. `netherlands`. */
  domain: string;
  /** The number of desired records. */
  limit?: string;
}

/** Query parameters accepted by `GET /volunteers`. */
export interface VolunteersParams {
  /** The site the volunteers are registered on, e.g. `netherlands`. */
  domain: string;
  /** The number of desired records. Default is 5. */
  limit?: string;
  /** `1` or `0`. Filter on people that have the default avatar or not. */
  must_have_default_avatar?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://greenwire.greenpeace.org/api/public";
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

function encodePathSegment(value: string): string {
  if (!value) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Greenpeace Greenwire Public API.
 *
 * @example
 * const client = new OrchidClient();
 * const groups = await client.getGroups({ domain: "netherlands", limit: "10" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** `GET /events` — upcoming events for a domain. */
  async getEvents(params: EventsParams, options: RequestOptions = {}): Promise<CollectionResponse<Event>> {
    return this.request<CollectionResponse<Event>>(
      "GET",
      "/events",
      { domain: params.domain, limit: params.limit },
      options
    );
  }

  /** `GET /events/{UUID}` — one event by UUID. */
  async getEvent(uuid: string, options: RequestOptions = {}): Promise<ItemResponse<Event>> {
    return this.request<ItemResponse<Event>>("GET", `/events/${encodePathSegment(uuid)}`, {}, options);
  }

  /** `GET /groups` — groups for a domain. */
  async getGroups(params: GroupsParams, options: RequestOptions = {}): Promise<CollectionResponse<Group>> {
    return this.request<CollectionResponse<Group>>(
      "GET",
      "/groups",
      { domain: params.domain, limit: params.limit },
      options
    );
  }

  /** `GET /groups/{UUID}` — one group by UUID. */
  async getGroup(uuid: string, options: RequestOptions = {}): Promise<ItemResponse<Group>> {
    return this.request<ItemResponse<Group>>("GET", `/groups/${encodePathSegment(uuid)}`, {}, options);
  }

  /** `GET /volunteers` — volunteers for a domain. */
  async getVolunteers(
    params: VolunteersParams,
    options: RequestOptions = {}
  ): Promise<CollectionResponse<Volunteer>> {
    return this.request<CollectionResponse<Volunteer>>(
      "GET",
      "/volunteers",
      {
        domain: params.domain,
        limit: params.limit,
        must_have_default_avatar:
          params.must_have_default_avatar === undefined
            ? undefined
            : params.must_have_default_avatar
              ? "1"
              : "0",
      },
      options
    );
  }

  /** `GET /volunteers/{UUID}` — one volunteer by UUID. */
  async getVolunteer(uuid: string, options: RequestOptions = {}): Promise<ItemResponse<Volunteer>> {
    return this.request<ItemResponse<Volunteer>>(
      "GET",
      `/volunteers/${encodePathSegment(uuid)}`,
      {},
      options
    );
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
