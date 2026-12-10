/**
 * Zero-dependency TypeScript SDK for the Azure VMSS network interfaces API
 * (`apisguru-apis-azure.com-network-vmssnetworkinterface-2015-06-15-swagger`).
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
  "/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}";

const VMSS_NETWORK_INTERFACES_PATH = `${VMSS_BASE}/networkInterfaces`;

const VMSS_VM_NETWORK_INTERFACES_PATH = `${VMSS_BASE}/virtualMachines/{virtualmachineIndex}/networkInterfaces`;

const VMSS_VM_NETWORK_INTERFACE_PATH = `${VMSS_VM_NETWORK_INTERFACES_PATH}/{networkInterfaceName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: VMSS_NETWORK_INTERFACES_PATH,
    operationId: "NetworkInterfaces_ListVirtualMachineScaleSetNetworkInterfaces",
  },
  {
    method: "GET",
    path: VMSS_VM_NETWORK_INTERFACES_PATH,
    operationId: "NetworkInterfaces_ListVirtualMachineScaleSetVMNetworkInterfaces",
  },
  {
    method: "GET",
    path: VMSS_VM_NETWORK_INTERFACE_PATH,
    operationId: "NetworkInterfaces_GetVirtualMachineScaleSetNetworkInterface",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base resource fields shared by every Azure resource. */
export interface BaseResource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Properties of a network interface resource. */
export interface NetworkInterfaceProperties {
  readonly etag?: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** A network interface in a resource group. */
export interface NetworkInterface extends BaseResource, NetworkInterfaceProperties {}

/** Pageable response for the list network interface operations. */
export interface NetworkInterfaceList {
  readonly nextLink?: string;
  readonly value?: readonly NetworkInterface[];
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

/** Options accepted by the scale-set wide list operation. */
export interface ListVirtualMachineScaleSetNetworkInterfacesParams {
  subscriptionId: string;
  resourceGroupName: string;
  virtualMachineScaleSetName: string;
  apiVersion?: string;
}

/** Options accepted by the per-virtual-machine list operation. */
export interface ListVirtualMachineScaleSetVMNetworkInterfacesParams {
  subscriptionId: string;
  resourceGroupName: string;
  virtualMachineScaleSetName: string;
  virtualmachineIndex: string;
  apiVersion?: string;
}

/** Options accepted by the single network interface get operation. */
export interface GetVirtualMachineScaleSetNetworkInterfaceParams {
  subscriptionId: string;
  resourceGroupName: string;
  virtualMachineScaleSetName: string;
  virtualmachineIndex: string;
  networkInterfaceName: string;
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
const DEFAULT_API_VERSION = "2015-06-15";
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
 * Typed client for the Azure VMSS network interfaces API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.listVirtualMachineScaleSetNetworkInterfaces({
 *   subscriptionId: "sub-1",
 *   resourceGroupName: "rg",
 *   virtualMachineScaleSetName: "vmss",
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
   * `GET .../virtualMachineScaleSets/{virtualMachineScaleSetName}/networkInterfaces`
   * — gets all network interfaces in a virtual machine scale set.
   */
  async listVirtualMachineScaleSetNetworkInterfaces(
    params: ListVirtualMachineScaleSetNetworkInterfacesParams,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceList> {
    const path = `${this.vmssPath(params)}/networkInterfaces`;
    return this.request<NetworkInterfaceList>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET .../virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines/{virtualmachineIndex}/networkInterfaces`
   * — gets information about all network interfaces in a virtual machine of a scale set.
   */
  async listVirtualMachineScaleSetVMNetworkInterfaces(
    params: ListVirtualMachineScaleSetVMNetworkInterfacesParams,
    options: RequestOptions = {}
  ): Promise<NetworkInterfaceList> {
    const path =
      `${this.vmssPath(params)}` +
      `/virtualMachines/${encodeSegment(params.virtualmachineIndex, "virtualmachineIndex")}` +
      "/networkInterfaces";
    return this.request<NetworkInterfaceList>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET .../virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines/{virtualmachineIndex}/networkInterfaces/{networkInterfaceName}`
   * — gets the specified network interface in a virtual machine scale set.
   */
  async getVirtualMachineScaleSetNetworkInterface(
    params: GetVirtualMachineScaleSetNetworkInterfaceParams,
    options: RequestOptions = {}
  ): Promise<NetworkInterface> {
    const path =
      `${this.vmssPath(params)}` +
      `/virtualMachines/${encodeSegment(params.virtualmachineIndex, "virtualmachineIndex")}` +
      `/networkInterfaces/${encodeSegment(params.networkInterfaceName, "networkInterfaceName")}`;
    return this.request<NetworkInterface>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  private vmssPath(params: {
    subscriptionId: string;
    resourceGroupName: string;
    virtualMachineScaleSetName: string;
  }): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/microsoft.Compute/virtualMachineScaleSets/" +
      `${encodeSegment(params.virtualMachineScaleSetName, "virtualMachineScaleSetName")}`
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);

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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
