/**
 * Zero-dependency TypeScript SDK for the Azure Maps Resource Provider API
 * (`apisguru-apis-azure.com-maps-maps-management-2020-02-01-preview-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Maps/operations", operationId: "Maps_ListOperations" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Maps/accounts",
    operationId: "Accounts_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts",
    operationId: "Accounts_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}",
    operationId: "Accounts_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}",
    operationId: "Accounts_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}",
    operationId: "Accounts_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}",
    operationId: "Accounts_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}/listKeys",
    operationId: "Accounts_ListKeys",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}/privateAtlases",
    operationId: "PrivateAtlases_ListByAccount",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}/privateAtlases/{privateAtlasName}",
    operationId: "PrivateAtlases_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}/privateAtlases/{privateAtlasName}",
    operationId: "PrivateAtlases_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}/privateAtlases/{privateAtlasName}",
    operationId: "PrivateAtlases_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}/privateAtlases/{privateAtlasName}",
    operationId: "PrivateAtlases_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}/regenerateKey",
    operationId: "Accounts_RegenerateKeys",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** The SKU of the Maps Account. */
export interface Sku {
  readonly name: string;
  readonly tier?: string;
}

/** Additional Map account properties. */
export interface MapsAccountProperties {
  readonly "x-ms-client-id"?: string;
}

/** An Azure resource which represents access to a suite of Maps REST APIs. */
export interface MapsAccount {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: MapsAccountProperties;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Parameters used to create a new Maps Account. */
export interface MapsAccountCreateParameters {
  readonly location: string;
  readonly sku: Sku;
  readonly tags?: Record<string, string>;
}

/** Parameters used to update an existing Maps Account. */
export interface MapsAccountUpdateParameters {
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** A list of Maps Accounts. */
export interface MapsAccounts {
  readonly value?: readonly MapsAccount[];
}

/** The set of keys which can be used to access the Maps REST APIs. */
export interface MapsAccountKeys {
  readonly id?: string;
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
}

/** Whether the operation refers to the primary or secondary key. */
export interface MapsKeySpecification {
  readonly keyType: "primary" | "secondary";
}

/** The display information of one Maps operation. */
export interface MapsOperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One operation available for Maps. */
export interface MapsOperation {
  readonly display?: MapsOperationDisplay;
  readonly name?: string;
  readonly origin?: string;
}

/** The set of operations available for Maps. */
export interface MapsOperations {
  readonly value?: readonly MapsOperation[];
}

/** A list of Private Atlas resources. */
export interface PrivateAtlasList {
  readonly value?: readonly PrivateAtlas[];
}

/** Private Atlas resource properties. */
export interface PrivateAtlasProperties {
  readonly provisioningState?: string;
}

/** An Azure resource which provisions the ability to create private location data. */
export interface PrivateAtlas {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: PrivateAtlasProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Parameters used to create a new Private Atlas resource. */
export interface PrivateAtlasCreateParameters {
  readonly location: string;
  readonly tags?: Record<string, string>;
}

/** Parameters used to update an existing Private Atlas resource. */
export interface PrivateAtlasUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** The resource management error additional info. */
export interface ErrorAdditionalInfo {
  readonly info?: Record<string, unknown>;
  readonly type?: string;
}

/** The resource management error response. */
export interface ErrorResponse {
  readonly additionalInfo?: readonly ErrorAdditionalInfo[];
  readonly code?: string;
  readonly details?: readonly ErrorResponse[];
  readonly message?: string;
  readonly target?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Parameters identifying one Maps Account. */
export interface AccountParams {
  readonly subscriptionId?: string;
  readonly resourceGroupName: string;
  readonly accountName: string;
}

/** Parameters identifying one Private Atlas instance. */
export interface PrivateAtlasParams extends AccountParams {
  readonly privateAtlasName: string;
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
const DEFAULT_API_VERSION = "2020-02-01-preview";
const PROVIDER_PATH = "/providers/Microsoft.Maps";
const SUBSCRIPTION_PATH = `/subscriptions/{subscriptionId}${PROVIDER_PATH}`;
const RESOURCE_GROUP_PATH = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${PROVIDER_PATH}`;
const ACCOUNT_PATH = `${RESOURCE_GROUP_PATH}/accounts/{accountName}`;
const PRIVATE_ATLAS_PATH = `${ACCOUNT_PATH}/privateAtlases/{privateAtlasName}`;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Maps Resource Provider API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const accounts = await client.listAccountsBySubscription();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const fallback = key === "subscriptionId" ? this.subscriptionId : undefined;
      const value = pathParams[key] === undefined ? fallback : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Maps/operations` — list resource provider operations. */
  async listOperations(options: RequestOptions = {}): Promise<MapsOperations> {
    return this.request<MapsOperations>("GET", `${PROVIDER_PATH}/operations`, {}, undefined, options);
  }

  /** `GET .../providers/Microsoft.Maps/accounts` — list every account in a subscription. */
  async listAccountsBySubscription(options: RequestOptions = {}): Promise<MapsAccounts> {
    return this.request<MapsAccounts>("GET", `${SUBSCRIPTION_PATH}/accounts`, {}, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts` — list accounts in a group. */
  async listAccountsByResourceGroup(resourceGroupName: string, options: RequestOptions = {}): Promise<MapsAccounts> {
    return this.request<MapsAccounts>("GET", `${RESOURCE_GROUP_PATH}/accounts`, { resourceGroupName }, undefined, options);
  }

  /** `GET .../accounts/{accountName}` — read one Maps account. */
  async getAccount(params: AccountParams, options: RequestOptions = {}): Promise<MapsAccount> {
    return this.request<MapsAccount>("GET", ACCOUNT_PATH, this.accountPath(params), undefined, options);
  }

  /** `PUT .../accounts/{accountName}` — create or replace one Maps account. */
  async createOrUpdateAccount(
    params: AccountParams,
    body: MapsAccountCreateParameters,
    options: RequestOptions = {}
  ): Promise<MapsAccount> {
    return this.request<MapsAccount>("PUT", ACCOUNT_PATH, this.accountPath(params), body, options);
  }

  /** `PATCH .../accounts/{accountName}` — update the SKU or tags of one account. */
  async updateAccount(
    params: AccountParams,
    body: MapsAccountUpdateParameters,
    options: RequestOptions = {}
  ): Promise<MapsAccount> {
    return this.request<MapsAccount>("PATCH", ACCOUNT_PATH, this.accountPath(params), body, options);
  }

  /** `DELETE .../accounts/{accountName}` — delete one Maps account. */
  async deleteAccount(params: AccountParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", ACCOUNT_PATH, this.accountPath(params), undefined, options);
  }

  /** `POST .../accounts/{accountName}/listKeys` — read the shared access keys. */
  async listAccountKeys(params: AccountParams, options: RequestOptions = {}): Promise<MapsAccountKeys> {
    return this.request<MapsAccountKeys>("POST", `${ACCOUNT_PATH}/listKeys`, this.accountPath(params), undefined, options);
  }

  /** `POST .../accounts/{accountName}/regenerateKey` — rotate one shared access key. */
  async regenerateAccountKeys(
    params: AccountParams,
    body: MapsKeySpecification,
    options: RequestOptions = {}
  ): Promise<MapsAccountKeys> {
    return this.request<MapsAccountKeys>(
      "POST",
      `${ACCOUNT_PATH}/regenerateKey`,
      this.accountPath(params),
      body,
      options
    );
  }

  /** `GET .../accounts/{accountName}/privateAtlases` — list Private Atlas instances. */
  async listPrivateAtlases(params: AccountParams, options: RequestOptions = {}): Promise<PrivateAtlasList> {
    return this.request<PrivateAtlasList>(
      "GET",
      `${ACCOUNT_PATH}/privateAtlases`,
      this.accountPath(params),
      undefined,
      options
    );
  }

  /** `GET .../privateAtlases/{privateAtlasName}` — read one Private Atlas instance. */
  async getPrivateAtlas(params: PrivateAtlasParams, options: RequestOptions = {}): Promise<PrivateAtlas> {
    return this.request<PrivateAtlas>("GET", PRIVATE_ATLAS_PATH, this.privateAtlasPath(params), undefined, options);
  }

  /** `PUT .../privateAtlases/{privateAtlasName}` — create or replace a Private Atlas. */
  async createOrUpdatePrivateAtlas(
    params: PrivateAtlasParams,
    body: PrivateAtlasCreateParameters,
    options: RequestOptions = {}
  ): Promise<PrivateAtlas> {
    return this.request<PrivateAtlas>("PUT", PRIVATE_ATLAS_PATH, this.privateAtlasPath(params), body, options);
  }

  /** `PATCH .../privateAtlases/{privateAtlasName}` — update Private Atlas tags. */
  async updatePrivateAtlas(
    params: PrivateAtlasParams,
    body: PrivateAtlasUpdateParameters,
    options: RequestOptions = {}
  ): Promise<PrivateAtlas> {
    return this.request<PrivateAtlas>("PATCH", PRIVATE_ATLAS_PATH, this.privateAtlasPath(params), body, options);
  }

  /** `DELETE .../privateAtlases/{privateAtlasName}` — delete a Private Atlas instance. */
  async deletePrivateAtlas(params: PrivateAtlasParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", PRIVATE_ATLAS_PATH, this.privateAtlasPath(params), undefined, options);
  }

  private accountPath(params: AccountParams): Record<string, PathValue> {
    const path: Record<string, PathValue> = {
      resourceGroupName: params.resourceGroupName,
      accountName: params.accountName,
    };
    if (params.subscriptionId !== undefined) {
      path.subscriptionId = params.subscriptionId;
    }
    return path;
  }

  private privateAtlasPath(params: PrivateAtlasParams): Record<string, PathValue> {
    return { ...this.accountPath(params), privateAtlasName: params.privateAtlasName };
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
