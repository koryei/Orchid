/**
 * Zero-dependency TypeScript SDK for the Azure Container Instance Management API
 * (`apisguru-apis-azure.com-containerinstance-containerinstance-2017-12-01-preview-swagger`).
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
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
    operationId: "ContainerGroups_CreateOrUpdate",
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

/** ARM resource envelope shared by Azure Container Instance resources. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location: string;
  readonly tags?: Record<string, string>;
}

/** The properties of the Azure File volume. */
export interface AzureFileVolume {
  readonly readOnly?: boolean;
  readonly shareName: string;
  readonly storageAccountKey?: string;
  readonly storageAccountName: string;
}

/** The port exposed on the container instance. */
export interface ContainerPort {
  readonly port: number;
  readonly protocol?: "TCP" | "UDP";
}

/** The environment variable to set within the container instance. */
export interface EnvironmentVariable {
  readonly name: string;
  readonly value: string;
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

/** The properties of the volume mount. */
export interface VolumeMount {
  readonly mountPath: string;
  readonly name: string;
  readonly readOnly?: boolean;
}

/** The resource requests. */
export interface ResourceRequests {
  readonly cpu: number;
  readonly memoryInGB: number;
}

/** The resource limits. */
export interface ResourceLimits {
  readonly cpu?: number;
  readonly memoryInGB?: number;
}

/** The resource requirements. */
export interface ResourceRequirements {
  readonly limits?: ResourceLimits;
  readonly requests: ResourceRequests;
}

/** The instance view of the container instance. */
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

/** The empty directory volume. */
export interface EmptyDirVolume {
  readonly [key: string]: never;
}

/** Represents a volume populated with the contents of a git repository. */
export interface GitRepoVolume {
  readonly directory?: string;
  readonly repository: string;
  readonly revision?: string;
}

/** Image registry credential. */
export interface ImageRegistryCredential {
  readonly password?: string;
  readonly server: string;
  readonly username: string;
}

/** The port exposed on the container group. */
export interface Port {
  readonly port: number;
  readonly protocol?: "TCP" | "UDP";
}

/** IP address for the container group. */
export interface IpAddress {
  readonly ip?: string;
  readonly ports: readonly Port[];
  readonly type: "Public";
}

/** The secret volume. */
export type SecretVolume = Record<string, string>;

/** The properties of the volume. */
export interface Volume {
  readonly azureFile?: AzureFileVolume;
  readonly emptyDir?: EmptyDirVolume;
  readonly gitRepo?: GitRepoVolume;
  readonly name: string;
  readonly secret?: SecretVolume;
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
  readonly osType: "Windows" | "Linux";
  readonly provisioningState?: string;
  readonly restartPolicy?: "Always" | "OnFailure" | "Never";
  readonly volumes?: readonly Volume[];
}

/** A container group. */
export interface ContainerGroup extends ArmResource {
  readonly properties: ContainerGroupProperties;
}

/** The container group list response. */
export interface ContainerGroupListResult {
  readonly nextLink?: string;
  readonly value?: readonly ContainerGroup[];
}

/** The logs of a container instance. */
export interface Logs {
  readonly content?: string;
}

/** The display information of an operation. */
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
  readonly origin?: "User" | "System";
}

/** The operation list response. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** The name object of the usage resource. */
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
  readonly value?: readonly Usage[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** ARM api-version query value, defaults to `2017-12-01-preview`. */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

/** Options for the container logs retrieval. */
export interface ContainerLogsParams {
  /** Number of lines from the tail of the log. */
  tail?: number;
  subscriptionId?: string;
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
const DEFAULT_API_VERSION = "2017-12-01-preview";
const CONTAINER_GROUPS = "/providers/Microsoft.ContainerInstance/containerGroups";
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

function segment(value: string): string {
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0 || encoded === "." || encoded === "..") {
    throw new Error(`Invalid path segment: ${value}`);
  }
  return encoded;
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
 * const client = new OrchidClient({ subscriptionId: "subid", accessToken: token });
 * const groups = await client.listContainerGroups();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  /** Resolve the subscription id, preferring the per-call override. */
  private subscription(override?: string): string {
    const resolved = override ?? this.subscriptionId;
    if (resolved === undefined || resolved.length === 0) {
      throw new Error("subscriptionId is required");
    }
    return segment(resolved);
  }

  /** `GET /providers/Microsoft.ContainerInstance/operations` — list available operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.ContainerInstance/operations",
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups` */
  async listContainerGroups(subscriptionId?: string, options: RequestOptions = {}): Promise<ContainerGroupListResult> {
    return this.request<ContainerGroupListResult>(
      "GET",
      `/subscriptions/${this.subscription(subscriptionId)}${CONTAINER_GROUPS}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/usages` */
  async listUsage(
    location: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<UsageListResult> {
    return this.request<UsageListResult>(
      "GET",
      `/subscriptions/${this.subscription(subscriptionId)}/providers/Microsoft.ContainerInstance/locations/${segment(
        location
      )}/usages`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups` */
  async listContainerGroupsByResourceGroup(
    resourceGroupName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ContainerGroupListResult> {
    return this.request<ContainerGroupListResult>(
      "GET",
      `/subscriptions/${this.subscription(subscriptionId)}/resourceGroups/${segment(
        resourceGroupName
      )}${CONTAINER_GROUPS}`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../containerGroups/{containerGroupName}` */
  async getContainerGroup(
    resourceGroupName: string,
    containerGroupName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ContainerGroup> {
    return this.request<ContainerGroup>(
      "GET",
      this.groupPath(resourceGroupName, containerGroupName, subscriptionId),
      {},
      undefined,
      options
    );
  }

  /** `PUT .../containerGroups/{containerGroupName}` */
  async createOrUpdateContainerGroup(
    resourceGroupName: string,
    containerGroupName: string,
    body: ContainerGroup,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ContainerGroup> {
    return this.request<ContainerGroup>(
      "PUT",
      this.groupPath(resourceGroupName, containerGroupName, subscriptionId),
      {},
      body,
      options
    );
  }

  /** `DELETE .../containerGroups/{containerGroupName}` */
  async deleteContainerGroup(
    resourceGroupName: string,
    containerGroupName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ContainerGroup | undefined> {
    return this.request<ContainerGroup | undefined>(
      "DELETE",
      this.groupPath(resourceGroupName, containerGroupName, subscriptionId),
      {},
      undefined,
      options
    );
  }

  /** `GET .../containerGroups/{containerGroupName}/containers/{containerName}/logs` */
  async listContainerLogs(
    resourceGroupName: string,
    containerGroupName: string,
    containerName: string,
    params: ContainerLogsParams = {},
    options: RequestOptions = {}
  ): Promise<Logs> {
    return this.request<Logs>(
      "GET",
      `${this.groupPath(resourceGroupName, containerGroupName, params.subscriptionId)}/containers/${segment(
        containerName
      )}/logs`,
      { tail: params.tail },
      undefined,
      options
    );
  }

  private groupPath(resourceGroupName: string, containerGroupName: string, subscriptionId?: string): string {
    return `/subscriptions/${this.subscription(subscriptionId)}/resourceGroups/${segment(
      resourceGroupName
    )}${CONTAINER_GROUPS}/${segment(containerGroupName)}`;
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
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
