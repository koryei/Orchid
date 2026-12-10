/**
 * Zero-dependency TypeScript SDK for the AWS Backup Gateway API (2021-01-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose path selects the
 * operation, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-backup-gateway-2021-01-01-openapi.json`.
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

/** Configuration for {@link BackupGatewayClient}. */
export interface BackupGatewayClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class BackupGatewayApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "BackupGatewayApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://backup-gateway.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "BackupOnPremises_v20210101";

/** Amazon Resource Name of a gateway. */
export type GatewayArn = string;
/** Amazon Resource Name of a hypervisor or server. */
export type ServerArn = string;
/** Amazon Resource Name of any backup gateway resource. */
export type ResourceArn = string;
/** Amazon Resource Name of an IAM role. */
export type IamRoleArn = string;
/** Amazon Resource Name of a KMS key. */
export type KmsKeyArn = string;
/** Amazon Resource Name of a CloudWatch log group. */
export type LogGroupArn = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Display name of a gateway, hypervisor or virtual machine. */
export type Name = string;
/** Server host, an IP address or fully-qualified domain name. */
export type Host = string;
/** Hypervisor login user name. */
export type Username = string;
/** Hypervisor login password. */
export type Password = string;
/** Type of gateway. */
export type GatewayType = "BACKUP_VM";
/** Current state of a hypervisor. */
export type HypervisorState = "PENDING" | "ONLINE" | "OFFLINE" | "ERROR";
/** Status of a metadata sync run. */
export type SyncMetadataStatus =
  | "CREATED"
  | "RUNNING"
  | "FAILED"
  | "PARTIALLY_FAILED"
  | "SUCCEEDED";

/** A key-value pair used to manage, filter and search for resources. */
export interface Tag {
  Key: string;
  Value: string;
}

/** A gateway discovered by Backup Gateway. */
export interface Gateway {
  GatewayArn?: GatewayArn;
  GatewayDisplayName?: Name;
  GatewayType?: GatewayType;
  HypervisorId?: string;
  LastSeenTime?: string;
}

/** Weekly or monthly maintenance window of a gateway. */
export interface MaintenanceStartTime {
  DayOfMonth?: number;
  DayOfWeek?: number;
  HourOfDay: number;
  MinuteOfHour: number;
}

/** Full details of a gateway. */
export interface GatewayDetails {
  GatewayArn?: GatewayArn;
  GatewayDisplayName?: Name;
  GatewayType?: GatewayType;
  HypervisorId?: string;
  LastSeenTime?: string;
  MaintenanceStartTime?: MaintenanceStartTime;
  NextUpdateAvailabilityTime?: string;
  VpcEndpoint?: string;
}

/** One bandwidth rate limit interval of a gateway schedule. */
export interface BandwidthRateLimitInterval {
  AverageUploadRateLimitInBitsPerSec?: number;
  DaysOfWeek: number[];
  EndHourOfDay: number;
  EndMinuteOfHour: number;
  StartHourOfDay: number;
  StartMinuteOfHour: number;
}

/** A hypervisor's permissions that the gateway connects through. */
export interface Hypervisor {
  Host?: Host;
  HypervisorArn?: ServerArn;
  KmsKeyArn?: KmsKeyArn;
  Name?: Name;
  State?: HypervisorState;
}

/** Full details of a hypervisor. */
export interface HypervisorDetails {
  Host?: Host;
  HypervisorArn?: ServerArn;
  KmsKeyArn?: KmsKeyArn;
  LastSuccessfulMetadataSyncTime?: string;
  LatestMetadataSyncStatus?: SyncMetadataStatus;
  LatestMetadataSyncStatusMessage?: string;
  LogGroupArn?: LogGroupArn;
  Name?: Name;
  State?: HypervisorState;
}

/** A VMware tag attached to a virtual machine. */
export interface VmwareTag {
  VmwareCategory?: string;
  VmwareTagDescription?: string;
  VmwareTagName?: string;
}

/** Mapping of a VMware tag to an AWS tag. */
export interface VmwareToAwsTagMapping {
  AwsTagKey: string;
  AwsTagValue: string;
  VmwareCategory: string;
  VmwareTagName: string;
}

/** A virtual machine that lives on a hypervisor. */
export interface VirtualMachine {
  HostName?: Name;
  HypervisorId?: string;
  LastBackupDate?: string;
  Name?: Name;
  Path?: string;
  ResourceArn?: ResourceArn;
}

/** Full details of a virtual machine. */
export interface VirtualMachineDetails {
  HostName?: Name;
  HypervisorId?: string;
  LastBackupDate?: string;
  Name?: Name;
  Path?: string;
  ResourceArn?: ResourceArn;
  VmwareTags?: VmwareTag[];
}

export interface AssociateGatewayToServerRequest extends JsonObject {
  GatewayArn: GatewayArn;
  ServerArn: ServerArn;
}
export interface AssociateGatewayToServerResponse extends JsonObject {
  GatewayArn?: GatewayArn;
}

export interface CreateGatewayRequest extends JsonObject {
  ActivationKey: string;
  GatewayDisplayName: Name;
  GatewayType: GatewayType;
  Tags?: Tag[];
}
export interface CreateGatewayResponse extends JsonObject {
  GatewayArn?: GatewayArn;
}

export interface DeleteGatewayRequest extends JsonObject {
  GatewayArn: GatewayArn;
}
export interface DeleteGatewayResponse extends JsonObject {
  GatewayArn?: GatewayArn;
}

export interface DeleteHypervisorRequest extends JsonObject {
  HypervisorArn: ServerArn;
}
export interface DeleteHypervisorResponse extends JsonObject {
  HypervisorArn?: ServerArn;
}

export interface DisassociateGatewayFromServerRequest extends JsonObject {
  GatewayArn: GatewayArn;
}
export interface DisassociateGatewayFromServerResponse extends JsonObject {
  GatewayArn?: GatewayArn;
}

export interface GetBandwidthRateLimitScheduleRequest extends JsonObject {
  GatewayArn: GatewayArn;
}
export interface GetBandwidthRateLimitScheduleResponse extends JsonObject {
  BandwidthRateLimitIntervals?: BandwidthRateLimitInterval[];
  GatewayArn?: GatewayArn;
}

export interface GetGatewayRequest extends JsonObject {
  GatewayArn: GatewayArn;
}
export interface GetGatewayResponse extends JsonObject {
  Gateway?: GatewayDetails;
}

export interface GetHypervisorRequest extends JsonObject {
  HypervisorArn: ServerArn;
}
export interface GetHypervisorResponse extends JsonObject {
  Hypervisor?: HypervisorDetails;
}

export interface GetHypervisorPropertyMappingsRequest extends JsonObject {
  HypervisorArn: ServerArn;
}
export interface GetHypervisorPropertyMappingsResponse extends JsonObject {
  HypervisorArn?: ServerArn;
  IamRoleArn?: IamRoleArn;
  VmwareToAwsTagMappings?: VmwareToAwsTagMapping[];
}

export interface GetVirtualMachineRequest extends JsonObject {
  ResourceArn: ResourceArn;
}
export interface GetVirtualMachineResponse extends JsonObject {
  VirtualMachine?: VirtualMachineDetails;
}

export interface ImportHypervisorConfigurationRequest extends JsonObject {
  Host: Host;
  KmsKeyArn?: KmsKeyArn;
  Name: Name;
  Password?: Password;
  Tags?: Tag[];
  Username?: Username;
}
export interface ImportHypervisorConfigurationResponse extends JsonObject {
  HypervisorArn?: ServerArn;
}

export interface ListGatewaysRequest extends JsonObject {
  MaxResults?: number;
  NextToken?: NextToken;
}
export interface ListGatewaysResponse extends JsonObject {
  Gateways?: Gateway[];
  NextToken?: NextToken;
}

export interface ListHypervisorsRequest extends JsonObject {
  MaxResults?: number;
  NextToken?: NextToken;
}
export interface ListHypervisorsResponse extends JsonObject {
  Hypervisors?: Hypervisor[];
  NextToken?: NextToken;
}

export interface ListTagsForResourceRequest extends JsonObject {
  ResourceArn: ResourceArn;
}
export interface ListTagsForResourceResponse extends JsonObject {
  ResourceArn?: ResourceArn;
  Tags?: Tag[];
}

export interface ListVirtualMachinesRequest extends JsonObject {
  HypervisorArn?: ServerArn;
  MaxResults?: number;
  NextToken?: NextToken;
}
export interface ListVirtualMachinesResponse extends JsonObject {
  NextToken?: NextToken;
  VirtualMachines?: VirtualMachine[];
}

export interface PutBandwidthRateLimitScheduleRequest extends JsonObject {
  BandwidthRateLimitIntervals: BandwidthRateLimitInterval[];
  GatewayArn: GatewayArn;
}
export interface PutBandwidthRateLimitScheduleResponse extends JsonObject {
  GatewayArn?: GatewayArn;
}

export interface PutHypervisorPropertyMappingsRequest extends JsonObject {
  HypervisorArn: ServerArn;
  IamRoleArn: IamRoleArn;
  VmwareToAwsTagMappings: VmwareToAwsTagMapping[];
}
export interface PutHypervisorPropertyMappingsResponse extends JsonObject {
  HypervisorArn?: ServerArn;
}

export interface PutMaintenanceStartTimeRequest extends JsonObject {
  DayOfMonth?: number;
  DayOfWeek?: number;
  GatewayArn: GatewayArn;
  HourOfDay: number;
  MinuteOfHour: number;
}
export interface PutMaintenanceStartTimeResponse extends JsonObject {
  GatewayArn?: GatewayArn;
}

export interface StartVirtualMachinesMetadataSyncRequest extends JsonObject {
  HypervisorArn: ServerArn;
}
export interface StartVirtualMachinesMetadataSyncResponse extends JsonObject {
  HypervisorArn?: ServerArn;
}

export interface TagResourceRequest extends JsonObject {
  ResourceARN: ResourceArn;
  Tags: Tag[];
}
export interface TagResourceResponse extends JsonObject {
  ResourceARN?: ResourceArn;
}

export interface TestHypervisorConfigurationRequest extends JsonObject {
  GatewayArn: GatewayArn;
  Host: Host;
  Password?: Password;
  Username?: Username;
}
export type TestHypervisorConfigurationResponse = JsonObject;

export interface UntagResourceRequest extends JsonObject {
  ResourceARN: ResourceArn;
  TagKeys: string[];
}
export interface UntagResourceResponse extends JsonObject {
  ResourceARN?: ResourceArn;
}

export interface UpdateGatewayInformationRequest extends JsonObject {
  GatewayArn: GatewayArn;
  GatewayDisplayName?: Name;
}
export interface UpdateGatewayInformationResponse extends JsonObject {
  GatewayArn?: GatewayArn;
}

export interface UpdateGatewaySoftwareNowRequest extends JsonObject {
  GatewayArn: GatewayArn;
}
export interface UpdateGatewaySoftwareNowResponse extends JsonObject {
  GatewayArn?: GatewayArn;
}

export interface UpdateHypervisorRequest extends JsonObject {
  Host?: Host;
  HypervisorArn: ServerArn;
  LogGroupArn?: LogGroupArn;
  Name?: Name;
  Password?: Password;
  Username?: Username;
}
export interface UpdateHypervisorResponse extends JsonObject {
  HypervisorArn?: ServerArn;
}

function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: targetPath("AssociateGatewayToServer"),
    operationId: "AssociateGatewayToServer",
  },
  { method: "POST", path: targetPath("CreateGateway"), operationId: "CreateGateway" },
  { method: "POST", path: targetPath("DeleteGateway"), operationId: "DeleteGateway" },
  { method: "POST", path: targetPath("DeleteHypervisor"), operationId: "DeleteHypervisor" },
  {
    method: "POST",
    path: targetPath("DisassociateGatewayFromServer"),
    operationId: "DisassociateGatewayFromServer",
  },
  {
    method: "POST",
    path: targetPath("GetBandwidthRateLimitSchedule"),
    operationId: "GetBandwidthRateLimitSchedule",
  },
  { method: "POST", path: targetPath("GetGateway"), operationId: "GetGateway" },
  { method: "POST", path: targetPath("GetHypervisor"), operationId: "GetHypervisor" },
  {
    method: "POST",
    path: targetPath("GetHypervisorPropertyMappings"),
    operationId: "GetHypervisorPropertyMappings",
  },
  { method: "POST", path: targetPath("GetVirtualMachine"), operationId: "GetVirtualMachine" },
  {
    method: "POST",
    path: targetPath("ImportHypervisorConfiguration"),
    operationId: "ImportHypervisorConfiguration",
  },
  { method: "POST", path: targetPath("ListGateways"), operationId: "ListGateways" },
  { method: "POST", path: targetPath("ListHypervisors"), operationId: "ListHypervisors" },
  {
    method: "POST",
    path: targetPath("ListTagsForResource"),
    operationId: "ListTagsForResource",
  },
  { method: "POST", path: targetPath("ListVirtualMachines"), operationId: "ListVirtualMachines" },
  {
    method: "POST",
    path: targetPath("PutBandwidthRateLimitSchedule"),
    operationId: "PutBandwidthRateLimitSchedule",
  },
  {
    method: "POST",
    path: targetPath("PutHypervisorPropertyMappings"),
    operationId: "PutHypervisorPropertyMappings",
  },
  {
    method: "POST",
    path: targetPath("PutMaintenanceStartTime"),
    operationId: "PutMaintenanceStartTime",
  },
  {
    method: "POST",
    path: targetPath("StartVirtualMachinesMetadataSync"),
    operationId: "StartVirtualMachinesMetadataSync",
  },
  { method: "POST", path: targetPath("TagResource"), operationId: "TagResource" },
  {
    method: "POST",
    path: targetPath("TestHypervisorConfiguration"),
    operationId: "TestHypervisorConfiguration",
  },
  { method: "POST", path: targetPath("UntagResource"), operationId: "UntagResource" },
  {
    method: "POST",
    path: targetPath("UpdateGatewayInformation"),
    operationId: "UpdateGatewayInformation",
  },
  {
    method: "POST",
    path: targetPath("UpdateGatewaySoftwareNow"),
    operationId: "UpdateGatewaySoftwareNow",
  },
  { method: "POST", path: targetPath("UpdateHypervisor"), operationId: "UpdateHypervisor" },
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

/**
 * Client for the AWS Backup Gateway API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class BackupGatewayClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: BackupGatewayClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://backup-gateway.${region}.amazonaws.com`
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
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new BackupGatewayApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof BackupGatewayApiError) {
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

  /** Associates a backup gateway with your server. */
  associateGatewayToServer(
    body: AssociateGatewayToServerRequest,
    options?: RequestOptions
  ): Promise<AssociateGatewayToServerResponse> {
    return this.request<AssociateGatewayToServerResponse>(
      "AssociateGatewayToServer",
      targetPath("AssociateGatewayToServer"),
      body,
      options
    );
  }

  /** Creates a backup gateway. */
  createGateway(
    body: CreateGatewayRequest,
    options?: RequestOptions
  ): Promise<CreateGatewayResponse> {
    return this.request<CreateGatewayResponse>(
      "CreateGateway",
      targetPath("CreateGateway"),
      body,
      options
    );
  }

  /** Deletes a backup gateway. */
  deleteGateway(
    body: DeleteGatewayRequest,
    options?: RequestOptions
  ): Promise<DeleteGatewayResponse> {
    return this.request<DeleteGatewayResponse>(
      "DeleteGateway",
      targetPath("DeleteGateway"),
      body,
      options
    );
  }

  /** Deletes a hypervisor. */
  deleteHypervisor(
    body: DeleteHypervisorRequest,
    options?: RequestOptions
  ): Promise<DeleteHypervisorResponse> {
    return this.request<DeleteHypervisorResponse>(
      "DeleteHypervisor",
      targetPath("DeleteHypervisor"),
      body,
      options
    );
  }

  /** Disassociates a backup gateway from the specified server. */
  disassociateGatewayFromServer(
    body: DisassociateGatewayFromServerRequest,
    options?: RequestOptions
  ): Promise<DisassociateGatewayFromServerResponse> {
    return this.request<DisassociateGatewayFromServerResponse>(
      "DisassociateGatewayFromServer",
      targetPath("DisassociateGatewayFromServer"),
      body,
      options
    );
  }

  /** Retrieves the bandwidth rate limit schedule for a specified gateway. */
  getBandwidthRateLimitSchedule(
    body: GetBandwidthRateLimitScheduleRequest,
    options?: RequestOptions
  ): Promise<GetBandwidthRateLimitScheduleResponse> {
    return this.request<GetBandwidthRateLimitScheduleResponse>(
      "GetBandwidthRateLimitSchedule",
      targetPath("GetBandwidthRateLimitSchedule"),
      body,
      options
    );
  }

  /** Returns a gateway by its Amazon Resource Name (ARN). */
  getGateway(body: GetGatewayRequest, options?: RequestOptions): Promise<GetGatewayResponse> {
    return this.request<GetGatewayResponse>(
      "GetGateway",
      targetPath("GetGateway"),
      body,
      options
    );
  }

  /** Returns information about the specified hypervisor. */
  getHypervisor(
    body: GetHypervisorRequest,
    options?: RequestOptions
  ): Promise<GetHypervisorResponse> {
    return this.request<GetHypervisorResponse>(
      "GetHypervisor",
      targetPath("GetHypervisor"),
      body,
      options
    );
  }

  /** Retrieves the property mappings for the specified hypervisor. */
  getHypervisorPropertyMappings(
    body: GetHypervisorPropertyMappingsRequest,
    options?: RequestOptions
  ): Promise<GetHypervisorPropertyMappingsResponse> {
    return this.request<GetHypervisorPropertyMappingsResponse>(
      "GetHypervisorPropertyMappings",
      targetPath("GetHypervisorPropertyMappings"),
      body,
      options
    );
  }

  /** Returns a virtual machine by its Amazon Resource Name (ARN). */
  getVirtualMachine(
    body: GetVirtualMachineRequest,
    options?: RequestOptions
  ): Promise<GetVirtualMachineResponse> {
    return this.request<GetVirtualMachineResponse>(
      "GetVirtualMachine",
      targetPath("GetVirtualMachine"),
      body,
      options
    );
  }

  /** Connects a hypervisor by importing its configuration. */
  importHypervisorConfiguration(
    body: ImportHypervisorConfigurationRequest,
    options?: RequestOptions
  ): Promise<ImportHypervisorConfigurationResponse> {
    return this.request<ImportHypervisorConfigurationResponse>(
      "ImportHypervisorConfiguration",
      targetPath("ImportHypervisorConfiguration"),
      body,
      options
    );
  }

  /** Lists backup gateways owned by the account in the region. */
  listGateways(
    body: ListGatewaysRequest = {},
    options?: RequestOptions
  ): Promise<ListGatewaysResponse> {
    const path = appendQuery(targetPath("ListGateways"), {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListGatewaysResponse>("ListGateways", path, body, options);
  }

  /** Lists your hypervisors. */
  listHypervisors(
    body: ListHypervisorsRequest = {},
    options?: RequestOptions
  ): Promise<ListHypervisorsResponse> {
    const path = appendQuery(targetPath("ListHypervisors"), {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListHypervisorsResponse>("ListHypervisors", path, body, options);
  }

  /** Lists the tags applied to the resource identified by its ARN. */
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

  /** Lists your virtual machines. */
  listVirtualMachines(
    body: ListVirtualMachinesRequest = {},
    options?: RequestOptions
  ): Promise<ListVirtualMachinesResponse> {
    const path = appendQuery(targetPath("ListVirtualMachines"), {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListVirtualMachinesResponse>("ListVirtualMachines", path, body, options);
  }

  /** Sets the bandwidth rate limit schedule for a specified gateway. */
  putBandwidthRateLimitSchedule(
    body: PutBandwidthRateLimitScheduleRequest,
    options?: RequestOptions
  ): Promise<PutBandwidthRateLimitScheduleResponse> {
    return this.request<PutBandwidthRateLimitScheduleResponse>(
      "PutBandwidthRateLimitSchedule",
      targetPath("PutBandwidthRateLimitSchedule"),
      body,
      options
    );
  }

  /** Sets the property mappings for the specified hypervisor. */
  putHypervisorPropertyMappings(
    body: PutHypervisorPropertyMappingsRequest,
    options?: RequestOptions
  ): Promise<PutHypervisorPropertyMappingsResponse> {
    return this.request<PutHypervisorPropertyMappingsResponse>(
      "PutHypervisorPropertyMappings",
      targetPath("PutHypervisorPropertyMappings"),
      body,
      options
    );
  }

  /** Sets the maintenance start time for a gateway. */
  putMaintenanceStartTime(
    body: PutMaintenanceStartTimeRequest,
    options?: RequestOptions
  ): Promise<PutMaintenanceStartTimeResponse> {
    return this.request<PutMaintenanceStartTimeResponse>(
      "PutMaintenanceStartTime",
      targetPath("PutMaintenanceStartTime"),
      body,
      options
    );
  }

  /** Requests a metadata sync for the specified virtual machines. */
  startVirtualMachinesMetadataSync(
    body: StartVirtualMachinesMetadataSyncRequest,
    options?: RequestOptions
  ): Promise<StartVirtualMachinesMetadataSyncResponse> {
    return this.request<StartVirtualMachinesMetadataSyncResponse>(
      "StartVirtualMachinesMetadataSync",
      targetPath("StartVirtualMachinesMetadataSync"),
      body,
      options
    );
  }

  /** Tags the resource. */
  tagResource(body: TagResourceRequest, options?: RequestOptions): Promise<TagResourceResponse> {
    return this.request<TagResourceResponse>(
      "TagResource",
      targetPath("TagResource"),
      body,
      options
    );
  }

  /** Tests a hypervisor configuration for connectivity. */
  testHypervisorConfiguration(
    body: TestHypervisorConfigurationRequest,
    options?: RequestOptions
  ): Promise<TestHypervisorConfigurationResponse> {
    return this.request<TestHypervisorConfigurationResponse>(
      "TestHypervisorConfiguration",
      targetPath("TestHypervisorConfiguration"),
      body,
      options
    );
  }

  /** Removes tags from the resource. */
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

  /** Updates a gateway's name. */
  updateGatewayInformation(
    body: UpdateGatewayInformationRequest,
    options?: RequestOptions
  ): Promise<UpdateGatewayInformationResponse> {
    return this.request<UpdateGatewayInformationResponse>(
      "UpdateGatewayInformation",
      targetPath("UpdateGatewayInformation"),
      body,
      options
    );
  }

  /** Updates the gateway virtual machine software. */
  updateGatewaySoftwareNow(
    body: UpdateGatewaySoftwareNowRequest,
    options?: RequestOptions
  ): Promise<UpdateGatewaySoftwareNowResponse> {
    return this.request<UpdateGatewaySoftwareNowResponse>(
      "UpdateGatewaySoftwareNow",
      targetPath("UpdateGatewaySoftwareNow"),
      body,
      options
    );
  }

  /** Updates a hypervisor's metadata. */
  updateHypervisor(
    body: UpdateHypervisorRequest,
    options?: RequestOptions
  ): Promise<UpdateHypervisorResponse> {
    return this.request<UpdateHypervisorResponse>(
      "UpdateHypervisor",
      targetPath("UpdateHypervisor"),
      body,
      options
    );
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Creates a client with the given configuration. */
export function createClient(config: BackupGatewayClientConfig = {}): BackupGatewayClient {
  return new BackupGatewayClient(config);
}
