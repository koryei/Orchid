/**
 * Zero-dependency TypeScript SDK for AWS Cloud Map (Service Discovery).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests follow the AWS JSON 1.1 protocol: every operation
 * is a POST to the service root with an `X-Amz-Target` header naming the
 * operation and a JSON body. All type declarations live in ./types and
 * ./payloads, so this module only ships runtime code.
 */
import { appendQuery } from "./query";
import { resolveSameOrigin } from "./url";
import { ENDPOINT_ROWS, OPERATION_IDS, SERVICE_TARGET_PREFIX, operationPath } from "./endpoint-table";
import {
  UnsafeRequestError,
  assertSafePayload,
  collectSecrets,
  redactError,
  sanitizeHeaders,
} from "./sanitize";
import type { EndpointSpec, JsonObject, RequestOptions, ServiceDiscoveryClientConfig } from "./types";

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
export { SERVICE_TARGET_PREFIX, OPERATION_IDS, operationPath, UnsafeRequestError };
export type { EndpointSpec, JsonObject, RequestOptions, ServiceDiscoveryClientConfig };

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = ENDPOINT_ROWS.map((row) => ({
  method: row.method,
  path: row.path,
  operationId: row.operationId,
}));

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Parses a JSON body, tolerating empty and non-JSON payloads. */
function parseBody(text: string): unknown {
  try {
    return text.trim().length === 0 ? {} : (JSON.parse(text) as unknown);
  } catch {
    return text;
  }
}

/** Extracts the AWS error code from an `__type` member such as `ns#InvalidInput`. */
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

/** Delay before the next attempt: `Retry-After` wins, else linear backoff. */
function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/** One generically dispatched SDK method. */
export type EndpointMethod = (body?: JsonObject, options?: RequestOptions) => Promise<unknown>;

/** Client for AWS Cloud Map with one method per operation. */
export class ServiceDiscoveryClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  /** Statically typed operation methods, installed from the endpoint table. */
  declare createHttpNamespace: (body: CreateHttpNamespaceRequest, options?: RequestOptions) => Promise<CreateHttpNamespaceResponse>;
  declare createPrivateDnsNamespace: (body: CreatePrivateDnsNamespaceRequest, options?: RequestOptions) => Promise<CreatePrivateDnsNamespaceResponse>;
  declare createPublicDnsNamespace: (body: CreatePublicDnsNamespaceRequest, options?: RequestOptions) => Promise<CreatePublicDnsNamespaceResponse>;
  declare createService: (body: CreateServiceRequest, options?: RequestOptions) => Promise<CreateServiceResponse>;
  declare deleteNamespace: (body: DeleteNamespaceRequest, options?: RequestOptions) => Promise<DeleteNamespaceResponse>;
  declare deleteService: (body: DeleteServiceRequest, options?: RequestOptions) => Promise<EmptyResult>;
  declare deregisterInstance: (body: DeregisterInstanceRequest, options?: RequestOptions) => Promise<DeregisterInstanceResponse>;
  declare discoverInstances: (body: DiscoverInstancesRequest, options?: RequestOptions) => Promise<DiscoverInstancesResponse>;
  declare getInstance: (body: GetInstanceRequest, options?: RequestOptions) => Promise<GetInstanceResponse>;
  declare getInstancesHealthStatus: (body: GetInstancesHealthStatusRequest, options?: RequestOptions) => Promise<GetInstancesHealthStatusResponse>;
  declare getNamespace: (body: GetNamespaceRequest, options?: RequestOptions) => Promise<GetNamespaceResponse>;
  declare getOperation: (body: GetOperationRequest, options?: RequestOptions) => Promise<GetOperationResponse>;
  declare getService: (body: GetServiceRequest, options?: RequestOptions) => Promise<GetServiceResponse>;
  declare listInstances: (body: ListInstancesRequest, options?: RequestOptions) => Promise<ListInstancesResponse>;
  declare listNamespaces: (body?: ListNamespacesRequest, options?: RequestOptions) => Promise<ListNamespacesResponse>;
  declare listOperations: (body?: ListOperationsRequest, options?: RequestOptions) => Promise<ListOperationsResponse>;
  declare listServices: (body?: ListServicesRequest, options?: RequestOptions) => Promise<ListServicesResponse>;
  declare listTagsForResource: (body: ListTagsForResourceRequest, options?: RequestOptions) => Promise<ListTagsForResourceResponse>;
  declare registerInstance: (body: RegisterInstanceRequest, options?: RequestOptions) => Promise<RegisterInstanceResponse>;
  declare tagResource: (body: TagResourceRequest, options?: RequestOptions) => Promise<EmptyResult>;
  declare untagResource: (body: UntagResourceRequest, options?: RequestOptions) => Promise<EmptyResult>;
  declare updateHttpNamespace: (body: UpdateHttpNamespaceRequest, options?: RequestOptions) => Promise<UpdateHttpNamespaceResponse>;
  declare updateInstanceCustomHealthStatus: (body: UpdateInstanceCustomHealthStatusRequest, options?: RequestOptions) => Promise<EmptyResult>;
  declare updatePrivateDnsNamespace: (body: UpdatePrivateDnsNamespaceRequest, options?: RequestOptions) => Promise<UpdatePrivateDnsNamespaceResponse>;
  declare updatePublicDnsNamespace: (body: UpdatePublicDnsNamespaceRequest, options?: RequestOptions) => Promise<UpdatePublicDnsNamespaceResponse>;
  declare updateService: (body: UpdateServiceRequest, options?: RequestOptions) => Promise<UpdateServiceResponse>;

  constructor(config: ServiceDiscoveryClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = config.baseUrl ?? `https://servicediscovery.${region}.amazonaws.com`;
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...sanitizeHeaders(config.headers),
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
  operationPath(operationId: string): string {
    return operationPath(operationId);
  }

  /** Dispatches one operation, retrying retryable failures with backoff. */
  async invoke<T>(
    operationId: string,
    body?: JsonObject,
    options?: RequestOptions,
    query?: Record<string, string | number | undefined>
  ): Promise<T> {
    const url = this.buildUrl(appendQuery(operationPath(operationId), query ?? {}));
    if (body !== undefined) {
      assertSafePayload(body);
    }
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const requestHeaders = sanitizeHeaders(options?.headers);
    const secrets = [
      ...collectSecrets(this.defaultHeaders),
      ...collectSecrets(requestHeaders),
    ];
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; ; attempt += 1) {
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
        for (const [key, value] of Object.entries(requestHeaders)) {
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
        if (error instanceof ServiceDiscoveryApiError || external?.aborted === true) {
          throw error;
        }
        if (error instanceof UnsafeRequestError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw redactError(error, secrets);
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }
}

for (const row of ENDPOINT_ROWS) {
  const name = row.operationId.charAt(0).toLowerCase() + row.operationId.slice(1);
  Object.defineProperty(ServiceDiscoveryClient.prototype, name, {
    configurable: true,
    writable: true,
    value: function endpointMethod(
      this: ServiceDiscoveryClient,
      body?: JsonObject,
      options?: RequestOptions
    ): Promise<unknown> {
      const query = row.paginated
        ? {
            MaxResults: body?.MaxResults as number | undefined,
            NextToken: body?.NextToken as string | undefined,
          }
        : undefined;
      return this.invoke(row.operationId, body, options, query);
    },
  });
}

/** Creates a client with the given configuration. */
export function createClient(
  config: ServiceDiscoveryClientConfig = {}
): ServiceDiscoveryClient {
  return new ServiceDiscoveryClient(config);
}

import type {
  CreateHttpNamespaceRequest,
  CreateHttpNamespaceResponse,
  CreatePrivateDnsNamespaceRequest,
  CreatePrivateDnsNamespaceResponse,
  CreatePublicDnsNamespaceRequest,
  CreatePublicDnsNamespaceResponse,
  CreateServiceRequest,
  CreateServiceResponse,
  DeleteNamespaceRequest,
  DeleteNamespaceResponse,
  DeleteServiceRequest,
  DeregisterInstanceRequest,
  DeregisterInstanceResponse,
  DiscoverInstancesRequest,
  DiscoverInstancesResponse,
  EmptyResult,
  GetInstanceRequest,
  GetInstanceResponse,
  GetInstancesHealthStatusRequest,
  GetInstancesHealthStatusResponse,
  GetNamespaceRequest,
  GetNamespaceResponse,
  GetOperationRequest,
  GetOperationResponse,
  GetServiceRequest,
  GetServiceResponse,
  ListInstancesRequest,
  ListInstancesResponse,
  ListNamespacesRequest,
  ListNamespacesResponse,
  ListOperationsRequest,
  ListOperationsResponse,
  ListServicesRequest,
  ListServicesResponse,
  ListTagsForResourceRequest,
  ListTagsForResourceResponse,
  RegisterInstanceRequest,
  RegisterInstanceResponse,
  TagResourceRequest,
  UntagResourceRequest,
  UpdateHttpNamespaceRequest,
  UpdateHttpNamespaceResponse,
  UpdateInstanceCustomHealthStatusRequest,
  UpdatePrivateDnsNamespaceRequest,
  UpdatePrivateDnsNamespaceResponse,
  UpdatePublicDnsNamespaceRequest,
  UpdatePublicDnsNamespaceResponse,
  UpdateServiceRequest,
  UpdateServiceResponse,
} from "./payloads";
