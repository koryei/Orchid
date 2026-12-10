/**
 * Zero-dependency TypeScript SDK for Azure Recovery Services Backup (BMS)
 * cross-region restore (`apisguru-apis-azure.com-recoveryservicesbackup-bms-2018-12-20-swagger`).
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
    path: "/Subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupAadProperties/default",
    operationId: "AadProperties_Get",
  },
  {
    method: "POST",
    path: "/Subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupCrossRegionRestore",
    operationId: "CrossRegionRestore_Trigger",
  },
  {
    method: "POST",
    path: "/Subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupCrrJob",
    operationId: "BackupCrrJobDetails_Get",
  },
  {
    method: "POST",
    path: "/Subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupCrrJobs",
    operationId: "BackupCrrJobs_List",
  },
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupCrrOperationResults/{operationId}",
    operationId: "CrrOperationResults_Get",
  },
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/locations/{azureRegion}/backupCrrOperationsStatus/{operationId}",
    operationId: "CrrOperationStatus_Get",
  },
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}/recoveryPoints/",
    operationId: "RecoveryPointsCrr_List",
  },
  {
    method: "POST",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupFabrics/{fabricName}/protectionContainers/{containerName}/protectedItems/{protectedItemName}/recoveryPoints/{recoveryPointId}/accessToken",
    operationId: "RecoveryPoints_GetAccessToken",
  },
  {
    method: "GET",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupProtectedItems/",
    operationId: "BackupProtectedItemsCrr_List",
  },
];

/** The single server defined by the OpenAPI document. */
export const ARM_BASE_URL = "https://management.azure.com";

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** ARM error envelope returned by Azure Resource Manager. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Inner ARM error object. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly CloudErrorBody[];
}

/** ARM resource envelope shared by every response body. */
export interface Resource {
  readonly eTag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Base class for all paged resource lists. */
export interface ResourceList {
  readonly nextLink?: string;
}

/** AAD properties used to authenticate against a BCM stamp. */
export interface AADProperties {
  readonly audience?: string;
  readonly authority?: string;
  readonly servicePrincipalClientId?: string;
  readonly servicePrincipalObjectId?: string;
  readonly tenantId?: string;
}

/** AAD properties wrapped in an ARM resource. */
export interface AADPropertiesResource extends Resource {
  readonly properties?: AADProperties;
}

/** Container level access token used for cross-region restore. */
export interface CrrAccessToken {
  readonly accessTokenString?: string;
  readonly backupManagementType?: string;
  readonly containerName?: string;
  readonly containerType?: string;
  readonly coordinatorServiceStampId?: string;
  readonly coordinatorServiceStampUri?: string;
  readonly datasourceContainerName?: string;
  readonly datasourceId?: string;
  readonly datasourceName?: string;
  readonly datasourceType?: string;
  readonly protectionServiceStampId?: string;
  readonly protectionServiceStampUri?: string;
  readonly recoveryPointId?: string;
  readonly recoveryPointTime?: string;
  readonly resourceGroupName?: string;
  readonly resourceId?: string;
  readonly resourceName?: string;
  readonly subscriptionId?: string;
  readonly tokenExtendedInformation?: string;
}

/** Access token wrapped in an ARM resource. */
export interface CrrAccessTokenResource extends Resource {
  readonly properties?: CrrAccessToken;
}

/** Base class for a restore request; the payload type depends on the workload. */
export interface RestoreRequest {
  readonly objectType: string;
  readonly recoveryPointId?: string;
  readonly sourceResourceId?: string;
  readonly storageAccountId?: string;
  readonly targetResourceGroupId?: string;
  readonly targetVirtualMachineId?: string;
  readonly virtualNetworkId?: string;
  readonly subnetId?: string;
  readonly region?: string;
  readonly propertyBag?: Record<string, string>;
  readonly [key: string]: unknown;
}

/** Cross-region restore request payload. */
export interface CrossRegionRestoreRequest {
  readonly crossRegionRestoreAccessDetails?: CrrAccessToken;
  readonly restoreRequest?: RestoreRequest;
}

/** Cross-region restore request wrapped in an ARM resource. */
export interface CrossRegionRestoreRequestResource extends Resource {
  readonly properties?: CrossRegionRestoreRequest;
}

/** Workload agnostic job properties. */
export interface Job {
  readonly activityId?: string;
  readonly backupManagementType?: string;
  readonly endTime?: string;
  readonly entityFriendlyName?: string;
  readonly jobType: string;
  readonly operation?: string;
  readonly startTime?: string;
  readonly status?: string;
}

/** Job wrapped in an ARM resource. */
export interface JobResource extends Resource {
  readonly properties?: Job;
}

/** List of job resources. */
export interface JobResourceList extends ResourceList {
  readonly value?: readonly JobResource[];
}

/** Base class for a recovery point; concrete types add workload fields. */
export interface RecoveryPoint {
  readonly objectType: string;
}

/** Recovery point wrapped in an ARM resource. */
export interface RecoveryPointResource extends Resource {
  readonly properties?: RecoveryPoint;
}

/** List of recovery point resources. */
export interface RecoveryPointResourceList extends ResourceList {
  readonly value?: readonly RecoveryPointResource[];
}

/** Base class for a protected item; concrete types add workload fields. */
export interface ProtectedItem {
  readonly protectedItemType: string;
  readonly backupManagementType?: string;
  readonly containerName?: string;
  readonly friendlyName?: string;
  readonly lastRecoveryPoint?: string;
  readonly policyId?: string;
  readonly protectionState?: string;
  readonly sourceResourceId?: string;
  readonly workloadType?: string;
}

/** Protected item wrapped in an ARM resource. */
export interface ProtectedItemResource extends Resource {
  readonly properties?: ProtectedItem;
}

/** List of protected item resources. */
export interface ProtectedItemResourceList extends ResourceList {
  readonly value?: readonly ProtectedItemResource[];
}

/** Additional information attached to an operation status. */
export interface OperationStatusExtendedInfo {
  readonly objectType: string;
}

/** Operation status returned by the CRR polling endpoints. */
export interface OperationStatus {
  readonly endTime?: string;
  readonly error?: { readonly code?: string; readonly message?: string };
  readonly id?: string;
  readonly name?: string;
  readonly properties?: OperationStatusExtendedInfo;
  readonly startTime?: string;
  readonly status?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

/** Parameters shared by every operation. */
export interface CommonParams {
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Parameters of the operations scoped by subscription and Azure region. */
export interface RegionParams extends CommonParams {
  /** The subscription Id. */
  subscriptionId: string;
  /** Azure region to hit Api. */
  azureRegion: string;
}

/** Parameters of the operations scoped by subscription, region and operation id. */
export interface RegionOperationParams extends RegionParams {
  /** Id of the long-running operation. */
  operationId: string;
}

/** Parameters of the operations scoped by subscription, resource group and vault. */
export interface VaultParams extends CommonParams {
  /** The subscription Id. */
  subscriptionId: string;
  /** The name of the resource group where the recovery services vault is present. */
  resourceGroupName: string;
  /** The name of the recovery services vault. */
  vaultName: string;
}

/** Parameters of `BackupProtectedItemsCrr_List`. */
export interface ProtectedItemsListParams extends VaultParams {
  /** OData filter options. */
  filter?: string;
  /** skipToken Filter. */
  skipToken?: string;
}

/** Parameters of `RecoveryPointsCrr_List`. */
export interface RecoveryPointsListParams extends VaultParams {
  /** Fabric name associated with the backed up item. */
  fabricName: string;
  /** Container name associated with the backed up item. */
  containerName: string;
  /** Backed up item whose backup copies are to be fetched. */
  protectedItemName: string;
  /** OData filter options. */
  filter?: string;
}

/** Parameters of `RecoveryPoints_GetAccessToken`. */
export interface AccessTokenParams extends RecoveryPointsListParams {
  /** Recovery Point Id. */
  recoveryPointId: string;
}

/** Parameters of `CrossRegionRestore_Trigger`. */
export interface CrossRegionRestoreParams extends RegionParams {
  /** resource cross region restore request. */
  body: CrossRegionRestoreRequestResource;
}

/** Parameters of `BackupCrrJobDetails_Get`. */
export interface CrrJobDetailsParams extends RegionParams {
  /** Resource id of the job whose details are requested. */
  body?: Resource;
}

/** Parameters of `BackupCrrJobs_List`. */
export interface CrrJobsListParams extends RegionParams {
  /** Filter and paging details for the CRR job list request. */
  body?: Resource;
}

/** HTTP response returned when the request produced no JSON body. */
export interface EmptyResponse {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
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

const DEFAULT_API_VERSION = "2018-12-20";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function headerRecord(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  headers.forEach((value, key) => {
    out[key.toLowerCase()] = value;
  });
  return out;
}

/**
 * Typed client for the Azure Recovery Services Backup cross-region APIs.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const points = await client.recoveryPointsCrrList({
 *   subscriptionId: sub,
 *   resourceGroupName: rg,
 *   vaultName: vault,
 *   fabricName: "Azure",
 *   containerName: container,
 *   protectedItemName: item,
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? ARM_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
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

  /** `GET .../backupAadProperties/default` — fetches AAD properties from the target region BCM stamp. */
  async aadPropertiesGet(params: RegionParams): Promise<AADPropertiesResource> {
    return this.json<AADPropertiesResource>(
      "GET",
      this.regionPath(params, "/backupAadProperties/default"),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `POST .../backupCrossRegionRestore` — restores backed up data in a different region. */
  async crossRegionRestoreTrigger(params: CrossRegionRestoreParams): Promise<EmptyResponse> {
    return this.empty(
      "POST",
      this.regionPath(params, "/backupCrossRegionRestore"),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `POST .../backupCrrJob` — gets CRR job details from the target region. */
  async backupCrrJobDetailsGet(params: CrrJobDetailsParams): Promise<JobResource> {
    return this.json<JobResource>(
      "POST",
      this.regionPath(params, "/backupCrrJob"),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `POST .../backupCrrJobs` — lists CRR jobs from the target region. */
  async backupCrrJobsList(params: CrrJobsListParams): Promise<JobResourceList> {
    return this.json<JobResourceList>(
      "POST",
      this.regionPath(params, "/backupCrrJobs"),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `GET .../backupCrrOperationResults/{operationId}` — polls a CRR operation result. */
  async crrOperationResultsGet(params: RegionOperationParams): Promise<EmptyResponse> {
    return this.empty(
      "GET",
      this.regionPath(
        params,
        `/backupCrrOperationResults/${encodeSegment(params.operationId, "operationId")}`
      ),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET .../backupCrrOperationsStatus/{operationId}` — polls a CRR operation status. */
  async crrOperationStatusGet(params: RegionOperationParams): Promise<OperationStatus> {
    return this.json<OperationStatus>(
      "GET",
      this.regionPath(
        params,
        `/backupCrrOperationsStatus/${encodeSegment(params.operationId, "operationId")}`
      ),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET .../recoveryPoints/` — lists backup copies for a backed up item. */
  async recoveryPointsCrrList(
    params: RecoveryPointsListParams
  ): Promise<RecoveryPointResourceList> {
    return this.json<RecoveryPointResourceList>(
      "GET",
      this.itemsPath(params, "/recoveryPoints/"),
      this.query(params, { $filter: params.filter }),
      undefined,
      params.signal
    );
  }

  /** `POST .../recoveryPoints/{recoveryPointId}/accessToken` — returns the BMS/Protection access token. */
  async recoveryPointsGetAccessToken(
    params: AccessTokenParams
  ): Promise<CrrAccessTokenResource> {
    return this.json<CrrAccessTokenResource>(
      "POST",
      `${this.itemsPath(params, "/recoveryPoints")}/${encodeSegment(params.recoveryPointId, "recoveryPointId")}/accessToken`,
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET .../backupProtectedItems/` — pageable list of every backed up item in a vault. */
  async backupProtectedItemsCrrList(
    params: ProtectedItemsListParams
  ): Promise<ProtectedItemResourceList> {
    return this.json<ProtectedItemResourceList>(
      "GET",
      this.vaultPath(params, "/backupProtectedItems/"),
      this.query(params, { $filter: params.filter, $skipToken: params.skipToken }),
      undefined,
      params.signal
    );
  }

  private subscriptionPath(subscriptionId: string, azureRegion: string): string {
    return `/Subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}/providers/Microsoft.RecoveryServices/locations/${encodeSegment(azureRegion, "azureRegion")}`;
  }

  private regionPath(params: RegionParams, suffix: string): string {
    return `${this.subscriptionPath(params.subscriptionId, params.azureRegion)}${suffix}`;
  }

  private vaultPath(params: VaultParams, suffix: string): string {
    return `/Subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}/providers/Microsoft.RecoveryServices/vaults/${encodeSegment(params.vaultName, "vaultName")}${suffix}`;
  }

  private itemsPath(params: RecoveryPointsListParams, suffix: string): string {
    return `${this.vaultPath(params, `/backupFabrics/${encodeSegment(params.fabricName, "fabricName")}/protectionContainers/${encodeSegment(params.containerName, "containerName")}/protectedItems/${encodeSegment(params.protectedItemName, "protectedItemName")}`)}${suffix}`;
  }

  private query(
    params: CommonParams,
    extra?: Record<string, QueryValue>
  ): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion, ...extra };
  }

  private async json<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const response = await this.send(method, path, query, body, signal);
    const text = await response.text();
    if (text.length === 0) {
      return undefined as T;
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", response.status, text);
    }
  }

  private async empty(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<EmptyResponse> {
    const response = await this.send(method, path, query, body, signal);
    return { status: response.status, headers: headerRecord(response.headers) };
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<Response> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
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
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
