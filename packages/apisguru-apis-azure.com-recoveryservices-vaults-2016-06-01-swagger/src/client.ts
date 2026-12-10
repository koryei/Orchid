/**
 * Zero-dependency TypeScript SDK for the Azure Recovery Services vaults API
 * (`apisguru-apis-azure.com-recoveryservices-vaults-2016-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Recovery Services vaults OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.RecoveryServices/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/vaults",
    operationId: "Vaults_ListBySubscriptionId",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/locations/{location}/checkNameAvailability",
    operationId: "RecoveryServices_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults",
    operationId: "Vaults_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}",
    operationId: "Vaults_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}",
    operationId: "Vaults_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}",
    operationId: "Vaults_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}",
    operationId: "Vaults_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/extendedInformation/vaultExtendedInfo",
    operationId: "VaultExtendedInfo_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/extendedInformation/vaultExtendedInfo",
    operationId: "VaultExtendedInfo_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/extendedInformation/vaultExtendedInfo",
    operationId: "VaultExtendedInfo_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Localized display information of an operation. */
export interface ClientDiscoveryDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Shoebox log specification in a client discovery document. */
export interface ClientDiscoveryForLogSpecification {
  readonly blobDuration?: string;
  readonly displayName?: string;
  readonly name?: string;
}

/** Shoebox service specification in a client discovery document. */
export interface ClientDiscoveryForServiceSpecification {
  readonly logSpecifications?: readonly ClientDiscoveryForLogSpecification[];
}

/** Shoebox properties in a client discovery document. */
export interface ClientDiscoveryForProperties {
  readonly serviceSpecification?: ClientDiscoveryForServiceSpecification;
}

/** Available operation details. */
export interface ClientDiscoveryValueForSingleApi {
  readonly display?: ClientDiscoveryDisplay;
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: ClientDiscoveryForProperties;
}

/** Operations list response which contains the list of available APIs. */
export interface ClientDiscoveryResponse {
  readonly nextLink?: string;
  readonly value?: readonly ClientDiscoveryValueForSingleApi[];
}

/** ARM resource. */
export interface Resource {
  readonly eTag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Tracked resource with location. */
export interface TrackedResource extends Resource {
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Identifies the unique system identifier for each Azure resource. */
export interface Sku {
  readonly name: string;
}

/** Details for upgrading a vault. */
export interface UpgradeDetails {
  readonly endTimeUtc?: string;
  readonly lastUpdatedTimeUtc?: string;
  readonly message?: string;
  readonly operationId?: string;
  readonly previousResourceId?: string;
  readonly startTimeUtc?: string;
  readonly status?: string;
  readonly triggerType?: string;
  readonly upgradedResourceId?: string;
}

/** Properties of the vault. */
export interface VaultProperties {
  readonly provisioningState?: string;
  readonly upgradeDetails?: UpgradeDetails;
}

/** Resource information, as returned by the resource provider. */
export interface Vault extends TrackedResource {
  readonly properties?: VaultProperties;
  readonly sku?: Sku;
}

/** The response model for a list of vaults. */
export interface VaultList {
  readonly nextLink?: string;
  readonly value?: readonly Vault[];
}

/** Patch tracked resource with location. */
export interface PatchTrackedResource extends Resource {
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Patch resource information, as returned by the resource provider. */
export interface PatchVault extends PatchTrackedResource {
  readonly properties?: VaultProperties;
  readonly sku?: Sku;
}

/** Vault extended information. */
export interface VaultExtendedInfo {
  readonly algorithm?: string;
  readonly encryptionKey?: string;
  readonly encryptionKeyThumbprint?: string;
  readonly integrityKey?: string;
}

/** Vault extended information resource. */
export interface VaultExtendedInfoResource extends Resource {
  readonly properties?: VaultExtendedInfo;
}

/** Resource name availability input parameters. */
export interface CheckNameAvailabilityParameters {
  readonly name?: string;
  readonly type?: string;
}

/** Response for the check name availability API. */
export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** Check name availability response resource. */
export interface CheckNameAvailabilityResultResource extends Resource {
  readonly properties?: CheckNameAvailabilityResult;
}

/** Constructor options for {@link RecoveryServicesVaultsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2016-06-01`. */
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
const DEFAULT_API_VERSION = "2016-06-01";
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
  return template
    .replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
      const key = rawKey.trim();
      const value = params[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeSegment(key, value);
    })
    .replace(/\/{2,}/g, "/");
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

/** Shared path parameters of the vault-scoped operations. */
export interface VaultKey {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly vaultName: string;
}

/** Path parameters of the extended information operations. */
export interface VaultExtendedInfoKey extends VaultKey {}

/** Parameters of {@link RecoveryServicesVaultsClient.checkNameAvailability}. */
export interface CheckNameAvailabilityParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly location: string;
  readonly body: CheckNameAvailabilityParameters;
}

/**
 * Typed client for the Azure Recovery Services vaults management API.
 *
 * @example
 * const client = new RecoveryServicesVaultsClient({ token: process.env.AZURE_TOKEN });
 * const operations = await client.listOperations();
 */
export class RecoveryServicesVaultsClient {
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

  /** `GET /providers/Microsoft.RecoveryServices/operations` - list available operations. */
  async listOperations(options: RequestOptions = {}): Promise<ClientDiscoveryResponse> {
    return this.send<ClientDiscoveryResponse>("GET", "/providers/Microsoft.RecoveryServices/operations", {
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/vaults`. */
  async listVaultsBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<VaultList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/vaults", {
      subscriptionId,
    });
    return this.send<VaultList>("GET", path, { signal: options.signal });
  }

  /** `POST .../locations/{location}/checkNameAvailability`. */
  async checkNameAvailability(
    params: CheckNameAvailabilityParams,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResultResource> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/locations/{location}/checkNameAvailability",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        location: params.location,
      }
    );
    return this.send<CheckNameAvailabilityResultResource>("POST", path, {
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults`. */
  async listVaultsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<VaultList> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults",
      { subscriptionId, resourceGroupName }
    );
    return this.send<VaultList>("GET", path, { signal: options.signal });
  }

  /** `GET .../vaults/{vaultName}` - get the vault details. */
  async getVault(key: VaultKey, options: RequestOptions = {}): Promise<Vault> {
    return this.send<Vault>("GET", this.vaultPath(key), { signal: options.signal });
  }

  /** `PUT .../vaults/{vaultName}` - create or update a vault. */
  async createOrUpdateVault(key: VaultKey, body: Vault, options: RequestOptions = {}): Promise<Vault> {
    return this.send<Vault>("PUT", this.vaultPath(key), { body, signal: options.signal });
  }

  /** `PATCH .../vaults/{vaultName}` - update a vault. */
  async updateVault(key: VaultKey, body: PatchVault, options: RequestOptions = {}): Promise<Vault> {
    return this.send<Vault>("PATCH", this.vaultPath(key), { body, signal: options.signal });
  }

  /** `DELETE .../vaults/{vaultName}` - delete a vault. */
  async deleteVault(key: VaultKey, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("DELETE", this.vaultPath(key), { signal: options.signal });
  }

  /** `GET .../extendedInformation/vaultExtendedInfo`. */
  async getExtendedInfo(key: VaultExtendedInfoKey, options: RequestOptions = {}): Promise<VaultExtendedInfoResource> {
    return this.send<VaultExtendedInfoResource>("GET", this.extendedInfoPath(key), { signal: options.signal });
  }

  /** `PUT .../extendedInformation/vaultExtendedInfo` - create extended info. */
  async createOrUpdateExtendedInfo(
    key: VaultExtendedInfoKey,
    body: VaultExtendedInfoResource,
    options: RequestOptions = {}
  ): Promise<VaultExtendedInfoResource> {
    return this.send<VaultExtendedInfoResource>("PUT", this.extendedInfoPath(key), {
      body,
      signal: options.signal,
    });
  }

  /** `PATCH .../extendedInformation/vaultExtendedInfo` - update extended info. */
  async updateExtendedInfo(
    key: VaultExtendedInfoKey,
    body: VaultExtendedInfoResource,
    options: RequestOptions = {}
  ): Promise<VaultExtendedInfoResource> {
    return this.send<VaultExtendedInfoResource>("PATCH", this.extendedInfoPath(key), {
      body,
      signal: options.signal,
    });
  }

  private vaultPath(key: VaultKey): string {
    return fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}",
      { ...key }
    );
  }

  private extendedInfoPath(key: VaultExtendedInfoKey): string {
    return fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/extendedInformation/vaultExtendedInfo",
      { ...key }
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

/** Convenience factory mirroring `new RecoveryServicesVaultsClient(options)`. */
export function createClient(options: ClientOptions = {}): RecoveryServicesVaultsClient {
  return new RecoveryServicesVaultsClient(options);
}
