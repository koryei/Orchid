/**
 * Zero-dependency TypeScript SDK for the Azure Container Instances management
 * API (`Microsoft.ContainerInstance`, version `2017-10-01-preview`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const GROUPS_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups";
const GROUP_PATH = `${GROUPS_PATH}/{containerGroupName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.ContainerInstance/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups",
    operationId: "ContainerGroups_List",
  },
  { method: "GET", path: GROUPS_PATH, operationId: "ContainerGroups_ListByResourceGroup" },
  { method: "DELETE", path: GROUP_PATH, operationId: "ContainerGroups_Delete" },
  { method: "GET", path: GROUP_PATH, operationId: "ContainerGroups_Get" },
  { method: "PUT", path: GROUP_PATH, operationId: "ContainerGroups_CreateOrUpdate" },
  { method: "GET", path: `${GROUP_PATH}/containers/{containerName}/logs`, operationId: "ContainerLogs_List" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The protocol associated with a port. */
export type ContainerNetworkProtocol = "TCP" | "UDP";

/** The operating system type required by the containers in a group. */
export type OperatingSystemTypes = "Windows" | "Linux";

/** Restart policy for all containers within a container group. */
export type ContainerGroupRestartPolicy = "Always" | "OnFailure" | "Never";

/** Specifies if the IP is exposed to the public internet. */
export type ContainerGroupIpAddressType = "Public";

/** The intended executor of an operation. */
export type ContainerInstanceOperationsOrigin = "User" | "System";

/** The properties of the Azure File volume. */
export interface AzureFileVolume {
  readonly readOnly?: boolean;
  readonly shareName: string;
  readonly storageAccountKey?: string;
  readonly storageAccountName: string;
}

/** The empty directory volume. */
export interface EmptyDirVolume {
  readonly [key: string]: never;
}

/** The environment variable to set within the container instance. */
export interface EnvironmentVariable {
  readonly name: string;
  readonly value: string;
}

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

/** The resource limits. */
export interface ResourceLimits {
  readonly cpu?: number;
  readonly memoryInGB?: number;
}

/** The resource requests. */
export interface ResourceRequests {
  readonly cpu: number;
  readonly memoryInGB: number;
}

/** The resource requirements. */
export interface ResourceRequirements {
  readonly limits?: ResourceLimits;
  readonly requests: ResourceRequests;
}

/** The properties of the volume mount. */
export interface VolumeMount {
  readonly mountPath: string;
  readonly name: string;
  readonly readOnly?: boolean;
}

/** The properties of the volume. */
export interface Volume {
  readonly azureFile?: AzureFileVolume;
  readonly emptyDir?: EmptyDirVolume;
  readonly name: string;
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

/** The container instance state. */
export interface ContainerState {
  readonly detailStatus?: string;
  readonly exitCode?: number;
  readonly finishTime?: string;
  readonly startTime?: string;
  readonly state?: string;
}

/** The instance view of the container instance. Only valid in response. */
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

/** Image registry credential. */
export interface ImageRegistryCredential {
  readonly password?: string;
  readonly server: string;
  readonly username: string;
}

/** IP address for the container group. */
export interface IpAddress {
  readonly ip?: string;
  readonly ports: readonly Port[];
  readonly type: ContainerGroupIpAddressType;
}

/** The instance view of the container group. Only valid in response. */
export interface ContainerGroupInstanceView {
  readonly events?: readonly Event[];
  readonly state?: string;
}

/** The Resource model definition. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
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

/** The container group list response that contains the container group properties. */
export interface ContainerGroupListResult {
  readonly nextLink?: string;
  readonly value?: readonly ContainerGroup[];
}

/** The display information of an operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** An operation for Azure Container Instance service. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: ContainerInstanceOperationsOrigin;
}

/** The operation list response that contains all operations for Azure Container Instance service. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
}

/** The logs. */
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

/** Options accepted by resource-group-scoped list operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options accepted by the single container-group operations. */
export interface ContainerGroupParams extends ResourceGroupParams {
  containerGroupName: string;
}

/** Options accepted by `ContainerGroups_CreateOrUpdate`. */
export interface ContainerGroupCreateOrUpdateParams extends ContainerGroupParams {
  containerGroup: ContainerGroup;
}

/** Options accepted by `ContainerLogs_List`. */
export interface ContainerLogsListParams extends ContainerGroupParams {
  containerName: string;
  /** Number of lines from the tail of the log; all logs (up to 4 MB) when omitted. */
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
const DEFAULT_API_VERSION = "2017-10-01-preview";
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
  async operationsList(params: OperationsListParams = {}, options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.ContainerInstance/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/.../containerGroups` — list groups in a subscription. */
  async containerGroupsList(params: SubscriptionParams, options: RequestOptions = {}): Promise<ContainerGroupListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.ContainerInstance/containerGroups`;
    return this.request<ContainerGroupListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/.../containerGroups` — list groups in a resource group. */
  async containerGroupsListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ContainerGroupListResult> {
    return this.request<ContainerGroupListResult>(
      "GET",
      this.groupsPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../containerGroups/{containerGroupName}` — get one container group. */
  async containerGroupsGet(params: ContainerGroupParams, options: RequestOptions = {}): Promise<ContainerGroup> {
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
    params: ContainerGroupCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<ContainerGroup> {
    return this.request<ContainerGroup>(
      "PUT",
      this.groupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.containerGroup,
      options
    );
  }

  /** `DELETE .../containerGroups/{containerGroupName}` — delete a container group (204 yields `undefined`). */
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

  /** `GET .../containerGroups/{containerGroupName}/containers/{containerName}/logs` — container logs. */
  async containerLogsList(params: ContainerLogsListParams, options: RequestOptions = {}): Promise<Logs> {
    const path = `${this.groupPath(params)}/containers/${encodeSegment(params.containerName, "containerName")}/logs`;
    return this.request<Logs>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion, tail: params.tail },
      undefined,
      options
    );
  }

  private groupsPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.ContainerInstance/containerGroups"
    );
  }

  private groupPath(params: ContainerGroupParams): string {
    return `${this.groupsPath(params)}/${encodeSegment(params.containerGroupName, "containerGroupName")}`;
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
