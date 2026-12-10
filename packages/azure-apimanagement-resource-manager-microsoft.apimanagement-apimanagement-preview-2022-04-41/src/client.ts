/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource
 * manager API (`2022-04-01-preview`, NamedValue surface).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const NAMED_VALUES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues";
const NAMED_VALUE_PATH = `${NAMED_VALUES_PATH}/{namedValueId}`;

/** Path templates shared by the SDK methods and the endpoint manifest. */
export const SDK_PATHS = {
  list: NAMED_VALUES_PATH,
  item: NAMED_VALUE_PATH,
  listValue: `${NAMED_VALUE_PATH}/listValue`,
  refreshSecret: `${NAMED_VALUE_PATH}/refreshSecret`,
} as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: NAMED_VALUES_PATH, operationId: "NamedValue_ListByService" },
  { method: "HEAD", path: NAMED_VALUE_PATH, operationId: "NamedValue_GetEntityTag" },
  { method: "GET", path: NAMED_VALUE_PATH, operationId: "NamedValue_Get" },
  { method: "PUT", path: NAMED_VALUE_PATH, operationId: "NamedValue_CreateOrUpdate" },
  { method: "PATCH", path: NAMED_VALUE_PATH, operationId: "NamedValue_Update" },
  { method: "DELETE", path: NAMED_VALUE_PATH, operationId: "NamedValue_Delete" },
  { method: "POST", path: SDK_PATHS.listValue, operationId: "NamedValue_ListValue" },
  { method: "POST", path: SDK_PATHS.refreshSecret, operationId: "NamedValue_RefreshSecret" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Key Vault reference carried by a named value. */
export interface KeyVaultContract {
  readonly secretIdentifier?: string;
  readonly identityClientId?: string;
}

/** Properties of a named value entity (secrets are never returned on GET). */
export interface NamedValueProperties {
  readonly displayName?: string;
  readonly value?: string;
  readonly secret?: boolean;
  readonly tags?: readonly string[];
  readonly keyVault?: KeyVaultContract;
  readonly provisioningState?: string;
}

/** A named value entity returned by the API Management service. */
export interface NamedValueContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: NamedValueProperties;
}

/** Paged collection of named values. */
export interface NamedValueCollection {
  readonly value?: readonly NamedValueContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Secret payload returned by `POST .../listValue`. */
export interface NamedValueSecretContract {
  readonly value?: string;
}

/** Body accepted by `PUT .../namedValues/{namedValueId}`. */
export interface NamedValueCreateContract {
  readonly properties: {
    readonly displayName: string;
    readonly value?: string;
    readonly secret?: boolean;
    readonly tags?: readonly string[];
    readonly keyVault?: KeyVaultContract;
  };
}

/** Body accepted by `PATCH .../namedValues/{namedValueId}`. */
export interface NamedValueUpdateParameters {
  readonly properties?: {
    readonly displayName?: string;
    readonly value?: string;
    readonly secret?: boolean;
    readonly tags?: readonly string[];
    readonly keyVault?: KeyVaultContract;
  };
}

/** Path parameters shared by every operation of this API version. */
export interface ServicePathParams {
  subscriptionId?: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Path parameters for operations addressing one named value. */
export interface NamedValuePathParams extends ServicePathParams {
  namedValueId: string;
}

/** Query parameters accepted by `NamedValue_ListByService`. */
export interface ListNamedValuesQuery {
  $filter?: string;
  $top?: number;
  $skip?: number;
  isKeyVaultRefreshFailed?: boolean;
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Default `api-version` query value (default `2022-04-01-preview`). */
  apiVersion?: string;
  /** Optional bearer token or token provider for `Authorization`. */
  auth?: string | (() => Promise<string | undefined> | string | undefined);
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
  headers?: Record<string, string>;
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
const DEFAULT_API_VERSION = "2022-04-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw === "." ||
    raw === ".." ||
    raw.includes("/") ||
    raw.includes("\\") ||
    raw.includes("..")
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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

/**
 * Typed client for the Azure API Management named value resource manager API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "0000-1111" });
 * const page = await client.namedValueListByService({
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private readonly apiVersion: string;
  private readonly auth: ClientOptions["auth"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.auth = options.auth;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const expanded = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    if (!expanded.startsWith("/") || expanded.startsWith("//") || expanded.includes("\\")) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${expanded}`);
    if (url.origin !== base.origin || url.protocol !== base.protocol) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `GET .../namedValues` (`NamedValue_ListByService`) — lists the named
   * values of a service instance.
   */
  async namedValueListByService(
    params: ServicePathParams & ListNamedValuesQuery,
    options: RequestOptions = {}
  ): Promise<NamedValueCollection> {
    return this.request<NamedValueCollection>(
      "GET",
      SDK_PATHS.list,
      this.pathParams(params),
      {
        $filter: params.$filter,
        $top: params.$top,
        $skip: params.$skip,
        isKeyVaultRefreshFailed: params.isKeyVaultRefreshFailed,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
  }

  /** `HEAD .../namedValues/{namedValueId}` (`NamedValue_GetEntityTag`). */
  async namedValueGetEntityTag(
    params: NamedValuePathParams,
    options: RequestOptions = {}
  ): Promise<Headers> {
    return this.requestHeaders("HEAD", SDK_PATHS.item, this.pathParams(params), options);
  }

  /** `GET .../namedValues/{namedValueId}` (`NamedValue_Get`). */
  async namedValueGet(
    params: NamedValuePathParams,
    options: RequestOptions = {}
  ): Promise<NamedValueContract> {
    return this.request<NamedValueContract>(
      "GET",
      SDK_PATHS.item,
      this.pathParams(params),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /**
   * `PUT .../namedValues/{namedValueId}` (`NamedValue_CreateOrUpdate`) —
   * creates or updates a named value.
   */
  async namedValueCreateOrUpdate(
    params: NamedValuePathParams & { body: NamedValueCreateContract; ifMatch?: string },
    options: RequestOptions = {}
  ): Promise<NamedValueContract> {
    return this.request<NamedValueContract>(
      "PUT",
      SDK_PATHS.item,
      this.pathParams(params),
      this.versionQuery(),
      params.body,
      this.withHeaders(options, { "If-Match": params.ifMatch ?? "*" })
    );
  }

  /** `PATCH .../namedValues/{namedValueId}` (`NamedValue_Update`). */
  async namedValueUpdate(
    params: NamedValuePathParams & { body: NamedValueUpdateParameters; ifMatch: string },
    options: RequestOptions = {}
  ): Promise<NamedValueContract> {
    return this.request<NamedValueContract>(
      "PATCH",
      SDK_PATHS.item,
      this.pathParams(params),
      this.versionQuery(),
      params.body,
      this.withHeaders(options, { "If-Match": params.ifMatch })
    );
  }

  /** `DELETE .../namedValues/{namedValueId}` (`NamedValue_Delete`). */
  async namedValueDelete(
    params: NamedValuePathParams & { ifMatch: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      SDK_PATHS.item,
      this.pathParams(params),
      this.versionQuery(),
      undefined,
      this.withHeaders(options, { "If-Match": params.ifMatch })
    );
  }

  /** `POST .../namedValues/{namedValueId}/listValue` (`NamedValue_ListValue`). */
  async namedValueListValue(
    params: NamedValuePathParams,
    options: RequestOptions = {}
  ): Promise<NamedValueSecretContract> {
    return this.request<NamedValueSecretContract>(
      "POST",
      SDK_PATHS.listValue,
      this.pathParams(params),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `POST .../namedValues/{namedValueId}/refreshSecret` (`NamedValue_RefreshSecret`). */
  async namedValueRefreshSecret(
    params: NamedValuePathParams,
    options: RequestOptions = {}
  ): Promise<NamedValueContract> {
    return this.request<NamedValueContract>(
      "POST",
      SDK_PATHS.refreshSecret,
      this.pathParams(params),
      this.versionQuery(),
      undefined,
      options
    );
  }

  private pathParams(params: NamedValuePathParams | ServicePathParams): Record<string, string> {
    const subscriptionId = params.subscriptionId ?? this.subscriptionId;
    if (subscriptionId === undefined) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    const base: Record<string, string> = {
      subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
    if ("namedValueId" in params) {
      base.namedValueId = params.namedValueId;
    }
    return base;
  }

  private versionQuery(): Record<string, QueryValue> {
    return { "api-version": this.apiVersion };
  }

  private withHeaders(options: RequestOptions, extra: Record<string, string>): RequestOptions {
    return { ...options, headers: { ...extra, ...(options.headers ?? {}) } };
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const response = await this.send(method, pathTemplate, pathParams, query, body, options);
    const text = await response.text();
    return parseBody(text, response.ok) as T;
  }

  private async requestHeaders(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    options: RequestOptions = {}
  ): Promise<Headers> {
    const response = await this.send(
      method,
      pathTemplate,
      pathParams,
      this.versionQuery(),
      undefined,
      options
    );
    await response.text();
    return response.headers;
  }

  private async send(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<Response> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const auth = typeof this.auth === "function" ? await this.auth() : this.auth;
        if (auth !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(auth));
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });

        if (response.ok || response.status === 202) {
          return response;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const text = await response.text();
        let parsed: unknown = text;
        try {
          parsed = text.length === 0 ? undefined : JSON.parse(text);
        } catch {
          parsed = text;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parsed
        );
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
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
