/**
 * Zero-dependency TypeScript SDK for the Azure Recovery Services Backup
 * management API (`apisguru-apis-azure.com-recoveryservicesbackup-bms-2016-12-01-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const VAULT =
  "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}";
const FABRIC = `${VAULT}/backupFabrics/{fabricName}`;
const CONTAINER = `${FABRIC}/protectionContainers/{containerName}`;
const ITEM = `${CONTAINER}/protectedItems/{protectedItemName}`;
const STORAGE_CONFIG = `${VAULT}/backupstorageconfig/vaultstorageconfig`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${VAULT}/backupEngines`, operationId: "BackupEngines_List" },
  { method: "GET", path: `${VAULT}/backupEngines/{backupEngineName}`, operationId: "BackupEngines_Get" },
  {
    method: "GET",
    path: `${FABRIC}/operationResults/{operationId}`,
    operationId: "ProtectionContainerRefreshOperationResults_Get",
  },
  { method: "GET", path: `${FABRIC}/protectableContainers`, operationId: "ProtectableContainers_List" },
  { method: "DELETE", path: CONTAINER, operationId: "ProtectionContainers_Unregister" },
  { method: "GET", path: CONTAINER, operationId: "ProtectionContainers_Get" },
  { method: "PUT", path: CONTAINER, operationId: "ProtectionContainers_Register" },
  { method: "POST", path: `${CONTAINER}/inquire`, operationId: "ProtectionContainers_Inquire" },
  { method: "GET", path: `${CONTAINER}/items`, operationId: "BackupWorkloadItems_List" },
  {
    method: "GET",
    path: `${CONTAINER}/operationResults/{operationId}`,
    operationId: "ProtectionContainerOperationResults_Get",
  },
  { method: "POST", path: `${ITEM}/backup`, operationId: "Backups_Trigger" },
  { method: "GET", path: `${ITEM}/operationsStatus/{operationId}`, operationId: "ProtectedItemOperationStatuses_Get" },
  {
    method: "POST",
    path: `${ITEM}/recoveryPoints/{recoveryPointId}/provisionInstantItemRecovery`,
    operationId: "ItemLevelRecoveryConnections_Provision",
  },
  {
    method: "POST",
    path: `${ITEM}/recoveryPoints/{recoveryPointId}/revokeInstantItemRecovery`,
    operationId: "ItemLevelRecoveryConnections_Revoke",
  },
  { method: "POST", path: `${FABRIC}/refreshContainers`, operationId: "ProtectionContainers_Refresh" },
  { method: "GET", path: `${VAULT}/backupOperationResults/{operationId}`, operationId: "BackupOperationResults_Get" },
  { method: "GET", path: `${VAULT}/backupOperations/{operationId}`, operationId: "BackupOperationStatuses_Get" },
  { method: "DELETE", path: `${VAULT}/backupPolicies/{policyName}`, operationId: "ProtectionPolicies_Delete" },
  {
    method: "GET",
    path: `${VAULT}/backupPolicies/{policyName}/operations/{operationId}`,
    operationId: "ProtectionPolicyOperationStatuses_Get",
  },
  { method: "GET", path: `${VAULT}/backupProtectableItems`, operationId: "BackupProtectableItems_List" },
  { method: "GET", path: `${VAULT}/backupProtectionContainers`, operationId: "BackupProtectionContainers_List" },
  { method: "POST", path: `${VAULT}/backupSecurityPIN`, operationId: "SecurityPINs_Get" },
  { method: "GET", path: STORAGE_CONFIG, operationId: "BackupResourceStorageConfigs_Get" },
  { method: "PATCH", path: STORAGE_CONFIG, operationId: "BackupResourceStorageConfigs_Patch" },
  { method: "PUT", path: STORAGE_CONFIG, operationId: "BackupResourceStorageConfigs_Update" },
];

/** Any JSON value returned by the API (`undefined` for empty bodies). */
export type Json = undefined | null | boolean | number | string | Json[] | { [key: string]: Json };

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Scope of a Recovery Services vault operation. */
export interface VaultScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly vaultName: string;
  readonly apiVersion?: string;
}

/** OData filter options shared by pageable list operations. */
export interface ODataQuery {
  readonly filter?: string;
  readonly skipToken?: string;
}

/** OData filter option for operations that are not pageable. */
export interface FilterQuery {
  readonly filter?: string;
}

/** Vault scope narrowed to one backup fabric. */
export interface FabricScope extends VaultScope {
  readonly fabricName: string;
}

/** Fabric scope narrowed to one protection container. */
export interface ContainerScope extends FabricScope {
  readonly containerName: string;
}

/** Container scope narrowed to one protected item. */
export interface ItemScope extends ContainerScope {
  readonly protectedItemName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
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
  readonly body: Json;

  constructor(message: string, status: number, body: Json) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2016-12-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

type PathParams = Record<string, string>;

function vaultParams(scope: VaultScope): PathParams {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    vaultName: scope.vaultName,
  };
}

function query(scope: VaultScope, extra: Record<string, QueryValue> = {}): Record<string, QueryValue> {
  return { "api-version": scope.apiVersion ?? DEFAULT_API_VERSION, ...extra };
}

function odata(params: ODataQuery): Record<string, QueryValue> {
  return { $filter: params.filter, $skipToken: params.skipToken };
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

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function parseBody(text: string, ok: boolean): Json {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as Json;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Recovery Services Backup API.
 *
 * @example
 * const client = new OrchidClient();
 * const engines = await client.backupEnginesList({
 *   subscriptionId: "00000000-0000-0000-0000-000000000000",
 *   resourceGroupName: "testRG",
 *   vaultName: "testVault",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, params: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../backupEngines` — backup management servers registered to the vault. */
  async backupEnginesList(p: VaultScope & ODataQuery, o?: RequestOptions): Promise<Json> {
    return this.send("GET", `${VAULT}/backupEngines`, vaultParams(p), query(p, odata(p)), undefined, o);
  }

  /** `GET .../backupEngines/{backupEngineName}` — one registered backup management server. */
  async backupEnginesGet(
    p: VaultScope & ODataQuery & { readonly backupEngineName: string },
    o?: RequestOptions
  ): Promise<Json> {
    return this.send(
      "GET",
      `${VAULT}/backupEngines/{backupEngineName}`,
      { ...vaultParams(p), backupEngineName: p.backupEngineName },
      query(p, odata(p)),
      undefined,
      o
    );
  }

  /** `GET .../backupFabrics/{fabricName}/operationResults/{operationId}` — refresh operation result. */
  async protectionContainerRefreshOperationResultsGet(
    p: FabricScope & { readonly operationId: string },
    o?: RequestOptions
  ): Promise<Json> {
    return this.send(
      "GET",
      `${FABRIC}/operationResults/{operationId}`,
      { ...vaultParams(p), fabricName: p.fabricName, operationId: p.operationId },
      query(p),
      undefined,
      o
    );
  }

  /** `GET .../backupFabrics/{fabricName}/protectableContainers` — containers that can be registered. */
  async protectableContainersList(p: FabricScope & FilterQuery, o?: RequestOptions): Promise<Json> {
    return this.send(
      "GET",
      `${FABRIC}/protectableContainers`,
      { ...vaultParams(p), fabricName: p.fabricName },
      query(p, { $filter: p.filter }),
      undefined,
      o
    );
  }

  /** `DELETE .../protectionContainers/{containerName}` — unregister a container from the vault. */
  async protectionContainersUnregister(p: ContainerScope, o?: RequestOptions): Promise<Json> {
    return this.send(
      "DELETE",
      CONTAINER,
      { ...vaultParams(p), fabricName: p.fabricName, containerName: p.containerName },
      query(p),
      undefined,
      o
    );
  }

  /** `GET .../protectionContainers/{containerName}` — details of a registered container. */
  async protectionContainersGet(p: ContainerScope, o?: RequestOptions): Promise<Json> {
    return this.send(
      "GET",
      CONTAINER,
      { ...vaultParams(p), fabricName: p.fabricName, containerName: p.containerName },
      query(p),
      undefined,
      o
    );
  }

  /** `PUT .../protectionContainers/{containerName}` — register a container with the vault. */
  async protectionContainersRegister(p: ContainerScope, body: unknown, o?: RequestOptions): Promise<Json> {
    return this.send(
      "PUT",
      CONTAINER,
      { ...vaultParams(p), fabricName: p.fabricName, containerName: p.containerName },
      query(p),
      body,
      o
    );
  }

  /** `POST .../protectionContainers/{containerName}/inquire` — inquire protectable items. */
  async protectionContainersInquire(p: ContainerScope & FilterQuery, o?: RequestOptions): Promise<Json> {
    return this.send(
      "POST",
      `${CONTAINER}/inquire`,
      { ...vaultParams(p), fabricName: p.fabricName, containerName: p.containerName },
      query(p, { $filter: p.filter }),
      undefined,
      o
    );
  }

  /** `GET .../protectionContainers/{containerName}/items` — pageable workload items. */
  async backupWorkloadItemsList(p: ContainerScope & ODataQuery, o?: RequestOptions): Promise<Json> {
    return this.send(
      "GET",
      `${CONTAINER}/items`,
      { ...vaultParams(p), fabricName: p.fabricName, containerName: p.containerName },
      query(p, odata(p)),
      undefined,
      o
    );
  }

  /** `GET .../protectionContainers/{containerName}/operationResults/{operationId}` — container operation result. */
  async protectionContainerOperationResultsGet(
    p: ContainerScope & { readonly operationId: string },
    o?: RequestOptions
  ): Promise<Json> {
    return this.send(
      "GET",
      `${CONTAINER}/operationResults/{operationId}`,
      { ...vaultParams(p), fabricName: p.fabricName, containerName: p.containerName, operationId: p.operationId },
      query(p),
      undefined,
      o
    );
  }

  /** `POST .../protectedItems/{protectedItemName}/backup` — trigger an on-demand backup. */
  async backupsTrigger(p: ItemScope, body: unknown, o?: RequestOptions): Promise<Json> {
    return this.send(
      "POST",
      `${ITEM}/backup`,
      {
        ...vaultParams(p),
        fabricName: p.fabricName,
        containerName: p.containerName,
        protectedItemName: p.protectedItemName,
      },
      query(p),
      body,
      o
    );
  }

  /** `GET .../protectedItems/{protectedItemName}/operationsStatus/{operationId}` — operation status. */
  async protectedItemOperationStatusesGet(
    p: ItemScope & { readonly operationId: string },
    o?: RequestOptions
  ): Promise<Json> {
    return this.send(
      "GET",
      `${ITEM}/operationsStatus/{operationId}`,
      {
        ...vaultParams(p),
        fabricName: p.fabricName,
        containerName: p.containerName,
        protectedItemName: p.protectedItemName,
        operationId: p.operationId,
      },
      query(p),
      undefined,
      o
    );
  }

  /** `POST .../recoveryPoints/{recoveryPointId}/provisionInstantItemRecovery` — provision iSCSI recovery. */
  async itemLevelRecoveryConnectionsProvision(
    p: ItemScope & { readonly recoveryPointId: string },
    body: unknown,
    o?: RequestOptions
  ): Promise<Json> {
    return this.send(
      "POST",
      `${ITEM}/recoveryPoints/{recoveryPointId}/provisionInstantItemRecovery`,
      {
        ...vaultParams(p),
        fabricName: p.fabricName,
        containerName: p.containerName,
        protectedItemName: p.protectedItemName,
        recoveryPointId: p.recoveryPointId,
      },
      query(p),
      body,
      o
    );
  }

  /** `POST .../recoveryPoints/{recoveryPointId}/revokeInstantItemRecovery` — revoke iSCSI recovery. */
  async itemLevelRecoveryConnectionsRevoke(
    p: ItemScope & { readonly recoveryPointId: string },
    o?: RequestOptions
  ): Promise<Json> {
    return this.send(
      "POST",
      `${ITEM}/recoveryPoints/{recoveryPointId}/revokeInstantItemRecovery`,
      {
        ...vaultParams(p),
        fabricName: p.fabricName,
        containerName: p.containerName,
        protectedItemName: p.protectedItemName,
        recoveryPointId: p.recoveryPointId,
      },
      query(p),
      undefined,
      o
    );
  }

  /** `POST .../backupFabrics/{fabricName}/refreshContainers` — discover registrable containers. */
  async protectionContainersRefresh(p: FabricScope & FilterQuery, o?: RequestOptions): Promise<Json> {
    return this.send(
      "POST",
      `${FABRIC}/refreshContainers`,
      { ...vaultParams(p), fabricName: p.fabricName },
      query(p, { $filter: p.filter }),
      undefined,
      o
    );
  }

  /** `GET .../backupOperationResults/{operationId}` — result of a vault-level operation. */
  async backupOperationResultsGet(p: VaultScope & { readonly operationId: string }, o?: RequestOptions): Promise<Json> {
    return this.send(
      "GET",
      `${VAULT}/backupOperationResults/{operationId}`,
      { ...vaultParams(p), operationId: p.operationId },
      query(p),
      undefined,
      o
    );
  }

  /** `GET .../backupOperations/{operationId}` — status of a vault-level operation. */
  async backupOperationStatusesGet(
    p: VaultScope & { readonly operationId: string },
    o?: RequestOptions
  ): Promise<Json> {
    return this.send(
      "GET",
      `${VAULT}/backupOperations/{operationId}`,
      { ...vaultParams(p), operationId: p.operationId },
      query(p),
      undefined,
      o
    );
  }

  /** `DELETE .../backupPolicies/{policyName}` — delete a backup policy. */
  async protectionPoliciesDelete(p: VaultScope & { readonly policyName: string }, o?: RequestOptions): Promise<Json> {
    return this.send(
      "DELETE",
      `${VAULT}/backupPolicies/{policyName}`,
      { ...vaultParams(p), policyName: p.policyName },
      query(p),
      undefined,
      o
    );
  }

  /** `GET .../backupPolicies/{policyName}/operations/{operationId}` — policy operation status. */
  async protectionPolicyOperationStatusesGet(
    p: VaultScope & { readonly policyName: string; readonly operationId: string },
    o?: RequestOptions
  ): Promise<Json> {
    return this.send(
      "GET",
      `${VAULT}/backupPolicies/{policyName}/operations/{operationId}`,
      { ...vaultParams(p), policyName: p.policyName, operationId: p.operationId },
      query(p),
      undefined,
      o
    );
  }

  /** `GET .../backupProtectableItems` — pageable protectable objects within the vault. */
  async backupProtectableItemsList(p: VaultScope & ODataQuery, o?: RequestOptions): Promise<Json> {
    return this.send("GET", `${VAULT}/backupProtectableItems`, vaultParams(p), query(p, odata(p)), undefined, o);
  }

  /** `GET .../backupProtectionContainers` — containers registered to the vault. */
  async backupProtectionContainersList(p: VaultScope & FilterQuery, o?: RequestOptions): Promise<Json> {
    return this.send(
      "GET",
      `${VAULT}/backupProtectionContainers`,
      vaultParams(p),
      query(p, { $filter: p.filter }),
      undefined,
      o
    );
  }

  /** `POST .../backupSecurityPIN` — fetch the vault security PIN. */
  async securityPinsGet(p: VaultScope, o?: RequestOptions): Promise<Json> {
    return this.send("POST", `${VAULT}/backupSecurityPIN`, vaultParams(p), query(p), undefined, o);
  }

  /** `GET .../backupstorageconfig/vaultstorageconfig` — vault storage configuration. */
  async backupResourceStorageConfigsGet(p: VaultScope, o?: RequestOptions): Promise<Json> {
    return this.send("GET", STORAGE_CONFIG, vaultParams(p), query(p), undefined, o);
  }

  /** `PATCH .../backupstorageconfig/vaultstorageconfig` — partially update the storage model type. */
  async backupResourceStorageConfigsPatch(p: VaultScope, body: unknown, o?: RequestOptions): Promise<Json> {
    return this.send("PATCH", STORAGE_CONFIG, vaultParams(p), query(p), body, o);
  }

  /** `PUT .../backupstorageconfig/vaultstorageconfig` — update the storage model type. */
  async backupResourceStorageConfigsUpdate(p: VaultScope, body: unknown, o?: RequestOptions): Promise<Json> {
    return this.send("PUT", STORAGE_CONFIG, vaultParams(p), query(p), body, o);
  }

  private async send(
    method: string,
    pathTemplate: string,
    params: PathParams,
    search: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions | undefined
  ): Promise<Json> {
    const url = this.buildUrl(fillPath(pathTemplate, params), search);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options?.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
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
        options?.signal?.removeEventListener("abort", forwardAbort);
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
