/**
 * Zero-dependency TypeScript SDK for AWS Network Manager (2019-07-05).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests follow the AWS REST-JSON protocol: the HTTP verb
 * and path come from the OpenAPI document, path/query parameters travel in the
 * URL and the request payload is a JSON body.
 *
 * Every operation method is installed from {@link SDK_ENDPOINTS} at load time,
 * so the endpoint table is the single source of truth for dispatch, typings and
 * the MCP server.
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
export const SDK_ENDPOINTS = [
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
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof SDK_ENDPOINTS)[number]["operationId"];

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

/** Signature shared by every operation method. */
export type OperationMethod = (
  input?: OperationRequest,
  options?: RequestOptions
) => Promise<OperationResult>;

/** `GetDevices` -> `getDevices`. */
type LowerFirst<S extends string> = S extends `${infer Head}${infer Tail}`
  ? `${Lowercase<Head>}${Tail}`
  : S;

/** Method surface of the SDK, derived from {@link SDK_ENDPOINTS}. */
export type NetworkManagerOperations = {
  [Id in OperationId as LowerFirst<Id>]: OperationMethod;
};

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
 * backoff) live in one place so each endpoint method stays a thin wrapper
 * installed from the endpoint table.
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
    const endpoint = findEndpoint(operationId);
    if (endpoint === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request(endpoint.method, endpoint.path, input, options);
  }
}

/** The operation methods of {@link NetworkManagerClient}, installed from the endpoint table. */
export interface NetworkManagerClient extends NetworkManagerOperations {}

const operationMethods = NetworkManagerClient.prototype as unknown as Record<
  string,
  OperationMethod
>;
for (const endpoint of SDK_ENDPOINTS) {
  const { operationId, method, path } = endpoint;
  operationMethods[LowerFirstName(operationId)] = function (
    this: NetworkManagerClient,
    input: OperationRequest = {},
    options?: RequestOptions
  ): Promise<OperationResult> {
    return this.request(method, path, input, options);
  };
}

/** Runtime counterpart of the {@link LowerFirst} type. */
function LowerFirstName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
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
