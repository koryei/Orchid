/**
 * Zero-dependency TypeScript SDK for the SAP HANA on Azure Management API
 * (`apisguru-apis-azure.com-hanaonazure-2017-11-03-preview-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.HanaOnAzure/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.HanaOnAzure/hanaInstances",
    operationId: "HanaInstances_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.HanaOnAzure/sapMonitors",
    operationId: "SapMonitors_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/hanaInstances",
    operationId: "HanaInstances_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/hanaInstances/{hanaInstanceName}",
    operationId: "HanaInstances_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/hanaInstances/{hanaInstanceName}",
    operationId: "HanaInstances_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/hanaInstances/{hanaInstanceName}",
    operationId: "HanaInstances_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/hanaInstances/{hanaInstanceName}",
    operationId: "HanaInstances_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/hanaInstances/{hanaInstanceName}/restart",
    operationId: "HanaInstances_Restart",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/hanaInstances/{hanaInstanceName}/shutdown",
    operationId: "HanaInstances_Shutdown",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/hanaInstances/{hanaInstanceName}/start",
    operationId: "HanaInstances_Start",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/sapMonitors/{sapMonitorName}",
    operationId: "SapMonitors_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/sapMonitors/{sapMonitorName}",
    operationId: "SapMonitors_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/sapMonitors/{sapMonitorName}",
    operationId: "SapMonitors_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/sapMonitors/{sapMonitorName}",
    operationId: "SapMonitors_Create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path template parameters keyed by the placeholder name. */
export type PathParams = Record<string, string>;

/** Specifies the hardware settings for the HANA instance. */
export interface HardwareProfile {
  readonly hanaInstanceSize?: string;
  readonly hardwareType?: string;
}

/** Specifies the IP address of a network interface. */
export interface IpAddress {
  readonly ipAddress?: string;
}

/** Specifies the network settings for the HANA instance disks. */
export interface NetworkProfile {
  readonly circuitId?: string;
  readonly networkInterfaces?: readonly IpAddress[];
}

/** Specifies the disk information for the HANA instance. */
export interface Disk {
  readonly diskSizeGB?: number;
  readonly lun?: number;
  readonly name?: string;
}

/** Specifies the storage settings for the HANA instance disks. */
export interface StorageProfile {
  readonly nfsIpAddress?: string;
  readonly osDisks?: readonly Disk[];
}

/** Specifies the operating system settings for the HANA instance. */
export interface OSProfile {
  readonly computerName?: string;
  readonly osType?: string;
  readonly sshPublicKey?: string;
  readonly version?: string;
}

/** Describes the properties of a HANA instance. */
export interface HanaInstanceProperties {
  readonly hanaInstanceId?: string;
  readonly hardwareProfile?: HardwareProfile;
  readonly hwRevision?: string;
  readonly networkProfile?: NetworkProfile;
  readonly osProfile?: OSProfile;
  readonly partnerNodeId?: string;
  readonly powerState?: string;
  readonly provisioningState?: string;
  readonly proximityPlacementGroup?: string;
  readonly storageProfile?: StorageProfile;
}

/** HANA instance info on Azure (ARM properties and HANA properties). */
export interface HanaInstance {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: HanaInstanceProperties;
}

/** The response from the List HANA Instances operation. */
export interface HanaInstancesListResult {
  readonly nextLink?: string;
  readonly value?: readonly HanaInstance[];
}

/** Detailed HANA operation information. */
export interface Display {
  readonly description?: string;
  readonly operation?: string;
  readonly origin?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** HANA operation information. */
export interface Operation {
  readonly display?: Display;
  readonly name?: string;
}

/** List of HANA operations. */
export interface OperationList {
  readonly value?: readonly Operation[];
}

/** Describes the properties of a SAP monitor. */
export interface SapMonitorProperties {
  readonly enableCustomerAnalytics?: boolean;
  readonly hanaDbCredentialsMsiId?: string;
  readonly hanaDbName?: string;
  readonly hanaDbPassword?: string;
  readonly hanaDbPasswordKeyVaultUrl?: string;
  readonly hanaDbSqlPort?: number;
  readonly hanaDbUsername?: string;
  readonly hanaHostname?: string;
  readonly hanaSubnet?: string;
  readonly keyVaultId?: string;
  readonly logAnalyticsWorkspaceArmId?: string;
  readonly logAnalyticsWorkspaceId?: string;
  readonly logAnalyticsWorkspaceSharedKey?: string;
  readonly managedResourceGroupName?: string;
  readonly provisioningState?: string;
}

/** SAP monitor info on Azure (ARM properties and SAP monitor properties). */
export interface SapMonitor {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: SapMonitorProperties;
}

/** The response from the List SAP monitors operation. */
export interface SapMonitorListResult {
  readonly nextLink?: string;
  readonly value?: readonly SapMonitor[];
}

/** Tags field of a HANA instance or SAP monitor. */
export interface Tags {
  readonly tags?: Record<string, string>;
}

/** Describes the format of an error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Outcome of a long-running Azure operation (202 Accepted). */
export interface OperationStatus {
  readonly status: number;
  readonly body: unknown;
  readonly pollUrl: string | null;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure API version sent as the `api-version` query parameter. */
  apiVersion?: string;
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

interface RawResponse {
  readonly status: number;
  readonly headers: Headers;
  readonly body: unknown;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const API_VERSION = "2017-11-03-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

/**
 * Typed client for the SAP HANA on Azure Management API.
 *
 * @example
 * const client = new OrchidClient();
 * const instances = await client.hanaInstancesList("00000000-0000-0000-0000-000000000000");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a path template, filling `{placeholders}` safely. */
  buildUrl(template: string, pathParams: PathParams = {}, query: Record<string, QueryValue> = {}): URL {
    const resolved = template.replace(/\{(\w+)\}/g, (_match: string, key: string): string => {
      const value = Object.prototype.hasOwnProperty.call(pathParams, key) ? pathParams[key] : undefined;
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${this.baseUrl}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `Operations_List` — GET /providers/Microsoft.HanaOnAzure/operations */
  operationsList(options: RequestOptions = {}): Promise<OperationList> {
    return this.resource<OperationList>(
      "GET",
      "/providers/Microsoft.HanaOnAzure/operations",
      {},
      {},
      undefined,
      options
    );
  }

  /** `HanaInstances_List` — list every HANA instance in a subscription. */
  hanaInstancesList(subscriptionId: string, options: RequestOptions = {}): Promise<HanaInstancesListResult> {
    return this.resource<HanaInstancesListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.HanaOnAzure/hanaInstances",
      { subscriptionId },
      {},
      undefined,
      options
    );
  }

  /** `SapMonitors_List` — list every SAP monitor in a subscription. */
  sapMonitorsList(subscriptionId: string, options: RequestOptions = {}): Promise<SapMonitorListResult> {
    return this.resource<SapMonitorListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.HanaOnAzure/sapMonitors",
      { subscriptionId },
      {},
      undefined,
      options
    );
  }

  /** `HanaInstances_ListByResourceGroup` — list HANA instances of one resource group. */
  hanaInstancesListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<HanaInstancesListResult> {
    return this.resource<HanaInstancesListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/hanaInstances",
      { subscriptionId, resourceGroupName },
      {},
      undefined,
      options
    );
  }

  /** `HanaInstances_Delete` — deletes a HANA instance (long running). */
  hanaInstancesDelete(
    subscriptionId: string,
    resourceGroupName: string,
    hanaInstanceName: string,
    options: RequestOptions = {}
  ): Promise<OperationStatus> {
    return this.operation(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/hanaInstances/{hanaInstanceName}",
      { subscriptionId, resourceGroupName, hanaInstanceName },
      undefined,
      options
    );
  }

  /** `HanaInstances_Get` — properties of one HANA instance. */
  hanaInstancesGet(
    subscriptionId: string,
    resourceGroupName: string,
    hanaInstanceName: string,
    options: RequestOptions = {}
  ): Promise<HanaInstance> {
    return this.resource<HanaInstance>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/hanaInstances/{hanaInstanceName}",
      { subscriptionId, resourceGroupName, hanaInstanceName },
      {},
      undefined,
      options
    );
  }

  /** `HanaInstances_Update` — patches the tags field of a HANA instance. */
  hanaInstancesUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    hanaInstanceName: string,
    body: Tags,
    options: RequestOptions = {}
  ): Promise<HanaInstance> {
    return this.resource<HanaInstance>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/hanaInstances/{hanaInstanceName}",
      { subscriptionId, resourceGroupName, hanaInstanceName },
      {},
      body,
      options
    );
  }

  /** `HanaInstances_Create` — creates a HANA instance (long running). */
  hanaInstancesCreate(
    subscriptionId: string,
    resourceGroupName: string,
    hanaInstanceName: string,
    body: HanaInstance,
    options: RequestOptions = {}
  ): Promise<HanaInstance> {
    return this.resource<HanaInstance>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/hanaInstances/{hanaInstanceName}",
      { subscriptionId, resourceGroupName, hanaInstanceName },
      {},
      body,
      options
    );
  }

  /** `HanaInstances_Restart` — restarts a HANA instance (long running). */
  hanaInstancesRestart(
    subscriptionId: string,
    resourceGroupName: string,
    hanaInstanceName: string,
    options: RequestOptions = {}
  ): Promise<OperationStatus> {
    return this.operation(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/hanaInstances/{hanaInstanceName}/restart",
      { subscriptionId, resourceGroupName, hanaInstanceName },
      undefined,
      options
    );
  }

  /** `HanaInstances_Shutdown` — shuts down a HANA instance (long running). */
  hanaInstancesShutdown(
    subscriptionId: string,
    resourceGroupName: string,
    hanaInstanceName: string,
    options: RequestOptions = {}
  ): Promise<OperationStatus> {
    return this.operation(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/hanaInstances/{hanaInstanceName}/shutdown",
      { subscriptionId, resourceGroupName, hanaInstanceName },
      undefined,
      options
    );
  }

  /** `HanaInstances_Start` — starts a HANA instance (long running). */
  hanaInstancesStart(
    subscriptionId: string,
    resourceGroupName: string,
    hanaInstanceName: string,
    options: RequestOptions = {}
  ): Promise<OperationStatus> {
    return this.operation(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/hanaInstances/{hanaInstanceName}/start",
      { subscriptionId, resourceGroupName, hanaInstanceName },
      undefined,
      options
    );
  }

  /** `SapMonitors_Delete` — deletes a SAP monitor (long running). */
  sapMonitorsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    sapMonitorName: string,
    options: RequestOptions = {}
  ): Promise<OperationStatus> {
    return this.operation(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/sapMonitors/{sapMonitorName}",
      { subscriptionId, resourceGroupName, sapMonitorName },
      undefined,
      options
    );
  }

  /** `SapMonitors_Get` — properties of one SAP monitor. */
  sapMonitorsGet(
    subscriptionId: string,
    resourceGroupName: string,
    sapMonitorName: string,
    options: RequestOptions = {}
  ): Promise<SapMonitor> {
    return this.resource<SapMonitor>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/sapMonitors/{sapMonitorName}",
      { subscriptionId, resourceGroupName, sapMonitorName },
      {},
      undefined,
      options
    );
  }

  /** `SapMonitors_Update` — patches the tags field of a SAP monitor. */
  sapMonitorsUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    sapMonitorName: string,
    body: Tags,
    options: RequestOptions = {}
  ): Promise<SapMonitor> {
    return this.resource<SapMonitor>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/sapMonitors/{sapMonitorName}",
      { subscriptionId, resourceGroupName, sapMonitorName },
      {},
      body,
      options
    );
  }

  /** `SapMonitors_Create` — creates a SAP monitor (long running). */
  sapMonitorsCreate(
    subscriptionId: string,
    resourceGroupName: string,
    sapMonitorName: string,
    body: SapMonitor,
    options: RequestOptions = {}
  ): Promise<SapMonitor> {
    return this.resource<SapMonitor>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HanaOnAzure/sapMonitors/{sapMonitorName}",
      { subscriptionId, resourceGroupName, sapMonitorName },
      {},
      body,
      options
    );
  }

  private async resource<T>(
    method: string,
    template: string,
    pathParams: PathParams,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, template, pathParams, query, body, options);
    return response.body as T;
  }

  private async operation(
    method: string,
    template: string,
    pathParams: PathParams,
    body: unknown,
    options: RequestOptions
  ): Promise<OperationStatus> {
    const response = await this.send(method, template, pathParams, {}, body, options);
    return {
      status: response.status,
      body: response.body,
      pollUrl: response.headers.get("Azure-AsyncOperation") ?? response.headers.get("Location"),
    };
  }

  private async send(
    method: string,
    template: string,
    pathParams: PathParams,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<RawResponse> {
    const url = this.buildUrl(template, pathParams, { "api-version": this.apiVersion, ...query });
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, body: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${template}`);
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
