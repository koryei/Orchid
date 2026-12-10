/**
 * Zero-dependency TypeScript SDK for the Citrix SCIM API
 * (`apisguru-apis-citrixonline.com-scim-na-swagger`).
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
  { method: "GET", path: "/Groups", operationId: "getGroups" },
  { method: "POST", path: "/Groups", operationId: "createGroup" },
  { method: "DELETE", path: "/Groups/{groupKey}", operationId: "deleteGroup" },
  { method: "GET", path: "/Groups/{groupKey}", operationId: "getGroup" },
  { method: "PATCH", path: "/Groups/{groupKey}", operationId: "updateGroup" },
  { method: "PUT", path: "/Groups/{groupKey}", operationId: "replaceGroup" },
  { method: "GET", path: "/Schemas/Users", operationId: "getUserSchema" },
  { method: "GET", path: "/ServiceProviderConfigs", operationId: "getServiceProviderConfigs" },
  { method: "GET", path: "/Users", operationId: "getUsers" },
  { method: "POST", path: "/Users", operationId: "createUsers" },
  { method: "GET", path: "/Users/me", operationId: "getMe" },
  { method: "PATCH", path: "/Users/me", operationId: "updateMe" },
  { method: "PUT", path: "/Users/me", operationId: "replaceMe" },
  { method: "DELETE", path: "/Users/{userKey}", operationId: "deleteUser" },
  { method: "GET", path: "/Users/{userKey}", operationId: "getUser" },
  { method: "PATCH", path: "/Users/{userKey}", operationId: "updateUser" },
  { method: "PUT", path: "/Users/{userKey}", operationId: "replaceUser" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A member of a group: either a group or a user. */
export interface Member {
  readonly type: "group" | "user";
  readonly value: string;
}

/** Group metadata. */
export interface GroupMetadata {
  readonly created: string;
  readonly location: string;
}

/** User metadata. */
export interface UserMetadata {
  readonly created: string;
  readonly location: string;
}

/** The full name of a user. */
export interface UserFullName {
  readonly familyName: string;
  readonly givenName: string;
}

/** Describes a group belonging to an organization. */
export interface Group {
  readonly id: string;
  readonly displayName: string;
  readonly members?: readonly Member[];
  readonly meta: GroupMetadata;
}

/** Describes the group to create or update. */
export interface GroupDefinition {
  readonly displayName: string;
  readonly members?: readonly Member[];
}

/** A collection of groups. */
export interface GroupCollection {
  readonly resources: readonly Group[];
  readonly totalResults: number;
}

/** Describes a user belonging to an organization. */
export interface User {
  readonly id: string;
  readonly displayName: string;
  readonly locale: string;
  readonly timezone: string;
  readonly userName: string;
  readonly name: UserFullName;
  readonly meta: UserMetadata;
}

/** Describes a new or updated user. */
export interface UserDefinition {
  readonly displayName?: string;
  readonly locale?: string;
  readonly name?: UserFullName;
  readonly password?: string;
  readonly timezone?: string;
  readonly userName?: string;
}

/** A collection of users. */
export interface UserCollection {
  readonly resources: readonly User[];
  readonly totalResults: number;
}

/** Describes a resource attribute. */
export interface SchemaAttribute {
  readonly name: string;
  readonly type: string;
  readonly multiValued: boolean;
  readonly description: string;
  readonly schema: string;
  readonly readOnly: boolean;
  readonly required: boolean;
  readonly caseExact: boolean;
}

/** Describes the attributes and metadata constituting a resource such as a user. */
export interface ResourceSchema {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly schema: string;
  readonly endpoint: string;
  readonly attributes: readonly SchemaAttribute[];
}

/** Whether one optional SCIM capability is supported. */
export interface SupportedFlag {
  readonly supported: boolean;
}

/** Represents the Service Provider's configuration. */
export interface ServiceProviderConfigs {
  readonly documentationUrl: string;
  readonly patch: SupportedFlag;
  readonly bulk: SupportedFlag;
  readonly filter: SupportedFlag;
  readonly changePassword: SupportedFlag;
  readonly sort: SupportedFlag;
  readonly etag: SupportedFlag;
  readonly authenticationSchemes: {
    readonly name: string;
    readonly description: string;
    readonly specUrl: string;
    readonly documentationUrl: string;
  };
  readonly xmlDataFormat: SupportedFlag;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth access token sent as `Authorization: Bearer <token>`. */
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
  /** Per-call access token overriding the client token. */
  accessToken?: string;
}

/** Query parameters accepted by the collection endpoints. */
export interface ListParams {
  filter?: string;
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

const DEFAULT_BASE_URL = "https://api.citrixonline.com/identity/v1";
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

function pathSegment(key: number | string): string {
  const raw = String(key);
  if (raw.length === 0 || /[/\\?#\s]/.test(raw) || raw === "." || raw === "..") {
    throw new Error(`Invalid path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Typed client for the Citrix SCIM API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.SCIM_TOKEN });
 * const groups = await client.getGroups({ filter: 'displayName eq "Engineering"' });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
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

  /** `GET /Groups` — queries multiple group identities in the organization domain. */
  getGroups(params: ListParams = {}, options: RequestOptions = {}): Promise<GroupCollection> {
    return this.request<GroupCollection>("GET", "/Groups", options, { filter: params.filter });
  }

  /** `POST /Groups` — creates a new organization group. */
  createGroup(body: GroupDefinition, options: RequestOptions = {}): Promise<Group> {
    return this.request<Group>("POST", "/Groups", options, undefined, body);
  }

  /** `DELETE /Groups/{groupKey}` — deletes a group from the organization. */
  deleteGroup(groupKey: number | string, options: RequestOptions = {}): Promise<void> {
    return this.keyed<void>("DELETE", "/Groups", groupKey, options);
  }

  /** `GET /Groups/{groupKey}` — queries group details in the organization domain. */
  getGroup(groupKey: number | string, options: RequestOptions = {}): Promise<Group> {
    return this.keyed<Group>("GET", "/Groups", groupKey, options);
  }

  /** `PATCH /Groups/{groupKey}` — updates one or more values of an existing group. */
  updateGroup(
    groupKey: number | string,
    body: GroupDefinition,
    options: RequestOptions = {}
  ): Promise<Group> {
    return this.keyed<Group>("PATCH", "/Groups", groupKey, options, body);
  }

  /** `PUT /Groups/{groupKey}` — replaces an existing group with a full definition. */
  replaceGroup(
    groupKey: number | string,
    body: GroupDefinition,
    options: RequestOptions = {}
  ): Promise<Group> {
    return this.keyed<Group>("PUT", "/Groups", groupKey, options, body);
  }

  /** `GET /Schemas/Users` — queries the user schema. */
  getUserSchema(options: RequestOptions = {}): Promise<ResourceSchema> {
    return this.request<ResourceSchema>("GET", "/Schemas/Users", options);
  }

  /** `GET /ServiceProviderConfigs` — queries service provider configurations. */
  getServiceProviderConfigs(options: RequestOptions = {}): Promise<ServiceProviderConfigs> {
    return this.request<ServiceProviderConfigs>("GET", "/ServiceProviderConfigs", options);
  }

  /** `GET /Users` — queries multiple user identities in the organization domain. */
  getUsers(params: ListParams = {}, options: RequestOptions = {}): Promise<UserCollection> {
    return this.request<UserCollection>("GET", "/Users", options, { filter: params.filter });
  }

  /** `POST /Users` — creates a new organization user. */
  createUsers(body: UserDefinition, options: RequestOptions = {}): Promise<User> {
    return this.request<User>("POST", "/Users", options, undefined, body);
  }

  /** `GET /Users/me` — queries the identity of the current authenticated user. */
  getMe(options: RequestOptions = {}): Promise<User> {
    return this.request<User>("GET", "/Users/me", options);
  }

  /** `PATCH /Users/me` — changes part of the current authenticated user's data. */
  updateMe(body: UserDefinition, options: RequestOptions = {}): Promise<User> {
    return this.request<User>("PATCH", "/Users/me", options, undefined, body);
  }

  /** `PUT /Users/me` — replaces the current authenticated user's definition. */
  replaceMe(body: UserDefinition, options: RequestOptions = {}): Promise<User> {
    return this.request<User>("PUT", "/Users/me", options, undefined, body);
  }

  /** `DELETE /Users/{userKey}` — deletes a user from the organization. */
  deleteUser(userKey: number | string, options: RequestOptions = {}): Promise<void> {
    return this.keyed<void>("DELETE", "/Users", userKey, options);
  }

  /** `GET /Users/{userKey}` — queries user identity in the organization domain. */
  getUser(userKey: number | string, options: RequestOptions = {}): Promise<User> {
    return this.keyed<User>("GET", "/Users", userKey, options);
  }

  /** `PATCH /Users/{userKey}` — changes a limited set of the user's data. */
  updateUser(
    userKey: number | string,
    body: UserDefinition,
    options: RequestOptions = {}
  ): Promise<User> {
    return this.keyed<User>("PATCH", "/Users", userKey, options, body);
  }

  /** `PUT /Users/{userKey}` — replaces the full user definition. */
  replaceUser(
    userKey: number | string,
    body: UserDefinition,
    options: RequestOptions = {}
  ): Promise<User> {
    return this.keyed<User>("PUT", "/Users", userKey, options, body);
  }

  private async keyed<T>(
    method: string,
    collectionPath: string,
    key: number | string,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const path = `${collectionPath}/${pathSegment(key)}`;
    return this.request<T>(method, path, options, undefined, body);
  }

  private async request<T>(
    method: string,
    path: string,
    options: RequestOptions,
    query?: Record<string, QueryValue>,
    body?: unknown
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
        const token = options.accessToken ?? this.accessToken;
        if (token !== undefined && token.length > 0) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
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
