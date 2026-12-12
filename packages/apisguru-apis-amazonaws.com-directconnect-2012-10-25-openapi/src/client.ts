/**
 * Zero-dependency TypeScript SDK for AWS Direct Connect (2012-10-25).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Requests
 * follow the AWS JSON 1.1 protocol: every operation is a POST to the service
 * root with an `X-Amz-Target` header naming the operation and a JSON body.
 * The whole surface is table-driven: one generic request function plus the
 * rows of `./table`, whose transport, guard and schema helpers live in
 * `@factory/core`.
 */
import {
  DirectConnectApiError,
  TokenRefresher,
  requestOperation,
  type JsonObject,
  type RequestOptions,
  type TokenProvider,
  type TransportConfig,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-directconnect-2012-10-25-openapi/transport";
import { bodyParams, methodName } from "@factory/core/kits/apisguru-apis-amazonaws.com-directconnect-2012-10-25-openapi/table";
import { assertSafeHeader } from "@factory/core/kits/apisguru-apis-amazonaws.com-directconnect-2012-10-25-openapi/guard";
import { resolveSameOrigin } from "@factory/core/kits/apisguru-apis-amazonaws.com-directconnect-2012-10-25-openapi/url";
import {
  OPERATION_IDS,
  OPERATIONS,
  OPERATIONS_BY_ID,
} from "./table";
import type {
  AgreementList,
  Connection,
  CustomerAgreement,
  Interconnect,
  Lag,
  Loa,
  Location,
  VirtualGateway,
  VirtualInterface,
} from "./models";

export { DirectConnectApiError, TokenRefresher };
export { OPERATION_IDS };
export type { JsonObject, RequestOptions, TokenProvider };

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link DirectConnectClient}. */
export interface DirectConnectClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  tokenProvider?: TokenProvider;
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://directconnect.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "OvertureService";

/** Selector shared by every request path and `X-Amz-Target` header. */
export const TARGET_PREFIX = `${SERVICE_TARGET_PREFIX}.`;
/** Prefix of every operation path. */
export const TARGET_PATH_PREFIX = `/#X-Amz-Target=${TARGET_PREFIX}`;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: TARGET_PATH_PREFIX + operationId,
  operationId,
}));

/** Wrapper returned by the connection listing operations. */
export interface Connections extends JsonObject {
  connections?: Connection[];
}
/** Wrapper returned by the LAG listing operation. */
export interface Lags extends JsonObject {
  lags?: Lag[];
}
/** Wrapper returned by the interconnect listing operations. */
export interface Interconnects extends JsonObject {
  interconnects?: Interconnect[];
}
/** Wrapper returned by the virtual interface listing operations. */
export interface VirtualInterfaces extends JsonObject {
  virtualInterfaces?: VirtualInterface[];
}
/** Wrapper returned by the location listing operation. */
export interface Locations extends JsonObject {
  locations?: Location[];
}
/** Wrapper returned by the virtual private gateway listing operation. */
export interface VirtualGateways extends JsonObject {
  virtualGateways?: VirtualGateway[];
}
/** Response of the customer metadata operation. */
export interface CustomerMetadata extends JsonObject {
  agreements?: AgreementList;
  nniPartnerType?: string;
}
/** Response of the tag describing operation. */
export interface TagsResponse extends JsonObject {
  resourceTags?: Array<{ resourceArn?: string; tags?: Array<{ key: string; value?: string }> }>;
}
/** Response of the LOA operations. */
export interface LoaResponse extends JsonObject {
  loa?: Loa;
}
/** Request of the connection listing operation. */
export interface DescribeConnectionsRequest extends JsonObject {
  connectionId?: string;
}
/** Request of the virtual interface listing operation. */
export interface DescribeVirtualInterfacesRequest extends JsonObject {
  connectionId?: string;
  virtualInterfaceId?: string;
}
/** Request carrying a resource ARN and one or more tags. */
export interface TagResourceRequest extends JsonObject {
  resourceArn: string;
  tags: Array<{ key: string; value?: string }>;
}
/** Request carrying a resource ARN and the tag keys to remove. */
export interface UntagResourceRequest extends JsonObject {
  resourceArn: string;
  tagKeys: string[];
}

/** Response of the customer agreement confirmation operation. */
export interface ConfirmCustomerAgreementResponse extends JsonObject {
  status?: string;
}
/** Response of the connection confirmation operation. */
export interface ConfirmConnectionResponse extends JsonObject {
  connectionState?: string;
}
/** Empty body returned by operations whose OpenAPI response carries no payload. */
export type EmptyResult = JsonObject;

/** Untyped shape shared by every generated operation method. */
type OperationMethod = (
  input?: JsonObject | RequestOptions,
  options?: RequestOptions
) => Promise<JsonObject>;

/**
 * Client for AWS Direct Connect.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff, credential
 * refresh) live in one place. Every operation method is generated from the
 * route table, and their precise signatures are declared by the interface
 * merged below, so the runtime stays tiny while every call is fully typed.
 */
export class DirectConnectClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly tokens: TokenRefresher | null;
  private readonly transport: TransportConfig;

  static {
    const proto = DirectConnectClient.prototype as unknown as Record<string, OperationMethod>;
    for (const operation of OPERATIONS) {
      const headless = operation.fields.length === 0;
      proto[methodName(operation.operationId)] = function (
        this: DirectConnectClient,
        input,
        options
      ) {
        return headless
          ? this.call(operation.operationId, undefined, (input ?? options) as RequestOptions | undefined)
          : this.call(operation.operationId, input as JsonObject | undefined, options);
      };
    }
  }

  constructor(config: DirectConnectClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://directconnect.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...config.headers,
    };
    for (const [name, value] of Object.entries(this.defaultHeaders)) {
      assertSafeHeader(name, value);
    }
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.tokens =
      config.tokenProvider === undefined ? null : new TokenRefresher(config.tokenProvider);
    this.transport = {
      baseUrl: this.baseUrl,
      defaultHeaders: this.defaultHeaders,
      fetchImpl: this.fetchImpl,
      timeoutMs: this.timeoutMs,
      maxRetries: this.maxRetries,
      signal: this.signal,
      tokens: this.tokens,
      targetPrefix: TARGET_PREFIX,
      pathPrefix: TARGET_PATH_PREFIX,
    };
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: string): string {
    return TARGET_PATH_PREFIX + operationId;
  }

  /** Sends one operation request described by the endpoint table. */
  call(operationId: string, input?: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    const operation = OPERATIONS_BY_ID.get(operationId);
    if (operation === undefined) {
      return Promise.reject(new Error(`Unknown operation: ${operationId}`));
    }
    const body =
      input === undefined || operation.fields.length === 0
        ? undefined
        : bodyParams(operation.fields, input);
    return requestOperation<JsonObject>(this.transport, operationId, body, options);
  }
}

/**
 * Typed signatures of the generated operation methods.
 *
 * Declaration merging adds these to {@link DirectConnectClient} at compile
 * time only; the implementations come from the route table.
 */
export interface DirectConnectClient {
  createConnection(input: JsonObject, options?: RequestOptions): Promise<Connection>;
  deleteConnection(input: JsonObject, options?: RequestOptions): Promise<Connection>;
  describeConnections(
    input?: DescribeConnectionsRequest,
    options?: RequestOptions
  ): Promise<Connections>;
  describeConnectionsOnInterconnect(input: JsonObject, options?: RequestOptions): Promise<Connections>;
  describeHostedConnections(input: JsonObject, options?: RequestOptions): Promise<Connections>;
  describeCustomerMetadata(options?: RequestOptions): Promise<CustomerMetadata>;
  describeDirectConnectGateways(
    input?: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject>;
  describeInterconnects(input?: JsonObject, options?: RequestOptions): Promise<Interconnects>;
  describeLags(input?: JsonObject, options?: RequestOptions): Promise<Lags>;
  describeLoa(input: JsonObject, options?: RequestOptions): Promise<Loa>;
  describeLocations(options?: RequestOptions): Promise<Locations>;
  describeTags(input: JsonObject, options?: RequestOptions): Promise<TagsResponse>;
  describeVirtualGateways(options?: RequestOptions): Promise<VirtualGateways>;
  describeVirtualInterfaces(
    input?: DescribeVirtualInterfacesRequest,
    options?: RequestOptions
  ): Promise<VirtualInterfaces>;
  deleteLag(input: JsonObject, options?: RequestOptions): Promise<Lag>;
  deleteVirtualInterface(input: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  tagResource(input: TagResourceRequest, options?: RequestOptions): Promise<EmptyResult>;
  untagResource(input: UntagResourceRequest, options?: RequestOptions): Promise<EmptyResult>;
  updateConnection(input: JsonObject, options?: RequestOptions): Promise<Connection>;
  confirmConnection(input: JsonObject, options?: RequestOptions): Promise<ConfirmConnectionResponse>;
  confirmCustomerAgreement(
    input?: JsonObject,
    options?: RequestOptions
  ): Promise<ConfirmCustomerAgreementResponse>;
}

/** Creates a client with the given configuration. */
export function createClient(config: DirectConnectClientConfig = {}): DirectConnectClient {
  return new DirectConnectClient(config);
}

/** Response type of the customer agreement listing. */
export type { AgreementList, CustomerAgreement };
