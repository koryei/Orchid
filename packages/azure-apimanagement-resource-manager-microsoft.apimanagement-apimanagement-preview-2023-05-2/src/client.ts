/**
 * Zero-dependency TypeScript SDK for the Azure API Management Groups API
 * (2023-05-01-preview).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-2.json`.
 */
import type {
  ApiErrorBody,
  GroupCollection,
  GroupContract,
  GroupCreateParameters,
  GroupUpdateParameters,
  ListQueryOptions,
  UserCollection,
  UserContract,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link ApiManagementGroupsClient}. */
export interface ApiManagementGroupsClientOptions {
  /** Management endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure AD access token (or a supplier for refreshable credentials). */
  token?: string;
  /** Async token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Azure subscription identifier. */
  subscriptionId?: string;
  /** Default `api-version`, defaults to `2023-05-01-preview`. */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: BodyInit | unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class ApiManagementError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiManagementError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2023-05-01-preview";
const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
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

function isRetryable(err: unknown): boolean {
  if (err instanceof ApiManagementError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Azure API Management Groups API. */
export class ApiManagementGroupsClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  readonly apiVersion: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ApiManagementGroupsClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof ApiManagementError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string") {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new ApiManagementError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  private pathParams(resourceGroupName: string, serviceName: string): Record<string, string> {
    if (this.subscriptionId.length === 0) {
      throw new Error("subscriptionId is required for this operation");
    }
    return { subscriptionId: this.subscriptionId, resourceGroupName, serviceName };
  }

  private query(options: ListQueryOptions = {}): Record<string, string | number | undefined> {
    return {
      $filter: options.filter,
      $top: options.top,
      $skip: options.skip,
      "api-version": this.apiVersion,
    };
  }

  // ---- Group --------------------------------------------------------------

  /** `GET .../service/{serviceName}/groups` - Lists groups. */
  listGroups(resourceGroupName: string, serviceName: string, options: ListQueryOptions = {}): Promise<GroupCollection> {
    return this.request<GroupCollection>("GET", `${SERVICE_PREFIX}/groups`, {
      pathParams: this.pathParams(resourceGroupName, serviceName),
      query: this.query(options),
    });
  }

  /** `GET .../service/{serviceName}/groups/{groupId}` - Gets a group. */
  getGroup(resourceGroupName: string, serviceName: string, groupId: string): Promise<GroupContract> {
    return this.request<GroupContract>("GET", `${SERVICE_PREFIX}/groups/{groupId}`, {
      pathParams: { ...this.pathParams(resourceGroupName, serviceName), groupId },
      query: this.query(),
    });
  }

  /** `HEAD .../service/{serviceName}/groups/{groupId}` - Gets the group entity tag. */
  getGroupEntityTag(resourceGroupName: string, serviceName: string, groupId: string): Promise<void> {
    return this.request<void>("HEAD", `${SERVICE_PREFIX}/groups/{groupId}`, {
      pathParams: { ...this.pathParams(resourceGroupName, serviceName), groupId },
      query: this.query(),
    });
  }

  /** `PUT .../service/{serviceName}/groups/{groupId}` - Creates or updates a group. */
  createOrUpdateGroup(
    resourceGroupName: string,
    serviceName: string,
    groupId: string,
    body: GroupCreateParameters,
    ifMatch?: string
  ): Promise<GroupContract> {
    return this.request<GroupContract>("PUT", `${SERVICE_PREFIX}/groups/{groupId}`, {
      pathParams: { ...this.pathParams(resourceGroupName, serviceName), groupId },
      query: this.query(),
      headers: ifMatch ? { "If-Match": ifMatch } : undefined,
      body,
    });
  }

  /** `PATCH .../service/{serviceName}/groups/{groupId}` - Updates a group. */
  updateGroup(
    resourceGroupName: string,
    serviceName: string,
    groupId: string,
    body: GroupUpdateParameters,
    ifMatch: string
  ): Promise<GroupContract> {
    return this.request<GroupContract>("PATCH", `${SERVICE_PREFIX}/groups/{groupId}`, {
      pathParams: { ...this.pathParams(resourceGroupName, serviceName), groupId },
      query: this.query(),
      headers: { "If-Match": ifMatch },
      body,
    });
  }

  /** `DELETE .../service/{serviceName}/groups/{groupId}` - Deletes a group. */
  deleteGroup(resourceGroupName: string, serviceName: string, groupId: string, ifMatch: string): Promise<void> {
    return this.request<void>("DELETE", `${SERVICE_PREFIX}/groups/{groupId}`, {
      pathParams: { ...this.pathParams(resourceGroupName, serviceName), groupId },
      query: this.query(),
      headers: { "If-Match": ifMatch },
    });
  }

  // ---- GroupUser ----------------------------------------------------------

  /** `GET .../groups/{groupId}/users` - Lists users of a group. */
  listGroupUsers(
    resourceGroupName: string,
    serviceName: string,
    groupId: string,
    options: ListQueryOptions = {}
  ): Promise<UserCollection> {
    return this.request<UserCollection>("GET", `${SERVICE_PREFIX}/groups/{groupId}/users`, {
      pathParams: { ...this.pathParams(resourceGroupName, serviceName), groupId },
      query: this.query(options),
    });
  }

  /** `HEAD .../groups/{groupId}/users/{userId}` - Checks a user is in the group. */
  checkGroupUserExists(resourceGroupName: string, serviceName: string, groupId: string, userId: string): Promise<void> {
    return this.request<void>("HEAD", `${SERVICE_PREFIX}/groups/{groupId}/users/{userId}`, {
      pathParams: { ...this.pathParams(resourceGroupName, serviceName), groupId, userId },
      query: this.query(),
    });
  }

  /** `PUT .../groups/{groupId}/users/{userId}` - Adds a user to the group. */
  addGroupUser(resourceGroupName: string, serviceName: string, groupId: string, userId: string): Promise<UserContract> {
    return this.request<UserContract>("PUT", `${SERVICE_PREFIX}/groups/{groupId}/users/{userId}`, {
      pathParams: { ...this.pathParams(resourceGroupName, serviceName), groupId, userId },
      query: this.query(),
    });
  }

  /** `DELETE .../groups/{groupId}/users/{userId}` - Removes a user from the group. */
  removeGroupUser(resourceGroupName: string, serviceName: string, groupId: string, userId: string): Promise<void> {
    return this.request<void>("DELETE", `${SERVICE_PREFIX}/groups/{groupId}/users/{userId}`, {
      pathParams: { ...this.pathParams(resourceGroupName, serviceName), groupId, userId },
      query: this.query(),
    });
  }
}

/** Narrowing helper for Azure management error payloads. */
export function isApiErrorBody(value: unknown): value is ApiErrorBody {
  return typeof value === "object" && value !== null && "message" in value;
}

export { SDK_ENDPOINTS, SDK_ENDPOINTS_BY_KEY } from "./endpoints";
