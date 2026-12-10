/**
 * Zero-dependency TypeScript SDK for the Azure Container Service REST API (2017-07-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

export type Ostype = "Linux" | "Windows";

export type ContainerServiceStorageProfile = "StorageAccount" | "ManagedDisks";

export type ContainerServiceOrchestratorType = "Kubernetes" | "Swarm" | "DCOS" | "DockerCE" | "Custom";

export interface ContainerServiceSshPublicKey {
  keyData?: string;
}

export interface ContainerServiceSshConfiguration {
  publicKeys?: ContainerServiceSshPublicKey[];
}

export interface ContainerServiceLinuxProfile {
  adminUsername?: string;
  ssh?: ContainerServiceSshConfiguration;
}

export interface ContainerServiceWindowsProfile {
  adminPassword?: string;
  adminUsername?: string;
}

export interface ContainerServiceAgentPoolProfile {
  count?: number;
  dnsPrefix?: string;
  fqdn?: string;
  name?: string;
  osDiskSizeGB?: number;
  osType?: Ostype;
  ports?: number[];
  storageProfile?: ContainerServiceStorageProfile;
  vmSize?: string;
  vnetSubnetID?: string;
}

export interface ContainerServiceMasterProfile {
  count?: number;
  dnsPrefix?: string;
  firstConsecutiveStaticIP?: string;
  fqdn?: string;
  osDiskSizeGB?: number;
  storageProfile?: ContainerServiceStorageProfile;
  vmSize?: string;
  vnetSubnetID?: string;
}

export interface ContainerServiceOrchestratorProfile {
  orchestratorType?: ContainerServiceOrchestratorType;
  orchestratorVersion?: string;
}

export interface ContainerServiceCustomProfile {
  orchestrator?: string;
}

export interface ContainerServiceVmdiagnostics {
  enabled?: boolean;
  storageUri?: string;
}

export interface ContainerServiceDiagnosticsProfile {
  vmDiagnostics?: ContainerServiceVmdiagnostics;
}

export interface KeyVaultSecretRef {
  secretName?: string;
  vaultID?: string;
  version?: string;
}

export interface ContainerServiceServicePrincipalProfile {
  clientId?: string;
  keyVaultSecretRef?: KeyVaultSecretRef;
  secret?: string;
}

export interface ContainerServiceProperties {
  agentPoolProfiles?: ContainerServiceAgentPoolProfile[];
  customProfile?: ContainerServiceCustomProfile;
  diagnosticsProfile?: ContainerServiceDiagnosticsProfile;
  linuxProfile?: ContainerServiceLinuxProfile;
  masterProfile?: ContainerServiceMasterProfile;
  orchestratorProfile?: ContainerServiceOrchestratorProfile;
  provisioningState?: string;
  servicePrincipalProfile?: ContainerServiceServicePrincipalProfile;
  windowsProfile?: ContainerServiceWindowsProfile;
}

export interface ContainerService extends Resource {
  properties?: ContainerServiceProperties;
}

export interface ContainerServiceListResult {
  nextLink?: string;
  value?: ContainerService[];
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface ContainerServiceScope extends ResourceGroupScope {
  containerServiceName: string;
}

export interface CreateOrUpdateParams extends ContainerServiceScope {
  body: ContainerService;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-07-01";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0 || raw.includes("..") || raw.includes("\\") || /[\r\n\u0000]/.test(raw) || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class ContainerServiceClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    return url.toString();
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Gets a list of container services in the specified subscription. */
  async list(params: SubscriptionScope): Promise<ContainerServiceListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<ContainerServiceListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices", {
        subscriptionId,
      })
    );
  }

  /** Gets a list of container services in the specified subscription and resource group. */
  async listByResourceGroup(params: ResourceGroupScope): Promise<ContainerServiceListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<ContainerServiceListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices",
        { subscriptionId, resourceGroupName }
      )
    );
  }

  /** Gets the properties of the specified container service. */
  async get(params: ContainerServiceScope): Promise<ContainerService | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const containerServiceName = requireValue("containerServiceName", params.containerServiceName);
    return this.request<ContainerService | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
        { subscriptionId, resourceGroupName, containerServiceName }
      )
    );
  }

  /** Creates or updates a container service. */
  async createOrUpdate(params: CreateOrUpdateParams): Promise<ContainerService | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const containerServiceName = requireValue("containerServiceName", params.containerServiceName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ContainerService | undefined>(
      "PUT",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
        { subscriptionId, resourceGroupName, containerServiceName }
      ),
      params.body
    );
  }

  /** Deletes the specified container service. */
  async delete(params: ContainerServiceScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const containerServiceName = requireValue("containerServiceName", params.containerServiceName);
    await this.request<undefined>(
      "DELETE",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
        { subscriptionId, resourceGroupName, containerServiceName }
      )
    );
  }
}

export function createClient(options: ClientOptions = {}): ContainerServiceClient {
  return new ContainerServiceClient(options);
}
