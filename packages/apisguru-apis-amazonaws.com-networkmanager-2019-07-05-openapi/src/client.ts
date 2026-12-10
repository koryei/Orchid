/**
 * Zero-dependency TypeScript SDK for AWS Network Manager (2019-07-05).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests follow the AWS REST-JSON protocol: the HTTP verb
 * and path come from the OpenAPI document, path/query parameters travel in the
 * URL and the request payload is a JSON body.
 */
import { appendQuery, fillPath, resolveSameOrigin, type QueryParams } from "./http";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link NetworkManagerClient}. */
export interface NetworkManagerClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class NetworkManagerApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "NetworkManagerApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

/** Default Amazon Web Services Region of the SDK. */
export const DEFAULT_REGION = "us-east-1";

/** Default service endpoint of the SDK. */
export const DEFAULT_BASE_URL = `https://networkmanager.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/**
 * Every operation of the OpenAPI document, in specification order, paired with
 * the HTTP method and path template it is dispatched on.
 */
export const SDK_ENDPOINTS: EndpointSpec[] = [
  { method: "POST", path: "/attachments/{attachmentId}/accept", operationId: "AcceptAttachment" },
  { method: "POST", path: "/global-networks/{globalNetworkId}/connect-peer-associations", operationId: "AssociateConnectPeer" },
  { method: "GET", path: "/global-networks/{globalNetworkId}/connect-peer-associations", operationId: "GetConnectPeerAssociations" },
  { method: "POST", path: "/global-networks/{globalNetworkId}/customer-gateway-associations", operationId: "AssociateCustomerGateway" },
  { method: "GET", path: "/global-networks/{globalNetworkId}/customer-gateway-associations", operationId: "GetCustomerGatewayAssociations" },
  { method: "POST", path: "/global-networks/{globalNetworkId}/link-associations", operationId: "AssociateLink" },
  { method: "GET", path: "/global-networks/{globalNetworkId}/link-associations", operationId: "GetLinkAssociations" },
  { method: "POST", path: "/global-networks/{globalNetworkId}/transit-gateway-connect-peer-associations", operationId: "AssociateTransitGatewayConnectPeer" },
  { method: "GET", path: "/global-networks/{globalNetworkId}/transit-gateway-connect-peer-associations", operationId: "GetTransitGatewayConnectPeerAssociations" },
  { method: "POST", path: "/connect-attachments", operationId: "CreateConnectAttachment" },
  { method: "POST", path: "/connect-peers", operationId: "CreateConnectPeer" },
  { method: "GET", path: "/connect-peers", operationId: "ListConnectPeers" },
  { method: "POST", path: "/global-networks/{globalNetworkId}/connections", operationId: "CreateConnection" },
  { method: "GET", path: "/global-networks/{globalNetworkId}/connections", operationId: "GetConnections" },
  { method: "POST", path: "/core-networks", operationId: "CreateCoreNetwork" },
  { method: "GET", path: "/core-networks", operationId: "ListCoreNetworks" },
  { method: "POST", path: "/global-networks/{globalNetworkId}/devices", operationId: "CreateDevice" },
  { method: "GET", path: "/global-networks/{globalNetworkId}/devices", operationId: "GetDevices" },
  { method: "POST", path: "/global-networks", operationId: "CreateGlobalNetwork" },
  { method: "GET", path: "/global-networks", operationId: "DescribeGlobalNetworks" },
  { method: "POST", path: "/global-networks/{globalNetworkId}/links", operationId: "CreateLink" },
  { method: "GET", path: "/global-networks/{globalNetworkId}/links", operationId: "GetLinks" },
  { method: "POST", path: "/global-networks/{globalNetworkId}/sites", operationId: "CreateSite" },
  { method: "GET", path: "/global-networks/{globalNetworkId}/sites", operationId: "GetSites" },
  { method: "POST", path: "/site-to-site-vpn-attachments", operationId: "CreateSiteToSiteVpnAttachment" },
  { method: "POST", path: "/transit-gateway-peerings", operationId: "CreateTransitGatewayPeering" },
  { method: "POST", path: "/transit-gateway-route-table-attachments", operationId: "CreateTransitGatewayRouteTableAttachment" },
  { method: "POST", path: "/vpc-attachments", operationId: "CreateVpcAttachment" },
  { method: "DELETE", path: "/attachments/{attachmentId}", operationId: "DeleteAttachment" },
  { method: "DELETE", path: "/connect-peers/{connectPeerId}", operationId: "DeleteConnectPeer" },
  { method: "GET", path: "/connect-peers/{connectPeerId}", operationId: "GetConnectPeer" },
  { method: "DELETE", path: "/global-networks/{globalNetworkId}/connections/{connectionId}", operationId: "DeleteConnection" },
  { method: "PATCH", path: "/global-networks/{globalNetworkId}/connections/{connectionId}", operationId: "UpdateConnection" },
  { method: "DELETE", path: "/core-networks/{coreNetworkId}", operationId: "DeleteCoreNetwork" },
  { method: "GET", path: "/core-networks/{coreNetworkId}", operationId: "GetCoreNetwork" },
  { method: "PATCH", path: "/core-networks/{coreNetworkId}", operationId: "UpdateCoreNetwork" },
  { method: "DELETE", path: "/core-networks/{coreNetworkId}/core-network-policy-versions/{policyVersionId}", operationId: "DeleteCoreNetworkPolicyVersion" },
  { method: "DELETE", path: "/global-networks/{globalNetworkId}/devices/{deviceId}", operationId: "DeleteDevice" },
  { method: "PATCH", path: "/global-networks/{globalNetworkId}/devices/{deviceId}", operationId: "UpdateDevice" },
  { method: "DELETE", path: "/global-networks/{globalNetworkId}", operationId: "DeleteGlobalNetwork" },
  { method: "PATCH", path: "/global-networks/{globalNetworkId}", operationId: "UpdateGlobalNetwork" },
  { method: "DELETE", path: "/global-networks/{globalNetworkId}/links/{linkId}", operationId: "DeleteLink" },
  { method: "PATCH", path: "/global-networks/{globalNetworkId}/links/{linkId}", operationId: "UpdateLink" },
  { method: "DELETE", path: "/peerings/{peeringId}", operationId: "DeletePeering" },
  { method: "DELETE", path: "/resource-policy/{resourceArn}", operationId: "DeleteResourcePolicy" },
  { method: "GET", path: "/resource-policy/{resourceArn}", operationId: "GetResourcePolicy" },
  { method: "POST", path: "/resource-policy/{resourceArn}", operationId: "PutResourcePolicy" },
  { method: "DELETE", path: "/global-networks/{globalNetworkId}/sites/{siteId}", operationId: "DeleteSite" },
  { method: "PATCH", path: "/global-networks/{globalNetworkId}/sites/{siteId}", operationId: "UpdateSite" },
  { method: "DELETE", path: "/global-networks/{globalNetworkId}/transit-gateway-registrations/{transitGatewayArn}", operationId: "DeregisterTransitGateway" },
  { method: "DELETE", path: "/global-networks/{globalNetworkId}/connect-peer-associations/{connectPeerId}", operationId: "DisassociateConnectPeer" },
  { method: "DELETE", path: "/global-networks/{globalNetworkId}/customer-gateway-associations/{customerGatewayArn}", operationId: "DisassociateCustomerGateway" },
  { method: "DELETE", path: "/global-networks/{globalNetworkId}/link-associations#deviceId&linkId", operationId: "DisassociateLink" },
  { method: "DELETE", path: "/global-networks/{globalNetworkId}/transit-gateway-connect-peer-associations/{transitGatewayConnectPeerArn}", operationId: "DisassociateTransitGatewayConnectPeer" },
  { method: "POST", path: "/core-networks/{coreNetworkId}/core-network-change-sets/{policyVersionId}/execute", operationId: "ExecuteCoreNetworkChangeSet" },
  { method: "GET", path: "/connect-attachments/{attachmentId}", operationId: "GetConnectAttachment" },
  { method: "GET", path: "/core-networks/{coreNetworkId}/core-network-change-events/{policyVersionId}", operationId: "GetCoreNetworkChangeEvents" },
  { method: "GET", path: "/core-networks/{coreNetworkId}/core-network-change-sets/{policyVersionId}", operationId: "GetCoreNetworkChangeSet" },
  { method: "GET", path: "/core-networks/{coreNetworkId}/core-network-policy", operationId: "GetCoreNetworkPolicy" },
  { method: "POST", path: "/core-networks/{coreNetworkId}/core-network-policy", operationId: "PutCoreNetworkPolicy" },
  { method: "GET", path: "/global-networks/{globalNetworkId}/network-resource-count", operationId: "GetNetworkResourceCounts" },
  { method: "GET", path: "/global-networks/{globalNetworkId}/network-resource-relationships", operationId: "GetNetworkResourceRelationships" },
  { method: "GET", path: "/global-networks/{globalNetworkId}/network-resources", operationId: "GetNetworkResources" },
  { method: "POST", path: "/global-networks/{globalNetworkId}/network-routes", operationId: "GetNetworkRoutes" },
  { method: "GET", path: "/global-networks/{globalNetworkId}/network-telemetry", operationId: "GetNetworkTelemetry" },
  { method: "GET", path: "/global-networks/{globalNetworkId}/route-analyses/{routeAnalysisId}", operationId: "GetRouteAnalysis" },
  { method: "GET", path: "/site-to-site-vpn-attachments/{attachmentId}", operationId: "GetSiteToSiteVpnAttachment" },
  { method: "GET", path: "/transit-gateway-peerings/{peeringId}", operationId: "GetTransitGatewayPeering" },
  { method: "GET", path: "/global-networks/{globalNetworkId}/transit-gateway-registrations", operationId: "GetTransitGatewayRegistrations" },
  { method: "POST", path: "/global-networks/{globalNetworkId}/transit-gateway-registrations", operationId: "RegisterTransitGateway" },
  { method: "GET", path: "/transit-gateway-route-table-attachments/{attachmentId}", operationId: "GetTransitGatewayRouteTableAttachment" },
  { method: "GET", path: "/vpc-attachments/{attachmentId}", operationId: "GetVpcAttachment" },
  { method: "PATCH", path: "/vpc-attachments/{attachmentId}", operationId: "UpdateVpcAttachment" },
  { method: "GET", path: "/attachments", operationId: "ListAttachments" },
  { method: "GET", path: "/core-networks/{coreNetworkId}/core-network-policy-versions", operationId: "ListCoreNetworkPolicyVersions" },
  { method: "GET", path: "/organizations/service-access", operationId: "ListOrganizationServiceAccessStatus" },
  { method: "POST", path: "/organizations/service-access", operationId: "StartOrganizationServiceAccessUpdate" },
  { method: "GET", path: "/peerings", operationId: "ListPeerings" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/attachments/{attachmentId}/reject", operationId: "RejectAttachment" },
  { method: "POST", path: "/core-networks/{coreNetworkId}/core-network-policy-versions/{policyVersionId}/restore", operationId: "RestoreCoreNetworkPolicyVersion" },
  { method: "POST", path: "/global-networks/{globalNetworkId}/route-analyses", operationId: "StartRouteAnalysis" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "PATCH", path: "/global-networks/{globalNetworkId}/network-resources/{resourceArn}/metadata", operationId: "UpdateNetworkResourceMetadata" },
];

/** Identifier of one operation. */
export type OperationId = string;

/** Request payload of an operation, keyed by its OpenAPI parameter names. */
export interface OperationRequest extends JsonObject {
  /** Path parameters, keyed by template placeholder name. */
  path?: Record<string, string | number>;
  /** Query-string parameters. */
  query?: Record<string, string | number | boolean | Array<string | number>>;
  /** JSON request body. */
  body?: JsonObject;
}

/** Result of an operation: the parsed JSON response body. */
export type OperationResult = JsonObject;

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object") {
    const record = body as Record<string, unknown>;
    for (const key of ["__type", "code", "Code"]) {
      const raw = record[key];
      if (typeof raw === "string" && raw.length > 0) {
        const at = raw.indexOf("#");
        return at < 0 ? raw : raw.slice(at + 1);
      }
    }
  }
  return undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for AWS Network Manager.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin wrapper.
 */
export class NetworkManagerClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: NetworkManagerClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://networkmanager.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Performs one OpenAPI operation against the configured endpoint. */
  async request(
    method: string,
    pathTemplate: string,
    input: OperationRequest = {},
    options?: RequestOptions
  ): Promise<OperationResult> {
    const path = appendQuery(fillPath(pathTemplate, input.path), input.query);
    const url = this.buildUrl(path);
    const payload = input.body === undefined ? undefined : JSON.stringify(input.body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as OperationResult;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new NetworkManagerApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof NetworkManagerApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Performs the operation registered under `operationId` in {@link SDK_ENDPOINTS}. */
  call(
    operationId: string,
    input: OperationRequest = {},
    options?: RequestOptions
  ): Promise<OperationResult> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (endpoint === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request(endpoint.method, endpoint.path, input, options);
  }

  /** Accepts a core network attachment request. */
  acceptAttachment(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("AcceptAttachment", input, options);
  }

  /** Associates a core network Connect peer with a device and optionally a link. */
  associateConnectPeer(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("AssociateConnectPeer", input, options);
  }

  /** Returns information about core network Connect peer associations. */
  getConnectPeerAssociations(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("GetConnectPeerAssociations", input, options);
  }

  /** Associates a customer gateway with a device and optionally a link. */
  associateCustomerGateway(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("AssociateCustomerGateway", input, options);
  }

  /** Gets association information for customer gateways. */
  getCustomerGatewayAssociations(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("GetCustomerGatewayAssociations", input, options);
  }

  /** Associates a link to a device. */
  associateLink(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("AssociateLink", input, options);
  }

  /** Gets the link associations for a device or a link. */
  getLinkAssociations(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("GetLinkAssociations", input, options);
  }

  /** Associates a transit gateway Connect peer with a device and optionally a link. */
  associateTransitGatewayConnectPeer(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("AssociateTransitGatewayConnectPeer", input, options);
  }

  /** Gets transit gateway Connect peer associations in a global network. */
  getTransitGatewayConnectPeerAssociations(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("GetTransitGatewayConnectPeerAssociations", input, options);
  }

  /** Creates a core network Connect attachment from an existing VPC attachment. */
  createConnectAttachment(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("CreateConnectAttachment", input, options);
  }

  /** Creates a core network Connect peer for a Connect attachment. */
  createConnectPeer(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("CreateConnectPeer", input, options);
  }

  /** Returns a list of core network Connect peers. */
  listConnectPeers(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("ListConnectPeers", input, options);
  }

  /** Creates a connection between two devices. */
  createConnection(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("CreateConnection", input, options);
  }

  /** Gets information about one or more connections in a global network. */
  getConnections(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("GetConnections", input, options);
  }

  /** Creates a core network as part of a global network. */
  createCoreNetwork(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("CreateCoreNetwork", input, options);
  }

  /** Returns a list of owned and shared core networks. */
  listCoreNetworks(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("ListCoreNetworks", input, options);
  }

  /** Creates a device in a global network. */
  createDevice(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("CreateDevice", input, options);
  }

  /** Gets information about one or more devices in a global network. */
  getDevices(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("GetDevices", input, options);
  }

  /** Creates a new, empty global network. */
  createGlobalNetwork(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("CreateGlobalNetwork", input, options);
  }

  /** Describes one or more global networks. */
  describeGlobalNetworks(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("DescribeGlobalNetworks", input, options);
  }

  /** Creates a link for a site. */
  createLink(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("CreateLink", input, options);
  }

  /** Gets information about one or more links in a global network. */
  getLinks(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("GetLinks", input, options);
  }

  /** Creates a site in a global network. */
  createSite(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("CreateSite", input, options);
  }

  /** Gets information about one or more sites in a global network. */
  getSites(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("GetSites", input, options);
  }

  /** Creates a site-to-site VPN attachment on an edge location of a core network. */
  createSiteToSiteVpnAttachment(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("CreateSiteToSiteVpnAttachment", input, options);
  }

  /** Creates a transit gateway peering connection. */
  createTransitGatewayPeering(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("CreateTransitGatewayPeering", input, options);
  }

  /** Creates a transit gateway route table attachment. */
  createTransitGatewayRouteTableAttachment(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("CreateTransitGatewayRouteTableAttachment", input, options);
  }

  /** Creates a VPC attachment on an edge location of a core network. */
  createVpcAttachment(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("CreateVpcAttachment", input, options);
  }

  /** Deletes an attachment. */
  deleteAttachment(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("DeleteAttachment", input, options);
  }

  /** Deletes a Connect peer. */
  deleteConnectPeer(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("DeleteConnectPeer", input, options);
  }

  /** Returns information about a core network Connect peer. */
  getConnectPeer(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("GetConnectPeer", input, options);
  }

  /** Deletes the specified connection in a global network. */
  deleteConnection(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("DeleteConnection", input, options);
  }

  /** Updates the information for an existing connection. */
  updateConnection(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("UpdateConnection", input, options);
  }

  /** Deletes a core network along with all core network policies. */
  deleteCoreNetwork(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("DeleteCoreNetwork", input, options);
  }

  /** Returns information about the LIVE policy for a core network. */
  getCoreNetwork(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("GetCoreNetwork", input, options);
  }

  /** Updates the description of a core network. */
  updateCoreNetwork(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("UpdateCoreNetwork", input, options);
  }

  /** Deletes a policy version from a core network. */
  deleteCoreNetworkPolicyVersion(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("DeleteCoreNetworkPolicyVersion", input, options);
  }

  /** Deletes an existing device. */
  deleteDevice(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("DeleteDevice", input, options);
  }

  /** Updates the details for an existing device. */
  updateDevice(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("UpdateDevice", input, options);
  }

  /** Deletes an existing global network. */
  deleteGlobalNetwork(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("DeleteGlobalNetwork", input, options);
  }

  /** Updates an existing global network. */
  updateGlobalNetwork(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("UpdateGlobalNetwork", input, options);
  }

  /** Deletes an existing link. */
  deleteLink(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("DeleteLink", input, options);
  }

  /** Updates the details for an existing link. */
  updateLink(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("UpdateLink", input, options);
  }

  /** Deletes an existing peering connection. */
  deletePeering(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("DeletePeering", input, options);
  }

  /** Deletes a resource policy for the specified resource. */
  deleteResourcePolicy(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("DeleteResourcePolicy", input, options);
  }

  /** Returns information about a resource policy. */
  getResourcePolicy(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("GetResourcePolicy", input, options);
  }

  /** Creates or updates a resource policy. */
  putResourcePolicy(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("PutResourcePolicy", input, options);
  }

  /** Deletes an existing site. */
  deleteSite(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("DeleteSite", input, options);
  }

  /** Updates the information for an existing site. */
  updateSite(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("UpdateSite", input, options);
  }

  /** Deregisters a transit gateway from a global network. */
  deregisterTransitGateway(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("DeregisterTransitGateway", input, options);
  }

  /** Disassociates a core network Connect peer from a device and link. */
  disassociateConnectPeer(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("DisassociateConnectPeer", input, options);
  }

  /** Disassociates a customer gateway from a device and a link. */
  disassociateCustomerGateway(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("DisassociateCustomerGateway", input, options);
  }

  /** Disassociates an existing device from a link. */
  disassociateLink(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("DisassociateLink", input, options);
  }

  /** Disassociates a transit gateway Connect peer from a device and link. */
  disassociateTransitGatewayConnectPeer(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("DisassociateTransitGatewayConnectPeer", input, options);
  }

  /** Executes a change set on a core network. */
  executeCoreNetworkChangeSet(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("ExecuteCoreNetworkChangeSet", input, options);
  }

  /** Returns information about a core network Connect attachment. */
  getConnectAttachment(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("GetConnectAttachment", input, options);
  }

  /** Returns information about a core network change event. */
  getCoreNetworkChangeEvents(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("GetCoreNetworkChangeEvents", input, options);
  }

  /** Returns a change set between the LIVE core network policy and a submitted policy. */
  getCoreNetworkChangeSet(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("GetCoreNetworkChangeSet", input, options);
  }

  /** Returns details about a core network policy. */
  getCoreNetworkPolicy(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("GetCoreNetworkPolicy", input, options);
  }

  /** Creates a new, immutable version of a core network policy. */
  putCoreNetworkPolicy(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("PutCoreNetworkPolicy", input, options);
  }

  /** Gets the count of network resources, by resource type, for a global network. */
  getNetworkResourceCounts(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("GetNetworkResourceCounts", input, options);
  }

  /** Gets the network resource relationships for a global network. */
  getNetworkResourceRelationships(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("GetNetworkResourceRelationships", input, options);
  }

  /** Describes the network resources for a global network. */
  getNetworkResources(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("GetNetworkResources", input, options);
  }

  /** Gets the network routes of a global network. */
  getNetworkRoutes(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("GetNetworkRoutes", input, options);
  }

  /** Gets the network telemetry of a global network. */
  getNetworkTelemetry(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("GetNetworkTelemetry", input, options);
  }

  /** Gets information about a route analysis. */
  getRouteAnalysis(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("GetRouteAnalysis", input, options);
  }

  /** Returns information about a site-to-site VPN attachment. */
  getSiteToSiteVpnAttachment(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("GetSiteToSiteVpnAttachment", input, options);
  }

  /** Returns information about a transit gateway peering. */
  getTransitGatewayPeering(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("GetTransitGatewayPeering", input, options);
  }

  /** Gets information about transit gateway registrations in a global network. */
  getTransitGatewayRegistrations(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("GetTransitGatewayRegistrations", input, options);
  }

  /** Registers a transit gateway in a global network. */
  registerTransitGateway(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("RegisterTransitGateway", input, options);
  }

  /** Returns information about a transit gateway route table attachment. */
  getTransitGatewayRouteTableAttachment(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("GetTransitGatewayRouteTableAttachment", input, options);
  }

  /** Returns information about a VPC attachment. */
  getVpcAttachment(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("GetVpcAttachment", input, options);
  }

  /** Updates a VPC attachment. */
  updateVpcAttachment(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("UpdateVpcAttachment", input, options);
  }

  /** Returns a list of core network attachments. */
  listAttachments(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("ListAttachments", input, options);
  }

  /** Returns a list of core network policy versions. */
  listCoreNetworkPolicyVersions(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("ListCoreNetworkPolicyVersions", input, options);
  }

  /** Gets the Service Linked Role deployment status of an organization. */
  listOrganizationServiceAccessStatus(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("ListOrganizationServiceAccessStatus", input, options);
  }

  /** Enables the Network Manager service for an organization. */
  startOrganizationServiceAccessUpdate(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("StartOrganizationServiceAccessUpdate", input, options);
  }

  /** Lists the peerings for a core network. */
  listPeerings(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("ListPeerings", input, options);
  }

  /** Lists the tags for a specified resource. */
  listTagsForResource(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("ListTagsForResource", input, options);
  }

  /** Tags a specified resource. */
  tagResource(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("TagResource", input, options);
  }

  /** Rejects a core network attachment request. */
  rejectAttachment(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("RejectAttachment", input, options);
  }

  /** Restores a previous policy version as a new core network policy version. */
  restoreCoreNetworkPolicyVersion(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("RestoreCoreNetworkPolicyVersion", input, options);
  }

  /** Starts analyzing the routing path between a source and a destination. */
  startRouteAnalysis(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("StartRouteAnalysis", input, options);
  }

  /** Removes tags from a specified resource. */
  untagResource(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("UntagResource", input, options);
  }

  /** Updates the resource metadata for a global network. */
  updateNetworkResourceMetadata(input: OperationRequest = {}, options?: RequestOptions): Promise<OperationResult> {
    return this.call("UpdateNetworkResourceMetadata", input, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: NetworkManagerClientConfig = {}): NetworkManagerClient {
  return new NetworkManagerClient(config);
}

/** Looks up the endpoint specification of one operation. */
export function findEndpoint(operationId: string): EndpointSpec | undefined {
  return SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
}

/** Dispatches an operation by its OpenAPI operationId. */
export function invokeOperation(
  client: NetworkManagerClient,
  operationId: string,
  input: OperationRequest = {},
  options?: RequestOptions
): Promise<OperationResult> {
  return client.call(operationId, input, options);
}

export { appendQuery, fillPath, resolveSameOrigin };
export type { QueryParams };
