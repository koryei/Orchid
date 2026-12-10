/**
 * Zero-dependency TypeScript SDK for the Azure Key Vault Secrets management
 * API (`apisguru-apis-azure.com-keyvault-secrets-2018-02-14-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SECRETS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/secrets";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SECRETS_PATH, operationId: "Secrets_List" },
  { method: "GET", path: `${SECRETS_PATH}/{secretName}`, operationId: "Secrets_Get" },
  { method: "PATCH", path: `${SECRETS_PATH}/{secretName}`, operationId: "Secrets_Update" },
  { method: "PUT", path: `${SECRETS_PATH}/{secretName}`, operationId: "Secrets_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
}

/** The object attributes managed by the KeyVault service. */
export interface Attributes {
  created?: number;
  enabled?: boolean;
  exp?: number;
  nbf?: number;
  updated?: number;
}

/** The secret management attributes. */
export interface SecretAttributes extends Attributes {}

/** Properties of the secret. */
export interface SecretProperties {
  attributes?: SecretAttributes;
  contentType?: string;
  secretUri?: string;
  secretUriWithVersion?: string;
  value?: string;
}

/** Properties of the secret supplied when patching. */
export interface SecretPatchProperties {
  attributes?: SecretAttributes;
  contentType?: string;
  value?: string;
}

/** Resource information with extended details. */
export interface Secret extends ArmResource {
  properties?: SecretProperties;
}

/** Parameters for creating or updating a secret. */
export interface SecretCreateOrUpdateParameters {
  properties: SecretProperties;
  tags?: Record<string, string>;
}

/** Parameters for patching a secret. */
export interface SecretPatchParameters {
  properties?: SecretPatchProperties;
  tags?: Record<string, string>;
}

/** List of secrets. */
export interface SecretListResult {
  nextLink?: string;
  value?: Secret[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the service host of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2018-02-14-preview`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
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

/** Options accepted by `listSecrets`. */
export interface ListSecretsParams {
  subscriptionId?: string;
  resourceGroupName: string;
  vaultName: string;
  top?: number;
}

/** Options accepted by `getSecret`. */
export interface SecretKeyParams {
  subscriptionId?: string;
  resourceGroupName: string;
  vaultName: string;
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
const DEFAULT_API_VERSION = "2018-02-14-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\") || raw.includes("/")) {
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
 * Typed client for the Azure Key Vault Secrets management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const secrets = await client.listSecrets({ resourceGroupName: "rg", vaultName: "vault" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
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

  private subscriptionOf(subscriptionId: string | undefined): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return resolved;
  }

  private vaultPath(sub: string, resourceGroupName: string, vaultName: string): string {
    return `/subscriptions/${encodeSegment(sub)}/resourceGroups/${encodeSegment(
      resourceGroupName
    )}/providers/Microsoft.KeyVault/vaults/${encodeSegment(vaultName)}/secrets`;
  }

  /** `GET .../vaults/{vaultName}/secrets` — list the secrets in a vault. */
  async listSecrets(params: ListSecretsParams, options: RequestOptions = {}): Promise<SecretListResult> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<SecretListResult>(
      "GET",
      this.vaultPath(sub, params.resourceGroupName, params.vaultName),
      { $top: params.top },
      undefined,
      options
    );
  }

  /** `GET .../vaults/{vaultName}/secrets/{secretName}` — get one secret. */
  async getSecret(params: SecretKeyParams, options: RequestOptions = {}): Promise<Secret> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<Secret>(
      "GET",
      `${this.vaultPath(sub, params.resourceGroupName, params.vaultName)}/${encodeSegment(params.secretName)}`,
      {},
      undefined,
      options
    );
  }

  /** `PATCH .../vaults/{vaultName}/secrets/{secretName}` — update a secret. */
  async updateSecret(
    params: SecretKeyParams,
    body: SecretPatchParameters,
    options: RequestOptions = {}
  ): Promise<Secret> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<Secret>(
      "PATCH",
      `${this.vaultPath(sub, params.resourceGroupName, params.vaultName)}/${encodeSegment(params.secretName)}`,
      {},
      body,
      options
    );
  }

  /** `PUT .../vaults/{vaultName}/secrets/{secretName}` — create or update a secret. */
  async createOrUpdateSecret(
    params: SecretKeyParams,
    body: SecretCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Secret> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<Secret>(
      "PUT",
      `${this.vaultPath(sub, params.resourceGroupName, params.vaultName)}/${encodeSegment(params.secretName)}`,
      {},
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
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
          return parsed as T;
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
