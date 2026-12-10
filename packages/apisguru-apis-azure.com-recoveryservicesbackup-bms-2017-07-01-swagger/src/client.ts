/**
 * Zero-dependency TypeScript SDK for the Azure Recovery Services Backup
 * Management API (`apisguru-apis-azure.com-recoveryservicesbackup-bms-2017-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_PREFIX = "/Subscriptions/{subscriptionId}";
const VAULT_PREFIX = `${SUBSCRIPTION_PREFIX}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}`;

const PRE_VALIDATE_PATH = `${SUBSCRIPTION_PREFIX}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupPreValidateProtection`;
const BACKUP_STATUS_PATH = `${SUBSCRIPTION_PREFIX}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupStatus`;
const VALIDATE_FEATURES_PATH = `${SUBSCRIPTION_PREFIX}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupValidateFeatures`;
const INTENT_ITEM_PATH = `${VAULT_PREFIX}/backupFabrics/{fabricName}/backupProtectionIntent/{intentObjectName}`;
const INTENT_LIST_PATH = `${VAULT_PREFIX}/backupProtectionIntents`;
const USAGE_SUMMARIES_PATH = `${VAULT_PREFIX}/backupUsageSummaries`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: PRE_VALIDATE_PATH, operationId: "ProtectionIntent_Validate" },
  { method: "POST", path: BACKUP_STATUS_PATH, operationId: "BackupStatus_Get" },
  { method: "POST", path: VALIDATE_FEATURES_PATH, operationId: "FeatureSupport_Validate" },
  { method: "DELETE", path: INTENT_ITEM_PATH, operationId: "ProtectionIntent_Delete" },
  { method: "GET", path: INTENT_ITEM_PATH, operationId: "ProtectionIntent_Get" },
  { method: "PUT", path: INTENT_ITEM_PATH, operationId: "ProtectionIntent_CreateOrUpdate" },
  { method: "GET", path: INTENT_LIST_PATH, operationId: "BackupProtectionIntent_List" },
  { method: "GET", path: USAGE_SUMMARIES_PATH, operationId: "BackupUsageSummaries_List" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object accepted as a request body. */
export type JsonObject = Record<string, unknown>;

/** Base Azure resource envelope. */
export interface AzureResource {
  readonly eTag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Base protection intent properties. */
export interface ProtectionIntent {
  readonly backupManagementType?: string;
  readonly itemId?: string;
  readonly policyId?: string;
  readonly protectionIntentItemType?: string;
  readonly protectionState?: string;
  readonly sourceResourceId?: string;
}

/** Protection intent ARM resource. */
export interface ProtectionIntentResource extends AzureResource {
  readonly properties?: ProtectionIntent;
}

/** Paged list of protection intent resources. */
export interface ProtectionIntentResourceList {
  readonly value?: readonly ProtectionIntentResource[];
  readonly nextLink?: string;
}

/** Backup management usage of a vault. */
export interface BackupManagementUsage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: { readonly localizedValue?: string; readonly value?: string };
  readonly nextResetTime?: string;
  readonly quotaPeriod?: string;
  readonly unit?: string;
}

/** Backup management usage list. */
export interface BackupManagementUsageList {
  readonly value?: readonly BackupManagementUsage[];
}

/** Container backup status response. */
export interface BackupStatusResponse {
  readonly containerName?: string;
  readonly errorCode?: string;
  readonly errorMessage?: string;
  readonly fabricName?: string;
  readonly policyName?: string;
  readonly protectedItemName?: string;
  readonly protectionStatus?: string;
  readonly registrationStatus?: string;
  readonly vaultId?: string;
}

/** Response for the enable-backup validation request. */
export interface PreValidateEnableBackupResponse {
  readonly containerName?: string;
  readonly errorCode?: string;
  readonly errorMessage?: string;
  readonly protectedItemName?: string;
  readonly recommendation?: string;
  readonly status?: string;
}

/** Response for feature support validation. */
export interface AzureVMResourceFeatureSupportResponse {
  readonly supportStatus?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Client API version, defaults to `2017-07-01`. */
  apiVersion?: string;
  /** Default subscription id used by templated Azure resource paths. */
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

/** Common query options accepted by every operation. */
export interface CallOptions {
  /** Client API version overriding the client default. */
  apiVersion?: string;
}

/** Path parameters shared by subscription-scoped operations. */
export interface SubscriptionPathParams {
  subscriptionId?: string;
}

/** Path parameters for region-scoped operations. */
export interface RegionPathParams extends SubscriptionPathParams {
  azureRegion: string;
}

/** Path parameters for vault-scoped operations. */
export interface VaultPathParams extends SubscriptionPathParams {
  resourceGroupName: string;
  vaultName: string;
}

/** Path parameters for protection intent operations. */
export interface IntentPathParams extends VaultPathParams {
  fabricName: string;
  intentObjectName: string;
}

/** Query parameters for pageable list operations. */
export interface ListParams extends CallOptions {
  /** OData filter options. */
  filter?: string;
  /** skipToken filter. */
  skipToken?: string;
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
const DEFAULT_API_VERSION = "2017-07-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([^{}]+)\}/g;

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

/**
 * Typed client for the Azure Recovery Services Backup Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId });
 * const summary = await client.backupUsageSummariesList({
 *   resourceGroupName: "myRG",
 *   vaultName: "myVault",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST .../backupPreValidateProtection` — validate enabling backup on a resource. */
  async protectionIntentValidate(
    params: RegionPathParams & CallOptions,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<PreValidateEnableBackupResponse> {
    return this.request<PreValidateEnableBackupResponse>(
      "POST",
      PRE_VALIDATE_PATH,
      params,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../backupStatus` — container backup status. */
  async backupStatusGet(
    params: RegionPathParams & CallOptions,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<BackupStatusResponse> {
    return this.request<BackupStatusResponse>(
      "POST",
      BACKUP_STATUS_PATH,
      params,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../backupValidateFeatures` — validate feature support for a resource. */
  async featureSupportValidate(
    params: RegionPathParams & CallOptions,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<AzureVMResourceFeatureSupportResponse> {
    return this.request<AzureVMResourceFeatureSupportResponse>(
      "POST",
      VALIDATE_FEATURES_PATH,
      params,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../backupProtectionIntent/{intentObjectName}` — remove an intent. */
  async protectionIntentDelete(
    params: IntentPathParams & CallOptions,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      INTENT_ITEM_PATH,
      params,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../backupProtectionIntent/{intentObjectName}` — read an intent. */
  async protectionIntentGet(
    params: IntentPathParams & CallOptions,
    options: RequestOptions = {}
  ): Promise<ProtectionIntentResource> {
    return this.request<ProtectionIntentResource>(
      "GET",
      INTENT_ITEM_PATH,
      params,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../backupProtectionIntent/{intentObjectName}` — create or update an intent. */
  async protectionIntentCreateOrUpdate(
    params: IntentPathParams & CallOptions,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<ProtectionIntentResource> {
    return this.request<ProtectionIntentResource>(
      "PUT",
      INTENT_ITEM_PATH,
      params,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../backupProtectionIntents` — pageable list of protection intents. */
  async backupProtectionIntentList(
    params: VaultPathParams & ListParams,
    options: RequestOptions = {}
  ): Promise<ProtectionIntentResourceList> {
    return this.request<ProtectionIntentResourceList>(
      "GET",
      INTENT_LIST_PATH,
      params,
      {
        "api-version": params.apiVersion ?? this.apiVersion,
        $filter: params.filter,
        $skipToken: params.skipToken,
      },
      undefined,
      options
    );
  }

  /** `GET .../backupUsageSummaries` — backup management usage summaries of a vault. */
  async backupUsageSummariesList(
    params: VaultPathParams & ListParams,
    options: RequestOptions = {}
  ): Promise<BackupManagementUsageList> {
    return this.request<BackupManagementUsageList>(
      "GET",
      USAGE_SUMMARIES_PATH,
      params,
      {
        "api-version": params.apiVersion ?? this.apiVersion,
        $filter: params.filter,
        $skipToken: params.skipToken,
      },
      undefined,
      options
    );
  }

  private resolvePath(template: string, params: object): string {
    const values: Record<string, unknown> = Object.fromEntries(Object.entries(params));
    return template.replace(PATH_PARAM, (_match, name: string) => {
      const fallback = name === "subscriptionId" ? this.subscriptionId : undefined;
      const raw = values[name] ?? fallback;
      if (raw === undefined || raw === null || String(raw).length === 0) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return encodeURIComponent(String(raw));
    });
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: object,
    query: Record<string, QueryValue>,
    body: JsonObject | undefined,
    options: RequestOptions
  ): Promise<T> {
    const path = this.resolvePath(template, pathParams);
    const url = this.buildUrl(path, query);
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
