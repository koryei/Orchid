/**
 * Zero-dependency TypeScript SDK for the Azure Stack Admin Backup Management
 * backup locations resource provider
 * (`apisguru-apis-azure.com-azsadmin-backuplocations-2018-09-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Collection of backup locations of one resource group. */
export const BACKUP_LOCATIONS_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}" +
  "/providers/Microsoft.Backup.Admin/backupLocations";

/** One named backup location of one resource group. */
export const BACKUP_LOCATION_PATH = `${BACKUP_LOCATIONS_PATH}/{location}`;

/** Trigger a backup of one named backup location. */
export const CREATE_BACKUP_PATH = `${BACKUP_LOCATION_PATH}/createBackup`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: BACKUP_LOCATIONS_PATH, operationId: "BackupLocations_List" },
  { method: "GET", path: BACKUP_LOCATION_PATH, operationId: "BackupLocations_Get" },
  { method: "PUT", path: BACKUP_LOCATION_PATH, operationId: "BackupLocations_Update" },
  { method: "POST", path: CREATE_BACKUP_PATH, operationId: "BackupLocations_CreateBackup" },
];

/** Fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Status of a long running operation. */
export type OperationStatus =
  | "Creating"
  | "Queued"
  | "Running"
  | "Deleted"
  | "Failed"
  | "PartialSucceeded"
  | "Succeeded";

/** Base resource object shared by every Azure resource payload. */
export interface BaseResource {
  /** URI of the resource. */
  readonly id?: string;
  /** Location of the resource. */
  readonly location?: string;
  /** Name of the resource. */
  readonly name?: string;
  /** List of key value pairs. */
  readonly tags?: Record<string, string>;
  /** Type of resource. */
  readonly type?: string;
}

/** Information about an external storage location. */
export interface ExternalStore {
  /** Free space at the backup location. */
  readonly availableCapacity?: string;
  /** The interval, in hours, for the frequency that the scheduler takes a backup. */
  readonly backupFrequencyInHours?: number;
  /** The retention period, in days, for backs in the storage location. */
  readonly backupRetentionPeriodInDays?: number;
  /** The base64 raw data for the backup encryption certificate. */
  readonly encryptionCertBase64?: string;
  /** The thumbprint of the encryption certificate. */
  readonly encryptionCertThumbprint?: string;
  /** True if the backup scheduler is enabled. */
  readonly isBackupSchedulerEnabled?: boolean;
  /** Time of backup. */
  readonly lastBackupTime?: string;
  /** The scheduled time of the next backup. */
  readonly nextBackupTime?: string;
  /** Password to access the location. */
  readonly password?: string;
  /** Path to the update location. */
  readonly path?: string;
  /** Username to access the location. */
  readonly userName?: string;
}

/** Properties of a backup location. */
export interface BackupLocationModel {
  /** The default external storage location. */
  readonly externalStoreDefault?: ExternalStore;
}

/** Information about the backup location. */
export interface BackupLocation extends BaseResource {
  /** Properties of the backup location. */
  readonly properties?: BackupLocationModel;
}

/** List of backup locations. */
export interface BackupLocationList {
  /** URI to the next page. */
  readonly nextLink?: string;
  /** List of backup locations. */
  readonly value?: readonly BackupLocation[];
}

/** Backup status for one role. */
export interface BackupRoleStatus {
  /** Name of the role. */
  readonly roleName?: string;
  /** Status of an operation. */
  readonly status?: OperationStatus;
}

/** Holds information for a backup. */
export interface BackupInfo {
  /** Version of the backup data. */
  readonly backupDataVersion?: string;
  /** Creation time of the backup. */
  readonly createdDateTime?: string;
  /** Deployment Id of the stamp. */
  readonly deploymentID?: string;
  /** The thumbprint of the certificate used to encrypt the backup encryption key. */
  readonly encryptionCertThumbprint?: string;
  /** True if the backup can be used for cloud recovery scenario. */
  readonly isCloudRecoveryReady?: boolean;
  /** OEM version. */
  readonly oemVersion?: string;
  /** Backup status per role. */
  readonly roleStatus?: readonly BackupRoleStatus[];
  /** Azure Stack stamp version of the backup. */
  readonly stampVersion?: string;
  /** Status of an operation. */
  readonly status?: OperationStatus;
  /** Duration to create the backup. */
  readonly timeTakenToCreate?: string;
}

/** Properties for a backup. */
export interface BackupProperties {
  /** Holds information for a backup. */
  readonly backupInfo?: BackupInfo;
}

/** Information related to a backup. */
export interface Backup extends BaseResource {
  /** Properties for a backup. */
  readonly properties?: BackupProperties;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Parameters addressing one backup location. */
export interface BackupLocationParams {
  /** Subscription Id. */
  readonly subscriptionId: string;
  /** Name of the resource group. */
  readonly resourceGroupName: string;
  /** Name of the backup location. */
  readonly location: string;
  /** Client API version. */
  readonly apiVersion?: string;
}

/** Parameters addressing the backup location collection of a resource group. */
export interface BackupLocationListParams {
  /** Subscription Id. */
  readonly subscriptionId: string;
  /** Name of the resource group. */
  readonly resourceGroupName: string;
  /** Client API version. */
  readonly apiVersion?: string;
}

/** Parameters of the update operation. */
export interface BackupLocationUpdateParams extends BackupLocationParams {
  /** Backup location object. */
  readonly body: BackupLocation;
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
const DEFAULT_API_VERSION = "2018-09-01";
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
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${label}`);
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

interface ApiResponse<T> {
  readonly data: T;
  readonly headers: Headers;
  readonly status: number;
}

interface RequestSpec {
  readonly pathParams: Record<string, string>;
  readonly query: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
  readonly options: RequestOptions;
}

/**
 * Typed client for the Azure Stack Admin Backup Management backup locations API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const locations = await client.backupLocationsList({ subscriptionId: "subid", resourceGroupName: "System.local" });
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
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a concrete endpoint path. */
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

  /** Interpolate `{name}` placeholders of a path template with encoded values. */
  buildPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string): string => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeSegment(value, key);
    });
  }

  /** `GET .../backupLocations` (BackupLocations_List) — returns the list of backup locations. */
  async backupLocationsList(
    params: BackupLocationListParams,
    options: RequestOptions = {}
  ): Promise<BackupLocationList> {
    const response = await this.request<BackupLocationList>("GET", BACKUP_LOCATIONS_PATH, {
      pathParams: {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
      },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
    return response.data;
  }

  /** `GET .../backupLocations/{location}` (BackupLocations_Get) — returns one backup location. */
  async backupLocationsGet(
    params: BackupLocationParams,
    options: RequestOptions = {}
  ): Promise<BackupLocation> {
    const response = await this.request<BackupLocation>("GET", BACKUP_LOCATION_PATH, {
      pathParams: {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        location: params.location,
      },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
    return response.data;
  }

  /** `PUT .../backupLocations/{location}` (BackupLocations_Update) — updates a backup location. */
  async backupLocationsUpdate(
    params: BackupLocationUpdateParams,
    options: RequestOptions = {}
  ): Promise<BackupLocation> {
    const response = await this.request<BackupLocation>("PUT", BACKUP_LOCATION_PATH, {
      pathParams: {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        location: params.location,
      },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      options,
    });
    return response.data;
  }

  /** `POST .../backupLocations/{location}/createBackup` (BackupLocations_CreateBackup) — backs up a location. */
  async backupLocationsCreateBackup(
    params: BackupLocationParams,
    options: RequestOptions = {}
  ): Promise<Backup> {
    const response = await this.request<Backup>("POST", CREATE_BACKUP_PATH, {
      pathParams: {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        location: params.location,
      },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
    return response.data;
  }

  private prepareHeaders(extra?: Record<string, string>): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
    }
    for (const [key, value] of Object.entries(extra ?? {})) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    return headers;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    spec: RequestSpec
  ): Promise<ApiResponse<T>> {
    const path = this.buildPath(pathTemplate, spec.pathParams);
    const url = this.buildUrl(path, spec.query);
    const preparedHeaders = this.prepareHeaders(spec.headers);
    let bodyStr: string | undefined;
    if (spec.body !== undefined) {
      preparedHeaders.set("Content-Type", "application/json");
      bodyStr = JSON.stringify(spec.body);
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers(preparedHeaders);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (bodyStr !== undefined) {
          init.body = bodyStr;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return { data: parsed as T, headers: response.headers, status: response.status };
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
        if (attempt >= this.maxRetries) {
          throw error instanceof Error ? error : new Error(`Request failed: ${method} ${path}`);
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        spec.options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
