/**
 * Zero-dependency TypeScript SDK for the Azure Container Instances management
 * API (`apisguru-apis-azure.com-containerinstance-containerinstance-2018-02-01-preview-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.ContainerInstance/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups",
    operationId: "ContainerGroups_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/usages",
    operationId: "ContainerGroupUsage_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups",
    operationId: "ContainerGroups_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
    operationId: "ContainerGroups_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
    operationId: "ContainerGroups_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
    operationId: "ContainerGroups_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
    operationId: "ContainerGroups_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/exec",
    operationId: "StartContainer_LaunchExec",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/logs",
    operationId: "ContainerLogs_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The Resource model definition shared by ARM resources. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** The operating system required by the containers in a container group. */
export type OperatingSystemTypes = "Windows" | "Linux";

/** Restart policy applied to every container within the container group. */
export type ContainerGroupRestartPolicy = "Always" | "OnFailure" | "Never";

/** Network protocol of an exposed container or container group port. */
export type ContainerNetworkProtocol = "TCP" | "UDP";

/** IP address type of the container group. */
export type ContainerGroupIpAddressType = "Public";

/** Intended executor of an operation. */
export type ContainerInstanceOperationsOrigin = "User" | "System";

/** The port exposed on the container instance. */
export interface ContainerPort {
  readonly port: number;
  readonly protocol?: ContainerNetworkProtocol;
}

/** The port exposed on the container group. */
export interface Port {
  readonly port: number;
  readonly protocol?: ContainerNetworkProtocol;
}

/** The environment variable to set within the container instance. */
export interface EnvironmentVariable {
  readonly name: string;
  readonly value: string;
}

/** The CPU and memory limits of a container instance. */
export interface ResourceLimits {
  readonly cpu?: number;
  readonly memoryInGB?: number;
}

/** The CPU and memory requests of a container instance. */
export interface ResourceRequests {
  readonly cpu: number;
  readonly memoryInGB: number;
}

/** The resource requirements of a container instance. */
export interface ResourceRequirements {
  readonly limits?: ResourceLimits;
  readonly requests: ResourceRequests;
}

/** The volume mount available to a container instance. */
export interface VolumeMount {
  readonly mountPath: string;
  readonly name: string;
  readonly readOnly?: boolean;
}

/** The Azure File share mounted as a volume. */
export interface AzureFileVolume {
  readonly readOnly?: boolean;
  readonly shareName: string;
  readonly storageAccountKey?: string;
  readonly storageAccountName: string;
}

/** The empty directory volume. */
export type EmptyDirVolume = Record<string, never>;

/** A volume populated with the contents of a git repository. */
export interface GitRepoVolume {
  readonly directory?: string;
  readonly repository: string;
  readonly revision?: string;
}

/** The secret volume. */
export type SecretVolume = Record<string, string>;

/** The properties of a volume. */
export interface Volume {
  readonly azureFile?: AzureFileVolume;
  readonly emptyDir?: EmptyDirVolume;
  readonly gitRepo?: GitRepoVolume;
  readonly name: string;
  readonly secret?: SecretVolume;
}

/** Image registry credential used to pull private images. */
export interface ImageRegistryCredential {
  readonly password?: string;
  readonly server: string;
  readonly username: string;
}

/** The container instance state. */
export interface ContainerState {
  readonly detailStatus?: string;
  readonly exitCode?: number;
  readonly finishTime?: string;
  readonly startTime?: string;
  readonly state?: string;
}

/** A container group or container instance event. */
export interface Event {
  readonly count?: number;
  readonly firstTimestamp?: string;
  readonly lastTimestamp?: string;
  readonly message?: string;
  readonly name?: string;
  readonly type?: string;
}

/** The instance view of a container instance. */
export interface ContainerInstanceView {
  readonly currentState?: ContainerState;
  readonly events?: readonly Event[];
  readonly previousState?: ContainerState;
  readonly restartCount?: number;
}

/** The container instance properties. */
export interface ContainerProperties {
  readonly command?: readonly string[];
  readonly environmentVariables?: readonly EnvironmentVariable[];
  readonly image: string;
  readonly instanceView?: ContainerInstanceView;
  readonly ports?: readonly ContainerPort[];
  readonly resources: ResourceRequirements;
  readonly volumeMounts?: readonly VolumeMount[];
}

/** A container instance. */
export interface Container {
  readonly name: string;
  readonly properties: ContainerProperties;
}

/** IP address assigned to the container group. */
export interface IpAddress {
  readonly dnsNameLabel?: string;
  readonly fqdn?: string;
  readonly ip?: string;
  readonly ports: readonly Port[];
  readonly type: ContainerGroupIpAddressType;
}

/** The instance view of the container group. */
export interface ContainerGroupInstanceView {
  readonly events?: readonly Event[];
  readonly state?: string;
}

/** The container group properties. */
export interface ContainerGroupProperties {
  readonly containers: readonly Container[];
  readonly imageRegistryCredentials?: readonly ImageRegistryCredential[];
  readonly instanceView?: ContainerGroupInstanceView;
  readonly ipAddress?: IpAddress;
  readonly osType: OperatingSystemTypes;
  readonly provisioningState?: string;
  readonly restartPolicy?: ContainerGroupRestartPolicy;
  readonly volumes?: readonly Volume[];
}

/** A container group. */
export interface ContainerGroup extends Resource {
  readonly properties: ContainerGroupProperties;
}

/** The container group list response. */
export interface ContainerGroupListResult {
  readonly nextLink?: string;
  readonly value?: readonly ContainerGroup[];
}

/** A single usage result. */
export interface Usage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: { readonly localizedValue?: string; readonly value?: string };
  readonly unit?: string;
}

/** The response containing the usage data. */
export interface UsageListResult {
  readonly value?: readonly Usage[];
}

/** Display information of an operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** An operation for the Azure Container Instance service. */
export interface Operation {
  readonly display: OperationDisplay;
  readonly name: string;
  readonly origin?: ContainerInstanceOperationsOrigin;
}

/** The operation list response. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** The logs of a container instance. */
export interface Logs {
  readonly content?: string;
}

/** Terminal size of an exec session. */
export interface ContainerExecTerminalSize {
  readonly cols?: number;
  readonly rows?: number;
}

/** The start container exec request. */
export interface ContainerExecRequest {
  readonly command?: string;
  readonly terminalSize?: ContainerExecTerminalSize;
}

/** The information for the container exec command. */
export interface ContainerExecResponse {
  readonly password?: string;
  readonly webSocketUri?: string;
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

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Options accepted by `ContainerGroups_List`. */
export interface ContainerGroupsListParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `ContainerGroupUsage_List`. */
export interface ContainerGroupUsageListParams {
  subscriptionId: string;
  location: string;
  apiVersion?: string;
}

/** Options accepted by `ContainerGroups_ListByResourceGroup`. */
export interface ContainerGroupsListByResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by the single container group operations. */
export interface ContainerGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  containerGroupName: string;
  apiVersion?: string;
}

/** Options accepted by `ContainerGroups_Update`. */
export interface ContainerGroupsUpdateParams extends ContainerGroupParams {
  body: Resource;
}

/** Options accepted by `ContainerGroups_CreateOrUpdate`. */
export interface ContainerGroupsCreateOrUpdateParams extends ContainerGroupParams {
  body: ContainerGroup;
}

/** Options accepted by `StartContainer_LaunchExec`. */
export interface StartContainerLaunchExecParams extends ContainerGroupParams {
  containerName: string;
  body: ContainerExecRequest;
}

/** Options accepted by `ContainerLogs_List`. */
export interface ContainerLogsListParams extends ContainerGroupParams {
  containerName: string;
  tail?: number;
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
const DEFAULT_API_VERSION = "2018-02-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const OPERATIONS_PATH = "/providers/Microsoft.ContainerInstance/operations";
const SUBSCRIPTIONS_PATH = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUPS_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";
const CONTAINER_GROUPS_PATH = `${RESOURCE_GROUPS_PATH}/providers/Microsoft.ContainerInstance/containerGroups`;
const CONTAINER_GROUP_PATH = `${CONTAINER_GROUPS_PATH}/{containerGroupName}`;
const CONTAINER_PATH = `${CONTAINER_GROUP_PATH}/containers/{containerName}`;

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

/**
 * Typed client for the Azure Container Instances management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const groups = await client.containerGroupsList({ subscriptionId: "sub" });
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

  /** `GET /providers/Microsoft.ContainerInstance/operations` — list ACI operations. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      OPERATIONS_PATH,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../containerGroups` — list every container group in the subscription. */
  async containerGroupsList(
    params: ContainerGroupsListParams,
    options: RequestOptions = {}
  ): Promise<ContainerGroupListResult> {
    return this.request<ContainerGroupListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.ContainerInstance/containerGroups`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../locations/{location}/usages` — usage for a subscription in a location. */
  async containerGroupUsageList(
    params: ContainerGroupUsageListParams,
    options: RequestOptions = {}
  ): Promise<UsageListResult> {
    return this.request<UsageListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        `/providers/Microsoft.ContainerInstance/locations/${encodeSegment(params.location, "location")}/usages`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../containerGroups` — list within a group. */
  async containerGroupsListByResourceGroup(
    params: ContainerGroupsListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ContainerGroupListResult> {
    return this.request<ContainerGroupListResult>(
      "GET",
      `${this.groupCollectionPath(params)}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../containerGroups/{containerGroupName}` — fetch one container group. */
  async containerGroupsGet(
    params: ContainerGroupParams,
    options: RequestOptions = {}
  ): Promise<ContainerGroup> {
    return this.request<ContainerGroup>(
      "GET",
      this.groupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../containerGroups/{containerGroupName}` — create or update a container group. */
  async containerGroupsCreateOrUpdate(
    params: ContainerGroupsCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<ContainerGroup> {
    return this.request<ContainerGroup>(
      "PUT",
      this.groupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH .../containerGroups/{containerGroupName}` — update container group tags. */
  async containerGroupsUpdate(
    params: ContainerGroupsUpdateParams,
    options: RequestOptions = {}
  ): Promise<ContainerGroup> {
    return this.request<ContainerGroup>(
      "PATCH",
      this.groupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../containerGroups/{containerGroupName}` — delete a container group. */
  async containerGroupsDelete(
    params: ContainerGroupParams,
    options: RequestOptions = {}
  ): Promise<ContainerGroup | undefined> {
    return this.request<ContainerGroup | undefined>(
      "DELETE",
      this.groupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../containers/{containerName}/exec` — start an exec session. */
  async startContainerLaunchExec(
    params: StartContainerLaunchExecParams,
    options: RequestOptions = {}
  ): Promise<ContainerExecResponse> {
    return this.request<ContainerExecResponse>(
      "POST",
      `${this.containerPath(params)}/exec`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../containers/{containerName}/logs` — fetch container logs. */
  async containerLogsList(
    params: ContainerLogsListParams,
    options: RequestOptions = {}
  ): Promise<Logs> {
    return this.request<Logs>(
      "GET",
      `${this.containerPath(params)}/logs`,
      { "api-version": params.apiVersion ?? this.apiVersion, tail: params.tail },
      undefined,
      options
    );
  }

  private groupCollectionPath(params: ContainerGroupsListByResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.ContainerInstance/containerGroups"
    );
  }

  private groupPath(params: ContainerGroupParams): string {
    return `${this.groupCollectionPath(params)}/${encodeSegment(params.containerGroupName, "containerGroupName")}`;
  }

  private containerPath(params: ContainerGroupParams & { containerName: string }): string {
    return `${this.groupPath(params)}/containers/${encodeSegment(params.containerName, "containerName")}`;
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

/** Fully substituted path for a documented endpoint template. */
export function resolvePath(
  template: string,
  params: Record<string, string | number | undefined>
): string {
  return template.replace(/\{([^}]+)\}/g, (match, key: string) => {
    const value = params[key];
    return value === undefined ? match : encodeSegment(String(value), key);
  });
}

/** Endpoint templates this SDK implements, keyed by operation id. */
export const ENDPOINT_TEMPLATES: Readonly<Record<string, string>> = {
  Operations_List: OPERATIONS_PATH,
  ContainerGroups_List: `${SUBSCRIPTIONS_PATH}/providers/Microsoft.ContainerInstance/containerGroups`,
  ContainerGroupUsage_List: `${SUBSCRIPTIONS_PATH}/providers/Microsoft.ContainerInstance/locations/{location}/usages`,
  ContainerGroups_ListByResourceGroup: CONTAINER_GROUPS_PATH,
  ContainerGroups_Delete: CONTAINER_GROUP_PATH,
  ContainerGroups_Get: CONTAINER_GROUP_PATH,
  ContainerGroups_Update: CONTAINER_GROUP_PATH,
  ContainerGroups_CreateOrUpdate: CONTAINER_GROUP_PATH,
  StartContainer_LaunchExec: `${CONTAINER_PATH}/exec`,
  ContainerLogs_List: `${CONTAINER_PATH}/logs`,
};
