/**
 * Zero-dependency TypeScript SDK for the Azure Mixed Reality Spatial Anchors
 * management API
 * (`apisguru-apis-azure.com-mixedreality-spatial-anchors-2019-12-02-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Spatial Anchors OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.MixedReality/spatialAnchorsAccounts",
    operationId: "SpatialAnchorsAccounts_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts",
    operationId: "SpatialAnchorsAccounts_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{accountName}",
    operationId: "SpatialAnchorsAccounts_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{accountName}",
    operationId: "SpatialAnchorsAccounts_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{accountName}",
    operationId: "SpatialAnchorsAccounts_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{accountName}",
    operationId: "SpatialAnchorsAccounts_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{accountName}/keys",
    operationId: "SpatialAnchorsAccounts_GetKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{accountName}/keys",
    operationId: "SpatialAnchorsAccounts_RegenerateKeys",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common properties shared by Mixed Reality accounts. */
export interface MixedRealityAccountProperties {
  readonly accountDomain?: string;
  readonly accountId?: string;
}

/** Spatial Anchors Account resource. */
export interface SpatialAnchorsAccount {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: MixedRealityAccountProperties;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Result page of Spatial Anchors accounts. */
export interface SpatialAnchorsAccountPage {
  readonly nextLink?: string;
  readonly value?: readonly SpatialAnchorsAccount[];
}

/** Developer keys of an account. */
export interface AccountKeys {
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
}

/** Key serial selector accepted by the regeneration endpoint. */
export type KeySerial = 1 | 2;

/** Request body for key regeneration. */
export interface RegenerateKeyRequest {
  readonly serial?: KeySerial;
}

/** Error payload returned by the service on failure. */
export interface ErrorResponse {
  readonly code: string;
  readonly details?: string;
  readonly message: string;
  readonly target?: string;
}

/** Constructor options for {@link SpatialAnchorsClient}. */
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
const DEFAULT_API_VERSION = "2019-12-02-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  if (value.includes("/") || value.includes("\\")) {
    throw new Error(`Path parameter must not contain a separator: ${key}`);
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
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

/**
 * Typed client for the Azure Mixed Reality Spatial Anchors management API.
 *
 * @example
 * const client = new SpatialAnchorsClient({ token: process.env.AZURE_TOKEN });
 * const page = await client.listBySubscription("00000000-0000-0000-0000-000000000000");
 */
export class SpatialAnchorsClient {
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

  /** `GET .../providers/Microsoft.MixedReality/spatialAnchorsAccounts` - list accounts by subscription. */
  async listBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<SpatialAnchorsAccountPage> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.MixedReality/spatialAnchorsAccounts",
      { subscriptionId }
    );
    return this.send<SpatialAnchorsAccountPage>("GET", path, { signal: options.signal });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts`. */
  async listByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<SpatialAnchorsAccountPage> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts",
      { subscriptionId, resourceGroupName }
    );
    return this.send<SpatialAnchorsAccountPage>("GET", path, { signal: options.signal });
  }

  /** `GET .../spatialAnchorsAccounts/{accountName}` - retrieve one account. */
  async getAccount(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<SpatialAnchorsAccount> {
    const path = this.accountPath(subscriptionId, resourceGroupName, accountName);
    return this.send<SpatialAnchorsAccount>("GET", path, { signal: options.signal });
  }

  /** `PUT .../spatialAnchorsAccounts/{accountName}` - create or replace an account. */
  async createAccount(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: SpatialAnchorsAccount,
    options: RequestOptions = {}
  ): Promise<SpatialAnchorsAccount> {
    const path = this.accountPath(subscriptionId, resourceGroupName, accountName);
    return this.send<SpatialAnchorsAccount>("PUT", path, { body, signal: options.signal });
  }

  /** `PATCH .../spatialAnchorsAccounts/{accountName}` - update tags of an account. */
  async updateAccount(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: SpatialAnchorsAccount,
    options: RequestOptions = {}
  ): Promise<SpatialAnchorsAccount> {
    const path = this.accountPath(subscriptionId, resourceGroupName, accountName);
    return this.send<SpatialAnchorsAccount>("PATCH", path, { body, signal: options.signal });
  }

  /** `DELETE .../spatialAnchorsAccounts/{accountName}` - delete an account. */
  async deleteAccount(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.accountPath(subscriptionId, resourceGroupName, accountName);
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../spatialAnchorsAccounts/{accountName}/keys` - read both developer keys. */
  async getKeys(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<AccountKeys> {
    const path = `${this.accountPath(subscriptionId, resourceGroupName, accountName)}/keys`;
    return this.send<AccountKeys>("GET", path, { signal: options.signal });
  }

  /** `POST .../spatialAnchorsAccounts/{accountName}/keys` - regenerate one developer key. */
  async regenerateKeys(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: RegenerateKeyRequest,
    options: RequestOptions = {}
  ): Promise<AccountKeys> {
    const path = `${this.accountPath(subscriptionId, resourceGroupName, accountName)}/keys`;
    return this.send<AccountKeys>("POST", path, { body, signal: options.signal });
  }

  private accountPath(subscriptionId: string, resourceGroupName: string, accountName: string): string {
    return fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{accountName}",
      { subscriptionId, resourceGroupName, accountName }
    );
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new SpatialAnchorsClient(options)`. */
export function createClient(options: ClientOptions = {}): SpatialAnchorsClient {
  return new SpatialAnchorsClient(options);
}
