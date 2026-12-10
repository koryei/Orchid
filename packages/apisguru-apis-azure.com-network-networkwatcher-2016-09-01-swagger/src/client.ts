/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API
 * (`apisguru-apis-azure.com-network-networkwatcher-2016-09-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers`;
const NW = `${RG}/{networkWatcherName}`;
const PC = `${NW}/packetCaptures/{packetCaptureName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${SUB}/providers/Microsoft.Network/networkWatchers`, operationId: "NetworkWatchers_ListAll" },
  { method: "GET", path: RG, operationId: "NetworkWatchers_List" },
  { method: "DELETE", path: NW, operationId: "NetworkWatchers_Delete" },
  { method: "GET", path: NW, operationId: "NetworkWatchers_Get" },
  { method: "PUT", path: NW, operationId: "NetworkWatchers_CreateOrUpdate" },
  { method: "POST", path: `${NW}/configureFlowLog`, operationId: "NetworkWatchers_SetFlowLogConfiguration" },
  { method: "POST", path: `${NW}/ipFlowVerify`, operationId: "NetworkWatchers_VerifyIPFlow" },
  { method: "POST", path: `${NW}/nextHop`, operationId: "NetworkWatchers_GetNextHop" },
  { method: "GET", path: `${NW}/packetCaptures`, operationId: "PacketCaptures_List" },
  { method: "DELETE", path: PC, operationId: "PacketCaptures_Delete" },
  { method: "GET", path: PC, operationId: "PacketCaptures_Get" },
  { method: "PUT", path: PC, operationId: "PacketCaptures_Create" },
  { method: "POST", path: `${PC}/queryStatus`, operationId: "PacketCaptures_GetStatus" },
  { method: "POST", path: `${PC}/stop`, operationId: "PacketCaptures_Stop" },
  { method: "POST", path: `${NW}/queryFlowLogStatus`, operationId: "NetworkWatchers_GetFlowLogStatus" },
  { method: "POST", path: `${NW}/queryTroubleshootResult`, operationId: "NetworkWatchers_GetTroubleshootingResult" },
  { method: "POST", path: `${NW}/securityGroupView`, operationId: "NetworkWatchers_GetVMSecurityRules" },
  { method: "POST", path: `${NW}/topology`, operationId: "NetworkWatchers_GetTopology" },
  { method: "POST", path: `${NW}/troubleshoot`, operationId: "NetworkWatchers_GetTroubleshooting" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Resource tags and identity shared by Azure resources. */
export interface ResourceBase {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Network watcher provisioning state values. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** The network watcher properties. */
export interface NetworkWatcherPropertiesFormat {
  readonly provisioningState?: ProvisioningState;
}

/** Network watcher in a resource group. */
export interface NetworkWatcher extends ResourceBase {
  readonly etag?: string;
  readonly properties?: NetworkWatcherPropertiesFormat;
}

/** List of network watcher resources. */
export interface NetworkWatcherListResult {
  readonly value?: readonly NetworkWatcher[];
}

/** Parameters that define the retention policy for flow log. */
export interface RetentionPolicyParameters {
  readonly days?: number;
  readonly enabled?: boolean;
}

/** Parameters that define the configuration of flow log. */
export interface FlowLogProperties {
  readonly enabled: boolean;
  readonly retentionPolicy?: RetentionPolicyParameters;
  readonly storageId: string;
}

/** Information on the configuration of flow log. */
export interface FlowLogInformation {
  readonly properties: FlowLogProperties;
  readonly targetResourceId: string;
}

/** Parameters that define a resource to query flow log status. */
export interface FlowLogStatusParameters {
  readonly targetResourceId: string;
}

/** Parameters that define the IP flow to be verified. */
export interface VerificationIPFlowParameters {
  readonly direction: "Inbound" | "Outbound";
  readonly localIPAddress: string;
  readonly localPort: string;
  readonly protocol: "TCP" | "UDP";
  readonly remoteIPAddress: string;
  readonly remotePort: string;
  readonly targetNicResourceId?: string;
  readonly targetResourceId: string;
}

/** Results of IP flow verification on the target resource. */
export interface VerificationIPFlowResult {
  readonly access?: "Allow" | "Deny";
  readonly ruleName?: string;
}

/** Parameters that define the source and destination endpoint. */
export interface NextHopParameters {
  readonly destinationIPAddress: string;
  readonly sourceIPAddress: string;
  readonly targetNicResourceId?: string;
  readonly targetResourceId: string;
}

/** Next hop type values. */
export type NextHopType =
  | "Internet"
  | "VirtualAppliance"
  | "VirtualNetworkGateway"
  | "VnetLocal"
  | "HyperNetGateway"
  | "None";

/** The information about next hop from the specified VM. */
export interface NextHopResult {
  readonly nextHopIpAddress?: string;
  readonly nextHopType?: NextHopType;
  readonly routeTableId?: string;
}

/** Filter that is applied to packet capture request. */
export interface PacketCaptureFilter {
  readonly localIPAddress?: string;
  readonly localPort?: string;
  readonly protocol?: "TCP" | "UDP" | "Any";
  readonly remoteIPAddress?: string;
  readonly remotePort?: string;
}

/** Describes the storage location for a packet capture session. */
export interface PacketCaptureStorageLocation {
  readonly filePath?: string;
  readonly storageId?: string;
  readonly storagePath?: string;
}

/** Parameters that define the create packet capture operation. */
export interface PacketCaptureParameters {
  readonly bytesToCapturePerPacket?: number;
  readonly filters?: readonly PacketCaptureFilter[];
  readonly storageLocation: PacketCaptureStorageLocation;
  readonly target: string;
  readonly timeLimitInSeconds?: number;
  readonly totalBytesPerSession?: number;
}

/** Packet capture request envelope. */
export interface PacketCapture {
  readonly properties: PacketCaptureParameters;
}

/** Describes the properties of a packet capture session. */
export interface PacketCaptureResultProperties extends PacketCaptureParameters {
  readonly provisioningState?: ProvisioningState;
}

/** Information about packet capture session. */
export interface PacketCaptureResult {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: PacketCaptureResultProperties;
}

/** List of packet capture sessions. */
export interface PacketCaptureListResult {
  readonly value?: readonly PacketCaptureResult[];
}

/** Packet capture status values. */
export type PcStatus = "NotStarted" | "Running" | "Stopped" | "Error" | "Unknown";

/** Status of packet capture session. */
export interface PacketCaptureQueryStatusResult {
  readonly captureStartTime?: string;
  readonly id?: string;
  readonly name?: string;
  readonly packetCaptureError?: readonly string[];
  readonly packetCaptureStatus?: PcStatus;
  readonly stopReason?: string;
}

/** Parameters that define the resource to query the troubleshooting result. */
export interface QueryTroubleshootingParameters {
  readonly targetResourceId: string;
}

/** Parameters that define the VM to check security groups for. */
export interface SecurityGroupViewParameters {
  readonly targetResourceId: string;
}

/** Network interface and its custom security rules. */
export interface SecurityRuleAssociations {
  readonly defaultSecurityRules?: readonly unknown[];
  readonly effectiveSecurityRules?: readonly unknown[];
  readonly networkInterfaceAssociation?: { readonly id?: string; readonly securityRules?: readonly unknown[] };
  readonly subnetAssociation?: { readonly id?: string; readonly securityRules?: readonly unknown[] };
}

/** Network interface and all its associated security rules. */
export interface SecurityGroupNetworkInterface {
  readonly id?: string;
  readonly securityRuleAssociations?: SecurityRuleAssociations;
}

/** The information about security rules applied to the specified VM. */
export interface SecurityGroupViewResult {
  readonly networkInterfaces?: readonly SecurityGroupNetworkInterface[];
}

/** Resources that have an association with the parent resource. */
export interface TopologyAssociation {
  readonly associationType?: "Associated" | "Contains";
  readonly name?: string;
  readonly resourceId?: string;
}

/** The network resource topology information for the given resource group. */
export interface TopologyResource {
  readonly associations?: readonly TopologyAssociation[];
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
}

/** Topology of the specified resource group. */
export interface Topology {
  readonly createdDateTime?: string;
  readonly id?: string;
  readonly lastModified?: string;
  readonly resources?: readonly TopologyResource[];
}

/** Parameters that define the representation of topology. */
export interface TopologyParameters {
  readonly targetResourceGroupName: string;
}

/** Storage location provided for troubleshoot. */
export interface TroubleshootingProperties {
  readonly storageId: string;
  readonly storagePath: string;
}

/** Parameters that define the resource to troubleshoot. */
export interface TroubleshootingParameters {
  readonly properties: TroubleshootingProperties;
  readonly targetResourceId: string;
}

/** Recommended actions based on discovered issues. */
export interface TroubleshootingRecommendedActions {
  readonly actionId?: string;
  readonly actionText?: string;
  readonly actionUri?: string;
  readonly actionUriText?: string;
}

/** Information gained from troubleshooting of specified resource. */
export interface TroubleshootingDetails {
  readonly detail?: string;
  readonly id?: string;
  readonly reasonType?: string;
  readonly recommendedActions?: readonly TroubleshootingRecommendedActions[];
  readonly summary?: string;
}

/** Troubleshooting information gained from specified resource. */
export interface TroubleshootingResult {
  readonly code?: string;
  readonly endTime?: string;
  readonly results?: readonly TroubleshootingDetails[];
  readonly startTime?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure API version, defaults to `2016-09-01`. */
  apiVersion?: string;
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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /[\r\n]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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

interface CallParams {
  path?: Record<string, string | number | boolean>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  options?: RequestOptions;
}

/**
 * Typed client for the Azure Network Watcher API.
 *
 * @example
 * const client = new OrchidClient();
 * const watchers = await client.networkWatchersListAll("00000000-0000-0000-0000-000000000000");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string | number | boolean> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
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

  /** Perform a raw request against any path template of this API. */
  async request<T>(method: string, pathTemplate: string, params: CallParams = {}): Promise<T> {
    const url = this.buildUrl(pathTemplate, params.path, {
      "api-version": this.apiVersion,
      ...params.query,
    });
    const fetchFn = this.fetchFn ?? globalThis.fetch;
    const options = params.options ?? {};
    const bodyText = params.body === undefined ? undefined : JSON.stringify(params.body);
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

        const response = await fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers` */
  networkWatchersListAll(subscriptionId: string, options: RequestOptions = {}): Promise<NetworkWatcherListResult> {
    return this.request("GET", `${SUB}/providers/Microsoft.Network/networkWatchers`, {
      path: { subscriptionId },
      options,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers` */
  networkWatchersList(
    resourceGroupName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<NetworkWatcherListResult> {
    return this.request("GET", RG, { path: { resourceGroupName, subscriptionId }, options });
  }

  /** `DELETE .../networkWatchers/{networkWatcherName}` */
  networkWatchersDelete(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request("DELETE", NW, { path: { resourceGroupName, networkWatcherName, subscriptionId }, options });
  }

  /** `GET .../networkWatchers/{networkWatcherName}` */
  networkWatchersGet(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.request("GET", NW, { path: { resourceGroupName, networkWatcherName, subscriptionId }, options });
  }

  /** `PUT .../networkWatchers/{networkWatcherName}` */
  networkWatchersCreateOrUpdate(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: NetworkWatcher,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.request("PUT", NW, {
      path: { resourceGroupName, networkWatcherName, subscriptionId },
      body,
      options,
    });
  }

  /** `POST .../networkWatchers/{networkWatcherName}/configureFlowLog` */
  networkWatchersSetFlowLogConfiguration(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: FlowLogInformation,
    options: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    return this.request("POST", `${NW}/configureFlowLog`, {
      path: { resourceGroupName, networkWatcherName, subscriptionId },
      body,
      options,
    });
  }

  /** `POST .../networkWatchers/{networkWatcherName}/ipFlowVerify` */
  networkWatchersVerifyIPFlow(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: VerificationIPFlowParameters,
    options: RequestOptions = {}
  ): Promise<VerificationIPFlowResult> {
    return this.request("POST", `${NW}/ipFlowVerify`, {
      path: { resourceGroupName, networkWatcherName, subscriptionId },
      body,
      options,
    });
  }

  /** `POST .../networkWatchers/{networkWatcherName}/nextHop` */
  networkWatchersGetNextHop(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: NextHopParameters,
    options: RequestOptions = {}
  ): Promise<NextHopResult> {
    return this.request("POST", `${NW}/nextHop`, {
      path: { resourceGroupName, networkWatcherName, subscriptionId },
      body,
      options,
    });
  }

  /** `GET .../networkWatchers/{networkWatcherName}/packetCaptures` */
  packetCapturesList(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<PacketCaptureListResult> {
    return this.request("GET", `${NW}/packetCaptures`, {
      path: { resourceGroupName, networkWatcherName, subscriptionId },
      options,
    });
  }

  /** `DELETE .../packetCaptures/{packetCaptureName}` */
  packetCapturesDelete(
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request("DELETE", PC, {
      path: { resourceGroupName, networkWatcherName, packetCaptureName, subscriptionId },
      options,
    });
  }

  /** `GET .../packetCaptures/{packetCaptureName}` */
  packetCapturesGet(
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<PacketCaptureResult> {
    return this.request("GET", PC, {
      path: { resourceGroupName, networkWatcherName, packetCaptureName, subscriptionId },
      options,
    });
  }

  /** `PUT .../packetCaptures/{packetCaptureName}` */
  packetCapturesCreate(
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    subscriptionId: string,
    body: PacketCapture,
    options: RequestOptions = {}
  ): Promise<PacketCaptureResult> {
    return this.request("PUT", PC, {
      path: { resourceGroupName, networkWatcherName, packetCaptureName, subscriptionId },
      body,
      options,
    });
  }

  /** `POST .../packetCaptures/{packetCaptureName}/queryStatus` */
  packetCapturesGetStatus(
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<PacketCaptureQueryStatusResult> {
    return this.request("POST", `${PC}/queryStatus`, {
      path: { resourceGroupName, networkWatcherName, packetCaptureName, subscriptionId },
      options,
    });
  }

  /** `POST .../packetCaptures/{packetCaptureName}/stop` */
  packetCapturesStop(
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request("POST", `${PC}/stop`, {
      path: { resourceGroupName, networkWatcherName, packetCaptureName, subscriptionId },
      options,
    });
  }

  /** `POST .../networkWatchers/{networkWatcherName}/queryFlowLogStatus` */
  networkWatchersGetFlowLogStatus(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: FlowLogStatusParameters,
    options: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    return this.request("POST", `${NW}/queryFlowLogStatus`, {
      path: { resourceGroupName, networkWatcherName, subscriptionId },
      body,
      options,
    });
  }

  /** `POST .../networkWatchers/{networkWatcherName}/queryTroubleshootResult` */
  networkWatchersGetTroubleshootingResult(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: QueryTroubleshootingParameters,
    options: RequestOptions = {}
  ): Promise<TroubleshootingResult> {
    return this.request("POST", `${NW}/queryTroubleshootResult`, {
      path: { resourceGroupName, networkWatcherName, subscriptionId },
      body,
      options,
    });
  }

  /** `POST .../networkWatchers/{networkWatcherName}/securityGroupView` */
  networkWatchersGetVMSecurityRules(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: SecurityGroupViewParameters,
    options: RequestOptions = {}
  ): Promise<SecurityGroupViewResult> {
    return this.request("POST", `${NW}/securityGroupView`, {
      path: { resourceGroupName, networkWatcherName, subscriptionId },
      body,
      options,
    });
  }

  /** `POST .../networkWatchers/{networkWatcherName}/topology` */
  networkWatchersGetTopology(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: TopologyParameters,
    options: RequestOptions = {}
  ): Promise<Topology> {
    return this.request("POST", `${NW}/topology`, {
      path: { resourceGroupName, networkWatcherName, subscriptionId },
      body,
      options,
    });
  }

  /** `POST .../networkWatchers/{networkWatcherName}/troubleshoot` */
  networkWatchersGetTroubleshooting(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: TroubleshootingParameters,
    options: RequestOptions = {}
  ): Promise<TroubleshootingResult> {
    return this.request("POST", `${NW}/troubleshoot`, {
      path: { resourceGroupName, networkWatcherName, subscriptionId },
      body,
      options,
    });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
