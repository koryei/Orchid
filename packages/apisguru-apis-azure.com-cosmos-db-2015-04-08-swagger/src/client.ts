/**
 * Zero-dependency TypeScript SDK for the Azure Cosmos DB Resource Provider API.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every OpenAPI operation is reachable through {@link CosmosDbClient.invoke}
 * using the manifest in `SDK_ENDPOINTS`.
 *
 * All untrusted input (base URL, path parameters, query values, headers, body
 * and response payloads) passes the hardening primitives in `./security`.
 */
import { SDK_ENDPOINTS, findEndpoint, pathParamNames, type EndpointSpec } from "./endpoints";
import {
  DEFAULT_LIMITS,
  MAX_QUERY_VALUE_LENGTH,
  assertHeaderName,
  assertHeaderValue,
  assertSafeBaseUrl,
  assertSafePathSegment,
  assertSafeQueryKey,
  assertSafeRequestPath,
  assertWithinLimits,
  redactSecrets,
  sanitizeJsonValue,
  type InputLimits,
} from "./security";
import type {
  AccountScope,
  ClientOptions,
  DatabaseAccount,
  DatabaseAccountCreateUpdateParameters,
  DatabaseAccountListKeysResult,
  DatabaseAccountRegenerateKeyParameters,
  FetchLike,
  MetricListResult,
  OperationListResult,
  QueryValue,
  RequestOptions,
} from "./types";

export { SDK_ENDPOINTS, pathParamNames, type EndpointSpec };
export { DEFAULT_LIMITS, MAX_PATH_PARAM_LENGTH, REDACTED, type InputLimits } from "./security";
export type * from "./types";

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
const DEFAULT_API_VERSION = "2015-04-08";
const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 2_000;
const MAX_ERROR_BODY_CHARS = 512;

interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** Path parameters of an operation. */
type PathParams = Readonly<Record<string, string | undefined>>;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Fills a path template, validating and percent-encoding every parameter. */
function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(assertSafePathSegment(key, value));
  });
}

/** Resolves an operation id, refusing unknown names. */
function requireEndpoint(operationId: string): EndpointSpec {
  const endpoint = findEndpoint(operationId);
  if (!endpoint) {
    throw new Error(`Unknown operationId: ${operationId}`);
  }
  return endpoint;
}

/** Parses a response body, refusing oversized or deeply nested payloads. */
function parseBody(text: string, ok: boolean, limits: InputLimits): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (text.length > limits.maxBytes) {
    throw new Error("Response payload too large");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text.slice(0, MAX_ERROR_BODY_CHARS));
    }
    return text.slice(0, MAX_ERROR_BODY_CHARS);
  }
  return assertWithinLimits(parsed, limits);
}

function normalizeQueryValue(key: string, value: QueryValue): string | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  const text = String(value);
  if (/[\u0000-\u001f\u007f]/.test(text)) {
    throw new Error(`Control character in query parameter: ${key}`);
  }
  if (text.length > MAX_QUERY_VALUE_LENGTH) {
    throw new Error(`Query parameter too long: ${key}`);
  }
  return text;
}

/**
 * Typed client for the Azure Cosmos DB Resource Provider API.
 *
 * @example
 * const client = new CosmosDbClient({ token: process.env.AZURE_TOKEN });
 * const accounts = await client.invoke("DatabaseAccounts_List", { subscriptionId });
 */
export class CosmosDbClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly origin: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly limits: InputLimits;

  constructor(options: ClientOptions = {}) {
    const rawBase = options.baseUrl ?? DEFAULT_BASE_URL;
    const base = assertSafeBaseUrl(rawBase);
    this.baseUrl = rawBase.endsWith("/") ? rawBase.slice(0, -1) : rawBase;
    this.origin = base.origin;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.limits = DEFAULT_LIMITS;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    assertSafeRequestPath(path);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${this.baseUrl}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("URL credentials rejected");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      assertSafeQueryKey(key);
      const text = normalizeQueryValue(key, value);
      if (text !== null) {
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /**
   * Dispatch any operation from {@link SDK_ENDPOINTS} by its `operationId`.
   * `pathParams` fill the `{...}` placeholders of the operation path.
   */
  async invoke(
    operationId: string,
    pathParams: PathParams = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const endpoint = requireEndpoint(operationId);
    return this.sendRaw(endpoint.method, fillPath(endpoint.path, pathParams), { body, signal: options.signal });
  }

  /** `GET /providers/Microsoft.DocumentDB/operations`. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.call<OperationListResult>("Operations_List", {}, undefined, options);
  }

  /** `GET /.../databaseAccounts/{accountName}`. */
  async getDatabaseAccount(scope: AccountScope, options: RequestOptions = {}): Promise<DatabaseAccount> {
    return this.call<DatabaseAccount>("DatabaseAccounts_Get", { ...scope }, undefined, options);
  }

  /** `DELETE /.../databaseAccounts/{accountName}`. */
  async deleteDatabaseAccount(scope: AccountScope, options: RequestOptions = {}): Promise<void> {
    await this.call("DatabaseAccounts_Delete", { ...scope }, undefined, options);
  }

  /** `PUT /.../databaseAccounts/{accountName}`. */
  async createOrUpdateDatabaseAccount(
    scope: AccountScope,
    body: DatabaseAccountCreateUpdateParameters,
    options: RequestOptions = {}
  ): Promise<DatabaseAccount> {
    return this.call<DatabaseAccount>("DatabaseAccounts_CreateOrUpdate", { ...scope }, body, options);
  }

  /** `GET /.../databaseAccounts/{accountName}/metrics`. */
  async listDatabaseAccountMetrics(
    scope: AccountScope,
    params: { filter: string },
    options: RequestOptions = {}
  ): Promise<MetricListResult> {
    const endpoint = requireEndpoint("DatabaseAccounts_ListMetrics");
    return this.send<MetricListResult>(endpoint.method, fillPath(endpoint.path, { ...scope }), {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `POST /.../databaseAccounts/{accountName}/listKeys`. */
  async listKeys(scope: AccountScope, options: RequestOptions = {}): Promise<DatabaseAccountListKeysResult> {
    return this.call<DatabaseAccountListKeysResult>("DatabaseAccounts_ListKeys", { ...scope }, undefined, options);
  }

  /** `POST /.../databaseAccounts/{accountName}/regenerateKey`. */
  async regenerateKey(
    scope: AccountScope,
    body: DatabaseAccountRegenerateKeyParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call("DatabaseAccounts_RegenerateKey", { ...scope }, body, options);
  }

  private async call<T>(
    operationId: string,
    params: PathParams = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    return (await this.invoke(operationId, params, body, options)) as T;
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    return (await this.sendRaw(method, path, options)) as T;
  }

  private buildHeaders(bodyText: string | undefined): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(assertHeaderName(key), assertHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (bodyText !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    if (this.token !== undefined) {
      headers.set("Authorization", `Bearer ${assertHeaderValue(this.token)}`);
    }
    return headers;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<unknown> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    let bodyText: string | undefined;
    if (options.body !== undefined) {
      const serialized = JSON.stringify(sanitizeJsonValue(options.body, this.limits));
      if (serialized.length > this.limits.maxBytes) {
        throw new Error("Request body too large");
      }
      bodyText = serialized;
    }
    const headers = this.buildHeaders(bodyText);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (options.signal?.aborted) {
        throw new DOMException("The operation was aborted.", "AbortError");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      let retryDelay: number | null = null;
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, this.limits);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          retryDelay = this.retryDelay(response, attempt);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || options.signal?.aborted === true) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          retryDelay = this.baseDelayMs * (attempt + 1);
          continue;
        }
        throw this.scrub(error);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
        if (retryDelay !== null) {
          await sleep(retryDelay);
        }
      }
    }

    if (lastError instanceof Error) {
      throw this.scrub(lastError);
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  /** Ensures transport errors can never echo the bearer token back to a caller. */
  private scrub(error: unknown): unknown {
    if (error instanceof ApiError) {
      return new ApiError(redactSecrets(error.message, [this.token]), error.status, error.body);
    }
    if (error instanceof Error) {
      const message = redactSecrets(error.message, [this.token]);
      return message === error.message ? error : new Error(message);
    }
    return new Error("Request failed");
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new CosmosDbClient(options)`. */
export function createClient(options: ClientOptions = {}): CosmosDbClient {
  return new CosmosDbClient(options);
}
