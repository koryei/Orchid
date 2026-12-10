/**
 * Zero-dependency TypeScript SDK for the AWS Service Quotas API (2019-06-24).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose path selects the
 * operation through the `X-Amz-Target` header, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-service-quotas-2019-06-24-openapi.json`.
 */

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

/** Configuration for {@link ServiceQuotasClient}. */
export interface ServiceQuotasClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ServiceQuotasApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ServiceQuotasApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://servicequotas.${DEFAULT_REGION}.amazonaws.com`;
export const TARGET_PREFIX = "ServiceQuotasV20190624";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Builds the JSON-protocol path for an operation. */
export function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;
}

/** Service identifier, for example `ec2`. */
export type ServiceCode = string;
/** Quota identifier, for example `L-1216C47A`. */
export type QuotaCode = string;
/** AWS region code such as `us-east-1`. */
export type AwsRegion = string;
/** Numeric quota value. */
export type QuotaValue = number;
/** Opaque pagination token. */
export type NextToken = string;
/** Page size between 1 and 100. */
export type MaxResults = number;
/** ARN of an applied quota. */
export type AmazonResourceName = string;
/** Identifier of a quota increase request. */
export type RequestId = string;
/** Lifecycle state of a quota increase request. */
export type RequestStatus = "PENDING" | "CASE_OPENED" | "APPROVED" | "DENIED" | "CASE_CLOSED";
/** Association state of the quota request template. */
export type ServiceQuotaTemplateAssociationStatus = "ASSOCIATED" | "DISASSOCIATED";
/** Machine readable reason for a failed quota lookup. */
export type ErrorCode =
  | "DEPENDENCY_ACCESS_DENIED_ERROR"
  | "DEPENDENCY_THROTTLING_ERROR"
  | "DEPENDENCY_SERVICE_ERROR"
  | "SERVICE_QUOTA_NOT_AVAILABLE_ERROR";
/** Time unit of a quota period. */
export type PeriodUnit =
  | "MICROSECOND"
  | "MILLISECOND"
  | "SECOND"
  | "MINUTE"
  | "HOUR"
  | "DAY"
  | "WEEK";

/** CloudWatch metric that reflects quota usage. */
export interface MetricInfo {
  MetricNamespace?: string;
  MetricName?: string;
  MetricDimensions?: Record<string, string>;
  MetricStatisticRecommendation?: string;
}

/** Period of time a quota is measured over. */
export interface QuotaPeriod {
  PeriodValue?: number;
  PeriodUnit?: PeriodUnit;
}

/** Error code and message explaining a failed quota lookup. */
export interface ErrorReason {
  ErrorCode?: ErrorCode;
  ErrorMessage?: string;
}

/** Information about a quota. */
export interface ServiceQuota {
  ServiceCode?: ServiceCode;
  ServiceName?: string;
  QuotaArn?: string;
  QuotaCode?: QuotaCode;
  QuotaName?: string;
  Value?: QuotaValue;
  Unit?: string;
  Adjustable?: boolean;
  GlobalQuota?: boolean;
  UsageMetric?: MetricInfo;
  Period?: QuotaPeriod;
  ErrorReason?: ErrorReason;
}

/** Information about a quota increase request. */
export interface RequestedServiceQuotaChange {
  Id?: RequestId;
  CaseId?: string;
  ServiceCode?: ServiceCode;
  ServiceName?: string;
  QuotaCode?: QuotaCode;
  QuotaName?: string;
  DesiredValue?: QuotaValue;
  Status?: RequestStatus;
  Created?: string;
  LastUpdated?: string;
  Requester?: string;
  QuotaArn?: string;
  GlobalQuota?: boolean;
  Unit?: string;
}

/** Information about a quota increase request stored in a template. */
export interface ServiceQuotaIncreaseRequestInTemplate {
  ServiceCode?: ServiceCode;
  ServiceName?: string;
  QuotaCode?: QuotaCode;
  QuotaName?: string;
  DesiredValue?: QuotaValue;
  AwsRegion?: AwsRegion;
  Unit?: string;
  GlobalQuota?: boolean;
}

/** Information about a service integrated with Service Quotas. */
export interface ServiceInfo {
  ServiceCode?: ServiceCode;
  ServiceName?: string;
}

/** A tag key and value pair. */
export interface Tag {
  Key: string;
  Value: string;
}

export interface AssociateServiceQuotaTemplateRequest extends JsonObject {
  /** Optional resource tag context forwarded to the service. */
  Tags?: Tag[];
}

export type AssociateServiceQuotaTemplateResponse = JsonObject;

export interface DeleteServiceQuotaIncreaseRequestFromTemplateRequest extends JsonObject {
  ServiceCode: ServiceCode;
  QuotaCode: QuotaCode;
  AwsRegion: AwsRegion;
}

export type DeleteServiceQuotaIncreaseRequestFromTemplateResponse = JsonObject;

export interface DisassociateServiceQuotaTemplateRequest extends JsonObject {
  /** Optional resource tag context forwarded to the service. */
  Tags?: Tag[];
}

export type DisassociateServiceQuotaTemplateResponse = JsonObject;

export interface GetAWSDefaultServiceQuotaRequest extends JsonObject {
  ServiceCode: ServiceCode;
  QuotaCode: QuotaCode;
}

export interface GetAWSDefaultServiceQuotaResponse extends JsonObject {
  Quota?: ServiceQuota;
}

export interface GetAssociationForServiceQuotaTemplateRequest extends JsonObject {
  /** Optional resource tag context forwarded to the service. */
  Tags?: Tag[];
}

export interface GetAssociationForServiceQuotaTemplateResponse extends JsonObject {
  ServiceQuotaTemplateAssociationStatus?: ServiceQuotaTemplateAssociationStatus;
}

export interface GetRequestedServiceQuotaChangeRequest extends JsonObject {
  RequestId: RequestId;
}

export interface GetRequestedServiceQuotaChangeResponse extends JsonObject {
  RequestedQuota?: RequestedServiceQuotaChange;
}

export interface GetServiceQuotaRequest extends JsonObject {
  ServiceCode: ServiceCode;
  QuotaCode: QuotaCode;
}

export interface GetServiceQuotaResponse extends JsonObject {
  Quota?: ServiceQuota;
}

export interface GetServiceQuotaIncreaseRequestFromTemplateRequest extends JsonObject {
  ServiceCode: ServiceCode;
  QuotaCode: QuotaCode;
  AwsRegion: AwsRegion;
}

export interface GetServiceQuotaIncreaseRequestFromTemplateResponse extends JsonObject {
  ServiceQuotaIncreaseRequestInTemplate?: ServiceQuotaIncreaseRequestInTemplate;
}

export interface ListAWSDefaultServiceQuotasRequest extends JsonObject {
  ServiceCode: ServiceCode;
  NextToken?: NextToken;
  MaxResults?: MaxResults;
}

export interface ListAWSDefaultServiceQuotasResponse extends JsonObject {
  NextToken?: NextToken;
  Quotas?: ServiceQuota[];
}

export interface ListRequestedServiceQuotaChangeHistoryRequest extends JsonObject {
  ServiceCode?: ServiceCode;
  Status?: RequestStatus;
  NextToken?: NextToken;
  MaxResults?: MaxResults;
}

export interface ListRequestedServiceQuotaChangeHistoryResponse extends JsonObject {
  NextToken?: NextToken;
  RequestedQuotas?: RequestedServiceQuotaChange[];
}

export interface ListRequestedServiceQuotaChangeHistoryByQuotaRequest extends JsonObject {
  ServiceCode: ServiceCode;
  QuotaCode: QuotaCode;
  Status?: RequestStatus;
  NextToken?: NextToken;
  MaxResults?: MaxResults;
}

export interface ListRequestedServiceQuotaChangeHistoryByQuotaResponse extends JsonObject {
  NextToken?: NextToken;
  RequestedQuotas?: RequestedServiceQuotaChange[];
}

export interface ListServiceQuotaIncreaseRequestsInTemplateRequest extends JsonObject {
  ServiceCode?: ServiceCode;
  AwsRegion?: AwsRegion;
  NextToken?: NextToken;
  MaxResults?: MaxResults;
}

export interface ListServiceQuotaIncreaseRequestsInTemplateResponse extends JsonObject {
  ServiceQuotaIncreaseRequestInTemplateList?: ServiceQuotaIncreaseRequestInTemplate[];
  NextToken?: NextToken;
}

export interface ListServiceQuotasRequest extends JsonObject {
  ServiceCode: ServiceCode;
  NextToken?: NextToken;
  MaxResults?: MaxResults;
}

export interface ListServiceQuotasResponse extends JsonObject {
  NextToken?: NextToken;
  Quotas?: ServiceQuota[];
}

export interface ListServicesRequest extends JsonObject {
  NextToken?: NextToken;
  MaxResults?: MaxResults;
}

export interface ListServicesResponse extends JsonObject {
  NextToken?: NextToken;
  Services?: ServiceInfo[];
}

export interface ListTagsForResourceRequest extends JsonObject {
  ResourceARN: AmazonResourceName;
}

export interface ListTagsForResourceResponse extends JsonObject {
  Tags?: Tag[];
}

export interface PutServiceQuotaIncreaseRequestIntoTemplateRequest extends JsonObject {
  QuotaCode: QuotaCode;
  ServiceCode: ServiceCode;
  AwsRegion: AwsRegion;
  DesiredValue: QuotaValue;
}

export interface PutServiceQuotaIncreaseRequestIntoTemplateResponse extends JsonObject {
  ServiceQuotaIncreaseRequestInTemplate?: ServiceQuotaIncreaseRequestInTemplate;
}

export interface RequestServiceQuotaIncreaseRequest extends JsonObject {
  ServiceCode: ServiceCode;
  QuotaCode: QuotaCode;
  DesiredValue: QuotaValue;
}

export interface RequestServiceQuotaIncreaseResponse extends JsonObject {
  RequestedQuota?: RequestedServiceQuotaChange;
}

export interface TagResourceRequest extends JsonObject {
  ResourceARN: AmazonResourceName;
  Tags: Tag[];
}

export type TagResourceResponse = JsonObject;

export interface UntagResourceRequest extends JsonObject {
  ResourceARN: AmazonResourceName;
  TagKeys: string[];
}

export type UntagResourceResponse = JsonObject;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: targetPath("AssociateServiceQuotaTemplate"),
    operationId: "AssociateServiceQuotaTemplate",
  },
  {
    method: "POST",
    path: targetPath("DeleteServiceQuotaIncreaseRequestFromTemplate"),
    operationId: "DeleteServiceQuotaIncreaseRequestFromTemplate",
  },
  {
    method: "POST",
    path: targetPath("DisassociateServiceQuotaTemplate"),
    operationId: "DisassociateServiceQuotaTemplate",
  },
  {
    method: "POST",
    path: targetPath("GetAWSDefaultServiceQuota"),
    operationId: "GetAWSDefaultServiceQuota",
  },
  {
    method: "POST",
    path: targetPath("GetAssociationForServiceQuotaTemplate"),
    operationId: "GetAssociationForServiceQuotaTemplate",
  },
  {
    method: "POST",
    path: targetPath("GetRequestedServiceQuotaChange"),
    operationId: "GetRequestedServiceQuotaChange",
  },
  {
    method: "POST",
    path: targetPath("GetServiceQuota"),
    operationId: "GetServiceQuota",
  },
  {
    method: "POST",
    path: targetPath("GetServiceQuotaIncreaseRequestFromTemplate"),
    operationId: "GetServiceQuotaIncreaseRequestFromTemplate",
  },
  {
    method: "POST",
    path: targetPath("ListAWSDefaultServiceQuotas"),
    operationId: "ListAWSDefaultServiceQuotas",
  },
  {
    method: "POST",
    path: targetPath("ListRequestedServiceQuotaChangeHistory"),
    operationId: "ListRequestedServiceQuotaChangeHistory",
  },
  {
    method: "POST",
    path: targetPath("ListRequestedServiceQuotaChangeHistoryByQuota"),
    operationId: "ListRequestedServiceQuotaChangeHistoryByQuota",
  },
  {
    method: "POST",
    path: targetPath("ListServiceQuotaIncreaseRequestsInTemplate"),
    operationId: "ListServiceQuotaIncreaseRequestsInTemplate",
  },
  {
    method: "POST",
    path: targetPath("ListServiceQuotas"),
    operationId: "ListServiceQuotas",
  },
  {
    method: "POST",
    path: targetPath("ListServices"),
    operationId: "ListServices",
  },
  {
    method: "POST",
    path: targetPath("ListTagsForResource"),
    operationId: "ListTagsForResource",
  },
  {
    method: "POST",
    path: targetPath("PutServiceQuotaIncreaseRequestIntoTemplate"),
    operationId: "PutServiceQuotaIncreaseRequestIntoTemplate",
  },
  {
    method: "POST",
    path: targetPath("RequestServiceQuotaIncrease"),
    operationId: "RequestServiceQuotaIncrease",
  },
  {
    method: "POST",
    path: targetPath("TagResource"),
    operationId: "TagResource",
  },
  {
    method: "POST",
    path: targetPath("UntagResource"),
    operationId: "UntagResource",
  },
];

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined` and
 * empty values are dropped.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    entries.push([key, String(value)]);
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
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

function pagePath(operationId: string, body: JsonObject): string {
  const maxResults = body.MaxResults;
  const nextToken = body.NextToken;
  return appendQuery(targetPath(operationId), {
    MaxResults: typeof maxResults === "number" ? maxResults : undefined,
    NextToken: typeof nextToken === "string" ? nextToken : undefined,
  });
}

/**
 * Client for the AWS Service Quotas API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class ServiceQuotasClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ServiceQuotasClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://servicequotas.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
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
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          if (/[\r\n]/.test(value)) {
            throw new Error("Invalid CRLF sequence in header value");
          }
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
        throw new ServiceQuotasApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ServiceQuotasApiError) {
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

  /** Associates your quota request template with your organization. */
  associateServiceQuotaTemplate(
    body: AssociateServiceQuotaTemplateRequest = {},
    options?: RequestOptions
  ): Promise<AssociateServiceQuotaTemplateResponse> {
    return this.request<AssociateServiceQuotaTemplateResponse>(
      "AssociateServiceQuotaTemplate",
      targetPath("AssociateServiceQuotaTemplate"),
      body,
      options
    );
  }

  /** Deletes the quota increase request for the specified quota from your template. */
  deleteServiceQuotaIncreaseRequestFromTemplate(
    body: DeleteServiceQuotaIncreaseRequestFromTemplateRequest,
    options?: RequestOptions
  ): Promise<DeleteServiceQuotaIncreaseRequestFromTemplateResponse> {
    return this.request<DeleteServiceQuotaIncreaseRequestFromTemplateResponse>(
      "DeleteServiceQuotaIncreaseRequestFromTemplate",
      targetPath("DeleteServiceQuotaIncreaseRequestFromTemplate"),
      body,
      options
    );
  }

  /** Disables your quota request template. */
  disassociateServiceQuotaTemplate(
    body: DisassociateServiceQuotaTemplateRequest = {},
    options?: RequestOptions
  ): Promise<DisassociateServiceQuotaTemplateResponse> {
    return this.request<DisassociateServiceQuotaTemplateResponse>(
      "DisassociateServiceQuotaTemplate",
      targetPath("DisassociateServiceQuotaTemplate"),
      body,
      options
    );
  }

  /** Retrieves the default value for the specified quota. */
  getAWSDefaultServiceQuota(
    body: GetAWSDefaultServiceQuotaRequest,
    options?: RequestOptions
  ): Promise<GetAWSDefaultServiceQuotaResponse> {
    return this.request<GetAWSDefaultServiceQuotaResponse>(
      "GetAWSDefaultServiceQuota",
      targetPath("GetAWSDefaultServiceQuota"),
      body,
      options
    );
  }

  /** Retrieves the status of the association for the quota request template. */
  getAssociationForServiceQuotaTemplate(
    body: GetAssociationForServiceQuotaTemplateRequest = {},
    options?: RequestOptions
  ): Promise<GetAssociationForServiceQuotaTemplateResponse> {
    return this.request<GetAssociationForServiceQuotaTemplateResponse>(
      "GetAssociationForServiceQuotaTemplate",
      targetPath("GetAssociationForServiceQuotaTemplate"),
      body,
      options
    );
  }

  /** Retrieves information about the specified quota increase request. */
  getRequestedServiceQuotaChange(
    body: GetRequestedServiceQuotaChangeRequest,
    options?: RequestOptions
  ): Promise<GetRequestedServiceQuotaChangeResponse> {
    return this.request<GetRequestedServiceQuotaChangeResponse>(
      "GetRequestedServiceQuotaChange",
      targetPath("GetRequestedServiceQuotaChange"),
      body,
      options
    );
  }

  /** Retrieves the applied quota value for the specified quota. */
  getServiceQuota(
    body: GetServiceQuotaRequest,
    options?: RequestOptions
  ): Promise<GetServiceQuotaResponse> {
    return this.request<GetServiceQuotaResponse>(
      "GetServiceQuota",
      targetPath("GetServiceQuota"),
      body,
      options
    );
  }

  /** Retrieves information about a quota increase request in your template. */
  getServiceQuotaIncreaseRequestFromTemplate(
    body: GetServiceQuotaIncreaseRequestFromTemplateRequest,
    options?: RequestOptions
  ): Promise<GetServiceQuotaIncreaseRequestFromTemplateResponse> {
    return this.request<GetServiceQuotaIncreaseRequestFromTemplateResponse>(
      "GetServiceQuotaIncreaseRequestFromTemplate",
      targetPath("GetServiceQuotaIncreaseRequestFromTemplate"),
      body,
      options
    );
  }

  /** Lists the default values for the quotas of the specified AWS service. */
  listAWSDefaultServiceQuotas(
    body: ListAWSDefaultServiceQuotasRequest,
    options?: RequestOptions
  ): Promise<ListAWSDefaultServiceQuotasResponse> {
    return this.request<ListAWSDefaultServiceQuotasResponse>(
      "ListAWSDefaultServiceQuotas",
      pagePath("ListAWSDefaultServiceQuotas", body),
      body,
      options
    );
  }

  /** Retrieves the quota increase requests for the specified service. */
  listRequestedServiceQuotaChangeHistory(
    body: ListRequestedServiceQuotaChangeHistoryRequest = {},
    options?: RequestOptions
  ): Promise<ListRequestedServiceQuotaChangeHistoryResponse> {
    return this.request<ListRequestedServiceQuotaChangeHistoryResponse>(
      "ListRequestedServiceQuotaChangeHistory",
      pagePath("ListRequestedServiceQuotaChangeHistory", body),
      body,
      options
    );
  }

  /** Retrieves the quota increase requests for the specified quota. */
  listRequestedServiceQuotaChangeHistoryByQuota(
    body: ListRequestedServiceQuotaChangeHistoryByQuotaRequest,
    options?: RequestOptions
  ): Promise<ListRequestedServiceQuotaChangeHistoryByQuotaResponse> {
    return this.request<ListRequestedServiceQuotaChangeHistoryByQuotaResponse>(
      "ListRequestedServiceQuotaChangeHistoryByQuota",
      pagePath("ListRequestedServiceQuotaChangeHistoryByQuota", body),
      body,
      options
    );
  }

  /** Lists the quota increase requests in the specified quota request template. */
  listServiceQuotaIncreaseRequestsInTemplate(
    body: ListServiceQuotaIncreaseRequestsInTemplateRequest = {},
    options?: RequestOptions
  ): Promise<ListServiceQuotaIncreaseRequestsInTemplateResponse> {
    return this.request<ListServiceQuotaIncreaseRequestsInTemplateResponse>(
      "ListServiceQuotaIncreaseRequestsInTemplate",
      pagePath("ListServiceQuotaIncreaseRequestsInTemplate", body),
      body,
      options
    );
  }

  /** Lists the applied quota values for the specified AWS service. */
  listServiceQuotas(
    body: ListServiceQuotasRequest,
    options?: RequestOptions
  ): Promise<ListServiceQuotasResponse> {
    return this.request<ListServiceQuotasResponse>(
      "ListServiceQuotas",
      pagePath("ListServiceQuotas", body),
      body,
      options
    );
  }

  /** Lists the names and codes for the services integrated with Service Quotas. */
  listServices(
    body: ListServicesRequest = {},
    options?: RequestOptions
  ): Promise<ListServicesResponse> {
    return this.request<ListServicesResponse>(
      "ListServices",
      pagePath("ListServices", body),
      body,
      options
    );
  }

  /** Returns a list of the tags assigned to the specified applied quota. */
  listTagsForResource(
    body: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>(
      "ListTagsForResource",
      targetPath("ListTagsForResource"),
      body,
      options
    );
  }

  /** Adds a quota increase request to your quota request template. */
  putServiceQuotaIncreaseRequestIntoTemplate(
    body: PutServiceQuotaIncreaseRequestIntoTemplateRequest,
    options?: RequestOptions
  ): Promise<PutServiceQuotaIncreaseRequestIntoTemplateResponse> {
    return this.request<PutServiceQuotaIncreaseRequestIntoTemplateResponse>(
      "PutServiceQuotaIncreaseRequestIntoTemplate",
      targetPath("PutServiceQuotaIncreaseRequestIntoTemplate"),
      body,
      options
    );
  }

  /** Submits a quota increase request for the specified quota. */
  requestServiceQuotaIncrease(
    body: RequestServiceQuotaIncreaseRequest,
    options?: RequestOptions
  ): Promise<RequestServiceQuotaIncreaseResponse> {
    return this.request<RequestServiceQuotaIncreaseResponse>(
      "RequestServiceQuotaIncrease",
      targetPath("RequestServiceQuotaIncrease"),
      body,
      options
    );
  }

  /** Adds tags to the specified applied quota. */
  tagResource(body: TagResourceRequest, options?: RequestOptions): Promise<TagResourceResponse> {
    return this.request<TagResourceResponse>(
      "TagResource",
      targetPath("TagResource"),
      body,
      options
    );
  }

  /** Removes tags from the specified applied quota. */
  untagResource(
    body: UntagResourceRequest,
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    return this.request<UntagResourceResponse>(
      "UntagResource",
      targetPath("UntagResource"),
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: ServiceQuotasClientConfig = {}
): ServiceQuotasClient {
  return new ServiceQuotasClient(config);
}
