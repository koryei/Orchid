/**
 * Zero-dependency TypeScript SDK for AWS Global Accelerator (2018-08-08).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests follow the AWS JSON 1.1 protocol: every operation
 * is a POST to the service root with an `X-Amz-Target` header naming the
 * operation and a JSON body.
 */
import { abortError, isAborted, sleep } from "./abort";
import { appendQuery } from "./query";
import { isRetryableStatus, nextBackoffMs, normaliseRetries, normaliseTimeout } from "./retry";
import {
  assertNoPrototypePollution,
  assertPayloadSize,
  redactSecrets,
  sanitizeHeaders,
} from "./security";
import { resolveSameOrigin } from "./url";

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

/** Configuration for {@link GlobalAcceleratorClient}. */
export interface GlobalAcceleratorClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class GlobalAcceleratorApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "GlobalAcceleratorApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

/** Error thrown when a successful response body is not valid JSON. */
export class MalformedResponseError extends Error {
  readonly operationId: string;
  readonly body: string;

  constructor(operationId: string, body: string) {
    super(`Malformed JSON response for ${operationId}`);
    this.name = "MalformedResponseError";
    this.operationId = operationId;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://globalaccelerator.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "GlobalAccelerator_V20180706";

/** Amazon Resource Name of a Global Accelerator resource. */
export type GenericString = string;
/** An IPv4 or IPv6 address string. */
export type IpAddress = string;
/** A TCP/UDP port number, 1-65535. */
export type PortNumber = number;
/** Opaque pagination token. */
export type NextToken = string;
/** Maximum number of results returned by one page. */
export type MaxResults = number;
/** Idempotency token that distinguishes repeated calls. */
export type IdempotencyToken = string;
/** IP address type supported by an accelerator. */
export type IpAddressType = "IPV4" | "DUAL_STACK";
/** Protocol for client connections to a listener. */
export type Protocol = "TCP" | "UDP";
/** Client affinity of a listener. */
export type ClientAffinity = "NONE" | "SOURCE_IP";
/** Health check protocol of an endpoint group. */
export type HealthCheckProtocol = "TCP" | "HTTP" | "HTTPS";
/** Deployment status of an accelerator. */
export type AcceleratorStatus = "DEPLOYED" | "IN_PROGRESS";
/** State of a bring-your-own-IP address range. */
export type ByoipCidrState =
  | "PENDING_PROVISIONING"
  | "READY"
  | "PENDING_ADVERTISING"
  | "ADVERTISING"
  | "PENDING_WITHDRAWING"
  | "PENDING_DEPROVISIONING"
  | "DEPROVISIONED"
  | "FAILED_PROVISION"
  | "FAILED_ADVERTISING"
  | "FAILED_WITHDRAW"
  | "FAILED_DEPROVISION";
/** Whether a custom routing destination may receive traffic. */
export type CustomRoutingDestinationTrafficState = "ALLOW" | "DENY";
/** Health state of an endpoint. */
export type HealthState = "INITIAL" | "HEALTHY" | "UNHEALTHY";
/** Address family of an IP set. */
export type IpAddressFamily = "IPv4" | "IPv6";

/** A key/value tag applied to a resource. */
export interface Tag {
  Key: string;
  Value: string;
}

/** An inclusive range of ports. */
export interface PortRange {
  FromPort?: PortNumber;
  ToPort?: PortNumber;
}

/** A port override mapping a listener port to an endpoint port. */
export interface PortOverride {
  ListenerPort?: PortNumber;
  EndpointPort?: PortNumber;
}

/** An IPv4 or IPv6 address set assigned to an accelerator. */
export interface IpSet {
  IpFamily?: GenericString;
  IpAddresses?: IpAddress[];
  IpAddressFamily?: IpAddressFamily;
}

/** An endpoint of a standard accelerator. */
export interface EndpointConfiguration {
  EndpointId?: GenericString;
  Weight?: number;
  ClientIPPreservationEnabled?: boolean;
}

/** An endpoint of a custom routing accelerator. */
export interface CustomRoutingEndpointConfiguration {
  EndpointId?: GenericString;
}

/** An endpoint description returned by the service. */
export interface EndpointDescription {
  EndpointId?: GenericString;
  Weight?: number;
  HealthState?: HealthState;
  HealthReason?: GenericString;
  ClientIPPreservationEnabled?: boolean;
}

/** An endpoint identifier used when removing endpoints. */
export interface EndpointIdentifier {
  EndpointId: GenericString;
  ClientIPPreservationEnabled?: boolean;
}

/** Port range and protocol configuration for a custom routing endpoint group. */
export interface CustomRoutingDestinationConfiguration {
  FromPort: PortNumber;
  ToPort: PortNumber;
  Protocols: Array<"TCP" | "UDP">;
}

/** An IP address/port combination. */
export interface SocketAddress {
  IpAddress?: GenericString;
  Port?: PortNumber;
}

/** A signed document authorising BYOIP for an account. */
export interface CidrAuthorizationContext {
  Message: GenericString;
  Signature: GenericString;
}

export interface AddCustomRoutingEndpointsRequest extends JsonObject {
  EndpointConfigurations: CustomRoutingEndpointConfiguration[];
  EndpointGroupArn: GenericString;
}

export interface AddCustomRoutingEndpointsResponse extends JsonObject {
  EndpointDescriptions?: CustomRoutingEndpointConfiguration[];
  EndpointGroupArn?: GenericString;
}

export interface AddEndpointsRequest extends JsonObject {
  EndpointConfigurations: EndpointConfiguration[];
  EndpointGroupArn: GenericString;
}

export interface AddEndpointsResponse extends JsonObject {
  EndpointDescriptions?: EndpointDescription[];
  EndpointGroupArn?: GenericString;
}

export interface AdvertiseByoipCidrRequest extends JsonObject {
  Cidr: GenericString;
}

export interface AdvertiseByoipCidrResponse extends JsonObject {
  ByoipCidr?: JsonObject;
}

export interface AllowCustomRoutingTrafficRequest extends JsonObject {
  EndpointGroupArn: GenericString;
  EndpointId: GenericString;
  DestinationAddresses?: IpAddress[];
  DestinationPorts?: PortNumber[];
  AllowAllTrafficToEndpoint?: boolean;
}

export interface CreateAcceleratorRequest extends JsonObject {
  Name: GenericString;
  IpAddressType?: IpAddressType;
  IpAddresses?: IpAddress[];
  Enabled?: boolean;
  IdempotencyToken: IdempotencyToken;
  Tags?: Tag[];
}

export interface CreateAcceleratorResponse extends JsonObject {
  Accelerator?: JsonObject;
}

export interface CreateCustomRoutingAcceleratorRequest extends JsonObject {
  Name: GenericString;
  IpAddressType?: IpAddressType;
  IpAddresses?: IpAddress[];
  Enabled?: boolean;
  IdempotencyToken: IdempotencyToken;
  Tags?: Tag[];
}

export interface CreateCustomRoutingAcceleratorResponse extends JsonObject {
  Accelerator?: JsonObject;
}

export interface CreateCustomRoutingEndpointGroupRequest extends JsonObject {
  ListenerArn: GenericString;
  EndpointGroupRegion: GenericString;
  DestinationConfigurations: CustomRoutingDestinationConfiguration[];
  IdempotencyToken: IdempotencyToken;
}

export interface CreateCustomRoutingEndpointGroupResponse extends JsonObject {
  EndpointGroup?: JsonObject;
}

export interface CreateCustomRoutingListenerRequest extends JsonObject {
  AcceleratorArn: GenericString;
  PortRanges: PortRange[];
  IdempotencyToken: IdempotencyToken;
}

export interface CreateCustomRoutingListenerResponse extends JsonObject {
  Listener?: JsonObject;
}

export interface CreateEndpointGroupRequest extends JsonObject {
  ListenerArn: GenericString;
  EndpointGroupRegion: GenericString;
  EndpointConfigurations?: EndpointConfiguration[];
  TrafficDialPercentage?: number;
  HealthCheckPort?: number;
  HealthCheckProtocol?: HealthCheckProtocol;
  HealthCheckPath?: string;
  HealthCheckIntervalSeconds?: number;
  ThresholdCount?: number;
  IdempotencyToken: IdempotencyToken;
  PortOverrides?: PortOverride[];
}

export interface CreateEndpointGroupResponse extends JsonObject {
  EndpointGroup?: JsonObject;
}

export interface CreateListenerRequest extends JsonObject {
  AcceleratorArn: GenericString;
  PortRanges: PortRange[];
  Protocol: Protocol;
  ClientAffinity?: ClientAffinity;
  IdempotencyToken: IdempotencyToken;
}

export interface CreateListenerResponse extends JsonObject {
  Listener?: JsonObject;
}

export interface DeleteAcceleratorRequest extends JsonObject {
  AcceleratorArn: GenericString;
}

export interface DeleteCustomRoutingAcceleratorRequest extends JsonObject {
  AcceleratorArn: GenericString;
}

export interface DeleteCustomRoutingEndpointGroupRequest extends JsonObject {
  EndpointGroupArn: GenericString;
}

export interface DeleteCustomRoutingListenerRequest extends JsonObject {
  ListenerArn: GenericString;
}

export interface DeleteEndpointGroupRequest extends JsonObject {
  EndpointGroupArn: GenericString;
}

export interface DeleteListenerRequest extends JsonObject {
  ListenerArn: GenericString;
}

export interface DenyCustomRoutingTrafficRequest extends JsonObject {
  EndpointGroupArn: GenericString;
  EndpointId: GenericString;
  DestinationAddresses?: IpAddress[];
  DestinationPorts?: PortNumber[];
  DenyAllTrafficToEndpoint?: boolean;
}

export interface DeprovisionByoipCidrRequest extends JsonObject {
  Cidr: GenericString;
}

export interface DeprovisionByoipCidrResponse extends JsonObject {
  ByoipCidr?: JsonObject;
}

export interface DescribeAcceleratorRequest extends JsonObject {
  AcceleratorArn: GenericString;
}

export interface DescribeAcceleratorResponse extends JsonObject {
  Accelerator?: JsonObject;
}

export interface DescribeAcceleratorAttributesRequest extends JsonObject {
  AcceleratorArn: GenericString;
}

export interface DescribeAcceleratorAttributesResponse extends JsonObject {
  AcceleratorAttributes?: JsonObject;
}

export interface DescribeCustomRoutingAcceleratorRequest extends JsonObject {
  AcceleratorArn: GenericString;
}

export interface DescribeCustomRoutingAcceleratorResponse extends JsonObject {
  Accelerator?: JsonObject;
}

export interface DescribeCustomRoutingAcceleratorAttributesRequest extends JsonObject {
  AcceleratorArn: GenericString;
}

export interface DescribeCustomRoutingAcceleratorAttributesResponse extends JsonObject {
  AcceleratorAttributes?: JsonObject;
}

export interface DescribeCustomRoutingEndpointGroupRequest extends JsonObject {
  EndpointGroupArn: GenericString;
}

export interface DescribeCustomRoutingEndpointGroupResponse extends JsonObject {
  EndpointGroup?: JsonObject;
}

export interface DescribeCustomRoutingListenerRequest extends JsonObject {
  ListenerArn: GenericString;
}

export interface DescribeCustomRoutingListenerResponse extends JsonObject {
  Listener?: JsonObject;
}

export interface DescribeEndpointGroupRequest extends JsonObject {
  EndpointGroupArn: GenericString;
}

export interface DescribeEndpointGroupResponse extends JsonObject {
  EndpointGroup?: JsonObject;
}

export interface DescribeListenerRequest extends JsonObject {
  ListenerArn: GenericString;
}

export interface DescribeListenerResponse extends JsonObject {
  Listener?: JsonObject;
}

export interface ListAcceleratorsRequest extends JsonObject {
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListAcceleratorsResponse extends JsonObject {
  Accelerators?: JsonObject[];
  NextToken?: GenericString;
}

export interface ListByoipCidrsRequest extends JsonObject {
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListByoipCidrsResponse extends JsonObject {
  ByoipCidrs?: JsonObject[];
  NextToken?: GenericString;
}

export interface ListCustomRoutingAcceleratorsRequest extends JsonObject {
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListCustomRoutingAcceleratorsResponse extends JsonObject {
  Accelerators?: JsonObject[];
  NextToken?: GenericString;
}

export interface ListCustomRoutingEndpointGroupsRequest extends JsonObject {
  ListenerArn: GenericString;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListCustomRoutingEndpointGroupsResponse extends JsonObject {
  EndpointGroups?: JsonObject[];
  NextToken?: GenericString;
}

export interface ListCustomRoutingListenersRequest extends JsonObject {
  AcceleratorArn: GenericString;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListCustomRoutingListenersResponse extends JsonObject {
  Listeners?: JsonObject[];
  NextToken?: GenericString;
}

export interface ListCustomRoutingPortMappingsRequest extends JsonObject {
  AcceleratorArn: GenericString;
  EndpointGroupArn?: GenericString;
  MaxResults?: number;
  NextToken?: NextToken;
}

export interface ListCustomRoutingPortMappingsResponse extends JsonObject {
  PortMappings?: JsonObject[];
  NextToken?: GenericString;
}

export interface ListCustomRoutingPortMappingsByDestinationRequest extends JsonObject {
  EndpointId: GenericString;
  DestinationAddress: GenericString;
  MaxResults?: number;
  NextToken?: NextToken;
}

export interface ListCustomRoutingPortMappingsByDestinationResponse extends JsonObject {
  DestinationPortMappings?: JsonObject[];
  NextToken?: GenericString;
}

export interface ListEndpointGroupsRequest extends JsonObject {
  ListenerArn: GenericString;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListEndpointGroupsResponse extends JsonObject {
  EndpointGroups?: JsonObject[];
  NextToken?: GenericString;
}

export interface ListListenersRequest extends JsonObject {
  AcceleratorArn: GenericString;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListListenersResponse extends JsonObject {
  Listeners?: JsonObject[];
  NextToken?: GenericString;
}

export interface ListTagsForResourceRequest extends JsonObject {
  ResourceArn: GenericString;
}

export interface ListTagsForResourceResponse extends JsonObject {
  Tags?: Tag[];
}

export interface ProvisionByoipCidrRequest extends JsonObject {
  Cidr: GenericString;
  CidrAuthorizationContext: CidrAuthorizationContext;
}

export interface ProvisionByoipCidrResponse extends JsonObject {
  ByoipCidr?: JsonObject;
}

export interface RemoveCustomRoutingEndpointsRequest extends JsonObject {
  EndpointIds: GenericString[];
  EndpointGroupArn: GenericString;
}

export interface RemoveEndpointsRequest extends JsonObject {
  EndpointIdentifiers: EndpointIdentifier[];
  EndpointGroupArn: GenericString;
}

export interface TagResourceRequest extends JsonObject {
  ResourceArn: GenericString;
  Tags: Tag[];
}

export interface UntagResourceRequest extends JsonObject {
  ResourceArn: GenericString;
  TagKeys: GenericString[];
}

export interface UpdateAcceleratorRequest extends JsonObject {
  AcceleratorArn: GenericString;
  Name?: GenericString;
  IpAddressType?: IpAddressType;
  Enabled?: boolean;
}

export interface UpdateAcceleratorResponse extends JsonObject {
  Accelerator?: JsonObject;
}

export interface UpdateAcceleratorAttributesRequest extends JsonObject {
  AcceleratorArn: GenericString;
  FlowLogsEnabled?: boolean;
  FlowLogsS3Bucket?: GenericString;
  FlowLogsS3Prefix?: GenericString;
}

export interface UpdateAcceleratorAttributesResponse extends JsonObject {
  AcceleratorAttributes?: JsonObject;
}

export interface UpdateCustomRoutingAcceleratorRequest extends JsonObject {
  AcceleratorArn: GenericString;
  Name?: GenericString;
  IpAddressType?: IpAddressType;
  Enabled?: boolean;
}

export interface UpdateCustomRoutingAcceleratorResponse extends JsonObject {
  Accelerator?: JsonObject;
}

export interface UpdateCustomRoutingAcceleratorAttributesRequest extends JsonObject {
  AcceleratorArn: GenericString;
  FlowLogsEnabled?: boolean;
  FlowLogsS3Bucket?: GenericString;
  FlowLogsS3Prefix?: GenericString;
}

export interface UpdateCustomRoutingAcceleratorAttributesResponse extends JsonObject {
  AcceleratorAttributes?: JsonObject;
}

export interface UpdateCustomRoutingListenerRequest extends JsonObject {
  ListenerArn: GenericString;
  PortRanges: PortRange[];
}

export interface UpdateCustomRoutingListenerResponse extends JsonObject {
  Listener?: JsonObject;
}

export interface UpdateEndpointGroupRequest extends JsonObject {
  EndpointGroupArn: GenericString;
  EndpointConfigurations?: EndpointConfiguration[];
  TrafficDialPercentage?: number;
  HealthCheckPort?: number;
  HealthCheckProtocol?: HealthCheckProtocol;
  HealthCheckPath?: string;
  HealthCheckIntervalSeconds?: number;
  ThresholdCount?: number;
  PortOverrides?: PortOverride[];
}

export interface UpdateEndpointGroupResponse extends JsonObject {
  EndpointGroup?: JsonObject;
}

export interface UpdateListenerRequest extends JsonObject {
  ListenerArn: GenericString;
  PortRanges?: PortRange[];
  Protocol?: Protocol;
  ClientAffinity?: ClientAffinity;
}

export interface UpdateListenerResponse extends JsonObject {
  Listener?: JsonObject;
}

export interface WithdrawByoipCidrRequest extends JsonObject {
  Cidr: GenericString;
}

export interface WithdrawByoipCidrResponse extends JsonObject {
  ByoipCidr?: JsonObject;
}

/** Result of an operation whose OpenAPI response carries no body. */
export type EmptyResult = JsonObject;

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "AddCustomRoutingEndpoints",
  "AddEndpoints",
  "AdvertiseByoipCidr",
  "AllowCustomRoutingTraffic",
  "CreateAccelerator",
  "CreateCustomRoutingAccelerator",
  "CreateCustomRoutingEndpointGroup",
  "CreateCustomRoutingListener",
  "CreateEndpointGroup",
  "CreateListener",
  "DeleteAccelerator",
  "DeleteCustomRoutingAccelerator",
  "DeleteCustomRoutingEndpointGroup",
  "DeleteCustomRoutingListener",
  "DeleteEndpointGroup",
  "DeleteListener",
  "DenyCustomRoutingTraffic",
  "DeprovisionByoipCidr",
  "DescribeAccelerator",
  "DescribeAcceleratorAttributes",
  "DescribeCustomRoutingAccelerator",
  "DescribeCustomRoutingAcceleratorAttributes",
  "DescribeCustomRoutingEndpointGroup",
  "DescribeCustomRoutingListener",
  "DescribeEndpointGroup",
  "DescribeListener",
  "ListAccelerators",
  "ListByoipCidrs",
  "ListCustomRoutingAccelerators",
  "ListCustomRoutingEndpointGroups",
  "ListCustomRoutingListeners",
  "ListCustomRoutingPortMappings",
  "ListCustomRoutingPortMappingsByDestination",
  "ListEndpointGroups",
  "ListListeners",
  "ListTagsForResource",
  "ProvisionByoipCidr",
  "RemoveCustomRoutingEndpoints",
  "RemoveEndpoints",
  "TagResource",
  "UntagResource",
  "UpdateAccelerator",
  "UpdateAcceleratorAttributes",
  "UpdateCustomRoutingAccelerator",
  "UpdateCustomRoutingAcceleratorAttributes",
  "UpdateCustomRoutingListener",
  "UpdateEndpointGroup",
  "UpdateListener",
  "WithdrawByoipCidr",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`,
  operationId,
}));

/** Recursively redacts credentials from strings inside a parsed JSON value. */
function redactValue(value: unknown): unknown {
  if (typeof value === "string") {
    return redactSecrets(value);
  }
  if (Array.isArray(value)) {
    return value.map(redactValue);
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      out[key] = redactValue(entry);
    }
    return out;
  }
  return value;
}

function parseBody(text: string, operationId: string): unknown {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return {};
  }
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    throw new MalformedResponseError(operationId, redactSecrets(trimmed));
  }
}

function parseErrorBody(text: string): unknown {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return {};
  }
  try {
    return redactValue(JSON.parse(trimmed) as unknown);
  } catch {
    return redactSecrets(trimmed);
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object" && "__type" in body) {
    const raw = (body as Record<string, unknown>)["__type"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      return at < 0 ? raw : raw.slice(at + 1);
    }
  }
  return undefined;
}

/**
 * Client for AWS Global Accelerator.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper. Every outbound
 * request is validated first: headers may not smuggle CRLF, bodies may not be
 * prototype-polluted or oversized, and URLs stay locked to the base origin.
 */
export class GlobalAcceleratorClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: GlobalAcceleratorClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://globalaccelerator.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = sanitizeHeaders({
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...config.headers,
    });
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = normaliseTimeout(config.timeoutMs, 15_000);
    this.maxRetries = normaliseRetries(config.maxRetries, 2);
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: OperationId): string {
    return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
  }

  private async invoke<T>(
    operationId: OperationId,
    body: JsonObject | undefined,
    options?: RequestOptions,
    query?: Record<string, string | number | undefined>
  ): Promise<T> {
    const path = appendQuery(this.operationPath(operationId), query ?? {});
    const url = this.buildUrl(path);
    if (body !== undefined) {
      assertNoPrototypePollution(body);
    }
    const payload = body === undefined ? undefined : JSON.stringify(body);
    if (payload !== undefined) {
      assertPayloadSize(payload);
    }
    const extraHeaders = sanitizeHeaders(options?.headers ?? {});
    const external = options?.signal ?? this.signal;
    const cancelled = (): boolean => isAborted(external);
    let lastError: unknown = new Error(`Request ${operationId} was never attempted`);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (cancelled()) {
        throw abortError(external);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort(new Error(`Request ${operationId} timed out after ${this.timeoutMs}ms`));
      }, this.timeoutMs);
      const onAbort = (): void => controller.abort(abortError(external));
      external?.addEventListener("abort", onAbort, { once: true });
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) {
          return parseBody(text, operationId) as T;
        }
        const parsed = parseErrorBody(text);
        if (!cancelled() && isRetryableStatus(response.status) && attempt < this.maxRetries) {
          await sleep(
            nextBackoffMs(attempt, 50, response.headers.get("Retry-After")),
            external
          );
          continue;
        }
        throw new GlobalAcceleratorApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (
          error instanceof GlobalAcceleratorApiError ||
          error instanceof MalformedResponseError ||
          cancelled()
        ) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(nextBackoffMs(attempt, 50, null), external);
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

  /** Associates VPC subnet endpoints with a custom routing accelerator. */
  addCustomRoutingEndpoints(
    body: AddCustomRoutingEndpointsRequest,
    options?: RequestOptions
  ): Promise<AddCustomRoutingEndpointsResponse> {
    return this.invoke<AddCustomRoutingEndpointsResponse>(
      "AddCustomRoutingEndpoints",
      body,
      options
    );
  }

  /** Adds endpoints to an endpoint group. */
  addEndpoints(
    body: AddEndpointsRequest,
    options?: RequestOptions
  ): Promise<AddEndpointsResponse> {
    return this.invoke<AddEndpointsResponse>("AddEndpoints", body, options);
  }

  /** Advertises a provisioned BYOIP address range. */
  advertiseByoipCidr(
    body: AdvertiseByoipCidrRequest,
    options?: RequestOptions
  ): Promise<AdvertiseByoipCidrResponse> {
    return this.invoke<AdvertiseByoipCidrResponse>("AdvertiseByoipCidr", body, options);
  }

  /** Allows traffic to custom routing destinations in a VPC subnet endpoint. */
  allowCustomRoutingTraffic(
    body: AllowCustomRoutingTrafficRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("AllowCustomRoutingTraffic", body, options);
  }

  /** Creates a standard accelerator. */
  createAccelerator(
    body: CreateAcceleratorRequest,
    options?: RequestOptions
  ): Promise<CreateAcceleratorResponse> {
    return this.invoke<CreateAcceleratorResponse>("CreateAccelerator", body, options);
  }

  /** Creates a custom routing accelerator. */
  createCustomRoutingAccelerator(
    body: CreateCustomRoutingAcceleratorRequest,
    options?: RequestOptions
  ): Promise<CreateCustomRoutingAcceleratorResponse> {
    return this.invoke<CreateCustomRoutingAcceleratorResponse>(
      "CreateCustomRoutingAccelerator",
      body,
      options
    );
  }

  /** Creates an endpoint group for a custom routing listener. */
  createCustomRoutingEndpointGroup(
    body: CreateCustomRoutingEndpointGroupRequest,
    options?: RequestOptions
  ): Promise<CreateCustomRoutingEndpointGroupResponse> {
    return this.invoke<CreateCustomRoutingEndpointGroupResponse>(
      "CreateCustomRoutingEndpointGroup",
      body,
      options
    );
  }

  /** Creates a listener for a custom routing accelerator. */
  createCustomRoutingListener(
    body: CreateCustomRoutingListenerRequest,
    options?: RequestOptions
  ): Promise<CreateCustomRoutingListenerResponse> {
    return this.invoke<CreateCustomRoutingListenerResponse>(
      "CreateCustomRoutingListener",
      body,
      options
    );
  }

  /** Creates an endpoint group for a standard accelerator listener. */
  createEndpointGroup(
    body: CreateEndpointGroupRequest,
    options?: RequestOptions
  ): Promise<CreateEndpointGroupResponse> {
    return this.invoke<CreateEndpointGroupResponse>("CreateEndpointGroup", body, options);
  }

  /** Creates a listener for a standard accelerator. */
  createListener(
    body: CreateListenerRequest,
    options?: RequestOptions
  ): Promise<CreateListenerResponse> {
    return this.invoke<CreateListenerResponse>("CreateListener", body, options);
  }

  /** Deletes an accelerator. */
  deleteAccelerator(
    body: DeleteAcceleratorRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteAccelerator", body, options);
  }

  /** Deletes a custom routing accelerator. */
  deleteCustomRoutingAccelerator(
    body: DeleteCustomRoutingAcceleratorRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteCustomRoutingAccelerator", body, options);
  }

  /** Deletes an endpoint group from a custom routing listener. */
  deleteCustomRoutingEndpointGroup(
    body: DeleteCustomRoutingEndpointGroupRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteCustomRoutingEndpointGroup", body, options);
  }

  /** Deletes a listener from a custom routing accelerator. */
  deleteCustomRoutingListener(
    body: DeleteCustomRoutingListenerRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteCustomRoutingListener", body, options);
  }

  /** Deletes an endpoint group from a listener. */
  deleteEndpointGroup(
    body: DeleteEndpointGroupRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteEndpointGroup", body, options);
  }

  /** Deletes a listener from an accelerator. */
  deleteListener(body: DeleteListenerRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteListener", body, options);
  }

  /** Denies traffic to custom routing destinations in a VPC subnet endpoint. */
  denyCustomRoutingTraffic(
    body: DenyCustomRoutingTrafficRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DenyCustomRoutingTraffic", body, options);
  }

  /** Releases a BYOIP address range and its address pool. */
  deprovisionByoipCidr(
    body: DeprovisionByoipCidrRequest,
    options?: RequestOptions
  ): Promise<DeprovisionByoipCidrResponse> {
    return this.invoke<DeprovisionByoipCidrResponse>("DeprovisionByoipCidr", body, options);
  }

  /** Describes an accelerator. */
  describeAccelerator(
    body: DescribeAcceleratorRequest,
    options?: RequestOptions
  ): Promise<DescribeAcceleratorResponse> {
    return this.invoke<DescribeAcceleratorResponse>("DescribeAccelerator", body, options);
  }

  /** Describes the attributes of an accelerator. */
  describeAcceleratorAttributes(
    body: DescribeAcceleratorAttributesRequest,
    options?: RequestOptions
  ): Promise<DescribeAcceleratorAttributesResponse> {
    return this.invoke<DescribeAcceleratorAttributesResponse>(
      "DescribeAcceleratorAttributes",
      body,
      options
    );
  }

  /** Describes a custom routing accelerator. */
  describeCustomRoutingAccelerator(
    body: DescribeCustomRoutingAcceleratorRequest,
    options?: RequestOptions
  ): Promise<DescribeCustomRoutingAcceleratorResponse> {
    return this.invoke<DescribeCustomRoutingAcceleratorResponse>(
      "DescribeCustomRoutingAccelerator",
      body,
      options
    );
  }

  /** Describes the attributes of a custom routing accelerator. */
  describeCustomRoutingAcceleratorAttributes(
    body: DescribeCustomRoutingAcceleratorAttributesRequest,
    options?: RequestOptions
  ): Promise<DescribeCustomRoutingAcceleratorAttributesResponse> {
    return this.invoke<DescribeCustomRoutingAcceleratorAttributesResponse>(
      "DescribeCustomRoutingAcceleratorAttributes",
      body,
      options
    );
  }

  /** Describes an endpoint group of a custom routing accelerator. */
  describeCustomRoutingEndpointGroup(
    body: DescribeCustomRoutingEndpointGroupRequest,
    options?: RequestOptions
  ): Promise<DescribeCustomRoutingEndpointGroupResponse> {
    return this.invoke<DescribeCustomRoutingEndpointGroupResponse>(
      "DescribeCustomRoutingEndpointGroup",
      body,
      options
    );
  }

  /** Describes a listener of a custom routing accelerator. */
  describeCustomRoutingListener(
    body: DescribeCustomRoutingListenerRequest,
    options?: RequestOptions
  ): Promise<DescribeCustomRoutingListenerResponse> {
    return this.invoke<DescribeCustomRoutingListenerResponse>(
      "DescribeCustomRoutingListener",
      body,
      options
    );
  }

  /** Describes an endpoint group. */
  describeEndpointGroup(
    body: DescribeEndpointGroupRequest,
    options?: RequestOptions
  ): Promise<DescribeEndpointGroupResponse> {
    return this.invoke<DescribeEndpointGroupResponse>("DescribeEndpointGroup", body, options);
  }

  /** Describes a listener. */
  describeListener(
    body: DescribeListenerRequest,
    options?: RequestOptions
  ): Promise<DescribeListenerResponse> {
    return this.invoke<DescribeListenerResponse>("DescribeListener", body, options);
  }

  /** Lists the accelerators for an account. */
  listAccelerators(
    body: ListAcceleratorsRequest = {},
    options?: RequestOptions
  ): Promise<ListAcceleratorsResponse> {
    return this.invoke<ListAcceleratorsResponse>("ListAccelerators", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Lists the BYOIP address ranges for an account. */
  listByoipCidrs(
    body: ListByoipCidrsRequest = {},
    options?: RequestOptions
  ): Promise<ListByoipCidrsResponse> {
    return this.invoke<ListByoipCidrsResponse>("ListByoipCidrs", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Lists the custom routing accelerators for an account. */
  listCustomRoutingAccelerators(
    body: ListCustomRoutingAcceleratorsRequest = {},
    options?: RequestOptions
  ): Promise<ListCustomRoutingAcceleratorsResponse> {
    return this.invoke<ListCustomRoutingAcceleratorsResponse>(
      "ListCustomRoutingAccelerators",
      body,
      options,
      { MaxResults: body.MaxResults, NextToken: body.NextToken }
    );
  }

  /** Lists the endpoint groups associated with a custom routing listener. */
  listCustomRoutingEndpointGroups(
    body: ListCustomRoutingEndpointGroupsRequest,
    options?: RequestOptions
  ): Promise<ListCustomRoutingEndpointGroupsResponse> {
    return this.invoke<ListCustomRoutingEndpointGroupsResponse>(
      "ListCustomRoutingEndpointGroups",
      body,
      options,
      { MaxResults: body.MaxResults, NextToken: body.NextToken }
    );
  }

  /** Lists the listeners of a custom routing accelerator. */
  listCustomRoutingListeners(
    body: ListCustomRoutingListenersRequest,
    options?: RequestOptions
  ): Promise<ListCustomRoutingListenersResponse> {
    return this.invoke<ListCustomRoutingListenersResponse>(
      "ListCustomRoutingListeners",
      body,
      options,
      { MaxResults: body.MaxResults, NextToken: body.NextToken }
    );
  }

  /** Lists the port mappings of a custom routing accelerator. */
  listCustomRoutingPortMappings(
    body: ListCustomRoutingPortMappingsRequest,
    options?: RequestOptions
  ): Promise<ListCustomRoutingPortMappingsResponse> {
    return this.invoke<ListCustomRoutingPortMappingsResponse>(
      "ListCustomRoutingPortMappings",
      body,
      options,
      { MaxResults: body.MaxResults, NextToken: body.NextToken }
    );
  }

  /** Lists the port mappings for one EC2 destination in a VPC subnet. */
  listCustomRoutingPortMappingsByDestination(
    body: ListCustomRoutingPortMappingsByDestinationRequest,
    options?: RequestOptions
  ): Promise<ListCustomRoutingPortMappingsByDestinationResponse> {
    return this.invoke<ListCustomRoutingPortMappingsByDestinationResponse>(
      "ListCustomRoutingPortMappingsByDestination",
      body,
      options,
      { MaxResults: body.MaxResults, NextToken: body.NextToken }
    );
  }

  /** Lists the endpoint groups associated with a listener. */
  listEndpointGroups(
    body: ListEndpointGroupsRequest,
    options?: RequestOptions
  ): Promise<ListEndpointGroupsResponse> {
    return this.invoke<ListEndpointGroupsResponse>("ListEndpointGroups", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Lists the listeners of an accelerator. */
  listListeners(
    body: ListListenersRequest,
    options?: RequestOptions
  ): Promise<ListListenersResponse> {
    return this.invoke<ListListenersResponse>("ListListeners", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Lists the tags applied to a resource. */
  listTagsForResource(
    body: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.invoke<ListTagsForResourceResponse>("ListTagsForResource", body, options);
  }

  /** Provisions a BYOIP address range and creates its address pool. */
  provisionByoipCidr(
    body: ProvisionByoipCidrRequest,
    options?: RequestOptions
  ): Promise<ProvisionByoipCidrResponse> {
    return this.invoke<ProvisionByoipCidrResponse>("ProvisionByoipCidr", body, options);
  }

  /** Removes endpoints from a custom routing accelerator. */
  removeCustomRoutingEndpoints(
    body: RemoveCustomRoutingEndpointsRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("RemoveCustomRoutingEndpoints", body, options);
  }

  /** Removes endpoints from an endpoint group. */
  removeEndpoints(
    body: RemoveEndpointsRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("RemoveEndpoints", body, options);
  }

  /** Adds tags to a Global Accelerator resource. */
  tagResource(body: TagResourceRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke<JsonObject>("TagResource", body, options);
  }

  /** Removes tags from a Global Accelerator resource. */
  untagResource(body: UntagResourceRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke<JsonObject>("UntagResource", body, options);
  }

  /** Updates an accelerator. */
  updateAccelerator(
    body: UpdateAcceleratorRequest,
    options?: RequestOptions
  ): Promise<UpdateAcceleratorResponse> {
    return this.invoke<UpdateAcceleratorResponse>("UpdateAccelerator", body, options);
  }

  /** Updates the attributes of an accelerator. */
  updateAcceleratorAttributes(
    body: UpdateAcceleratorAttributesRequest,
    options?: RequestOptions
  ): Promise<UpdateAcceleratorAttributesResponse> {
    return this.invoke<UpdateAcceleratorAttributesResponse>(
      "UpdateAcceleratorAttributes",
      body,
      options
    );
  }

  /** Updates a custom routing accelerator. */
  updateCustomRoutingAccelerator(
    body: UpdateCustomRoutingAcceleratorRequest,
    options?: RequestOptions
  ): Promise<UpdateCustomRoutingAcceleratorResponse> {
    return this.invoke<UpdateCustomRoutingAcceleratorResponse>(
      "UpdateCustomRoutingAccelerator",
      body,
      options
    );
  }

  /** Updates the attributes of a custom routing accelerator. */
  updateCustomRoutingAcceleratorAttributes(
    body: UpdateCustomRoutingAcceleratorAttributesRequest,
    options?: RequestOptions
  ): Promise<UpdateCustomRoutingAcceleratorAttributesResponse> {
    return this.invoke<UpdateCustomRoutingAcceleratorAttributesResponse>(
      "UpdateCustomRoutingAcceleratorAttributes",
      body,
      options
    );
  }

  /** Updates a listener of a custom routing accelerator. */
  updateCustomRoutingListener(
    body: UpdateCustomRoutingListenerRequest,
    options?: RequestOptions
  ): Promise<UpdateCustomRoutingListenerResponse> {
    return this.invoke<UpdateCustomRoutingListenerResponse>(
      "UpdateCustomRoutingListener",
      body,
      options
    );
  }

  /** Updates an endpoint group. */
  updateEndpointGroup(
    body: UpdateEndpointGroupRequest,
    options?: RequestOptions
  ): Promise<UpdateEndpointGroupResponse> {
    return this.invoke<UpdateEndpointGroupResponse>("UpdateEndpointGroup", body, options);
  }

  /** Updates a listener. */
  updateListener(
    body: UpdateListenerRequest,
    options?: RequestOptions
  ): Promise<UpdateListenerResponse> {
    return this.invoke<UpdateListenerResponse>("UpdateListener", body, options);
  }

  /** Stops advertising a BYOIP address range. */
  withdrawByoipCidr(
    body: WithdrawByoipCidrRequest,
    options?: RequestOptions
  ): Promise<WithdrawByoipCidrResponse> {
    return this.invoke<WithdrawByoipCidrResponse>("WithdrawByoipCidr", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: GlobalAcceleratorClientConfig = {}
): GlobalAcceleratorClient {
  return new GlobalAcceleratorClient(config);
}
