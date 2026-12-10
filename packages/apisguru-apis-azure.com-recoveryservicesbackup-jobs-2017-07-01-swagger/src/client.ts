/**
 * Zero-dependency TypeScript SDK for the Azure Recovery Services Backup Jobs
 * REST API (2017-07-01). Uses only Web Standards: fetch, URL, Headers,
 * AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type BackupManagementType =
  | "Invalid"
  | "AzureIaasVM"
  | "MAB"
  | "DPM"
  | "AzureBackupServer"
  | "AzureSql";

export type JobSupportedAction = "Invalid" | "Cancellable" | "Retriable";

export interface Resource {
  eTag?: string;
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

export interface ResourceList {
  nextLink?: string;
}

export interface Job {
  activityId?: string;
  backupManagementType?: BackupManagementType;
  endTime?: string;
  entityFriendlyName?: string;
  jobType?: string;
  operation?: string;
  startTime?: string;
  status?: string;
}

export interface AzureIaaSVMErrorInfo {
  errorCode?: number;
  errorString?: string;
  errorTitle?: string;
  recommendations?: string[];
}

export interface AzureIaaSVMJobTaskDetails {
  duration?: string;
  endTime?: string;
  instanceId?: string;
  progressPercentage?: number;
  startTime?: string;
  status?: string;
  taskId?: string;
}

export interface AzureIaaSVMJobExtendedInfo {
  dynamicErrorMessage?: string;
  progressPercentage?: number;
  propertyBag?: Record<string, string>;
  tasksList?: AzureIaaSVMJobTaskDetails[];
}

export interface AzureIaaSVMJob extends Job {
  actionsInfo?: JobSupportedAction[];
  duration?: string;
  errorDetails?: AzureIaaSVMErrorInfo[];
  extendedInfo?: AzureIaaSVMJobExtendedInfo;
  virtualMachineVersion?: string;
}

export interface DpmErrorInfo {
  errorString?: string;
  recommendations?: string[];
}

export interface DpmJobTaskDetails {
  duration?: string;
  endTime?: string;
  startTime?: string;
  status?: string;
  taskId?: string;
}

export interface DpmJobExtendedInfo {
  dynamicErrorMessage?: string;
  propertyBag?: Record<string, string>;
  tasksList?: DpmJobTaskDetails[];
}

export interface DpmJob extends Job {
  actionsInfo?: JobSupportedAction[];
  containerName?: string;
  containerType?: string;
  dpmServerName?: string;
  duration?: string;
  errorDetails?: DpmErrorInfo[];
  extendedInfo?: DpmJobExtendedInfo;
  workloadType?: string;
}

export interface MabErrorInfo {
  errorString?: string;
  recommendations?: string[];
}

export interface MabJobTaskDetails {
  duration?: string;
  endTime?: string;
  startTime?: string;
  status?: string;
  taskId?: string;
}

export interface MabJobExtendedInfo {
  dynamicErrorMessage?: string;
  propertyBag?: Record<string, string>;
  tasksList?: MabJobTaskDetails[];
}

export interface MabJob extends Job {
  actionsInfo?: JobSupportedAction[];
  duration?: string;
  errorDetails?: MabErrorInfo[];
  extendedInfo?: MabJobExtendedInfo;
  mabServerName?: string;
  mabServerType?: string;
  workloadType?: string;
}

export interface JobResource extends Resource {
  properties?: Job;
}

export interface JobResourceList extends ResourceList {
  value?: JobResource[];
}

export interface JobQueryObject {
  backupManagementType?: BackupManagementType;
  endTime?: string;
  jobId?: string;
  operation?: string;
  startTime?: string;
  status?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface VaultScope {
  subscriptionId: string;
  resourceGroupName: string;
  vaultName: string;
}

export interface ListBackupJobsParams extends VaultScope {
  filter?: string;
  skipToken?: string;
}

export interface GetJobDetailsParams extends VaultScope {
  jobName: string;
}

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

const JOBS_PATH =
  "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/backupJobs";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: JOBS_PATH, operationId: "BackupJobs_List" },
  { method: "GET", path: `${JOBS_PATH}/{jobName}`, operationId: "JobDetails_Get" },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-07-01";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class BackupJobsClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: Record<string, string | number | undefined>): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Provides a pageable list of jobs. */
  async listBackupJobs(params: ListBackupJobsParams): Promise<JobResourceList | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const vaultName = requireValue("vaultName", params.vaultName);
    return this.request<JobResourceList | undefined>(
      "GET",
      buildPath(JOBS_PATH, { subscriptionId, resourceGroupName, vaultName }),
      { $filter: params.filter, $skipToken: params.skipToken }
    );
  }

  /** Gets extended information associated with the job. */
  async getJobDetails(params: GetJobDetailsParams): Promise<JobResource | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const vaultName = requireValue("vaultName", params.vaultName);
    const jobName = requireValue("jobName", params.jobName);
    return this.request<JobResource | undefined>(
      "GET",
      buildPath(`${JOBS_PATH}/{jobName}`, { subscriptionId, resourceGroupName, vaultName, jobName }),
      {}
    );
  }
}

export function createClient(options: ClientOptions = {}): BackupJobsClient {
  return new BackupJobsClient(options);
}
