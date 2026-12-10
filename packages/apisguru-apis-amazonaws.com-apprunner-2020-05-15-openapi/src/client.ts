/**
 * Zero-dependency TypeScript SDK for the AWS App Runner API (2020-05-15).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose path selects the
 * operation via the `X-Amz-Target` header, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-apprunner-2020-05-15-openapi.json`.
 */
import { appendQuery, resolveSameOrigin } from "./url";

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

/** Configuration for {@link AppRunnerClient}. */
export interface AppRunnerClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class AppRunnerApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AppRunnerApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://apprunner.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Amazon Resource Name of an App Runner resource. */
export type AppRunnerResourceArn = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Maximum number of records returned per result page. */
export type MaxResults = number;
/** A custom domain endpoint such as `example.com` or `*.example.com`. */
export type DomainName = string;
/** Metadata item attached to a resource. */
export interface Tag {
  Key?: string;
  Value?: string;
}

/** The VPC and PrivateLink endpoint used by a VPC ingress connection. */
export interface IngressVpcConfiguration {
  VpcId?: string;
  VpcEndpointId?: string;
}

/** Pagination fields shared by every paginated response. */
export interface PaginatedResponse extends JsonObject {
  NextToken?: NextToken;
}

export interface AssociateCustomDomainRequest extends JsonObject {
  ServiceArn: AppRunnerResourceArn;
  DomainName: DomainName;
  EnableWWWSubdomain?: boolean;
}

export interface CreateAutoScalingConfigurationRequest extends JsonObject {
  AutoScalingConfigurationName: string;
  MaxConcurrency?: number;
  MinSize?: number;
  MaxSize?: number;
  Tags?: Tag[];
}

export interface CreateConnectionRequest extends JsonObject {
  ConnectionName: string;
  ProviderType: "GITHUB";
  Tags?: Tag[];
}

export interface CreateObservabilityConfigurationRequest extends JsonObject {
  ObservabilityConfigurationName: string;
  TraceConfiguration?: { Vendor: "AWSXRAY" };
  Tags?: Tag[];
}

export interface CreateServiceRequest extends JsonObject {
  ServiceName: string;
  SourceConfiguration: JsonObject;
  InstanceConfiguration?: JsonObject;
  Tags?: Tag[];
  EncryptionConfiguration?: { KmsKey: string };
  HealthCheckConfiguration?: JsonObject;
  AutoScalingConfigurationArn?: AppRunnerResourceArn;
  NetworkConfiguration?: JsonObject;
  ObservabilityConfiguration?: JsonObject;
}

export interface CreateVpcConnectorRequest extends JsonObject {
  VpcConnectorName: string;
  Subnets: string[];
  SecurityGroups?: string[];
  Tags?: Tag[];
}

export interface CreateVpcIngressConnectionRequest extends JsonObject {
  ServiceArn: AppRunnerResourceArn;
  VpcIngressConnectionName: string;
  IngressVpcConfiguration: IngressVpcConfiguration;
  Tags?: Tag[];
}

export interface DeleteAutoScalingConfigurationRequest extends JsonObject {
  AutoScalingConfigurationArn: AppRunnerResourceArn;
}

export interface DeleteConnectionRequest extends JsonObject {
  ConnectionArn: AppRunnerResourceArn;
}

export interface DeleteObservabilityConfigurationRequest extends JsonObject {
  ObservabilityConfigurationArn: AppRunnerResourceArn;
}

export interface DeleteServiceRequest extends JsonObject {
  ServiceArn: AppRunnerResourceArn;
}

export interface DeleteVpcConnectorRequest extends JsonObject {
  VpcConnectorArn: AppRunnerResourceArn;
}

export interface DeleteVpcIngressConnectionRequest extends JsonObject {
  VpcIngressConnectionArn: AppRunnerResourceArn;
}

export interface DescribeAutoScalingConfigurationRequest extends JsonObject {
  AutoScalingConfigurationArn: AppRunnerResourceArn;
}

export interface DescribeCustomDomainsRequest extends JsonObject {
  ServiceArn: AppRunnerResourceArn;
  NextToken?: NextToken;
  MaxResults?: MaxResults;
}

export interface DescribeObservabilityConfigurationRequest extends JsonObject {
  ObservabilityConfigurationArn: AppRunnerResourceArn;
}

export interface DescribeServiceRequest extends JsonObject {
  ServiceArn: AppRunnerResourceArn;
}

export interface DescribeVpcConnectorRequest extends JsonObject {
  VpcConnectorArn: AppRunnerResourceArn;
}

export interface DescribeVpcIngressConnectionRequest extends JsonObject {
  VpcIngressConnectionArn: AppRunnerResourceArn;
}

export interface DisassociateCustomDomainRequest extends JsonObject {
  ServiceArn: AppRunnerResourceArn;
  DomainName: DomainName;
}

export interface ListAutoScalingConfigurationsRequest extends JsonObject {
  AutoScalingConfigurationName?: string;
  LatestOnly?: boolean;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListConnectionsRequest extends JsonObject {
  ConnectionName?: string;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListObservabilityConfigurationsRequest extends JsonObject {
  ObservabilityConfigurationName?: string;
  LatestOnly?: boolean;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListOperationsRequest extends JsonObject {
  ServiceArn: AppRunnerResourceArn;
  NextToken?: NextToken;
  MaxResults?: MaxResults;
}

export interface ListServicesRequest extends JsonObject {
  NextToken?: NextToken;
  MaxResults?: MaxResults;
}

export interface ListTagsForResourceRequest extends JsonObject {
  ResourceArn: AppRunnerResourceArn;
}

export interface ListVpcConnectorsRequest extends JsonObject {
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListVpcIngressConnectionsRequest extends JsonObject {
  Filter?: { ServiceArn?: AppRunnerResourceArn; VpcEndpointId?: string };
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface PauseServiceRequest extends JsonObject {
  ServiceArn: AppRunnerResourceArn;
}

export interface ResumeServiceRequest extends JsonObject {
  ServiceArn: AppRunnerResourceArn;
}

export interface StartDeploymentRequest extends JsonObject {
  ServiceArn: AppRunnerResourceArn;
}

export interface TagResourceRequest extends JsonObject {
  ResourceArn: AppRunnerResourceArn;
  Tags: Tag[];
}

export interface UntagResourceRequest extends JsonObject {
  ResourceArn: AppRunnerResourceArn;
  TagKeys: string[];
}

export interface UpdateServiceRequest extends JsonObject {
  ServiceArn: AppRunnerResourceArn;
  SourceConfiguration?: JsonObject;
  InstanceConfiguration?: JsonObject;
  AutoScalingConfigurationArn?: AppRunnerResourceArn;
  HealthCheckConfiguration?: JsonObject;
  NetworkConfiguration?: JsonObject;
  ObservabilityConfiguration?: JsonObject;
}

export interface UpdateVpcIngressConnectionRequest extends JsonObject {
  VpcIngressConnectionArn: AppRunnerResourceArn;
  IngressVpcConfiguration: IngressVpcConfiguration;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/#X-Amz-Target=AppRunner.AssociateCustomDomain", operationId: "AssociateCustomDomain" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.CreateAutoScalingConfiguration", operationId: "CreateAutoScalingConfiguration" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.CreateConnection", operationId: "CreateConnection" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.CreateObservabilityConfiguration", operationId: "CreateObservabilityConfiguration" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.CreateService", operationId: "CreateService" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.CreateVpcConnector", operationId: "CreateVpcConnector" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.CreateVpcIngressConnection", operationId: "CreateVpcIngressConnection" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.DeleteAutoScalingConfiguration", operationId: "DeleteAutoScalingConfiguration" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.DeleteConnection", operationId: "DeleteConnection" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.DeleteObservabilityConfiguration", operationId: "DeleteObservabilityConfiguration" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.DeleteService", operationId: "DeleteService" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.DeleteVpcConnector", operationId: "DeleteVpcConnector" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.DeleteVpcIngressConnection", operationId: "DeleteVpcIngressConnection" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.DescribeAutoScalingConfiguration", operationId: "DescribeAutoScalingConfiguration" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.DescribeCustomDomains", operationId: "DescribeCustomDomains" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.DescribeObservabilityConfiguration", operationId: "DescribeObservabilityConfiguration" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.DescribeService", operationId: "DescribeService" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.DescribeVpcConnector", operationId: "DescribeVpcConnector" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.DescribeVpcIngressConnection", operationId: "DescribeVpcIngressConnection" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.DisassociateCustomDomain", operationId: "DisassociateCustomDomain" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.ListAutoScalingConfigurations", operationId: "ListAutoScalingConfigurations" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.ListConnections", operationId: "ListConnections" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.ListObservabilityConfigurations", operationId: "ListObservabilityConfigurations" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.ListOperations", operationId: "ListOperations" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.ListServices", operationId: "ListServices" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.ListTagsForResource", operationId: "ListTagsForResource" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.ListVpcConnectors", operationId: "ListVpcConnectors" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.ListVpcIngressConnections", operationId: "ListVpcIngressConnections" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.PauseService", operationId: "PauseService" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.ResumeService", operationId: "ResumeService" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.StartDeployment", operationId: "StartDeployment" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.TagResource", operationId: "TagResource" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.UntagResource", operationId: "UntagResource" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.UpdateService", operationId: "UpdateService" },
  { method: "POST", path: "/#X-Amz-Target=AppRunner.UpdateVpcIngressConnection", operationId: "UpdateVpcIngressConnection" },
] as const;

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

/** Extracts pagination values that the OpenAPI document declares as query params. */
function pageQuery(body: JsonObject): Record<string, string | number | undefined> {
  const max = body.MaxResults;
  const token = body.NextToken;
  return {
    MaxResults: typeof max === "number" || typeof max === "string" ? max : undefined,
    NextToken: typeof token === "string" ? token : undefined,
  };
}

/**
 * Client for the AWS App Runner API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class AppRunnerClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: AppRunnerClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://apprunner.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/json",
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

  private async request<T>(
    operationId: string,
    path: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `AppRunner.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new AppRunnerApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof AppRunnerApiError) {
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

  private call<T extends JsonObject>(
    operationId: string,
    body: JsonObject,
    options?: RequestOptions,
    query?: boolean
  ): Promise<T> {
    const base = `/#X-Amz-Target=AppRunner.${operationId}`;
    const path = query === true ? appendQuery(base, pageQuery(body)) : base;
    return this.request<T>(operationId, path, body, options);
  }

  /** Associates a custom domain name with an App Runner service. */
  associateCustomDomain(body: AssociateCustomDomainRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("AssociateCustomDomain", body, options);
  }

  /** Creates an App Runner automatic scaling configuration resource. */
  createAutoScalingConfiguration(body: CreateAutoScalingConfigurationRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("CreateAutoScalingConfiguration", body, options);
  }

  /** Creates an App Runner connection resource. */
  createConnection(body: CreateConnectionRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("CreateConnection", body, options);
  }

  /** Creates an App Runner observability configuration resource. */
  createObservabilityConfiguration(body: CreateObservabilityConfigurationRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("CreateObservabilityConfiguration", body, options);
  }

  /** Creates an App Runner service and starts its first deployment. */
  createService(body: CreateServiceRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("CreateService", body, options);
  }

  /** Creates an App Runner VPC connector resource. */
  createVpcConnector(body: CreateVpcConnectorRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("CreateVpcConnector", body, options);
  }

  /** Creates an App Runner VPC ingress connection resource. */
  createVpcIngressConnection(body: CreateVpcIngressConnectionRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("CreateVpcIngressConnection", body, options);
  }

  /** Deletes an automatic scaling configuration. */
  deleteAutoScalingConfiguration(body: DeleteAutoScalingConfigurationRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("DeleteAutoScalingConfiguration", body, options);
  }

  /** Deletes an App Runner connection. */
  deleteConnection(body: DeleteConnectionRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("DeleteConnection", body, options);
  }

  /** Deletes an observability configuration. */
  deleteObservabilityConfiguration(body: DeleteObservabilityConfigurationRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("DeleteObservabilityConfiguration", body, options);
  }

  /** Deletes an App Runner service. */
  deleteService(body: DeleteServiceRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("DeleteService", body, options);
  }

  /** Deletes an App Runner VPC connector. */
  deleteVpcConnector(body: DeleteVpcConnectorRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("DeleteVpcConnector", body, options);
  }

  /** Deletes an App Runner VPC ingress connection. */
  deleteVpcIngressConnection(body: DeleteVpcIngressConnectionRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("DeleteVpcIngressConnection", body, options);
  }

  /** Returns a full description of an automatic scaling configuration. */
  describeAutoScalingConfiguration(body: DescribeAutoScalingConfigurationRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("DescribeAutoScalingConfiguration", body, options);
  }

  /** Returns a description of the custom domain names of a service. */
  describeCustomDomains(body: DescribeCustomDomainsRequest, options?: RequestOptions): Promise<PaginatedResponse> {
    return this.call<PaginatedResponse>("DescribeCustomDomains", body, options, true);
  }

  /** Returns a full description of an observability configuration. */
  describeObservabilityConfiguration(body: DescribeObservabilityConfigurationRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("DescribeObservabilityConfiguration", body, options);
  }

  /** Returns a full description of an App Runner service. */
  describeService(body: DescribeServiceRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("DescribeService", body, options);
  }

  /** Returns a description of a VPC connector. */
  describeVpcConnector(body: DescribeVpcConnectorRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("DescribeVpcConnector", body, options);
  }

  /** Returns a full description of a VPC ingress connection. */
  describeVpcIngressConnection(body: DescribeVpcIngressConnectionRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("DescribeVpcIngressConnection", body, options);
  }

  /** Disassociates a custom domain name from a service. */
  disassociateCustomDomain(body: DisassociateCustomDomainRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("DisassociateCustomDomain", body, options);
  }

  /** Lists active automatic scaling configurations. */
  listAutoScalingConfigurations(body: ListAutoScalingConfigurationsRequest = {}, options?: RequestOptions): Promise<PaginatedResponse> {
    return this.call<PaginatedResponse>("ListAutoScalingConfigurations", body, options, true);
  }

  /** Lists App Runner connections in the account. */
  listConnections(body: ListConnectionsRequest = {}, options?: RequestOptions): Promise<PaginatedResponse> {
    return this.call<PaginatedResponse>("ListConnections", body, options, true);
  }

  /** Lists active observability configurations. */
  listObservabilityConfigurations(body: ListObservabilityConfigurationsRequest = {}, options?: RequestOptions): Promise<PaginatedResponse> {
    return this.call<PaginatedResponse>("ListObservabilityConfigurations", body, options, true);
  }

  /** Lists operations that occurred on an App Runner service. */
  listOperations(body: ListOperationsRequest, options?: RequestOptions): Promise<PaginatedResponse> {
    return this.call<PaginatedResponse>("ListOperations", body, options, true);
  }

  /** Lists running App Runner services in the account. */
  listServices(body: ListServicesRequest = {}, options?: RequestOptions): Promise<PaginatedResponse> {
    return this.call<PaginatedResponse>("ListServices", body, options, true);
  }

  /** Lists the tags associated with an App Runner resource. */
  listTagsForResource(body: ListTagsForResourceRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("ListTagsForResource", body, options);
  }

  /** Lists App Runner VPC connectors in the account. */
  listVpcConnectors(body: ListVpcConnectorsRequest = {}, options?: RequestOptions): Promise<PaginatedResponse> {
    return this.call<PaginatedResponse>("ListVpcConnectors", body, options, true);
  }

  /** Lists the VPC ingress connections in the account. */
  listVpcIngressConnections(body: ListVpcIngressConnectionsRequest = {}, options?: RequestOptions): Promise<PaginatedResponse> {
    return this.call<PaginatedResponse>("ListVpcIngressConnections", body, options, true);
  }

  /** Pauses an active App Runner service. */
  pauseService(body: PauseServiceRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("PauseService", body, options);
  }

  /** Resumes an active App Runner service. */
  resumeService(body: ResumeServiceRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("ResumeService", body, options);
  }

  /** Initiates a manual deployment to an App Runner service. */
  startDeployment(body: StartDeploymentRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("StartDeployment", body, options);
  }

  /** Adds or updates tags on an App Runner resource. */
  tagResource(body: TagResourceRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("TagResource", body, options);
  }

  /** Removes tags from an App Runner resource. */
  untagResource(body: UntagResourceRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("UntagResource", body, options);
  }

  /** Updates an App Runner service. */
  updateService(body: UpdateServiceRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("UpdateService", body, options);
  }

  /** Updates a VPC ingress connection. */
  updateVpcIngressConnection(body: UpdateVpcIngressConnectionRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.call<JsonObject>("UpdateVpcIngressConnection", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: AppRunnerClientConfig = {}): AppRunnerClient {
  return new AppRunnerClient(config);
}
