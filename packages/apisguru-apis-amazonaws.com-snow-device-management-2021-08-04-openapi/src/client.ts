/**
 * Zero-dependency TypeScript SDK for AWS Snow Device Management
 * (2021-08-04).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation mirrors one entry of the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-snow-device-management-2021-08-04-openapi.json`.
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

/** Configuration for {@link SnowDeviceManagementClient}. */
export interface SnowDeviceManagementClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class SnowDeviceManagementApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SnowDeviceManagementApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://snow-device-management.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Map of tag key to tag value. */
export type TagMap = Record<string, string>;
/** Execution state reported by the service. */
export type ExecutionState =
  | "QUEUED"
  | "IN_PROGRESS"
  | "CANCELED"
  | "FAILED"
  | "SUCCEEDED"
  | "REJECTED"
  | "TIMED_OUT";
/** Task state reported by the service. */
export type TaskState = "IN_PROGRESS" | "CANCELED" | "COMPLETED";
/** Lock state of a device. */
export type UnlockState = "UNLOCKED" | "LOCKED" | "UNLOCKING";
/** Attachment state of an Amazon EBS volume. */
export type AttachmentStatus = "ATTACHING" | "ATTACHED" | "DETACHING" | "DETACHED";
/** Physical connector type of a network interface. */
export type PhysicalConnectorType = "RJ45" | "SFP_PLUS" | "QSFP" | "RJ45_2" | "WIFI";
/** How an IP address is assigned. */
export type IpAddressAssignment = "DHCP" | "STATIC";
/** Current state name of an Amazon EC2 instance. */
export type InstanceStateName =
  | "PENDING"
  | "RUNNING"
  | "SHUTTING_DOWN"
  | "TERMINATED"
  | "STOPPING"
  | "STOPPED";

/** The physical capacity of a Snow Family device. */
export interface Capacity {
  available?: number;
  name?: string;
  total?: number;
  unit?: string;
  used?: number;
}

/** The command given to the device to execute. */
export interface Command {
  reboot?: JsonObject;
  unlock?: JsonObject;
}

/** The options for how a device's CPU is configured. */
export interface CpuOptions {
  coreCount?: number;
  threadsPerCore?: number;
}

/** Parameters used to set up an Amazon EBS volume in a block device mapping. */
export interface EbsInstanceBlockDevice {
  attachTime?: string;
  deleteOnTermination?: boolean;
  status?: AttachmentStatus;
  volumeId?: string;
}

/** The description of a block device mapping. */
export interface InstanceBlockDeviceMapping {
  deviceName?: string;
  ebs?: EbsInstanceBlockDevice;
}

/** Information about a security group of the device. */
export interface SecurityGroupIdentifier {
  groupId?: string;
  groupName?: string;
}

/** The description of the current state of an instance. */
export interface InstanceState {
  code?: number;
  name?: InstanceStateName;
}

/** The description of an Amazon EC2 instance. */
export interface Instance {
  amiLaunchIndex?: number;
  blockDeviceMappings?: InstanceBlockDeviceMapping[];
  cpuOptions?: CpuOptions;
  createdAt?: string;
  imageId?: string;
  instanceId?: string;
  instanceType?: string;
  privateIpAddress?: string;
  publicIpAddress?: string;
  rootDeviceName?: string;
  securityGroups?: SecurityGroupIdentifier[];
  state?: InstanceState;
  updatedAt?: string;
}

/** Details about an instance on a managed device. */
export interface InstanceSummary {
  instance?: Instance;
  lastUpdatedAt?: string;
}

/** The details about a physical network interface for the device. */
export interface PhysicalNetworkInterface {
  defaultGateway?: string;
  ipAddress?: string;
  ipAddressAssignment?: IpAddressAssignment;
  macAddress?: string;
  netmask?: string;
  physicalConnectorType?: PhysicalConnectorType;
  physicalNetworkInterfaceId?: string;
}

/** Information about the software on the device. */
export interface SoftwareInformation {
  installState?: string;
  installedVersion?: string;
  installingVersion?: string;
}

/** Identifying information about a device. */
export interface DeviceSummary {
  associatedWithJob?: string;
  managedDeviceArn?: string;
  managedDeviceId?: string;
  tags?: TagMap;
}

/** A summary of a resource available on the device. */
export interface ResourceSummary {
  arn?: string;
  id?: string;
  resourceType: string;
}

/** The summary of a task execution on a specified device. */
export interface ExecutionSummary {
  executionId?: string;
  managedDeviceId?: string;
  state?: ExecutionState;
  taskId?: string;
}

/** Information about the task assigned to one or many devices. */
export interface TaskSummary {
  state?: TaskState;
  tags?: TagMap;
  taskArn?: string;
  taskId: string;
}

/** Output of {@link SnowDeviceManagementClient.cancelTask}. */
export interface CancelTaskOutput {
  taskId?: string;
}

/** Input of {@link SnowDeviceManagementClient.createTask}. */
export interface CreateTaskInput {
  clientToken?: string;
  command: Command;
  description?: string;
  tags?: TagMap;
  targets: string[];
}

/** Output of {@link SnowDeviceManagementClient.createTask}. */
export interface CreateTaskOutput {
  taskArn?: string;
  taskId?: string;
}

/** Output of {@link SnowDeviceManagementClient.describeDevice}. */
export interface DescribeDeviceOutput {
  associatedWithJob?: string;
  deviceCapacities?: Capacity[];
  deviceState?: UnlockState;
  deviceType?: string;
  lastReachedOutAt?: string;
  lastUpdatedAt?: string;
  managedDeviceArn?: string;
  managedDeviceId?: string;
  physicalNetworkInterfaces?: PhysicalNetworkInterface[];
  software?: SoftwareInformation;
  tags?: TagMap;
}

/** Input of {@link SnowDeviceManagementClient.describeDeviceEc2Instances}. */
export interface DescribeDeviceEc2Input {
  instanceIds: string[];
}

/** Output of {@link SnowDeviceManagementClient.describeDeviceEc2Instances}. */
export interface DescribeDeviceEc2Output {
  instances?: InstanceSummary[];
}

/** Output of {@link SnowDeviceManagementClient.describeExecution}. */
export interface DescribeExecutionOutput {
  executionId?: string;
  lastUpdatedAt?: string;
  managedDeviceId?: string;
  startedAt?: string;
  state?: ExecutionState;
  taskId?: string;
}

/** Output of {@link SnowDeviceManagementClient.describeTask}. */
export interface DescribeTaskOutput {
  completedAt?: string;
  createdAt?: string;
  description?: string;
  lastUpdatedAt?: string;
  state?: TaskState;
  tags?: TagMap;
  targets?: string[];
  taskArn?: string;
  taskId?: string;
}

/** Output of {@link SnowDeviceManagementClient.listDeviceResources}. */
export interface ListDeviceResourcesOutput {
  nextToken?: string;
  resources?: ResourceSummary[];
}

/** Output of {@link SnowDeviceManagementClient.listDevices}. */
export interface ListDevicesOutput {
  devices?: DeviceSummary[];
  nextToken?: string;
}

/** Output of {@link SnowDeviceManagementClient.listExecutions}. */
export interface ListExecutionsOutput {
  executions?: ExecutionSummary[];
  nextToken?: string;
}

/** Output of {@link SnowDeviceManagementClient.listTagsForResource}. */
export interface ListTagsForResourceOutput {
  tags?: TagMap;
}

/** Output of {@link SnowDeviceManagementClient.listTasks}. */
export interface ListTasksOutput {
  nextToken?: string;
  tasks?: TaskSummary[];
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/task/{taskId}/cancel", operationId: "CancelTask" },
  { method: "POST", path: "/task", operationId: "CreateTask" },
  {
    method: "POST",
    path: "/managed-device/{managedDeviceId}/describe",
    operationId: "DescribeDevice",
  },
  {
    method: "POST",
    path: "/managed-device/{managedDeviceId}/resources/ec2/describe",
    operationId: "DescribeDeviceEc2Instances",
  },
  {
    method: "POST",
    path: "/task/{taskId}/execution/{managedDeviceId}",
    operationId: "DescribeExecution",
  },
  { method: "POST", path: "/task/{taskId}", operationId: "DescribeTask" },
  {
    method: "GET",
    path: "/managed-device/{managedDeviceId}/resources",
    operationId: "ListDeviceResources",
  },
  { method: "GET", path: "/managed-devices", operationId: "ListDevices" },
  { method: "GET", path: "/executions#taskId", operationId: "ListExecutions" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "GET", path: "/tasks", operationId: "ListTasks" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
];

/** One entry of {@link SDK_ENDPOINTS}. */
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

/** Substitutes `{name}` placeholders with already-encoded values. */
function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^{}]+)\}/g, (whole: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${name}" for ${template}`);
    }
    return value;
  });
}

/** Encodes an identifier for use as a single path segment. */
export function segment(value: string): string {
  return encodeURIComponent(value);
}

/** Request shape for operations carrying a JSON body. */
interface CallSpec {
  operationId: string;
  method: string;
  path: string;
  body?: unknown;
  query?: Record<string, string | number | boolean | string[] | undefined>;
  options?: RequestOptions;
}

/**
 * Client for the AWS Snow Device Management API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class SnowDeviceManagementClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SnowDeviceManagementClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://snow-device-management.${region}.amazonaws.com`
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

  private async call<T>(spec: CallSpec): Promise<T> {
    const path = appendQuery(spec.path, spec.query ?? {});
    const url = this.buildUrl(path);
    const payload = spec.body === undefined ? undefined : JSON.stringify(spec.body);
    const external = spec.options?.signal ?? this.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(spec.options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: spec.method,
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
        throw new SnowDeviceManagementApiError(
          `HTTP ${response.status} for ${spec.operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof SnowDeviceManagementApiError) {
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
    throw new SnowDeviceManagementApiError(`Retries exhausted for ${spec.operationId}`, 0, undefined);
  }

  /** Sends a cancel request for a task that is still queued. */
  cancelTask(taskId: string, options?: RequestOptions): Promise<CancelTaskOutput> {
    return this.call<CancelTaskOutput>({
      operationId: "CancelTask",
      method: "POST",
      path: fillPath("/task/{taskId}/cancel", { taskId: segment(taskId) }),
      options,
    });
  }

  /** Instructs one or more devices to start a task. */
  createTask(body: CreateTaskInput, options?: RequestOptions): Promise<CreateTaskOutput> {
    return this.call<CreateTaskOutput>({
      operationId: "CreateTask",
      method: "POST",
      path: "/task",
      body,
      options,
    });
  }

  /** Checks device-specific information such as type, software and lock state. */
  describeDevice(managedDeviceId: string, options?: RequestOptions): Promise<DescribeDeviceOutput> {
    return this.call<DescribeDeviceOutput>({
      operationId: "DescribeDevice",
      method: "POST",
      path: fillPath("/managed-device/{managedDeviceId}/describe", {
        managedDeviceId: segment(managedDeviceId),
      }),
      options,
    });
  }

  /** Checks the current state of the Amazon EC2 instances on a device. */
  describeDeviceEc2Instances(
    managedDeviceId: string,
    body: DescribeDeviceEc2Input,
    options?: RequestOptions
  ): Promise<DescribeDeviceEc2Output> {
    return this.call<DescribeDeviceEc2Output>({
      operationId: "DescribeDeviceEc2Instances",
      method: "POST",
      path: fillPath("/managed-device/{managedDeviceId}/resources/ec2/describe", {
        managedDeviceId: segment(managedDeviceId),
      }),
      body,
      options,
    });
  }

  /** Checks the status of a remote task running on a target device. */
  describeExecution(
    taskId: string,
    managedDeviceId: string,
    options?: RequestOptions
  ): Promise<DescribeExecutionOutput> {
    return this.call<DescribeExecutionOutput>({
      operationId: "DescribeExecution",
      method: "POST",
      path: fillPath("/task/{taskId}/execution/{managedDeviceId}", {
        taskId: segment(taskId),
        managedDeviceId: segment(managedDeviceId),
      }),
      options,
    });
  }

  /** Checks the metadata for a given task. */
  describeTask(taskId: string, options?: RequestOptions): Promise<DescribeTaskOutput> {
    return this.call<DescribeTaskOutput>({
      operationId: "DescribeTask",
      method: "POST",
      path: fillPath("/task/{taskId}", { taskId: segment(taskId) }),
      options,
    });
  }

  /** Lists the AWS resources available for a device. */
  listDeviceResources(
    managedDeviceId: string,
    query: { maxResults?: number; nextToken?: string; type?: string } = {},
    options?: RequestOptions
  ): Promise<ListDeviceResourcesOutput> {
    return this.call<ListDeviceResourcesOutput>({
      operationId: "ListDeviceResources",
      method: "GET",
      path: fillPath("/managed-device/{managedDeviceId}/resources", {
        managedDeviceId: segment(managedDeviceId),
      }),
      query,
      options,
    });
  }

  /** Lists all devices with Snow Device Management enabled in the region. */
  listDevices(
    query: { jobId?: string; maxResults?: number; nextToken?: string } = {},
    options?: RequestOptions
  ): Promise<ListDevicesOutput> {
    return this.call<ListDevicesOutput>({
      operationId: "ListDevices",
      method: "GET",
      path: "/managed-devices",
      query,
      options,
    });
  }

  /** Returns the status of tasks for one or more target devices. */
  listExecutions(
    query: {
      taskId: string;
      maxResults?: number;
      nextToken?: string;
      state?: ExecutionState;
    },
    options?: RequestOptions
  ): Promise<ListExecutionsOutput> {
    return this.call<ListExecutionsOutput>({
      operationId: "ListExecutions",
      method: "GET",
      path: "/executions#taskId",
      query,
      options,
    });
  }

  /** Returns a list of tags for a managed device or task. */
  listTagsForResource(
    resourceArn: string,
    options?: RequestOptions
  ): Promise<ListTagsForResourceOutput> {
    return this.call<ListTagsForResourceOutput>({
      operationId: "ListTagsForResource",
      method: "GET",
      path: fillPath("/tags/{resourceArn}", { resourceArn }),
      options,
    });
  }

  /** Adds or replaces tags on a device or task. */
  tagResource(
    resourceArn: string,
    body: { tags: TagMap },
    options?: RequestOptions
  ): Promise<void> {
    return this.call<void>({
      operationId: "TagResource",
      method: "POST",
      path: fillPath("/tags/{resourceArn}", { resourceArn }),
      body,
      options,
    });
  }

  /** Returns a list of tasks that can be filtered by state. */
  listTasks(
    query: { maxResults?: number; nextToken?: string; state?: TaskState } = {},
    options?: RequestOptions
  ): Promise<ListTasksOutput> {
    return this.call<ListTasksOutput>({
      operationId: "ListTasks",
      method: "GET",
      path: "/tasks",
      query,
      options,
    });
  }

  /** Removes tags from a device or task. */
  untagResource(
    resourceArn: string,
    tagKeys: string[],
    options?: RequestOptions
  ): Promise<void> {
    return this.call<void>({
      operationId: "UntagResource",
      method: "DELETE",
      path: fillPath("/tags/{resourceArn}#tagKeys", { resourceArn }),
      query: { tagKeys },
      options,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: SnowDeviceManagementClientConfig = {}
): SnowDeviceManagementClient {
  return new SnowDeviceManagementClient(config);
}
