/**
 * Zero-dependency TypeScript SDK for the Azure Key Vault secrets management
 * service (`apisguru-apis-azure.com-keyvault-secrets-2016-10-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/secrets",
    operationId: "Secrets_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/secrets/{secretName}",
    operationId: "Secrets_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/secrets/{secretName}",
    operationId: "Secrets_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/secrets/{secretName}",
    operationId: "Secrets_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated vault routes. */
export type PathValue = string | number | boolean;

/** The object attributes managed by the KeyVault service. */
export interface Attributes {
  readonly created?: number;
  readonly enabled?: boolean;
  readonly exp?: number;
  readonly nbf?: number;
  readonly updated?: number;
}

/** The secret management attributes. */
export type SecretAttributes = Attributes;

/** Properties of the secret. */
export interface SecretProperties {
  readonly attributes?: SecretAttributes;
  readonly contentType?: string;
  readonly secretUri?: string;
  readonly secretUriWithVersion?: string;
  readonly value?: string;
}

/** Properties of the secret patch payload. */
export interface SecretPatchProperties {
  readonly attributes?: SecretAttributes;
  readonly contentType?: string;
  readonly value?: string;
}

/** Key Vault resource envelope describing a secret. */
export interface Secret {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties: SecretProperties;
}

/** List of secrets. */
export interface SecretListResult {
  readonly nextLink?: string;
  readonly value?: readonly Secret[];
}

/** Parameters for creating or updating a secret. */
export interface SecretCreateOrUpdateParameters {
  readonly properties: SecretProperties;
  readonly tags?: Record<string, string>;
}

/** Parameters for patching a secret. */
export interface SecretPatchParameters {
  readonly properties?: SecretPatchProperties;
  readonly tags?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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
  signal?: AbortSignal;
  apiVersion?: string;
}

/** Parameters shared by every vault-scoped route. */
export interface VaultParams {
  subscriptionId: string;
  resourceGroupName: string;
  vaultName: string;
}

/** Parameters for the secrets listing. */
export interface SecretsListParams extends VaultParams {
  top?: number;
}

/** Parameters addressing a single secret. */
export interface SecretParams extends VaultParams {
  secretName: string;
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
const DEFAULT_API_VERSION = "2016-10-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const VAULT_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}";

const SECRETS_PATH = `${VAULT_BASE}/secrets`;
const SECRET_PATH = `${VAULT_BASE}/secrets/{secretName}`;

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
 * Typed client for the Azure Key Vault secrets management service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const secrets = await client.secretsList({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   vaultName: "vault",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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
      const value = pathParams[key];
      if (value === undefined) {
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

  /** `GET .../vaults/{vaultName}/secrets` — lists the secrets in a vault (Secrets_List). */
  async secretsList(params: SecretsListParams, options: RequestOptions = {}): Promise<SecretListResult> {
    return this.request<SecretListResult>(
      "GET",
      SECRETS_PATH,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        vaultName: params.vaultName,
      },
      { $top: params.top },
      undefined,
      options
    );
  }

  /** `GET .../vaults/{vaultName}/secrets/{secretName}` — gets the specified secret (Secrets_Get). */
  async secretsGet(params: SecretParams, options: RequestOptions = {}): Promise<Secret> {
    return this.request<Secret>(
      "GET",
      SECRET_PATH,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        vaultName: params.vaultName,
        secretName: params.secretName,
      },
      {},
      undefined,
      options
    );
  }

  /** `PATCH .../vaults/{vaultName}/secrets/{secretName}` — updates a secret (Secrets_Update). */
  async secretsUpdate(
    params: SecretParams,
    body: SecretPatchParameters,
    options: RequestOptions = {}
  ): Promise<Secret> {
    return this.request<Secret>(
      "PATCH",
      SECRET_PATH,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        vaultName: params.vaultName,
        secretName: params.secretName,
      },
      {},
      body,
      options
    );
  }

  /** `PUT .../vaults/{vaultName}/secrets/{secretName}` — creates or updates a secret (Secrets_CreateOrUpdate). */
  async secretsCreateOrUpdate(
    params: SecretParams,
    body: SecretCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Secret> {
    return this.request<Secret>(
      "PUT",
      SECRET_PATH,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        vaultName: params.vaultName,
        secretName: params.secretName,
      },
      {},
      body,
      options
    );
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
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        const payload = body === undefined ? undefined : JSON.stringify(body);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
