/**
 * Zero-dependency TypeScript SDK for AWS Cloud Map (Service Discovery,
 * 2017-03-14).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests follow the AWS JSON 1.1 protocol: every operation
 * is a POST to the service root with an `X-Amz-Target` header naming the
 * operation and a JSON body.
 */
import { appendQuery } from "./query";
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

/** Configuration for {@link ServiceDiscoveryClient}. */
export interface ServiceDiscoveryClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ServiceDiscoveryApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "ServiceDiscoveryApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://servicediscovery.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "Route53AutoNaming_v20170314";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Amazon Resource Name of a Cloud Map resource. */
export type Arn = string;
/** Identifier of a namespace, service, instance or operation. */
export type ResourceId = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Maximum number of results returned by a paginated call. */
export type MaxResults = number;
/** Unix timestamp with millisecond precision, serialised as a date-time string. */
export type Timestamp = string;
/** Free-form attribute map attached to an instance. */
export type Attributes = Record<string, string>;
/** A description of a resource. */
export type ResourceDescription = string;

/** Namespace discovery type. */
export type NamespaceType = "DNS_PUBLIC" | "DNS_PRIVATE" | "HTTP";

/** Service discovery type. */
export type ServiceType = "HTTP" | "DNS_HTTP" | "DNS";

/** Route 53 record type created for a service. */
export type RecordType = "SRV" | "A" | "AAAA" | "CNAME";

/** Routing policy applied to the created records. */
export type RoutingPolicy = "MULTIVALUE" | "WEIGHTED";

/** Health check protocol. */
export type HealthCheckType = "HTTP" | "HTTPS" | "TCP";

/** Health status of an instance. */
export type HealthStatus = "HEALTHY" | "UNHEALTHY" | "UNKNOWN";

/** Health status filter accepted by DiscoverInstances. */
export type HealthStatusFilter = "HEALTHY" | "UNHEALTHY" | "ALL" | "HEALTHY_OR_ELSE_ALL";

/** Custom health status settable on an instance. */
export type CustomHealthStatus = "HEALTHY" | "UNHEALTHY";

/** Type of an asynchronous operation. */
export type OperationType =
  | "CREATE_NAMESPACE"
  | "DELETE_NAMESPACE"
  | "UPDATE_NAMESPACE"
  | "UPDATE_SERVICE"
  | "REGISTER_INSTANCE"
  | "DEREGISTER_INSTANCE";

/** Status of an asynchronous operation. */
export type OperationStatus = "SUBMITTED" | "PENDING" | "SUCCESS" | "FAIL";

/** Operator used by list filters. */
export type FilterCondition = "EQ" | "IN" | "BETWEEN" | "BEGINS_WITH";

/** Name of a namespace list filter. */
export type NamespaceFilterName = "TYPE" | "NAME" | "HTTP_NAME";

/** Name of an operation list filter. */
export type OperationFilterName = "NAMESPACE_ID" | "SERVICE_ID" | "STATUS" | "TYPE" | "UPDATE_DATE";

/** Name of a service list filter. */
export type ServiceFilterName = "NAMESPACE_ID";

/** A key-value pair applied to a resource. */
export interface Tag {
  Key: string;
  Value: string;
}

/** One or more tags. */
export type TagList = Tag[];

/** One DNS record configuration of a service. */
export interface DnsRecord {
  Type: RecordType;
  TTL: number;
}

/** DNS configuration of a service. */
export interface DnsConfig {
  NamespaceId?: ResourceId;
  RoutingPolicy?: RoutingPolicy;
  DnsRecords: DnsRecord[];
}

/** Route 53 health check configuration of a service. */
export interface HealthCheckConfig {
  Type: HealthCheckType;
  ResourcePath?: string;
  FailureThreshold?: number;
}

/** Custom health check configuration of a service. */
export interface HealthCheckCustomConfig {
  FailureThreshold?: number;
}

/** Start of Authority record settings of a hosted zone. */
export interface SOA {
  TTL: number;
}

/** DNS properties of a namespace. */
export interface DnsProperties {
  HostedZoneId?: ResourceId;
  SOA?: SOA;
}

/** HTTP properties of a namespace. */
export interface HttpProperties {
  HttpName?: string;
}

/** Properties specific to a namespace type. */
export interface NamespaceProperties {
  DnsProperties?: DnsProperties;
  HttpProperties?: HttpProperties;
}

/** A namespace summary returned by ListNamespaces. */
export interface NamespaceSummary {
  Id?: ResourceId;
  Arn?: Arn;
  Name?: string;
  Type?: NamespaceType;
  Description?: ResourceDescription;
  ServiceCount?: number;
  Properties?: NamespaceProperties;
  CreateDate?: Timestamp;
}

/** A full namespace description. */
export interface Namespace {
  Id?: ResourceId;
  Arn?: Arn;
  Name?: string;
  Type?: NamespaceType;
  Description?: ResourceDescription;
  ServiceCount?: number;
  Properties?: NamespaceProperties;
  CreateDate?: Timestamp;
  CreatorRequestId?: ResourceId;
}

/** A service description. */
export interface Service {
  Id?: ResourceId;
  Arn?: Arn;
  Name?: string;
  NamespaceId?: ResourceId;
  Description?: ResourceDescription;
  InstanceCount?: number;
  DnsConfig?: DnsConfig;
  Type?: ServiceType;
  HealthCheckConfig?: HealthCheckConfig;
  HealthCheckCustomConfig?: HealthCheckCustomConfig;
  CreateDate?: Timestamp;
  CreatorRequestId?: ResourceId;
}

/** A service summary returned by ListServices. */
export interface ServiceSummary {
  Id?: ResourceId;
  Arn?: Arn;
  Name?: string;
  Type?: ServiceType;
  Description?: ResourceDescription;
  InstanceCount?: number;
  DnsConfig?: DnsConfig;
  HealthCheckConfig?: HealthCheckConfig;
  HealthCheckCustomConfig?: HealthCheckCustomConfig;
  CreateDate?: Timestamp;
}

/** An instance description. */
export interface Instance {
  Id: ResourceId;
  CreatorRequestId?: ResourceId;
  Attributes?: Attributes;
}

/** An instance summary returned by ListInstances. */
export interface InstanceSummary {
  Id?: ResourceId;
  Attributes?: Attributes;
}

/** An instance summary returned by DiscoverInstances. */
export interface HttpInstanceSummary {
  InstanceId?: ResourceId;
  NamespaceName?: string;
  ServiceName?: string;
  HealthStatus?: HealthStatus;
  Attributes?: Attributes;
}

/** An asynchronous operation description. */
export interface Operation {
  Id?: string;
  Type?: OperationType;
  Status?: OperationStatus;
  ErrorMessage?: string;
  ErrorCode?: string;
  CreateDate?: Timestamp;
  UpdateDate?: Timestamp;
  Targets?: Record<string, ResourceId>;
}

/** An operation summary returned by ListOperations. */
export interface OperationSummary {
  Id?: string;
  Status?: OperationStatus;
}

/** Namespace list filter. */
export interface NamespaceFilter {
  Name: NamespaceFilterName;
  Values: string[];
  Condition?: FilterCondition;
}

/** Operation list filter. */
export interface OperationFilter {
  Name: OperationFilterName;
  Values: string[];
  Condition?: FilterCondition;
}

/** Service list filter. */
export interface ServiceFilter {
  Name: ServiceFilterName;
  Values: string[];
  Condition?: FilterCondition;
}

/** Private DNS namespace properties supplied on create. */
export interface PrivateDnsNamespaceProperties {
  DnsProperties: { SOA: SOA };
}

/** Public DNS namespace properties supplied on create. */
export interface PublicDnsNamespaceProperties {
  DnsProperties: { SOA: SOA };
}

/** Updated HTTP namespace properties. */
export interface HttpNamespaceChange {
  Description: ResourceDescription;
}

/** Updated private DNS namespace properties. */
export interface PrivateDnsNamespaceChange {
  Description?: ResourceDescription;
  Properties?: { DnsProperties: { SOA: { TTL: number } } };
}

/** Updated public DNS namespace properties. */
export interface PublicDnsNamespaceChange {
  Description?: ResourceDescription;
  Properties?: { DnsProperties: { SOA: { TTL: number } } };
}

/** Changed settings of a service. */
export interface ServiceChange {
  Description?: ResourceDescription;
  DnsConfig?: { DnsRecords: DnsRecord[] };
  HealthCheckConfig?: HealthCheckConfig;
}

export interface CreateHttpNamespaceRequest extends JsonObject {
  Name: string;
  CreatorRequestId?: ResourceId;
  Description?: ResourceDescription;
  Tags?: TagList;
}

export interface CreateHttpNamespaceResponse extends JsonObject {
  OperationId?: string;
}

export interface CreatePrivateDnsNamespaceRequest extends JsonObject {
  Name: string;
  CreatorRequestId?: ResourceId;
  Description?: ResourceDescription;
  Vpc: ResourceId;
  Tags?: TagList;
  Properties?: PrivateDnsNamespaceProperties;
}

export interface CreatePrivateDnsNamespaceResponse extends JsonObject {
  OperationId?: string;
}

export interface CreatePublicDnsNamespaceRequest extends JsonObject {
  Name: string;
  CreatorRequestId?: ResourceId;
  Description?: ResourceDescription;
  Tags?: TagList;
  Properties?: PublicDnsNamespaceProperties;
}

export interface CreatePublicDnsNamespaceResponse extends JsonObject {
  OperationId?: string;
}

export interface CreateServiceRequest extends JsonObject {
  Name: string;
  NamespaceId?: ResourceId;
  CreatorRequestId?: ResourceId;
  Description?: ResourceDescription;
  DnsConfig?: DnsConfig;
  HealthCheckConfig?: HealthCheckConfig;
  HealthCheckCustomConfig?: HealthCheckCustomConfig;
  Tags?: TagList;
  Type?: "HTTP";
}

export interface CreateServiceResponse extends JsonObject {
  Service?: Service;
}

export interface DeleteNamespaceRequest extends JsonObject {
  Id: ResourceId;
}

export interface DeleteNamespaceResponse extends JsonObject {
  OperationId?: string;
}

export interface DeleteServiceRequest extends JsonObject {
  Id: ResourceId;
}

export interface DeleteServiceResponse extends JsonObject {}

export interface DeregisterInstanceRequest extends JsonObject {
  ServiceId: ResourceId;
  InstanceId: ResourceId;
}

export interface DeregisterInstanceResponse extends JsonObject {
  OperationId?: string;
}

export interface DiscoverInstancesRequest extends JsonObject {
  NamespaceName: string;
  ServiceName: string;
  MaxResults?: number;
  QueryParameters?: Attributes;
  OptionalParameters?: Attributes;
  HealthStatus?: HealthStatusFilter;
}

export interface DiscoverInstancesResponse extends JsonObject {
  Instances?: HttpInstanceSummary[];
}

export interface GetInstanceRequest extends JsonObject {
  ServiceId: ResourceId;
  InstanceId: ResourceId;
}

export interface GetInstanceResponse extends JsonObject {
  Instance?: Instance;
}

export interface GetInstancesHealthStatusRequest extends JsonObject {
  ServiceId: ResourceId;
  Instances?: ResourceId[];
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface GetInstancesHealthStatusResponse extends JsonObject {
  Status?: Record<string, HealthStatus>;
  NextToken?: NextToken;
}

export interface GetNamespaceRequest extends JsonObject {
  Id: ResourceId;
}

export interface GetNamespaceResponse extends JsonObject {
  Namespace?: Namespace;
}

export interface GetOperationRequest extends JsonObject {
  OperationId: ResourceId;
}

export interface GetOperationResponse extends JsonObject {
  Operation?: Operation;
}

export interface GetServiceRequest extends JsonObject {
  Id: ResourceId;
}

export interface GetServiceResponse extends JsonObject {
  Service?: Service;
}

export interface ListInstancesRequest extends JsonObject {
  ServiceId: ResourceId;
  NextToken?: NextToken;
  MaxResults?: MaxResults;
}

export interface ListInstancesResponse extends JsonObject {
  Instances?: InstanceSummary[];
  NextToken?: NextToken;
}

export interface ListNamespacesRequest extends JsonObject {
  NextToken?: NextToken;
  MaxResults?: MaxResults;
  Filters?: NamespaceFilter[];
}

export interface ListNamespacesResponse extends JsonObject {
  Namespaces?: NamespaceSummary[];
  NextToken?: NextToken;
}

export interface ListOperationsRequest extends JsonObject {
  NextToken?: NextToken;
  MaxResults?: MaxResults;
  Filters?: OperationFilter[];
}

export interface ListOperationsResponse extends JsonObject {
  Operations?: OperationSummary[];
  NextToken?: NextToken;
}

export interface ListServicesRequest extends JsonObject {
  NextToken?: NextToken;
  MaxResults?: MaxResults;
  Filters?: ServiceFilter[];
}

export interface ListServicesResponse extends JsonObject {
  Services?: ServiceSummary[];
  NextToken?: NextToken;
}

export interface ListTagsForResourceRequest extends JsonObject {
  ResourceARN: Arn;
}

export interface ListTagsForResourceResponse extends JsonObject {
  Tags?: TagList;
}

export interface RegisterInstanceRequest extends JsonObject {
  ServiceId: ResourceId;
  InstanceId: string;
  CreatorRequestId?: ResourceId;
  Attributes: Attributes;
}

export interface RegisterInstanceResponse extends JsonObject {
  OperationId?: string;
}

export interface TagResourceRequest extends JsonObject {
  ResourceARN: Arn;
  Tags: TagList;
}

export interface TagResourceResponse extends JsonObject {}

export interface UntagResourceRequest extends JsonObject {
  ResourceARN: Arn;
  TagKeys: string[];
}

export interface UntagResourceResponse extends JsonObject {}

export interface UpdateHttpNamespaceRequest extends JsonObject {
  Id: ResourceId;
  UpdaterRequestId?: ResourceId;
  Namespace: HttpNamespaceChange;
}

export interface UpdateHttpNamespaceResponse extends JsonObject {
  OperationId?: string;
}

export interface UpdateInstanceCustomHealthStatusRequest extends JsonObject {
  ServiceId: ResourceId;
  InstanceId: ResourceId;
  Status: CustomHealthStatus;
}

export interface UpdatePrivateDnsNamespaceRequest extends JsonObject {
  Id: ResourceId;
  UpdaterRequestId?: ResourceId;
  Namespace: PrivateDnsNamespaceChange;
}

export interface UpdatePrivateDnsNamespaceResponse extends JsonObject {
  OperationId?: string;
}

export interface UpdatePublicDnsNamespaceRequest extends JsonObject {
  Id: ResourceId;
  UpdaterRequestId?: ResourceId;
  Namespace: PublicDnsNamespaceChange;
}

export interface UpdatePublicDnsNamespaceResponse extends JsonObject {
  OperationId?: string;
}

export interface UpdateServiceRequest extends JsonObject {
  Id: ResourceId;
  Service: ServiceChange;
}

export interface UpdateServiceResponse extends JsonObject {
  OperationId?: string;
}

/** Result of an operation whose OpenAPI response carries no body. */
export type EmptyResult = JsonObject;

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "CreateHttpNamespace",
  "CreatePrivateDnsNamespace",
  "CreatePublicDnsNamespace",
  "CreateService",
  "DeleteNamespace",
  "DeleteService",
  "DeregisterInstance",
  "DiscoverInstances",
  "GetInstance",
  "GetInstancesHealthStatus",
  "GetNamespace",
  "GetOperation",
  "GetService",
  "ListInstances",
  "ListNamespaces",
  "ListOperations",
  "ListServices",
  "ListTagsForResource",
  "RegisterInstance",
  "TagResource",
  "UntagResource",
  "UpdateHttpNamespace",
  "UpdateInstanceCustomHealthStatus",
  "UpdatePrivateDnsNamespace",
  "UpdatePublicDnsNamespace",
  "UpdateService",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`,
  operationId,
}));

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
  if (body !== null && typeof body === "object" && "__type" in body) {
    const raw = (body as Record<string, unknown>)["__type"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      return at < 0 ? raw : raw.slice(at + 1);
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
 * Client for AWS Cloud Map.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class ServiceDiscoveryClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ServiceDiscoveryClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://servicediscovery.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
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
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new ServiceDiscoveryApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ServiceDiscoveryApiError || external?.aborted === true) {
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

  /** Creates an HTTP namespace whose instances are discoverable by API only. */
  createHttpNamespace(
    body: CreateHttpNamespaceRequest,
    options?: RequestOptions
  ): Promise<CreateHttpNamespaceResponse> {
    return this.invoke<CreateHttpNamespaceResponse>("CreateHttpNamespace", body, options);
  }

  /** Creates a private DNS namespace inside a VPC. */
  createPrivateDnsNamespace(
    body: CreatePrivateDnsNamespaceRequest,
    options?: RequestOptions
  ): Promise<CreatePrivateDnsNamespaceResponse> {
    return this.invoke<CreatePrivateDnsNamespaceResponse>(
      "CreatePrivateDnsNamespace",
      body,
      options
    );
  }

  /** Creates a public DNS namespace visible on the internet. */
  createPublicDnsNamespace(
    body: CreatePublicDnsNamespaceRequest,
    options?: RequestOptions
  ): Promise<CreatePublicDnsNamespaceResponse> {
    return this.invoke<CreatePublicDnsNamespaceResponse>("CreatePublicDnsNamespace", body, options);
  }

  /** Creates a service that defines the records and health checks for instances. */
  createService(
    body: CreateServiceRequest,
    options?: RequestOptions
  ): Promise<CreateServiceResponse> {
    return this.invoke<CreateServiceResponse>("CreateService", body, options);
  }

  /** Deletes a namespace when it no longer contains services. */
  deleteNamespace(
    body: DeleteNamespaceRequest,
    options?: RequestOptions
  ): Promise<DeleteNamespaceResponse> {
    return this.invoke<DeleteNamespaceResponse>("DeleteNamespace", body, options);
  }

  /** Deletes a service when it no longer contains registered instances. */
  deleteService(body: DeleteServiceRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteService", body, options);
  }

  /** Deletes the DNS records and health check of an instance. */
  deregisterInstance(
    body: DeregisterInstanceRequest,
    options?: RequestOptions
  ): Promise<DeregisterInstanceResponse> {
    return this.invoke<DeregisterInstanceResponse>("DeregisterInstance", body, options);
  }

  /** Discovers registered instances for a namespace and service. */
  discoverInstances(
    body: DiscoverInstancesRequest,
    options?: RequestOptions
  ): Promise<DiscoverInstancesResponse> {
    return this.invoke<DiscoverInstancesResponse>("DiscoverInstances", body, options);
  }

  /** Gets information about a specified instance. */
  getInstance(body: GetInstanceRequest, options?: RequestOptions): Promise<GetInstanceResponse> {
    return this.invoke<GetInstanceResponse>("GetInstance", body, options);
  }

  /** Gets the health status of one or more instances of a service. */
  getInstancesHealthStatus(
    body: GetInstancesHealthStatusRequest,
    options?: RequestOptions
  ): Promise<GetInstancesHealthStatusResponse> {
    return this.invoke<GetInstancesHealthStatusResponse>(
      "GetInstancesHealthStatus",
      body,
      options,
      { MaxResults: body.MaxResults, NextToken: body.NextToken }
    );
  }

  /** Gets information about a namespace. */
  getNamespace(body: GetNamespaceRequest, options?: RequestOptions): Promise<GetNamespaceResponse> {
    return this.invoke<GetNamespaceResponse>("GetNamespace", body, options);
  }

  /** Gets information about an asynchronous operation. */
  getOperation(body: GetOperationRequest, options?: RequestOptions): Promise<GetOperationResponse> {
    return this.invoke<GetOperationResponse>("GetOperation", body, options);
  }

  /** Gets the settings of a specified service. */
  getService(body: GetServiceRequest, options?: RequestOptions): Promise<GetServiceResponse> {
    return this.invoke<GetServiceResponse>("GetService", body, options);
  }

  /** Lists summary information about the instances of a service. */
  listInstances(body: ListInstancesRequest, options?: RequestOptions): Promise<ListInstancesResponse> {
    return this.invoke<ListInstancesResponse>("ListInstances", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Lists summary information about the namespaces of the account. */
  listNamespaces(
    body: ListNamespacesRequest = {},
    options?: RequestOptions
  ): Promise<ListNamespacesResponse> {
    return this.invoke<ListNamespacesResponse>("ListNamespaces", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Lists operations that match the specified criteria. */
  listOperations(
    body: ListOperationsRequest = {},
    options?: RequestOptions
  ): Promise<ListOperationsResponse> {
    return this.invoke<ListOperationsResponse>("ListOperations", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Lists summary information for services associated with namespaces. */
  listServices(
    body: ListServicesRequest = {},
    options?: RequestOptions
  ): Promise<ListServicesResponse> {
    return this.invoke<ListServicesResponse>("ListServices", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Lists the tags of a specified resource. */
  listTagsForResource(
    body: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.invoke<ListTagsForResourceResponse>("ListTagsForResource", body, options);
  }

  /** Creates or updates the records and health check of an instance. */
  registerInstance(
    body: RegisterInstanceRequest,
    options?: RequestOptions
  ): Promise<RegisterInstanceResponse> {
    return this.invoke<RegisterInstanceResponse>("RegisterInstance", body, options);
  }

  /** Adds one or more tags to a resource. */
  tagResource(body: TagResourceRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("TagResource", body, options);
  }

  /** Removes one or more tags from a resource. */
  untagResource(body: UntagResourceRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("UntagResource", body, options);
  }

  /** Updates an HTTP namespace. */
  updateHttpNamespace(
    body: UpdateHttpNamespaceRequest,
    options?: RequestOptions
  ): Promise<UpdateHttpNamespaceResponse> {
    return this.invoke<UpdateHttpNamespaceResponse>("UpdateHttpNamespace", body, options);
  }

  /** Changes the custom health status of an instance. */
  updateInstanceCustomHealthStatus(
    body: UpdateInstanceCustomHealthStatusRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("UpdateInstanceCustomHealthStatus", body, options);
  }

  /** Updates a private DNS namespace. */
  updatePrivateDnsNamespace(
    body: UpdatePrivateDnsNamespaceRequest,
    options?: RequestOptions
  ): Promise<UpdatePrivateDnsNamespaceResponse> {
    return this.invoke<UpdatePrivateDnsNamespaceResponse>(
      "UpdatePrivateDnsNamespace",
      body,
      options
    );
  }

  /** Updates a public DNS namespace. */
  updatePublicDnsNamespace(
    body: UpdatePublicDnsNamespaceRequest,
    options?: RequestOptions
  ): Promise<UpdatePublicDnsNamespaceResponse> {
    return this.invoke<UpdatePublicDnsNamespaceResponse>(
      "UpdatePublicDnsNamespace",
      body,
      options
    );
  }

  /** Updates the settings of a service. */
  updateService(
    body: UpdateServiceRequest,
    options?: RequestOptions
  ): Promise<UpdateServiceResponse> {
    return this.invoke<UpdateServiceResponse>("UpdateService", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: ServiceDiscoveryClientConfig = {}
): ServiceDiscoveryClient {
  return new ServiceDiscoveryClient(config);
}
