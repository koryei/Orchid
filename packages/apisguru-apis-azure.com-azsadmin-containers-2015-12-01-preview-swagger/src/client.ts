/**
 * Zero-dependency TypeScript SDK for the Azure Stack Admin Storage (containers)
 * Management API
 * (`apisguru-apis-azure.com-azsadmin-containers-2015-12-01-preview-swagger`).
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
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms/{farmId}/shares/operationresults/{operationId}",
    operationId: "Containers_MigrationStatus",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms/{farmId}/shares/operationresults/{operationId}",
    operationId: "Containers_CancelMigration",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms/{farmId}/shares/{shareName}/containers",
    operationId: "Containers_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms/{farmId}/shares/{shareName}/destinationshares",
    operationId: "Containers_ListDestinationShares",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms/{farmId}/shares/{shareName}/migrate",
    operationId: "Containers_Migrate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The container migration state. */
export type MigrationState =
  | "Active"
  | "Paused"
  | "Deleted"
  | "Rollback"
  | "Complete"
  | "Canceled"
  | "Failed"
  | "All";

/** Container properties. */
export interface Container {
  /** The ID of the storage account. */
  readonly accountid?: string;
  /** The name of storage account where the container locates. */
  readonly accountname?: string;
  /** The current state of the container. */
  readonly containerState?: string;
  /** The container ID. */
  readonly containerid?: number;
  /** Container name. */
  readonly containername?: string;
  /** The name of the share where the container locates. */
  readonly sharename?: string;
  /** The used space, in bytes, of the container in the primary volume. */
  readonly usedBytesInPrimaryVolume?: number;
}

/** List of containers. */
export type ContainerList = readonly Container[];

/** Parameters of a container migration job. */
export interface MigrationParameters {
  /** The name of the storage account where the container locates. */
  readonly storageAccountName: string;
  /** The name of the container to be migrated. */
  readonly containerName: string;
  /** The UNC path of the destination share for migration. */
  readonly destinationShareUncPath: string;
}

/** The result of the container migration. */
export interface MigrationResult {
  readonly containerName?: string;
  readonly destinationShareName?: string;
  readonly failureReason?: string;
  readonly jobId?: string;
  readonly migrationStatus?: MigrationState;
  readonly sourceShareName?: string;
  readonly storageAccountName?: string;
  readonly subEntitiesCompleted?: number;
  readonly subEntitiesFailed?: number;
}

/** Current health status of a storage share. */
export type HealthStatus = "Unknown" | "Healthy" | "Warning" | "Critical";

/** Storage share properties. */
export interface StorageShareProperties {
  readonly freeCapacity?: number;
  readonly healthStatus?: HealthStatus;
  readonly shareName?: string;
  readonly totalCapacity?: number;
  readonly uncPath?: string;
  readonly usedCapacity?: number;
}

/** Storage share (base resource plus share properties). */
export interface StorageShare {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: StorageShareProperties;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Client API version, defaults to `2015-12-01-preview`. */
  apiVersion?: string;
  /** Subscription id used by templated Azure resource paths. */
  subscriptionId?: string;
  /** Resource group name used by templated Azure resource paths. */
  resourceGroupName?: string;
  /** Farm id used by templated Azure resource paths. */
  farmId?: string;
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

/** Path parameters shared by every operation of this API. */
export interface ScopeParams {
  subscriptionId?: string;
  resourceGroupName?: string;
  farmId?: string;
}

/** Parameters accepted by {@link OrchidClient.containersMigrationStatus}. */
export interface MigrationStatusParams extends ScopeParams {
  /** Operation id of the migration job. */
  operationId: string;
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.containersCancelMigration}. */
export interface CancelMigrationParams extends ScopeParams {
  /** Operation id of the migration job. */
  operationId: string;
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.containersList}. */
export interface ContainersListParams extends ScopeParams {
  /** Share name. */
  shareName: string;
  /** The container migration intent. */
  intent: string;
  /** The maximum number of containers. */
  maxCount?: number;
  /** The starting index the resource provider uses. */
  startIndex?: number;
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.containersListDestinationShares}. */
export interface ListDestinationSharesParams extends ScopeParams {
  /** Share name. */
  shareName: string;
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.containersMigrate}. */
export interface MigrateParams extends ScopeParams {
  /** Share name. */
  shareName: string;
  /** The parameters of the container migration job. */
  body: MigrationParameters;
  apiVersion?: string;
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

const DEFAULT_BASE_URL = "https://adminmanagement.local.azurestack.external";
const DEFAULT_API_VERSION = "2015-12-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const FARMS_PREFIX = "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms/{farmId}";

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

function requireString(name: string, value: string | undefined): string {
  if (value === undefined || value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return value;
}

/**
 * Typed client for the Azure Stack Admin Storage containers API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId, farmId });
 * const containers = await client.containersList({ shareName, intent: "Migration" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly resourceGroupName: string;
  private readonly farmId: string | undefined;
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
    this.resourceGroupName = options.resourceGroupName ?? "System.local";
    this.farmId = options.farmId;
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

  /** Resolve the `/subscriptions/.../farms/{farmId}` prefix with encoded path segments. */
  private farmPath(scope: ScopeParams): string {
    const subscriptionId = requireString("subscriptionId", scope.subscriptionId ?? this.subscriptionId);
    const farmId = requireString("farmId", scope.farmId ?? this.farmId);
    const resourceGroupName = scope.resourceGroupName ?? this.resourceGroupName;
    return FARMS_PREFIX.replace("{subscriptionId}", encodeURIComponent(subscriptionId))
      .replace("{resourceGroupName}", encodeURIComponent(resourceGroupName))
      .replace("{farmId}", encodeURIComponent(farmId));
  }

  /** `GET .../shares/operationresults/{operationId}` — status of a container migration job. */
  async containersMigrationStatus(
    params: MigrationStatusParams,
    options: RequestOptions = {}
  ): Promise<MigrationResult> {
    const path = `${this.farmPath(params)}/shares/operationresults/${encodeURIComponent(
      requireString("operationId", params.operationId)
    )}`;
    return this.request<MigrationResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../shares/operationresults/{operationId}` — cancel a container migration job. */
  async containersCancelMigration(
    params: CancelMigrationParams,
    options: RequestOptions = {}
  ): Promise<MigrationResult> {
    const path = `${this.farmPath(params)}/shares/operationresults/${encodeURIComponent(
      requireString("operationId", params.operationId)
    )}`;
    return this.request<MigrationResult>(
      "POST",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../shares/{shareName}/containers` — containers which can be migrated in a share. */
  async containersList(
    params: ContainersListParams,
    options: RequestOptions = {}
  ): Promise<ContainerList> {
    const path = `${this.farmPath(params)}/shares/${encodeURIComponent(
      requireString("shareName", params.shareName)
    )}/containers`;
    return this.request<ContainerList>(
      "GET",
      path,
      {
        "api-version": params.apiVersion ?? this.apiVersion,
        Intent: requireString("intent", params.intent),
        MaxCount: params.maxCount,
        StartIndex: params.startIndex,
      },
      undefined,
      options
    );
  }

  /** `GET .../shares/{shareName}/destinationshares` — best candidate destination shares. */
  async containersListDestinationShares(
    params: ListDestinationSharesParams,
    options: RequestOptions = {}
  ): Promise<readonly StorageShare[]> {
    const path = `${this.farmPath(params)}/shares/${encodeURIComponent(
      requireString("shareName", params.shareName)
    )}/destinationshares`;
    return this.request<readonly StorageShare[]>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../shares/{shareName}/migrate` — start a container migration job. */
  async containersMigrate(
    params: MigrateParams,
    options: RequestOptions = {}
  ): Promise<MigrationResult> {
    const path = `${this.farmPath(params)}/shares/${encodeURIComponent(
      requireString("shareName", params.shareName)
    )}/migrate`;
    return this.request<MigrationResult>(
      "POST",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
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
