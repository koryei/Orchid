/**
 * Zero-dependency TypeScript SDK for the Azure Key Vault Secrets Management
 * API (`apisguru-apis-azure.com-keyvault-secrets-2018-02-14-swagger`).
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

const SECRETS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/secrets";
const SECRET_PATH = `${SECRETS_PATH}/{secretName}`;

/** 100% of the operations defined in the Key Vault secrets OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SECRETS_PATH, operationId: "Secrets_List" },
  { method: "GET", path: SECRET_PATH, operationId: "Secrets_Get" },
  { method: "PATCH", path: SECRET_PATH, operationId: "Secrets_Update" },
  { method: "PUT", path: SECRET_PATH, operationId: "Secrets_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters shared by every secrets operation. */
export interface VaultScope {
  /** Subscription credentials which uniquely identify the Azure subscription. */
  readonly subscriptionId: string;
  /** The name of the Resource Group to which the vault belongs. */
  readonly resourceGroupName: string;
  /** The name of the vault. */
  readonly vaultName: string;
}

/** Scope plus the secret name used by the single-secret operations. */
export interface SecretScope extends VaultScope {
  /** The name of the secret. */
  readonly secretName: string;
}

/** The object attributes managed by the Key Vault service. */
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

/** Properties of the secret used by PATCH. */
export interface SecretPatchProperties {
  readonly attributes?: SecretAttributes;
  readonly contentType?: string;
  readonly value?: string;
}

/** Resource information with extended details. */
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

/** Constructor options for {@link KeyVaultSecretsClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI `servers[0].url`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-02-14`. */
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

/** Options accepted by `Secrets_List`. */
export interface ListSecretsOptions extends RequestOptions {
  /** Maximum number of results to return (`$top`). */
  readonly top?: number;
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
const DEFAULT_API_VERSION = "2018-02-14";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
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

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * Typed client for the Azure Key Vault Secrets Management API.
 *
 * @example
 * const client = new KeyVaultSecretsClient({ token: process.env.AZURE_TOKEN });
 * const secrets = await client.listSecrets({
 *   subscriptionId: "00000000-0000-0000-0000-000000000000",
 *   resourceGroupName: "sample-group",
 *   vaultName: "sample-vault",
 * });
 */
export class KeyVaultSecretsClient {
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
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Render the secrets collection path for a vault scope. */
  collectionPath(scope: VaultScope): string {
    return SECRETS_PATH.replace("{subscriptionId}", encodeSegment(scope.subscriptionId))
      .replace("{resourceGroupName}", encodeSegment(scope.resourceGroupName))
      .replace("{vaultName}", encodeSegment(scope.vaultName));
  }

  /** Render the single-secret path for a secret scope. */
  secretPath(scope: SecretScope): string {
    return `${this.collectionPath(scope)}/${encodeSegment(scope.secretName)}`;
  }

  /** `GET .../secrets` - the List operation gets information about the secrets in a vault. */
  async listSecrets(scope: VaultScope, options: ListSecretsOptions = {}): Promise<SecretListResult> {
    const result = await this.sendRaw("GET", this.collectionPath(scope), {
      query: { $top: options.top },
      signal: options.signal,
    });
    return isRecord(result.data) ? (result.data as SecretListResult) : { value: [] };
  }

  /** `GET .../secrets/{secretName}` - gets the specified secret. */
  async getSecret(scope: SecretScope, options: RequestOptions = {}): Promise<Secret> {
    const result = await this.sendRaw("GET", this.secretPath(scope), { signal: options.signal });
    return result.data as Secret;
  }

  /** `PATCH .../secrets/{secretName}` - updates a secret in the specified subscription. */
  async updateSecret(
    scope: SecretScope,
    body: SecretPatchParameters,
    options: RequestOptions = {}
  ): Promise<Secret> {
    const result = await this.sendRaw("PATCH", this.secretPath(scope), {
      body,
      signal: options.signal,
    });
    return result.data as Secret;
  }

  /** `PUT .../secrets/{secretName}` - creates or updates a secret in a key vault. */
  async createOrUpdateSecret(
    scope: SecretScope,
    body: SecretCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Secret> {
    const result = await this.sendRaw("PUT", this.secretPath(scope), {
      body,
      signal: options.signal,
    });
    return result.data as Secret;
  }

  /**
   * Follows `nextLink` starting from {@link listSecrets} and returns every
   * secret across all pages.
   */
  async listAllSecrets(scope: VaultScope, options: ListSecretsOptions = {}): Promise<readonly Secret[]> {
    const collected: Secret[] = [];
    let page = await this.listSecrets(scope, options);
    for (let guard = 0; guard < 100; guard += 1) {
      for (const entry of page.value ?? []) {
        collected.push(entry);
      }
      const next = page.nextLink;
      if (next === undefined || next.length === 0) {
        return collected;
      }
      page = await this.followNextLink(next, options);
    }
    return collected;
  }

  private async followNextLink(nextLink: string, options: RequestOptions): Promise<SecretListResult> {
    const target = new URL(nextLink, this.baseUrl);
    const origin = new URL(this.baseUrl).origin;
    if (target.origin !== origin) {
      throw new Error("nextLink origin mismatch (SSRF blocked)");
    }
    const result = await this.sendRaw("GET", `${target.pathname}${target.search}`, {
      signal: options.signal,
      absolute: true,
    });
    return isRecord(result.data) ? (result.data as SecretListResult) : { value: [] };
  }

  private async sendRaw(
    method: string,
    path: string,
    options: SendOptions & { readonly absolute?: boolean }
  ): Promise<RawResult> {
    const url = options.absolute
      ? new URL(path, this.baseUrl)
      : this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    if (options.absolute) {
      url.searchParams.set("api-version", this.apiVersion);
    }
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
          return { status: response.status, data: parsed };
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
      return Math.min(retryAfter * 1000, MAX_RETRY_DELAY_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new KeyVaultSecretsClient(options)`. */
export function createClient(options: ClientOptions = {}): KeyVaultSecretsClient {
  return new KeyVaultSecretsClient(options);
}
