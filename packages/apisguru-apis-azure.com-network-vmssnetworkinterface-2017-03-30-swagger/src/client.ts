/**
 * Zero-dependency TypeScript SDK for the Azure Network VMSS NetworkInterface
 * REST API (2017-03-30). Uses only Web Standards: fetch, URL, Headers,
 * AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface SubResource {
  id?: string;
}

export interface AzureResource extends SubResource {
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

export interface DnsSettings {
  appliedDnsServers?: string[];
  dnsServers?: string[];
  internalDomainNameSuffix?: string;
}

export interface IpConfigurationProperties {
  loadBalancerBackendAddressPools?: SubResource[];
  loadBalancerInboundNatRules?: SubResource[];
  primary?: boolean;
  privateIPAddress?: string;
  privateIPAddressVersion?: string;
  privateIPAllocationMethod?: string;
  provisioningState?: string;
  publicIPAddress?: SubResource;
  subnet?: SubResource;
}

export interface NetworkInterfaceIpConfiguration extends SubResource {
  etag?: string;
  name?: string;
  properties?: IpConfigurationProperties;
}

export interface NetworkInterfaceProperties {
  dnsSettings?: DnsSettings;
  enableAcceleratedNetworking?: boolean;
  enableIPForwarding?: boolean;
  ipConfigurations?: NetworkInterfaceIpConfiguration[];
  macAddress?: string;
  networkSecurityGroup?: SubResource;
  primary?: boolean;
  provisioningState?: string;
  virtualMachine?: SubResource;
}

export interface NetworkInterface extends AzureResource {
  etag?: string;
  properties?: NetworkInterfaceProperties;
}

export interface NetworkInterfaceListResult {
  nextLink?: string;
  value?: NetworkInterface[];
}

export interface IpConfigurationListResult {
  nextLink?: string;
  value?: NetworkInterfaceIpConfiguration[];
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

export interface ScaleSetScope {
  subscriptionId: string;
  resourceGroupName: string;
  virtualMachineScaleSetName: string;
}

export interface VmScope extends ScaleSetScope {
  virtualmachineIndex: string;
}

export interface NetworkInterfaceScope extends VmScope {
  networkInterfaceName: string;
}

export interface IpConfigurationScope extends NetworkInterfaceScope {
  ipConfigurationName: string;
}

export interface ExpandParam {
  expand?: string;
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

const SCALE_SET_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: `${SCALE_SET_PREFIX}/networkInterfaces`,
    operationId: "NetworkInterfaces_ListVirtualMachineScaleSetNetworkInterfaces",
  },
  {
    method: "GET",
    path: `${SCALE_SET_PREFIX}/virtualMachines/{virtualmachineIndex}/networkInterfaces`,
    operationId: "NetworkInterfaces_ListVirtualMachineScaleSetVMNetworkInterfaces",
  },
  {
    method: "GET",
    path: `${SCALE_SET_PREFIX}/virtualMachines/{virtualmachineIndex}/networkInterfaces/{networkInterfaceName}`,
    operationId: "NetworkInterfaces_GetVirtualMachineScaleSetNetworkInterface",
  },
  {
    method: "GET",
    path: `${SCALE_SET_PREFIX}/virtualMachines/{virtualmachineIndex}/networkInterfaces/{networkInterfaceName}/ipConfigurations`,
    operationId: "NetworkInterfaces_ListVirtualMachineScaleSetIpConfigurations",
  },
  {
    method: "GET",
    path: `${SCALE_SET_PREFIX}/virtualMachines/{virtualmachineIndex}/networkInterfaces/{networkInterfaceName}/ipConfigurations/{ipConfigurationName}`,
    operationId: "NetworkInterfaces_GetVirtualMachineScaleSetIpConfiguration",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-03-30";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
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

function scaleSetParams(scope: ScaleSetScope): Record<string, string> {
  return {
    subscriptionId: requireValue("subscriptionId", scope.subscriptionId),
    resourceGroupName: requireValue("resourceGroupName", scope.resourceGroupName),
    virtualMachineScaleSetName: requireValue(
      "virtualMachineScaleSetName",
      scope.virtualMachineScaleSetName
    ),
  };
}

function vmParams(scope: VmScope): Record<string, string> {
  return {
    ...scaleSetParams(scope),
    virtualmachineIndex: requireValue("virtualmachineIndex", scope.virtualmachineIndex),
  };
}

function nicParams(scope: NetworkInterfaceScope): Record<string, string> {
  return {
    ...vmParams(scope),
    networkInterfaceName: requireValue("networkInterfaceName", scope.networkInterfaceName),
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class NetworkInterfacesClient {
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

  private buildUrl(path: string, query: Record<string, string | undefined>): string {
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
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | undefined>
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers({ Accept: "application/json" });
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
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

  /** Gets all network interfaces in a virtual machine scale set. */
  async listVirtualMachineScaleSetNetworkInterfaces(
    scope: ScaleSetScope
  ): Promise<NetworkInterfaceListResult | undefined> {
    return this.request<NetworkInterfaceListResult | undefined>(
      "GET",
      buildPath(`${SCALE_SET_PREFIX}/networkInterfaces`, scaleSetParams(scope)),
      {}
    );
  }

  /** Gets information about all network interfaces in a VM of a scale set. */
  async listVirtualMachineScaleSetVMNetworkInterfaces(
    scope: VmScope
  ): Promise<NetworkInterfaceListResult | undefined> {
    return this.request<NetworkInterfaceListResult | undefined>(
      "GET",
      buildPath(`${SCALE_SET_PREFIX}/virtualMachines/{virtualmachineIndex}/networkInterfaces`, vmParams(scope)),
      {}
    );
  }

  /** Gets the specified network interface in a virtual machine scale set. */
  async getVirtualMachineScaleSetNetworkInterface(
    scope: NetworkInterfaceScope & ExpandParam
  ): Promise<NetworkInterface | undefined> {
    return this.request<NetworkInterface | undefined>(
      "GET",
      buildPath(
        `${SCALE_SET_PREFIX}/virtualMachines/{virtualmachineIndex}/networkInterfaces/{networkInterfaceName}`,
        nicParams(scope)
      ),
      { $expand: scope.expand }
    );
  }

  /** Gets the ip configurations of a network interface in a scale set. */
  async listVirtualMachineScaleSetIpConfigurations(
    scope: NetworkInterfaceScope & ExpandParam
  ): Promise<IpConfigurationListResult | undefined> {
    return this.request<IpConfigurationListResult | undefined>(
      "GET",
      buildPath(
        `${SCALE_SET_PREFIX}/virtualMachines/{virtualmachineIndex}/networkInterfaces/{networkInterfaceName}/ipConfigurations`,
        nicParams(scope)
      ),
      { $expand: scope.expand }
    );
  }

  /** Gets the specified ip configuration of a scale set network interface. */
  async getVirtualMachineScaleSetIpConfiguration(
    scope: IpConfigurationScope & ExpandParam
  ): Promise<NetworkInterfaceIpConfiguration | undefined> {
    return this.request<NetworkInterfaceIpConfiguration | undefined>(
      "GET",
      buildPath(
        `${SCALE_SET_PREFIX}/virtualMachines/{virtualmachineIndex}/networkInterfaces/{networkInterfaceName}/ipConfigurations/{ipConfigurationName}`,
        {
          ...nicParams(scope),
          ipConfigurationName: requireValue("ipConfigurationName", scope.ipConfigurationName),
        }
      ),
      { $expand: scope.expand }
    );
  }
}

export function createClient(options: ClientOptions = {}): NetworkInterfacesClient {
  return new NetworkInterfacesClient(options);
}
