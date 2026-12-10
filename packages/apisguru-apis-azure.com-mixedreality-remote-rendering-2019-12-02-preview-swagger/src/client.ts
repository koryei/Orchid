/**
 * Zero-dependency TypeScript SDK for the Azure Mixed Reality Remote Rendering
 * resource-management API
 * (`apisguru-apis-azure.com-mixedreality-remote-rendering-2019-12-02-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_LIST_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.MixedReality/remoteRenderingAccounts";
const RESOURCE_GROUP_LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/remoteRenderingAccounts";
const ACCOUNT_PATH = `${RESOURCE_GROUP_LIST_PATH}/{accountName}`;
const ACCOUNT_KEYS_PATH = `${ACCOUNT_PATH}/keys`;

/** 100% of the operations defined in the Remote Rendering OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: SUBSCRIPTION_LIST_PATH,
    operationId: "RemoteRenderingAccounts_ListBySubscription",
  },
  {
    method: "GET",
    path: RESOURCE_GROUP_LIST_PATH,
    operationId: "RemoteRenderingAccounts_ListByResourceGroup",
  },
  { method: "DELETE", path: ACCOUNT_PATH, operationId: "RemoteRenderingAccounts_Delete" },
  { method: "GET", path: ACCOUNT_PATH, operationId: "RemoteRenderingAccounts_Get" },
  { method: "PATCH", path: ACCOUNT_PATH, operationId: "RemoteRenderingAccounts_Update" },
  { method: "PUT", path: ACCOUNT_PATH, operationId: "RemoteRenderingAccounts_Create" },
  { method: "GET", path: ACCOUNT_KEYS_PATH, operationId: "RemoteRenderingAccounts_GetKeys" },
  { method: "POST", path: ACCOUNT_KEYS_PATH, operationId: "RemoteRenderingAccounts_RegenerateKeys" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Properties shared by Mixed Reality accounts. */
export interface RemoteRenderingAccountProperties {
  /** Corresponding domain name of the account. */
  readonly accountDomain?: string;
  /** Unique id of the account. */
  readonly accountId?: string;
}

/** A Remote Rendering account resource. */
export interface RemoteRenderingAccount {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  /** The geo-location where the resource lives. */
  readonly location: string;
  /** Resource tags. */
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties?: RemoteRenderingAccountProperties;
}

/** Result of a resource collection request (pageable via `nextLink`). */
export interface RemoteRenderingAccountPage {
  readonly nextLink?: string;
  readonly value?: readonly RemoteRenderingAccount[];
}

/** The two developer keys of an account. */
export interface AccountKeys {
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
}

/** Which key is regenerated: `1` is the primary key, `2` the secondary key. */
export type KeySerial = 1 | 2;

/** Request body for key regeneration. */
export interface RegenerateKeyRequest {
  readonly serial?: KeySerial;
}

/** Error payload returned by the service. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: string;
}

/** Identifies an Azure subscription. */
export interface SubscriptionRef {
  readonly subscriptionId: string;
}

/** Identifies an Azure resource group inside a subscription. */
export interface ResourceGroupRef extends SubscriptionRef {
  readonly resourceGroupName: string;
}

/** Identifies a Remote Rendering account. */
export interface AccountRef extends ResourceGroupRef {
  readonly accountName: string;
}

/** Constructor options for {@link RemoteRenderingClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-12-02-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
  readonly signal?: AbortSignal;
}

/** Error thrown for non-2xx responses. */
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
const DEFAULT_API_VERSION = "2019-12-02-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

interface SendOptions {
  readonly pathParams?: Readonly<Record<string, string>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly jsonBody?: unknown;
  readonly signal?: AbortSignal;
}

interface RawResult {
  readonly status: number;
  readonly data: unknown;
}

function rejectUnsafe(value: string, what: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${what}`);
  }
  if (value.split(/[/\\]/).includes("..")) {
    throw new Error(`Path traversal segment rejected in ${what}`);
  }
  return value;
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(rejectUnsafe(value, `path parameter ${key}`));
  });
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

function accountPathParams(params: AccountRef): Record<string, string> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    accountName: params.accountName,
  };
}

/**
 * Typed client for the Azure Mixed Reality Remote Rendering API.
 *
 * @example
 * const client = new RemoteRenderingClient({ token });
 * const page = await client.listBySubscription({ subscriptionId });
 */
export class RemoteRenderingClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams?: Readonly<Record<string, string>>,
    query?: Readonly<Record<string, QueryValue>>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const filled = fillPath(path.startsWith("/") ? path : `/${path}`, pathParams ?? {});
    const url = new URL(`${base}${rejectUnsafe(filled, "path")}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, rejectUnsafe(String(value), "query"));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.MixedReality/remoteRenderingAccounts` */
  async listBySubscription(
    params: SubscriptionRef,
    options: RequestOptions = {}
  ): Promise<RemoteRenderingAccountPage> {
    return this.request<RemoteRenderingAccountPage>("GET", SUBSCRIPTION_LIST_PATH, {
      pathParams: { subscriptionId: params.subscriptionId },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/.../remoteRenderingAccounts` */
  async listByResourceGroup(
    params: ResourceGroupRef,
    options: RequestOptions = {}
  ): Promise<RemoteRenderingAccountPage> {
    return this.request<RemoteRenderingAccountPage>("GET", RESOURCE_GROUP_LIST_PATH, {
      pathParams: {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
      },
      signal: options.signal,
    });
  }

  /** `GET .../remoteRenderingAccounts/{accountName}` - retrieve an account. */
  async get(params: AccountRef, options: RequestOptions = {}): Promise<RemoteRenderingAccount> {
    return this.request<RemoteRenderingAccount>("GET", ACCOUNT_PATH, {
      pathParams: accountPathParams(params),
      signal: options.signal,
    });
  }

  /** `PUT .../remoteRenderingAccounts/{accountName}` - create or update an account. */
  async create(
    params: AccountRef,
    body: RemoteRenderingAccount,
    options: RequestOptions = {}
  ): Promise<RemoteRenderingAccount> {
    return this.request<RemoteRenderingAccount>("PUT", ACCOUNT_PATH, {
      pathParams: accountPathParams(params),
      jsonBody: body,
      signal: options.signal,
    });
  }

  /** `PATCH .../remoteRenderingAccounts/{accountName}` - update an account. */
  async update(
    params: AccountRef,
    body: RemoteRenderingAccount,
    options: RequestOptions = {}
  ): Promise<RemoteRenderingAccount> {
    return this.request<RemoteRenderingAccount>("PATCH", ACCOUNT_PATH, {
      pathParams: accountPathParams(params),
      jsonBody: body,
      signal: options.signal,
    });
  }

  /** `DELETE .../remoteRenderingAccounts/{accountName}` - delete an account. */
  async delete(params: AccountRef, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("DELETE", ACCOUNT_PATH, {
      pathParams: accountPathParams(params),
      signal: options.signal,
    });
  }

  /** `GET .../remoteRenderingAccounts/{accountName}/keys` - both developer keys. */
  async getKeys(params: AccountRef, options: RequestOptions = {}): Promise<AccountKeys> {
    return this.request<AccountKeys>("GET", ACCOUNT_KEYS_PATH, {
      pathParams: accountPathParams(params),
      signal: options.signal,
    });
  }

  /** `POST .../remoteRenderingAccounts/{accountName}/keys` - regenerate one key. */
  async regenerateKeys(
    params: AccountRef,
    body: RegenerateKeyRequest = {},
    options: RequestOptions = {}
  ): Promise<AccountKeys> {
    return this.request<AccountKeys>("POST", ACCOUNT_KEYS_PATH, {
      pathParams: accountPathParams(params),
      jsonBody: { serial: body.serial ?? 1 },
      signal: options.signal,
    });
  }

  private async request<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, options.pathParams, {
      ...options.query,
      "api-version": this.apiVersion,
    });
    const bodyText = options.jsonBody === undefined ? undefined : JSON.stringify(options.jsonBody);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, rejectUnsafe(value, "header"));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${rejectUnsafe(this.token, "header")}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());

        if (response.ok) {
          return { status: response.status, data: parsed };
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

/** Convenience factory mirroring `new RemoteRenderingClient(options)`. */
export function createClient(options: ClientOptions = {}): RemoteRenderingClient {
  return new RemoteRenderingClient(options);
}
