/**
 * Zero-dependency TypeScript SDK for the Azure Key Vault management API
 * (`apisguru-apis-azure.com-keyvault-2015-06-01-swagger`).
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

/** 100% of the operations defined in the Key Vault OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults",
    operationId: "Vaults_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
    operationId: "Vaults_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
    operationId: "Vaults_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
    operationId: "Vaults_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resources",
    operationId: "Vaults_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Permissions the identity has for keys, secrets and certificates. */
export interface Permissions {
  readonly certificates?: readonly string[];
  readonly keys?: readonly string[];
  readonly secrets?: readonly string[];
}

/** An identity that has access to the key vault. */
export interface AccessPolicyEntry {
  readonly applicationId?: string;
  readonly objectId: string;
  readonly permissions: Permissions;
  readonly tenantId: string;
}

/** SKU details. */
export interface Sku {
  readonly family: "A";
  readonly name: "standard" | "premium";
}

/** Properties of the vault. */
export interface VaultProperties {
  readonly accessPolicies: readonly AccessPolicyEntry[];
  readonly enableSoftDelete?: boolean;
  readonly enabledForDeployment?: boolean;
  readonly enabledForDiskEncryption?: boolean;
  readonly enabledForTemplateDeployment?: boolean;
  readonly sku: Sku;
  readonly tenantId: string;
  readonly vaultUri?: string;
}

/** Key Vault resource. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Extended vault resource. */
export interface Vault extends Resource {
  readonly properties: VaultProperties;
}

/** Parameters for creating or updating a vault. */
export interface VaultCreateOrUpdateParameters {
  readonly location: string;
  readonly properties: VaultProperties;
  readonly tags?: Readonly<Record<string, string>>;
}

/** List of vaults. */
export interface VaultListResult {
  readonly nextLink?: string;
  readonly value?: readonly Vault[];
}

/** List of vault resources. */
export interface ResourceListResult {
  readonly nextLink?: string;
  readonly value?: readonly Resource[];
}

/** Constructor options for {@link KeyVaultClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-06-01`. */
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
const DEFAULT_API_VERSION = "2015-06-01";
const DEFAULT_RESOURCE_FILTER = "resourceType eq 'Microsoft.KeyVault/vaults'";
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
  readonly skipApiVersion?: boolean;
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
  if (value.includes("\\")) {
    throw new Error("Path traversal segment rejected");
  }
  for (const segment of value.split("/")) {
    if (segment === "." || segment === "..") {
      throw new Error("Path traversal segment rejected");
    }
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

/**
 * Typed client for the Azure Key Vault management API.
 *
 * @example
 * const client = new KeyVaultClient({ token: process.env.AZURE_TOKEN });
 * const vaults = await client.listVaultsByResourceGroup(subscriptionId, "rg1");
 */
export class KeyVaultClient {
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

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults` - lists vaults in a resource group. */
  async listVaultsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    params: { top?: number } = {},
    options: RequestOptions = {}
  ): Promise<VaultListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults",
      { subscriptionId, resourceGroupName }
    );
    return this.send<VaultListResult>("GET", path, {
      query: { "$top": params.top },
      signal: options.signal,
    });
  }

  /** `DELETE .../vaults/{vaultName}` - deletes the specified Azure key vault. */
  async deleteVault(
    subscriptionId: string,
    resourceGroupName: string,
    vaultName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
      { subscriptionId, resourceGroupName, vaultName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../vaults/{vaultName}` - gets the specified Azure key vault. */
  async getVault(
    subscriptionId: string,
    resourceGroupName: string,
    vaultName: string,
    options: RequestOptions = {}
  ): Promise<Vault> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
      { subscriptionId, resourceGroupName, vaultName }
    );
    return this.send<Vault>("GET", path, { signal: options.signal });
  }

  /** `PUT .../vaults/{vaultName}` - creates or updates a key vault. */
  async createOrUpdateVault(
    subscriptionId: string,
    resourceGroupName: string,
    vaultName: string,
    body: VaultCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Vault> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
      { subscriptionId, resourceGroupName, vaultName }
    );
    return this.send<Vault>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resources` - lists vaults in the subscription. */
  async listVaults(
    subscriptionId: string,
    params: { filter?: string; top?: number; apiVersion?: string } = {},
    options: RequestOptions = {}
  ): Promise<ResourceListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/resources", { subscriptionId });
    return this.send<ResourceListResult>("GET", path, {
      query: {
        "$filter": params.filter ?? DEFAULT_RESOURCE_FILTER,
        "$top": params.top,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      signal: options.signal,
      skipApiVersion: true,
    });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const query: Record<string, QueryValue> = { ...options.query };
    if (!options.skipApiVersion && query["api-version"] === undefined) {
      query["api-version"] = this.apiVersion;
    }
    const url = this.buildUrl(path, query);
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

/** Convenience factory mirroring `new KeyVaultClient(options)`. */
export function createClient(options: ClientOptions = {}): KeyVaultClient {
  return new KeyVaultClient(options);
}
