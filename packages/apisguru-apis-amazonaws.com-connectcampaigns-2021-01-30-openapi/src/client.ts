/**
 * Zero-dependency TypeScript SDK for the Amazon Connect Campaigns API
 * (2021-01-30).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation mirrors the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-connectcampaigns-2021-01-30-openapi.json`.
 */
import { appendQuery, resolveSameOrigin, type QueryValue } from "./url";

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

/** Configuration for {@link ConnectCampaignsClient}. */
export interface ConnectCampaignsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ConnectCampaignsApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly operationId: string;

  constructor(operationId: string, status: number, body: unknown) {
    super(`HTTP ${status} for ${operationId}`);
    this.name = "ConnectCampaignsApiError";
    this.operationId = operationId;
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://connect-campaigns.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_NAME = "connect-campaigns";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Identifier representing a Campaign. */
export type CampaignId = string;
/** The name of an Amazon Connect Campaign. */
export type CampaignName = string;
/** Amazon Connect Instance Id. */
export type InstanceId = string;
/** Amazon Resource Name. */
export type Arn = string;
/** The resource name of an Amazon Connect campaign. */
export type CampaignArn = string;
/** Tag key. */
export type TagKey = string;
/** Tag value. */
export type TagValue = string;
/** Tag map with key and value. */
export type TagMap = Record<string, TagValue>;
/** Arn of the service linked role. */
export type ServiceLinkedRoleArn = string;
/** KMS key id/arn for encryption config. */
export type EncryptionKey = string;
/** The identifier of the contact flow for the outbound call. */
export type ContactFlowId = string;
/** The queue for the call. */
export type QueueId = string;
/** The phone number associated with the Amazon Connect instance, E.164 format. */
export type SourcePhoneNumber = string;
/** The phone number of the customer, in E.164 format. */
export type DestinationPhoneNumber = string;
/** Client provided parameter used for idempotency. */
export type ClientToken = string;
/** Identifier representing a Dial request. */
export type DialRequestId = string;
/** Timestamp with no UTC offset or timezone. */
export type TimeStamp = string;
/** The token for the next set of results. */
export type NextToken = string;
/** The maximum number of results to return per page. */
export type MaxResults = number;
/** The bandwidth allocation of a queue resource. */
export type BandwidthAllocation = number;
/** Boolean to indicate if custom encryption has been enabled. */
export type Enabled = boolean;

/** State of a campaign. */
export type CampaignState = "Initialized" | "Running" | "Paused" | "Stopped" | "Failed";
/** Server-side encryption type. */
export type EncryptionType = "KMS";
/** Operators for Connect instance identifier filter. */
export type InstanceIdFilterOperator = "Eq";
/** Enumeration of the possible states for instance onboarding job. */
export type InstanceOnboardingJobStatusCode = "IN_PROGRESS" | "SUCCEEDED" | "FAILED";
/** Enumeration of the possible failure codes for instance onboarding job. */
export type InstanceOnboardingJobFailureCode =
  | "EVENT_BRIDGE_ACCESS_DENIED"
  | "EVENT_BRIDGE_MANAGED_RULE_LIMIT_EXCEEDED"
  | "IAM_ACCESS_DENIED"
  | "KMS_ACCESS_DENIED"
  | "KMS_KEY_NOT_FOUND"
  | "INTERNAL_FAILURE";
/** A predefined code indicating the error that caused the failure. */
export type FailureCode = "InvalidInput" | "RequestThrottled" | "UnknownError";
/** A predefined code indicating why getting the state of a campaign failed. */
export type GetCampaignStateBatchFailureCode = "ResourceNotFound" | "UnknownError";

/** Predictive Dialer config. */
export interface PredictiveDialerConfig {
  bandwidthAllocation: BandwidthAllocation;
}

/** Progressive Dialer config. */
export interface ProgressiveDialerConfig {
  bandwidthAllocation: BandwidthAllocation;
}

/** The possible types of dialer config parameters. */
export interface DialerConfig {
  predictiveDialerConfig?: PredictiveDialerConfig;
  progressiveDialerConfig?: ProgressiveDialerConfig;
}

/** Answering Machine Detection config. */
export interface AnswerMachineDetectionConfig {
  enableAnswerMachineDetection: boolean;
}

/** The configuration used for outbound calls. */
export interface OutboundCallConfig {
  answerMachineDetectionConfig?: AnswerMachineDetectionConfig;
  connectContactFlowId: ContactFlowId;
  connectQueueId: QueueId;
  connectSourcePhoneNumber?: SourcePhoneNumber;
}

/** An Amazon Connect campaign. */
export interface Campaign {
  arn: CampaignArn;
  connectInstanceId: InstanceId;
  dialerConfig: DialerConfig;
  id: CampaignId;
  name: CampaignName;
  outboundCallConfig: OutboundCallConfig;
  tags?: TagMap;
}

/** An Amazon Connect campaign summary. */
export interface CampaignSummary {
  arn: CampaignArn;
  connectInstanceId: InstanceId;
  id: CampaignId;
  name: CampaignName;
}

/** A list of Amazon Connect campaigns. */
export type CampaignSummaryList = CampaignSummary[];

/** Connect instance identifier filter. */
export interface InstanceIdFilter {
  operator: InstanceIdFilterOperator;
  value: InstanceId;
}

/** Filter model by type. */
export interface CampaignFilters {
  instanceIdFilter?: InstanceIdFilter;
}

/** Encryption config for a Connect Instance. */
export interface EncryptionConfig {
  enabled: Enabled;
  encryptionType?: EncryptionType;
  keyArn?: EncryptionKey;
}

/** Instance config object. */
export interface InstanceConfig {
  connectInstanceId: InstanceId;
  encryptionConfig: EncryptionConfig;
  serviceLinkedRoleArn: ServiceLinkedRoleArn;
}

/** Instance onboarding job status object. */
export interface InstanceOnboardingJobStatus {
  connectInstanceId: InstanceId;
  failureCode?: InstanceOnboardingJobFailureCode;
  status: InstanceOnboardingJobStatusCode;
}

/** A dial request for a campaign. */
export interface DialRequest {
  attributes: Record<string, string>;
  clientToken: ClientToken;
  expirationTime: TimeStamp;
  phoneNumber: DestinationPhoneNumber;
}

/** A failed request identified by the unique client token. */
export interface FailedRequest {
  clientToken?: ClientToken;
  failureCode?: FailureCode;
  id?: DialRequestId;
}

/** A successful request identified by the unique client token. */
export interface SuccessfulRequest {
  clientToken?: ClientToken;
  id?: DialRequestId;
}

/** Failed response of campaign state. */
export interface FailedCampaignStateResponse {
  campaignId?: CampaignId;
  failureCode?: GetCampaignStateBatchFailureCode;
}

/** Successful response of campaign state. */
export interface SuccessfulCampaignStateResponse {
  campaignId?: CampaignId;
  state?: CampaignState;
}

export interface CreateCampaignRequest extends JsonObject {
  connectInstanceId: InstanceId;
  dialerConfig: DialerConfig;
  name: CampaignName;
  outboundCallConfig: OutboundCallConfig;
  tags?: TagMap;
}

export interface CreateCampaignResponse extends JsonObject {
  arn?: CampaignArn;
  id?: CampaignId;
  tags?: TagMap;
}

export interface DescribeCampaignResponse extends JsonObject {
  campaign?: Campaign;
}

export interface GetConnectInstanceConfigResponse extends JsonObject {
  connectInstanceConfig?: InstanceConfig;
}

export interface GetInstanceOnboardingJobStatusResponse extends JsonObject {
  connectInstanceOnboardingJobStatus?: InstanceOnboardingJobStatus;
}

export interface StartInstanceOnboardingJobRequest extends JsonObject {
  encryptionConfig: EncryptionConfig;
}

export interface StartInstanceOnboardingJobResponse extends JsonObject {
  connectInstanceOnboardingJobStatus?: InstanceOnboardingJobStatus;
}

export interface GetCampaignStateResponse extends JsonObject {
  state?: CampaignState;
}

export interface GetCampaignStateBatchRequest extends JsonObject {
  campaignIds: CampaignId[];
}

export interface GetCampaignStateBatchResponse extends JsonObject {
  failedRequests?: FailedCampaignStateResponse[];
  successfulRequests?: SuccessfulCampaignStateResponse[];
}

export interface ListCampaignsRequest extends JsonObject {
  filters?: CampaignFilters;
  maxResults?: MaxResults;
  nextToken?: NextToken;
}

export interface ListCampaignsResponse extends JsonObject {
  campaignSummaryList?: CampaignSummaryList;
  nextToken?: NextToken;
}

export interface ListTagsForResourceResponse extends JsonObject {
  tags?: TagMap;
}

export interface TagResourceRequest extends JsonObject {
  tags: TagMap;
}

export interface PutDialRequestBatchRequest extends JsonObject {
  dialRequests: DialRequest[];
}

export interface PutDialRequestBatchResponse extends JsonObject {
  failedRequests?: FailedRequest[];
  successfulRequests?: SuccessfulRequest[];
}

export interface UpdateCampaignDialerConfigRequest extends JsonObject {
  dialerConfig: DialerConfig;
}

export interface UpdateCampaignNameRequest extends JsonObject {
  name: CampaignName;
}

export interface UpdateCampaignOutboundCallConfigRequest extends JsonObject {
  answerMachineDetectionConfig?: AnswerMachineDetectionConfig;
  connectContactFlowId?: ContactFlowId;
  connectSourcePhoneNumber?: SourcePhoneNumber;
}

/** Path of a single campaign resource. */
const campaignPath = (id: CampaignId): string => `/campaigns/${encodeURIComponent(id)}`;
/** Path of a Connect instance configuration. */
const instanceConfigPath = (connectInstanceId: InstanceId): string =>
  `/connect-instance/${encodeURIComponent(connectInstanceId)}/config`;
/** Path of a Connect instance onboarding job. */
const onboardingPath = (connectInstanceId: InstanceId): string =>
  `/connect-instance/${encodeURIComponent(connectInstanceId)}/onboarding`;
/** Path of the tags of a resource. */
const tagsPath = (arn: Arn): string => `/tags/${encodeURIComponent(arn)}`;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "PUT", path: "/campaigns", operationId: "CreateCampaign" },
  { method: "DELETE", path: "/campaigns/{id}", operationId: "DeleteCampaign" },
  { method: "GET", path: "/campaigns/{id}", operationId: "DescribeCampaign" },
  {
    method: "DELETE",
    path: "/connect-instance/{connectInstanceId}/config",
    operationId: "DeleteConnectInstanceConfig",
  },
  {
    method: "GET",
    path: "/connect-instance/{connectInstanceId}/config",
    operationId: "GetConnectInstanceConfig",
  },
  {
    method: "DELETE",
    path: "/connect-instance/{connectInstanceId}/onboarding",
    operationId: "DeleteInstanceOnboardingJob",
  },
  {
    method: "GET",
    path: "/connect-instance/{connectInstanceId}/onboarding",
    operationId: "GetInstanceOnboardingJobStatus",
  },
  {
    method: "PUT",
    path: "/connect-instance/{connectInstanceId}/onboarding",
    operationId: "StartInstanceOnboardingJob",
  },
  { method: "GET", path: "/campaigns/{id}/state", operationId: "GetCampaignState" },
  { method: "POST", path: "/campaigns-state", operationId: "GetCampaignStateBatch" },
  { method: "POST", path: "/campaigns-summary", operationId: "ListCampaigns" },
  { method: "GET", path: "/tags/{arn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{arn}", operationId: "TagResource" },
  { method: "POST", path: "/campaigns/{id}/pause", operationId: "PauseCampaign" },
  { method: "PUT", path: "/campaigns/{id}/dial-requests", operationId: "PutDialRequestBatch" },
  { method: "POST", path: "/campaigns/{id}/resume", operationId: "ResumeCampaign" },
  { method: "POST", path: "/campaigns/{id}/start", operationId: "StartCampaign" },
  { method: "POST", path: "/campaigns/{id}/stop", operationId: "StopCampaign" },
  { method: "DELETE", path: "/tags/{arn}#tagKeys", operationId: "UntagResource" },
  {
    method: "POST",
    path: "/campaigns/{id}/dialer-config",
    operationId: "UpdateCampaignDialerConfig",
  },
  { method: "POST", path: "/campaigns/{id}/name", operationId: "UpdateCampaignName" },
  {
    method: "POST",
    path: "/campaigns/{id}/outbound-call-config",
    operationId: "UpdateCampaignOutboundCallConfig",
  },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

interface CallOptions extends RequestOptions {
  body?: unknown;
  params?: Record<string, QueryValue>;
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

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

/**
 * Client for the Amazon Connect Campaigns API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class ConnectCampaignsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ConnectCampaignsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://${SERVICE_NAME}.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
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
    method: string,
    path: string,
    options: CallOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(appendQuery(path, options.params ?? {}));
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      if (external?.aborted === true) {
        controller.abort();
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new ConnectCampaignsApiError(operationId, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ConnectCampaignsApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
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

  /** Creates a campaign for the specified Amazon Connect account. */
  createCampaign(
    body: CreateCampaignRequest,
    options?: RequestOptions
  ): Promise<CreateCampaignResponse> {
    return this.request<CreateCampaignResponse>("CreateCampaign", "PUT", "/campaigns", {
      ...options,
      body,
    });
  }

  /** Deletes a campaign from the specified Amazon Connect account. */
  deleteCampaign(id: CampaignId, options?: RequestOptions): Promise<void> {
    return this.request<void>("DeleteCampaign", "DELETE", campaignPath(id), options);
  }

  /** Describes the specific campaign. */
  describeCampaign(
    id: CampaignId,
    options?: RequestOptions
  ): Promise<DescribeCampaignResponse> {
    return this.request<DescribeCampaignResponse>(
      "DescribeCampaign",
      "GET",
      campaignPath(id),
      options
    );
  }

  /** Deletes a connect instance config from the specified AWS account. */
  deleteConnectInstanceConfig(
    connectInstanceId: InstanceId,
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>(
      "DeleteConnectInstanceConfig",
      "DELETE",
      instanceConfigPath(connectInstanceId),
      options
    );
  }

  /** Get the specific Connect instance config. */
  getConnectInstanceConfig(
    connectInstanceId: InstanceId,
    options?: RequestOptions
  ): Promise<GetConnectInstanceConfigResponse> {
    return this.request<GetConnectInstanceConfigResponse>(
      "GetConnectInstanceConfig",
      "GET",
      instanceConfigPath(connectInstanceId),
      options
    );
  }

  /** Delete the Connect Campaigns onboarding job for a Connect instance. */
  deleteInstanceOnboardingJob(
    connectInstanceId: InstanceId,
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>(
      "DeleteInstanceOnboardingJob",
      "DELETE",
      onboardingPath(connectInstanceId),
      options
    );
  }

  /** Get the specific instance onboarding job status. */
  getInstanceOnboardingJobStatus(
    connectInstanceId: InstanceId,
    options?: RequestOptions
  ): Promise<GetInstanceOnboardingJobStatusResponse> {
    return this.request<GetInstanceOnboardingJobStatusResponse>(
      "GetInstanceOnboardingJobStatus",
      "GET",
      onboardingPath(connectInstanceId),
      options
    );
  }

  /** Onboard the specific Amazon Connect instance to Connect Campaigns. */
  startInstanceOnboardingJob(
    connectInstanceId: InstanceId,
    body: StartInstanceOnboardingJobRequest,
    options?: RequestOptions
  ): Promise<StartInstanceOnboardingJobResponse> {
    return this.request<StartInstanceOnboardingJobResponse>(
      "StartInstanceOnboardingJob",
      "PUT",
      onboardingPath(connectInstanceId),
      { ...options, body }
    );
  }

  /** Get state of a campaign for the specified Amazon Connect account. */
  getCampaignState(id: CampaignId, options?: RequestOptions): Promise<GetCampaignStateResponse> {
    return this.request<GetCampaignStateResponse>(
      "GetCampaignState",
      "GET",
      `${campaignPath(id)}/state`,
      options
    );
  }

  /** Get state of campaigns for the specified Amazon Connect account. */
  getCampaignStateBatch(
    body: GetCampaignStateBatchRequest,
    options?: RequestOptions
  ): Promise<GetCampaignStateBatchResponse> {
    return this.request<GetCampaignStateBatchResponse>(
      "GetCampaignStateBatch",
      "POST",
      "/campaigns-state",
      { ...options, body }
    );
  }

  /** Provides summary information about the campaigns under the account. */
  listCampaigns(
    body: ListCampaignsRequest = {},
    options?: RequestOptions
  ): Promise<ListCampaignsResponse> {
    return this.request<ListCampaignsResponse>(
      "ListCampaigns",
      "POST",
      "/campaigns-summary",
      {
        ...options,
        body,
        params: { maxResults: body.maxResults, nextToken: body.nextToken },
      }
    );
  }

  /** List tags for a resource. */
  listTagsForResource(
    arn: Arn,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>(
      "ListTagsForResource",
      "GET",
      tagsPath(arn),
      options
    );
  }

  /** Tag a resource. */
  tagResource(arn: Arn, body: TagResourceRequest, options?: RequestOptions): Promise<void> {
    return this.request<void>("TagResource", "POST", tagsPath(arn), { ...options, body });
  }

  /** Pauses a campaign for the specified Amazon Connect account. */
  pauseCampaign(id: CampaignId, options?: RequestOptions): Promise<void> {
    return this.request<void>("PauseCampaign", "POST", `${campaignPath(id)}/pause`, options);
  }

  /** Creates dials requests for the specified campaign Amazon Connect account. */
  putDialRequestBatch(
    id: CampaignId,
    body: PutDialRequestBatchRequest,
    options?: RequestOptions
  ): Promise<PutDialRequestBatchResponse> {
    return this.request<PutDialRequestBatchResponse>(
      "PutDialRequestBatch",
      "PUT",
      `${campaignPath(id)}/dial-requests`,
      { ...options, body }
    );
  }

  /** Resumes a campaign for the specified Amazon Connect account. */
  resumeCampaign(id: CampaignId, options?: RequestOptions): Promise<void> {
    return this.request<void>("ResumeCampaign", "POST", `${campaignPath(id)}/resume`, options);
  }

  /** Starts a campaign for the specified Amazon Connect account. */
  startCampaign(id: CampaignId, options?: RequestOptions): Promise<void> {
    return this.request<void>("StartCampaign", "POST", `${campaignPath(id)}/start`, options);
  }

  /** Stops a campaign for the specified Amazon Connect account. */
  stopCampaign(id: CampaignId, options?: RequestOptions): Promise<void> {
    return this.request<void>("StopCampaign", "POST", `${campaignPath(id)}/stop`, options);
  }

  /** Untag a resource. */
  untagResource(arn: Arn, tagKeys: TagKey[], options?: RequestOptions): Promise<void> {
    return this.request<void>("UntagResource", "DELETE", `${tagsPath(arn)}#tagKeys`, {
      ...options,
      params: { tagKeys },
    });
  }

  /** Updates the dialer config of a campaign. This API is idempotent. */
  updateCampaignDialerConfig(
    id: CampaignId,
    body: UpdateCampaignDialerConfigRequest,
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>(
      "UpdateCampaignDialerConfig",
      "POST",
      `${campaignPath(id)}/dialer-config`,
      { ...options, body }
    );
  }

  /** Updates the name of a campaign. This API is idempotent. */
  updateCampaignName(
    id: CampaignId,
    body: UpdateCampaignNameRequest,
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>("UpdateCampaignName", "POST", `${campaignPath(id)}/name`, {
      ...options,
      body,
    });
  }

  /** Updates the outbound call config of a campaign. This API is idempotent. */
  updateCampaignOutboundCallConfig(
    id: CampaignId,
    body: UpdateCampaignOutboundCallConfigRequest,
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>(
      "UpdateCampaignOutboundCallConfig",
      "POST",
      `${campaignPath(id)}/outbound-call-config`,
      { ...options, body }
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: ConnectCampaignsClientConfig = {}
): ConnectCampaignsClient {
  return new ConnectCampaignsClient(config);
}
