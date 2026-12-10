/**
 * Zero-dependency TypeScript SDK for the AWS CloudHSM API (2014-05-30).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation is a JSON POST whose path selects the operation via the
 * `X-Amz-Target` header, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-cloudhsm-2014-05-30-openapi.json`.
 */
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

/** Configuration for {@link CloudHsmClient}. */
export interface CloudHsmClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class CloudHsmApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CloudHsmApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://cloudhsm.${DEFAULT_REGION}.amazonaws.com`;
export const TARGET_PREFIX = "CloudHsmFrontendService";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** A tag key/value pair attached to a CloudHSM resource. */
export interface Tag {
  Key: string;
  Value: string;
}

/** One of the CloudHSM finite state machine states. */
export type CloudHsmObjectState = "READY" | "UPDATING" | "DEGRADED";

/** Lifecycle status of an HSM appliance. */
export type HsmStatus =
  | "PENDING"
  | "RUNNING"
  | "UPDATING"
  | "SUSPENDED"
  | "TERMINATING"
  | "TERMINATED"
  | "DEGRADED";

/** Subscription tier of an HSM. */
export type SubscriptionType = "PRODUCTION";

/** Client software version accepted by GetConfig. */
export type ClientVersion = "5.1" | "5.3";

/** Amazon Resource Name identifying an HSM. */
export type HsmArn = string;
/** Amazon Resource Name identifying a high-availability partition group. */
export type HapgArn = string;
/** Amazon Resource Name identifying a Luna client. */
export type ClientArn = string;
/** Opaque pagination token. */
export type PaginationToken = string;

export interface AddTagsToResourceRequest extends JsonObject {
  ResourceArn: string;
  TagList: Tag[];
}

export interface AddTagsToResourceResponse extends JsonObject {
  Status: string;
}

export interface CreateHapgRequest extends JsonObject {
  Label: string;
}

export interface CreateHapgResponse extends JsonObject {
  HapgArn?: HapgArn;
}

export interface CreateHsmRequest extends JsonObject {
  SubnetId: string;
  SshKey: string;
  EniIp?: string;
  IamRoleArn: string;
  ExternalId?: string;
  SubscriptionType: SubscriptionType;
  ClientToken?: string;
  SyslogIp?: string;
}

export interface CreateHsmResponse extends JsonObject {
  HsmArn?: HsmArn;
}

export interface CreateLunaClientRequest extends JsonObject {
  Label?: string;
  Certificate: string;
}

export interface CreateLunaClientResponse extends JsonObject {
  ClientArn?: ClientArn;
}

export interface DeleteHapgRequest extends JsonObject {
  HapgArn: HapgArn;
}

export interface DeleteHapgResponse extends JsonObject {
  Status: string;
}

export interface DeleteHsmRequest extends JsonObject {
  HsmArn: HsmArn;
}

export interface DeleteHsmResponse extends JsonObject {
  Status: string;
}

export interface DeleteLunaClientRequest extends JsonObject {
  ClientArn: ClientArn;
}

export interface DeleteLunaClientResponse extends JsonObject {
  Status: string;
}

export interface DescribeHapgRequest extends JsonObject {
  HapgArn: HapgArn;
}

export interface DescribeHapgResponse extends JsonObject {
  HapgArn?: HapgArn;
  HapgSerial?: string;
  HsmsLastActionFailed?: HsmArn[];
  HsmsPendingDeletion?: HsmArn[];
  HsmsPendingRegistration?: HsmArn[];
  Label?: string;
  LastModifiedTimestamp?: string;
  PartitionSerialList?: string[];
  State?: CloudHsmObjectState;
}

export interface DescribeHsmRequest extends JsonObject {
  HsmArn?: HsmArn;
  HsmSerialNumber?: string;
}

export interface DescribeHsmResponse extends JsonObject {
  HsmArn?: HsmArn;
  Status?: HsmStatus;
  StatusDetails?: string;
  AvailabilityZone?: string;
  EniId?: string;
  EniIp?: string;
  SubscriptionType?: SubscriptionType;
  SubscriptionStartDate?: string;
  SubscriptionEndDate?: string;
  VpcId?: string;
  SubnetId?: string;
  IamRoleArn?: string;
  SerialNumber?: string;
  VendorName?: string;
  HsmType?: string;
  SoftwareVersion?: string;
  SshPublicKey?: string;
  SshKeyLastUpdated?: string;
  ServerCertUri?: string;
  ServerCertLastUpdated?: string;
  Partitions?: string[];
}

export interface DescribeLunaClientRequest extends JsonObject {
  ClientArn?: ClientArn;
  CertificateFingerprint?: string;
}

export interface DescribeLunaClientResponse extends JsonObject {
  ClientArn?: ClientArn;
  Certificate?: string;
  CertificateFingerprint?: string;
  LastModifiedTimestamp?: string;
  Label?: string;
}

export interface GetConfigRequest extends JsonObject {
  ClientArn: ClientArn;
  ClientVersion: ClientVersion;
  HapgList: HapgArn[];
}

export interface GetConfigResponse extends JsonObject {
  ConfigType?: string;
  ConfigFile?: string;
  ConfigCred?: string;
}

export type ListAvailableZonesRequest = JsonObject;

export interface ListAvailableZonesResponse extends JsonObject {
  AZList?: string[];
}

export interface ListHapgsRequest extends JsonObject {
  NextToken?: PaginationToken;
}

export interface ListHapgsResponse extends JsonObject {
  HapgList: HapgArn[];
  NextToken?: PaginationToken;
}

export interface ListHsmsRequest extends JsonObject {
  NextToken?: PaginationToken;
}

export interface ListHsmsResponse extends JsonObject {
  HsmList?: HsmArn[];
  NextToken?: PaginationToken;
}

export interface ListLunaClientsRequest extends JsonObject {
  NextToken?: PaginationToken;
}

export interface ListLunaClientsResponse extends JsonObject {
  ClientList: ClientArn[];
  NextToken?: PaginationToken;
}

export interface ListTagsForResourceRequest extends JsonObject {
  ResourceArn: string;
}

export interface ListTagsForResourceResponse extends JsonObject {
  TagList: Tag[];
}

export interface ModifyHapgRequest extends JsonObject {
  HapgArn: HapgArn;
  Label?: string;
  PartitionSerialList?: string[];
}

export interface ModifyHapgResponse extends JsonObject {
  HapgArn?: HapgArn;
}

export interface ModifyHsmRequest extends JsonObject {
  HsmArn: HsmArn;
  SubnetId?: string;
  EniIp?: string;
  IamRoleArn?: string;
  ExternalId?: string;
  SyslogIp?: string;
}

export interface ModifyHsmResponse extends JsonObject {
  HsmArn?: HsmArn;
}

export interface ModifyLunaClientRequest extends JsonObject {
  ClientArn: ClientArn;
  Certificate: string;
}

export interface ModifyLunaClientResponse extends JsonObject {
  ClientArn?: ClientArn;
}

export interface RemoveTagsFromResourceRequest extends JsonObject {
  ResourceArn: string;
  TagKeyList: string[];
}

export interface RemoveTagsFromResourceResponse extends JsonObject {
  Status: string;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.AddTagsToResource",
    operationId: "AddTagsToResource",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.CreateHapg",
    operationId: "CreateHapg",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.CreateHsm",
    operationId: "CreateHsm",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.CreateLunaClient",
    operationId: "CreateLunaClient",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.DeleteHapg",
    operationId: "DeleteHapg",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.DeleteHsm",
    operationId: "DeleteHsm",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.DeleteLunaClient",
    operationId: "DeleteLunaClient",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.DescribeHapg",
    operationId: "DescribeHapg",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.DescribeHsm",
    operationId: "DescribeHsm",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.DescribeLunaClient",
    operationId: "DescribeLunaClient",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.GetConfig",
    operationId: "GetConfig",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.ListAvailableZones",
    operationId: "ListAvailableZones",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.ListHapgs",
    operationId: "ListHapgs",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.ListHsms",
    operationId: "ListHsms",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.ListLunaClients",
    operationId: "ListLunaClients",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.ListTagsForResource",
    operationId: "ListTagsForResource",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.ModifyHapg",
    operationId: "ModifyHapg",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.ModifyHsm",
    operationId: "ModifyHsm",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.ModifyLunaClient",
    operationId: "ModifyLunaClient",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=CloudHsmFrontendService.RemoveTagsFromResource",
    operationId: "RemoveTagsFromResource",
  },
];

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
 * Client for the AWS CloudHSM API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class CloudHsmClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: CloudHsmClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://cloudhsm.${region}.amazonaws.com`).replace(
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
        throw new CloudHsmApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof CloudHsmApiError) {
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

  /** Adds or overwrites one or more tags for the specified CloudHSM resource. */
  addTagsToResource(
    body: AddTagsToResourceRequest,
    options?: RequestOptions
  ): Promise<AddTagsToResourceResponse> {
    return this.request<AddTagsToResourceResponse>(
      "AddTagsToResource",
      "/#X-Amz-Target=CloudHsmFrontendService.AddTagsToResource",
      body,
      options
    );
  }

  /** Creates a high-availability partition group spanning multiple HSMs. */
  createHapg(body: CreateHapgRequest, options?: RequestOptions): Promise<CreateHapgResponse> {
    return this.request<CreateHapgResponse>(
      "CreateHapg",
      "/#X-Amz-Target=CloudHsmFrontendService.CreateHapg",
      body,
      options
    );
  }

  /** Creates an uninitialized HSM instance. */
  createHsm(body: CreateHsmRequest, options?: RequestOptions): Promise<CreateHsmResponse> {
    return this.request<CreateHsmResponse>(
      "CreateHsm",
      "/#X-Amz-Target=CloudHsmFrontendService.CreateHsm",
      body,
      options
    );
  }

  /** Creates an HSM client. */
  createLunaClient(
    body: CreateLunaClientRequest,
    options?: RequestOptions
  ): Promise<CreateLunaClientResponse> {
    return this.request<CreateLunaClientResponse>(
      "CreateLunaClient",
      "/#X-Amz-Target=CloudHsmFrontendService.CreateLunaClient",
      body,
      options
    );
  }

  /** Deletes a high-availability partition group. */
  deleteHapg(body: DeleteHapgRequest, options?: RequestOptions): Promise<DeleteHapgResponse> {
    return this.request<DeleteHapgResponse>(
      "DeleteHapg",
      "/#X-Amz-Target=CloudHsmFrontendService.DeleteHapg",
      body,
      options
    );
  }

  /** Deletes an HSM irreversibly. */
  deleteHsm(body: DeleteHsmRequest, options?: RequestOptions): Promise<DeleteHsmResponse> {
    return this.request<DeleteHsmResponse>(
      "DeleteHsm",
      "/#X-Amz-Target=CloudHsmFrontendService.DeleteHsm",
      body,
      options
    );
  }

  /** Deletes a client. */
  deleteLunaClient(
    body: DeleteLunaClientRequest,
    options?: RequestOptions
  ): Promise<DeleteLunaClientResponse> {
    return this.request<DeleteLunaClientResponse>(
      "DeleteLunaClient",
      "/#X-Amz-Target=CloudHsmFrontendService.DeleteLunaClient",
      body,
      options
    );
  }

  /** Retrieves information about a high-availability partition group. */
  describeHapg(
    body: DescribeHapgRequest,
    options?: RequestOptions
  ): Promise<DescribeHapgResponse> {
    return this.request<DescribeHapgResponse>(
      "DescribeHapg",
      "/#X-Amz-Target=CloudHsmFrontendService.DescribeHapg",
      body,
      options
    );
  }

  /** Retrieves information about an HSM by ARN or serial number. */
  describeHsm(body: DescribeHsmRequest, options?: RequestOptions): Promise<DescribeHsmResponse> {
    return this.request<DescribeHsmResponse>(
      "DescribeHsm",
      "/#X-Amz-Target=CloudHsmFrontendService.DescribeHsm",
      body,
      options
    );
  }

  /** Retrieves information about an HSM client. */
  describeLunaClient(
    body: DescribeLunaClientRequest,
    options?: RequestOptions
  ): Promise<DescribeLunaClientResponse> {
    return this.request<DescribeLunaClientResponse>(
      "DescribeLunaClient",
      "/#X-Amz-Target=CloudHsmFrontendService.DescribeLunaClient",
      body,
      options
    );
  }

  /** Gets the configuration files needed to connect to all associated HAPGs. */
  getConfig(body: GetConfigRequest, options?: RequestOptions): Promise<GetConfigResponse> {
    return this.request<GetConfigResponse>(
      "GetConfig",
      "/#X-Amz-Target=CloudHsmFrontendService.GetConfig",
      body,
      options
    );
  }

  /** Lists the Availability Zones that have available CloudHSM capacity. */
  listAvailableZones(
    body: ListAvailableZonesRequest = {},
    options?: RequestOptions
  ): Promise<ListAvailableZonesResponse> {
    return this.request<ListAvailableZonesResponse>(
      "ListAvailableZones",
      "/#X-Amz-Target=CloudHsmFrontendService.ListAvailableZones",
      body,
      options
    );
  }

  /** Lists the high-availability partition groups for the account. */
  listHapgs(body: ListHapgsRequest = {}, options?: RequestOptions): Promise<ListHapgsResponse> {
    return this.request<ListHapgsResponse>(
      "ListHapgs",
      "/#X-Amz-Target=CloudHsmFrontendService.ListHapgs",
      body,
      options
    );
  }

  /** Retrieves the identifiers of all HSMs provisioned for the customer. */
  listHsms(body: ListHsmsRequest = {}, options?: RequestOptions): Promise<ListHsmsResponse> {
    return this.request<ListHsmsResponse>(
      "ListHsms",
      "/#X-Amz-Target=CloudHsmFrontendService.ListHsms",
      body,
      options
    );
  }

  /** Lists all of the clients. */
  listLunaClients(
    body: ListLunaClientsRequest = {},
    options?: RequestOptions
  ): Promise<ListLunaClientsResponse> {
    return this.request<ListLunaClientsResponse>(
      "ListLunaClients",
      "/#X-Amz-Target=CloudHsmFrontendService.ListLunaClients",
      body,
      options
    );
  }

  /** Returns all tags for the specified CloudHSM resource. */
  listTagsForResource(
    body: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>(
      "ListTagsForResource",
      "/#X-Amz-Target=CloudHsmFrontendService.ListTagsForResource",
      body,
      options
    );
  }

  /** Modifies an existing high-availability partition group. */
  modifyHapg(body: ModifyHapgRequest, options?: RequestOptions): Promise<ModifyHapgResponse> {
    return this.request<ModifyHapgResponse>(
      "ModifyHapg",
      "/#X-Amz-Target=CloudHsmFrontendService.ModifyHapg",
      body,
      options
    );
  }

  /** Modifies an HSM. */
  modifyHsm(body: ModifyHsmRequest, options?: RequestOptions): Promise<ModifyHsmResponse> {
    return this.request<ModifyHsmResponse>(
      "ModifyHsm",
      "/#X-Amz-Target=CloudHsmFrontendService.ModifyHsm",
      body,
      options
    );
  }

  /** Modifies the certificate used by the client. */
  modifyLunaClient(
    body: ModifyLunaClientRequest,
    options?: RequestOptions
  ): Promise<ModifyLunaClientResponse> {
    return this.request<ModifyLunaClientResponse>(
      "ModifyLunaClient",
      "/#X-Amz-Target=CloudHsmFrontendService.ModifyLunaClient",
      body,
      options
    );
  }

  /** Removes one or more tags from the specified CloudHSM resource. */
  removeTagsFromResource(
    body: RemoveTagsFromResourceRequest,
    options?: RequestOptions
  ): Promise<RemoveTagsFromResourceResponse> {
    return this.request<RemoveTagsFromResourceResponse>(
      "RemoveTagsFromResource",
      "/#X-Amz-Target=CloudHsmFrontendService.RemoveTagsFromResource",
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CloudHsmClientConfig = {}): CloudHsmClient {
  return new CloudHsmClient(config);
}
