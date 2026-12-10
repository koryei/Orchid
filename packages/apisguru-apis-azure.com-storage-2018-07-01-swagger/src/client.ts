/**
 * Zero-dependency TypeScript SDK for the Azure Storage Management API
 * (`apisguru-apis-azure.com-storage-2018-07-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Storage/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability",
    operationId: "StorageAccounts_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/locations/{location}/usages",
    operationId: "Usages_ListByLocation",
  },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/skus", operationId: "Skus_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/storageAccounts",
    operationId: "StorageAccounts_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts",
    operationId: "StorageAccounts_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
    operationId: "StorageAccounts_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
    operationId: "StorageAccounts_GetProperties",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
    operationId: "StorageAccounts_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
    operationId: "StorageAccounts_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListAccountSas",
    operationId: "StorageAccounts_ListAccountSAS",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListServiceSas",
    operationId: "StorageAccounts_ListServiceSAS",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/failover",
    operationId: "StorageAccounts_Failover",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/listKeys",
    operationId: "StorageAccounts_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/regenerateKey",
    operationId: "StorageAccounts_RegenerateKey",
  },
];

/** A JSON-compatible value. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object response payload. */
export interface JsonObject {
  [key: string]: JsonValue;
}

/** A JSON request body (serialized with `JSON.stringify`). */
export type JsonBody = Readonly<Record<string, unknown>>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link StorageClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Value of the required `api-version` query parameter (default `2018-07-01`). */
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
  /** Overrides the client-wide `api-version` for this call. */
  apiVersion?: string;
  signal?: AbortSignal;
}

/** Options accepted by `StorageAccounts_GetProperties`. */
export interface GetPropertiesOptions extends RequestOptions {
  /** Expands account properties; only `geoReplicationStats` is supported. */
  expand?: "geoReplicationStats";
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

/** Default `api-version` taken from the OpenAPI document. */
export const DEFAULT_API_VERSION = "2018-07-01";

const DEFAULT_BASE_URL = "https://management.azure.com";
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

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new ApiError(`Missing path parameter: ${name}`, 0, undefined);
    }
    return encodeURIComponent(value);
  });
  if (filled.includes("{") || filled.includes("}")) {
    throw new ApiError(`Unresolved path template: ${filled}`, 0, undefined);
  }
  return filled;
}

/** Typed client for the Azure Storage Management API. */
export class StorageClient {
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Storage/operations` — list available storage operations. */
  async operationsList(options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/providers/Microsoft.Storage/operations", {}, undefined, options);
  }

  /** `POST .../checkNameAvailability` — check storage account name availability. */
  async storageAccountsCheckNameAvailability(
    subscriptionId: string,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability",
      { subscriptionId },
      body,
      options
    );
  }

  /** `GET .../locations/{location}/usages` — usage count and limit for a location. */
  async usagesListByLocation(subscriptionId: string, location: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/locations/{location}/usages",
      { subscriptionId, location },
      undefined,
      options
    );
  }

  /** `GET .../skus` — SKUs supported by Microsoft.Storage for the subscription. */
  async skusList(subscriptionId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/skus",
      { subscriptionId },
      undefined,
      options
    );
  }

  /** `GET .../storageAccounts` — list storage accounts of the subscription. */
  async storageAccountsList(subscriptionId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/storageAccounts",
      { subscriptionId },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../storageAccounts` — list accounts in a group. */
  async storageAccountsListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts",
      { subscriptionId, resourceGroupName },
      undefined,
      options
    );
  }

  /** `DELETE .../storageAccounts/{accountName}` — delete a storage account. */
  async storageAccountsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      { subscriptionId, resourceGroupName, accountName },
      undefined,
      options
    );
  }

  /** `GET .../storageAccounts/{accountName}` — properties of one storage account. */
  async storageAccountsGetProperties(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    options: GetPropertiesOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      { subscriptionId, resourceGroupName, accountName },
      undefined,
      options,
      { $expand: options.expand }
    );
  }

  /** `PATCH .../storageAccounts/{accountName}` — update SKU, encryption, tags or domain. */
  async storageAccountsUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      { subscriptionId, resourceGroupName, accountName },
      body,
      options
    );
  }

  /** `PUT .../storageAccounts/{accountName}` — create or update a storage account. */
  async storageAccountsCreate(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
      { subscriptionId, resourceGroupName, accountName },
      body,
      options
    );
  }

  /** `POST .../ListAccountSas` — list account SAS credentials. */
  async storageAccountsListAccountSas(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListAccountSas",
      { subscriptionId, resourceGroupName, accountName },
      body,
      options
    );
  }

  /** `POST .../ListServiceSas` — list service SAS credentials. */
  async storageAccountsListServiceSas(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListServiceSas",
      { subscriptionId, resourceGroupName, accountName },
      body,
      options
    );
  }

  /** `POST .../failover` — fail a storage account over to its secondary cluster. */
  async storageAccountsFailover(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/failover",
      { subscriptionId, resourceGroupName, accountName },
      undefined,
      options
    );
  }

  /** `POST .../listKeys` — list the access keys of a storage account. */
  async storageAccountsListKeys(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/listKeys",
      { subscriptionId, resourceGroupName, accountName },
      undefined,
      options
    );
  }

  /** `POST .../regenerateKey` — regenerate one access key of a storage account. */
  async storageAccountsRegenerateKey(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/regenerateKey",
      { subscriptionId, resourceGroupName, accountName },
      body,
      options
    );
  }

  private async call(
    method: string,
    template: string,
    pathParams: Readonly<Record<string, string>>,
    body: JsonBody | undefined,
    options: RequestOptions,
    extraQuery: Record<string, QueryValue> = {}
  ): Promise<JsonObject> {
    const path = fillPath(template, pathParams);
    const url = this.buildUrl(path, {
      "api-version": options.apiVersion ?? this.apiVersion,
      ...extraQuery,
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return (parsed ?? {}) as JsonObject;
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
    throw new ApiError(`Request failed: ${method} ${path}`, 0, undefined);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new StorageClient(options)`. */
export function createClient(options: ClientOptions = {}): StorageClient {
  return new StorageClient(options);
}
