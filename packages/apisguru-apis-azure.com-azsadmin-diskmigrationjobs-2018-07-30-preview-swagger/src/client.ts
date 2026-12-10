/**
 * Zero-dependency TypeScript SDK for the Azure Stack Admin Compute Disk
 * Management API (`apisguru-apis-azure.com-azsadmin-diskmigrationjobs-2018-07-30-preview-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/diskmigrationjobs",
    operationId: "DiskMigrationJobs_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/diskmigrationjobs/{migrationId}",
    operationId: "DiskMigrationJobs_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/diskmigrationjobs/{migrationId}",
    operationId: "DiskMigrationJobs_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/diskmigrationjobs/{migrationId}/Cancel",
    operationId: "DiskMigrationJobs_Cancel",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Status of a disk migration job. */
export type MigrationJobStatus = "Undefined" | "Running" | "Succeeded" | "Failed" | "Canceled" | "Pending";

/** Status of a disk migration child task. */
export type MigrationSubTaskStatus =
  | "Undefined"
  | "Running"
  | "Succeeded"
  | "Failed"
  | "Canceled"
  | "Pending"
  | "Skipped";

/** State of a managed disk. */
export type DiskState =
  | "Undefined"
  | "Unattached"
  | "Attached"
  | "Reserved"
  | "ActiveSAS"
  | "Unknown"
  | "All"
  | "Recommended"
  | "OfflineMigration"
  | "OnlineMigration";

/** Disk SKU (storage account type). */
export type AccountType =
  | "Standard_LRS"
  | "Standard_ZRS"
  | "Standard_GRS"
  | "Standard_RAGRS"
  | "Premium_LRS"
  | "StandardSSD_LRS"
  | "UltraSSD_LRS";

/** Disk resource type. */
export type DiskResourceType = "Undefined" | "Disk" | "Snapshot" | "RestorePoint" | "ManagedBlob";

/** Base Azure resource envelope shared by every model. */
export interface BaseResource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Properties of a disk migration child task. */
export interface MigrationSubTaskProperties {
  readonly diskId?: string;
  readonly endTime?: string;
  readonly migrationSubtaskStatus?: MigrationSubTaskStatus;
  readonly reason?: string;
  readonly sourceShare?: string;
  readonly startTime?: string;
  readonly targetDiskStateForMigration?: DiskState;
  readonly targetShare?: string;
}

/** A disk migration child task. */
export interface MigrationSubTask {
  readonly migrationSubTaskId?: string;
  readonly properties?: MigrationSubTaskProperties;
}

/** Properties of a disk migration job. */
export interface DiskMigrationJobProperties {
  readonly creationTime?: string;
  readonly endTime?: string;
  readonly migrationId?: string;
  readonly startTime?: string;
  readonly status?: MigrationJobStatus;
  readonly subtasks?: readonly MigrationSubTask[];
  readonly targetShare?: string;
}

/** A disk migration job resource. */
export interface DiskMigrationJob extends BaseResource {
  readonly properties?: DiskMigrationJobProperties;
}

/** Paged list of disk migration jobs. */
export interface DiskMigrationJobList {
  readonly nextLink?: string;
  readonly value?: readonly DiskMigrationJob[];
}

/** Properties of a managed disk. */
export interface ManagedDiskProperties {
  readonly actualSizeGB?: number;
  readonly diskId?: string;
  readonly diskSku?: AccountType;
  readonly diskType?: DiskResourceType;
  readonly managedBy?: string;
  readonly provisionSizeGB?: number;
  readonly sharePath?: string;
  readonly status?: DiskState;
  readonly userResourceId?: string;
}

/** A managed disk resource. */
export interface ManagedDisk extends BaseResource {
  readonly properties?: ManagedDiskProperties;
}

/** Request body of `PUT .../diskmigrationjobs/{migrationId}`. */
export type DiskListInput = readonly ManagedDisk[];

/** Parameters accepted by {@link OrchidClient.listDiskMigrationJobs}. */
export interface ListDiskMigrationJobsParams {
  /** Subscription credentials that uniquely identify the Azure subscription. */
  subscriptionId: string;
  /** Location of the resource, e.g. `redmond`. */
  location: string;
  /** Filter by disk migration job status. */
  status?: string;
  /** Client API version, defaults to `2018-07-30-preview`. */
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.getDiskMigrationJob}. */
export interface GetDiskMigrationJobParams {
  subscriptionId: string;
  location: string;
  /** The migration job guid name. */
  migrationId: string;
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.createDiskMigrationJob}. */
export interface CreateDiskMigrationJobParams extends GetDiskMigrationJobParams {
  /** The target share name. */
  targetShare: string;
  /** The list of disks to migrate. */
  body: DiskListInput;
}

/** Parameters accepted by {@link OrchidClient.cancelDiskMigrationJob}. */
export interface CancelDiskMigrationJobParams extends GetDiskMigrationJobParams {
  /** Optional body forwarded to the cancel operation. */
  body?: DiskListInput;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token (or any raw `Authorization` value) sent with every request. */
  apiKey?: string;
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
const DEFAULT_API_VERSION = "2018-07-30-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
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
 * Typed client for the Azure Stack Admin Compute Disk Management API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: `Bearer ${token}` });
 * const jobs = await client.listDiskMigrationJobs({ subscriptionId, location: "redmond" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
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

  /** `GET .../diskmigrationjobs` — returns a list of disk migration jobs. */
  listDiskMigrationJobs(
    params: ListDiskMigrationJobsParams,
    options: RequestOptions = {}
  ): Promise<DiskMigrationJobList> {
    const path = `/subscriptions/${encodePathParam(params.subscriptionId)}/providers/Microsoft.Compute.Admin/locations/${encodePathParam(
      params.location
    )}/diskmigrationjobs`;
    return this.request<DiskMigrationJobList>(
      "GET",
      path,
      { status: params.status, "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `GET .../diskmigrationjobs/{migrationId}` — returns the requested disk migration job. */
  getDiskMigrationJob(
    params: GetDiskMigrationJobParams,
    options: RequestOptions = {}
  ): Promise<DiskMigrationJob> {
    const path = `/subscriptions/${encodePathParam(params.subscriptionId)}/providers/Microsoft.Compute.Admin/locations/${encodePathParam(
      params.location
    )}/diskmigrationjobs/${encodePathParam(params.migrationId)}`;
    return this.request<DiskMigrationJob>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `PUT .../diskmigrationjobs/{migrationId}` — creates a disk migration job. */
  createDiskMigrationJob(
    params: CreateDiskMigrationJobParams,
    options: RequestOptions = {}
  ): Promise<DiskMigrationJob> {
    const path = `/subscriptions/${encodePathParam(params.subscriptionId)}/providers/Microsoft.Compute.Admin/locations/${encodePathParam(
      params.location
    )}/diskmigrationjobs/${encodePathParam(params.migrationId)}`;
    return this.request<DiskMigrationJob>(
      "PUT",
      path,
      { targetShare: params.targetShare, "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      params.body,
      options
    );
  }

  /** `POST .../diskmigrationjobs/{migrationId}/Cancel` — cancels a disk migration job. */
  cancelDiskMigrationJob(
    params: CancelDiskMigrationJobParams,
    options: RequestOptions = {}
  ): Promise<DiskMigrationJob> {
    const path = `/subscriptions/${encodePathParam(params.subscriptionId)}/providers/Microsoft.Compute.Admin/locations/${encodePathParam(
      params.location
    )}/diskmigrationjobs/${encodePathParam(params.migrationId)}/Cancel`;
    return this.request<DiskMigrationJob>(
      "POST",
      path,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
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
        if (this.apiKey !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.apiKey));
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
