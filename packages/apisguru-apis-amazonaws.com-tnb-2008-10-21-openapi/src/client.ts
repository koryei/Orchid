/**
 * Zero-dependency TypeScript SDK for AWS Telco Network Builder (2008-10-21).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation of the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-tnb-2008-10-21-openapi.json` is
 * exposed as a typed method and listed in {@link SDK_ENDPOINTS}.
 */
import { appendQuery, fillPath, resolveSameOrigin } from "./url";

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

/** Configuration for {@link TnbClient}. */
export interface TnbClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class TnbApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "TnbApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://tnb.${DEFAULT_REGION}.amazonaws.com`;

/** Tag map: label key to an optional 256 character value. */
export type TagMap = Record<string, string>;
/** Identifier of a function package, `fp-` followed by 17 hex characters. */
export type VnfPkgId = string;
/** Identifier of a network instance, `ni-` followed by 17 hex characters. */
export type NsInstanceId = string;
/** Identifier of a network service descriptor, `np-` plus 17 hex characters. */
export type NsdInfoId = string;
/** Identifier of a network operation, `no-` plus 17 hex characters. */
export type NsLcmOpOccId = string;
/** Identifier of a network function instance, `fi-` plus 17 hex characters. */
export type VnfInstanceId = string;
/** Operational state of a package or descriptor. */
export type OperationalState = "ENABLED" | "DISABLED";
/** Onboarding state of a package or descriptor. */
export type OnboardingState = "CREATED" | "ONBOARDED" | "ERROR";
/** Usage state of a package or descriptor. */
export type UsageState = "IN_USE" | "NOT_IN_USE";
/** Lifecycle-management operation kind. */
export type LcmOperationType = "INSTANTIATE" | "UPDATE" | "TERMINATE";
/** State of a lifecycle-management operation occurrence. */
export type NsLcmOperationState = "PROCESSING" | "COMPLETED" | "FAILED" | "CANCELLING" | "CANCELLED";
/** Update kind accepted by UpdateSolNetworkInstance. */
export type UpdateSolNetworkType = "MODIFY_VNF_INFORMATION";

/** Common pagination query parameters. */
export interface PaginationQuery {
  max_results?: number;
  nextpage_opaque_marker?: string;
  maxResults?: string;
  nextToken?: string;
}

/** Metadata shared by every resource representation. */
export interface ResourceMetadata {
  createdAt: string;
  lastModified: string;
}

/** Function package representation. */
export interface FunctionPackage {
  arn: string;
  id: VnfPkgId;
  onboardingState: OnboardingState;
  operationalState: OperationalState;
  usageState: UsageState;
  vnfProductName?: string;
  vnfProvider?: string;
  vnfdId?: string;
  vnfdVersion?: string;
  tags?: TagMap;
  metadata?: ResourceMetadata;
}

/** Network package representation. */
export interface NetworkPackage {
  arn: string;
  id: NsdInfoId;
  nsdOnboardingState: OnboardingState;
  nsdOperationalState: OperationalState;
  nsdUsageState: UsageState;
  nsdId?: string;
  nsdName?: string;
  nsdVersion?: string;
  vnfPkgIds?: VnfPkgId[];
  tags?: TagMap;
  metadata?: ResourceMetadata;
}

/** Network instance representation. */
export interface NetworkInstance {
  arn: string;
  id: NsInstanceId;
  nsInstanceName: string;
  nsInstanceDescription?: string;
  nsdId?: string;
  nsdInfoId: NsdInfoId;
  nsState?: string;
  tags?: TagMap;
  metadata?: ResourceMetadata;
}

/** Network operation occurrence representation. */
export interface NetworkOperation {
  arn: string;
  id?: NsLcmOpOccId;
  nsInstanceId?: NsInstanceId;
  lcmOperationType?: LcmOperationType;
  operationState?: NsLcmOperationState;
  tasks?: JsonObject[];
  error?: { title?: string; detail: string };
  tags?: TagMap;
  metadata?: ResourceMetadata;
}

/** Result of a package or descriptor content upload. */
export interface PackageContentResult extends JsonObject {
  id?: VnfPkgId | NsdInfoId;
  arn?: string;
  vnfdId?: string;
  vnfdVersion?: string;
  nsdId?: string;
  nsdName?: string;
  nsdVersion?: string;
  vnfProductName?: string;
  vnfProvider?: string;
  vnfPkgIds?: VnfPkgId[];
}

/** Reference to the network operation created by a lifecycle request. */
export interface NetworkOperationReference extends JsonObject {
  nsLcmOpOccId?: NsLcmOpOccId;
  tags?: TagMap;
}

/** Request for CancelSolNetworkOperation. */
export interface CancelSolNetworkOperationRequest {
  nsLcmOpOccId: NsLcmOpOccId;
}

/** Request for CreateSolFunctionPackage. */
export interface CreateSolFunctionPackageRequest {
  tags?: TagMap;
}

/** Request for ListSolFunctionPackages. */
export interface ListSolFunctionPackagesRequest extends PaginationQuery {}

/** Request for CreateSolNetworkInstance. */
export interface CreateSolNetworkInstanceRequest {
  nsName: string;
  nsdInfoId: NsdInfoId;
  nsDescription?: string;
  tags?: TagMap;
}

/** Request for ListSolNetworkInstances. */
export interface ListSolNetworkInstancesRequest extends PaginationQuery {}

/** Request for CreateSolNetworkPackage. */
export interface CreateSolNetworkPackageRequest {
  tags?: TagMap;
}

/** Request for ListSolNetworkPackages. */
export interface ListSolNetworkPackagesRequest extends PaginationQuery {}

/** Request for DeleteSolFunctionPackage / GetSolFunctionPackage. */
export interface FunctionPackageIdRequest {
  vnfPkgId: VnfPkgId;
}

/** Request for UpdateSolFunctionPackage. */
export interface UpdateSolFunctionPackageRequest {
  vnfPkgId: VnfPkgId;
  operationalState: OperationalState;
}

/** Request for DeleteSolNetworkInstance / GetSolNetworkInstance. */
export interface NetworkInstanceIdRequest {
  nsInstanceId: NsInstanceId;
}

/** Request for DeleteSolNetworkPackage / GetSolNetworkPackage. */
export interface NetworkPackageIdRequest {
  nsdInfoId: NsdInfoId;
}

/** Request for UpdateSolNetworkPackage. */
export interface UpdateSolNetworkPackageRequest {
  nsdInfoId: NsdInfoId;
  nsdOperationalState: OperationalState;
}

/** Request for GetSolFunctionInstance. */
export interface GetSolFunctionInstanceRequest {
  vnfInstanceId: VnfInstanceId;
}

/** Request for GetSolFunctionPackageContent. */
export interface GetSolFunctionPackageContentRequest {
  vnfPkgId: VnfPkgId;
  Accept: "application/zip";
}

/** Request for GetSolFunctionPackageDescriptor. */
export interface GetSolFunctionPackageDescriptorRequest {
  vnfPkgId: VnfPkgId;
  Accept: "text/plain";
}

/** Request for GetSolNetworkOperation. */
export interface GetSolNetworkOperationRequest {
  nsLcmOpOccId: NsLcmOpOccId;
}

/** Request for GetSolNetworkPackageContent. */
export interface GetSolNetworkPackageContentRequest {
  nsdInfoId: NsdInfoId;
  Accept: "application/zip";
}

/** Request for GetSolNetworkPackageDescriptor. */
export interface GetSolNetworkPackageDescriptorRequest {
  nsdInfoId: NsdInfoId;
}

/** Request for InstantiateSolNetworkInstance. */
export interface InstantiateSolNetworkInstanceRequest {
  nsInstanceId: NsInstanceId;
  additionalParamsForNs?: JsonObject;
  tags?: TagMap;
  dry_run?: boolean;
}

/** Request for ListSolFunctionInstances. */
export interface ListSolFunctionInstancesRequest extends PaginationQuery {}

/** Request for ListSolNetworkOperations. */
export interface ListSolNetworkOperationsRequest extends PaginationQuery {}

/** Request for ListTagsForResource / TagResource. */
export interface ResourceArnRequest {
  resourceArn: string;
}

/** Request for TagResource. */
export interface TagResourceRequest {
  resourceArn: string;
  tags: TagMap;
}

/** Request for PutSolFunctionPackageContent. */
export interface PutSolFunctionPackageContentRequest {
  vnfPkgId: VnfPkgId;
  file: string;
  contentType?: "application/zip";
}

/** Request for PutSolNetworkPackageContent. */
export interface PutSolNetworkPackageContentRequest {
  nsdInfoId: NsdInfoId;
  file: string;
  contentType?: "application/zip";
}

/** Request for TerminateSolNetworkInstance. */
export interface TerminateSolNetworkInstanceRequest {
  nsInstanceId: NsInstanceId;
  tags?: TagMap;
}

/** Request for UntagResource. */
export interface UntagResourceRequest {
  resourceArn: string;
  tagKeys: string[];
}

/** Request for UpdateSolNetworkInstance. */
export interface UpdateSolNetworkInstanceRequest {
  nsInstanceId: NsInstanceId;
  updateType: UpdateSolNetworkType;
  modifyVnfInfoData?: { vnfInstanceId: VnfInstanceId; vnfConfigurableProperties?: JsonObject };
  tags?: TagMap;
}

/** Request for ValidateSolFunctionPackageContent. */
export interface ValidateSolFunctionPackageContentRequest {
  vnfPkgId: VnfPkgId;
  file: string;
  contentType?: "application/zip";
}

/** Request for ValidateSolNetworkPackageContent. */
export interface ValidateSolNetworkPackageContentRequest {
  nsdInfoId: NsdInfoId;
  file: string;
  contentType?: "application/zip";
}

/** Every (method, path) pair exposed by this SDK, in OpenAPI document order. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/sol/nslcm/v1/ns_lcm_op_occs/{nsLcmOpOccId}/cancel",
    operationId: "CancelSolNetworkOperation",
  },
  {
    method: "POST",
    path: "/sol/vnfpkgm/v1/vnf_packages",
    operationId: "CreateSolFunctionPackage",
  },
  {
    method: "GET",
    path: "/sol/vnfpkgm/v1/vnf_packages",
    operationId: "ListSolFunctionPackages",
  },
  {
    method: "POST",
    path: "/sol/nslcm/v1/ns_instances",
    operationId: "CreateSolNetworkInstance",
  },
  {
    method: "GET",
    path: "/sol/nslcm/v1/ns_instances",
    operationId: "ListSolNetworkInstances",
  },
  { method: "POST", path: "/sol/nsd/v1/ns_descriptors", operationId: "CreateSolNetworkPackage" },
  { method: "GET", path: "/sol/nsd/v1/ns_descriptors", operationId: "ListSolNetworkPackages" },
  {
    method: "DELETE",
    path: "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}",
    operationId: "DeleteSolFunctionPackage",
  },
  {
    method: "GET",
    path: "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}",
    operationId: "GetSolFunctionPackage",
  },
  {
    method: "PATCH",
    path: "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}",
    operationId: "UpdateSolFunctionPackage",
  },
  {
    method: "DELETE",
    path: "/sol/nslcm/v1/ns_instances/{nsInstanceId}",
    operationId: "DeleteSolNetworkInstance",
  },
  {
    method: "GET",
    path: "/sol/nslcm/v1/ns_instances/{nsInstanceId}",
    operationId: "GetSolNetworkInstance",
  },
  {
    method: "DELETE",
    path: "/sol/nsd/v1/ns_descriptors/{nsdInfoId}",
    operationId: "DeleteSolNetworkPackage",
  },
  {
    method: "GET",
    path: "/sol/nsd/v1/ns_descriptors/{nsdInfoId}",
    operationId: "GetSolNetworkPackage",
  },
  {
    method: "PATCH",
    path: "/sol/nsd/v1/ns_descriptors/{nsdInfoId}",
    operationId: "UpdateSolNetworkPackage",
  },
  {
    method: "GET",
    path: "/sol/vnflcm/v1/vnf_instances/{vnfInstanceId}",
    operationId: "GetSolFunctionInstance",
  },
  {
    method: "GET",
    path: "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}/package_content#Accept",
    operationId: "GetSolFunctionPackageContent",
  },
  {
    method: "GET",
    path: "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}/vnfd#Accept",
    operationId: "GetSolFunctionPackageDescriptor",
  },
  {
    method: "GET",
    path: "/sol/nslcm/v1/ns_lcm_op_occs/{nsLcmOpOccId}",
    operationId: "GetSolNetworkOperation",
  },
  {
    method: "GET",
    path: "/sol/nsd/v1/ns_descriptors/{nsdInfoId}/nsd_content#Accept",
    operationId: "GetSolNetworkPackageContent",
  },
  {
    method: "GET",
    path: "/sol/nsd/v1/ns_descriptors/{nsdInfoId}/nsd",
    operationId: "GetSolNetworkPackageDescriptor",
  },
  {
    method: "POST",
    path: "/sol/nslcm/v1/ns_instances/{nsInstanceId}/instantiate",
    operationId: "InstantiateSolNetworkInstance",
  },
  {
    method: "GET",
    path: "/sol/vnflcm/v1/vnf_instances",
    operationId: "ListSolFunctionInstances",
  },
  {
    method: "GET",
    path: "/sol/nslcm/v1/ns_lcm_op_occs",
    operationId: "ListSolNetworkOperations",
  },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  {
    method: "PUT",
    path: "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}/package_content",
    operationId: "PutSolFunctionPackageContent",
  },
  {
    method: "PUT",
    path: "/sol/nsd/v1/ns_descriptors/{nsdInfoId}/nsd_content",
    operationId: "PutSolNetworkPackageContent",
  },
  {
    method: "POST",
    path: "/sol/nslcm/v1/ns_instances/{nsInstanceId}/terminate",
    operationId: "TerminateSolNetworkInstance",
  },
  {
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    operationId: "UntagResource",
  },
  {
    method: "POST",
    path: "/sol/nslcm/v1/ns_instances/{nsInstanceId}/update",
    operationId: "UpdateSolNetworkInstance",
  },
  {
    method: "PUT",
    path: "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}/package_content/validate",
    operationId: "ValidateSolFunctionPackageContent",
  },
  {
    method: "PUT",
    path: "/sol/nsd/v1/ns_descriptors/{nsdInfoId}/nsd_content/validate",
    operationId: "ValidateSolNetworkPackageContent",
  },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

interface SendOptions {
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | readonly string[] | undefined>;
  headers?: Record<string, string>;
  body?: JsonObject;
  options?: RequestOptions;
  expectEmpty?: boolean;
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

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
 * Client for AWS Telco Network Builder.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff, origin
 * locking) live in one place so each endpoint method stays a thin typed wrapper.
 */
export class TnbClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: TnbClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://tnb.${region}.amazonaws.com`).replace(/\/+$/, "");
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
    const withoutFragment = path.split("#")[0] ?? path;
    return resolveSameOrigin(this.baseUrl, withoutFragment);
  }

  private async send<T>(
    operationId: string,
    method: string,
    pathTemplate: string,
    send: SendOptions = {}
  ): Promise<T> {
    const templatePath = pathTemplate.split("#")[0] ?? pathTemplate;
    const filled = fillPath(templatePath, send.pathParams ?? {});
    const path = appendQuery(filled, send.query ?? {});
    const url = resolveSameOrigin(this.baseUrl, path);
    const payload = send.body === undefined ? undefined : JSON.stringify(send.body);
    const external = send.options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(send.headers ?? {})) {
          headers.set(key, value);
        }
        for (const [key, value] of Object.entries(send.options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = {
          method,
          headers,
          signal: controller.signal,
        };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return (send.expectEmpty === true ? undefined : parsed) as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new TnbApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof TnbApiError) {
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

  /** Cancels a network operation. */
  cancelSolNetworkOperation(
    input: CancelSolNetworkOperationRequest,
    options?: RequestOptions
  ): Promise<void> {
    return this.send<void>(
      "CancelSolNetworkOperation",
      "POST",
      "/sol/nslcm/v1/ns_lcm_op_occs/{nsLcmOpOccId}/cancel",
      { pathParams: { nsLcmOpOccId: input.nsLcmOpOccId }, options, expectEmpty: true }
    );
  }

  /** Creates a function package container. */
  createSolFunctionPackage(
    input: CreateSolFunctionPackageRequest = {},
    options?: RequestOptions
  ): Promise<FunctionPackage> {
    return this.send<FunctionPackage>("CreateSolFunctionPackage", "POST", "/sol/vnfpkgm/v1/vnf_packages", {
      body: { tags: input.tags },
      options,
    });
  }

  /** Lists information about function packages. */
  listSolFunctionPackages(
    input: ListSolFunctionPackagesRequest = {},
    options?: RequestOptions
  ): Promise<{ functionPackages: FunctionPackage[]; nextToken?: string }> {
    return this.send(
      "ListSolFunctionPackages",
      "GET",
      "/sol/vnfpkgm/v1/vnf_packages",
      { query: { ...input }, options }
    );
  }

  /** Creates a network instance. */
  createSolNetworkInstance(
    input: CreateSolNetworkInstanceRequest,
    options?: RequestOptions
  ): Promise<NetworkInstance> {
    return this.send<NetworkInstance>("CreateSolNetworkInstance", "POST", "/sol/nslcm/v1/ns_instances", {
      body: {
        nsName: input.nsName,
        nsdInfoId: input.nsdInfoId,
        nsDescription: input.nsDescription,
        tags: input.tags,
      },
      options,
    });
  }

  /** Lists your network instances. */
  listSolNetworkInstances(
    input: ListSolNetworkInstancesRequest = {},
    options?: RequestOptions
  ): Promise<{ networkInstances: NetworkInstance[]; nextToken?: string }> {
    return this.send("ListSolNetworkInstances", "GET", "/sol/nslcm/v1/ns_instances", {
      query: { ...input },
      options,
    });
  }

  /** Creates a network package container. */
  createSolNetworkPackage(
    input: CreateSolNetworkPackageRequest = {},
    options?: RequestOptions
  ): Promise<NetworkPackage> {
    return this.send<NetworkPackage>("CreateSolNetworkPackage", "POST", "/sol/nsd/v1/ns_descriptors", {
      body: { tags: input.tags },
      options,
    });
  }

  /** Lists network packages. */
  listSolNetworkPackages(
    input: ListSolNetworkPackagesRequest = {},
    options?: RequestOptions
  ): Promise<{ networkPackages: NetworkPackage[]; nextToken?: string }> {
    return this.send("ListSolNetworkPackages", "GET", "/sol/nsd/v1/ns_descriptors", {
      query: { ...input },
      options,
    });
  }

  /** Deletes a function package. */
  deleteSolFunctionPackage(
    input: FunctionPackageIdRequest,
    options?: RequestOptions
  ): Promise<void> {
    return this.send<void>("DeleteSolFunctionPackage", "DELETE", "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}", {
      pathParams: { vnfPkgId: input.vnfPkgId },
      options,
      expectEmpty: true,
    });
  }

  /** Gets the details of an individual function package. */
  getSolFunctionPackage(
    input: FunctionPackageIdRequest,
    options?: RequestOptions
  ): Promise<FunctionPackage> {
    return this.send<FunctionPackage>("GetSolFunctionPackage", "GET", "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}", {
      pathParams: { vnfPkgId: input.vnfPkgId },
      options,
    });
  }

  /** Updates the operational state of a function package. */
  updateSolFunctionPackage(
    input: UpdateSolFunctionPackageRequest,
    options?: RequestOptions
  ): Promise<{ operationalState: OperationalState }> {
    return this.send(
      "UpdateSolFunctionPackage",
      "PATCH",
      "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}",
      {
        pathParams: { vnfPkgId: input.vnfPkgId },
        body: { operationalState: input.operationalState },
        options,
      }
    );
  }

  /** Deletes a network instance. */
  deleteSolNetworkInstance(input: NetworkInstanceIdRequest, options?: RequestOptions): Promise<void> {
    return this.send<void>("DeleteSolNetworkInstance", "DELETE", "/sol/nslcm/v1/ns_instances/{nsInstanceId}", {
      pathParams: { nsInstanceId: input.nsInstanceId },
      options,
      expectEmpty: true,
    });
  }

  /** Gets the details of a network instance. */
  getSolNetworkInstance(
    input: NetworkInstanceIdRequest,
    options?: RequestOptions
  ): Promise<NetworkInstance> {
    return this.send<NetworkInstance>("GetSolNetworkInstance", "GET", "/sol/nslcm/v1/ns_instances/{nsInstanceId}", {
      pathParams: { nsInstanceId: input.nsInstanceId },
      options,
    });
  }

  /** Deletes a network package. */
  deleteSolNetworkPackage(input: NetworkPackageIdRequest, options?: RequestOptions): Promise<void> {
    return this.send<void>("DeleteSolNetworkPackage", "DELETE", "/sol/nsd/v1/ns_descriptors/{nsdInfoId}", {
      pathParams: { nsdInfoId: input.nsdInfoId },
      options,
      expectEmpty: true,
    });
  }

  /** Gets the details of a network package. */
  getSolNetworkPackage(
    input: NetworkPackageIdRequest,
    options?: RequestOptions
  ): Promise<NetworkPackage> {
    return this.send<NetworkPackage>("GetSolNetworkPackage", "GET", "/sol/nsd/v1/ns_descriptors/{nsdInfoId}", {
      pathParams: { nsdInfoId: input.nsdInfoId },
      options,
    });
  }

  /** Updates the operational state of a network package. */
  updateSolNetworkPackage(
    input: UpdateSolNetworkPackageRequest,
    options?: RequestOptions
  ): Promise<{ nsdOperationalState: OperationalState }> {
    return this.send(
      "UpdateSolNetworkPackage",
      "PATCH",
      "/sol/nsd/v1/ns_descriptors/{nsdInfoId}",
      {
        pathParams: { nsdInfoId: input.nsdInfoId },
        body: { nsdOperationalState: input.nsdOperationalState },
        options,
      }
    );
  }

  /** Gets the details of a network function instance. */
  getSolFunctionInstance(
    input: GetSolFunctionInstanceRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("GetSolFunctionInstance", "GET", "/sol/vnflcm/v1/vnf_instances/{vnfInstanceId}", {
      pathParams: { vnfInstanceId: input.vnfInstanceId },
      options,
    });
  }

  /** Gets the contents of a function package. */
  getSolFunctionPackageContent(
    input: GetSolFunctionPackageContentRequest,
    options?: RequestOptions
  ): Promise<{ packageContent?: string }> {
    return this.send(
      "GetSolFunctionPackageContent",
      "GET",
      "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}/package_content#Accept",
      {
        pathParams: { vnfPkgId: input.vnfPkgId },
        headers: { Accept: input.Accept },
        options,
      }
    );
  }

  /** Gets a function package descriptor in a function package. */
  getSolFunctionPackageDescriptor(
    input: GetSolFunctionPackageDescriptorRequest,
    options?: RequestOptions
  ): Promise<{ vnfd?: string }> {
    return this.send(
      "GetSolFunctionPackageDescriptor",
      "GET",
      "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}/vnfd#Accept",
      {
        pathParams: { vnfPkgId: input.vnfPkgId },
        headers: { Accept: input.Accept },
        options,
      }
    );
  }

  /** Gets the details of a network operation. */
  getSolNetworkOperation(
    input: GetSolNetworkOperationRequest,
    options?: RequestOptions
  ): Promise<NetworkOperation> {
    return this.send<NetworkOperation>(
      "GetSolNetworkOperation",
      "GET",
      "/sol/nslcm/v1/ns_lcm_op_occs/{nsLcmOpOccId}",
      { pathParams: { nsLcmOpOccId: input.nsLcmOpOccId }, options }
    );
  }

  /** Gets the contents of a network package. */
  getSolNetworkPackageContent(
    input: GetSolNetworkPackageContentRequest,
    options?: RequestOptions
  ): Promise<{ nsdContent?: string }> {
    return this.send(
      "GetSolNetworkPackageContent",
      "GET",
      "/sol/nsd/v1/ns_descriptors/{nsdInfoId}/nsd_content#Accept",
      {
        pathParams: { nsdInfoId: input.nsdInfoId },
        headers: { Accept: input.Accept },
        options,
      }
    );
  }

  /** Gets the content of the network service descriptor. */
  getSolNetworkPackageDescriptor(
    input: GetSolNetworkPackageDescriptorRequest,
    options?: RequestOptions
  ): Promise<{ nsd?: string }> {
    return this.send("GetSolNetworkPackageDescriptor", "GET", "/sol/nsd/v1/ns_descriptors/{nsdInfoId}/nsd", {
      pathParams: { nsdInfoId: input.nsdInfoId },
      options,
    });
  }

  /** Instantiates a network instance. */
  instantiateSolNetworkInstance(
    input: InstantiateSolNetworkInstanceRequest,
    options?: RequestOptions
  ): Promise<NetworkOperationReference> {
    return this.send(
      "InstantiateSolNetworkInstance",
      "POST",
      "/sol/nslcm/v1/ns_instances/{nsInstanceId}/instantiate",
      {
        pathParams: { nsInstanceId: input.nsInstanceId },
        query: { dry_run: input.dry_run },
        body: { additionalParamsForNs: input.additionalParamsForNs, tags: input.tags },
        options,
      }
    );
  }

  /** Lists network function instances. */
  listSolFunctionInstances(
    input: ListSolFunctionInstancesRequest = {},
    options?: RequestOptions
  ): Promise<{ functionInstances: JsonObject[]; nextToken?: string }> {
    return this.send("ListSolFunctionInstances", "GET", "/sol/vnflcm/v1/vnf_instances", {
      query: { ...input },
      options,
    });
  }

  /** Lists details for a network operation. */
  listSolNetworkOperations(
    input: ListSolNetworkOperationsRequest = {},
    options?: RequestOptions
  ): Promise<{ networkOperations: NetworkOperation[]; nextToken?: string }> {
    return this.send("ListSolNetworkOperations", "GET", "/sol/nslcm/v1/ns_lcm_op_occs", {
      query: { ...input },
      options,
    });
  }

  /** Lists tags for an AWS TNB resource. */
  listTagsForResource(input: ResourceArnRequest, options?: RequestOptions): Promise<{ tags: TagMap }> {
    return this.send("ListTagsForResource", "GET", "/tags/{resourceArn}", {
      pathParams: { resourceArn: input.resourceArn },
      options,
    });
  }

  /** Tags an AWS TNB resource. */
  tagResource(input: TagResourceRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.send("TagResource", "POST", "/tags/{resourceArn}", {
      pathParams: { resourceArn: input.resourceArn },
      body: { tags: input.tags },
      options,
    });
  }

  /** Uploads the contents of a function package. */
  putSolFunctionPackageContent(
    input: PutSolFunctionPackageContentRequest,
    options?: RequestOptions
  ): Promise<PackageContentResult> {
    return this.send(
      "PutSolFunctionPackageContent",
      "PUT",
      "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}/package_content",
      {
        pathParams: { vnfPkgId: input.vnfPkgId },
        headers: { "Content-Type": input.contentType ?? "application/zip" },
        body: { file: input.file },
        options,
      }
    );
  }

  /** Uploads the contents of a network package. */
  putSolNetworkPackageContent(
    input: PutSolNetworkPackageContentRequest,
    options?: RequestOptions
  ): Promise<PackageContentResult> {
    return this.send(
      "PutSolNetworkPackageContent",
      "PUT",
      "/sol/nsd/v1/ns_descriptors/{nsdInfoId}/nsd_content",
      {
        pathParams: { nsdInfoId: input.nsdInfoId },
        headers: { "Content-Type": input.contentType ?? "application/zip" },
        body: { file: input.file },
        options,
      }
    );
  }

  /** Terminates a network instance. */
  terminateSolNetworkInstance(
    input: TerminateSolNetworkInstanceRequest,
    options?: RequestOptions
  ): Promise<NetworkOperationReference> {
    return this.send(
      "TerminateSolNetworkInstance",
      "POST",
      "/sol/nslcm/v1/ns_instances/{nsInstanceId}/terminate",
      {
        pathParams: { nsInstanceId: input.nsInstanceId },
        body: { tags: input.tags },
        options,
      }
    );
  }

  /** Untags an AWS TNB resource. */
  untagResource(input: UntagResourceRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.send("UntagResource", "DELETE", "/tags/{resourceArn}#tagKeys", {
      pathParams: { resourceArn: input.resourceArn },
      query: { tagKeys: input.tagKeys },
      options,
    });
  }

  /** Updates a network instance. */
  updateSolNetworkInstance(
    input: UpdateSolNetworkInstanceRequest,
    options?: RequestOptions
  ): Promise<NetworkOperationReference> {
    return this.send(
      "UpdateSolNetworkInstance",
      "POST",
      "/sol/nslcm/v1/ns_instances/{nsInstanceId}/update",
      {
        pathParams: { nsInstanceId: input.nsInstanceId },
        body: {
          updateType: input.updateType,
          modifyVnfInfoData: input.modifyVnfInfoData,
          tags: input.tags,
        },
        options,
      }
    );
  }

  /** Validates function package content. */
  validateSolFunctionPackageContent(
    input: ValidateSolFunctionPackageContentRequest,
    options?: RequestOptions
  ): Promise<PackageContentResult> {
    return this.send(
      "ValidateSolFunctionPackageContent",
      "PUT",
      "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}/package_content/validate",
      {
        pathParams: { vnfPkgId: input.vnfPkgId },
        headers: { "Content-Type": input.contentType ?? "application/zip" },
        body: { file: input.file },
        options,
      }
    );
  }

  /** Validates network package content. */
  validateSolNetworkPackageContent(
    input: ValidateSolNetworkPackageContentRequest,
    options?: RequestOptions
  ): Promise<PackageContentResult> {
    return this.send(
      "ValidateSolNetworkPackageContent",
      "PUT",
      "/sol/nsd/v1/ns_descriptors/{nsdInfoId}/nsd_content/validate",
      {
        pathParams: { nsdInfoId: input.nsdInfoId },
        headers: { "Content-Type": input.contentType ?? "application/zip" },
        body: { file: input.file },
        options,
      }
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: TnbClientConfig = {}): TnbClient {
  return new TnbClient(config);
}
