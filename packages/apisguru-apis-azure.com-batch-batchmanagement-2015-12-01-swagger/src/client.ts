/**
 * Zero-dependency TypeScript SDK for the Azure Batch Management API
 * (`apisguru-apis-azure.com-batch-batchmanagement-2015-12-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ACCOUNT = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}";
const APPLICATION = `${ACCOUNT}/applications/{applicationId}`;
const PACKAGE = `${APPLICATION}/versions/{version}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Batch/batchAccounts", operationId: "BatchAccount_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Batch/locations/{locationName}/quotas",
    operationId: "Location_GetQuotas",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts",
    operationId: "BatchAccount_ListByResourceGroup",
  },
  { method: "DELETE", path: ACCOUNT, operationId: "BatchAccount_Delete" },
  { method: "GET", path: ACCOUNT, operationId: "BatchAccount_Get" },
  { method: "PATCH", path: ACCOUNT, operationId: "BatchAccount_Update" },
  { method: "PUT", path: ACCOUNT, operationId: "BatchAccount_Create" },
  { method: "GET", path: `${ACCOUNT}/applications`, operationId: "Application_List" },
  { method: "DELETE", path: APPLICATION, operationId: "Application_Delete" },
  { method: "GET", path: APPLICATION, operationId: "Application_Get" },
  { method: "PATCH", path: APPLICATION, operationId: "Application_Update" },
  { method: "PUT", path: APPLICATION, operationId: "Application_Create" },
  { method: "DELETE", path: PACKAGE, operationId: "ApplicationPackage_Delete" },
  { method: "GET", path: PACKAGE, operationId: "ApplicationPackage_Get" },
  { method: "PUT", path: PACKAGE, operationId: "ApplicationPackage_Create" },
  { method: "POST", path: `${PACKAGE}/activate`, operationId: "ApplicationPackage_Activate" },
  { method: "POST", path: `${ACCOUNT}/listKeys`, operationId: "BatchAccount_GetKeys" },
  { method: "POST", path: `${ACCOUNT}/regenerateKeys`, operationId: "BatchAccount_RegenerateKey" },
  { method: "POST", path: `${ACCOUNT}/syncAutoStorageKeys`, operationId: "BatchAccount_SynchronizeAutoStorageKeys" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A definition of an Azure resource. */
export interface Resource {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

/** The properties related to auto storage account. */
export interface AutoStorageBaseProperties {
  storageAccountId: string;
}

/** Contains information about the auto storage account associated with a Batch account. */
export interface AutoStorageProperties {
  lastKeySync: string;
  storageAccountId: string;
}

/** Account specific properties. */
export interface BatchAccountProperties {
  accountEndpoint?: string;
  activeJobAndJobScheduleQuota: number;
  autoStorage?: AutoStorageProperties;
  coreQuota: number;
  poolQuota: number;
  provisioningState?: "Invalid" | "Creating" | "Deleting" | "Succeeded" | "Failed" | "Cancelled";
}

/** Contains information about an Azure Batch account. */
export interface BatchAccount extends Resource {
  properties?: BatchAccountProperties;
}

/** The properties of a Batch account. */
export interface BatchAccountBaseProperties {
  autoStorage?: AutoStorageBaseProperties;
}

/** Parameters supplied to the Create operation. */
export interface BatchAccountCreateParameters {
  location: string;
  properties?: BatchAccountBaseProperties;
  tags?: Record<string, string>;
}

/** Parameters supplied to the Update operation. */
export interface BatchAccountUpdateParameters {
  properties?: BatchAccountBaseProperties;
  tags?: Record<string, string>;
}

/** Parameters supplied to the RegenerateKey operation. */
export interface BatchAccountRegenerateKeyParameters {
  keyName: "Primary" | "Secondary";
}

/** A set of Azure Batch account keys. */
export interface BatchAccountKeys {
  primary?: string;
  secondary?: string;
}

/** Values returned by the List operation. */
export interface BatchAccountListResult {
  nextLink?: string;
  value?: BatchAccount[];
}

/** Quotas associated with a Batch region for a particular subscription. */
export interface BatchLocationQuota {
  accountQuota?: number;
}

/** An application package which represents a particular version of an application. */
export interface ApplicationPackage {
  format?: string;
  id?: string;
  lastActivationTime?: string;
  state?: "pending" | "active" | "unmapped";
  storageUrl?: string;
  storageUrlExpiry?: string;
  version?: string;
}

/** Contains information about an application in a Batch account. */
export interface Application {
  allowUpdates?: boolean;
  defaultVersion?: string;
  displayName?: string;
  id?: string;
  packages?: ApplicationPackage[];
}

/** Parameters for an ApplicationOperations.AddApplication request. */
export interface AddApplicationParameters {
  allowUpdates?: boolean;
  displayName?: string;
}

/** Parameters for an ApplicationOperations.UpdateApplication request. */
export interface UpdateApplicationParameters {
  allowUpdates?: boolean;
  defaultVersion?: string;
  displayName?: string;
}

/** Parameters for an ApplicationOperations.ActivateApplicationPackage request. */
export interface ActivateApplicationPackageParameters {
  format: string;
}

/** Response to an ApplicationOperations.ListApplications request. */
export interface ListApplicationsResult {
  nextLink?: string;
  value?: Application[];
}

/** An error response from the Batch service. */
export interface CloudError {
  code?: string;
  details?: CloudError[];
  message?: string;
  target?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2015-12-01`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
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

/** Options accepted by `Application_List`. */
export interface ListApplicationsParams {
  subscriptionId?: string;
  maxresults?: number;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2015-12-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function sanitize(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = sanitize(String(value));
  if (raw.includes("..") || raw.includes("\\")) {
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
 * Typed client for the Azure Batch Management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const accounts = await client.listBatchAccounts();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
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

  private sub(subscriptionId: string | undefined): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return encodeSegment(resolved);
  }

  private accountPath(subscriptionId: string | undefined, resourceGroupName: string, accountName: string): string {
    return `/subscriptions/${this.sub(subscriptionId)}/resourceGroups/${encodeSegment(
      resourceGroupName
    )}/providers/Microsoft.Batch/batchAccounts/${encodeSegment(accountName)}`;
  }

  private applicationPath(
    subscriptionId: string | undefined,
    resourceGroupName: string,
    accountName: string,
    applicationId: string
  ): string {
    return `${this.accountPath(subscriptionId, resourceGroupName, accountName)}/applications/${encodeSegment(applicationId)}`;
  }

  private packagePath(
    subscriptionId: string | undefined,
    resourceGroupName: string,
    accountName: string,
    applicationId: string,
    version: string
  ): string {
    return `${this.applicationPath(subscriptionId, resourceGroupName, accountName, applicationId)}/versions/${encodeSegment(
      version
    )}`;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Batch/batchAccounts`. */
  async listBatchAccounts(subscriptionId?: string, options: RequestOptions = {}): Promise<BatchAccountListResult> {
    return this.request<BatchAccountListResult>(
      "GET",
      `/subscriptions/${this.sub(subscriptionId)}/providers/Microsoft.Batch/batchAccounts`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Batch/locations/{locationName}/quotas`. */
  async getLocationQuotas(locationName: string, subscriptionId?: string, options: RequestOptions = {}): Promise<BatchLocationQuota> {
    return this.request<BatchLocationQuota>(
      "GET",
      `/subscriptions/${this.sub(subscriptionId)}/providers/Microsoft.Batch/locations/${encodeSegment(locationName)}/quotas`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts`. */
  async listBatchAccountsByResourceGroup(
    resourceGroupName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<BatchAccountListResult> {
    return this.request<BatchAccountListResult>(
      "GET",
      `/subscriptions/${this.sub(subscriptionId)}/resourceGroups/${encodeSegment(
        resourceGroupName
      )}/providers/Microsoft.Batch/batchAccounts`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}`. */
  async deleteBatchAccount(
    resourceGroupName: string,
    accountName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.accountPath(subscriptionId, resourceGroupName, accountName),
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}`. */
  async getBatchAccount(
    resourceGroupName: string,
    accountName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<BatchAccount> {
    return this.request<BatchAccount>(
      "GET",
      this.accountPath(subscriptionId, resourceGroupName, accountName),
      {},
      undefined,
      options
    );
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}`. */
  async updateBatchAccount(
    resourceGroupName: string,
    accountName: string,
    body: BatchAccountUpdateParameters,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<BatchAccount> {
    return this.request<BatchAccount>(
      "PATCH",
      this.accountPath(subscriptionId, resourceGroupName, accountName),
      {},
      body,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}`. */
  async createBatchAccount(
    resourceGroupName: string,
    accountName: string,
    body: BatchAccountCreateParameters,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<BatchAccount> {
    return this.request<BatchAccount>(
      "PUT",
      this.accountPath(subscriptionId, resourceGroupName, accountName),
      {},
      body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts/{accountName}/applications`. */
  async listApplications(
    resourceGroupName: string,
    accountName: string,
    params: ListApplicationsParams = {},
    options: RequestOptions = {}
  ): Promise<ListApplicationsResult> {
    return this.request<ListApplicationsResult>(
      "GET",
      `${this.accountPath(params.subscriptionId, resourceGroupName, accountName)}/applications`,
      { maxresults: params.maxresults },
      undefined,
      options
    );
  }

  /** `DELETE .../applications/{applicationId}`. */
  async deleteApplication(
    resourceGroupName: string,
    accountName: string,
    applicationId: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.applicationPath(subscriptionId, resourceGroupName, accountName, applicationId),
      {},
      undefined,
      options
    );
  }

  /** `GET .../applications/{applicationId}`. */
  async getApplication(
    resourceGroupName: string,
    accountName: string,
    applicationId: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<Application> {
    return this.request<Application>(
      "GET",
      this.applicationPath(subscriptionId, resourceGroupName, accountName, applicationId),
      {},
      undefined,
      options
    );
  }

  /** `PATCH .../applications/{applicationId}`. */
  async updateApplication(
    resourceGroupName: string,
    accountName: string,
    applicationId: string,
    body: UpdateApplicationParameters,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "PATCH",
      this.applicationPath(subscriptionId, resourceGroupName, accountName, applicationId),
      {},
      body,
      options
    );
  }

  /** `PUT .../applications/{applicationId}`. */
  async createApplication(
    resourceGroupName: string,
    accountName: string,
    applicationId: string,
    body: AddApplicationParameters,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<Application> {
    return this.request<Application>(
      "PUT",
      this.applicationPath(subscriptionId, resourceGroupName, accountName, applicationId),
      {},
      body,
      options
    );
  }

  /** `DELETE .../applications/{applicationId}/versions/{version}`. */
  async deleteApplicationPackage(
    resourceGroupName: string,
    accountName: string,
    applicationId: string,
    version: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.packagePath(subscriptionId, resourceGroupName, accountName, applicationId, version),
      {},
      undefined,
      options
    );
  }

  /** `GET .../applications/{applicationId}/versions/{version}`. */
  async getApplicationPackage(
    resourceGroupName: string,
    accountName: string,
    applicationId: string,
    version: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ApplicationPackage> {
    return this.request<ApplicationPackage>(
      "GET",
      this.packagePath(subscriptionId, resourceGroupName, accountName, applicationId, version),
      {},
      undefined,
      options
    );
  }

  /** `PUT .../applications/{applicationId}/versions/{version}`. */
  async createApplicationPackage(
    resourceGroupName: string,
    accountName: string,
    applicationId: string,
    version: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ApplicationPackage> {
    return this.request<ApplicationPackage>(
      "PUT",
      this.packagePath(subscriptionId, resourceGroupName, accountName, applicationId, version),
      {},
      undefined,
      options
    );
  }

  /** `POST .../applications/{applicationId}/versions/{version}/activate`. */
  async activateApplicationPackage(
    resourceGroupName: string,
    accountName: string,
    applicationId: string,
    version: string,
    body: ActivateApplicationPackageParameters,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${this.packagePath(subscriptionId, resourceGroupName, accountName, applicationId, version)}/activate`,
      {},
      body,
      options
    );
  }

  /** `POST .../batchAccounts/{accountName}/listKeys`. */
  async getBatchAccountKeys(
    resourceGroupName: string,
    accountName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<BatchAccountKeys> {
    return this.request<BatchAccountKeys>(
      "POST",
      `${this.accountPath(subscriptionId, resourceGroupName, accountName)}/listKeys`,
      {},
      undefined,
      options
    );
  }

  /** `POST .../batchAccounts/{accountName}/regenerateKeys`. */
  async regenerateBatchAccountKey(
    resourceGroupName: string,
    accountName: string,
    body: BatchAccountRegenerateKeyParameters,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<BatchAccountKeys> {
    return this.request<BatchAccountKeys>(
      "POST",
      `${this.accountPath(subscriptionId, resourceGroupName, accountName)}/regenerateKeys`,
      {},
      body,
      options
    );
  }

  /** `POST .../batchAccounts/{accountName}/syncAutoStorageKeys`. */
  async synchronizeAutoStorageKeys(
    resourceGroupName: string,
    accountName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${this.accountPath(subscriptionId, resourceGroupName, accountName)}/syncAutoStorageKeys`,
      {},
      undefined,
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
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitize(value));
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);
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
