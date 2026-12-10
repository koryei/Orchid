/**
 * Zero-dependency TypeScript SDK for the AWS Elemental MediaConnect API
 * (2018-11-14).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport that resolves the OpenAPI path template, query parameters and
 * optional JSON body described by
 * `specs/valid/apisguru-apis-amazonaws.com-mediaconnect-2018-11-14-openapi.json`.
 */
import { appendQuery, fillPath, isMissingQueryValue, resolveSameOrigin, splitTemplate } from "./url";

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

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link MediaConnectClient}. */
export interface MediaConnectClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class MediaConnectApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "MediaConnectApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://mediaconnect.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Amazon resource name of a MediaConnect resource. */
export type Arn = string;

/** Common pagination query parameters used by every list operation. */
export interface PaginationQuery {
  maxResults?: number;
  nextToken?: string;
  MaxResults?: string;
  NextToken?: string;
}

interface CallOptions {
  pathParams?: { [key: string]: string | number | boolean | undefined };
  query?: object;
  body?: JsonObject;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1/bridges/{bridgeArn}/outputs", operationId: "AddBridgeOutputs" },
  { method: "POST", path: "/v1/bridges/{bridgeArn}/sources", operationId: "AddBridgeSources" },
  { method: "POST", path: "/v1/flows/{flowArn}/mediaStreams", operationId: "AddFlowMediaStreams" },
  { method: "POST", path: "/v1/flows/{flowArn}/outputs", operationId: "AddFlowOutputs" },
  { method: "POST", path: "/v1/flows/{flowArn}/source", operationId: "AddFlowSources" },
  { method: "POST", path: "/v1/flows/{flowArn}/vpcInterfaces", operationId: "AddFlowVpcInterfaces" },
  { method: "POST", path: "/v1/bridges", operationId: "CreateBridge" },
  { method: "GET", path: "/v1/bridges", operationId: "ListBridges" },
  { method: "POST", path: "/v1/flows", operationId: "CreateFlow" },
  { method: "GET", path: "/v1/flows", operationId: "ListFlows" },
  { method: "POST", path: "/v1/gateways", operationId: "CreateGateway" },
  { method: "GET", path: "/v1/gateways", operationId: "ListGateways" },
  { method: "DELETE", path: "/v1/bridges/{bridgeArn}", operationId: "DeleteBridge" },
  { method: "GET", path: "/v1/bridges/{bridgeArn}", operationId: "DescribeBridge" },
  { method: "PUT", path: "/v1/bridges/{bridgeArn}", operationId: "UpdateBridge" },
  { method: "DELETE", path: "/v1/flows/{flowArn}", operationId: "DeleteFlow" },
  { method: "GET", path: "/v1/flows/{flowArn}", operationId: "DescribeFlow" },
  { method: "PUT", path: "/v1/flows/{flowArn}", operationId: "UpdateFlow" },
  { method: "DELETE", path: "/v1/gateways/{gatewayArn}", operationId: "DeleteGateway" },
  { method: "GET", path: "/v1/gateways/{gatewayArn}", operationId: "DescribeGateway" },
  {
    method: "DELETE",
    path: "/v1/gateway-instances/{gatewayInstanceArn}",
    operationId: "DeregisterGatewayInstance",
  },
  {
    method: "GET",
    path: "/v1/gateway-instances/{gatewayInstanceArn}",
    operationId: "DescribeGatewayInstance",
  },
  {
    method: "PUT",
    path: "/v1/gateway-instances/{gatewayInstanceArn}",
    operationId: "UpdateGatewayInstance",
  },
  { method: "GET", path: "/v1/offerings/{offeringArn}", operationId: "DescribeOffering" },
  { method: "POST", path: "/v1/offerings/{offeringArn}", operationId: "PurchaseOffering" },
  {
    method: "GET",
    path: "/v1/reservations/{reservationArn}",
    operationId: "DescribeReservation",
  },
  {
    method: "POST",
    path: "/v1/flows/{flowArn}/entitlements",
    operationId: "GrantFlowEntitlements",
  },
  { method: "GET", path: "/v1/entitlements", operationId: "ListEntitlements" },
  { method: "GET", path: "/v1/gateway-instances", operationId: "ListGatewayInstances" },
  { method: "GET", path: "/v1/offerings", operationId: "ListOfferings" },
  { method: "GET", path: "/v1/reservations", operationId: "ListReservations" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  {
    method: "DELETE",
    path: "/v1/bridges/{bridgeArn}/outputs/{outputName}",
    operationId: "RemoveBridgeOutput",
  },
  {
    method: "PUT",
    path: "/v1/bridges/{bridgeArn}/outputs/{outputName}",
    operationId: "UpdateBridgeOutput",
  },
  {
    method: "DELETE",
    path: "/v1/bridges/{bridgeArn}/sources/{sourceName}",
    operationId: "RemoveBridgeSource",
  },
  {
    method: "PUT",
    path: "/v1/bridges/{bridgeArn}/sources/{sourceName}",
    operationId: "UpdateBridgeSource",
  },
  {
    method: "DELETE",
    path: "/v1/flows/{flowArn}/mediaStreams/{mediaStreamName}",
    operationId: "RemoveFlowMediaStream",
  },
  {
    method: "PUT",
    path: "/v1/flows/{flowArn}/mediaStreams/{mediaStreamName}",
    operationId: "UpdateFlowMediaStream",
  },
  {
    method: "DELETE",
    path: "/v1/flows/{flowArn}/outputs/{outputArn}",
    operationId: "RemoveFlowOutput",
  },
  {
    method: "PUT",
    path: "/v1/flows/{flowArn}/outputs/{outputArn}",
    operationId: "UpdateFlowOutput",
  },
  {
    method: "DELETE",
    path: "/v1/flows/{flowArn}/source/{sourceArn}",
    operationId: "RemoveFlowSource",
  },
  { method: "PUT", path: "/v1/flows/{flowArn}/source/{sourceArn}", operationId: "UpdateFlowSource" },
  {
    method: "DELETE",
    path: "/v1/flows/{flowArn}/vpcInterfaces/{vpcInterfaceName}",
    operationId: "RemoveFlowVpcInterface",
  },
  {
    method: "DELETE",
    path: "/v1/flows/{flowArn}/entitlements/{entitlementArn}",
    operationId: "RevokeFlowEntitlement",
  },
  {
    method: "PUT",
    path: "/v1/flows/{flowArn}/entitlements/{entitlementArn}",
    operationId: "UpdateFlowEntitlement",
  },
  { method: "POST", path: "/v1/flows/start/{flowArn}", operationId: "StartFlow" },
  { method: "POST", path: "/v1/flows/stop/{flowArn}", operationId: "StopFlow" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "PUT", path: "/v1/bridges/{bridgeArn}/state", operationId: "UpdateBridgeState" },
];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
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
 * Client for the AWS Elemental MediaConnect API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper.
 */
export class MediaConnectClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: MediaConnectClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://mediaconnect.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: object): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const parts = splitTemplate(template);
    const query = { ...(options.query ?? {}) } as Record<string, unknown>;
    for (const key of parts.fragmentKeys) {
      if (isMissingQueryValue(query[key])) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    const url = this.buildUrl(fillPath(parts.path, options.pathParams ?? {}), query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new MediaConnectApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof MediaConnectApiError) {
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

  /** Adds outputs to an existing bridge. */
  addBridgeOutputs(
    input: { bridgeArn: Arn; outputs: JsonObject[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "AddBridgeOutputs", "/v1/bridges/{bridgeArn}/outputs", {
      pathParams: { bridgeArn: input.bridgeArn },
      body: { outputs: input.outputs },
      ...options,
    });
  }

  /** Adds sources to an existing bridge. */
  addBridgeSources(
    input: { bridgeArn: Arn; sources: JsonObject[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "AddBridgeSources", "/v1/bridges/{bridgeArn}/sources", {
      pathParams: { bridgeArn: input.bridgeArn },
      body: { sources: input.sources },
      ...options,
    });
  }

  /** Adds media streams to an existing flow. */
  addFlowMediaStreams(
    input: { flowArn: Arn; mediaStreams: JsonObject[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "AddFlowMediaStreams", "/v1/flows/{flowArn}/mediaStreams", {
      pathParams: { flowArn: input.flowArn },
      body: { mediaStreams: input.mediaStreams },
      ...options,
    });
  }

  /** Adds outputs to an existing flow (up to 50 per flow). */
  addFlowOutputs(
    input: { flowArn: Arn; outputs: JsonObject[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "AddFlowOutputs", "/v1/flows/{flowArn}/outputs", {
      pathParams: { flowArn: input.flowArn },
      body: { outputs: input.outputs },
      ...options,
    });
  }

  /** Adds sources to an existing flow. */
  addFlowSources(
    input: { flowArn: Arn; sources: JsonObject[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "AddFlowSources", "/v1/flows/{flowArn}/source", {
      pathParams: { flowArn: input.flowArn },
      body: { sources: input.sources },
      ...options,
    });
  }

  /** Adds VPC interfaces to an existing flow. */
  addFlowVpcInterfaces(
    input: { flowArn: Arn; vpcInterfaces: JsonObject[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "AddFlowVpcInterfaces", "/v1/flows/{flowArn}/vpcInterfaces", {
      pathParams: { flowArn: input.flowArn },
      body: { vpcInterfaces: input.vpcInterfaces },
      ...options,
    });
  }

  /** Creates a new bridge. The request must include one source. */
  createBridge(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "CreateBridge", "/v1/bridges", { body, ...options });
  }

  /** Lists bridges, optionally filtered by ARN. */
  listBridges(
    query: PaginationQuery & { filterArn?: string } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("GET", "ListBridges", "/v1/bridges", { query, ...options });
  }

  /** Creates a new flow. The request must include one source. */
  createFlow(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "CreateFlow", "/v1/flows", { body, ...options });
  }

  /** Lists flows associated with the account. */
  listFlows(query: PaginationQuery = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GET", "ListFlows", "/v1/flows", { query, ...options });
  }

  /** Creates a new gateway with at least one network (up to 4). */
  createGateway(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "CreateGateway", "/v1/gateways", { body, ...options });
  }

  /** Lists gateways associated with the account. */
  listGateways(query: PaginationQuery = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GET", "ListGateways", "/v1/gateways", { query, ...options });
  }

  /** Deletes a bridge. The bridge must be stopped first. */
  deleteBridge(input: { bridgeArn: Arn }, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DELETE", "DeleteBridge", "/v1/bridges/{bridgeArn}", {
      pathParams: { bridgeArn: input.bridgeArn },
      ...options,
    });
  }

  /** Describes a bridge. */
  describeBridge(input: { bridgeArn: Arn }, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GET", "DescribeBridge", "/v1/bridges/{bridgeArn}", {
      pathParams: { bridgeArn: input.bridgeArn },
      ...options,
    });
  }

  /** Updates a bridge. */
  updateBridge(
    input: { bridgeArn: Arn; body: JsonObject },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("PUT", "UpdateBridge", "/v1/bridges/{bridgeArn}", {
      pathParams: { bridgeArn: input.bridgeArn },
      body: input.body,
      ...options,
    });
  }

  /** Deletes a flow. The flow must be stopped first. */
  deleteFlow(input: { flowArn: Arn }, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DELETE", "DeleteFlow", "/v1/flows/{flowArn}", {
      pathParams: { flowArn: input.flowArn },
      ...options,
    });
  }

  /** Describes a flow, including its source, outputs and entitlements. */
  describeFlow(input: { flowArn: Arn }, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GET", "DescribeFlow", "/v1/flows/{flowArn}", {
      pathParams: { flowArn: input.flowArn },
      ...options,
    });
  }

  /** Updates a flow. */
  updateFlow(
    input: { flowArn: Arn; body: JsonObject },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("PUT", "UpdateFlow", "/v1/flows/{flowArn}", {
      pathParams: { flowArn: input.flowArn },
      body: input.body,
      ...options,
    });
  }

  /** Deletes a gateway after its instances and bridges are gone. */
  deleteGateway(input: { gatewayArn: Arn }, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DELETE", "DeleteGateway", "/v1/gateways/{gatewayArn}", {
      pathParams: { gatewayArn: input.gatewayArn },
      ...options,
    });
  }

  /** Describes a gateway, including its CIDR blocks and networks. */
  describeGateway(input: { gatewayArn: Arn }, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GET", "DescribeGateway", "/v1/gateways/{gatewayArn}", {
      pathParams: { gatewayArn: input.gatewayArn },
      ...options,
    });
  }

  /** Deregisters a gateway instance, optionally forcing past running bridges. */
  deregisterGatewayInstance(
    input: { gatewayInstanceArn: Arn; force?: boolean },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request(
      "DELETE",
      "DeregisterGatewayInstance",
      "/v1/gateway-instances/{gatewayInstanceArn}",
      {
        pathParams: { gatewayInstanceArn: input.gatewayInstanceArn },
        query: { force: input.force },
        ...options,
      }
    );
  }

  /** Describes a gateway instance. */
  describeGatewayInstance(
    input: { gatewayInstanceArn: Arn },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("GET", "DescribeGatewayInstance", "/v1/gateway-instances/{gatewayInstanceArn}", {
      pathParams: { gatewayInstanceArn: input.gatewayInstanceArn },
      ...options,
    });
  }

  /** Updates the configuration of a gateway instance. */
  updateGatewayInstance(
    input: { gatewayInstanceArn: Arn; bridgePlacement?: "AVAILABLE" | "LOCKED" },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request(
      "PUT",
      "UpdateGatewayInstance",
      "/v1/gateway-instances/{gatewayInstanceArn}",
      {
        pathParams: { gatewayInstanceArn: input.gatewayInstanceArn },
        body: { bridgePlacement: input.bridgePlacement },
        ...options,
      }
    );
  }

  /** Describes an offering. */
  describeOffering(input: { offeringArn: Arn }, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GET", "DescribeOffering", "/v1/offerings/{offeringArn}", {
      pathParams: { offeringArn: input.offeringArn },
      ...options,
    });
  }

  /** Purchases an offering, creating a reservation. */
  purchaseOffering(
    input: { offeringArn: Arn; reservationName: string; start: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "PurchaseOffering", "/v1/offerings/{offeringArn}", {
      pathParams: { offeringArn: input.offeringArn },
      body: { reservationName: input.reservationName, start: input.start },
      ...options,
    });
  }

  /** Describes a reservation. */
  describeReservation(
    input: { reservationArn: Arn },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("GET", "DescribeReservation", "/v1/reservations/{reservationArn}", {
      pathParams: { reservationArn: input.reservationArn },
      ...options,
    });
  }

  /** Grants entitlements on an existing flow. */
  grantFlowEntitlements(
    input: { flowArn: Arn; entitlements: JsonObject[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "GrantFlowEntitlements", "/v1/flows/{flowArn}/entitlements", {
      pathParams: { flowArn: input.flowArn },
      body: { entitlements: input.entitlements },
      ...options,
    });
  }

  /** Lists entitlements granted to the account. */
  listEntitlements(query: PaginationQuery = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GET", "ListEntitlements", "/v1/entitlements", { query, ...options });
  }

  /** Lists gateway instances, optionally filtered by gateway ARN. */
  listGatewayInstances(
    query: PaginationQuery & { filterArn?: string } = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("GET", "ListGatewayInstances", "/v1/gateway-instances", {
      query,
      ...options,
    });
  }

  /** Lists offerings available in the current region. */
  listOfferings(query: PaginationQuery = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GET", "ListOfferings", "/v1/offerings", { query, ...options });
  }

  /** Lists reservations purchased by the account. */
  listReservations(query: PaginationQuery = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GET", "ListReservations", "/v1/reservations", { query, ...options });
  }

  /** Lists all tags on a MediaConnect resource. */
  listTagsForResource(
    input: { resourceArn: Arn },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("GET", "ListTagsForResource", "/tags/{resourceArn}", {
      pathParams: { resourceArn: input.resourceArn },
      ...options,
    });
  }

  /** Associates tags with a MediaConnect resource. */
  tagResource(
    input: { resourceArn: Arn; tags: Record<string, string> },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "TagResource", "/tags/{resourceArn}", {
      pathParams: { resourceArn: input.resourceArn },
      body: { tags: input.tags },
      ...options,
    });
  }

  /** Removes an output from a bridge. */
  removeBridgeOutput(
    input: { bridgeArn: Arn; outputName: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("DELETE", "RemoveBridgeOutput", "/v1/bridges/{bridgeArn}/outputs/{outputName}", {
      pathParams: { bridgeArn: input.bridgeArn, outputName: input.outputName },
      ...options,
    });
  }

  /** Updates an existing bridge output. */
  updateBridgeOutput(
    input: { bridgeArn: Arn; outputName: string; body: JsonObject },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("PUT", "UpdateBridgeOutput", "/v1/bridges/{bridgeArn}/outputs/{outputName}", {
      pathParams: { bridgeArn: input.bridgeArn, outputName: input.outputName },
      body: input.body,
      ...options,
    });
  }

  /** Removes a source from a bridge. */
  removeBridgeSource(
    input: { bridgeArn: Arn; sourceName: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("DELETE", "RemoveBridgeSource", "/v1/bridges/{bridgeArn}/sources/{sourceName}", {
      pathParams: { bridgeArn: input.bridgeArn, sourceName: input.sourceName },
      ...options,
    });
  }

  /** Updates an existing bridge source. */
  updateBridgeSource(
    input: { bridgeArn: Arn; sourceName: string; body: JsonObject },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("PUT", "UpdateBridgeSource", "/v1/bridges/{bridgeArn}/sources/{sourceName}", {
      pathParams: { bridgeArn: input.bridgeArn, sourceName: input.sourceName },
      body: input.body,
      ...options,
    });
  }

  /** Removes an unassociated media stream from a flow. */
  removeFlowMediaStream(
    input: { flowArn: Arn; mediaStreamName: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request(
      "DELETE",
      "RemoveFlowMediaStream",
      "/v1/flows/{flowArn}/mediaStreams/{mediaStreamName}",
      {
        pathParams: { flowArn: input.flowArn, mediaStreamName: input.mediaStreamName },
        ...options,
      }
    );
  }

  /** Updates an existing media stream. */
  updateFlowMediaStream(
    input: { flowArn: Arn; mediaStreamName: string; body: JsonObject },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request(
      "PUT",
      "UpdateFlowMediaStream",
      "/v1/flows/{flowArn}/mediaStreams/{mediaStreamName}",
      {
        pathParams: { flowArn: input.flowArn, mediaStreamName: input.mediaStreamName },
        body: input.body,
        ...options,
      }
    );
  }

  /** Removes an output from a flow that has no entitlement. */
  removeFlowOutput(
    input: { flowArn: Arn; outputArn: Arn },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("DELETE", "RemoveFlowOutput", "/v1/flows/{flowArn}/outputs/{outputArn}", {
      pathParams: { flowArn: input.flowArn, outputArn: input.outputArn },
      ...options,
    });
  }

  /** Updates an existing flow output. */
  updateFlowOutput(
    input: { flowArn: Arn; outputArn: Arn; body: JsonObject },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("PUT", "UpdateFlowOutput", "/v1/flows/{flowArn}/outputs/{outputArn}", {
      pathParams: { flowArn: input.flowArn, outputArn: input.outputArn },
      body: input.body,
      ...options,
    });
  }

  /** Removes a source from a flow that has more than one source. */
  removeFlowSource(
    input: { flowArn: Arn; sourceArn: Arn },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("DELETE", "RemoveFlowSource", "/v1/flows/{flowArn}/source/{sourceArn}", {
      pathParams: { flowArn: input.flowArn, sourceArn: input.sourceArn },
      ...options,
    });
  }

  /** Updates the source of a flow. */
  updateFlowSource(
    input: { flowArn: Arn; sourceArn: Arn; body: JsonObject },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("PUT", "UpdateFlowSource", "/v1/flows/{flowArn}/source/{sourceArn}", {
      pathParams: { flowArn: input.flowArn, sourceArn: input.sourceArn },
      body: input.body,
      ...options,
    });
  }

  /** Removes an unreferenced VPC interface from a flow. */
  removeFlowVpcInterface(
    input: { flowArn: Arn; vpcInterfaceName: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request(
      "DELETE",
      "RemoveFlowVpcInterface",
      "/v1/flows/{flowArn}/vpcInterfaces/{vpcInterfaceName}",
      {
        pathParams: { flowArn: input.flowArn, vpcInterfaceName: input.vpcInterfaceName },
        ...options,
      }
    );
  }

  /** Revokes an entitlement from a flow. */
  revokeFlowEntitlement(
    input: { flowArn: Arn; entitlementArn: Arn },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request(
      "DELETE",
      "RevokeFlowEntitlement",
      "/v1/flows/{flowArn}/entitlements/{entitlementArn}",
      {
        pathParams: { flowArn: input.flowArn, entitlementArn: input.entitlementArn },
        ...options,
      }
    );
  }

  /** Updates an entitlement's description, subscribers and encryption. */
  updateFlowEntitlement(
    input: { flowArn: Arn; entitlementArn: Arn; body: JsonObject },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request(
      "PUT",
      "UpdateFlowEntitlement",
      "/v1/flows/{flowArn}/entitlements/{entitlementArn}",
      {
        pathParams: { flowArn: input.flowArn, entitlementArn: input.entitlementArn },
        body: input.body,
        ...options,
      }
    );
  }

  /** Starts a flow. */
  startFlow(input: { flowArn: Arn }, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "StartFlow", "/v1/flows/start/{flowArn}", {
      pathParams: { flowArn: input.flowArn },
      ...options,
    });
  }

  /** Stops a flow. */
  stopFlow(input: { flowArn: Arn }, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "StopFlow", "/v1/flows/stop/{flowArn}", {
      pathParams: { flowArn: input.flowArn },
      ...options,
    });
  }

  /** Deletes the given tag keys from a resource. */
  untagResource(
    input: { resourceArn: Arn; tagKeys: string[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("DELETE", "UntagResource", "/tags/{resourceArn}#tagKeys", {
      pathParams: { resourceArn: input.resourceArn },
      query: { tagKeys: input.tagKeys },
      ...options,
    });
  }

  /** Updates the bridge state. */
  updateBridgeState(
    input: { bridgeArn: Arn; desiredState: "ACTIVE" | "STANDBY" | "DELETED" },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("PUT", "UpdateBridgeState", "/v1/bridges/{bridgeArn}/state", {
      pathParams: { bridgeArn: input.bridgeArn },
      body: { desiredState: input.desiredState },
      ...options,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: MediaConnectClientConfig = {}): MediaConnectClient {
  return new MediaConnectClient(config);
}
