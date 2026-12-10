/**
 * Zero-dependency TypeScript SDK for the Azure API Management Groups API
 * (api-version 2022-09-01-preview).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

/** Default Azure Resource Manager endpoint. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** API version understood by the Azure API Management Groups preview API. */
export const DEFAULT_API_VERSION = "2022-09-01-preview";

/** Minimal fetch signature accepted by the client (injectable for tests). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A query string value accepted by list operations. */
export type QueryValue = string | number | boolean | undefined;

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  /** Caller-owned abort signal forwarded to the underlying request. */
  signal?: AbortSignal;
}

/** Construction options for {@link OrchidClient}. */
export interface ClientOptions {
  /** ARM endpoint, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** API version, defaults to {@link DEFAULT_API_VERSION}. */
  apiVersion?: string;
  /** OAuth bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Fetch implementation, defaults to the global `fetch`. */
  fetch?: FetchLike;
  /** Number of retries for throttling and transient server errors. */
  maxRetries?: number;
  /** Base exponential backoff in milliseconds. */
  baseDelayMs?: number;
  /** Per-request timeout in milliseconds (0 disables the timeout). */
  timeoutMs?: number;
}

/** Path parameters identifying an API Management service. */
export interface ServicePathParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Path parameters identifying a group inside a service. */
export interface GroupPathParams extends ServicePathParams {
  groupId: string;
}

/** Path parameters identifying a user membership inside a group. */
export interface GroupUserPathParams extends GroupPathParams {
  userId: string;
}

/** OData paging and filtering query parameters. */
export interface ListQuery {
  $filter?: string;
  $top?: number;
  $skip?: number;
}

/** Opaque entity tag returned by HEAD operations, undefined when absent. */
export type EntityTag = string | undefined;

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Error raised for any non-2xx HTTP response. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, message: string, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

interface HttpResult {
  readonly status: number;
  readonly headers: Headers;
  readonly text: string;
}

interface ExecuteOptions extends RequestOptions {
  query?: Record<string, QueryValue>;
  body?: unknown;
  ifMatch?: string;
}

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([408, 429, 500, 502, 503, 504]);
const MAX_BACKOFF_MS = 30_000;

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const GROUPS_PATH = `${SERVICE_PATH}/groups`;
const GROUP_PATH = `${GROUPS_PATH}/{groupId}`;
const GROUP_USERS_PATH = `${GROUP_PATH}/users`;
const GROUP_USER_PATH = `${GROUP_USERS_PATH}/{userId}`;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function setHeader(headers: Headers, name: string, value: string): void {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value for ${name}`);
  }
  headers.set(name, value);
}

/** Zero-dependency API Management Groups client built on Web Standards. */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;

  private readonly fetchImpl: FetchLike;
  private readonly accessToken: string | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.maxRetries = options.maxRetries ?? 3;
    this.baseDelayMs = options.baseDelayMs ?? 250;
    this.timeoutMs = options.timeoutMs ?? 60_000;
    this.fetchImpl = options.fetch ?? ((input, init) => fetch(input, init));
  }

  /** Expands `{name}` path placeholders and validates the resulting URL. */
  buildUrl(pathTemplate: string, params: Record<string, string>): URL {
    const missing: string[] = [];
    const path = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined || value === "") {
        missing.push(name);
        return "";
      }
      return encodeURIComponent(value);
    });
    const firstMissing = missing[0];
    if (firstMissing !== undefined) {
      throw new Error(`Missing path parameter: ${firstMissing}`);
    }
    const url = new URL(path, this.baseUrl);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    return url;
  }

  /** Lists a collection of groups defined within a service instance. */
  async listGroups<T = unknown>(
    params: ServicePathParams,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>("GET", GROUPS_PATH, { ...params }, { ...options, query: { ...query } });
  }

  /** Gets the entity state (ETag) version of a group. */
  async getGroupEntityTag(params: GroupPathParams, options: RequestOptions = {}): Promise<EntityTag> {
    return this.requestTag(GROUP_PATH, { ...params }, options);
  }

  /** Gets the details of a group. */
  async getGroup<T = unknown>(params: GroupPathParams, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("GET", GROUP_PATH, { ...params }, options);
  }

  /** Creates or updates a group. */
  async createOrUpdateGroup<T = unknown>(
    params: GroupPathParams,
    body: unknown,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>("PUT", GROUP_PATH, { ...params }, { ...options, body, ifMatch });
  }

  /** Updates the details of a group. */
  async updateGroup<T = unknown>(
    params: GroupPathParams,
    body: unknown,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>("PATCH", GROUP_PATH, { ...params }, { ...options, body, ifMatch });
  }

  /** Deletes a group. */
  async deleteGroup(params: GroupPathParams, ifMatch: string, options: RequestOptions = {}): Promise<void> {
    await this.execute("DELETE", GROUP_PATH, { ...params }, { ...options, ifMatch });
  }

  /** Lists a collection of users associated with a group. */
  async listGroupUsers<T = unknown>(
    params: GroupPathParams,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>("GET", GROUP_USERS_PATH, { ...params }, { ...options, query: { ...query } });
  }

  /** Checks that a user is associated with a group (false on 404). */
  async checkGroupUserExists(params: GroupUserPathParams, options: RequestOptions = {}): Promise<boolean> {
    try {
      await this.requestTag(GROUP_USER_PATH, { ...params }, options);
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        return false;
      }
      throw error;
    }
  }

  /** Adds an existing user to an existing group. */
  async addGroupUser<T = unknown>(params: GroupUserPathParams, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("PUT", GROUP_USER_PATH, { ...params }, options);
  }

  /** Removes an existing user from an existing group. */
  async removeGroupUser(params: GroupUserPathParams, options: RequestOptions = {}): Promise<void> {
    await this.execute("DELETE", GROUP_USER_PATH, { ...params }, options);
  }

  private async requestTag(
    pathTemplate: string,
    params: Record<string, string>,
    options: RequestOptions
  ): Promise<EntityTag> {
    const result = await this.execute("HEAD", pathTemplate, params, options);
    return result.headers.get("ETag") ?? undefined;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    params: Record<string, string>,
    options: ExecuteOptions = {}
  ): Promise<T> {
    const result = await this.execute(method, pathTemplate, params, options);
    if (result.text.length === 0) {
      return undefined as T;
    }
    try {
      return JSON.parse(result.text) as T;
    } catch {
      throw new Error("Malformed JSON response");
    }
  }

  private async execute(
    method: string,
    pathTemplate: string,
    params: Record<string, string>,
    options: ExecuteOptions = {}
  ): Promise<HttpResult> {
    const url = this.buildUrl(pathTemplate, params);
    url.searchParams.set("api-version", this.apiVersion);
    const query = options.query ?? {};
    for (const key of Object.keys(query)) {
      const value = query[key];
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }

    const headers = new Headers({ Accept: "application/json" });
    if (this.accessToken !== undefined) {
      setHeader(headers, "Authorization", `Bearer ${this.accessToken}`);
    }
    if (options.ifMatch !== undefined) {
      setHeader(headers, "If-Match", options.ifMatch);
    }
    let payload: string | undefined;
    if (options.body !== undefined) {
      setHeader(headers, "Content-Type", "application/json");
      payload = JSON.stringify(options.body);
    }

    const controller = new AbortController();
    const forwardAbort = (): void => controller.abort();
    const callerSignal = options.signal;
    if (callerSignal !== undefined) {
      if (callerSignal.aborted) {
        controller.abort();
      } else {
        callerSignal.addEventListener("abort", forwardAbort, { once: true });
      }
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (this.timeoutMs > 0) {
      timer = setTimeout(() => controller.abort(), this.timeoutMs);
    }

    const init: RequestInit = { method, headers, signal: controller.signal };
    if (payload !== undefined) {
      init.body = payload;
    }

    try {
      let attempt = 0;
      let response = await this.fetchImpl(url.toString(), init);
      while (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
        const retryAfter = response.headers.get("Retry-After");
        const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
        const backoff =
          Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : this.baseDelayMs * 2 ** attempt;
        await sleep(Math.min(backoff, MAX_BACKOFF_MS));
        attempt += 1;
        response = await this.fetchImpl(url.toString(), init);
      }

      const text = await response.text();
      if (!response.ok) {
        let body: unknown = text;
        if (text.length > 0) {
          try {
            body = JSON.parse(text);
          } catch {
            body = text;
          }
        }
        throw new ApiError(response.status, `HTTP ${response.status} for ${method} ${url.pathname}`, body);
      }
      return { status: response.status, headers: response.headers, text };
    } finally {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
      if (callerSignal !== undefined) {
        callerSignal.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Creates a client with the supplied options. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Manifest covering 100% of the OpenAPI operations of this specification. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: GROUPS_PATH, operationId: "Group_ListByService" },
  { method: "HEAD", path: GROUP_PATH, operationId: "Group_GetEntityTag" },
  { method: "GET", path: GROUP_PATH, operationId: "Group_Get" },
  { method: "PUT", path: GROUP_PATH, operationId: "Group_CreateOrUpdate" },
  { method: "PATCH", path: GROUP_PATH, operationId: "Group_Update" },
  { method: "DELETE", path: GROUP_PATH, operationId: "Group_Delete" },
  { method: "GET", path: GROUP_USERS_PATH, operationId: "GroupUser_List" },
  { method: "HEAD", path: GROUP_USER_PATH, operationId: "GroupUser_CheckEntityExists" },
  { method: "PUT", path: GROUP_USER_PATH, operationId: "GroupUser_Create" },
  { method: "DELETE", path: GROUP_USER_PATH, operationId: "GroupUser_Delete" },
];
