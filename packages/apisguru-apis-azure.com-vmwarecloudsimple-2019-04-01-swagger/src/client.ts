/**
 * Zero-dependency TypeScript SDK for the Azure VMwareCloudSimple Resource
 * Provider (`apisguru-apis-azure.com-vmwarecloudsimple-2019-04-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.VMwareCloudSimple/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/dedicatedCloudNodes",
    operationId: "DedicatedCloudNodes_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/dedicatedCloudServices",
    operationId: "DedicatedCloudServices_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}/availabilities",
    operationId: "SkusAvailability_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}/operationResults/{operationId}",
    operationId: "Operations_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}/privateClouds",
    operationId: "PrivateClouds_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}/privateClouds/{pcName}",
    operationId: "PrivateClouds_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}/privateClouds/{pcName}/customizationPolicies",
    operationId: "customizationPolicies_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}/privateClouds/{pcName}/customizationPolicies/{customizationPolicyName}",
    operationId: "customizationPolicies_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}/privateClouds/{pcName}/resourcePools",
    operationId: "ResourcePools_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}/privateClouds/{pcName}/resourcePools/{resourcePoolName}",
    operationId: "ResourcePools_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}/privateClouds/{pcName}/virtualMachineTemplates",
    operationId: "VirtualMachineTemplates_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}/privateClouds/{pcName}/virtualMachineTemplates/{virtualMachineTemplateName}",
    operationId: "VirtualMachineTemplates_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}/privateClouds/{pcName}/virtualNetworks",
    operationId: "VirtualNetworks_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}/privateClouds/{pcName}/virtualNetworks/{virtualNetworkName}",
    operationId: "VirtualNetworks_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}/usages",
    operationId: "Usages_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/virtualMachines",
    operationId: "VirtualMachines_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/dedicatedCloudNodes",
    operationId: "DedicatedCloudNodes_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/dedicatedCloudNodes/{dedicatedCloudNodeName}",
    operationId: "DedicatedCloudNodes_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/dedicatedCloudNodes/{dedicatedCloudNodeName}",
    operationId: "DedicatedCloudNodes_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/dedicatedCloudNodes/{dedicatedCloudNodeName}",
    operationId: "DedicatedCloudNodes_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/dedicatedCloudNodes/{dedicatedCloudNodeName}",
    operationId: "DedicatedCloudNodes_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/dedicatedCloudServices",
    operationId: "DedicatedCloudServices_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/dedicatedCloudServices/{dedicatedCloudServiceName}",
    operationId: "DedicatedCloudServices_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/dedicatedCloudServices/{dedicatedCloudServiceName}",
    operationId: "DedicatedCloudServices_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/dedicatedCloudServices/{dedicatedCloudServiceName}",
    operationId: "DedicatedCloudServices_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/dedicatedCloudServices/{dedicatedCloudServiceName}",
    operationId: "DedicatedCloudServices_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/virtualMachines",
    operationId: "VirtualMachines_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/virtualMachines/{virtualMachineName}",
    operationId: "VirtualMachines_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/virtualMachines/{virtualMachineName}",
    operationId: "VirtualMachines_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/virtualMachines/{virtualMachineName}",
    operationId: "VirtualMachines_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/virtualMachines/{virtualMachineName}",
    operationId: "VirtualMachines_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/virtualMachines/{virtualMachineName}/start",
    operationId: "VirtualMachines_Start",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VMwareCloudSimple/virtualMachines/{virtualMachineName}/stop",
    operationId: "VirtualMachines_Stop",
  },
];
/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form Azure tags. */
export interface Tags {
  readonly [key: string]: string;
}

/** The purchase SKU for CloudSimple paid resources. */
export interface Sku {
  readonly capacity?: string;
  readonly description?: string;
  readonly family?: string;
  readonly name: string;
  readonly tier?: string;
}

/** Human readable SKU identity. */
export interface SkuDescription {
  readonly id: string;
  readonly name: string;
}

/** Resource pool (vSphere resource pool) model. */
export interface ResourcePool {
  readonly id: string;
  readonly location?: string;
  readonly name?: string;
  readonly privateCloudId?: string;
  readonly properties?: { readonly fullName?: string };
  readonly type?: string;
}

/** Virtual network (vSphere port group) model. */
export interface VirtualNetwork {
  readonly assignable?: boolean;
  readonly id: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: { readonly privateCloudId?: string };
  readonly type?: string;
}

/** Virtual disk controller. */
export interface VirtualDiskController {
  readonly id?: string;
  readonly name?: string;
  readonly subType?: string;
  readonly type?: string;
}

/** Virtual disk. */
export interface VirtualDisk {
  readonly controllerId: string;
  readonly independenceMode: "persistent" | "independent_persistent" | "independent_nonpersistent";
  readonly totalSize: number;
  readonly virtualDiskId?: string;
  readonly virtualDiskName?: string;
}

/** Virtual NIC. */
export interface VirtualNic {
  readonly customization?: GuestOsNicCustomization;
  readonly ipAddresses?: readonly string[];
  readonly macAddress?: string;
  readonly network: VirtualNetwork;
  readonly nicType: "E1000" | "E1000E" | "PCNET32" | "VMXNET" | "VMXNET2" | "VMXNET3";
  readonly powerOnBoot?: boolean;
  readonly virtualNicId?: string;
  readonly virtualNicName?: string;
}

/** Guest OS NIC customization. */
export interface GuestOsNicCustomization {
  readonly allocation?: "static" | "dynamic";
  readonly dnsServers?: readonly string[];
  readonly gateway?: readonly string[];
  readonly ipAddress?: string;
  readonly mask?: string;
  readonly primaryWinsServer?: string;
  readonly secondaryWinsServer?: string;
}

/** Guest OS customization. */
export interface GuestOsCustomization {
  readonly dnsServers?: readonly string[];
  readonly hostName?: string;
  readonly password?: string;
  readonly policyId?: string;
  readonly username?: string;
}

/** Properties of a virtual machine. */
export interface VirtualMachineProperties {
  readonly amountOfRam: number;
  readonly controllers?: readonly VirtualDiskController[];
  readonly customization?: GuestOsCustomization;
  readonly disks?: readonly VirtualDisk[];
  readonly dnsname?: string;
  readonly exposeToGuestVM?: boolean;
  readonly folder?: string;
  readonly guestOS?: string;
  readonly guestOSType?: "linux" | "windows" | "other";
  readonly nics?: readonly VirtualNic[];
  readonly numberOfCores: number;
  readonly password?: string;
  readonly privateCloudId: string;
  readonly provisioningState?: string;
  readonly publicIP?: string;
  readonly resourcePool?: ResourcePool;
  readonly status?: "running" | "suspended" | "poweredoff" | "updating" | "deallocating" | "deleting";
  readonly templateId?: string;
  readonly username?: string;
  readonly vSphereNetworks?: readonly string[];
  readonly vmId?: string;
  readonly vmwaretools?: string;
}

/** Virtual machine model. */
export interface VirtualMachine {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: VirtualMachineProperties;
  readonly tags?: Tags;
  readonly type?: string;
}

/** Dedicated cloud node properties. */
export interface DedicatedCloudNodeProperties {
  readonly availabilityZoneId: string;
  readonly availabilityZoneName?: string;
  readonly cloudRackName?: string;
  readonly created?: string;
  readonly nodesCount: number;
  readonly placementGroupId: string;
  readonly placementGroupName?: string;
  readonly privateCloudId?: string;
  readonly privateCloudName?: string;
  readonly provisioningState?: string;
  readonly purchaseId: string;
  readonly skuDescription?: SkuDescription;
  readonly status?: "unused" | "used";
  readonly vmwareClusterName?: string;
}

/** Dedicated cloud node model. */
export interface DedicatedCloudNode {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: DedicatedCloudNodeProperties;
  readonly sku?: Sku;
  readonly tags?: Tags;
  readonly type?: string;
}

/** Dedicated cloud service properties. */
export interface DedicatedCloudServiceProperties {
  readonly gatewaySubnet: string;
  readonly isAccountOnboarded?: "notOnBoarded" | "onBoarded" | "onBoardingFailed" | "onBoarding";
  readonly nodes?: number;
  readonly serviceURL?: string;
}

/** Dedicated cloud service model. */
export interface DedicatedCloudService {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: DedicatedCloudServiceProperties;
  readonly tags?: Tags;
  readonly type?: string;
}

/** Private cloud properties. */
export interface PrivateCloudProperties {
  readonly availabilityZoneId?: string;
  readonly availabilityZoneName?: string;
  readonly clustersNumber?: number;
  readonly createdBy?: string;
  readonly createdOn?: string;
  readonly dnsServers?: readonly string[];
  readonly expires?: string;
  readonly nsxType?: string;
  readonly placementGroupId?: string;
  readonly placementGroupName?: string;
  readonly privateCloudId?: string;
  readonly resourcePools?: readonly ResourcePool[];
  readonly state?: string;
  readonly totalCpuCores?: number;
  readonly totalNodes?: number;
  readonly totalRam?: number;
  readonly totalStorage?: number;
  readonly type?: string;
  readonly vSphereVersion?: string;
  readonly vcenterFqdn?: string;
  readonly vcenterRefid?: string;
  readonly virtualMachineTemplates?: readonly VirtualMachineTemplate[];
  readonly virtualNetworks?: readonly VirtualNetwork[];
  readonly vrOpsEnabled?: boolean;
}

/** Private cloud model. */
export interface PrivateCloud {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: PrivateCloudProperties;
  readonly type?: "Microsoft.VMwareCloudSimple/privateClouds";
}

/** Virtual machine template properties. */
export interface VirtualMachineTemplateProperties {
  readonly amountOfRam?: number;
  readonly controllers?: readonly VirtualDiskController[];
  readonly description?: string;
  readonly disks?: readonly VirtualDisk[];
  readonly exposeToGuestVM?: boolean;
  readonly guestOS?: string;
  readonly guestOSType?: string;
  readonly nics?: readonly VirtualNic[];
  readonly numberOfCores?: number;
  readonly path?: string;
  readonly privateCloudId: string;
  readonly vSphereNetworks?: readonly string[];
  readonly vSphereTags?: readonly string[];
  readonly vmwaretools?: string;
}

/** Virtual machine template model. */
export interface VirtualMachineTemplate {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: VirtualMachineTemplateProperties;
  readonly type?: string;
}

/** Customization policy model. */
export interface CustomizationPolicy {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: {
    readonly description?: string;
    readonly privateCloudId?: string;
    readonly specification?: {
      readonly identity?: {
        readonly data?: string;
        readonly hostName?: { readonly name?: string; readonly type?: string };
        readonly type?: "WINDOWS_TEXT" | "WINDOWS" | "LINUX";
        readonly userData?: { readonly isPasswordPredefined?: boolean };
      };
      readonly nicSettings?: readonly {
        readonly adapter?: {
          readonly gateway?: readonly string[];
          readonly ip?: { readonly argument?: string; readonly ipAddress?: string; readonly type?: string };
          readonly subnetMask?: string;
        };
        readonly macAddress?: string;
      }[];
    };
    readonly type?: "LINUX" | "WINDOWS";
    readonly version?: string;
  };
  readonly type?: string;
}

/** Async operation resource. */
export interface OperationResource {
  readonly endTime?: string;
  readonly error?: { readonly code?: string; readonly message?: string };
  readonly id?: string;
  readonly name?: string;
  readonly startTime?: string;
  readonly status?: string;
}

/** One available Addons-style operation entry. */
export interface AvailableOperation {
  readonly display?: {
    readonly description?: string;
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly isDataAction?: boolean;
  readonly name?: string;
  readonly origin?: "user" | "system" | "user,system";
  readonly properties?: {
    readonly serviceSpecification?: {
      readonly metricSpecifications?: readonly {
        readonly aggregationType: "Average" | "Total";
        readonly displayDescription: string;
        readonly displayName: string;
        readonly name: string;
        readonly unit: string;
      }[];
    };
  };
}

/** SKU availability entry. */
export interface SkuAvailability {
  readonly dedicatedAvailabilityZoneId?: string;
  readonly dedicatedAvailabilityZoneName?: string;
  readonly dedicatedPlacementGroupId?: string;
  readonly dedicatedPlacementGroupName?: string;
  readonly limit: number;
  readonly resourceType?: string;
  readonly skuId?: string;
  readonly skuName?: string;
}

/** Usage entry. */
export interface Usage {
  readonly currentValue: number;
  readonly limit: number;
  readonly name?: { readonly localizedValue?: string; readonly value?: string };
  readonly unit?: "Count" | "Bytes" | "Seconds" | "Percent" | "CountPerSecond" | "BytesPerSecond";
}

/** General purpose list response envelope. */
export interface ListResponse<T> {
  readonly nextLink?: string;
  readonly value?: readonly T[];
}

/** General error body. */
export interface CsrpErrorBody {
  readonly code?: string;
  readonly details?: readonly CsrpErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

/** General error envelope returned by the provider. */
export interface CsrpError {
  readonly error?: CsrpErrorBody;
}

/** General patch payload accepted by PATCH operations. */
export interface PatchPayload {
  readonly tags?: Tags;
}

/** Body accepted by the stop operation. */
export interface VirtualMachineStopMode {
  readonly mode?: "reboot" | "suspend" | "shutdown" | "poweroff";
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

/** Pagination query parameters shared by the list operations. */
export interface ListParams {
  readonly filter?: string;
  readonly top?: number;
  readonly skipToken?: string;
  readonly apiVersion?: string;
}

/** Path parameters identifying a resource group scoped resource. */
export interface ResourceGroupParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly apiVersion?: string;
}

/** Path parameters identifying a private cloud scoped resource. */
export interface PrivateCloudParams {
  readonly subscriptionId: string;
  readonly regionId: string;
  readonly pcName: string;
  readonly apiVersion?: string;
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
const DEFAULT_API_VERSION = "2019-04-01";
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
 * Typed client for the Azure VMwareCloudSimple Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const machines = await client.virtualMachinesListByResourceGroup({ subscriptionId: "s", resourceGroupName: "rg" });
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

  /** `GET /providers/Microsoft.VMwareCloudSimple/operations` — list provider operations. */
  async operationsList(
    params: { apiVersion?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListResponse<AvailableOperation>> {
    return this.request<ListResponse<AvailableOperation>>(
      "GET",
      "/providers/Microsoft.VMwareCloudSimple/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/.../dedicatedCloudNodes` — list nodes in a subscription. */
  async dedicatedCloudNodesListBySubscription(
    params: { subscriptionId: string } & ListParams,
    options: RequestOptions = {}
  ): Promise<ListResponse<DedicatedCloudNode>> {
    return this.request<ListResponse<DedicatedCloudNode>>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.VMwareCloudSimple/dedicatedCloudNodes`,
      this.listQuery(params),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/.../dedicatedCloudServices` — list services in a subscription. */
  async dedicatedCloudServicesListBySubscription(
    params: { subscriptionId: string } & ListParams,
    options: RequestOptions = {}
  ): Promise<ListResponse<DedicatedCloudService>> {
    return this.request<ListResponse<DedicatedCloudService>>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.VMwareCloudSimple/dedicatedCloudServices`,
      this.listQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../locations/{regionId}/availabilities` — list available SKUs in a region. */
  async skusAvailabilityList(
    params: { subscriptionId: string; regionId: string; skuId?: string; apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<ListResponse<SkuAvailability>> {
    return this.request<ListResponse<SkuAvailability>>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.VMwareCloudSimple/locations/${encodeSegment(params.regionId, "regionId")}/availabilities`,
      { skuId: params.skuId, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../locations/{regionId}/operationResults/{operationId}` — get an async operation. */
  async operationsGet(
    params: {
      subscriptionId: string;
      regionId: string;
      operationId: string;
      referer?: string;
      apiVersion?: string;
    },
    options: RequestOptions = {}
  ): Promise<OperationResource | undefined> {
    return this.request<OperationResource | undefined>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.VMwareCloudSimple/locations/${encodeSegment(params.regionId, "regionId")}/operationResults/${encodeSegment(params.operationId, "operationId")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      { ...options, referer: params.referer }
    );
  }

  /** `GET .../locations/{regionId}/privateClouds` — list private clouds in a region. */
  async privateCloudsList(
    params: { subscriptionId: string; regionId: string; apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<ListResponse<PrivateCloud>> {
    return this.request<ListResponse<PrivateCloud>>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.VMwareCloudSimple/locations/${encodeSegment(params.regionId, "regionId")}/privateClouds`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../privateClouds/{pcName}` — get a private cloud by name. */
  async privateCloudsGet(params: PrivateCloudParams, options: RequestOptions = {}): Promise<PrivateCloud> {
    return this.request<PrivateCloud>(
      "GET",
      `${this.privateCloudPath(params)}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../privateClouds/{pcName}/customizationPolicies` — list customization policies. */
  async customizationPoliciesList(
    params: PrivateCloudParams & { filter?: string },
    options: RequestOptions = {}
  ): Promise<ListResponse<CustomizationPolicy>> {
    return this.request<ListResponse<CustomizationPolicy>>(
      "GET",
      `${this.privateCloudPath(params)}/customizationPolicies`,
      { "$filter": params.filter, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../customizationPolicies/{customizationPolicyName}` — get a customization policy. */
  async customizationPoliciesGet(
    params: PrivateCloudParams & { customizationPolicyName: string },
    options: RequestOptions = {}
  ): Promise<CustomizationPolicy> {
    return this.request<CustomizationPolicy>(
      "GET",
      `${this.privateCloudPath(params)}/customizationPolicies/${encodeSegment(params.customizationPolicyName, "customizationPolicyName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../privateClouds/{pcName}/resourcePools` — list resource pools. */
  async resourcePoolsList(params: PrivateCloudParams, options: RequestOptions = {}): Promise<ListResponse<ResourcePool>> {
    return this.request<ListResponse<ResourcePool>>(
      "GET",
      `${this.privateCloudPath(params)}/resourcePools`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourcePools/{resourcePoolName}` — get a resource pool. */
  async resourcePoolsGet(
    params: PrivateCloudParams & { resourcePoolName: string },
    options: RequestOptions = {}
  ): Promise<ResourcePool> {
    return this.request<ResourcePool>(
      "GET",
      `${this.privateCloudPath(params)}/resourcePools/${encodeSegment(params.resourcePoolName, "resourcePoolName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../virtualMachineTemplates` — list VM templates of a resource pool. */
  async virtualMachineTemplatesList(
    params: PrivateCloudParams & { resourcePoolName: string },
    options: RequestOptions = {}
  ): Promise<ListResponse<VirtualMachineTemplate>> {
    return this.request<ListResponse<VirtualMachineTemplate>>(
      "GET",
      `${this.privateCloudPath(params)}/virtualMachineTemplates`,
      { resourcePoolName: params.resourcePoolName, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../virtualMachineTemplates/{virtualMachineTemplateName}` — get a VM template. */
  async virtualMachineTemplatesGet(
    params: PrivateCloudParams & { virtualMachineTemplateName: string },
    options: RequestOptions = {}
  ): Promise<VirtualMachineTemplate> {
    return this.request<VirtualMachineTemplate>(
      "GET",
      `${this.privateCloudPath(params)}/virtualMachineTemplates/${encodeSegment(params.virtualMachineTemplateName, "virtualMachineTemplateName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks` — list virtual networks of a resource pool. */
  async virtualNetworksList(
    params: PrivateCloudParams & { resourcePoolName: string },
    options: RequestOptions = {}
  ): Promise<ListResponse<VirtualNetwork>> {
    return this.request<ListResponse<VirtualNetwork>>(
      "GET",
      `${this.privateCloudPath(params)}/virtualNetworks`,
      { resourcePoolName: params.resourcePoolName, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../virtualNetworks/{virtualNetworkName}` — get a virtual network. */
  async virtualNetworksGet(
    params: PrivateCloudParams & { virtualNetworkName: string },
    options: RequestOptions = {}
  ): Promise<VirtualNetwork> {
    return this.request<VirtualNetwork>(
      "GET",
      `${this.privateCloudPath(params)}/virtualNetworks/${encodeSegment(params.virtualNetworkName, "virtualNetworkName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../locations/{regionId}/usages` — list usages in a region. */
  async usagesList(
    params: { subscriptionId: string; regionId: string; filter?: string; apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<ListResponse<Usage>> {
    return this.request<ListResponse<Usage>>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.VMwareCloudSimple/locations/${encodeSegment(params.regionId, "regionId")}/usages`,
      { "$filter": params.filter, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/.../virtualMachines` — list VMs in a subscription. */
  async virtualMachinesListBySubscription(
    params: { subscriptionId: string } & ListParams,
    options: RequestOptions = {}
  ): Promise<ListResponse<VirtualMachine>> {
    return this.request<ListResponse<VirtualMachine>>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.VMwareCloudSimple/virtualMachines`,
      this.listQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/.../dedicatedCloudNodes` — list nodes in a RG. */
  async dedicatedCloudNodesListByResourceGroup(
    params: ResourceGroupParams & ListParams,
    options: RequestOptions = {}
  ): Promise<ListResponse<DedicatedCloudNode>> {
    return this.request<ListResponse<DedicatedCloudNode>>(
      "GET",
      `${this.resourceGroupPath(params)}/dedicatedCloudNodes`,
      this.listQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE .../dedicatedCloudNodes/{dedicatedCloudNodeName}` — delete a node. */
  async dedicatedCloudNodesDelete(
    params: ResourceGroupParams & { dedicatedCloudNodeName: string },
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      `${this.resourceGroupPath(params)}/dedicatedCloudNodes/${encodeSegment(params.dedicatedCloudNodeName, "dedicatedCloudNodeName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../dedicatedCloudNodes/{dedicatedCloudNodeName}` — get a node. */
  async dedicatedCloudNodesGet(
    params: ResourceGroupParams & { dedicatedCloudNodeName: string },
    options: RequestOptions = {}
  ): Promise<DedicatedCloudNode> {
    return this.request<DedicatedCloudNode>(
      "GET",
      `${this.resourceGroupPath(params)}/dedicatedCloudNodes/${encodeSegment(params.dedicatedCloudNodeName, "dedicatedCloudNodeName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../dedicatedCloudNodes/{dedicatedCloudNodeName}` — patch node properties. */
  async dedicatedCloudNodesUpdate(
    params: ResourceGroupParams & { dedicatedCloudNodeName: string; body: PatchPayload },
    options: RequestOptions = {}
  ): Promise<DedicatedCloudNode> {
    return this.request<DedicatedCloudNode>(
      "PATCH",
      `${this.resourceGroupPath(params)}/dedicatedCloudNodes/${encodeSegment(params.dedicatedCloudNodeName, "dedicatedCloudNodeName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../dedicatedCloudNodes/{dedicatedCloudNodeName}` — create or update a node. */
  async dedicatedCloudNodesCreateOrUpdate(
    params: ResourceGroupParams & {
      dedicatedCloudNodeName: string;
      body: DedicatedCloudNode;
      referer?: string;
    },
    options: RequestOptions = {}
  ): Promise<DedicatedCloudNode> {
    return this.request<DedicatedCloudNode>(
      "PUT",
      `${this.resourceGroupPath(params)}/dedicatedCloudNodes/${encodeSegment(params.dedicatedCloudNodeName, "dedicatedCloudNodeName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      { ...options, referer: params.referer }
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/.../dedicatedCloudServices` — list services in a RG. */
  async dedicatedCloudServicesListByResourceGroup(
    params: ResourceGroupParams & ListParams,
    options: RequestOptions = {}
  ): Promise<ListResponse<DedicatedCloudService>> {
    return this.request<ListResponse<DedicatedCloudService>>(
      "GET",
      `${this.resourceGroupPath(params)}/dedicatedCloudServices`,
      this.listQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE .../dedicatedCloudServices/{dedicatedCloudServiceName}` — delete a service. */
  async dedicatedCloudServicesDelete(
    params: ResourceGroupParams & { dedicatedCloudServiceName: string },
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      `${this.resourceGroupPath(params)}/dedicatedCloudServices/${encodeSegment(params.dedicatedCloudServiceName, "dedicatedCloudServiceName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../dedicatedCloudServices/{dedicatedCloudServiceName}` — get a service. */
  async dedicatedCloudServicesGet(
    params: ResourceGroupParams & { dedicatedCloudServiceName: string },
    options: RequestOptions = {}
  ): Promise<DedicatedCloudService> {
    return this.request<DedicatedCloudService>(
      "GET",
      `${this.resourceGroupPath(params)}/dedicatedCloudServices/${encodeSegment(params.dedicatedCloudServiceName, "dedicatedCloudServiceName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../dedicatedCloudServices/{dedicatedCloudServiceName}` — patch service properties. */
  async dedicatedCloudServicesUpdate(
    params: ResourceGroupParams & { dedicatedCloudServiceName: string; body: PatchPayload },
    options: RequestOptions = {}
  ): Promise<DedicatedCloudService> {
    return this.request<DedicatedCloudService>(
      "PATCH",
      `${this.resourceGroupPath(params)}/dedicatedCloudServices/${encodeSegment(params.dedicatedCloudServiceName, "dedicatedCloudServiceName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../dedicatedCloudServices/{dedicatedCloudServiceName}` — create or update a service. */
  async dedicatedCloudServicesCreateOrUpdate(
    params: ResourceGroupParams & { dedicatedCloudServiceName: string; body: DedicatedCloudService },
    options: RequestOptions = {}
  ): Promise<DedicatedCloudService> {
    return this.request<DedicatedCloudService>(
      "PUT",
      `${this.resourceGroupPath(params)}/dedicatedCloudServices/${encodeSegment(params.dedicatedCloudServiceName, "dedicatedCloudServiceName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/.../virtualMachines` — list VMs in a RG. */
  async virtualMachinesListByResourceGroup(
    params: ResourceGroupParams & ListParams,
    options: RequestOptions = {}
  ): Promise<ListResponse<VirtualMachine>> {
    return this.request<ListResponse<VirtualMachine>>(
      "GET",
      `${this.resourceGroupPath(params)}/virtualMachines`,
      this.listQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE .../virtualMachines/{virtualMachineName}` — delete a virtual machine. */
  async virtualMachinesDelete(
    params: ResourceGroupParams & { virtualMachineName: string; referer?: string },
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      `${this.resourceGroupPath(params)}/virtualMachines/${encodeSegment(params.virtualMachineName, "virtualMachineName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      { ...options, referer: params.referer }
    );
  }

  /** `GET .../virtualMachines/{virtualMachineName}` — get a virtual machine. */
  async virtualMachinesGet(
    params: ResourceGroupParams & { virtualMachineName: string },
    options: RequestOptions = {}
  ): Promise<VirtualMachine> {
    return this.request<VirtualMachine>(
      "GET",
      `${this.resourceGroupPath(params)}/virtualMachines/${encodeSegment(params.virtualMachineName, "virtualMachineName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../virtualMachines/{virtualMachineName}` — patch VM properties. */
  async virtualMachinesUpdate(
    params: ResourceGroupParams & { virtualMachineName: string; body: PatchPayload },
    options: RequestOptions = {}
  ): Promise<VirtualMachine> {
    return this.request<VirtualMachine>(
      "PATCH",
      `${this.resourceGroupPath(params)}/virtualMachines/${encodeSegment(params.virtualMachineName, "virtualMachineName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../virtualMachines/{virtualMachineName}` — create or update a virtual machine. */
  async virtualMachinesCreateOrUpdate(
    params: ResourceGroupParams & { virtualMachineName: string; body: VirtualMachine; referer?: string },
    options: RequestOptions = {}
  ): Promise<VirtualMachine> {
    return this.request<VirtualMachine>(
      "PUT",
      `${this.resourceGroupPath(params)}/virtualMachines/${encodeSegment(params.virtualMachineName, "virtualMachineName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      { ...options, referer: params.referer }
    );
  }

  /** `POST .../virtualMachines/{virtualMachineName}/start` — power on a virtual machine. */
  async virtualMachinesStart(
    params: ResourceGroupParams & { virtualMachineName: string; referer?: string },
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "POST",
      `${this.resourceGroupPath(params)}/virtualMachines/${encodeSegment(params.virtualMachineName, "virtualMachineName")}/start`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      { ...options, referer: params.referer }
    );
  }

  /** `POST .../virtualMachines/{virtualMachineName}/stop` — power off, suspend or reboot a virtual machine. */
  async virtualMachinesStop(
    params: ResourceGroupParams & {
      virtualMachineName: string;
      referer?: string;
      mode?: "reboot" | "suspend" | "shutdown" | "poweroff";
      body?: VirtualMachineStopMode;
    },
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "POST",
      `${this.resourceGroupPath(params)}/virtualMachines/${encodeSegment(params.virtualMachineName, "virtualMachineName")}/stop`,
      { mode: params.mode, "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      { ...options, referer: params.referer }
    );
  }

  private privateCloudPath(params: PrivateCloudParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/providers/Microsoft.VMwareCloudSimple/locations/${encodeSegment(params.regionId, "regionId")}` +
      `/privateClouds/${encodeSegment(params.pcName, "pcName")}`
    );
  }

  private resourceGroupPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.VMwareCloudSimple"
    );
  }

  private listQuery(params: ListParams): Record<string, QueryValue> {
    return {
      "$filter": params.filter,
      "$top": params.top,
      "$skipToken": params.skipToken,
      "api-version": params.apiVersion ?? this.apiVersion,
    };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions & { referer?: string }
  ): Promise<T> {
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
        if (options.referer !== undefined) {
          headers.set("Referer", sanitizeHeaderValue(options.referer));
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
