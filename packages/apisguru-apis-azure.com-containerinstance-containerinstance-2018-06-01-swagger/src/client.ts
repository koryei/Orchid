/**
 * Zero-dependency TypeScript SDK for the Azure Container Instance management
 * API (`apisguru-apis-azure.com-containerinstance-containerinstance-2018-06-01-swagger`).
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
    operationId: "Container_ExecuteCommand",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/logs",
    operationId: "Container_ListLogs",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/restart",
    operationId: "ContainerGroups_Restart",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/stop",
    operationId: "ContainerGroups_Stop",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Operating system required by the containers in a group. */
export type OperatingSystemTypes = "Windows" | "Linux";

/** Restart policy for all containers within a group. */
export type ContainerGroupRestartPolicy = "Always" | "OnFailure" | "Never";

/** Network protocol of an exposed port. */
export type ContainerNetworkProtocol = "TCP" | "UDP";

/** A port exposed on a container group. */
export interface Port {
  readonly port: number;
  readonly protocol?: ContainerNetworkProtocol;
}

/** A port exposed on a container instance. */
export interface ContainerPort {
  readonly port: number;
  readonly protocol?: ContainerNetworkProtocol;
}

/** IP address of a container group. */
export interface IpAddress {
  readonly type: "Public";
  readonly ports: readonly Port[];
  readonly ip?: string;
  readonly dnsNameLabel?: string;
  readonly fqdn?: string;
}

/** An environment variable set in a container instance. */
export interface EnvironmentVariable {
  readonly name: string;
  readonly value?: string;
  readonly secureValue?: string;
}

/** The CPU and memory requests of a container instance. */
export interface ResourceRequests {
  readonly cpu: number;
  readonly memoryInGB: number;
}

/** The CPU and memory limits of a container instance. */
export interface ResourceLimits {
  readonly cpu?: number;
  readonly memoryInGB?: number;
}

/** The resource requirements of a container instance. */
export interface ResourceRequirements {
  readonly requests: ResourceRequests;
  readonly limits?: ResourceLimits;
}

/** A volume mounted into a container instance. */
export interface VolumeMount {
  readonly name: string;
  readonly mountPath: string;
  readonly readOnly?: boolean;
}

/** The Azure File share backing a volume. */
export interface AzureFileVolume {
  readonly shareName: string;
  readonly storageAccountName: string;
  readonly storageAccountKey?: string;
  readonly readOnly?: boolean;
}

/** A volume populated from a git repository. */
export interface GitRepoVolume {
  readonly repository: string;
  readonly directory?: string;
  readonly revision?: string;
}

/** One volume that containers of a group may mount. */
export interface Volume {
  readonly name: string;
  readonly azureFile?: AzureFileVolume;
  readonly emptyDir?: Record<string, unknown>;
  readonly gitRepo?: GitRepoVolume;
  readonly secret?: Record<string, string>;
}

/** Credentials for a private image registry. */
export interface ImageRegistryCredential {
  readonly server: string;
  readonly username: string;
  readonly password?: string;
}

/** The properties of a container instance. */
export interface ContainerProperties {
  readonly image: string;
  readonly resources: ResourceRequirements;
  readonly command?: readonly string[];
  readonly environmentVariables?: readonly EnvironmentVariable[];
  readonly ports?: readonly ContainerPort[];
  readonly volumeMounts?: readonly VolumeMount[];
}

/** A container instance. */
export interface Container {
  readonly name: string;
  readonly properties: ContainerProperties;
}

/** The properties of a container group. */
export interface ContainerGroupProperties {
  readonly containers: readonly Container[];
  readonly osType: OperatingSystemTypes;
  readonly restartPolicy?: ContainerGroupRestartPolicy;
  readonly ipAddress?: IpAddress;
  readonly imageRegistryCredentials?: readonly ImageRegistryCredential[];
  readonly volumes?: readonly Volume[];
  readonly provisioningState?: string;
}

/** A container group. */
export interface ContainerGroup {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties: ContainerGroupProperties;
}

/** The Azure resource envelope used by the tag-update operation. */
export interface Resource {
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** The container group list response. */
export interface ContainerGroupListResult {
  readonly value?: readonly ContainerGroup[];
  readonly nextLink?: string;
}

/** Display information of an operation. */
export interface OperationDisplay {
  readonly provider?: string;
  readonly resource?: string;
  readonly operation?: string;
  readonly description?: string;
}

/** An operation for the Azure Container Instance service. */
export interface Operation {
  readonly name: string;
  readonly display: OperationDisplay;
  readonly origin?: "User" | "System";
}

/** The operation list response. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** A single usage result. */
export interface Usage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: { readonly value?: string; readonly localizedValue?: string };
  readonly unit?: string;
}

/** The response containing usage data. */
export interface UsageListResult {
  readonly value?: readonly Usage[];
}

/** The container exec request body. */
export interface ContainerExecRequest {
  readonly command?: string;
  readonly terminalSize?: { readonly cols?: number; readonly rows?: number };
}

/** The container exec response. */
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

/** Options accepted by subscription-scoped operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `ContainerGroupUsage_List`. */
export interface ContainerGroupUsageParams {
  subscriptionId: string;
  location: string;
  apiVersion?: string;
}

/** Options accepted by resource-group-scoped list operations. */
export interface ResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by container-group-scoped operations. */
export interface ContainerGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  containerGroupName: string;
  apiVersion?: string;
}

/** Options accepted by container-scoped operations. */
export interface ContainerParams extends ContainerGroupParams {
  containerName: string;
}

/** Options accepted by `Container_ListLogs`. */
export interface ContainerListLogsParams extends ContainerParams {
  tail?: number;
}

/** Options accepted by `ContainerGroups_Update`. */
export interface ContainerGroupsUpdateParams extends ContainerGroupParams {
  resource: Resource;
}

/** Options accepted by `ContainerGroups_CreateOrUpdate`. */
export interface ContainerGroupsCreateOrUpdateParams extends ContainerGroupParams {
  containerGroup: ContainerGroup;
}

/** Options accepted by `Container_ExecuteCommand`. */
export interface ContainerExecuteCommandParams extends ContainerParams {
  request: ContainerExecRequest;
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
const DEFAULT_API_VERSION = "2018-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const OPERATIONS_PATH = "/providers/Microsoft.ContainerInstance/operations";
const GROUPS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups";
const USAGES_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/usages";
const RG_GROUPS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups";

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
 * Typed client for the Azure Container Instance management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const groups = await client.containerGroupsList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersionValue: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersionValue = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** The `api-version` used when a call does not override it. */
  get apiVersion(): string {
    return this.apiVersionValue;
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
      { "api-version": params.apiVersion ?? this.apiVersionValue },
      undefined,
      options
    );
  }

  /** `GET .../containerGroups` — list container groups in a subscription. */
  async containerGroupsList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ContainerGroupListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.ContainerInstance/containerGroups";
    return this.request<ContainerGroupListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersionValue },
      undefined,
      options
    );
  }

  /** `GET .../locations/{location}/usages` — usage for the subscription. */
  async containerGroupUsageList(
    params: ContainerGroupUsageParams,
    options: RequestOptions = {}
  ): Promise<UsageListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/providers/Microsoft.ContainerInstance/locations/${encodeSegment(params.location, "location")}/usages`;
    return this.request<UsageListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersionValue },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../containerGroups` — list by resource group. */
  async containerGroupsListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ContainerGroupListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.ContainerInstance/containerGroups";
    return this.request<ContainerGroupListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersionValue },
      undefined,
      options
    );
  }

  /** `GET .../containerGroups/{containerGroupName}` — get one container group. */
  async containerGroupsGet(
    params: ContainerGroupParams,
    options: RequestOptions = {}
  ): Promise<ContainerGroup> {
    return this.request<ContainerGroup>(
      "GET",
      this.groupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersionValue },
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
      { "api-version": params.apiVersion ?? this.apiVersionValue },
      params.containerGroup,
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
      { "api-version": params.apiVersion ?? this.apiVersionValue },
      params.resource,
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
      { "api-version": params.apiVersion ?? this.apiVersionValue },
      undefined,
      options
    );
  }

  /** `POST .../containerGroups/{containerGroupName}/restart` — restart a container group. */
  async containerGroupsRestart(
    params: ContainerGroupParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.groupPath(params)}/restart`,
      { "api-version": params.apiVersion ?? this.apiVersionValue },
      undefined,
      options
    );
  }

  /** `POST .../containerGroups/{containerGroupName}/stop` — stop a container group. */
  async containerGroupsStop(
    params: ContainerGroupParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.groupPath(params)}/stop`,
      { "api-version": params.apiVersion ?? this.apiVersionValue },
      undefined,
      options
    );
  }

  /** `POST .../containers/{containerName}/exec` — execute a command in a container. */
  async containerExecuteCommand(
    params: ContainerExecuteCommandParams,
    options: RequestOptions = {}
  ): Promise<ContainerExecResponse> {
    return this.request<ContainerExecResponse>(
      "POST",
      `${this.containerPath(params)}/exec`,
      { "api-version": params.apiVersion ?? this.apiVersionValue },
      params.request,
      options
    );
  }

  /** `GET .../containers/{containerName}/logs` — read container logs. */
  async containerListLogs(
    params: ContainerListLogsParams,
    options: RequestOptions = {}
  ): Promise<Logs> {
    return this.request<Logs>(
      "GET",
      `${this.containerPath(params)}/logs`,
      { "api-version": params.apiVersion ?? this.apiVersionValue, tail: params.tail },
      undefined,
      options
    );
  }

  private groupPath(params: ContainerGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.ContainerInstance/containerGroups/${encodeSegment(
        params.containerGroupName,
        "containerGroupName"
      )}`
    );
  }

  private containerPath(params: ContainerParams): string {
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

/** Endpoint manifest keyed by `${METHOD} ${path}` for quick lookups. */
export const ENDPOINT_KEYS: readonly string[] = SDK_ENDPOINTS.map(
  (endpoint) => `${endpoint.method} ${endpoint.path}`
);

/** Path templates grouped by scope, useful for routing. */
export const PATH_TEMPLATES = {
  operations: OPERATIONS_PATH,
  containerGroups: GROUPS_PATH,
  usages: USAGES_PATH,
  resourceGroupContainerGroups: RG_GROUPS_PATH,
} as const;
