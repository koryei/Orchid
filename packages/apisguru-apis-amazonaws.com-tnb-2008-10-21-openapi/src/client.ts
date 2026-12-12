/**
 * Zero-dependency TypeScript SDK for AWS Telco Network Builder (2008-10-21).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation of the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-tnb-2008-10-21-openapi.json` is
 * exposed as a typed method and listed in {@link SDK_ENDPOINTS}.
 */
import { appendQuery, fillPath, resolveSameOrigin } from "./url";
import { SingleFlight, assertSafeHeader, assertSafeJson, sanitizeHeaders } from "./safety";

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
  /** Bearer token sent as the Authorization header when present. */
  accessToken?: string;
  /** Called at most once per burst of 401 responses to obtain a fresh token. */
  refreshToken?: () => Promise<string>;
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

interface RetryState {
  attempt: number;
  maxRetries: number;
  timeoutMs: number;
  external: AbortSignal | undefined;
  fetchImpl: typeof globalThis.fetch;
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const REDACTED = "[redacted]";

/**
 * Removes credentials from text before it can reach an error message.
 * Bearer tokens, AWS key ids and long opaque tokens are masked.
 */
export function redactToken(text: string): string {
  return text
    .replace(/\b(Bearer|Basic|Token)\s+[A-Za-z0-9._~+/=-]{4,}/gi, (_m, scheme: string) => `${scheme} ${REDACTED}`)
    .replace(/\bAKIA[0-9A-Z]{12,}\b/g, REDACTED)
    .replace(/\b(?:aws_secret_access_key|secretAccessKey|sessionToken|password)\s*[=:]\s*\S+/gi, (m) =>
      m.replace(/[=:]\s*\S+$/, `=${REDACTED}`)
    )
    .replace(/\b[A-Za-z0-9+/_-]{40,}={0,2}\b/g, REDACTED);
}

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

function describeError(error: unknown, operationId: string): string {
  const detail = error instanceof Error ? error.message : String(error);
  return redactToken(`${operationId} request failed: ${detail}`);
}

/**
 * Client for AWS Telco Network Builder.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff, origin
 * locking, header hygiene, payload limits and token refresh) live in one place
 * so each endpoint method stays a thin typed wrapper.
 */
export class TnbClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly maxPayloadBytes: number;
  private readonly refresh: (() => Promise<string>) | undefined;
  private readonly refresher = new SingleFlight<string>();
  private accessToken: string | undefined;

  constructor(config: TnbClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://tnb.${region}.amazonaws.com`).replace(/\/+$/, "");
    const baseHeaders: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
    };
    for (const [name, value] of sanitizeHeaders(config.headers)) {
      baseHeaders[name] = value;
    }
    this.defaultHeaders = baseHeaders;
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.maxPayloadBytes = config.maxPayloadBytes ?? 8_000_000;
    this.refresh = config.refreshToken;
    if (config.accessToken !== undefined) {
      assertSafeHeader("Authorization", `Bearer ${config.accessToken}`);
      this.accessToken = config.accessToken;
    }
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    const withoutFragment = path.split("#")[0] ?? path;
    return resolveSameOrigin(this.baseUrl, withoutFragment);
  }

  /** The current bearer token, if one was configured or refreshed. */
  get token(): string | undefined {
    return this.accessToken;
  }

  private buildHeaders(send: SendOptions): Headers {
    const headers = new Headers();
    for (const [name, value] of Object.entries(this.defaultHeaders)) {
      headers.set(name, value);
    }
    for (const [name, value] of sanitizeHeaders(send.headers)) {
      headers.set(name, value);
    }
    for (const [name, value] of sanitizeHeaders(send.options?.headers)) {
      headers.set(name, value);
    }
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${this.accessToken}`);
    }
    return headers;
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
    if (send.body !== undefined) {
      assertSafeJson(send.body, `${operationId} body`);
    }
    const payload = send.body === undefined ? undefined : JSON.stringify(send.body);
    if (payload !== undefined && payload.length > this.maxPayloadBytes) {
      throw new Error(`Refusing oversized request body for ${operationId}`);
    }
    const external = send.options?.signal ?? this.signal;
    const state: RetryState = {
      attempt: 0,
      maxRetries: this.maxRetries,
      timeoutMs: this.timeoutMs,
      external,
      fetchImpl: this.fetchImpl,
    };
    let lastError: unknown;
    let refreshed = false;

    while (state.attempt <= state.maxRetries) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), state.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const init: RequestInit = {
          method,
          headers: this.buildHeaders(send),
          signal: controller.signal,
        };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await state.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return (send.expectEmpty === true ? undefined : parsed) as T;
        }
        if (response.status === 401 && this.refresh !== undefined && !refreshed) {
          refreshed = true;
          const refresh = this.refresh;
          this.accessToken = await this.refresher.run(() => refresh());
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && state.attempt < state.maxRetries) {
          await sleep(backoffMs(state.attempt, 50, response.headers.get("Retry-After")));
          state.attempt += 1;
          continue;
        }
        throw new TnbApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof TnbApiError) {
          throw error;
        }
        if (state.attempt < state.maxRetries) {
          await sleep(backoffMs(state.attempt, 50, null));
          state.attempt += 1;
          continue;
        }
        throw new Error(describeError(error, operationId));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw new Error(describeError(lastError, operationId));
  }

  /** POST /sol/nslcm/v1/ns_lcm_op_occs/{nsLcmOpOccId}/cancel */
  cancelSolNetworkOperation(
    input: CancelSolNetworkOperationRequest
  ): Promise<NetworkOperationReference> {
    return this.send("CancelSolNetworkOperation", "POST", "/sol/nslcm/v1/ns_lcm_op_occs/{nsLcmOpOccId}/cancel", {
      pathParams: { nsLcmOpOccId: input.nsLcmOpOccId },
    });
  }

  /** POST /sol/vnfpkgm/v1/vnf_packages */
  createSolFunctionPackage(
    input: CreateSolFunctionPackageRequest = {}
  ): Promise<FunctionPackage> {
    return this.send("CreateSolFunctionPackage", "POST", "/sol/vnfpkgm/v1/vnf_packages", {
      body: input.tags === undefined ? {} : { tags: input.tags },
    });
  }

  /** GET /sol/vnfpkgm/v1/vnf_packages */
  listSolFunctionPackages(
    query: ListSolFunctionPackagesRequest = {}
  ): Promise<FunctionPackagePage> {
    return this.send("ListSolFunctionPackages", "GET", "/sol/vnfpkgm/v1/vnf_packages", {
      query: paginationQuery(query),
    });
  }

  /** POST /sol/nslcm/v1/ns_instances */
  createSolNetworkInstance(input: CreateSolNetworkInstanceRequest): Promise<NetworkInstance> {
    return this.send("CreateSolNetworkInstance", "POST", "/sol/nslcm/v1/ns_instances", {
      body: {
        nsName: input.nsName,
        nsdInfoId: input.nsdInfoId,
        nsDescription: input.nsDescription,
        tags: input.tags,
      },
    });
  }

  /** GET /sol/nslcm/v1/ns_instances */
  listSolNetworkInstances(
    query: ListSolNetworkInstancesRequest = {}
  ): Promise<NetworkInstancePage> {
    return this.send("ListSolNetworkInstances", "GET", "/sol/nslcm/v1/ns_instances", {
      query: paginationQuery(query),
    });
  }

  /** POST /sol/nsd/v1/ns_descriptors */
  createSolNetworkPackage(input: CreateSolNetworkPackageRequest = {}): Promise<NetworkPackage> {
    return this.send("CreateSolNetworkPackage", "POST", "/sol/nsd/v1/ns_descriptors", {
      body: input.tags === undefined ? {} : { tags: input.tags },
    });
  }

  /** GET /sol/nsd/v1/ns_descriptors */
  listSolNetworkPackages(
    query: ListSolNetworkPackagesRequest = {}
  ): Promise<NetworkPackagePage> {
    return this.send("ListSolNetworkPackages", "GET", "/sol/nsd/v1/ns_descriptors", {
      query: paginationQuery(query),
    });
  }

  /** DELETE /sol/vnfpkgm/v1/vnf_packages/{vnfPkgId} */
  deleteSolFunctionPackage(input: FunctionPackageIdRequest): Promise<void> {
    return this.send("DeleteSolFunctionPackage", "DELETE", "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}", {
      pathParams: { vnfPkgId: input.vnfPkgId },
      expectEmpty: true,
    });
  }

  /** GET /sol/vnfpkgm/v1/vnf_packages/{vnfPkgId} */
  getSolFunctionPackage(input: FunctionPackageIdRequest): Promise<FunctionPackage> {
    return this.send("GetSolFunctionPackage", "GET", "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}", {
      pathParams: { vnfPkgId: input.vnfPkgId },
    });
  }

  /** PATCH /sol/vnfpkgm/v1/vnf_packages/{vnfPkgId} */
  updateSolFunctionPackage(input: UpdateSolFunctionPackageRequest): Promise<FunctionPackage> {
    return this.send("UpdateSolFunctionPackage", "PATCH", "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}", {
      pathParams: { vnfPkgId: input.vnfPkgId },
      body: { operationalState: input.operationalState },
    });
  }

  /** DELETE /sol/nslcm/v1/ns_instances/{nsInstanceId} */
  deleteSolNetworkInstance(input: NetworkInstanceIdRequest): Promise<void> {
    return this.send("DeleteSolNetworkInstance", "DELETE", "/sol/nslcm/v1/ns_instances/{nsInstanceId}", {
      pathParams: { nsInstanceId: input.nsInstanceId },
      expectEmpty: true,
    });
  }

  /** GET /sol/nslcm/v1/ns_instances/{nsInstanceId} */
  getSolNetworkInstance(input: NetworkInstanceIdRequest): Promise<NetworkInstance> {
    return this.send("GetSolNetworkInstance", "GET", "/sol/nslcm/v1/ns_instances/{nsInstanceId}", {
      pathParams: { nsInstanceId: input.nsInstanceId },
    });
  }

  /** DELETE /sol/nsd/v1/ns_descriptors/{nsdInfoId} */
  deleteSolNetworkPackage(input: NetworkPackageIdRequest): Promise<void> {
    return this.send("DeleteSolNetworkPackage", "DELETE", "/sol/nsd/v1/ns_descriptors/{nsdInfoId}", {
      pathParams: { nsdInfoId: input.nsdInfoId },
      expectEmpty: true,
    });
  }

  /** GET /sol/nsd/v1/ns_descriptors/{nsdInfoId} */
  getSolNetworkPackage(input: NetworkPackageIdRequest): Promise<NetworkPackage> {
    return this.send("GetSolNetworkPackage", "GET", "/sol/nsd/v1/ns_descriptors/{nsdInfoId}", {
      pathParams: { nsdInfoId: input.nsdInfoId },
    });
  }

  /** PATCH /sol/nsd/v1/ns_descriptors/{nsdInfoId} */
  updateSolNetworkPackage(input: UpdateSolNetworkPackageRequest): Promise<NetworkPackage> {
    return this.send("UpdateSolNetworkPackage", "PATCH", "/sol/nsd/v1/ns_descriptors/{nsdInfoId}", {
      pathParams: { nsdInfoId: input.nsdInfoId },
      body: { nsdOperationalState: input.nsdOperationalState },
    });
  }

  /** GET /sol/vnflcm/v1/vnf_instances/{vnfInstanceId} */
  getSolFunctionInstance(input: GetSolFunctionInstanceRequest): Promise<JsonObject> {
    return this.send("GetSolFunctionInstance", "GET", "/sol/vnflcm/v1/vnf_instances/{vnfInstanceId}", {
      pathParams: { vnfInstanceId: input.vnfInstanceId },
    });
  }

  /** GET /sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}/package_content */
  getSolFunctionPackageContent(
    input: GetSolFunctionPackageContentRequest
  ): Promise<PackageContent> {
    return this.send(
      "GetSolFunctionPackageContent",
      "GET",
      "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}/package_content#Accept",
      { pathParams: { vnfPkgId: input.vnfPkgId }, headers: { Accept: input.Accept } }
    );
  }

  /** GET /sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}/vnfd */
  getSolFunctionPackageDescriptor(
    input: GetSolFunctionPackageDescriptorRequest
  ): Promise<PackageContent> {
    return this.send(
      "GetSolFunctionPackageDescriptor",
      "GET",
      "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}/vnfd#Accept",
      { pathParams: { vnfPkgId: input.vnfPkgId }, headers: { Accept: input.Accept } }
    );
  }

  /** GET /sol/nslcm/v1/ns_lcm_op_occs/{nsLcmOpOccId} */
  getSolNetworkOperation(input: GetSolNetworkOperationRequest): Promise<NetworkOperation> {
    return this.send("GetSolNetworkOperation", "GET", "/sol/nslcm/v1/ns_lcm_op_occs/{nsLcmOpOccId}", {
      pathParams: { nsLcmOpOccId: input.nsLcmOpOccId },
    });
  }

  /** GET /sol/nsd/v1/ns_descriptors/{nsdInfoId}/nsd_content */
  getSolNetworkPackageContent(
    input: GetSolNetworkPackageContentRequest
  ): Promise<PackageContent> {
    return this.send(
      "GetSolNetworkPackageContent",
      "GET",
      "/sol/nsd/v1/ns_descriptors/{nsdInfoId}/nsd_content#Accept",
      { pathParams: { nsdInfoId: input.nsdInfoId }, headers: { Accept: input.Accept } }
    );
  }

  /** GET /sol/nsd/v1/ns_descriptors/{nsdInfoId}/nsd */
  getSolNetworkPackageDescriptor(
    input: GetSolNetworkPackageDescriptorRequest
  ): Promise<PackageContent> {
    return this.send("GetSolNetworkPackageDescriptor", "GET", "/sol/nsd/v1/ns_descriptors/{nsdInfoId}/nsd", {
      pathParams: { nsdInfoId: input.nsdInfoId },
    });
  }

  /** POST /sol/nslcm/v1/ns_instances/{nsInstanceId}/instantiate */
  instantiateSolNetworkInstance(
    input: InstantiateSolNetworkInstanceRequest
  ): Promise<NetworkOperationReference> {
    return this.send(
      "InstantiateSolNetworkInstance",
      "POST",
      "/sol/nslcm/v1/ns_instances/{nsInstanceId}/instantiate",
      {
        pathParams: { nsInstanceId: input.nsInstanceId },
        query: { dry_run: input.dry_run },
        body: {
          additionalParamsForNs: input.additionalParamsForNs,
          tags: input.tags,
        },
      }
    );
  }

  /** GET /sol/vnflcm/v1/vnf_instances */
  listSolFunctionInstances(
    query: ListSolFunctionInstancesRequest = {}
  ): Promise<JsonObject> {
    return this.send("ListSolFunctionInstances", "GET", "/sol/vnflcm/v1/vnf_instances", {
      query: paginationQuery(query),
    });
  }

  /** GET /sol/nslcm/v1/ns_lcm_op_occs */
  listSolNetworkOperations(
    query: ListSolNetworkOperationsRequest = {}
  ): Promise<NetworkOperationPage> {
    return this.send("ListSolNetworkOperations", "GET", "/sol/nslcm/v1/ns_lcm_op_occs", {
      query: paginationQuery(query),
    });
  }

  /** GET /tags/{resourceArn} */
  listTagsForResource(input: ResourceArnRequest): Promise<TagList> {
    return this.send("ListTagsForResource", "GET", "/tags/{resourceArn}", {
      pathParams: { resourceArn: input.resourceArn },
    });
  }

  /** POST /tags/{resourceArn} */
  tagResource(input: TagResourceRequest): Promise<TagList> {
    return this.send("TagResource", "POST", "/tags/{resourceArn}", {
      pathParams: { resourceArn: input.resourceArn },
      body: { tags: input.tags },
    });
  }

  /** PUT /sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}/package_content */
  putSolFunctionPackageContent(
    input: PutSolFunctionPackageContentRequest
  ): Promise<PackageContentResult> {
    return this.send("PutSolFunctionPackageContent", "PUT", "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}/package_content", {
      pathParams: { vnfPkgId: input.vnfPkgId },
      headers: { "Content-Type": input.contentType ?? "application/zip" },
      body: { file: input.file },
    });
  }

  /** PUT /sol/nsd/v1/ns_descriptors/{nsdInfoId}/nsd_content */
  putSolNetworkPackageContent(
    input: PutSolNetworkPackageContentRequest
  ): Promise<PackageContentResult> {
    return this.send("PutSolNetworkPackageContent", "PUT", "/sol/nsd/v1/ns_descriptors/{nsdInfoId}/nsd_content", {
      pathParams: { nsdInfoId: input.nsdInfoId },
      headers: { "Content-Type": input.contentType ?? "application/zip" },
      body: { file: input.file },
    });
  }

  /** POST /sol/nslcm/v1/ns_instances/{nsInstanceId}/terminate */
  terminateSolNetworkInstance(
    input: TerminateSolNetworkInstanceRequest
  ): Promise<NetworkOperationReference> {
    return this.send(
      "TerminateSolNetworkInstance",
      "POST",
      "/sol/nslcm/v1/ns_instances/{nsInstanceId}/terminate",
      { pathParams: { nsInstanceId: input.nsInstanceId }, body: { tags: input.tags } }
    );
  }

  /** DELETE /tags/{resourceArn} */
  untagResource(input: UntagResourceRequest): Promise<void> {
    return this.send("UntagResource", "DELETE", "/tags/{resourceArn}#tagKeys", {
      pathParams: { resourceArn: input.resourceArn },
      query: { tagKeys: input.tagKeys },
      expectEmpty: true,
    });
  }

  /** POST /sol/nslcm/v1/ns_instances/{nsInstanceId}/update */
  updateSolNetworkInstance(
    input: UpdateSolNetworkInstanceRequest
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
      }
    );
  }

  /** PUT /sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}/package_content/validate */
  validateSolFunctionPackageContent(
    input: ValidateSolFunctionPackageContentRequest
  ): Promise<PackageContentResult> {
    return this.send(
      "ValidateSolFunctionPackageContent",
      "PUT",
      "/sol/vnfpkgm/v1/vnf_packages/{vnfPkgId}/package_content/validate",
      {
        pathParams: { vnfPkgId: input.vnfPkgId },
        headers: { "Content-Type": input.contentType ?? "application/zip" },
        body: { file: input.file },
      }
    );
  }

  /** PUT /sol/nsd/v1/ns_descriptors/{nsdInfoId}/nsd_content/validate */
  validateSolNetworkPackageContent(
    input: ValidateSolNetworkPackageContentRequest
  ): Promise<PackageContentResult> {
    return this.send(
      "ValidateSolNetworkPackageContent",
      "PUT",
      "/sol/nsd/v1/ns_descriptors/{nsdInfoId}/nsd_content/validate",
      {
        pathParams: { nsdInfoId: input.nsdInfoId },
        headers: { "Content-Type": input.contentType ?? "application/zip" },
        body: { file: input.file },
      }
    );
  }
}

/** Creates a client with the documented defaults. */
export function createClient(config: TnbClientConfig = {}): TnbClient {
  return new TnbClient(config);
}

/** Keeps only the pagination parameters that were supplied. */
function paginationQuery(
  query: PaginationQuery
): Record<string, string | number | boolean | readonly string[] | undefined> {
  return {
    max_results: query.max_results,
    nextpage_opaque_marker: query.nextpage_opaque_marker,
    maxResults: query.maxResults,
    nextToken: query.nextToken,
  };
}

/** Raw package or descriptor body returned by the content endpoints. */
export interface PackageContent extends JsonObject {
  packageContent?: string;
  vnfdContent?: string;
  nsdContent?: string;
}

/** One page of function packages. */
export interface FunctionPackagePage extends JsonObject {
  functionPackages?: FunctionPackage[];
  nextToken?: string;
}

/** One page of network packages. */
export interface NetworkPackagePage extends JsonObject {
  networkPackages?: NetworkPackage[];
  nextToken?: string;
}

/** One page of network instances. */
export interface NetworkInstancePage extends JsonObject {
  networkInstances?: NetworkInstance[];
  nextToken?: string;
}

/** One page of network operations. */
export interface NetworkOperationPage extends JsonObject {
  networkOperations?: NetworkOperation[];
  nextToken?: string;
}

/** Tag list returned by the tag endpoints. */
export interface TagList extends JsonObject {
  tags?: TagMap;
}

/** Tunable transport limits accepted by {@link TnbClient}. */
export interface TnbClientConfig {
  /** Largest request body, in bytes, the client will send. */
  maxPayloadBytes?: number;
}
