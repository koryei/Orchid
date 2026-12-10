/**
 * Zero-dependency TypeScript SDK for AWS Panorama (2019-07-24).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation of the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-panorama-2019-07-24-openapi.json`
 * is exposed as one typed method and listed in {@link SDK_ENDPOINTS}.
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

/** Configuration for {@link PanoramaClient}. */
export interface PanoramaClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class PanoramaApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "PanoramaApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default regional endpoint of the service. */
export const DEFAULT_BASE_URL = "https://panorama.us-east-1.amazonaws.com";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

type PathParams = Record<string, string | number | boolean>;
type QueryParams = Record<string, unknown>;

/** Identifier constrained to letters, digits, dash and underscore. */
export type ResourceId = string;
/** ARN of an AWS resource. */
export type ResourceArn = string;
/** Map of tag key to tag value. */
export type TagMap = Record<string, string>;
/** Opaque pagination token. */
export type NextToken = string;
/** ISO-8601 timestamp. */
export type TimeStamp = string;
/** Semantic version of a node package, for example `1.0`. */
export type PackageVersion = string;
/** Patch version of a node package. */
export type PatchVersion = string;
/** Status of an application instance deployment. */
export type ApplicationInstanceStatus =
  | "DEPLOYMENT_PENDING"
  | "DEPLOYMENT_REQUESTED"
  | "DEPLOYMENT_IN_PROGRESS"
  | "DEPLOYMENT_ERROR"
  | "DEPLOYMENT_SUCCEEDED"
  | "REMOVAL_PENDING"
  | "REMOVAL_REQUESTED"
  | "REMOVAL_IN_PROGRESS"
  | "REMOVAL_FAILED"
  | "REMOVAL_SUCCEEDED"
  | "DEPLOYMENT_FAILED";
/** Health of a running application instance. */
export type ApplicationInstanceHealthStatus = "RUNNING" | "ERROR" | "NOT_AVAILABLE";
/** Filter for {@link PanoramaClient.listApplicationInstances}. */
export type StatusFilter =
  | "DEPLOYMENT_SUCCEEDED"
  | "DEPLOYMENT_ERROR"
  | "REMOVAL_SUCCEEDED"
  | "REMOVAL_FAILED"
  | "PROCESSING_DEPLOYMENT"
  | "PROCESSING_REMOVAL"
  | "DEPLOYMENT_FAILED";
/** Aggregated status of a device. */
export type DeviceAggregatedStatus =
  | "ERROR"
  | "AWAITING_PROVISIONING"
  | "PENDING"
  | "FAILED"
  | "DELETING"
  | "ONLINE"
  | "OFFLINE"
  | "LEASE_EXPIRED"
  | "UPDATE_NEEDED"
  | "REBOOTING";
/** Column used to sort {@link PanoramaClient.listDevices}. */
export type ListDevicesSortBy = "DEVICE_ID" | "CREATED_TIME" | "NAME" | "DEVICE_AGGREGATED_STATUS";
/** Sort direction. */
export type SortOrder = "ASCENDING" | "DESCENDING";
/** Kind of job that can run on a device. */
export type JobType = "OTA" | "REBOOT";
/** Category of an application node. */
export type NodeCategory = "BUSINESS_LOGIC" | "ML_MODEL" | "MEDIA_SOURCE" | "MEDIA_SINK";
/** Signal sent to a node instance. */
export type NodeSignalValue = "PAUSE" | "RESUME";

/** A manifest payload: escaped JSON document under `PayloadData`. */
export interface ManifestPayload {
  PayloadData?: string;
}

/** Parameter overrides for an application manifest. */
export interface ManifestOverridesPayload {
  PayloadData?: string;
}

/** A device's network configuration. */
export interface NetworkPayload {
  Ethernet0?: EthernetPayload;
  Ethernet1?: EthernetPayload;
  Ntp?: NtpPayload;
}

/** Settings for one Ethernet port. */
export interface EthernetPayload {
  ConnectionType: "STATIC_IP" | "DHCP";
  StaticIpConnectionInfo?: StaticIpConnectionInfo;
}

/** Static IP settings for one Ethernet port. */
export interface StaticIpConnectionInfo {
  DefaultGateway: string;
  Dns: string[];
  IpAddress: string;
  Mask: string;
}

/** Network time protocol settings. */
export interface NtpPayload {
  NtpServers: string[];
}

/** Location in Amazon S3 used to read or write package artifacts. */
export interface S3Location {
  BucketName: string;
  ObjectKey: string;
  Region?: string;
}

/** Storage location allocated for one package. */
export interface StorageLocation {
  BinaryPrefixLocation: string;
  Bucket: string;
  GeneratedPrefixLocation: string;
  ManifestPrefixLocation: string;
  RepoPrefixLocation: string;
}

/** Over-the-air update configuration. */
export interface OTAJobConfig {
  AllowMajorVersionUpdate?: boolean;
  ImageVersion: string;
}

/** Configuration of a device job. */
export interface DeviceJobConfig {
  OTAJobConfig?: OTAJobConfig;
}

/** Tags attached to a job resource. */
export interface JobResourceTags {
  ResourceType: "PACKAGE";
  Tags: TagMap;
}

/** A job created for a device. */
export interface Job extends JsonObject {
  DeviceId?: ResourceId;
  JobId?: ResourceId;
}

/** A job summary attached to a device. */
export interface DeviceJob extends JsonObject {
  CreatedTime?: TimeStamp;
  DeviceId?: ResourceId;
  DeviceName?: string;
  JobId?: ResourceId;
  JobType?: JobType;
}

/** Latest job that ran on a device. */
export interface LatestDeviceJob {
  ImageVersion?: string;
  JobType?: JobType;
  Status?: string;
}

/** A device registered in the account. */
export interface Device extends JsonObject {
  Brand?: "AWS_PANORAMA" | "LENOVO";
  CreatedTime?: TimeStamp;
  CurrentSoftware?: string;
  Description?: string;
  DeviceAggregatedStatus?: DeviceAggregatedStatus;
  DeviceId?: ResourceId;
  LastUpdatedTime?: TimeStamp;
  LatestDeviceJob?: LatestDeviceJob;
  LeaseExpirationTime?: TimeStamp;
  Name?: string;
  ProvisioningStatus?: string;
  Tags?: TagMap;
  Type?: "PANORAMA_APPLIANCE_DEVELOPER_KIT" | "PANORAMA_APPLIANCE";
}

/** Reported runtime state of one application context. */
export interface ReportedRuntimeContextState {
  DesiredState: "RUNNING" | "STOPPED" | "REMOVED";
  DeviceReportedStatus: string;
  DeviceReportedTime: TimeStamp;
  RuntimeContextName: string;
}

/** An application instance deployed to a device. */
export interface ApplicationInstance extends JsonObject {
  ApplicationInstanceId?: ResourceId;
  Arn?: string;
  CreatedTime?: TimeStamp;
  DefaultRuntimeContextDevice?: ResourceId;
  DefaultRuntimeContextDeviceName?: string;
  Description?: string;
  HealthStatus?: ApplicationInstanceHealthStatus;
  Name?: string;
  RuntimeContextStates?: ReportedRuntimeContextState[];
  Status?: ApplicationInstanceStatus;
  StatusDescription?: string;
  Tags?: TagMap;
}

/** A node instance inside an application instance. */
export interface NodeInstance extends JsonObject {
  CurrentStatus: "RUNNING" | "ERROR" | "NOT_AVAILABLE" | "PAUSED";
  NodeId?: ResourceId;
  NodeInstanceId?: ResourceId;
  NodeName?: string;
  PackageName?: string;
  PackagePatchVersion?: string;
  PackageVersion?: string;
}

/** A package object referenced by an application instance. */
export interface PackageObject {
  Name: string;
  PackageVersion: PackageVersion;
  PatchVersion: PatchVersion;
}

/** A package summary. */
export interface PackageListItem extends JsonObject {
  Arn?: string;
  CreatedTime?: TimeStamp;
  PackageId?: string;
  PackageName?: string;
  Tags?: TagMap;
}

/** A job that imports a package version. */
export interface PackageImportJob extends JsonObject {
  CreatedTime?: TimeStamp;
  JobId?: ResourceId;
  JobType?: "NODE_PACKAGE_VERSION" | "MARKETPLACE_NODE_PACKAGE_VERSION";
  LastUpdatedTime?: TimeStamp;
  Status?: "PENDING" | "SUCCEEDED" | "FAILED";
  StatusMessage?: string;
}

/** A job that creates a camera stream node from a template. */
export interface NodeFromTemplateJob extends JsonObject {
  CreatedTime?: TimeStamp;
  JobId?: ResourceId;
  NodeName?: string;
  Status?: "PENDING" | "SUCCEEDED" | "FAILED";
  StatusMessage?: string;
  TemplateType?: "RTSP_CAMERA_STREAM";
}

/** An application node. */
export interface Node extends JsonObject {
  Category: NodeCategory;
  CreatedTime: TimeStamp;
  Description?: string;
  Name: string;
  NodeId: ResourceId;
  OwnerAccount?: string;
  PackageArn?: string;
  PackageId: string;
  PackageName: string;
  PackageVersion: PackageVersion;
  PatchVersion: PatchVersion;
}

/** A signal that pauses or resumes a node instance. */
export interface NodeSignal {
  NodeInstanceId: ResourceId;
  Signal: NodeSignalValue;
}

/**
 * Pagination parameters shared by every list operation.
 *
 * The upstream document declares both the modelled lowercase parameters and
 * legacy string-typed `MaxResults` / `NextToken` aliases, so both spellings are
 * accepted and forwarded verbatim as query parameters.
 */
export interface PageParams {
  maxResults?: number;
  nextToken?: NextToken;
  MaxResults?: string | number;
  NextToken?: string;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/application-instances", operationId: "CreateApplicationInstance" },
  { method: "GET", path: "/application-instances", operationId: "ListApplicationInstances" },
  { method: "POST", path: "/jobs", operationId: "CreateJobForDevices" },
  { method: "GET", path: "/jobs", operationId: "ListDevicesJobs" },
  { method: "POST", path: "/packages/template-job", operationId: "CreateNodeFromTemplateJob" },
  { method: "GET", path: "/packages/template-job", operationId: "ListNodeFromTemplateJobs" },
  { method: "POST", path: "/packages", operationId: "CreatePackage" },
  { method: "GET", path: "/packages", operationId: "ListPackages" },
  { method: "POST", path: "/packages/import-jobs", operationId: "CreatePackageImportJob" },
  { method: "GET", path: "/packages/import-jobs", operationId: "ListPackageImportJobs" },
  { method: "DELETE", path: "/devices/{DeviceId}", operationId: "DeleteDevice" },
  { method: "GET", path: "/devices/{DeviceId}", operationId: "DescribeDevice" },
  { method: "PUT", path: "/devices/{DeviceId}", operationId: "UpdateDeviceMetadata" },
  { method: "DELETE", path: "/packages/{PackageId}", operationId: "DeletePackage" },
  {
    method: "DELETE",
    path: "/packages/{PackageId}/versions/{PackageVersion}/patch/{PatchVersion}",
    operationId: "DeregisterPackageVersion",
  },
  {
    method: "PUT",
    path: "/packages/{PackageId}/versions/{PackageVersion}/patch/{PatchVersion}",
    operationId: "RegisterPackageVersion",
  },
  {
    method: "GET",
    path: "/application-instances/{ApplicationInstanceId}",
    operationId: "DescribeApplicationInstance",
  },
  {
    method: "DELETE",
    path: "/application-instances/{ApplicationInstanceId}",
    operationId: "RemoveApplicationInstance",
  },
  {
    method: "GET",
    path: "/application-instances/{ApplicationInstanceId}/details",
    operationId: "DescribeApplicationInstanceDetails",
  },
  { method: "GET", path: "/jobs/{JobId}", operationId: "DescribeDeviceJob" },
  { method: "GET", path: "/nodes/{NodeId}", operationId: "DescribeNode" },
  {
    method: "GET",
    path: "/packages/template-job/{JobId}",
    operationId: "DescribeNodeFromTemplateJob",
  },
  { method: "GET", path: "/packages/metadata/{PackageId}", operationId: "DescribePackage" },
  {
    method: "GET",
    path: "/packages/import-jobs/{JobId}",
    operationId: "DescribePackageImportJob",
  },
  {
    method: "GET",
    path: "/packages/metadata/{PackageId}/versions/{PackageVersion}",
    operationId: "DescribePackageVersion",
  },
  {
    method: "GET",
    path: "/application-instances/{ApplicationInstanceId}/package-dependencies",
    operationId: "ListApplicationInstanceDependencies",
  },
  {
    method: "GET",
    path: "/application-instances/{ApplicationInstanceId}/node-instances",
    operationId: "ListApplicationInstanceNodeInstances",
  },
  { method: "GET", path: "/devices", operationId: "ListDevices" },
  { method: "POST", path: "/devices", operationId: "ProvisionDevice" },
  { method: "GET", path: "/nodes", operationId: "ListNodes" },
  { method: "GET", path: "/tags/{ResourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{ResourceArn}", operationId: "TagResource" },
  {
    method: "PUT",
    path: "/application-instances/{ApplicationInstanceId}/node-signals",
    operationId: "SignalApplicationInstanceNodeInstances",
  },
  { method: "DELETE", path: "/tags/{ResourceArn}#tagKeys", operationId: "UntagResource" },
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
 * Client for AWS Panorama.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class PanoramaClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: PanoramaClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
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
    method: string,
    path: string,
    body?: unknown,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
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
        throw new PanoramaApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof PanoramaApiError) {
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

  private call<T>(
    operationId: string,
    method: string,
    template: string,
    opts?: { path?: PathParams; query?: QueryParams; body?: unknown; options?: RequestOptions }
  ): Promise<T> {
    const path = appendQuery(fillPath(template, opts?.path), opts?.query ?? {});
    return this.request<T>(operationId, method, path, opts?.body, opts?.options);
  }

  /** Creates an application instance and deploys it to a device. */
  createApplicationInstance(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<{ ApplicationInstanceId?: ResourceId }> {
    return this.call("CreateApplicationInstance", "POST", "/application-instances", {
      body,
      options,
    });
  }

  /** Returns a list of application instances. */
  listApplicationInstances(
    params?: PageParams & { deviceId?: ResourceId; statusFilter?: StatusFilter },
    options?: RequestOptions
  ): Promise<{ ApplicationInstances?: ApplicationInstance[]; NextToken?: NextToken }> {
    return this.call("ListApplicationInstances", "GET", "/application-instances", {
      query: { ...params },
      options,
    });
  }

  /** Creates a job to run on a device, such as a software update or reboot. */
  createJobForDevices(
    body: { DeviceIds: ResourceId[]; DeviceJobConfig?: DeviceJobConfig; JobType: JobType },
    options?: RequestOptions
  ): Promise<{ Jobs?: Job[] }> {
    return this.call("CreateJobForDevices", "POST", "/jobs", { body, options });
  }

  /** Returns a list of jobs. */
  listDevicesJobs(
    params?: PageParams & { DeviceId?: ResourceId },
    options?: RequestOptions
  ): Promise<{ DeviceJobs?: DeviceJob[]; NextToken?: NextToken }> {
    return this.call("ListDevicesJobs", "GET", "/jobs", { query: { ...params }, options });
  }

  /** Creates a camera stream node from a template. */
  createNodeFromTemplateJob(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<{ JobId?: ResourceId }> {
    return this.call("CreateNodeFromTemplateJob", "POST", "/packages/template-job", {
      body,
      options,
    });
  }

  /** Returns a list of camera stream node jobs. */
  listNodeFromTemplateJobs(
    params?: PageParams,
    options?: RequestOptions
  ): Promise<{ NextToken?: NextToken; NodeFromTemplateJobs?: NodeFromTemplateJob[] }> {
    return this.call("ListNodeFromTemplateJobs", "GET", "/packages/template-job", {
      query: { ...params },
      options,
    });
  }

  /** Creates a package and a storage location in an Amazon S3 access point. */
  createPackage(
    body: { PackageName: string; Tags?: TagMap },
    options?: RequestOptions
  ): Promise<{ Arn?: string; PackageId?: string; StorageLocation?: StorageLocation }> {
    return this.call("CreatePackage", "POST", "/packages", { body, options });
  }

  /** Returns a list of packages. */
  listPackages(
    params?: PageParams,
    options?: RequestOptions
  ): Promise<{ NextToken?: NextToken; Packages?: PackageListItem[] }> {
    return this.call("ListPackages", "GET", "/packages", { query: { ...params }, options });
  }

  /** Imports a node package. */
  createPackageImportJob(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<{ JobId?: ResourceId }> {
    return this.call("CreatePackageImportJob", "POST", "/packages/import-jobs", {
      body,
      options,
    });
  }

  /** Returns a list of package import jobs. */
  listPackageImportJobs(
    params?: PageParams,
    options?: RequestOptions
  ): Promise<{ NextToken?: NextToken; PackageImportJobs?: PackageImportJob[] }> {
    return this.call("ListPackageImportJobs", "GET", "/packages/import-jobs", {
      query: { ...params },
      options,
    });
  }

  /** Deletes a device. */
  deleteDevice(deviceId: ResourceId, options?: RequestOptions): Promise<{ DeviceId?: ResourceId }> {
    return this.call("DeleteDevice", "DELETE", "/devices/{DeviceId}", {
      path: { DeviceId: deviceId },
      options,
    });
  }

  /** Returns information about a device. */
  describeDevice(deviceId: ResourceId, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeDevice", "GET", "/devices/{DeviceId}", {
      path: { DeviceId: deviceId },
      options,
    });
  }

  /** Updates a device's metadata. */
  updateDeviceMetadata(
    deviceId: ResourceId,
    body?: { Description?: string },
    options?: RequestOptions
  ): Promise<{ DeviceId?: ResourceId }> {
    return this.call("UpdateDeviceMetadata", "PUT", "/devices/{DeviceId}", {
      path: { DeviceId: deviceId },
      body,
      options,
    });
  }

  /** Deletes a package. */
  deletePackage(
    packageId: string,
    params?: { ForceDelete?: boolean },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DeletePackage", "DELETE", "/packages/{PackageId}", {
      path: { PackageId: packageId },
      query: { ...params },
      options,
    });
  }

  /** Deregisters a package version. */
  deregisterPackageVersion(
    ids: { PackageId: string; PackageVersion: PackageVersion; PatchVersion: PatchVersion },
    params?: { OwnerAccount?: string; UpdatedLatestPatchVersion?: PatchVersion },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call(
      "DeregisterPackageVersion",
      "DELETE",
      "/packages/{PackageId}/versions/{PackageVersion}/patch/{PatchVersion}",
      { path: { ...ids }, query: { ...params }, options }
    );
  }

  /** Registers a package version. */
  registerPackageVersion(
    ids: { PackageId: string; PackageVersion: PackageVersion; PatchVersion: PatchVersion },
    body?: { MarkLatest?: boolean; OwnerAccount?: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call(
      "RegisterPackageVersion",
      "PUT",
      "/packages/{PackageId}/versions/{PackageVersion}/patch/{PatchVersion}",
      { path: { ...ids }, body, options }
    );
  }

  /** Returns information about an application instance on a device. */
  describeApplicationInstance(
    applicationInstanceId: ResourceId,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call(
      "DescribeApplicationInstance",
      "GET",
      "/application-instances/{ApplicationInstanceId}",
      { path: { ApplicationInstanceId: applicationInstanceId }, options }
    );
  }

  /** Removes an application instance. */
  removeApplicationInstance(
    applicationInstanceId: ResourceId,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call(
      "RemoveApplicationInstance",
      "DELETE",
      "/application-instances/{ApplicationInstanceId}",
      { path: { ApplicationInstanceId: applicationInstanceId }, options }
    );
  }

  /** Returns an application instance's configuration manifest. */
  describeApplicationInstanceDetails(
    applicationInstanceId: ResourceId,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call(
      "DescribeApplicationInstanceDetails",
      "GET",
      "/application-instances/{ApplicationInstanceId}/details",
      { path: { ApplicationInstanceId: applicationInstanceId }, options }
    );
  }

  /** Returns information about a device job. */
  describeDeviceJob(jobId: ResourceId, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeDeviceJob", "GET", "/jobs/{JobId}", {
      path: { JobId: jobId },
      options,
    });
  }

  /** Returns information about a node. */
  describeNode(
    nodeId: string,
    params?: { OwnerAccount?: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeNode", "GET", "/nodes/{NodeId}", {
      path: { NodeId: nodeId },
      query: { ...params },
      options,
    });
  }

  /** Returns information about a camera stream node creation job. */
  describeNodeFromTemplateJob(jobId: ResourceId, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeNodeFromTemplateJob", "GET", "/packages/template-job/{JobId}", {
      path: { JobId: jobId },
      options,
    });
  }

  /** Returns information about a package. */
  describePackage(packageId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribePackage", "GET", "/packages/metadata/{PackageId}", {
      path: { PackageId: packageId },
      options,
    });
  }

  /** Returns information about a package import job. */
  describePackageImportJob(jobId: ResourceId, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribePackageImportJob", "GET", "/packages/import-jobs/{JobId}", {
      path: { JobId: jobId },
      options,
    });
  }

  /** Returns information about a package version. */
  describePackageVersion(
    ids: { PackageId: string; PackageVersion: PackageVersion },
    params?: { OwnerAccount?: string; PatchVersion?: PatchVersion },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call(
      "DescribePackageVersion",
      "GET",
      "/packages/metadata/{PackageId}/versions/{PackageVersion}",
      { path: { ...ids }, query: { ...params }, options }
    );
  }

  /** Returns a list of application instance dependencies. */
  listApplicationInstanceDependencies(
    applicationInstanceId: ResourceId,
    params?: PageParams,
    options?: RequestOptions
  ): Promise<{ NextToken?: NextToken; PackageObjects?: PackageObject[] }> {
    return this.call(
      "ListApplicationInstanceDependencies",
      "GET",
      "/application-instances/{ApplicationInstanceId}/package-dependencies",
      { path: { ApplicationInstanceId: applicationInstanceId }, query: { ...params }, options }
    );
  }

  /** Returns a list of application node instances. */
  listApplicationInstanceNodeInstances(
    applicationInstanceId: ResourceId,
    params?: PageParams,
    options?: RequestOptions
  ): Promise<{ NextToken?: NextToken; NodeInstances?: NodeInstance[] }> {
    return this.call(
      "ListApplicationInstanceNodeInstances",
      "GET",
      "/application-instances/{ApplicationInstanceId}/node-instances",
      { path: { ApplicationInstanceId: applicationInstanceId }, query: { ...params }, options }
    );
  }

  /** Returns a list of devices. */
  listDevices(
    params?: {
      DeviceAggregatedStatusFilter?: DeviceAggregatedStatus;
      MaxResults?: number;
      NameFilter?: string;
      NextToken?: NextToken;
      SortBy?: ListDevicesSortBy;
      SortOrder?: SortOrder;
    },
    options?: RequestOptions
  ): Promise<{ Devices?: Device[]; NextToken?: NextToken }> {
    return this.call("ListDevices", "GET", "/devices", { query: { ...params }, options });
  }

  /** Creates a device and returns a configuration archive. */
  provisionDevice(
    body: {
      Description?: string;
      Name: string;
      NetworkingConfiguration?: NetworkPayload;
      Tags?: TagMap;
    },
    options?: RequestOptions
  ): Promise<{
    Arn?: string;
    Certificates?: string;
    DeviceId?: ResourceId;
    IotThingName?: string;
    Status?: string;
  }> {
    return this.call("ProvisionDevice", "POST", "/devices", { body, options });
  }

  /** Returns a list of nodes. */
  listNodes(
    params?: PageParams & {
      category?: NodeCategory;
      ownerAccount?: string;
      packageName?: string;
      packageVersion?: PackageVersion;
      patchVersion?: PatchVersion;
    },
    options?: RequestOptions
  ): Promise<{ NextToken?: NextToken; Nodes?: Node[] }> {
    return this.call("ListNodes", "GET", "/nodes", { query: { ...params }, options });
  }

  /** Returns a list of tags for a resource. */
  listTagsForResource(
    resourceArn: ResourceArn,
    options?: RequestOptions
  ): Promise<{ Tags?: TagMap }> {
    return this.call("ListTagsForResource", "GET", "/tags/{ResourceArn}", {
      path: { ResourceArn: resourceArn },
      options,
    });
  }

  /** Tags a resource. */
  tagResource(
    resourceArn: ResourceArn,
    body: { Tags: TagMap },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("TagResource", "POST", "/tags/{ResourceArn}", {
      path: { ResourceArn: resourceArn },
      body,
      options,
    });
  }

  /** Signals camera nodes to stop or resume. */
  signalApplicationInstanceNodeInstances(
    applicationInstanceId: ResourceId,
    body: { NodeSignals: NodeSignal[] },
    options?: RequestOptions
  ): Promise<{ ApplicationInstanceId?: ResourceId }> {
    return this.call(
      "SignalApplicationInstanceNodeInstances",
      "PUT",
      "/application-instances/{ApplicationInstanceId}/node-signals",
      { path: { ApplicationInstanceId: applicationInstanceId }, body, options }
    );
  }

  /** Removes tags from a resource. */
  untagResource(
    resourceArn: ResourceArn,
    tagKeys: string[],
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("UntagResource", "DELETE", "/tags/{ResourceArn}#tagKeys", {
      path: { ResourceArn: resourceArn },
      query: { tagKeys },
      options,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: PanoramaClientConfig = {}): PanoramaClient {
  return new PanoramaClient(config);
}
