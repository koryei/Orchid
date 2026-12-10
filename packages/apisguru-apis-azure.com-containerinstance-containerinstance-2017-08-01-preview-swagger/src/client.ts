/**
 * Zero-dependency TypeScript SDK for the Azure Container Instance API
 * (`apisguru-apis-azure.com-containerinstance-containerinstance-2017-08-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const GROUPS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups";
const GROUP = `${GROUPS}/{containerGroupName}`;

/** 100% of the operations defined in the Container Instance OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups",
    operationId: "ContainerGroups_List",
  },
  { method: "GET", path: GROUPS, operationId: "ContainerGroups_ListByResourceGroup" },
  { method: "DELETE", path: GROUP, operationId: "ContainerGroups_Delete" },
  { method: "GET", path: GROUP, operationId: "ContainerGroups_Get" },
  { method: "PUT", path: GROUP, operationId: "ContainerGroups_CreateOrUpdate" },
  {
    method: "GET",
    path: `${GROUP}/containers/{containerName}/logs`,
    operationId: "ContainerLogs_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The Azure resource envelope shared by container groups. */
export interface AzureResource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** An environment variable set inside a container instance. */
export interface EnvironmentVariable {
  readonly name: string;
  readonly value: string;
}

/** A port exposed on a container instance. */
export interface ContainerPort {
  readonly port: number;
}

/** The resource requests of a container instance. */
export interface ResourceRequests {
  readonly memoryInGB: number;
  readonly cpu: number;
}

/** The resource limits of a container instance. */
export interface ResourceLimits {
  readonly cpu?: number;
  readonly memoryInGB?: number;
}

/** The resource requirements of a container instance. */
export interface ResourceRequirements {
  readonly limits?: ResourceLimits;
  readonly requests: ResourceRequests;
}

/** A volume mounted into a container instance. */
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

/** An event emitted by a container instance. */
export interface ContainerEvent {
  readonly count?: number;
  readonly firstTimestamp?: string;
  readonly lastTimestamp?: string;
  readonly message?: string;
  readonly type?: string;
}

/** The read-only instance view of a container instance. */
export interface ContainerInstanceView {
  readonly currentState?: ContainerState;
  readonly events?: readonly ContainerEvent[];
  readonly previousState?: ContainerState;
  readonly restartCount?: number;
}

/** The properties of a container instance. */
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

/** A port exposed on the container group. */
export interface Port {
  readonly port: number;
  readonly protocol?: "TCP" | "UDP";
}

/** IP address of the container group. */
export interface IpAddress {
  readonly ip?: string;
  readonly ports: readonly Port[];
  readonly type: "Public";
}

/** The properties of an Azure File volume. */
export interface AzureFileVolume {
  readonly readOnly?: boolean;
  readonly shareName: string;
  readonly storageAccountKey?: string;
  readonly storageAccountName: string;
}

/** A volume available to containers in the group. */
export interface Volume {
  readonly azureFile: AzureFileVolume;
  readonly name: string;
}

/** The operating system type of the container group. */
export type OperatingSystemTypes = "Windows" | "Linux";

/** The restart policy of the container group. */
export type ContainerRestartPolicy = "always";

/** Container group properties. */
export interface ContainerGroupProperties {
  readonly containers: readonly Container[];
  readonly imageRegistryCredentials?: readonly ImageRegistryCredential[];
  readonly ipAddress?: IpAddress;
  readonly osType: OperatingSystemTypes;
  readonly provisioningState?: string;
  readonly restartPolicy?: ContainerRestartPolicy;
  readonly state?: string;
  readonly volumes?: readonly Volume[];
}

/** A container group. */
export interface ContainerGroup extends AzureResource {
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

/** Parameters accepted by {@link ContainerInstanceClient.listContainerGroupsByResourceGroup}. */
export interface ListByResourceGroupParams {
  readonly resourceGroupName: string;
}

/** Parameters accepted by {@link ContainerInstanceClient.listContainerLogs}. */
export interface ContainerLogsParams {
  readonly resourceGroupName: string;
  readonly containerGroupName: string;
  readonly containerName: string;
  /** Number of lines from the tail of the log; all available logs (up to 4mb) when omitted. */
  readonly tail?: number;
}

/** Constructor options for {@link ContainerInstanceClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2017-08-01-preview`. */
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
const DEFAULT_API_VERSION = "2017-08-01-preview";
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
 * const groups = await client.listContainerGroups("subid");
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups`. */
  async listContainerGroups(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ContainerGroupListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups",
      { subscriptionId }
    );
    return this.send<ContainerGroupListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups`. */
  async listContainerGroupsByResourceGroup(
    subscriptionId: string,
    params: ListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ContainerGroupListResult> {
    const path = fillPath(GROUPS, {
      subscriptionId,
      resourceGroupName: params.resourceGroupName,
    });
    return this.send<ContainerGroupListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}`. */
  async getContainerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    containerGroupName: string,
    options: RequestOptions = {}
  ): Promise<ContainerGroup> {
    const path = fillPath(GROUP, { subscriptionId, resourceGroupName, containerGroupName });
    return this.send<ContainerGroup>("GET", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}`. */
  async createOrUpdateContainerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    containerGroupName: string,
    body: ContainerGroup,
    options: RequestOptions = {}
  ): Promise<ContainerGroup> {
    const path = fillPath(GROUP, { subscriptionId, resourceGroupName, containerGroupName });
    return this.send<ContainerGroup>("PUT", path, { body, signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}`. */
  async deleteContainerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    containerGroupName: string,
    options: RequestOptions = {}
  ): Promise<ContainerGroup | undefined> {
    const path = fillPath(GROUP, { subscriptionId, resourceGroupName, containerGroupName });
    const result = await this.sendRaw("DELETE", path, { signal: options.signal });
    return result.data as ContainerGroup | undefined;
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/logs`. */
  async listContainerLogs(
    subscriptionId: string,
    params: ContainerLogsParams,
    options: RequestOptions = {}
  ): Promise<Logs> {
    const path = fillPath(`${GROUP}/containers/{containerName}/logs`, {
      subscriptionId,
      resourceGroupName: params.resourceGroupName,
      containerGroupName: params.containerGroupName,
      containerName: params.containerName,
    });
    return this.send<Logs>("GET", path, { query: { tail: params.tail }, signal: options.signal });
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
