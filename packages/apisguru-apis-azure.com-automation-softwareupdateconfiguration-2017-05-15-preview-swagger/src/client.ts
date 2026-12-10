/**
 * Zero-dependency TypeScript SDK for the Azure Automation Software Update
 * Configuration API (`2017-05-15-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/softwareUpdateConfigurations";
const ITEM_PATH = `${COLLECTION_PATH}/{softwareUpdateConfigurationName}`;

/** 100% of the operations defined in the Software Update Configuration document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: COLLECTION_PATH, operationId: "SoftwareUpdateConfigurations_List" },
  { method: "DELETE", path: ITEM_PATH, operationId: "SoftwareUpdateConfigurations_Delete" },
  { method: "GET", path: ITEM_PATH, operationId: "SoftwareUpdateConfigurations_GetByName" },
  { method: "PUT", path: ITEM_PATH, operationId: "SoftwareUpdateConfigurations_Create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Schedule frequencies supported by the service. */
export type ScheduleFrequency = "OneTime" | "Day" | "Hour" | "Week" | "Month" | "Minute";

/** Day of a monthly occurrence. */
export type ScheduleDay = "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday";

/** Target operating system of an update configuration. */
export type OperatingSystemType = "Windows" | "Linux";

/** Advanced schedule monthly occurrence. */
export interface AdvancedScheduleMonthlyOccurrence {
  readonly day?: ScheduleDay;
  readonly occurrence?: number;
}

/** Advanced schedule definition. */
export interface AdvancedSchedule {
  readonly monthDays?: readonly number[];
  readonly monthlyOccurrences?: readonly AdvancedScheduleMonthlyOccurrence[];
  readonly weekDays?: readonly string[];
}

/** Schedule parameters of a software update configuration. */
export interface ScheduleProperties {
  readonly advancedSchedule?: AdvancedSchedule;
  readonly creationTime?: string;
  readonly description?: string;
  readonly expiryTime?: string | null;
  readonly expiryTimeOffsetMinutes?: number;
  readonly frequency?: ScheduleFrequency;
  readonly interval?: number;
  readonly isEnabled?: boolean;
  readonly lastModifiedTime?: string;
  readonly nextRun?: string | null;
  readonly nextRunOffsetMinutes?: number;
  readonly startTime?: string;
  readonly startTimeOffsetMinutes?: number;
  readonly timeZone?: string;
}

/** Tag filter information for the targeted VMs. */
export interface TagSettingsProperties {
  readonly filterOperator?: "All" | "Any";
  readonly tags?: Record<string, readonly string[]>;
}

/** Azure query for the update configuration. */
export interface AzureQueryProperties {
  readonly locations?: readonly string[];
  readonly scope?: readonly string[];
  readonly tagSettings?: TagSettingsProperties;
}

/** Non-Azure query for the update configuration. */
export interface NonAzureQueryProperties {
  readonly functionAlias?: string;
  readonly workspaceId?: string;
}

/** Group specific to the update configuration. */
export interface TargetProperties {
  readonly azureQueries?: readonly AzureQueryProperties[];
  readonly nonAzureQueries?: readonly NonAzureQueryProperties[];
}

/** Windows specific update configuration. */
export interface WindowsProperties {
  readonly excludedKbNumbers?: readonly string[];
  readonly includedKbNumbers?: readonly string[];
  readonly includedUpdateClassifications?: string;
  readonly rebootSetting?: string;
}

/** Linux specific update configuration. */
export interface LinuxProperties {
  readonly excludedPackageNameMasks?: readonly string[];
  readonly includedPackageClassifications?: "Unclassified" | "Critical" | "Security" | "Other";
  readonly includedPackageNameMasks?: readonly string[];
  readonly rebootSetting?: string;
}

/** Update specific properties of a software update configuration. */
export interface UpdateConfiguration {
  readonly azureVirtualMachines?: readonly string[];
  readonly duration?: string;
  readonly linux?: LinuxProperties;
  readonly nonAzureComputerNames?: readonly string[];
  readonly operatingSystem: OperatingSystemType;
  readonly targets?: TargetProperties;
  readonly windows?: WindowsProperties;
}

/** Task properties of the software update configuration. */
export interface TaskProperties {
  readonly parameters?: Record<string, string>;
  readonly source?: string;
}

/** Pre/post tasks of the software update configuration. */
export interface SoftwareUpdateConfigurationTasks {
  readonly postTask?: TaskProperties;
  readonly preTask?: TaskProperties;
}

/** Error response of an operation failure. */
export interface AutomationErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Properties of a software update configuration. */
export interface SoftwareUpdateConfigurationProperties {
  readonly createdBy?: string;
  readonly creationTime?: string;
  readonly error?: AutomationErrorResponse;
  readonly lastModifiedBy?: string;
  readonly lastModifiedTime?: string;
  readonly provisioningState?: string;
  readonly scheduleInfo: ScheduleProperties;
  readonly tasks?: SoftwareUpdateConfigurationTasks;
  readonly updateConfiguration: UpdateConfiguration;
}

/** Software update configuration resource. */
export interface SoftwareUpdateConfiguration {
  readonly id?: string;
  readonly name?: string;
  readonly properties: SoftwareUpdateConfigurationProperties;
  readonly type?: string;
}

/** Collection item update configuration returned when listing. */
export interface CollectionItemUpdateConfiguration {
  readonly azureVirtualMachines?: readonly string[];
  readonly duration?: string;
}

/** Collection item properties of a software update configuration. */
export interface SoftwareUpdateConfigurationCollectionItemProperties {
  readonly creationTime?: string;
  readonly frequency?: ScheduleFrequency;
  readonly lastModifiedTime?: string;
  readonly nextRun?: string | null;
  readonly provisioningState?: string;
  readonly startTime?: string;
  readonly updateConfiguration?: CollectionItemUpdateConfiguration;
}

/** Collection item of a software update configuration. */
export interface SoftwareUpdateConfigurationCollectionItem {
  readonly id?: string;
  readonly name?: string;
  readonly properties: SoftwareUpdateConfigurationCollectionItemProperties;
}

/** Result of listing all software update configurations. */
export interface SoftwareUpdateConfigurationListResult {
  readonly value?: readonly SoftwareUpdateConfigurationCollectionItem[];
}

/** Constructor options for {@link SoftwareUpdateConfigurationClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2017-05-15-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
  /** Header `clientRequestId` used to correlate the request. */
  readonly clientRequestId?: string;
}

/** Common Azure resource path parameters. */
export interface ResourceParams {
  /** The Azure subscription ID. */
  readonly subscriptionId: string;
  /** Name of an Azure Resource group. */
  readonly resourceGroupName: string;
  /** The name of the automation account. */
  readonly automationAccountName: string;
}

/** Parameters for listing software update configurations. */
export interface ListParams extends ResourceParams {
  /** OData filter applied to the operation. */
  readonly filter?: string;
}

/** Parameters for a single named software update configuration. */
export interface NamedParams extends ResourceParams {
  /** The name of the software update configuration. */
  readonly softwareUpdateConfigurationName: string;
}

/** Parameters for creating or replacing a software update configuration. */
export interface CreateParams extends NamedParams {
  /** The software update configuration payload. */
  readonly body: SoftwareUpdateConfiguration;
}

/** Result of a delete operation. */
export interface DeleteResult {
  /** HTTP status of the delete response (200 deleted, 204 absent). */
  readonly status: number;
  /** Whether the service reported that the configuration existed. */
  readonly deleted: boolean;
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
const DEFAULT_API_VERSION = "2017-05-15-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string | undefined>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure Automation software update configuration API.
 *
 * @example
 * const client = new SoftwareUpdateConfigurationClient({ token: process.env.AZURE_TOKEN });
 * const list = await client.listSoftwareUpdateConfigurations({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   automationAccountName: "account",
 * });
 */
export class SoftwareUpdateConfigurationClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /**
   * `GET .../softwareUpdateConfigurations` - get all software update
   * configurations for the account.
   */
  async listSoftwareUpdateConfigurations(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<SoftwareUpdateConfigurationListResult> {
    const path = fillPath(COLLECTION_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      automationAccountName: params.automationAccountName,
    });
    return this.send<SoftwareUpdateConfigurationListResult>("GET", path, {
      query: { $filter: params.filter },
      headers: { clientRequestId: options.clientRequestId },
      signal: options.signal,
    });
  }

  /** `GET .../{softwareUpdateConfigurationName}` - get a single configuration by name. */
  async getSoftwareUpdateConfigurationByName(
    params: NamedParams,
    options: RequestOptions = {}
  ): Promise<SoftwareUpdateConfiguration> {
    const path = fillPath(ITEM_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      automationAccountName: params.automationAccountName,
      softwareUpdateConfigurationName: params.softwareUpdateConfigurationName,
    });
    return this.send<SoftwareUpdateConfiguration>("GET", path, {
      headers: { clientRequestId: options.clientRequestId },
      signal: options.signal,
    });
  }

  /** `PUT .../{softwareUpdateConfigurationName}` - create or replace a configuration. */
  async createSoftwareUpdateConfiguration(
    params: CreateParams,
    options: RequestOptions = {}
  ): Promise<SoftwareUpdateConfiguration> {
    const path = fillPath(ITEM_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      automationAccountName: params.automationAccountName,
      softwareUpdateConfigurationName: params.softwareUpdateConfigurationName,
    });
    return this.send<SoftwareUpdateConfiguration>("PUT", path, {
      headers: { clientRequestId: options.clientRequestId },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `DELETE .../{softwareUpdateConfigurationName}` - delete a configuration. */
  async deleteSoftwareUpdateConfiguration(
    params: NamedParams,
    options: RequestOptions = {}
  ): Promise<DeleteResult> {
    const path = fillPath(ITEM_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      automationAccountName: params.automationAccountName,
      softwareUpdateConfigurationName: params.softwareUpdateConfigurationName,
    });
    const result = await this.sendRaw("DELETE", path, {
      headers: { clientRequestId: options.clientRequestId },
      signal: options.signal,
    });
    return { status: result.status, deleted: result.status === 200 };
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          if (value !== undefined && value.length > 0) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        let payload: string | undefined;
        if (options.body !== undefined) {
          payload = JSON.stringify(options.body);
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new SoftwareUpdateConfigurationClient(options)`. */
export function createClient(options: ClientOptions = {}): SoftwareUpdateConfigurationClient {
  return new SoftwareUpdateConfigurationClient(options);
}
