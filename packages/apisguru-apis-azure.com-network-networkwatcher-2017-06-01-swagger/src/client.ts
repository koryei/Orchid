/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API
 * (`apisguru-apis-azure.com-network-networkwatcher-2017-06-01-swagger`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers`,
 * `AbortController` and `AbortSignal`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const WATCHERS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers";
const WATCHER = `${WATCHERS}/{networkWatcherName}`;
const CAPTURES = `${WATCHER}/packetCaptures`;
const CAPTURE = `${CAPTURES}/{packetCaptureName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers", operationId: "NetworkWatchers_ListAll" },
  { method: "GET", path: WATCHERS, operationId: "NetworkWatchers_List" },
  { method: "DELETE", path: WATCHER, operationId: "NetworkWatchers_Delete" },
  { method: "GET", path: WATCHER, operationId: "NetworkWatchers_Get" },
  { method: "PUT", path: WATCHER, operationId: "NetworkWatchers_CreateOrUpdate" },
  { method: "POST", path: `${WATCHER}/configureFlowLog`, operationId: "NetworkWatchers_SetFlowLogConfiguration" },
  { method: "POST", path: `${WATCHER}/connectivityCheck`, operationId: "NetworkWatchers_CheckConnectivity" },
  { method: "POST", path: `${WATCHER}/ipFlowVerify`, operationId: "NetworkWatchers_VerifyIPFlow" },
  { method: "POST", path: `${WATCHER}/nextHop`, operationId: "NetworkWatchers_GetNextHop" },
  { method: "GET", path: CAPTURES, operationId: "PacketCaptures_List" },
  { method: "DELETE", path: CAPTURE, operationId: "PacketCaptures_Delete" },
  { method: "GET", path: CAPTURE, operationId: "PacketCaptures_Get" },
  { method: "PUT", path: CAPTURE, operationId: "PacketCaptures_Create" },
  { method: "POST", path: `${CAPTURE}/queryStatus`, operationId: "PacketCaptures_GetStatus" },
  { method: "POST", path: `${CAPTURE}/stop`, operationId: "PacketCaptures_Stop" },
  { method: "POST", path: `${WATCHER}/queryFlowLogStatus`, operationId: "NetworkWatchers_GetFlowLogStatus" },
  { method: "POST", path: `${WATCHER}/queryTroubleshootResult`, operationId: "NetworkWatchers_GetTroubleshootingResult" },
  { method: "POST", path: `${WATCHER}/securityGroupView`, operationId: "NetworkWatchers_GetVMSecurityRules" },
  { method: "POST", path: `${WATCHER}/topology`, operationId: "NetworkWatchers_GetTopology" },
  { method: "POST", path: `${WATCHER}/troubleshoot`, operationId: "NetworkWatchers_GetTroubleshooting" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A free-form JSON object as accepted by Azure ARM request bodies. */
export type JsonObject = Record<string, unknown>;

/** Provisioning state of a Network Watcher resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Common ARM resource envelope. */
export interface Resource {
  id?: string;
  location?: string;
  readonly name?: string;
  tags?: Record<string, string>;
  readonly type?: string;
}

/** A network watcher in a resource group. */
export interface NetworkWatcher extends Resource {
  etag?: string;
  properties?: { readonly provisioningState?: ProvisioningState };
}

/** List of network watcher resources. */
export interface NetworkWatcherListResult {
  value?: NetworkWatcher[];
}

/** List of packet capture sessions. */
export interface PacketCaptureListResult {
  value?: PacketCaptureResult[];
}

/** Storage location of a packet capture session. */
export interface PacketCaptureStorageLocation {
  filePath?: string;
  storageId?: string;
  storagePath?: string;
}

/** Filter applied to a packet capture request. */
export interface PacketCaptureFilter {
  localIPAddress?: string;
  localPort?: string;
  protocol?: "TCP" | "UDP" | "Any";
  remoteIPAddress?: string;
  remotePort?: string;
}

/** Parameters that define the create packet capture operation. */
export interface PacketCaptureParameters {
  bytesToCapturePerPacket?: number;
  filters?: PacketCaptureFilter[];
  storageLocation: PacketCaptureStorageLocation;
  target: string;
  timeLimitInSeconds?: number;
  totalBytesPerSession?: number;
}

/** Body accepted by `packetCapturesCreate`. */
export interface PacketCapture {
  properties: PacketCaptureParameters;
}

/** Information about a packet capture session. */
export interface PacketCaptureResult {
  etag?: string;
  readonly id?: string;
  readonly name?: string;
  properties?: PacketCaptureParameters & { provisioningState?: ProvisioningState };
}

/** Status of a packet capture session. */
export interface PacketCaptureQueryStatusResult {
  captureStartTime?: string;
  id?: string;
  name?: string;
  packetCaptureError?: ("InternalError" | "AgentStopped" | "CaptureFailed" | "LocalFileFailed" | "StorageFailed")[];
  packetCaptureStatus?: "NotStarted" | "Running" | "Stopped" | "Error" | "Unknown";
  stopReason?: string;
}

/** Flow log configuration information. */
export interface FlowLogInformation {
  properties: {
    enabled: boolean;
    retentionPolicy?: { days?: number; enabled?: boolean };
    storageId: string;
  };
  targetResourceId: string;
}

/** Parameters that define a resource to query flow log status. */
export interface FlowLogStatusParameters {
  targetResourceId: string;
}

/** Destination of a connectivity check. */
export interface ConnectivityDestination {
  address?: string;
  port?: number;
  resourceId?: string;
}

/** Source of a connectivity check. */
export interface ConnectivitySource {
  port?: number;
  resourceId: string;
}

/** Parameters that determine how the connectivity check is performed. */
export interface ConnectivityParameters {
  destination: ConnectivityDestination;
  source: ConnectivitySource;
}

/** Information about a hop between source and destination. */
export interface ConnectivityHop {
  readonly address?: string;
  readonly id?: string;
  readonly issues?: JsonObject[];
  readonly nextHopIds?: string[];
  readonly resourceId?: string;
  readonly type?: string;
}

/** Information on the connectivity status. */
export interface ConnectivityInformation {
  readonly avgLatencyInMs?: number;
  readonly connectionStatus?: "Unknown" | "Connected" | "Disconnected" | "Degraded";
  readonly hops?: ConnectivityHop[];
  readonly maxLatencyInMs?: number;
  readonly minLatencyInMs?: number;
  readonly probesFailed?: number;
  readonly probesSent?: number;
}

/** Parameters that define the IP flow to be verified. */
export interface VerificationIPFlowParameters {
  direction: "Inbound" | "Outbound";
  localIPAddress: string;
  localPort: string;
  protocol: "TCP" | "UDP";
  remoteIPAddress: string;
  remotePort: string;
  targetNicResourceId?: string;
  targetResourceId: string;
}

/** Results of IP flow verification on the target resource. */
export interface VerificationIPFlowResult {
  access?: "Allow" | "Deny";
  ruleName?: string;
}

/** Parameters that define the source and destination endpoint. */
export interface NextHopParameters {
  destinationIPAddress: string;
  sourceIPAddress: string;
  targetNicResourceId?: string;
  targetResourceId: string;
}

/** Information about the next hop from the specified VM. */
export interface NextHopResult {
  nextHopIpAddress?: string;
  nextHopType?: "Internet" | "VirtualAppliance" | "VirtualNetworkGateway" | "VnetLocal" | "HyperNetGateway" | "None";
  routeTableId?: string;
}

/** Parameters that define the resource to query the troubleshooting result. */
export interface QueryTroubleshootingParameters {
  targetResourceId: string;
}

/** Recommended action discovered by troubleshooting. */
export interface TroubleshootingRecommendedActions {
  actionId?: string;
  actionText?: string;
  actionUri?: string;
  actionUriText?: string;
}

/** Information gained from troubleshooting of a resource. */
export interface TroubleshootingDetails {
  detail?: string;
  id?: string;
  reasonType?: string;
  recommendedActions?: TroubleshootingRecommendedActions[];
  summary?: string;
}

/** Troubleshooting information gained from a specified resource. */
export interface TroubleshootingResult {
  code?: string;
  endTime?: string;
  results?: TroubleshootingDetails[];
  startTime?: string;
}

/** Parameters that define the VM to check security groups for. */
export interface SecurityGroupViewParameters {
  targetResourceId: string;
}

/** Network interface and the security rules associated with it. */
export interface SecurityGroupNetworkInterface {
  id?: string;
  securityRuleAssociations?: JsonObject;
}

/** Information about security rules applied to the specified VM. */
export interface SecurityGroupViewResult {
  networkInterfaces?: SecurityGroupNetworkInterface[];
}

/** Association of a child resource with a topology resource. */
export interface TopologyAssociation {
  associationType?: "Associated" | "Contains";
  name?: string;
  resourceId?: string;
}

/** Network resource topology information. */
export interface TopologyResource {
  associations?: TopologyAssociation[];
  id?: string;
  location?: string;
  name?: string;
}

/** Topology of the specified resource group. */
export interface Topology {
  readonly createdDateTime?: string;
  readonly id?: string;
  readonly lastModified?: string;
  resources?: TopologyResource[];
}

/** Parameters that define the representation of topology. */
export interface TopologyParameters {
  targetResourceGroupName: string;
}

/** Parameters that define the resource to troubleshoot. */
export interface TroubleshootingParameters {
  properties: { storageId: string; storagePath: string };
  targetResourceId: string;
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

/** Path parameters shared by subscription-scoped operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Path parameters for resource-group scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Path parameters for network watcher scoped operations. */
export interface WatcherParams extends ResourceGroupParams {
  networkWatcherName: string;
}

/** Path parameters for packet capture scoped operations. */
export interface PacketCaptureParams extends WatcherParams {
  packetCaptureName: string;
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
const DEFAULT_API_VERSION = "2017-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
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
 * Typed client for the Azure Network Watcher API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const watchers = await client.networkWatchersListAll({ subscriptionId: "sub" });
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers`. */
  async networkWatchersListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<NetworkWatcherListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network/networkWatchers`;
    return this.request<NetworkWatcherListResult>("GET", path, this.version(params.apiVersion), undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers`. */
  async networkWatchersList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<NetworkWatcherListResult> {
    return this.request<NetworkWatcherListResult>(
      "GET",
      this.watchersPath(params),
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../networkWatchers/{networkWatcherName}`. */
  async networkWatchersGet(params: WatcherParams, options: RequestOptions = {}): Promise<NetworkWatcher> {
    return this.request<NetworkWatcher>("GET", this.watcherPath(params), this.version(params.apiVersion), undefined, options);
  }

  /** `PUT .../networkWatchers/{networkWatcherName}`. */
  async networkWatchersCreateOrUpdate(
    params: WatcherParams,
    body: NetworkWatcher,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.request<NetworkWatcher>("PUT", this.watcherPath(params), this.version(params.apiVersion), body, options);
  }

  /** `DELETE .../networkWatchers/{networkWatcherName}`. */
  async networkWatchersDelete(params: WatcherParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", this.watcherPath(params), this.version(params.apiVersion), undefined, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/configureFlowLog`. */
  async networkWatchersSetFlowLogConfiguration(
    params: WatcherParams,
    body: FlowLogInformation,
    options: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    return this.request<FlowLogInformation>(
      "POST",
      `${this.watcherPath(params)}/configureFlowLog`,
      this.version(params.apiVersion),
      body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/connectivityCheck`. */
  async networkWatchersCheckConnectivity(
    params: WatcherParams,
    body: ConnectivityParameters,
    options: RequestOptions = {}
  ): Promise<ConnectivityInformation> {
    return this.request<ConnectivityInformation>(
      "POST",
      `${this.watcherPath(params)}/connectivityCheck`,
      this.version(params.apiVersion),
      body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/ipFlowVerify`. */
  async networkWatchersVerifyIPFlow(
    params: WatcherParams,
    body: VerificationIPFlowParameters,
    options: RequestOptions = {}
  ): Promise<VerificationIPFlowResult> {
    return this.request<VerificationIPFlowResult>(
      "POST",
      `${this.watcherPath(params)}/ipFlowVerify`,
      this.version(params.apiVersion),
      body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/nextHop`. */
  async networkWatchersGetNextHop(
    params: WatcherParams,
    body: NextHopParameters,
    options: RequestOptions = {}
  ): Promise<NextHopResult> {
    return this.request<NextHopResult>(
      "POST",
      `${this.watcherPath(params)}/nextHop`,
      this.version(params.apiVersion),
      body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/queryFlowLogStatus`. */
  async networkWatchersGetFlowLogStatus(
    params: WatcherParams,
    body: FlowLogStatusParameters,
    options: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    return this.request<FlowLogInformation>(
      "POST",
      `${this.watcherPath(params)}/queryFlowLogStatus`,
      this.version(params.apiVersion),
      body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/queryTroubleshootResult`. */
  async networkWatchersGetTroubleshootingResult(
    params: WatcherParams,
    body: QueryTroubleshootingParameters,
    options: RequestOptions = {}
  ): Promise<TroubleshootingResult> {
    return this.request<TroubleshootingResult>(
      "POST",
      `${this.watcherPath(params)}/queryTroubleshootResult`,
      this.version(params.apiVersion),
      body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/securityGroupView`. */
  async networkWatchersGetVMSecurityRules(
    params: WatcherParams,
    body: SecurityGroupViewParameters,
    options: RequestOptions = {}
  ): Promise<SecurityGroupViewResult> {
    return this.request<SecurityGroupViewResult>(
      "POST",
      `${this.watcherPath(params)}/securityGroupView`,
      this.version(params.apiVersion),
      body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/topology`. */
  async networkWatchersGetTopology(
    params: WatcherParams,
    body: TopologyParameters,
    options: RequestOptions = {}
  ): Promise<Topology> {
    return this.request<Topology>(
      "POST",
      `${this.watcherPath(params)}/topology`,
      this.version(params.apiVersion),
      body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/troubleshoot`. */
  async networkWatchersGetTroubleshooting(
    params: WatcherParams,
    body: TroubleshootingParameters,
    options: RequestOptions = {}
  ): Promise<TroubleshootingResult> {
    return this.request<TroubleshootingResult>(
      "POST",
      `${this.watcherPath(params)}/troubleshoot`,
      this.version(params.apiVersion),
      body,
      options
    );
  }

  /** `GET .../networkWatchers/{networkWatcherName}/packetCaptures`. */
  async packetCapturesList(
    params: WatcherParams,
    options: RequestOptions = {}
  ): Promise<PacketCaptureListResult> {
    return this.request<PacketCaptureListResult>(
      "GET",
      `${this.watcherPath(params)}/packetCaptures`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../packetCaptures/{packetCaptureName}`. */
  async packetCapturesGet(
    params: PacketCaptureParams,
    options: RequestOptions = {}
  ): Promise<PacketCaptureResult> {
    return this.request<PacketCaptureResult>(
      "GET",
      this.capturePath(params),
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../packetCaptures/{packetCaptureName}`. */
  async packetCapturesCreate(
    params: PacketCaptureParams,
    body: PacketCapture,
    options: RequestOptions = {}
  ): Promise<PacketCaptureResult> {
    return this.request<PacketCaptureResult>(
      "PUT",
      this.capturePath(params),
      this.version(params.apiVersion),
      body,
      options
    );
  }

  /** `DELETE .../packetCaptures/{packetCaptureName}`. */
  async packetCapturesDelete(params: PacketCaptureParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.capturePath(params),
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../packetCaptures/{packetCaptureName}/queryStatus`. */
  async packetCapturesGetStatus(
    params: PacketCaptureParams,
    options: RequestOptions = {}
  ): Promise<PacketCaptureQueryStatusResult> {
    return this.request<PacketCaptureQueryStatusResult>(
      "POST",
      `${this.capturePath(params)}/queryStatus`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../packetCaptures/{packetCaptureName}/stop`. */
  async packetCapturesStop(params: PacketCaptureParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.capturePath(params)}/stop`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  private version(apiVersion: string | undefined): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? this.apiVersion };
  }

  private watchersPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/networkWatchers"
    );
  }

  private watcherPath(params: WatcherParams): string {
    return `${this.watchersPath(params)}/${encodeSegment(params.networkWatcherName, "networkWatcherName")}`;
  }

  private capturePath(params: PacketCaptureParams): string {
    return `${this.watcherPath(params)}/packetCaptures/${encodeSegment(params.packetCaptureName, "packetCaptureName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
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
