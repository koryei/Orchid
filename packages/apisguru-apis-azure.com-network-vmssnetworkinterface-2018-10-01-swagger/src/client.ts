/**
 * Zero-dependency TypeScript SDK for the Azure Network management API
 * (virtual machine scale set network interfaces, `2018-10-01`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BASE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}";

const VM_PREFIX = `${BASE_PREFIX}/virtualMachines/{virtualmachineIndex}/networkInterfaces`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: `${BASE_PREFIX}/networkInterfaces`,
    operationId: "NetworkInterfaces_ListVirtualMachineScaleSetNetworkInterfaces",
  },
  {
    method: "GET",
    path: VM_PREFIX,
    operationId: "NetworkInterfaces_ListVirtualMachineScaleSetVMNetworkInterfaces",
  },
  {
    method: "GET",
    path: `${VM_PREFIX}/{networkInterfaceName}`,
    operationId: "NetworkInterfaces_GetVirtualMachineScaleSetNetworkInterface",
  },
  {
    method: "GET",
    path: `${VM_PREFIX}/{networkInterfaceName}/ipConfigurations`,
    operationId: "NetworkInterfaces_ListVirtualMachineScaleSetIpConfigurations",
  },
  {
    method: "GET",
    path: `${VM_PREFIX}/{networkInterfaceName}/ipConfigurations/{ipConfigurationName}`,
    operationId: "NetworkInterfaces_GetVirtualMachineScaleSetIpConfiguration",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common ARM resource envelope fields. */
export interface ResourceBase {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** IP configuration properties of a network interface. */
export interface NetworkInterfaceIPConfigurationPropertiesFormat {
  readonly primary?: boolean;
  readonly privateIPAddress?: string;
  readonly privateIPAddressVersion?: string;
  readonly privateIPAllocationMethod?: string;
  readonly provisioningState?: string;
  readonly publicIPAddress?: SubResource;
  readonly subnet?: SubResource;
  readonly loadBalancerBackendAddressPools?: readonly SubResource[];
  readonly loadBalancerInboundNatRules?: readonly SubResource[];
}

/** IP configuration of a network interface. */
export interface NetworkInterfaceIPConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: NetworkInterfaceIPConfigurationPropertiesFormat;
}

/** DNS settings of a network interface. */
export interface NetworkInterfaceDnsSettings {
  readonly appliedDnsServers?: readonly string[];
  readonly dnsServers?: readonly string[];
  readonly internalDomainNameSuffix?: string;
}

/** Properties of a network interface. */
export interface NetworkInterfacePropertiesFormat {
  readonly dnsSettings?: NetworkInterfaceDnsSettings;
  readonly enableAcceleratedNetworking?: boolean;
  readonly enableIPForwarding?: boolean;
  readonly ipConfigurations?: readonly NetworkInterfaceIPConfiguration[];
  readonly macAddress?: string;
  readonly networkSecurityGroup?: SubResource;
  readonly primary?: boolean;
  readonly provisioningState?: string;
  readonly virtualMachine?: SubResource;
}

/** A network interface in a resource group. */
export interface NetworkInterface extends ResourceBase {
  readonly etag?: string;
  readonly properties?: NetworkInterfacePropertiesFormat;
}

/** Response for the ListNetworkInterface API service call. */
export interface NetworkInterfaceListResult {
  readonly nextLink?: string;
  readonly value?: readonly NetworkInterface[];
}

/** Response for list ip configurations API service call. */
export interface NetworkInterfaceIPConfigurationListResult {
  readonly nextLink?: string;
  readonly value?: readonly NetworkInterfaceIPConfiguration[];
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

/** Path parameters shared by the virtual machine scale set network interface paths. */
export interface VmssNetworkInterfacePathParams {
  subscriptionId: string;
  resourceGroupName: string;
  virtualMachineScaleSetName: string;
}

/** Path parameters addressing one virtual machine inside a scale set. */
export interface VmssVmPathParams extends VmssNetworkInterfacePathParams {
  virtualmachineIndex: string;
}

/** Path parameters addressing one network interface of a scale set virtual machine. */
export interface VmssNetworkInterfaceNameParams extends VmssVmPathParams {
  networkInterfaceName: string;
}

/** Path parameters addressing one ip configuration of a network interface. */
export interface VmssIpConfigurationParams extends VmssNetworkInterfaceNameParams {
  ipConfigurationName: string;
}

/** Query/expand options accepted by every list operation. */
export interface ListParams {
  apiVersion?: string;
}

/** Options accepted by the single network interface operations. */
export interface GetNetworkInterfaceParams extends VmssNetworkInterfaceNameParams {
  apiVersion?: string;
  expand?: string;
}

/** Options accepted by the ip configuration list operation. */
export interface ListIpConfigurationsParams extends VmssNetworkInterfaceNameParams {
  apiVersion?: string;
  expand?: string;
}

/** Options accepted by the single ip configuration operation. */
export interface GetIpConfigurationParams extends VmssIpConfigurationParams {
  apiVersion?: string;
  expand?: string;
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
 * Typed client for the Azure Network management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const interfaces = await client.listVirtualMachineScaleSetNetworkInterfaces({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg1",
 *   virtualMachineScaleSetName: "vmss1",
 * });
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
    if (relative.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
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

  /** `GET .../virtualMachineScaleSets/{name}/networkInterfaces` — all network interfaces of a scale set. */
  async listVirtualMachineScaleSetNetworkInterfaces(
    params: VmssNetworkInterfacePathParams & ListParams,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceListResult> {
    return this.request<NetworkInterfaceListResult>(
      `${this.vmssPath(params)}/networkInterfaces`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET .../virtualMachines/{index}/networkInterfaces` — all network interfaces of one scale set VM. */
  async listVirtualMachineScaleSetVMNetworkInterfaces(
    params: VmssVmPathParams & ListParams,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceListResult> {
    return this.request<NetworkInterfaceListResult>(
      this.vmPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET .../virtualMachines/{index}/networkInterfaces/{name}` — one network interface. */
  async getVirtualMachineScaleSetNetworkInterface(
    params: GetNetworkInterfaceParams,
    options: RequestOptions = {}
  ): Promise<NetworkInterface> {
    return this.request<NetworkInterface>(
      this.nicPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      options
    );
  }

  /** `GET .../networkInterfaces/{name}/ipConfigurations` — ip configurations of a network interface. */
  async listVirtualMachineScaleSetIpConfigurations(
    params: ListIpConfigurationsParams,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceIPConfigurationListResult> {
    return this.request<NetworkInterfaceIPConfigurationListResult>(
      `${this.nicPath(params)}/ipConfigurations`,
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      options
    );
  }

  /** `GET .../ipConfigurations/{name}` — one ip configuration of a network interface. */
  async getVirtualMachineScaleSetIpConfiguration(
    params: GetIpConfigurationParams,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceIPConfiguration> {
    return this.request<NetworkInterfaceIPConfiguration>(
      `${this.nicPath(params)}/ipConfigurations/${encodeSegment(params.ipConfigurationName, "ipConfigurationName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      options
    );
  }

  private vmssPath(params: VmssNetworkInterfacePathParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/microsoft.Compute/virtualMachineScaleSets" +
      `/${encodeSegment(params.virtualMachineScaleSetName, "virtualMachineScaleSetName")}`
    );
  }

  private vmPath(params: VmssVmPathParams): string {
    return (
      `${this.vmssPath(params)}/virtualMachines` +
      `/${encodeSegment(params.virtualmachineIndex, "virtualmachineIndex")}/networkInterfaces`
    );
  }

  private nicPath(params: VmssNetworkInterfaceNameParams): string {
    return `${this.vmPath(params)}/${encodeSegment(params.networkInterfaceName, "networkInterfaceName")}`;
  }

  private async request<T>(
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const method = "GET";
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

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
