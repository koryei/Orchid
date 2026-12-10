/**
 * Zero-dependency TypeScript SDK for the Azure API Management NamedValue API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-36`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const NAMED_VALUE_PATH = `${SERVICE_PATH}/namedValues/{namedValueId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${SERVICE_PATH}/namedValues`, operationId: "NamedValue_ListByService" },
  { method: "HEAD", path: NAMED_VALUE_PATH, operationId: "NamedValue_GetEntityTag" },
  { method: "GET", path: NAMED_VALUE_PATH, operationId: "NamedValue_Get" },
  { method: "PUT", path: NAMED_VALUE_PATH, operationId: "NamedValue_CreateOrUpdate" },
  { method: "PATCH", path: NAMED_VALUE_PATH, operationId: "NamedValue_Update" },
  { method: "DELETE", path: NAMED_VALUE_PATH, operationId: "NamedValue_Delete" },
  { method: "POST", path: `${NAMED_VALUE_PATH}/listValue`, operationId: "NamedValue_ListValue" },
  { method: "POST", path: `${NAMED_VALUE_PATH}/refreshSecret`, operationId: "NamedValue_RefreshSecret" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Secret or plain value stored on a named value entity. */
export interface NamedValueProperties {
  readonly displayName?: string;
  readonly value?: string;
  readonly secret?: boolean;
  readonly tags?: readonly string[];
  readonly provisioningState?: string;
  readonly keyVault?: {
    readonly secretIdentifier?: string;
    readonly identityClientId?: string;
  };
}

/** Named value resource returned by the Azure management plane. */
export interface NamedValueContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: NamedValueProperties;
}

/** Paged collection of named values. */
export interface NamedValueCollection {
  readonly value?: readonly NamedValueContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Named value secret payload. */
export interface NamedValueSecretContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: { readonly value?: string };
}

/** Request body for `PUT` (create or update). */
export interface NamedValueCreateContract {
  readonly properties: NamedValueProperties;
}

/** Request body for `PATCH` (update). */
export interface NamedValueUpdateParameters {
  readonly properties?: NamedValueProperties;
}

/** Scope parameters shared by every operation in the document. */
export interface ScopeParams {
  subscriptionId?: string;
  resourceGroupName?: string;
  serviceName?: string;
}

/** Parameters accepted by {@link OrchidClient.listNamedValues}. */
export interface ListNamedValuesParams extends ScopeParams {
  filter?: string;
  top?: number;
  skip?: number;
  isKeyVaultRefreshFailed?: boolean;
}

/** Parameters accepted by the operations bound to a single named value. */
export interface NamedValueParams extends ScopeParams {
  namedValueId?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions extends ScopeParams {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API version sent as `api-version` (default `2020-06-01-preview`). */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  bearerToken?: string;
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
const DEFAULT_API_VERSION = "2020-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface HttpResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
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

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure API Management NamedValue API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "sub", resourceGroupName: "rg", serviceName: "apim", bearerToken: token });
 * const namedValues = await client.listNamedValues();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly resourceGroupName: string | undefined;
  private readonly serviceName: string | undefined;
  private readonly bearerToken: string | undefined;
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
    this.bearerToken = options.bearerToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Resolve the scope parameters for a call, falling back to constructor values. */
  private scope(params: ScopeParams): Record<string, string | undefined> {
    return {
      subscriptionId: params.subscriptionId ?? this.subscriptionId,
      resourceGroupName: params.resourceGroupName ?? this.resourceGroupName,
      serviceName: params.serviceName ?? this.serviceName,
    };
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

  /** `GET /namedValues` — lists named values defined within a service instance. */
  async listNamedValues(
    params: ListNamedValuesParams = {},
    options: RequestOptions = {}
  ): Promise<NamedValueCollection> {
    const result = await this.send(
      "GET",
      `${SERVICE_PATH}/namedValues`,
      this.scope(params),
      {
        $filter: params.filter,
        $top: params.top,
        $skip: params.skip,
        isKeyVaultRefreshFailed: params.isKeyVaultRefreshFailed,
      },
      options
    );
    return result.data as NamedValueCollection;
  }

  /** `HEAD /namedValues/{namedValueId}` — returns the current ETag of a named value. */
  async getNamedValueEntityTag(
    namedValueId: string,
    params: NamedValueParams = {},
    options: RequestOptions = {}
  ): Promise<string | null> {
    const result = await this.send(
      "HEAD",
      NAMED_VALUE_PATH,
      { ...this.scope(params), namedValueId: namedValueId || params.namedValueId },
      {},
      options
    );
    return result.headers.get("ETag");
  }

  /** `GET /namedValues/{namedValueId}` — details of a named value (no secrets). */
  async getNamedValue(
    namedValueId: string,
    params: NamedValueParams = {},
    options: RequestOptions = {}
  ): Promise<NamedValueContract> {
    const result = await this.send(
      "GET",
      NAMED_VALUE_PATH,
      { ...this.scope(params), namedValueId: namedValueId || params.namedValueId },
      {},
      options
    );
    return result.data as NamedValueContract;
  }

  /** `PUT /namedValues/{namedValueId}` — creates or updates a named value. */
  async createOrUpdateNamedValue(
    namedValueId: string,
    body: NamedValueCreateContract,
    params: NamedValueParams & { ifMatch?: string } = {},
    options: RequestOptions = {}
  ): Promise<NamedValueContract> {
    const result = await this.send(
      "PUT",
      NAMED_VALUE_PATH,
      { ...this.scope(params), namedValueId: namedValueId || params.namedValueId },
      {},
      options,
      body,
      { "If-Match": params.ifMatch }
    );
    return result.data as NamedValueContract;
  }

  /** `PATCH /namedValues/{namedValueId}` — updates a named value (If-Match required). */
  async updateNamedValue(
    namedValueId: string,
    body: NamedValueUpdateParameters,
    ifMatch: string,
    params: NamedValueParams = {},
    options: RequestOptions = {}
  ): Promise<NamedValueContract> {
    const result = await this.send(
      "PATCH",
      NAMED_VALUE_PATH,
      { ...this.scope(params), namedValueId: namedValueId || params.namedValueId },
      {},
      options,
      body,
      { "If-Match": ifMatch }
    );
    return result.data as NamedValueContract;
  }

  /** `DELETE /namedValues/{namedValueId}` — deletes a named value (If-Match required). */
  async deleteNamedValue(
    namedValueId: string,
    ifMatch: string,
    params: NamedValueParams = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send(
      "DELETE",
      NAMED_VALUE_PATH,
      { ...this.scope(params), namedValueId: namedValueId || params.namedValueId },
      {},
      options,
      undefined,
      { "If-Match": ifMatch }
    );
  }

  /** `POST /namedValues/{namedValueId}/listValue` — reads the secret of a named value. */
  async listNamedValueSecret(
    namedValueId: string,
    params: NamedValueParams = {},
    options: RequestOptions = {}
  ): Promise<NamedValueSecretContract> {
    const result = await this.send(
      "POST",
      `${NAMED_VALUE_PATH}/listValue`,
      { ...this.scope(params), namedValueId: namedValueId || params.namedValueId },
      {},
      options
    );
    return result.data as NamedValueSecretContract;
  }

  /** `POST /namedValues/{namedValueId}/refreshSecret` — refreshes the secret of a named value. */
  async refreshNamedValueSecret(
    namedValueId: string,
    params: NamedValueParams = {},
    options: RequestOptions = {}
  ): Promise<NamedValueContract> {
    const result = await this.send(
      "POST",
      `${NAMED_VALUE_PATH}/refreshSecret`,
      { ...this.scope(params), namedValueId: namedValueId || params.namedValueId },
      {},
      options
    );
    return result.data as NamedValueContract;
  }

  private async send(
    method: string,
    template: string,
    pathParams: Readonly<Record<string, string | undefined>>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    extraHeaders?: Record<string, string | undefined>
  ): Promise<HttpResult> {
    const url = this.buildUrl(fillPath(template, pathParams), query);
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
        for (const [key, value] of Object.entries(extraHeaders ?? {})) {
          if (value !== undefined) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        if (this.bearerToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.bearerToken}`));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = method === "HEAD" ? "" : await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${template}`);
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
