/**
 * Zero-dependency TypeScript SDK for the Azure Stack Admin Backup Management
 * Client (`apisguru-apis-azure.com-azsadmin-backups-2018-09-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BACKUPS_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}" +
  "/providers/Microsoft.Backup.Admin/backupLocations/{location}/backups";

const BACKUP_PATH = `${BACKUPS_PATH}/{backup}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: BACKUPS_PATH, operationId: "Backups_List" },
  { method: "GET", path: BACKUP_PATH, operationId: "Backups_Get" },
  { method: "POST", path: `${BACKUP_PATH}/restore`, operationId: "Backups_Restore" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Status of a backup or restore operation. */
export type OperationStatus =
  | "Creating"
  | "Queued"
  | "Running"
  | "Deleted"
  | "Failed"
  | "PartialSucceeded"
  | "Succeeded";

/** Backup status for a single infrastructure role. */
export interface RoleOperationStatus {
  readonly roleName?: string;
  readonly status?: OperationStatus;
}

/** List of role backup statuses. */
export type RoleOperationStatusList = readonly RoleOperationStatus[];

/** Holds information for a backup. */
export interface BackupInfo {
  readonly backupDataVersion?: string;
  readonly createdDateTime?: string;
  readonly deploymentID?: string;
  readonly encryptionCertThumbprint?: string;
  readonly isCloudRecoveryReady?: boolean;
  readonly oemVersion?: string;
  readonly roleStatus?: RoleOperationStatusList;
  readonly stampVersion?: string;
  readonly status?: OperationStatus;
  readonly timeTakenToCreate?: string;
}

/** Properties for a backup. */
export interface BackupModel {
  readonly backupInfo?: BackupInfo;
}

/** Information related to a backup. */
export interface Backup {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: BackupModel;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** List of backups. */
export interface BackupList {
  readonly nextLink?: string;
  readonly value?: readonly Backup[];
}

/** Properties for restore options. */
export interface RestoreOptions {
  readonly decryptionCertBase64?: string;
  readonly decryptionCertPassword?: string;
  readonly roleName?: string;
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options accepted by `Backups_List`. */
export interface BackupsListParams {
  subscriptionId: string;
  resourceGroupName: string;
  location: string;
  apiVersion?: string;
}

/** Options accepted by `Backups_Get`. */
export interface BackupsGetParams {
  subscriptionId: string;
  resourceGroupName: string;
  location: string;
  backup: string;
  apiVersion?: string;
}

/** Options accepted by `Backups_Restore`. */
export interface BackupsRestoreParams {
  subscriptionId: string;
  resourceGroupName: string;
  location: string;
  backup: string;
  restoreOptions: RestoreOptions;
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

function backupsPath(params: {
  subscriptionId: string;
  resourceGroupName: string;
  location: string;
}): string {
  return (
    `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
    `/resourcegroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
    "/providers/Microsoft.Backup.Admin/backupLocations" +
    `/${encodeSegment(params.location, "location")}/backups`
  );
}

function backupPath(params: {
  subscriptionId: string;
  resourceGroupName: string;
  location: string;
  backup: string;
}): string {
  return `${backupsPath(params)}/${encodeSegment(params.backup, "backup")}`;
}

/**
 * Typed client for the Azure Stack Admin Backup Management service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const backups = await client.backupsList({ subscriptionId, resourceGroupName, location });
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

  /** `GET .../backupLocations/{location}/backups` — returns a list of backups from a location. */
  async backupsList(params: BackupsListParams, options: RequestOptions = {}): Promise<BackupList> {
    return this.request<BackupList>(
      "GET",
      backupsPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../backups/{backup}` — returns a backup from a location based on name. */
  async backupsGet(params: BackupsGetParams, options: RequestOptions = {}): Promise<Backup> {
    return this.request<Backup>(
      "GET",
      backupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../backups/{backup}/restore` — restore a backup. */
  async backupsRestore(
    params: BackupsRestoreParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>(
      "POST",
      `${backupPath(params)}/restore`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.restoreOptions,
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
