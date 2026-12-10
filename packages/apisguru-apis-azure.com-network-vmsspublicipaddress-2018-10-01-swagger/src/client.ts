/**
 * Zero-dependency TypeScript SDK for the Azure VMSS Public IP Addresses API
 * (`apisguru-apis-azure.com-network-vmsspublicipaddress-2018-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const VMSS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}";
const VM_IPCONFIG_BASE =
  `${VMSS_BASE}/virtualMachines/{virtualmachineIndex}` +
  "/networkInterfaces/{networkInterfaceName}/ipconfigurations/{ipConfigurationName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: `${VMSS_BASE}/publicipaddresses`,
    operationId: "PublicIPAddresses_ListVirtualMachineScaleSetPublicIPAddresses",
  },
  {
    method: "GET",
    path: `${VM_IPCONFIG_BASE}/publicipaddresses`,
    operationId: "PublicIPAddresses_ListVirtualMachineScaleSetVMPublicIPAddresses",
  },
  {
    method: "GET",
    path: `${VM_IPCONFIG_BASE}/publicipaddresses/{publicIpAddressName}`,
    operationId: "PublicIPAddresses_GetVirtualMachineScaleSetPublicIPAddress",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** SKU of a public IP address. */
export interface PublicIPAddressSku {
  readonly name?: "Basic" | "Standard";
}

/** DNS settings of a public IP address. */
export interface PublicIPAddressDnsSettings {
  readonly domainNameLabel?: string;
  readonly fqdn?: string;
  readonly reverseFqdn?: string;
}

/** Reference to another Azure resource by id. */
export interface SubResource {
  readonly id?: string;
}

/** Properties of a public IP address resource. */
export interface PublicIPAddressPropertiesFormat {
  readonly ipAddress?: string;
  readonly publicIPAddressVersion?: "IPv4" | "IPv6";
  readonly publicIPAllocationMethod?: "Static" | "Dynamic";
  readonly idleTimeoutInMinutes?: number;
  readonly provisioningState?: string;
  readonly ipConfiguration?: SubResource;
  readonly dnsSettings?: PublicIPAddressDnsSettings;
}

/** Public IP address resource. */
export interface PublicIPAddress {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
  readonly zones?: readonly string[];
  readonly sku?: PublicIPAddressSku;
  readonly properties?: PublicIPAddressPropertiesFormat;
}

/** Response for a list of public IP addresses. */
export interface PublicIPAddressListResult {
  readonly value?: readonly PublicIPAddress[];
  readonly nextLink?: string;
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

/** Path parameters shared by the scale-set level operations. */
export interface ScaleSetParams {
  subscriptionId: string;
  resourceGroupName: string;
  virtualMachineScaleSetName: string;
  apiVersion?: string;
}

/** Path parameters shared by the virtual machine IP configuration operations. */
export interface VmIpConfigurationParams extends ScaleSetParams {
  virtualmachineIndex: string;
  networkInterfaceName: string;
  ipConfigurationName: string;
}

/** Options accepted by the single public IP address operation. */
export interface GetVmssPublicIPAddressParams extends VmIpConfigurationParams {
  publicIpAddressName: string;
  /** Expands referenced resources. */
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
 * Typed client for the Azure VMSS Public IP Addresses API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const ips = await client.listVirtualMachineScaleSetPublicIPAddresses({ ... });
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

  /**
   * `GET .../publicipaddresses` — gets information about all public IP addresses
   * on a virtual machine scale set level.
   */
  async listVirtualMachineScaleSetPublicIPAddresses(
    params: ScaleSetParams,
    options: RequestOptions = {}
  ): Promise<PublicIPAddressListResult> {
    return this.request<PublicIPAddressListResult>(
      "GET",
      `${scaleSetPath(params)}/publicipaddresses`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /**
   * `GET .../ipconfigurations/{ipConfigurationName}/publicipaddresses` — gets
   * information about all public IP addresses in a virtual machine IP configuration.
   */
  async listVirtualMachineScaleSetVMPublicIPAddresses(
    params: VmIpConfigurationParams,
    options: RequestOptions = {}
  ): Promise<PublicIPAddressListResult> {
    return this.request<PublicIPAddressListResult>(
      "GET",
      `${vmIpConfigurationPath(params)}/publicipaddresses`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /**
   * `GET .../publicipaddresses/{publicIpAddressName}` — get the specified public
   * IP address in a virtual machine scale set.
   */
  async getVirtualMachineScaleSetPublicIPAddress(
    params: GetVmssPublicIPAddressParams,
    options: RequestOptions = {}
  ): Promise<PublicIPAddress> {
    return this.request<PublicIPAddress>(
      "GET",
      `${vmIpConfigurationPath(params)}/publicipaddresses/${encodeSegment(
        params.publicIpAddressName,
        "publicIpAddressName"
      )}`,
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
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
          await sleep(retryDelay(response, attempt, this.baseDelayMs));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

function scaleSetPath(params: ScaleSetParams): string {
  return (
    `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
    `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
    "/providers/Microsoft.Compute/virtualMachineScaleSets/" +
    encodeSegment(params.virtualMachineScaleSetName, "virtualMachineScaleSetName")
  );
}

function vmIpConfigurationPath(params: VmIpConfigurationParams): string {
  return (
    `${scaleSetPath(params)}` +
    `/virtualMachines/${encodeSegment(params.virtualmachineIndex, "virtualmachineIndex")}` +
    `/networkInterfaces/${encodeSegment(params.networkInterfaceName, "networkInterfaceName")}` +
    `/ipconfigurations/${encodeSegment(params.ipConfigurationName, "ipConfigurationName")}`
  );
}

function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
