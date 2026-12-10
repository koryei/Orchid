/**
 * Zero-dependency TypeScript SDK for the Azure Container Instance API
 * (`apisguru-apis-azure.com-containerinstance-containerinstance-2018-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the ContainerInstance OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.ContainerInstance/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups",
    operationId: "ContainerGroups_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/cachedImages",
    operationId: "ListCachedImages",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/capabilities",
    operationId: "ListCapabilities",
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/start",
    operationId: "ContainerGroups_Start",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/stop",
    operationId: "ContainerGroups_Stop",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/providers/Microsoft.ContainerInstance/serviceAssociationLinks/default",
    operationId: "ServiceAssociationLink_Delete",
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
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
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
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** The operation list response. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** The port exposed on the container group. */
export interface Port {
  readonly port?: number;
  readonly protocol?: string;
}

/** The port exposed on the container instance. */
export interface ContainerPort {
  readonly port?: number;
  readonly protocol?: string;
}

/** The GPU resource. */
export interface GpuResource {
  readonly count?: number;
  readonly sku?: string;
}

/** The resource requests. */
export interface ResourceRequests {
  readonly cpu?: number;
  readonly gpu?: GpuResource;
  readonly memoryInGB?: number;
}

/** The resource limits. */
export interface ResourceLimits {
  readonly cpu?: number;
  readonly gpu?: GpuResource;
  readonly memoryInGB?: number;
}

/** The resource requirements. */
export interface ResourceRequirements {
  readonly limits?: ResourceLimits;
  readonly requests?: ResourceRequests;
}

/** The environment variable to set within the container instance. */
export interface EnvironmentVariable {
  readonly name?: string;
  readonly secureValue?: string;
  readonly value?: string;
}

/** The properties of the volume mount. */
export interface VolumeMount {
  readonly mountPath?: string;
  readonly name?: string;
  readonly readOnly?: boolean;
}

/** The Azure File volume. */
export interface AzureFileVolume {
  readonly readOnly?: boolean;
  readonly shareName?: string;
  readonly storageAccountKey?: string;
  readonly storageAccountName?: string;
}

/** The empty directory volume. */
export type EmptyDirVolume = Record<string, never>;

/** A volume populated with the contents of a git repository. */
export interface GitRepoVolume {
  readonly directory?: string;
  readonly repository?: string;
  readonly revision?: string;
}

/** The secret volume. */
export type SecretVolume = Readonly<Record<string, string>>;

/** The properties of the volume. */
export interface Volume {
  readonly azureFile?: AzureFileVolume;
  readonly emptyDir?: EmptyDirVolume;
  readonly gitRepo?: GitRepoVolume;
  readonly name?: string;
  readonly secret?: SecretVolume;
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

/** The container exec command, for liveness or readiness probe. */
export interface ContainerExec {
  readonly command?: readonly string[];
}

/** The container Http Get settings, for liveness or readiness probe. */
export interface ContainerHttpGet {
  readonly path?: string;
  readonly port?: number;
  readonly scheme?: string;
}

/** The container probe, for liveness or readiness. */
export interface ContainerProbe {
  readonly exec?: ContainerExec;
  readonly failureThreshold?: number;
  readonly httpGet?: ContainerHttpGet;
  readonly initialDelaySeconds?: number;
  readonly periodSeconds?: number;
  readonly successThreshold?: number;
  readonly timeoutSeconds?: number;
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
  readonly image?: string;
  readonly instanceView?: ContainerInstanceView;
  readonly livenessProbe?: ContainerProbe;
  readonly ports?: readonly ContainerPort[];
  readonly readinessProbe?: ContainerProbe;
  readonly resources?: ResourceRequirements;
  readonly volumeMounts?: readonly VolumeMount[];
}

/** A container instance. */
export interface Container {
  readonly name?: string;
  readonly properties?: ContainerProperties;
}

/** The DNS configuration for the container group. */
export interface DnsConfiguration {
  readonly nameServers?: readonly string[];
  readonly options?: string;
  readonly searchDomains?: string;
}

/** Container group log analytics information. */
export interface LogAnalytics {
  readonly logType?: string;
  readonly metadata?: Readonly<Record<string, string>>;
  readonly workspaceId?: string;
  readonly workspaceKey?: string;
}

/** Container group diagnostic information. */
export interface ContainerGroupDiagnostics {
  readonly logAnalytics?: LogAnalytics;
}

/** The IP address for the container group. */
export interface IpAddress {
  readonly dnsNameLabel?: string;
  readonly fqdn?: string;
  readonly ip?: string;
  readonly ports?: readonly Port[];
  readonly type?: string;
}

/** Container group network profile information. */
export interface ContainerGroupNetworkProfile {
  readonly id?: string;
}

/** Identity for the container group. */
export interface ContainerGroupIdentity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: string;
  readonly userAssignedIdentities?: Readonly<Record<string, Readonly<Record<string, string>>>>;
}

/** The instance view of the container group. */
export interface ContainerGroupInstanceView {
  readonly events?: readonly Event[];
  readonly state?: string;
}

/** The container group properties. */
export interface ContainerGroupProperties {
  readonly containers?: readonly Container[];
  readonly diagnostics?: ContainerGroupDiagnostics;
  readonly dnsConfig?: DnsConfiguration;
  readonly imageRegistryCredentials?: readonly ImageRegistryCredential[];
  readonly instanceView?: ContainerGroupInstanceView;
  readonly ipAddress?: IpAddress;
  readonly networkProfile?: ContainerGroupNetworkProfile;
  readonly osType?: string;
  readonly provisioningState?: string;
  readonly restartPolicy?: string;
  readonly volumes?: readonly Volume[];
}

/** A container group. */
export interface ContainerGroup extends Resource {
  readonly identity?: ContainerGroupIdentity;
  readonly properties?: ContainerGroupProperties;
}

/** The container group list response. */
export interface ContainerGroupListResult {
  readonly nextLink?: string;
  readonly value?: readonly ContainerGroup[];
}

/** Image registry credential. */
export interface ImageRegistryCredential {
  readonly password?: string;
  readonly server?: string;
  readonly username?: string;
}

/** The cached image and OS type. */
export interface CachedImages {
  readonly id?: string;
  readonly image?: string;
  readonly osType?: string;
}

/** The response containing cached images. */
export interface CachedImagesListResult {
  readonly nextLink?: string;
  readonly value?: readonly CachedImages[];
}

/** The supported capabilities of a region. */
export interface Capabilities {
  readonly capabilities?: {
    readonly maxCpu?: number;
    readonly maxGpuCount?: number;
    readonly maxMemoryInGB?: number;
  };
  readonly gpu?: string;
  readonly ipAddressType?: string;
  readonly location?: string;
  readonly osType?: string;
  readonly resourceType?: string;
}

/** The response containing list of capabilities. */
export interface CapabilitiesListResult {
  readonly nextLink?: string;
  readonly value?: readonly Capabilities[];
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

/** The terminal size of the exec request. */
export interface ContainerExecRequestTerminalSize {
  readonly cols?: number;
  readonly rows?: number;
}

/** The container exec request. */
export interface ContainerExecRequest {
  readonly command?: string;
  readonly terminalSize?: ContainerExecRequestTerminalSize;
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

/** An error response from the Container Instance service. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly details?: readonly CloudErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

/** An error response from the Container Instance service. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Parameters accepted by {@link ContainerInstanceClient.listLogs}. */
export interface ListLogsParams {
  /** Number of lines to show from the tail of the log. */
  readonly tail?: number;
}

/** Constructor options for {@link ContainerInstanceClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-10-01`. */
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
const DEFAULT_API_VERSION = "2018-10-01";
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
 * Typed client for the Azure Container Instance management API.
 *
 * @example
 * const client = new ContainerInstanceClient({ token: process.env.AZURE_TOKEN });
 * const groups = await client.listContainerGroups("subscription-id");
 */
export class ContainerInstanceClient {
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

  /** `GET /providers/Microsoft.ContainerInstance/operations` - list the operations of the service. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", "/providers/Microsoft.ContainerInstance/operations", {
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups`. */
  async listContainerGroups(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ContainerGroupListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups", {
      subscriptionId,
    });
    return this.send<ContainerGroupListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/cachedImages`. */
  async listCachedImages(
    subscriptionId: string,
    location: string,
    options: RequestOptions = {}
  ): Promise<CachedImagesListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/cachedImages",
      { subscriptionId, location }
    );
    return this.send<CachedImagesListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/capabilities`. */
  async listCapabilities(
    subscriptionId: string,
    location: string,
    options: RequestOptions = {}
  ): Promise<CapabilitiesListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/capabilities",
      { subscriptionId, location }
    );
    return this.send<CapabilitiesListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/usages`. */
  async listUsages(
    subscriptionId: string,
    location: string,
    options: RequestOptions = {}
  ): Promise<UsageListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/usages",
      { subscriptionId, location }
    );
    return this.send<UsageListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups`. */
  async listContainerGroupsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ContainerGroupListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups",
      { subscriptionId, resourceGroupName }
    );
    return this.send<ContainerGroupListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../containerGroups/{containerGroupName}` - get one container group. */
  async getContainerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    containerGroupName: string,
    options: RequestOptions = {}
  ): Promise<ContainerGroup> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
      { subscriptionId, resourceGroupName, containerGroupName }
    );
    return this.send<ContainerGroup>("GET", path, { signal: options.signal });
  }

  /** `PUT .../containerGroups/{containerGroupName}` - create or update a container group. */
  async createOrUpdateContainerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    containerGroupName: string,
    body: ContainerGroup,
    options: RequestOptions = {}
  ): Promise<ContainerGroup> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
      { subscriptionId, resourceGroupName, containerGroupName }
    );
    return this.send<ContainerGroup>("PUT", path, { body, signal: options.signal });
  }

  /** `PATCH .../containerGroups/{containerGroupName}` - update container group tags. */
  async updateContainerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    containerGroupName: string,
    body: Resource,
    options: RequestOptions = {}
  ): Promise<ContainerGroup> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
      { subscriptionId, resourceGroupName, containerGroupName }
    );
    return this.send<ContainerGroup>("PATCH", path, { body, signal: options.signal });
  }

  /** `DELETE .../containerGroups/{containerGroupName}` - delete a container group. */
  async deleteContainerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    containerGroupName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
      { subscriptionId, resourceGroupName, containerGroupName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `POST .../containerGroups/{containerGroupName}/containers/{containerName}/exec`. */
  async executeCommand(
    subscriptionId: string,
    resourceGroupName: string,
    containerGroupName: string,
    containerName: string,
    body: ContainerExecRequest,
    options: RequestOptions = {}
  ): Promise<ContainerExecResponse> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/exec",
      { subscriptionId, resourceGroupName, containerGroupName, containerName }
    );
    return this.send<ContainerExecResponse>("POST", path, { body, signal: options.signal });
  }

  /** `GET .../containerGroups/{containerGroupName}/containers/{containerName}/logs`. */
  async listLogs(
    subscriptionId: string,
    resourceGroupName: string,
    containerGroupName: string,
    containerName: string,
    params: ListLogsParams = {},
    options: RequestOptions = {}
  ): Promise<Logs> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/logs",
      { subscriptionId, resourceGroupName, containerGroupName, containerName }
    );
    return this.send<Logs>("GET", path, { query: { tail: params.tail }, signal: options.signal });
  }

  /** `POST .../containerGroups/{containerGroupName}/restart`. */
  async restartContainerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    containerGroupName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/restart",
      { subscriptionId, resourceGroupName, containerGroupName }
    );
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  /** `POST .../containerGroups/{containerGroupName}/start`. */
  async startContainerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    containerGroupName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/start",
      { subscriptionId, resourceGroupName, containerGroupName }
    );
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  /** `POST .../containerGroups/{containerGroupName}/stop`. */
  async stopContainerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    containerGroupName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/stop",
      { subscriptionId, resourceGroupName, containerGroupName }
    );
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  /** `DELETE .../subnets/{subnetName}/providers/Microsoft.ContainerInstance/serviceAssociationLinks/default`. */
  async deleteServiceAssociationLink(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    subnetName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/providers/Microsoft.ContainerInstance/serviceAssociationLinks/default",
      { subscriptionId, resourceGroupName, virtualNetworkName, subnetName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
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

/** Convenience factory mirroring `new ContainerInstanceClient(options)`. */
export function createClient(options: ClientOptions = {}): ContainerInstanceClient {
  return new ContainerInstanceClient(options);
}
