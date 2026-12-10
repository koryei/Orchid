/**
 * Zero-dependency TypeScript SDK for the Azure Container Instance management
 * API (`apisguru-apis-azure.com-containerinstance-containerinstance-2018-09-01-swagger`).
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
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups", operationId: "ContainerGroups_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/usages", operationId: "ContainerGroupUsage_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups", operationId: "ContainerGroups_ListByResourceGroup" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}", operationId: "ContainerGroups_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}", operationId: "ContainerGroups_Get" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}", operationId: "ContainerGroups_Update" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}", operationId: "ContainerGroups_CreateOrUpdate" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/exec", operationId: "Container_ExecuteCommand" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/logs", operationId: "Container_ListLogs" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/restart", operationId: "ContainerGroups_Restart" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/stop", operationId: "ContainerGroups_Stop" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Resource metadata shared by container groups. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: string;
}

export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

export interface ContainerPort {
  readonly port?: number;
  readonly protocol?: string;
}

export interface ContainerState {
  readonly detailStatus?: string;
  readonly exitCode?: number;
  readonly finishTime?: string;
  readonly startTime?: string;
  readonly state?: string;
}

export interface Event {
  readonly count?: number;
  readonly firstTimestamp?: string;
  readonly lastTimestamp?: string;
  readonly message?: string;
  readonly name?: string;
  readonly type?: string;
}

export interface EnvironmentVariable {
  readonly name?: string;
  readonly secureValue?: string;
  readonly value?: string;
}

export interface ResourceRequests {
  readonly cpu?: number;
  readonly memoryInGB?: number;
}

export interface ResourceLimits {
  readonly cpu?: number;
  readonly memoryInGB?: number;
}

export interface ResourceRequirements {
  readonly limits?: ResourceLimits;
  readonly requests?: ResourceRequests;
}

export interface VolumeMount {
  readonly mountPath?: string;
  readonly name?: string;
  readonly readOnly?: boolean;
}

export interface ContainerExec {
  readonly command?: readonly string[];
}

export interface ContainerHttpGet {
  readonly path?: string;
  readonly port?: number;
  readonly scheme?: string;
}

export interface ContainerProbe {
  readonly exec?: ContainerExec;
  readonly failureThreshold?: number;
  readonly httpGet?: ContainerHttpGet;
  readonly initialDelaySeconds?: number;
  readonly periodSeconds?: number;
  readonly successThreshold?: number;
  readonly timeoutSeconds?: number;
}

export interface ContainerProperties {
  readonly command?: readonly string[];
  readonly environmentVariables?: readonly EnvironmentVariable[];
  readonly image?: string;
  readonly instanceView?: {
    readonly currentState?: ContainerState;
    readonly events?: readonly Event[];
    readonly previousState?: ContainerState;
    readonly restartCount?: number;
  };
  readonly livenessProbe?: ContainerProbe;
  readonly ports?: readonly ContainerPort[];
  readonly readinessProbe?: ContainerProbe;
  readonly resources?: ResourceRequirements;
  readonly volumeMounts?: readonly VolumeMount[];
}

export interface Container {
  readonly name?: string;
  readonly properties?: ContainerProperties;
}

export interface AzureFileVolume {
  readonly readOnly?: boolean;
  readonly shareName?: string;
  readonly storageAccountKey?: string;
  readonly storageAccountName?: string;
}

export interface EmptyDirVolume {
  readonly [key: string]: never;
}

export interface GitRepoVolume {
  readonly directory?: string;
  readonly repository?: string;
  readonly revision?: string;
}

export type SecretVolume = Record<string, string>;

export interface Volume {
  readonly azureFile?: AzureFileVolume;
  readonly emptyDir?: EmptyDirVolume;
  readonly gitRepo?: GitRepoVolume;
  readonly name?: string;
  readonly secret?: SecretVolume;
}

export interface ImageRegistryCredential {
  readonly password?: string;
  readonly server?: string;
  readonly username?: string;
}

export interface Port {
  readonly port?: number;
  readonly protocol?: string;
}

export interface IpAddress {
  readonly dnsNameLabel?: string;
  readonly fqdn?: string;
  readonly ip?: string;
  readonly ports?: readonly Port[];
  readonly type?: string;
}

export interface LogAnalytics {
  readonly logType?: string;
  readonly metadata?: Record<string, string>;
  readonly workspaceId?: string;
  readonly workspaceKey?: string;
}

export interface ContainerGroupDiagnostics {
  readonly logAnalytics?: LogAnalytics;
}

export interface ContainerGroupNetworkProfile {
  readonly id?: string;
}

export interface ContainerGroupProperties {
  readonly containers?: readonly Container[];
  readonly diagnostics?: ContainerGroupDiagnostics;
  readonly imageRegistryCredentials?: readonly ImageRegistryCredential[];
  readonly instanceView?: {
    readonly events?: readonly Event[];
    readonly state?: string;
  };
  readonly ipAddress?: IpAddress;
  readonly networkProfile?: ContainerGroupNetworkProfile;
  readonly osType?: string;
  readonly provisioningState?: string;
  readonly restartPolicy?: string;
  readonly volumes?: readonly Volume[];
}

export interface ContainerGroup extends Resource {
  readonly properties?: ContainerGroupProperties;
}

export interface ContainerGroupListResult {
  readonly nextLink?: string;
  readonly value?: readonly ContainerGroup[];
}

export interface Usage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: { readonly localizedValue?: string; readonly value?: string };
  readonly unit?: string;
}

export interface UsageListResult {
  readonly value?: readonly Usage[];
}

export interface ContainerExecRequest {
  readonly command?: string;
  readonly terminalSize?: { readonly cols?: number; readonly rows?: number };
}

export interface ContainerExecResponse {
  readonly password?: string;
  readonly webSocketUri?: string;
}

export interface Logs {
  readonly content?: string;
}

/** Constructor options for {@link ContainerInstanceClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to `2018-09-01`). */
  apiVersion?: string;
  /** Subscription id used to fill `{subscriptionId}` path parameters. */
  subscriptionId?: string;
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

/** Parameters shared by every operation. */
export interface CommonParams {
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** Overrides the client subscription id. */
  subscriptionId?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Parameters of the container group scoped operations. */
export interface ContainerGroupParams extends CommonParams {
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the container group. */
  containerGroupName: string;
}

/** Parameters of the container scoped operations. */
export interface ContainerParams extends ContainerGroupParams {
  /** The name of the container instance. */
  containerName: string;
  /** The number of lines to show from the tail of the log. */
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
const DEFAULT_API_VERSION = "2018-09-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const OPERATIONS_PATH = "/providers/Microsoft.ContainerInstance/operations";
const SUBSCRIPTION_PREFIX = "/subscriptions/{subscriptionId}";
const PROVIDER_PREFIX = "/providers/Microsoft.ContainerInstance";
const GROUPS_BY_SUBSCRIPTION = `${SUBSCRIPTION_PREFIX}${PROVIDER_PREFIX}/containerGroups`;
const USAGES_PATH = `${SUBSCRIPTION_PREFIX}${PROVIDER_PREFIX}/locations/{location}/usages`;
const GROUPS_BY_RESOURCE_GROUP = `${SUBSCRIPTION_PREFIX}/resourceGroups/{resourceGroupName}${PROVIDER_PREFIX}/containerGroups`;
const CONTAINER_GROUP_PATH = `${GROUPS_BY_RESOURCE_GROUP}/{containerGroupName}`;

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

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => encodeSegment(values[name] ?? "", name));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Normalise a `Headers` object into a lower-cased plain record. */
export function headerRecord(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  headers.forEach((value, key) => {
    out[key.toLowerCase()] = value;
  });
  return out;
}

/**
 * Typed client for the Azure Container Instance management API.
 *
 * @example
 * const client = new ContainerInstanceClient({ subscriptionId, accessToken });
 * const groups = await client.listContainerGroups();
 */
export class ContainerInstanceClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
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
    const candidate = path.trim();
    if (candidate.startsWith("//") || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate)) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const relative = candidate.startsWith("/") ? candidate : `/${candidate}`;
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

  /** `GET /providers/Microsoft.ContainerInstance/operations` — list the available operations. */
  async listOperations(params: CommonParams = {}): Promise<OperationListResult> {
    return this.json<OperationListResult>("GET", OPERATIONS_PATH, this.query(params), params.signal);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups` — list container groups in a subscription. */
  async listContainerGroups(params: CommonParams = {}): Promise<ContainerGroupListResult> {
    return this.json<ContainerGroupListResult>(
      "GET",
      fillPath(GROUPS_BY_SUBSCRIPTION, { subscriptionId: this.subscription(params) }),
      this.query(params),
      params.signal
    );
  }

  /** `GET .../locations/{location}/usages` — the usage for a subscription. */
  async listContainerGroupUsages(location: string, params: CommonParams = {}): Promise<UsageListResult> {
    return this.json<UsageListResult>(
      "GET",
      fillPath(USAGES_PATH, { subscriptionId: this.subscription(params), location }),
      this.query(params),
      params.signal
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups` — list container groups in a resource group. */
  async listContainerGroupsByResourceGroup(
    resourceGroupName: string,
    params: CommonParams = {}
  ): Promise<ContainerGroupListResult> {
    return this.json<ContainerGroupListResult>(
      "GET",
      fillPath(GROUPS_BY_RESOURCE_GROUP, {
        subscriptionId: this.subscription(params),
        resourceGroupName,
      }),
      this.query(params),
      params.signal
    );
  }

  /** `GET .../containerGroups/{containerGroupName}` — get a container group. */
  async getContainerGroup(params: ContainerGroupParams): Promise<ContainerGroup> {
    return this.json<ContainerGroup>("GET", this.groupPath(params), this.query(params), params.signal);
  }

  /** `PUT .../containerGroups/{containerGroupName}` — create or update a container group. */
  async createOrUpdateContainerGroup(
    params: ContainerGroupParams,
    body: ContainerGroup
  ): Promise<ContainerGroup> {
    return this.json<ContainerGroup>("PUT", this.groupPath(params), this.query(params), params.signal, body);
  }

  /** `PATCH .../containerGroups/{containerGroupName}` — update container group tags. */
  async updateContainerGroup(params: ContainerGroupParams, body: Resource): Promise<ContainerGroup> {
    return this.json<ContainerGroup>("PATCH", this.groupPath(params), this.query(params), params.signal, body);
  }

  /** `DELETE .../containerGroups/{containerGroupName}` — delete a container group. */
  async deleteContainerGroup(params: ContainerGroupParams): Promise<ContainerGroup | undefined> {
    return this.json<ContainerGroup | undefined>(
      "DELETE",
      this.groupPath(params),
      this.query(params),
      params.signal
    );
  }

  /** `POST .../containers/{containerName}/exec` — execute a command in a container. */
  async executeContainerCommand(
    params: ContainerParams,
    body: ContainerExecRequest
  ): Promise<ContainerExecResponse> {
    return this.json<ContainerExecResponse>(
      "POST",
      this.containerPath(params, "exec"),
      this.query(params),
      params.signal,
      body
    );
  }

  /** `GET .../containers/{containerName}/logs` — get the logs of a container. */
  async listContainerLogs(params: ContainerParams): Promise<Logs> {
    return this.json<Logs>(
      "GET",
      this.containerPath(params, "logs"),
      this.query(params, { tail: params.tail }),
      params.signal
    );
  }

  /** `POST .../containerGroups/{containerGroupName}/restart` — restart all containers in a group. */
  async restartContainerGroup(params: ContainerGroupParams): Promise<void> {
    await this.send("POST", `${this.groupPath(params)}/restart`, this.query(params), params.signal);
  }

  /** `POST .../containerGroups/{containerGroupName}/stop` — stop all containers in a group. */
  async stopContainerGroup(params: ContainerGroupParams): Promise<void> {
    await this.send("POST", `${this.groupPath(params)}/stop`, this.query(params), params.signal);
  }

  private subscription(params: CommonParams): string {
    const value = params.subscriptionId ?? this.subscriptionId;
    if (value.length === 0) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return value;
  }

  private groupPath(params: ContainerGroupParams): string {
    return fillPath(CONTAINER_GROUP_PATH, {
      subscriptionId: this.subscription(params),
      resourceGroupName: params.resourceGroupName,
      containerGroupName: params.containerGroupName,
    });
  }

  private containerPath(params: ContainerParams, suffix: string): string {
    return `${this.groupPath(params)}/containers/${encodeSegment(params.containerName, "containerName")}/${suffix}`;
  }

  private query(params: CommonParams, extra: Record<string, QueryValue> = {}): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion, ...extra };
  }

  private async json<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    signal: AbortSignal | undefined,
    body?: unknown
  ): Promise<T> {
    const response = await this.send(method, path, query, signal, body);
    const text = await response.text();
    if (text.length === 0) {
      return undefined as T;
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", response.status, text);
    }
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    signal: AbortSignal | undefined,
    body?: unknown
  ): Promise<Response> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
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
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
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
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
