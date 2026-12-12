/**
 * Zero-dependency TypeScript SDK for the Azure VMwareCloudSimple Resource
 * Provider (`apisguru-apis-azure.com-vmwarecloudsimple-2019-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import { assertSafePayload, redactBody, redactSecret, safeHeader, safeSegment } from "./sanitize";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const P = "/providers/Microsoft.VMwareCloudSimple";
const S = "/subscriptions/{subscriptionId}";
const R = "/resourceGroups/{resourceGroupName}";
const SG = `${S}${P}`;
const RG = `${S}${R}${P}`;
const L = `${SG}/locations/{regionId}`;
const PC = `${L}/privateClouds/{pcName}`;
const N = "/dedicatedCloudNodes";
const C = "/dedicatedCloudServices";
const V = "/virtualMachines";
const NR = `${RG}${N}/{dedicatedCloudNodeName}`;
const CR = `${RG}${C}/{dedicatedCloudServiceName}`;
const VR = `${RG}${V}/{virtualMachineName}`;
const Q = "$filter,$top,$skipToken";

type Row = readonly [method: string, path: string, operationId: string, query?: string];

const EPS: readonly Row[] = [
  ["GET", `${P}/operations`, "Operations_List"],
  ["GET", `${SG}${N}`, "DedicatedCloudNodes_ListBySubscription", Q],
  ["GET", `${SG}${C}`, "DedicatedCloudServices_ListBySubscription", Q],
  ["GET", `${L}/availabilities`, "SkusAvailability_List", "skuId"],
  ["GET", `${L}/operationResults/{operationId}`, "Operations_Get"],
  ["GET", `${L}/privateClouds`, "PrivateClouds_List"],
  ["GET", PC, "PrivateClouds_Get"],
  ["GET", `${PC}/customizationPolicies`, "customizationPolicies_List", "$filter"],
  ["GET", `${PC}/customizationPolicies/{customizationPolicyName}`, "customizationPolicies_Get"],
  ["GET", `${PC}/resourcePools`, "ResourcePools_List"],
  ["GET", `${PC}/resourcePools/{resourcePoolName}`, "ResourcePools_Get", "resourcePoolName"],
  ["GET", `${PC}/virtualMachineTemplates`, "VirtualMachineTemplates_List", "resourcePoolName"],
  ["GET", `${PC}/virtualMachineTemplates/{virtualMachineTemplateName}`, "VirtualMachineTemplates_Get"],
  ["GET", `${PC}/virtualNetworks`, "VirtualNetworks_List", "resourcePoolName"],
  ["GET", `${PC}/virtualNetworks/{virtualNetworkName}`, "VirtualNetworks_Get"],
  ["GET", `${L}/usages`, "Usages_List", "$filter"],
  ["GET", `${SG}${V}`, "VirtualMachines_ListBySubscription", Q],
  ["GET", `${RG}${N}`, "DedicatedCloudNodes_ListByResourceGroup", Q],
  ["DELETE", NR, "DedicatedCloudNodes_Delete"],
  ["GET", NR, "DedicatedCloudNodes_Get"],
  ["PATCH", NR, "DedicatedCloudNodes_Update"],
  ["PUT", NR, "DedicatedCloudNodes_CreateOrUpdate"],
  ["GET", `${RG}${C}`, "DedicatedCloudServices_ListByResourceGroup", Q],
  ["DELETE", CR, "DedicatedCloudServices_Delete"],
  ["GET", CR, "DedicatedCloudServices_Get"],
  ["PATCH", CR, "DedicatedCloudServices_Update"],
  ["PUT", CR, "DedicatedCloudServices_CreateOrUpdate"],
  ["GET", `${RG}${V}`, "VirtualMachines_ListByResourceGroup", Q],
  ["DELETE", VR, "VirtualMachines_Delete"],
  ["GET", VR, "VirtualMachines_Get"],
  ["PATCH", VR, "VirtualMachines_Update"],
  ["PUT", VR, "VirtualMachines_CreateOrUpdate"],
  ["POST", `${VR}/start`, "VirtualMachines_Start"],
  ["POST", `${VR}/stop`, "VirtualMachines_Stop", "mode"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = EPS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Parameters accepted by every operation method. */
export type Params = { [key: string]: unknown };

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
    super(redactSecret(message));
    this.name = "ApiError";
    this.status = status;
    this.body = redactBody(body);
  }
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

type Handler = (this: OrchidClient, params?: Params, options?: RequestOptions) => Promise<unknown>;
type Dispatcher = (index: number, params: Params, options: RequestOptions) => Promise<unknown>;

/**
 * Typed client for the Azure VMwareCloudSimple Resource Provider.
 *
 * Every operation is one row of the shared route table installed on the
 * prototype below; this interface only documents their typed signatures.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const machines = await client.virtualMachinesListByResourceGroup({ subscriptionId: "s", resourceGroupName: "rg" });
 */
export interface OrchidClient {
  /** `GET /providers/Microsoft.VMwareCloudSimple/operations` — list provider operations. */
  operationsList(
    params?: { apiVersion?: string },
    options?: RequestOptions
  ): Promise<ListResponse<AvailableOperation>>;
  /** List dedicated cloud nodes in a subscription. */
  dedicatedCloudNodesListBySubscription(
    params: { subscriptionId: string } & ListParams,
    options?: RequestOptions
  ): Promise<ListResponse<DedicatedCloudNode>>;
  /** List dedicated cloud services in a subscription. */
  dedicatedCloudServicesListBySubscription(
    params: { subscriptionId: string } & ListParams,
    options?: RequestOptions
  ): Promise<ListResponse<DedicatedCloudService>>;
  /** List available SKUs in a region. */
  skusAvailabilityList(
    params: { subscriptionId: string; regionId: string; skuId?: string; apiVersion?: string },
    options?: RequestOptions
  ): Promise<ListResponse<SkuAvailability>>;
  /** Get an async operation result. */
  operationsGet(
    params: { subscriptionId: string; regionId: string; operationId: string; referer?: string; apiVersion?: string },
    options?: RequestOptions
  ): Promise<OperationResource | undefined>;
  /** List private clouds in a region. */
  privateCloudsList(
    params: { subscriptionId: string; regionId: string; apiVersion?: string },
    options?: RequestOptions
  ): Promise<ListResponse<PrivateCloud>>;
  /** Get a private cloud by name. */
  privateCloudsGet(params: PrivateCloudParams, options?: RequestOptions): Promise<PrivateCloud>;
  /** List customization policies of a private cloud. */
  customizationPoliciesList(
    params: PrivateCloudParams & { filter?: string },
    options?: RequestOptions
  ): Promise<ListResponse<CustomizationPolicy>>;
  /** Get one customization policy. */
  customizationPoliciesGet(
    params: PrivateCloudParams & { customizationPolicyName: string },
    options?: RequestOptions
  ): Promise<CustomizationPolicy>;
  /** List resource pools of a private cloud. */
  resourcePoolsList(params: PrivateCloudParams, options?: RequestOptions): Promise<ListResponse<ResourcePool>>;
  /** Get one resource pool. */
  resourcePoolsGet(
    params: PrivateCloudParams & { resourcePoolName: string },
    options?: RequestOptions
  ): Promise<ResourcePool>;
  /** List VM templates of a resource pool. */
  virtualMachineTemplatesList(
    params: PrivateCloudParams & { resourcePoolName: string },
    options?: RequestOptions
  ): Promise<ListResponse<VirtualMachineTemplate>>;
  /** Get one VM template. */
  virtualMachineTemplatesGet(
    params: PrivateCloudParams & { virtualMachineTemplateName: string },
    options?: RequestOptions
  ): Promise<VirtualMachineTemplate>;
  /** List virtual networks of a resource pool. */
  virtualNetworksList(
    params: PrivateCloudParams & { resourcePoolName: string },
    options?: RequestOptions
  ): Promise<ListResponse<VirtualNetwork>>;
  /** Get one virtual network. */
  virtualNetworksGet(
    params: PrivateCloudParams & { virtualNetworkName: string },
    options?: RequestOptions
  ): Promise<VirtualNetwork>;
  /** List usages in a region. */
  usagesList(
    params: { subscriptionId: string; regionId: string; filter?: string; apiVersion?: string },
    options?: RequestOptions
  ): Promise<ListResponse<Usage>>;
  /** List virtual machines in a subscription. */
  virtualMachinesListBySubscription(
    params: { subscriptionId: string } & ListParams,
    options?: RequestOptions
  ): Promise<ListResponse<VirtualMachine>>;
  /** List dedicated cloud nodes in a resource group. */
  dedicatedCloudNodesListByResourceGroup(
    params: ResourceGroupParams & ListParams,
    options?: RequestOptions
  ): Promise<ListResponse<DedicatedCloudNode>>;
  /** Delete a dedicated cloud node. */
  dedicatedCloudNodesDelete(
    params: ResourceGroupParams & { dedicatedCloudNodeName: string },
    options?: RequestOptions
  ): Promise<undefined>;
  /** Get a dedicated cloud node. */
  dedicatedCloudNodesGet(
    params: ResourceGroupParams & { dedicatedCloudNodeName: string },
    options?: RequestOptions
  ): Promise<DedicatedCloudNode>;
  /** Patch dedicated cloud node properties. */
  dedicatedCloudNodesUpdate(
    params: ResourceGroupParams & { dedicatedCloudNodeName: string; body: PatchPayload },
    options?: RequestOptions
  ): Promise<DedicatedCloudNode>;
  /** Create or update a dedicated cloud node. */
  dedicatedCloudNodesCreateOrUpdate(
    params: ResourceGroupParams & { dedicatedCloudNodeName: string; body: DedicatedCloudNode; referer?: string },
    options?: RequestOptions
  ): Promise<DedicatedCloudNode>;
  /** List dedicated cloud services in a resource group. */
  dedicatedCloudServicesListByResourceGroup(
    params: ResourceGroupParams & ListParams,
    options?: RequestOptions
  ): Promise<ListResponse<DedicatedCloudService>>;
  /** Delete a dedicated cloud service. */
  dedicatedCloudServicesDelete(
    params: ResourceGroupParams & { dedicatedCloudServiceName: string },
    options?: RequestOptions
  ): Promise<undefined>;
  /** Get a dedicated cloud service. */
  dedicatedCloudServicesGet(
    params: ResourceGroupParams & { dedicatedCloudServiceName: string },
    options?: RequestOptions
  ): Promise<DedicatedCloudService>;
  /** Patch dedicated cloud service properties. */
  dedicatedCloudServicesUpdate(
    params: ResourceGroupParams & { dedicatedCloudServiceName: string; body: PatchPayload },
    options?: RequestOptions
  ): Promise<DedicatedCloudService>;
  /** Create or update a dedicated cloud service. */
  dedicatedCloudServicesCreateOrUpdate(
    params: ResourceGroupParams & { dedicatedCloudServiceName: string; body: DedicatedCloudService },
    options?: RequestOptions
  ): Promise<DedicatedCloudService>;
  /** List virtual machines in a resource group. */
  virtualMachinesListByResourceGroup(
    params: ResourceGroupParams & ListParams,
    options?: RequestOptions
  ): Promise<ListResponse<VirtualMachine>>;
  /** Delete a virtual machine. */
  virtualMachinesDelete(
    params: ResourceGroupParams & { virtualMachineName: string; referer?: string },
    options?: RequestOptions
  ): Promise<undefined>;
  /** Get a virtual machine. */
  virtualMachinesGet(
    params: ResourceGroupParams & { virtualMachineName: string },
    options?: RequestOptions
  ): Promise<VirtualMachine>;
  /** Patch virtual machine properties. */
  virtualMachinesUpdate(
    params: ResourceGroupParams & { virtualMachineName: string; body: PatchPayload },
    options?: RequestOptions
  ): Promise<VirtualMachine>;
  /** Create or update a virtual machine. */
  virtualMachinesCreateOrUpdate(
    params: ResourceGroupParams & { virtualMachineName: string; body: VirtualMachine; referer?: string },
    options?: RequestOptions
  ): Promise<VirtualMachine>;
  /** Power on a virtual machine. */
  virtualMachinesStart(
    params: ResourceGroupParams & { virtualMachineName: string; referer?: string },
    options?: RequestOptions
  ): Promise<undefined>;
  /** Power off, suspend or reboot a virtual machine. */
  virtualMachinesStop(
    params: ResourceGroupParams & {
      virtualMachineName: string;
      referer?: string;
      mode?: "reboot" | "suspend" | "shutdown" | "poweroff";
      body?: VirtualMachineStopMode;
    },
    options?: RequestOptions
  ): Promise<undefined>;
  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL;
}

/** Runtime implementation of {@link OrchidClient}. */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.apiVersion = options.apiVersion ?? "2019-04-01";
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
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL credentials are not allowed (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Dispatch one row of the route table: path params, query params and body. */
  private async call<T>(index: number, values: Params, options: RequestOptions = {}): Promise<T> {
    const row = EPS[index]!;
    const query: Record<string, QueryValue> = {
      "api-version": (values.apiVersion as string | undefined) ?? this.apiVersion,
    };
    if (row[3]) {
      for (const key of row[3].split(",")) {
        query[key] = values[key.replace("$", "")] as QueryValue;
      }
    }
    const path = row[1].replace(/\{(\w+)\}/g, (_match, name: string) => safeSegment(String(values[name] ?? ""), name));
    if (values.body !== undefined) {
      assertSafePayload(values.body, "request body");
    }
    return this.request<T>(row[0], path, query, values.body, {
      ...options,
      referer: values.referer as string | undefined,
    });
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
          headers.set(safeHeader(key, "header name"), safeHeader(value, "header"));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${safeHeader(this.accessToken, "authorization")}`);
        }
        if (options.referer !== undefined) {
          headers.set("Referer", safeHeader(options.referer, "referer"));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if ([429, 502, 503, 504].includes(response.status) && attempt < this.maxRetries) {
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

const PROTO = OrchidClient.prototype as unknown as Record<string, Handler>;

EPS.forEach((row, index) => {
  const name = row[2]
    .replace(/^(.)/, (first) => first.toLowerCase())
    .replace(/_(\w)/g, (_match, next: string) => next.toUpperCase());
  PROTO[name] = function (
    this: OrchidClient,
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    const dispatch = (this as unknown as { call: Dispatcher }).call;
    return dispatch.call(this, index, params, options);
  };
});

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
