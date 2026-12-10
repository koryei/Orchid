/**
 * Zero-dependency TypeScript SDK for the Azure Container Service client
 * (`apisguru-apis-azure.com-containerservice-containerservice-2017-07-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices",
    operationId: "ContainerServices_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices",
    operationId: "ContainerServices_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
    operationId: "ContainerServices_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
    operationId: "ContainerServices_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
    operationId: "ContainerServices_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Operating system of the pool machines. */
export type OSType = "Linux" | "Windows";

/** Storage profile of the pool machines. */
export type ContainerServiceStorageProfile = "StorageAccount" | "ManagedDisks";

/** Supported Azure VM sizes for masters and agents. */
export type ContainerServiceVMSize = string;

/** Orchestrator that manages the cluster resources. */
export type ContainerServiceOrchestrator = "Kubernetes" | "Swarm" | "DCOS" | "DockerCE" | "Custom";

/** Size in GB of the OS disk of every machine in a master or agent pool. */
export type ContainerServiceOSDisk = number;

/** VNet subnet identifier. */
export type ContainerServiceVnetSubnetID = string;

/** The Resource model definition. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** SSH public key used to authenticate against Linux VMs. */
export interface ContainerServiceSshPublicKey {
  readonly keyData: string;
}

/** SSH configuration for Linux-based VMs running on Azure. */
export interface ContainerServiceSshConfiguration {
  readonly publicKeys: readonly ContainerServiceSshPublicKey[];
}

/** Profile for Linux VMs in the container service cluster. */
export interface ContainerServiceLinuxProfile {
  readonly adminUsername: string;
  readonly ssh: ContainerServiceSshConfiguration;
}

/** Profile for Windows VMs in the container service cluster. */
export interface ContainerServiceWindowsProfile {
  readonly adminPassword: string;
  readonly adminUsername: string;
}

/** Reference to a secret stored in Azure Key Vault. */
export interface KeyVaultSecretRef {
  readonly secretName: string;
  readonly vaultID: string;
  readonly version?: string;
}

/** Service principal identity used by the cluster to manipulate Azure APIs. */
export interface ContainerServiceServicePrincipalProfile {
  readonly clientId: string;
  readonly keyVaultSecretRef?: KeyVaultSecretRef;
  readonly secret?: string;
}

/** Profile for the container service orchestrator. */
export interface ContainerServiceOrchestratorProfile {
  readonly orchestratorType: ContainerServiceOrchestrator;
  readonly orchestratorVersion?: string;
}

/** Profile for the container service master. */
export interface ContainerServiceMasterProfile {
  readonly count?: 1 | 3 | 5;
  readonly dnsPrefix: string;
  readonly firstConsecutiveStaticIP?: string;
  readonly fqdn?: string;
  readonly osDiskSizeGB?: ContainerServiceOSDisk;
  readonly storageProfile?: ContainerServiceStorageProfile;
  readonly vmSize: ContainerServiceVMSize;
  readonly vnetSubnetID?: ContainerServiceVnetSubnetID;
}

/** Profile for the container service agent pool. */
export interface ContainerServiceAgentPoolProfile {
  readonly count?: number;
  readonly dnsPrefix?: string;
  readonly fqdn?: string;
  readonly name: string;
  readonly osDiskSizeGB?: ContainerServiceOSDisk;
  readonly osType?: OSType;
  readonly ports?: readonly number[];
  readonly storageProfile?: ContainerServiceStorageProfile;
  readonly vmSize: ContainerServiceVMSize;
  readonly vnetSubnetID?: ContainerServiceVnetSubnetID;
}

/** Properties to configure a custom container service cluster. */
export interface ContainerServiceCustomProfile {
  readonly orchestrator: string;
}

/** Profile for diagnostics on the container service cluster. */
export interface ContainerServiceDiagnosticsProfile {
  readonly vmDiagnostics: ContainerServiceVMDiagnostics;
}

/** Profile for diagnostics on the container service VMs. */
export interface ContainerServiceVMDiagnostics {
  readonly enabled: boolean;
  readonly storageUri?: string;
}

/** Properties of the container service. */
export interface ContainerServiceProperties {
  readonly agentPoolProfiles?: readonly ContainerServiceAgentPoolProfile[];
  readonly customProfile?: ContainerServiceCustomProfile;
  readonly diagnosticsProfile?: ContainerServiceDiagnosticsProfile;
  readonly linuxProfile?: ContainerServiceLinuxProfile;
  readonly masterProfile?: ContainerServiceMasterProfile;
  readonly orchestratorProfile?: ContainerServiceOrchestratorProfile;
  readonly provisioningState?: string;
  readonly servicePrincipalProfile?: ContainerServiceServicePrincipalProfile;
  readonly windowsProfile?: ContainerServiceWindowsProfile;
}

/** Container service resource. */
export interface ContainerService extends Resource {
  readonly properties?: ContainerServiceProperties;
}

/** The response from the List Container Services operation. */
export interface ContainerServiceListResult {
  readonly nextLink?: string;
  readonly value?: readonly ContainerService[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  apiVersion?: string;
}

/** Subscription scoped parameters. */
export interface SubscriptionParams {
  subscriptionId: string;
}

/** Subscription + resource group scoped parameters. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Subscription + resource group + container service scoped parameters. */
export interface ContainerServiceParams extends ResourceGroupParams {
  containerServiceName: string;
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
const DEFAULT_API_VERSION = "2017-07-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const CONTAINER_SERVICES_BY_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices";
const CONTAINER_SERVICE_BASE = `${CONTAINER_SERVICES_BY_GROUP}/{containerServiceName}`;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Container Service client.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const services = await client.containerServicesList(subscriptionId);
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices`. */
  async containerServicesList(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ContainerServiceListResult> {
    return this.request<ContainerServiceListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices",
      { subscriptionId },
      {},
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices`. */
  async containerServicesListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ContainerServiceListResult> {
    return this.request<ContainerServiceListResult>(
      "GET",
      CONTAINER_SERVICES_BY_GROUP,
      this.groupPath(params),
      {},
      options
    );
  }

  /** `DELETE .../containerServices/{containerServiceName}` — deletes the container service. */
  async containerServicesDelete(params: ContainerServiceParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", CONTAINER_SERVICE_BASE, this.servicePath(params), {}, options);
  }

  /** `GET .../containerServices/{containerServiceName}` — gets the container service properties. */
  async containerServicesGet(
    params: ContainerServiceParams,
    options: RequestOptions = {}
  ): Promise<ContainerService> {
    return this.request<ContainerService>("GET", CONTAINER_SERVICE_BASE, this.servicePath(params), {}, options);
  }

  /** `PUT .../containerServices/{containerServiceName}` — creates or updates a container service. */
  async containerServicesCreateOrUpdate(
    params: ContainerServiceParams,
    body: ContainerService,
    options: RequestOptions = {}
  ): Promise<ContainerService> {
    return this.request<ContainerService>(
      "PUT",
      CONTAINER_SERVICE_BASE,
      this.servicePath(params),
      {},
      options,
      body
    );
  }

  private groupPath(params: ResourceGroupParams): Record<string, PathValue> {
    return { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName };
  }

  private servicePath(params: ContainerServiceParams): Record<string, PathValue> {
    return { ...this.groupPath(params), containerServiceName: params.containerServiceName };
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });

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
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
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
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
