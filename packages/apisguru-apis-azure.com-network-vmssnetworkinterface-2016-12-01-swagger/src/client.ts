/**
 * Zero-dependency TypeScript SDK for the Azure VMSS Network Interface API
 * (`apisguru-apis-azure.com-network-vmssnetworkinterface-2016-12-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const LIST_VMSS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/networkInterfaces";
const LIST_VMSS_VM_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines/{virtualmachineIndex}/networkInterfaces";
const GET_VMSS_NIC_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines/{virtualmachineIndex}/networkInterfaces/{networkInterfaceName}";

/** 100% of the operations defined in the VMSS network interface OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: LIST_VMSS_PATH,
    operationId: "NetworkInterfaces_ListVirtualMachineScaleSetNetworkInterfaces",
  },
  {
    method: "GET",
    path: LIST_VMSS_VM_PATH,
    operationId: "NetworkInterfaces_ListVirtualMachineScaleSetVMNetworkInterfaces",
  },
  {
    method: "GET",
    path: GET_VMSS_NIC_PATH,
    operationId: "NetworkInterfaces_GetVirtualMachineScaleSetNetworkInterface",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Reference to another Azure resource. */
export interface SubResource {
  readonly id?: string;
}

/** Base Azure resource shape shared by every tracked resource. */
export interface AzureResource extends SubResource {
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** A subnet reference attached to an IP configuration. */
export interface Subnet extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: SubnetPropertiesFormat;
}

/** Address prefixes of a subnet. */
export interface SubnetPropertiesFormat {
  readonly addressPrefix?: string;
  readonly provisioningState?: string;
  readonly resourceNavigationLinks?: readonly SubResource[];
}

/** A public IP address resource reference. */
export interface PublicIPAddress extends AzureResource {
  readonly etag?: string;
  readonly properties?: PublicIPAddressPropertiesFormat;
}

/** Properties of a public IP address. */
export interface PublicIPAddressPropertiesFormat {
  readonly dnsSettings?: Record<string, unknown>;
  readonly idleTimeoutInMinutes?: number;
  readonly ipAddress?: string;
  readonly provisioningState?: string;
  readonly publicIPAddressVersion?: string;
  readonly publicIPAllocationMethod?: string;
  readonly resourceGuid?: string;
}

/** An address pool of a load balancer backend. */
export interface BackendAddressPool extends SubResource {
  readonly etag?: string;
  readonly name?: string;
}

/** Inbound NAT rule of a load balancer. */
export interface InboundNatRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
}

/** An application security group reference. */
export interface ApplicationSecurityGroup extends AzureResource {
  readonly etag?: string;
}

/** Properties of a network interface IP configuration. */
export interface NetworkInterfaceIPConfigurationPropertiesFormat {
  readonly applicationGatewayBackendAddressPools?: readonly SubResource[];
  readonly applicationSecurityGroups?: readonly ApplicationSecurityGroup[];
  readonly loadBalancerBackendAddressPools?: readonly BackendAddressPool[];
  readonly loadBalancerInboundNatRules?: readonly InboundNatRule[];
  readonly primary?: boolean;
  readonly privateIPAddress?: string;
  readonly privateIPAddressVersion?: string;
  readonly privateIPAllocationMethod?: string;
  readonly provisioningState?: string;
  readonly publicIPAddress?: PublicIPAddress;
  readonly subnet?: Subnet;
}

/** An IP configuration of a network interface. */
export interface NetworkInterfaceIPConfiguration extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: NetworkInterfaceIPConfigurationPropertiesFormat;
}

/** DNS settings of a network interface. */
export interface NetworkInterfaceDnsSettings {
  readonly appliedDnsServers?: readonly string[];
  readonly dnsServers?: readonly string[];
  readonly internalDnsNameLabel?: string;
  readonly internalDomainNameSuffix?: string;
  readonly internalFqdn?: string;
}

/** A virtual machine reference of a network interface. */
export interface NetworkInterfaceVirtualMachine extends SubResource {
  readonly virtualMachineScaleSet?: SubResource;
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
  readonly resourceGuid?: string;
  readonly virtualMachine?: NetworkInterfaceVirtualMachine;
}

/** A network interface in a resource group. */
export interface NetworkInterface extends AzureResource {
  readonly etag?: string;
  readonly properties?: NetworkInterfacePropertiesFormat;
}

/** Response for the list-network-interface API call. */
export interface NetworkInterfaceListResult {
  readonly nextLink?: string;
  readonly value?: readonly NetworkInterface[];
}

/** Parameters accepted by {@link NetworkInterfacesClient.getVirtualMachineScaleSetNetworkInterface}. */
export interface GetNetworkInterfaceParams {
  /** Expands referenced resources. */
  readonly expand?: string;
}

/** Constructor options for {@link NetworkInterfacesClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2016-09-01`. */
  apiVersion?: string;
  /** Subscription id used by every operation. */
  subscriptionId?: string;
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
const DEFAULT_API_VERSION = "2016-09-01";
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
 * Typed client for the Azure virtual machine scale set network interface API.
 *
 * @example
 * const client = new NetworkInterfacesClient({ subscriptionId, token });
 * const page = await client.listVirtualMachineScaleSetNetworkInterfaces("rg1", "vmss1");
 */
export class NetworkInterfacesClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId ?? "";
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

  /** Resolve the subscription id, preferring the explicit argument. */
  private subscription(subscriptionId?: string): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (resolved.length === 0) {
      throw new Error("Missing path parameter: subscriptionId");
    }
    return resolved;
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/networkInterfaces`
   *
   * Gets all network interfaces in a virtual machine scale set.
   */
  async listVirtualMachineScaleSetNetworkInterfaces(
    resourceGroupName: string,
    virtualMachineScaleSetName: string,
    options: RequestOptions & { subscriptionId?: string } = {}
  ): Promise<NetworkInterfaceListResult> {
    const path = fillPath(LIST_VMSS_PATH, {
      subscriptionId: this.subscription(options.subscriptionId),
      resourceGroupName,
      virtualMachineScaleSetName,
    });
    return this.send<NetworkInterfaceListResult>("GET", path, { signal: options.signal });
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines/{virtualmachineIndex}/networkInterfaces`
   *
   * Gets information about all network interfaces in a virtual machine of a scale set.
   */
  async listVirtualMachineScaleSetVMNetworkInterfaces(
    resourceGroupName: string,
    virtualMachineScaleSetName: string,
    virtualmachineIndex: string,
    options: RequestOptions & { subscriptionId?: string } = {}
  ): Promise<NetworkInterfaceListResult> {
    const path = fillPath(LIST_VMSS_VM_PATH, {
      subscriptionId: this.subscription(options.subscriptionId),
      resourceGroupName,
      virtualMachineScaleSetName,
      virtualmachineIndex,
    });
    return this.send<NetworkInterfaceListResult>("GET", path, { signal: options.signal });
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines/{virtualmachineIndex}/networkInterfaces/{networkInterfaceName}`
   *
   * Get the specified network interface in a virtual machine scale set.
   */
  async getVirtualMachineScaleSetNetworkInterface(
    resourceGroupName: string,
    virtualMachineScaleSetName: string,
    virtualmachineIndex: string,
    networkInterfaceName: string,
    params: GetNetworkInterfaceParams = {},
    options: RequestOptions & { subscriptionId?: string } = {}
  ): Promise<NetworkInterface> {
    const path = fillPath(GET_VMSS_NIC_PATH, {
      subscriptionId: this.subscription(options.subscriptionId),
      resourceGroupName,
      virtualMachineScaleSetName,
      virtualmachineIndex,
      networkInterfaceName,
    });
    return this.send<NetworkInterface>("GET", path, {
      query: { "$expand": params.expand },
      signal: options.signal,
    });
  }

  /**
   * Follow `nextLink` until the list is exhausted and return every network interface.
   */
  async listAllVirtualMachineScaleSetNetworkInterfaces(
    resourceGroupName: string,
    virtualMachineScaleSetName: string,
    options: RequestOptions & { subscriptionId?: string } = {}
  ): Promise<readonly NetworkInterface[]> {
    const collected: NetworkInterface[] = [];
    let page = await this.listVirtualMachineScaleSetNetworkInterfaces(
      resourceGroupName,
      virtualMachineScaleSetName,
      options
    );
    collected.push(...(page.value ?? []));
    while (page.nextLink !== undefined && page.nextLink.length > 0) {
      const next: NetworkInterfaceListResult = await this.send<NetworkInterfaceListResult>(
        "GET",
        page.nextLink,
        { signal: options.signal, query: {} }
      );
      collected.push(...(next.value ?? []));
      page = next;
    }
    return collected;
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const isAbsolute = /^https?:\/\//.test(path);
    const url = isAbsolute
      ? this.buildUrl(new URL(path).pathname, { ...options.query, ...urlQuery(path) })
      : this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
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

function urlQuery(rawUrl: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of new URL(rawUrl).searchParams.entries()) {
    out[key] = value;
  }
  return out;
}

/** Convenience factory mirroring `new NetworkInterfacesClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkInterfacesClient {
  return new NetworkInterfacesClient(options);
}
