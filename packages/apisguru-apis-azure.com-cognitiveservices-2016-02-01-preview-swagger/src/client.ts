/**
 * Zero-dependency TypeScript SDK for the Azure Cognitive Services management
 * API (`apisguru-apis-azure.com-cognitiveservices-2016-02-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Cognitive Services OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.CognitiveServices/accounts",
    operationId: "CognitiveServicesAccounts_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts",
    operationId: "CognitiveServicesAccounts_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}",
    operationId: "CognitiveServicesAccounts_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}",
    operationId: "CognitiveServicesAccounts_GetProperties",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}",
    operationId: "CognitiveServicesAccounts_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}",
    operationId: "CognitiveServicesAccounts_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/listKeys",
    operationId: "CognitiveServicesAccounts_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/regenerateKey",
    operationId: "CognitiveServicesAccounts_RegenerateKey",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/skus",
    operationId: "CognitiveServicesAccounts_ListSkus",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The SKU of a cognitive services account. */
export interface Sku {
  readonly name?: string;
  readonly tier?: string;
}

/** Properties of a cognitive services account. */
export interface CognitiveServicesAccountProperties {
  readonly endpoint?: string;
  readonly provisioningState?: string;
}

/** Cognitive Services account resource. */
export interface CognitiveServicesAccount {
  readonly etag?: string;
  readonly id?: string;
  readonly kind?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: CognitiveServicesAccountProperties;
  readonly sku?: Sku;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Page of cognitive services accounts. */
export interface CognitiveServicesAccountListResult {
  readonly value?: readonly CognitiveServicesAccount[];
}

/** Empty properties object required when creating an account. */
export type CognitiveServicesAccountPropertiesCreateParameters = Readonly<Record<string, never>>;

/** Body accepted when creating an account. */
export interface CognitiveServicesAccountCreateParameters {
  readonly kind: string;
  readonly location: string;
  readonly properties: CognitiveServicesAccountPropertiesCreateParameters;
  readonly sku: Sku;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Body accepted when updating an account. */
export interface CognitiveServicesAccountUpdateParameters {
  readonly sku?: Sku;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Access keys of a cognitive services account. */
export interface CognitiveServicesAccountKeys {
  readonly key1?: string;
  readonly key2?: string;
}

/** Body accepted when regenerating an account key. */
export interface RegenerateKeyParameters {
  readonly keyName?: "Key1" | "Key2";
}

/** Resource type plus SKU pair returned by the SKU enumeration. */
export interface CognitiveServicesResourceAndSku {
  readonly resourceType?: string;
  readonly sku?: Sku;
}

/** Result of the SKU enumeration call. */
export interface CognitiveServicesAccountEnumerateSkusResult {
  readonly value?: readonly CognitiveServicesResourceAndSku[];
}

/** Error payload returned by the management API. */
export interface ErrorBody {
  readonly code: string;
  readonly message: string;
}

/** Error envelope returned by the management API. */
export interface ErrorResponse {
  readonly error?: ErrorBody;
}

/** Constructor options for {@link CognitiveServicesClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2016-02-01-preview`. */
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
const DEFAULT_API_VERSION = "2016-02-01-preview";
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

function fillPath(
  template: string,
  params: Readonly<Record<string, string | undefined>>
): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (value === "." || value === "..") {
      throw new Error("Path traversal segment rejected");
    }
    const encoded = encodeURIComponent(value);
    if (encoded.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encoded;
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
 * Typed client for the Azure Cognitive Services management API.
 *
 * @example
 * const client = new CognitiveServicesClient({ token: process.env.AZURE_TOKEN });
 * const accounts = await client.listAccounts("00000000-0000-0000-0000-000000000000");
 */
export class CognitiveServicesClient {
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.CognitiveServices/accounts`. */
  async listAccounts(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<CognitiveServicesAccountListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.CognitiveServices/accounts", {
      subscriptionId,
    });
    return this.send<CognitiveServicesAccountListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts`. */
  async listAccountsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<CognitiveServicesAccountListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts",
      { subscriptionId, resourceGroupName }
    );
    return this.send<CognitiveServicesAccountListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}`. */
  async getAccount(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<CognitiveServicesAccount> {
    const path = this.accountPath(subscriptionId, resourceGroupName, accountName);
    return this.send<CognitiveServicesAccount>("GET", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}`. */
  async createAccount(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: CognitiveServicesAccountCreateParameters,
    options: RequestOptions = {}
  ): Promise<CognitiveServicesAccount> {
    const path = this.accountPath(subscriptionId, resourceGroupName, accountName);
    return this.send<CognitiveServicesAccount>("PUT", path, { body, signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}`. */
  async updateAccount(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: CognitiveServicesAccountUpdateParameters,
    options: RequestOptions = {}
  ): Promise<CognitiveServicesAccount> {
    const path = this.accountPath(subscriptionId, resourceGroupName, accountName);
    return this.send<CognitiveServicesAccount>("PATCH", path, { body, signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}`. */
  async deleteAccount(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.accountPath(subscriptionId, resourceGroupName, accountName);
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/listKeys`. */
  async listKeys(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<CognitiveServicesAccountKeys> {
    const path = `${this.accountPath(subscriptionId, resourceGroupName, accountName)}/listKeys`;
    return this.send<CognitiveServicesAccountKeys>("POST", path, { signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/regenerateKey`. */
  async regenerateKey(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: RegenerateKeyParameters,
    options: RequestOptions = {}
  ): Promise<CognitiveServicesAccountKeys> {
    const path = `${this.accountPath(subscriptionId, resourceGroupName, accountName)}/regenerateKey`;
    return this.send<CognitiveServicesAccountKeys>("POST", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}/skus`. */
  async listSkus(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<CognitiveServicesAccountEnumerateSkusResult> {
    const path = `${this.accountPath(subscriptionId, resourceGroupName, accountName)}/skus`;
    return this.send<CognitiveServicesAccountEnumerateSkusResult>("GET", path, {
      signal: options.signal,
    });
  }

  private accountPath(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string
  ): string {
    return fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CognitiveServices/accounts/{accountName}",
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

/** Convenience factory mirroring `new CognitiveServicesClient(options)`. */
export function createClient(options: ClientOptions = {}): CognitiveServicesClient {
  return new CognitiveServicesClient(options);
}
