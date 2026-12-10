/**
 * Zero-dependency TypeScript SDK for the Azure StorSimple 1200 Series management API
 * (`apisguru-apis-azure.com-storsimple1200series-storsimple-2016-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers`;
const MGR = `${RG}/{managerName}`;
const DEV = `${MGR}/devices/{deviceName}`;
const ISCSI = `${DEV}/iscsiservers/{iscsiServerName}`;
const DISK = `${ISCSI}/disks/{diskName}`;
const FS = `${DEV}/fileservers/{fileServerName}`;
const SHARE = `${FS}/shares/{shareName}`;
const SG = `${DEV}/backupScheduleGroups/{scheduleGroupName}`;
const BACKUP = `${DEV}/backups/{backupName}`;
const CHAP = `${DEV}/chapSettings/{chapUserName}`;
const ACR = `${MGR}/accessControlRecords/{accessControlRecordName}`;
const SAC = `${MGR}/storageAccountCredentials/{credentialName}`;
const SD = `${MGR}/storageDomains/{storageDomainName}`;
const EXT = `${MGR}/extendedInformation/vaultExtendedInfo`;
const JOB = `${DEV}/jobs/{jobName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.StorSimple/operations", operationId: "AvailableProviderOperations_List" },
  { method: "GET", path: `${SUB}/providers/Microsoft.StorSimple/managers`, operationId: "Managers_List" },
  { method: "GET", path: RG, operationId: "Managers_ListByResourceGroup" },
  { method: "DELETE", path: MGR, operationId: "Managers_Delete" },
  { method: "GET", path: MGR, operationId: "Managers_Get" },
  { method: "PATCH", path: MGR, operationId: "Managers_Update" },
  { method: "PUT", path: MGR, operationId: "Managers_CreateOrUpdate" },
  { method: "GET", path: `${MGR}/accessControlRecords`, operationId: "AccessControlRecords_ListByManager" },
  { method: "DELETE", path: ACR, operationId: "AccessControlRecords_Delete" },
  { method: "GET", path: ACR, operationId: "AccessControlRecords_Get" },
  { method: "PUT", path: ACR, operationId: "AccessControlRecords_CreateOrUpdate" },
  { method: "GET", path: `${MGR}/alerts`, operationId: "Alerts_ListByManager" },
  { method: "GET", path: `${MGR}/backups`, operationId: "Backups_ListByManager" },
  { method: "PUT", path: `${MGR}/certificates/{certificateName}`, operationId: "Managers_UploadRegistrationCertificate" },
  { method: "POST", path: `${MGR}/clearAlerts`, operationId: "Alerts_Clear" },
  { method: "GET", path: `${MGR}/devices`, operationId: "Devices_ListByManager" },
  { method: "DELETE", path: DEV, operationId: "Devices_Delete" },
  { method: "GET", path: DEV, operationId: "Devices_Get" },
  { method: "PATCH", path: DEV, operationId: "Devices_Patch" },
  { method: "GET", path: `${DEV}/alertSettings/default`, operationId: "Devices_GetAlertSettings" },
  { method: "PUT", path: `${DEV}/alertSettings/default`, operationId: "Devices_CreateOrUpdateAlertSettings" },
  { method: "GET", path: `${DEV}/backupScheduleGroups`, operationId: "BackupScheduleGroups_ListByDevice" },
  { method: "DELETE", path: SG, operationId: "BackupScheduleGroups_Delete" },
  { method: "GET", path: SG, operationId: "BackupScheduleGroups_Get" },
  { method: "PUT", path: SG, operationId: "BackupScheduleGroups_CreateOrUpdate" },
  { method: "GET", path: `${DEV}/backups`, operationId: "Backups_ListByDevice" },
  { method: "DELETE", path: BACKUP, operationId: "Backups_Delete" },
  { method: "POST", path: `${BACKUP}/elements/{elementName}/clone`, operationId: "Backups_Clone" },
  { method: "GET", path: `${DEV}/chapSettings`, operationId: "ChapSettings_ListByDevice" },
  { method: "DELETE", path: CHAP, operationId: "ChapSettings_Delete" },
  { method: "GET", path: CHAP, operationId: "ChapSettings_Get" },
  { method: "PUT", path: CHAP, operationId: "ChapSettings_CreateOrUpdate" },
  { method: "POST", path: `${DEV}/deactivate`, operationId: "Devices_Deactivate" },
  { method: "GET", path: `${DEV}/disks`, operationId: "IscsiDisks_ListByDevice" },
  { method: "POST", path: `${DEV}/download`, operationId: "Devices_DownloadUpdates" },
  { method: "POST", path: `${DEV}/failover`, operationId: "Devices_Failover" },
  { method: "GET", path: `${DEV}/failoverTargets`, operationId: "Devices_ListFailoverTarget" },
  { method: "GET", path: `${DEV}/fileservers`, operationId: "FileServers_ListByDevice" },
  { method: "DELETE", path: FS, operationId: "FileServers_Delete" },
  { method: "GET", path: FS, operationId: "FileServers_Get" },
  { method: "PUT", path: FS, operationId: "FileServers_CreateOrUpdate" },
  { method: "POST", path: `${FS}/backup`, operationId: "FileServers_BackupNow" },
  { method: "GET", path: `${FS}/metrics`, operationId: "FileServers_ListMetrics" },
  { method: "GET", path: `${FS}/metricsDefinitions`, operationId: "FileServers_ListMetricDefinition" },
  { method: "GET", path: `${FS}/shares`, operationId: "FileShares_ListByFileServer" },
  { method: "DELETE", path: SHARE, operationId: "FileShares_Delete" },
  { method: "GET", path: SHARE, operationId: "FileShares_Get" },
  { method: "PUT", path: SHARE, operationId: "FileShares_CreateOrUpdate" },
  { method: "GET", path: `${SHARE}/metrics`, operationId: "FileShares_ListMetrics" },
  { method: "GET", path: `${SHARE}/metricsDefinitions`, operationId: "FileShares_ListMetricDefinition" },
  { method: "POST", path: `${DEV}/install`, operationId: "Devices_InstallUpdates" },
  { method: "GET", path: `${DEV}/iscsiservers`, operationId: "IscsiServers_ListByDevice" },
  { method: "DELETE", path: ISCSI, operationId: "IscsiServers_Delete" },
  { method: "GET", path: ISCSI, operationId: "IscsiServers_Get" },
  { method: "PUT", path: ISCSI, operationId: "IscsiServers_CreateOrUpdate" },
  { method: "POST", path: `${ISCSI}/backup`, operationId: "IscsiServers_BackupNow" },
  { method: "GET", path: `${ISCSI}/disks`, operationId: "IscsiDisks_ListByIscsiServer" },
  { method: "DELETE", path: DISK, operationId: "IscsiDisks_Delete" },
  { method: "GET", path: DISK, operationId: "IscsiDisks_Get" },
  { method: "PUT", path: DISK, operationId: "IscsiDisks_CreateOrUpdate" },
  { method: "GET", path: `${DISK}/metrics`, operationId: "IscsiDisks_ListMetrics" },
  { method: "GET", path: `${DISK}/metricsDefinitions`, operationId: "IscsiDisks_ListMetricDefinition" },
  { method: "GET", path: `${ISCSI}/metrics`, operationId: "IscsiServers_ListMetrics" },
  { method: "GET", path: `${ISCSI}/metricsDefinitions`, operationId: "IscsiServers_ListMetricDefinition" },
  { method: "GET", path: `${DEV}/jobs`, operationId: "Jobs_ListByDevice" },
  { method: "GET", path: JOB, operationId: "Jobs_Get" },
  { method: "GET", path: `${DEV}/metrics`, operationId: "Devices_ListMetrics" },
  { method: "GET", path: `${DEV}/metricsDefinitions`, operationId: "Devices_ListMetricDefinition" },
  { method: "GET", path: `${DEV}/networkSettings/default`, operationId: "Devices_GetNetworkSettings" },
  { method: "POST", path: `${DEV}/scanForUpdates`, operationId: "Devices_ScanForUpdates" },
  {
    method: "POST",
    path: `${DEV}/securitySettings/default/update`,
    operationId: "Devices_CreateOrUpdateSecuritySettings",
  },
  { method: "POST", path: `${DEV}/sendTestAlertEmail`, operationId: "Alerts_SendTestEmail" },
  { method: "GET", path: `${DEV}/shares`, operationId: "FileShares_ListByDevice" },
  { method: "GET", path: `${DEV}/timeSettings/default`, operationId: "Devices_GetTimeSettings" },
  { method: "GET", path: `${DEV}/updateSummary/default`, operationId: "Devices_GetUpdateSummary" },
  { method: "GET", path: `${MGR}/encryptionSettings/default`, operationId: "Managers_GetEncryptionSettings" },
  { method: "DELETE", path: EXT, operationId: "Managers_DeleteExtendedInfo" },
  { method: "GET", path: EXT, operationId: "Managers_GetExtendedInfo" },
  { method: "PATCH", path: EXT, operationId: "Managers_UpdateExtendedInfo" },
  { method: "PUT", path: EXT, operationId: "Managers_CreateExtendedInfo" },
  { method: "GET", path: `${MGR}/fileservers`, operationId: "FileServers_ListByManager" },
  { method: "POST", path: `${MGR}/getEncryptionKey`, operationId: "Managers_GetEncryptionKey" },
  { method: "GET", path: `${MGR}/iscsiservers`, operationId: "IscsiServers_ListByManager" },
  { method: "GET", path: `${MGR}/jobs`, operationId: "Jobs_ListByManager" },
  { method: "GET", path: `${MGR}/metrics`, operationId: "Managers_ListMetrics" },
  { method: "GET", path: `${MGR}/metricsDefinitions`, operationId: "Managers_ListMetricDefinition" },
  { method: "GET", path: `${MGR}/storageAccountCredentials`, operationId: "StorageAccountCredentials_ListByManager" },
  { method: "DELETE", path: SAC, operationId: "StorageAccountCredentials_Delete" },
  { method: "GET", path: SAC, operationId: "StorageAccountCredentials_Get" },
  { method: "PUT", path: SAC, operationId: "StorageAccountCredentials_CreateOrUpdate" },
  { method: "GET", path: `${MGR}/storageDomains`, operationId: "StorageDomains_ListByManager" },
  { method: "DELETE", path: SD, operationId: "StorageDomains_Delete" },
  { method: "GET", path: SD, operationId: "StorageDomains_Get" },
  { method: "PUT", path: SD, operationId: "StorageDomains_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Path and query parameters of one request. */
export interface RequestParams {
  readonly path?: Readonly<Record<string, PathValue>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Body of a management request. */
export type RequestBody = Readonly<Record<string, unknown>> | readonly unknown[];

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
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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
 * Typed client for the Azure StorSimple 1200 Series management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const devices = await client.call("GET", "/subscriptions/{subscriptionId}/.../devices", {
 *   path: { subscriptionId, resourceGroupName, managerName },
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
    pathParams: Readonly<Record<string, PathValue>> = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined || value === "") {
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

  /** Invoke any operation of {@link SDK_ENDPOINTS} by HTTP method and path template. */
  async call<T = unknown>(
    method: string,
    pathTemplate: string,
    params: RequestParams = {},
    body?: RequestBody,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, params.path ?? {}, {
      ...(params.query ?? {}),
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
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
