/**
 * Zero-dependency TypeScript SDK for the Azure API Management Identity Provider
 * API (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-5`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  ApiError,
  type ClientOptions,
  type ClientSecretContract,
  type CreateOrUpdateOptions,
  type EndpointSpec,
  type FetchLike,
  type IdentityProviderContract,
  type IdentityProviderCreateContract,
  type IdentityProviderList,
  type IdentityProviderRef,
  type IdentityProviderScope,
  type IdentityProviderUpdateParameters,
  type ListOptions,
  type QueryValue,
  type RequestOptions,
  type UpdateOptions,
} from "./types";

export {
  ApiError,
  type ClientOptions,
  type ClientSecretContract,
  type CreateOrUpdateOptions,
  type EndpointSpec,
  type FetchLike,
  type IdentityProviderContract,
  type IdentityProviderCreateContract,
  type IdentityProviderList,
  type IdentityProviderRef,
  type IdentityProviderScope,
  type IdentityProviderUpdateParameters,
  type ListOptions,
  type QueryValue,
  type RequestOptions,
  type UpdateOptions,
};

const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PROVIDER_PATH = `${SERVICE_PREFIX}/identityProviders/{identityProviderName}`;

/** 100% of the operations defined in the API Management Identity Provider document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${SERVICE_PREFIX}/identityProviders`, operationId: "IdentityProvider_ListByService" },
  { method: "HEAD", path: PROVIDER_PATH, operationId: "IdentityProvider_GetEntityTag" },
  { method: "GET", path: PROVIDER_PATH, operationId: "IdentityProvider_Get" },
  { method: "PUT", path: PROVIDER_PATH, operationId: "IdentityProvider_CreateOrUpdate" },
  { method: "PATCH", path: PROVIDER_PATH, operationId: "IdentityProvider_Update" },
  { method: "DELETE", path: PROVIDER_PATH, operationId: "IdentityProvider_Delete" },
  { method: "POST", path: `${PROVIDER_PATH}/listSecrets`, operationId: "IdentityProvider_ListSecrets" },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2023-05-01-preview";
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
  readonly headers?: Record<string, string>;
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
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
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

function providerPath(scope: IdentityProviderRef): string {
  return fillPath(PROVIDER_PATH, {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    serviceName: scope.serviceName,
    identityProviderName: scope.identityProviderName,
  });
}

function servicePath(scope: IdentityProviderScope): string {
  return fillPath(`${SERVICE_PREFIX}/identityProviders`, {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    serviceName: scope.serviceName,
  });
}

/**
 * Typed client for the Azure API Management Identity Provider management API.
 *
 * @example
 * const client = new ApiManagementClient({ token: process.env.AZURE_TOKEN });
 * const providers = await client.listIdentityProviders({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class ApiManagementClient {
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

  /** `GET .../identityProviders` - lists the identity providers of a service. */
  async listIdentityProviders(
    scope: IdentityProviderScope,
    options: ListOptions = {}
  ): Promise<IdentityProviderList> {
    return this.send<IdentityProviderList>("GET", servicePath(scope), {
      query: { "$filter": options.filter, "$top": options.top, "$skip": options.skip },
      signal: options.signal,
    });
  }

  /** `HEAD .../identityProviders/{identityProviderName}` - returns the entity ETag. */
  async getEntityTag(scope: IdentityProviderRef, options: RequestOptions = {}): Promise<string | null> {
    const result = await this.sendRaw("HEAD", providerPath(scope), { signal: options.signal });
    return result.headers.get("ETag");
  }

  /** `GET .../identityProviders/{identityProviderName}` - reads one provider. */
  async getIdentityProvider(
    scope: IdentityProviderRef,
    options: RequestOptions = {}
  ): Promise<IdentityProviderContract> {
    return this.send<IdentityProviderContract>("GET", providerPath(scope), { signal: options.signal });
  }

  /** `PUT .../identityProviders/{identityProviderName}` - creates or replaces one provider. */
  async createOrUpdateIdentityProvider(
    scope: IdentityProviderRef,
    body: IdentityProviderCreateContract,
    options: CreateOrUpdateOptions = {}
  ): Promise<IdentityProviderContract> {
    const headers: Record<string, string> = {};
    if (options.ifMatch !== undefined) {
      headers["If-Match"] = options.ifMatch;
    }
    return this.send<IdentityProviderContract>("PUT", providerPath(scope), {
      body,
      headers,
      signal: options.signal,
    });
  }

  /** `PATCH .../identityProviders/{identityProviderName}` - partially updates one provider. */
  async updateIdentityProvider(
    scope: IdentityProviderRef,
    body: IdentityProviderUpdateParameters,
    options: UpdateOptions = {}
  ): Promise<IdentityProviderContract> {
    const headers: Record<string, string> = {};
    if (options.ifMatch !== undefined) {
      headers["If-Match"] = options.ifMatch;
    }
    return this.send<IdentityProviderContract>("PATCH", providerPath(scope), {
      body,
      headers,
      signal: options.signal,
    });
  }

  /** `DELETE .../identityProviders/{identityProviderName}` - removes one provider. */
  async deleteIdentityProvider(scope: IdentityProviderRef, options: UpdateOptions = {}): Promise<void> {
    const headers: Record<string, string> = {};
    if (options.ifMatch !== undefined) {
      headers["If-Match"] = options.ifMatch;
    }
    await this.sendRaw("DELETE", providerPath(scope), { headers, signal: options.signal });
  }

  /** `POST .../identityProviders/{identityProviderName}/listSecrets` - reads the client secret. */
  async listIdentityProviderSecrets(
    scope: IdentityProviderRef,
    options: RequestOptions = {}
  ): Promise<ClientSecretContract> {
    return this.send<ClientSecretContract>("POST", `${providerPath(scope)}/listSecrets`, {
      signal: options.signal,
    });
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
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

/** Convenience factory mirroring `new ApiManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): ApiManagementClient {
  return new ApiManagementClient(options);
}
