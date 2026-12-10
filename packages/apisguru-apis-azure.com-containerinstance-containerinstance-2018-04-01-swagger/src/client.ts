/**
 * Zero-dependency TypeScript SDK for the Azure Container Instance Management
 * client (`apisguru-apis-azure.com-containerinstance-containerinstance-2018-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups";
const GROUP_NAME_PATH = `${GROUP_PATH}/{containerGroupName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/providers/Microsoft.ContainerInstance/operations",
    operationId: "Operations_List",
  },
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
    path: GROUP_PATH,
    operationId: "ContainerGroups_ListByResourceGroup",
  },
  { method: "DELETE", path: GROUP_NAME_PATH, operationId: "ContainerGroups_Delete" },
  { method: "GET", path: GROUP_NAME_PATH, operationId: "ContainerGroups_Get" },
  { method: "PATCH", path: GROUP_NAME_PATH, operationId: "ContainerGroups_Update" },
  { method: "PUT", path: GROUP_NAME_PATH, operationId: "ContainerGroups_CreateOrUpdate" },
  {
    method: "POST",
    path: `${GROUP_NAME_PATH}/containers/{containerName}/exec`,
    operationId: "StartContainer_LaunchExec",
  },
  {
    method: "GET",
    path: `${GROUP_NAME_PATH}/containers/{containerName}/logs`,
    operationId: "ContainerLogs_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The protocol associated with a port. */
export type ContainerNetworkProtocol = "TCP" | "UDP";

/** The operating system required by the containers in a container group. */
export type OperatingSystemTypes = "Windows" | "Linux";

/** Restart policy for all containers within a container group. */
export type ContainerGroupRestartPolicy = "Always" | "OnFailure" | "Never";

/** Specifies if the IP is exposed to the public internet. */
export type ContainerGroupIpAddressType = "Public";

/** The Resource model definition shared by ARM resources. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** The port exposed on a container instance. */
export interface ContainerPort {
  readonly port: number;
  readonly protocol?: ContainerNetworkProtocol;
}

/** The port exposed on a container group. */
export interface Port {
  readonly port: number;
  readonly protocol?: ContainerNetworkProtocol;
}

/** The environment variable to set within the container instance. */
export interface EnvironmentVariable {
  readonly name: string;
  readonly value: string;
}

/** The resource limits of a container instance. */
export interface ResourceLimits {
  readonly cpu?: number;
  readonly memoryInGB?: number;
}

/** The resource requests of a container instance. */
export interface ResourceRequests {
  readonly cpu: number;
  readonly memoryInGB: number;
}

/** The resource requirements of a container instance. */
export interface ResourceRequirements {
  readonly limits?: ResourceLimits;
  readonly requests: ResourceRequests;
}

/** The properties of a volume mount. */
export interface VolumeMount {
  readonly mountPath: string;
  readonly name: string;
  readonly readOnly?: boolean;
}

/** The state of a container instance. */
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
  readonly events?: Event[];
  readonly previousState?: ContainerState;
  readonly restartCount?: number;
}

/** The container instance properties. */
export interface ContainerProperties {
  readonly command?: string[];
  readonly environmentVariables?: EnvironmentVariable[];
  readonly image: string;
  readonly instanceView?: ContainerInstanceView;
  readonly ports?: ContainerPort[];
  readonly resources: ResourceRequirements;
  readonly volumeMounts?: VolumeMount[];
}

/** A container instance. */
export interface Container {
  readonly name: string;
  readonly properties: ContainerProperties;
}

/** Image registry credential. */
export interface ImageRegistryCredential {
  readonly password?: string;
  readonly server: string;
  readonly username: string;
}

/** IP address for the container group. */
export interface IpAddress {
  readonly dnsNameLabel?: string;
  readonly fqdn?: string;
  readonly ip?: string;
  readonly ports: Port[];
  readonly type: ContainerGroupIpAddressType;
}

/** The properties of the Azure File volume. */
export interface AzureFileVolume {
  readonly readOnly?: boolean;
  readonly shareName: string;
  readonly storageAccountKey?: string;
  readonly storageAccountName: string;
}

/** The empty directory volume. */
export type EmptyDirVolume = Record<string, never>;

/** Represents a volume populated from a git repository. */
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

/** The instance view of a container group. */
export interface ContainerGroupInstanceView {
  readonly events?: Event[];
  readonly state?: string;
}

/** The container group properties bag. */
export interface ContainerGroupProperties {
  readonly containers: Container[];
  readonly imageRegistryCredentials?: ImageRegistryCredential[];
  readonly instanceView?: ContainerGroupInstanceView;
  readonly ipAddress?: IpAddress;
  readonly osType: OperatingSystemTypes;
  readonly provisioningState?: string;
  readonly restartPolicy?: ContainerGroupRestartPolicy;
  readonly volumes?: Volume[];
}

/** A container group. */
export interface ContainerGroup extends Resource {
  readonly properties: ContainerGroupProperties;
}

/** The container group list response. */
export interface ContainerGroupListResult {
  readonly nextLink?: string;
  readonly value?: ContainerGroup[];
}

/** The usage name object. */
export interface UsageName {
  readonly localizedValue?: string;
  readonly value?: string;
}

/** A single usage result. */
export interface Usage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: UsageName;
  readonly unit?: string;
}

/** The response containing the usage data. */
export interface UsageListResult {
  readonly value?: Usage[];
}

/** Display information of an operation. */
export interface OperationsDisplayDefinition {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** An operation for Azure Container Instance service. */
export interface Operation {
  readonly display?: OperationsDisplayDefinition;
  readonly name?: string;
  readonly origin?: "User" | "System";
}

/** The operation list response. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: Operation[];
}

/** The start container exec request. */
export interface ContainerExecRequest {
  readonly command?: string;
  readonly terminalSize?: { readonly column?: number; readonly row?: number };
}

/** The information for the container exec command. */
export interface ContainerExecResponse {
  readonly password?: string;
  readonly webSocketUri?: string;
}

/** The logs of a container instance. */
export interface Logs {
  readonly content?: string;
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

/** Options accepted by subscription-scoped list operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `ContainerGroupUsage_List`. */
export interface UsageListParams extends SubscriptionParams {
  location: string;
}

/** Options accepted by resource-group-scoped list operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options accepted by per-container-group operations. */
export interface ContainerGroupParams extends ResourceGroupParams {
  containerGroupName: string;
}

/** Options accepted by `StartContainer_LaunchExec`. */
export interface LaunchExecParams extends ContainerGroupParams {
  containerName: string;
  body: ContainerExecRequest;
}

/** Options accepted by `ContainerLogs_List`. */
export interface ContainerLogsParams extends ContainerGroupParams {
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
const DEFAULT_API_VERSION = "2018-04-01";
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

/**
 * Typed client for the Azure Container Instance Management API.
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
      "/providers/Microsoft.ContainerInstance/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/.../containerGroups` — list all groups. */
  async containerGroupsList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ContainerGroupListResult> {
    return this.request<ContainerGroupListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.ContainerInstance/containerGroups",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/.../locations/{location}/usages` — usage. */
  async containerGroupUsageList(
    params: UsageListParams,
    options: RequestOptions = {}
  ): Promise<UsageListResult> {
    return this.request<UsageListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        `/providers/Microsoft.ContainerInstance/locations/${encodeSegment(params.location, "location")}` +
        "/usages",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/.../containerGroups` — list by RG. */
  async containerGroupsListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ContainerGroupListResult> {
    return this.request<ContainerGroupListResult>(
      "GET",
      this.groupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../containerGroups/{containerGroupName}` — get a container group. */
  async containerGroupsGet(
    params: ContainerGroupParams,
    options: RequestOptions = {}
  ): Promise<ContainerGroup> {
    return this.request<ContainerGroup>(
      "GET",
      this.groupNamePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../containerGroups/{containerGroupName}` — create or update a container group. */
  async containerGroupsCreateOrUpdate(
    params: ContainerGroupParams & { body: ContainerGroup },
    options: RequestOptions = {}
  ): Promise<ContainerGroup> {
    return this.request<ContainerGroup>(
      "PUT",
      this.groupNamePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH .../containerGroups/{containerGroupName}` — update container group tags. */
  async containerGroupsUpdate(
    params: ContainerGroupParams & { body: Resource },
    options: RequestOptions = {}
  ): Promise<ContainerGroup> {
    return this.request<ContainerGroup>(
      "PATCH",
      this.groupNamePath(params),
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
      this.groupNamePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../containers/{containerName}/exec` — start an exec command. */
  async startContainerLaunchExec(
    params: LaunchExecParams,
    options: RequestOptions = {}
  ): Promise<ContainerExecResponse> {
    return this.request<ContainerExecResponse>(
      "POST",
      `${this.groupNamePath(params)}/containers/${encodeSegment(params.containerName, "containerName")}/exec`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../containers/{containerName}/logs` — get the container logs. */
  async containerLogsList(
    params: ContainerLogsParams,
    options: RequestOptions = {}
  ): Promise<Logs> {
    return this.request<Logs>(
      "GET",
      `${this.groupNamePath(params)}/containers/${encodeSegment(params.containerName, "containerName")}/logs`,
      { "api-version": params.apiVersion ?? this.apiVersion, tail: params.tail },
      undefined,
      options
    );
  }

  private groupPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.ContainerInstance/containerGroups"
    );
  }

  private groupNamePath(params: ContainerGroupParams): string {
    return `${this.groupPath(params)}/${encodeSegment(params.containerGroupName, "containerGroupName")}`;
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
