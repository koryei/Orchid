/**
 * Zero-dependency TypeScript SDK for the Azure API Management User service
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-19`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const USER_PATH = `${SERVICE_PATH}/users/{userId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${SERVICE_PATH}/users`, operationId: "User_ListByService" },
  { method: "HEAD", path: USER_PATH, operationId: "User_GetEntityTag" },
  { method: "GET", path: USER_PATH, operationId: "User_Get" },
  { method: "PUT", path: USER_PATH, operationId: "User_CreateOrUpdate" },
  { method: "PATCH", path: USER_PATH, operationId: "User_Update" },
  { method: "DELETE", path: USER_PATH, operationId: "User_Delete" },
  { method: "POST", path: `${USER_PATH}/generateSsoUrl`, operationId: "User_GenerateSsoUrl" },
  { method: "GET", path: `${USER_PATH}/groups`, operationId: "UserGroup_List" },
  { method: "GET", path: `${USER_PATH}/subscriptions`, operationId: "UserSubscription_List" },
  { method: "GET", path: `${USER_PATH}/subscriptions/{sid}`, operationId: "UserSubscription_Get" },
  { method: "GET", path: `${USER_PATH}/identities`, operationId: "UserIdentities_List" },
  { method: "POST", path: `${USER_PATH}/token`, operationId: "User_GetSharedAccessToken" },
  { method: "POST", path: `${USER_PATH}/confirmations/password/send`, operationId: "UserConfirmationPassword_Send" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON payload returned by the management API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** JSON object payload accepted or returned by the management API. */
export type JsonObject = Record<string, unknown>;

/** Resource identifiers shared by every operation. */
export interface ServicePathParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Resource identifiers for the operations scoped to a single user. */
export interface UserPathParams extends ServicePathParams {
  userId: string;
}

/** Paging and filter parameters supported by the list operations. */
export interface ListParams {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Constructor options for {@link ApiManagementClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure AD bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** `api-version` query parameter (default `2022-09-01-preview`). */
  apiVersion?: string;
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

/** Outcome of a HEAD request: the ETag carried by the response. */
export interface EntityTagResult {
  readonly etag: string | null;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2022-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Encode one path parameter, rejecting traversal segments. */
function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
    throw new Error(`Invalid path parameter: ${value}`);
  }
  return encodeURIComponent(value);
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

interface RequestSpec {
  readonly method: string;
  readonly path: string;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
  readonly options?: RequestOptions;
}

/**
 * Typed client for the Azure API Management User operations.
 *
 * @example
 * const client = new ApiManagementClient({ accessToken: process.env.AZURE_TOKEN });
 * const users = await client.listUsers({ subscriptionId, resourceGroupName, serviceName });
 */
export class ApiManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../users` — lists a collection of registered users. */
  async listUsers(
    params: ServicePathParams & ListParams & { expandGroups?: boolean },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "GET",
      path: `${this.servicePath(params)}/users`,
      query: { $filter: params.filter, $top: params.top, $skip: params.skip, expandGroups: params.expandGroups },
      options,
    });
  }

  /** `HEAD .../users/{userId}` — entity state (ETag) of the user. */
  async getUserEntityTag(params: UserPathParams, options: RequestOptions = {}): Promise<EntityTagResult> {
    const response = await this.send({
      method: "HEAD",
      path: this.userPath(params),
      options,
    });
    return { etag: response.headers.get("ETag") };
  }

  /** `GET .../users/{userId}` — details of the user. */
  async getUser(params: UserPathParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>({ method: "GET", path: this.userPath(params), options });
  }

  /** `PUT .../users/{userId}` — creates or updates a user. */
  async createOrUpdateUser(
    params: UserPathParams & { body: JsonObject; notify?: boolean; ifMatch?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "PUT",
      path: this.userPath(params),
      query: { notify: params.notify },
      body: params.body,
      headers: conditional(params.ifMatch),
      options,
    });
  }

  /** `PATCH .../users/{userId}` — updates the details of a user. */
  async updateUser(
    params: UserPathParams & { body: JsonObject; ifMatch: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "PATCH",
      path: this.userPath(params),
      body: params.body,
      headers: conditional(params.ifMatch, true),
      options,
    });
  }

  /** `DELETE .../users/{userId}` — deletes a specific user. */
  async deleteUser(
    params: UserPathParams & {
      ifMatch: string;
      deleteSubscriptions?: boolean;
      notify?: boolean;
      appType?: string;
    },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send({
      method: "DELETE",
      path: this.userPath(params),
      query: { deleteSubscriptions: params.deleteSubscriptions, notify: params.notify, appType: params.appType },
      headers: conditional(params.ifMatch, true),
      options,
    });
  }

  /** `POST .../users/{userId}/generateSsoUrl` — SSO redirection URL. */
  async generateSsoUrl(params: UserPathParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>({ method: "POST", path: `${this.userPath(params)}/generateSsoUrl`, options });
  }

  /** `GET .../users/{userId}/groups` — groups of the user. */
  async listUserGroups(params: UserPathParams & ListParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "GET",
      path: `${this.userPath(params)}/groups`,
      query: { $filter: params.filter, $top: params.top, $skip: params.skip },
      options,
    });
  }

  /** `GET .../users/{userId}/subscriptions` — subscriptions of the user. */
  async listUserSubscriptions(params: UserPathParams & ListParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "GET",
      path: `${this.userPath(params)}/subscriptions`,
      query: { $filter: params.filter, $top: params.top, $skip: params.skip },
      options,
    });
  }

  /** `GET .../users/{userId}/subscriptions/{sid}` — one subscription of the user. */
  async getUserSubscription(params: UserPathParams & { sid: string }, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "GET",
      path: `${this.userPath(params)}/subscriptions/${segment(params.sid)}`,
      options,
    });
  }

  /** `GET .../users/{userId}/identities` — identities of the user. */
  async listUserIdentities(params: UserPathParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>({ method: "GET", path: `${this.userPath(params)}/identities`, options });
  }

  /** `POST .../users/{userId}/token` — shared access authorization token. */
  async getSharedAccessToken(
    params: UserPathParams & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>({
      method: "POST",
      path: `${this.userPath(params)}/token`,
      body: params.body,
      options,
    });
  }

  /** `POST .../users/{userId}/confirmations/password/send` — sends the confirmation. */
  async sendPasswordConfirmation(
    params: UserPathParams & { appType?: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send({
      method: "POST",
      path: `${this.userPath(params)}/confirmations/password/send`,
      query: { appType: params.appType },
      options,
    });
  }

  private servicePath(params: ServicePathParams): string {
    return `/subscriptions/${segment(params.subscriptionId)}/resourceGroups/${segment(params.resourceGroupName)}/providers/Microsoft.ApiManagement/service/${segment(params.serviceName)}`;
  }

  private userPath(params: UserPathParams): string {
    return `${this.servicePath(params)}/users/${segment(params.userId)}`;
  }

  private async request<T>(spec: RequestSpec): Promise<T> {
    const response = await this.send(spec);
    const text = await response.text();
    const parsed = parseBody(text, response.ok);
    if (response.status === 204 || parsed === undefined) {
      return undefined as T;
    }
    return parsed as T;
  }

  private async send(spec: RequestSpec): Promise<Response> {
    const url = this.buildUrl(spec.path, spec.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.options?.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(spec.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        if (spec.body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method: spec.method, headers, signal: controller.signal };
        if (spec.body !== undefined) {
          init.body = JSON.stringify(spec.body);
        }
        const response = await this.fetchFn(url, init);

        if (response.ok) {
          return response;
        }
        const text = await response.text();
        const parsed = parseBody(text, false);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${spec.method} ${spec.path}`, response.status, parsed);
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
        spec.options?.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${spec.method} ${spec.path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

function conditional(ifMatch: string | undefined, required = false): Record<string, string> {
  if (ifMatch === undefined) {
    if (required) {
      throw new Error("If-Match header value is required");
    }
    return {};
  }
  return { "If-Match": ifMatch };
}

/** Convenience factory mirroring `new ApiManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): ApiManagementClient {
  return new ApiManagementClient(options);
}
