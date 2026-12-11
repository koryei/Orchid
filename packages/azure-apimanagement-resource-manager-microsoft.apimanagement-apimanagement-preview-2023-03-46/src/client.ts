/**
 * Zero-dependency TypeScript SDK for the Azure API Management NamedValue
 * resource provider (`Microsoft.ApiManagement/service/namedValues`,
 * API version `2023-03-01-preview`).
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
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues",
    operationId: "NamedValue_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}",
    operationId: "NamedValue_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}",
    operationId: "NamedValue_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}",
    operationId: "NamedValue_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}",
    operationId: "NamedValue_Update",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}",
    operationId: "NamedValue_Delete",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}/listValue",
    operationId: "NamedValue_ListValue",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues/{namedValueId}/refreshSecret",
    operationId: "NamedValue_RefreshSecret",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Key Vault reference of a named value backed by a secret. */
export interface KeyVaultContractCreateProperties {
  readonly secretIdentifier?: string;
  readonly identityClientId?: string;
}

/** Mutable properties of a named value. */
export interface NamedValueProperties {
  readonly displayName?: string;
  readonly value?: string;
  readonly tags?: readonly string[];
  readonly secret?: boolean;
  readonly keyVault?: KeyVaultContractCreateProperties;
}

/** Representation of a named value entity. */
export interface NamedValueContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: NamedValueProperties;
}

/** Payload accepted by `PUT` (create or update). */
export interface NamedValueCreateContract {
  readonly properties: NamedValueProperties;
}

/** Payload accepted by `PATCH` (partial update). */
export interface NamedValueUpdateParameters {
  readonly properties?: NamedValueProperties;
}

/** Secret payload returned by `POST .../listValue`. */
export interface NamedValueSecretContract {
  readonly value?: string;
}

/** Paged collection returned by `GET .../namedValues`. */
export interface NamedValueCollection {
  readonly value?: readonly NamedValueContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Error envelope returned on the `default` response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Operation accepted by the service (HTTP 202, poll the location header). */
export interface AcceptedOperation {
  readonly status: 202;
  readonly location: string | null;
}

/** Result of a write operation: the entity or an accepted long-running operation. */
export type NamedValueWriteResult = NamedValueContract | AcceptedOperation;

/** Address of the API Management service the request targets. */
export interface ServiceScope {
  subscriptionId?: string;
  resourceGroupName?: string;
  serviceName?: string;
}

/** Scope plus the identifier of the addressed named value. */
export interface NamedValueScope extends ServiceScope {
  namedValueId: string;
}

/** Parameters accepted by {@link OrchidClient.listNamedValues}. */
export interface ListNamedValuesParams extends ServiceScope {
  filter?: string;
  top?: number;
  skip?: number;
  isKeyVaultRefreshFailed?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  subscriptionId?: string;
  resourceGroupName?: string;
  serviceName?: string;
  /** API version, defaults to `2023-03-01-preview`. */
  apiVersion?: string;
  /** Azure AD access token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2023-03-01-preview";
const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const NAMED_VALUES_PATH = `${SERVICE_ROOT}/namedValues`;
const NAMED_VALUE_PATH = `${NAMED_VALUES_PATH}/{namedValueId}`;

const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

interface RawResponse {
  readonly status: number;
  readonly headers: Headers;
  readonly body: unknown;
}

interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string | undefined>;
  readonly body?: unknown;
  readonly options?: RequestOptions;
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

function toWriteResult(res: RawResponse): NamedValueWriteResult {
  if (res.status === 202) {
    return { status: 202, location: res.headers.get("location") };
  }
  return (res.body as NamedValueContract | undefined) ?? {};
}

/**
 * Typed client for the API Management NamedValue resource.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "sub", resourceGroupName: "rg", serviceName: "apim", accessToken });
 * const page = await client.listNamedValues({ top: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly resourceGroupName: string | undefined;
  private readonly serviceName: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.serviceName = options.serviceName;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Fill `{placeholder}` segments of an OpenAPI path template. */
  buildPath(template: string, params: Record<string, string | undefined>): string {
    return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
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
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../namedValues` — lists named values of the service instance. */
  async listNamedValues(
    params: ListNamedValuesParams = {},
    options: RequestOptions = {}
  ): Promise<NamedValueCollection> {
    const path = this.buildPath(NAMED_VALUES_PATH, this.scopeOf(params));
    const res = await this.send("GET", path, {
      query: {
        $filter: params.filter,
        $top: params.top,
        $skip: params.skip,
        isKeyVaultRefreshFailed: params.isKeyVaultRefreshFailed,
      },
      options,
    });
    return (res.body as NamedValueCollection | undefined) ?? {};
  }

  /** `HEAD .../namedValues/{namedValueId}` — returns the current entity ETag. */
  async getNamedValueEntityTag(
    params: NamedValueScope,
    options: RequestOptions = {}
  ): Promise<string | null> {
    const path = this.buildPath(NAMED_VALUE_PATH, this.scopeOf(params));
    const res = await this.send("HEAD", path, { options });
    return res.headers.get("etag");
  }

  /** `GET .../namedValues/{namedValueId}` — reads one named value. */
  async getNamedValue(
    params: NamedValueScope,
    options: RequestOptions = {}
  ): Promise<NamedValueContract> {
    const path = this.buildPath(NAMED_VALUE_PATH, this.scopeOf(params));
    const res = await this.send("GET", path, { options });
    return (res.body as NamedValueContract | undefined) ?? {};
  }

  /** `PUT .../namedValues/{namedValueId}` — creates or replaces a named value. */
  async createOrUpdateNamedValue(
    params: NamedValueScope & { ifMatch?: string },
    body: NamedValueCreateContract,
    options: RequestOptions = {}
  ): Promise<NamedValueWriteResult> {
    const path = this.buildPath(NAMED_VALUE_PATH, this.scopeOf(params));
    const res = await this.send("PUT", path, {
      headers: { "If-Match": params.ifMatch },
      body,
      options,
    });
    return toWriteResult(res);
  }

  /** `PATCH .../namedValues/{namedValueId}` — updates an existing named value. */
  async updateNamedValue(
    params: NamedValueScope & { ifMatch: string },
    body: NamedValueUpdateParameters,
    options: RequestOptions = {}
  ): Promise<NamedValueWriteResult> {
    const path = this.buildPath(NAMED_VALUE_PATH, this.scopeOf(params));
    const res = await this.send("PATCH", path, {
      headers: { "If-Match": params.ifMatch },
      body,
      options,
    });
    return toWriteResult(res);
  }

  /** `DELETE .../namedValues/{namedValueId}` — removes a named value. */
  async deleteNamedValue(
    params: NamedValueScope & { ifMatch: string },
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.buildPath(NAMED_VALUE_PATH, this.scopeOf(params));
    await this.send("DELETE", path, { headers: { "If-Match": params.ifMatch }, options });
  }

  /** `POST .../namedValues/{namedValueId}/listValue` — reads the secret value. */
  async listNamedValueSecret(
    params: NamedValueScope,
    options: RequestOptions = {}
  ): Promise<NamedValueSecretContract> {
    const path = this.buildPath(`${NAMED_VALUE_PATH}/listValue`, this.scopeOf(params));
    const res = await this.send("POST", path, { options });
    return (res.body as NamedValueSecretContract | undefined) ?? {};
  }

  /** `POST .../namedValues/{namedValueId}/refreshSecret` — refreshes the secret. */
  async refreshNamedValueSecret(
    params: NamedValueScope,
    options: RequestOptions = {}
  ): Promise<NamedValueWriteResult> {
    const path = this.buildPath(`${NAMED_VALUE_PATH}/refreshSecret`, this.scopeOf(params));
    const res = await this.send("POST", path, { options });
    return toWriteResult(res);
  }

  private scopeOf(scope: ServiceScope): Record<string, string | undefined> {
    return {
      subscriptionId: scope.subscriptionId ?? this.subscriptionId,
      resourceGroupName: scope.resourceGroupName ?? this.resourceGroupName,
      serviceName: scope.serviceName ?? this.serviceName,
      namedValueId: (scope as NamedValueScope).namedValueId,
    };
  }

  private async send(method: string, path: string, sendOptions: SendOptions): Promise<RawResponse> {
    const url = this.buildUrl(path, sendOptions.query);
    const callerSignal = sendOptions.options?.signal;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(sendOptions.headers ?? {})) {
          if (value !== undefined) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (sendOptions.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(sendOptions.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          return { status: response.status, headers: response.headers, body: parsed };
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
        callerSignal?.removeEventListener("abort", forwardAbort);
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
