/**
 * Zero-dependency TypeScript SDK for the AWS Migration Hub API (2017-05-31).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose path selects the
 * operation via the `X-Amz-Target` header, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-awsmigrationhub-2017-05-31-openapi.json`.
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

/** Configuration for {@link MigrationHubClient}. */
export interface MigrationHubClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class MigrationHubApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;
  readonly body: unknown;

  constructor(message: string, status: number, code: string | undefined, body: unknown) {
    super(message);
    this.name = "MigrationHubApiError";
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://mgh.${DEFAULT_REGION}.amazonaws.com`;
/** AWS JSON protocol target prefix for this service. */
export const SERVICE_TARGET = "AWSMigrationHub";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Name of a progress update stream (migration tool namespace). */
export type ProgressUpdateStream = string;
/** Unique identifier of a migration task. */
export type MigrationTaskName = string;
/** Application Discovery Service configuration id. */
export type ApplicationId = string;
/** ARN of a created artifact. */
export type CreatedArtifactName = string;
/** Pagination token. */
export type Token = string;
/** Status of an application. */
export type ApplicationStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
/** Status of a migration task. */
export type Status = "NOT_STARTED" | "IN_PROGRESS" | "FAILED" | "COMPLETED";
/** Attribute type of a migrated resource. */
export type ResourceAttributeType =
  | "IPV4_ADDRESS"
  | "IPV6_ADDRESS"
  | "MAC_ADDRESS"
  | "FQDN"
  | "VM_MANAGER_ID"
  | "VM_MANAGED_OBJECT_REFERENCE"
  | "VM_NAME"
  | "VM_PATH"
  | "BIOS_ID"
  | "MOTHERBOARD_SERIAL_NUMBER";

/** An AWS resource associated with a migration task. */
export interface CreatedArtifact {
  Name: CreatedArtifactName;
  Description?: string;
}

/** A discovered on-premises resource. */
export interface DiscoveredResource {
  ConfigurationId: string;
  Description?: string;
}

/** Attribute associated with a migrated resource. */
export interface ResourceAttribute {
  Type: ResourceAttributeType;
  Value: string;
}

/** Task progress information. */
export interface Task {
  Status: Status;
  StatusDetail?: string;
  ProgressPercent?: number;
}

/** A migration task in a migration tool. */
export interface MigrationTask {
  ProgressUpdateStream?: ProgressUpdateStream;
  MigrationTaskName?: MigrationTaskName;
  Task?: Task;
  UpdateDateTime?: string;
  ResourceAttributeList?: ResourceAttribute[];
}

/** Summary row of a migration task. */
export interface MigrationTaskSummary {
  ProgressUpdateStream?: ProgressUpdateStream;
  MigrationTaskName?: MigrationTaskName;
  Status?: Status;
  ProgressPercent?: number;
  StatusDetail?: string;
  UpdateDateTime?: string;
}

/** Application state discovered through Migration Hub import or ADS. */
export interface ApplicationState {
  ApplicationId?: ApplicationId;
  ApplicationStatus?: ApplicationStatus;
  LastUpdatedTime?: string;
}

/** Summary of a progress update stream. */
export interface ProgressUpdateStreamSummary {
  ProgressUpdateStreamName?: ProgressUpdateStream;
}

export interface AssociateCreatedArtifactRequest extends JsonObject {
  ProgressUpdateStream: ProgressUpdateStream;
  MigrationTaskName: MigrationTaskName;
  CreatedArtifact: CreatedArtifact;
  DryRun?: boolean;
}

export type AssociateCreatedArtifactResponse = JsonObject;

export interface AssociateDiscoveredResourceRequest extends JsonObject {
  ProgressUpdateStream: ProgressUpdateStream;
  MigrationTaskName: MigrationTaskName;
  DiscoveredResource: DiscoveredResource;
  DryRun?: boolean;
}

export type AssociateDiscoveredResourceResponse = JsonObject;

export interface CreateProgressUpdateStreamRequest extends JsonObject {
  ProgressUpdateStreamName: ProgressUpdateStream;
  DryRun?: boolean;
}

export type CreateProgressUpdateStreamResponse = JsonObject;

export interface DeleteProgressUpdateStreamRequest extends JsonObject {
  ProgressUpdateStreamName: ProgressUpdateStream;
  DryRun?: boolean;
}

export type DeleteProgressUpdateStreamResponse = JsonObject;

export interface DescribeApplicationStateRequest extends JsonObject {
  ApplicationId: ApplicationId;
}

export interface DescribeApplicationStateResponse extends JsonObject {
  ApplicationStatus?: ApplicationStatus;
  LastUpdatedTime?: string;
}

export interface DescribeMigrationTaskRequest extends JsonObject {
  ProgressUpdateStream: ProgressUpdateStream;
  MigrationTaskName: MigrationTaskName;
}

export interface DescribeMigrationTaskResponse extends JsonObject {
  MigrationTask?: MigrationTask;
}

export interface DisassociateCreatedArtifactRequest extends JsonObject {
  ProgressUpdateStream: ProgressUpdateStream;
  MigrationTaskName: MigrationTaskName;
  CreatedArtifactName: CreatedArtifactName;
  DryRun?: boolean;
}

export type DisassociateCreatedArtifactResponse = JsonObject;

export interface DisassociateDiscoveredResourceRequest extends JsonObject {
  ProgressUpdateStream: ProgressUpdateStream;
  MigrationTaskName: MigrationTaskName;
  ConfigurationId: string;
  DryRun?: boolean;
}

export type DisassociateDiscoveredResourceResponse = JsonObject;

export interface ImportMigrationTaskRequest extends JsonObject {
  ProgressUpdateStream: ProgressUpdateStream;
  MigrationTaskName: MigrationTaskName;
  DryRun?: boolean;
}

export type ImportMigrationTaskResponse = JsonObject;

export interface ListApplicationStatesRequest extends JsonObject {
  ApplicationIds?: ApplicationId[];
  NextToken?: Token;
  MaxResults?: number;
}

export interface ListApplicationStatesResponse extends JsonObject {
  ApplicationStateList?: ApplicationState[];
  NextToken?: Token;
}

export interface ListCreatedArtifactsRequest extends JsonObject {
  ProgressUpdateStream: ProgressUpdateStream;
  MigrationTaskName: MigrationTaskName;
  NextToken?: Token;
  MaxResults?: number;
}

export interface ListCreatedArtifactsResponse extends JsonObject {
  NextToken?: Token;
  CreatedArtifactList?: CreatedArtifact[];
}

export interface ListDiscoveredResourcesRequest extends JsonObject {
  ProgressUpdateStream: ProgressUpdateStream;
  MigrationTaskName: MigrationTaskName;
  NextToken?: Token;
  MaxResults?: number;
}

export interface ListDiscoveredResourcesResponse extends JsonObject {
  NextToken?: Token;
  DiscoveredResourceList?: DiscoveredResource[];
}

export interface ListMigrationTasksRequest extends JsonObject {
  NextToken?: Token;
  MaxResults?: number;
  ResourceName?: string;
}

export interface ListMigrationTasksResponse extends JsonObject {
  NextToken?: Token;
  MigrationTaskSummaryList?: MigrationTaskSummary[];
}

export interface ListProgressUpdateStreamsRequest extends JsonObject {
  NextToken?: Token;
  MaxResults?: number;
}

export interface ListProgressUpdateStreamsResponse extends JsonObject {
  ProgressUpdateStreamSummaryList?: ProgressUpdateStreamSummary[];
  NextToken?: Token;
}

export interface NotifyApplicationStateRequest extends JsonObject {
  ApplicationId: ApplicationId;
  Status: ApplicationStatus;
  UpdateDateTime?: string;
  DryRun?: boolean;
}

export type NotifyApplicationStateResponse = JsonObject;

export interface NotifyMigrationTaskStateRequest extends JsonObject {
  ProgressUpdateStream: ProgressUpdateStream;
  MigrationTaskName: MigrationTaskName;
  Task: Task;
  UpdateDateTime: string;
  NextUpdateSeconds: number;
  DryRun?: boolean;
}

export type NotifyMigrationTaskStateResponse = JsonObject;

export interface PutResourceAttributesRequest extends JsonObject {
  ProgressUpdateStream: ProgressUpdateStream;
  MigrationTaskName: MigrationTaskName;
  ResourceAttributeList: ResourceAttribute[];
  DryRun?: boolean;
}

export type PutResourceAttributesResponse = JsonObject;

/**
 * Canonical operation id to OpenAPI path map. The paths are the literal keys of
 * the OpenAPI `paths` object, including the `X-Amz-Target` selector fragment.
 */
export const OPERATION_PATHS = {
  AssociateCreatedArtifact: "/#X-Amz-Target=AWSMigrationHub.AssociateCreatedArtifact",
  AssociateDiscoveredResource: "/#X-Amz-Target=AWSMigrationHub.AssociateDiscoveredResource",
  CreateProgressUpdateStream: "/#X-Amz-Target=AWSMigrationHub.CreateProgressUpdateStream",
  DeleteProgressUpdateStream: "/#X-Amz-Target=AWSMigrationHub.DeleteProgressUpdateStream",
  DescribeApplicationState: "/#X-Amz-Target=AWSMigrationHub.DescribeApplicationState",
  DescribeMigrationTask: "/#X-Amz-Target=AWSMigrationHub.DescribeMigrationTask",
  DisassociateCreatedArtifact: "/#X-Amz-Target=AWSMigrationHub.DisassociateCreatedArtifact",
  DisassociateDiscoveredResource:
    "/#X-Amz-Target=AWSMigrationHub.DisassociateDiscoveredResource",
  ImportMigrationTask: "/#X-Amz-Target=AWSMigrationHub.ImportMigrationTask",
  ListApplicationStates: "/#X-Amz-Target=AWSMigrationHub.ListApplicationStates",
  ListCreatedArtifacts: "/#X-Amz-Target=AWSMigrationHub.ListCreatedArtifacts",
  ListDiscoveredResources: "/#X-Amz-Target=AWSMigrationHub.ListDiscoveredResources",
  ListMigrationTasks: "/#X-Amz-Target=AWSMigrationHub.ListMigrationTasks",
  ListProgressUpdateStreams: "/#X-Amz-Target=AWSMigrationHub.ListProgressUpdateStreams",
  NotifyApplicationState: "/#X-Amz-Target=AWSMigrationHub.NotifyApplicationState",
  NotifyMigrationTaskState: "/#X-Amz-Target=AWSMigrationHub.NotifyMigrationTaskState",
  PutResourceAttributes: "/#X-Amz-Target=AWSMigrationHub.PutResourceAttributes",
} as const;

/** Operation ids supported by this SDK. */
export type OperationId = keyof typeof OPERATION_PATHS;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = Object.entries(OPERATION_PATHS).map(
  ([operationId, path]) => ({ method: "POST", path, operationId })
);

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

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object") {
    const record = body as Record<string, unknown>;
    const raw = record.__type ?? record.code ?? record.Code;
    if (typeof raw === "string") {
      const hash = raw.indexOf("#");
      return hash < 0 ? raw : raw.slice(hash + 1);
    }
  }
  return undefined;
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
 * Client for the AWS Migration Hub API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class MigrationHubClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: MigrationHubClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://mgh.${region}.amazonaws.com`).replace(/\/+$/, "");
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
    operationId: OperationId,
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
        headers.set("X-Amz-Target", `${SERVICE_TARGET}.${operationId}`);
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
        const code = errorCode(parsed);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new MigrationHubApiError(
          `HTTP ${response.status} for ${operationId}${code === undefined ? "" : ` (${code})`}`,
          response.status,
          code,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof MigrationHubApiError) {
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

  /** Associates a created artifact of an AWS cloud resource with a migration task. */
  associateCreatedArtifact(
    body: AssociateCreatedArtifactRequest,
    options?: RequestOptions
  ): Promise<AssociateCreatedArtifactResponse> {
    return this.request("AssociateCreatedArtifact", OPERATION_PATHS.AssociateCreatedArtifact, body, options);
  }

  /** Associates a discovered resource with a migration task. */
  associateDiscoveredResource(
    body: AssociateDiscoveredResourceRequest,
    options?: RequestOptions
  ): Promise<AssociateDiscoveredResourceResponse> {
    return this.request(
      "AssociateDiscoveredResource",
      OPERATION_PATHS.AssociateDiscoveredResource,
      body,
      options
    );
  }

  /** Creates a progress update stream namespace for a migration tool. */
  createProgressUpdateStream(
    body: CreateProgressUpdateStreamRequest,
    options?: RequestOptions
  ): Promise<CreateProgressUpdateStreamResponse> {
    return this.request(
      "CreateProgressUpdateStream",
      OPERATION_PATHS.CreateProgressUpdateStream,
      body,
      options
    );
  }

  /** Deletes a progress update stream and all of its tasks. */
  deleteProgressUpdateStream(
    body: DeleteProgressUpdateStreamRequest,
    options?: RequestOptions
  ): Promise<DeleteProgressUpdateStreamResponse> {
    return this.request(
      "DeleteProgressUpdateStream",
      OPERATION_PATHS.DeleteProgressUpdateStream,
      body,
      options
    );
  }

  /** Gets the migration status of an application. */
  describeApplicationState(
    body: DescribeApplicationStateRequest,
    options?: RequestOptions
  ): Promise<DescribeApplicationStateResponse> {
    return this.request(
      "DescribeApplicationState",
      OPERATION_PATHS.DescribeApplicationState,
      body,
      options
    );
  }

  /** Retrieves all attributes associated with a migration task. */
  describeMigrationTask(
    body: DescribeMigrationTaskRequest,
    options?: RequestOptions
  ): Promise<DescribeMigrationTaskResponse> {
    return this.request(
      "DescribeMigrationTask",
      OPERATION_PATHS.DescribeMigrationTask,
      body,
      options
    );
  }

  /** Disassociates a created artifact from a migration task. */
  disassociateCreatedArtifact(
    body: DisassociateCreatedArtifactRequest,
    options?: RequestOptions
  ): Promise<DisassociateCreatedArtifactResponse> {
    return this.request(
      "DisassociateCreatedArtifact",
      OPERATION_PATHS.DisassociateCreatedArtifact,
      body,
      options
    );
  }

  /** Disassociates a discovered resource from a migration task. */
  disassociateDiscoveredResource(
    body: DisassociateDiscoveredResourceRequest,
    options?: RequestOptions
  ): Promise<DisassociateDiscoveredResourceResponse> {
    return this.request(
      "DisassociateDiscoveredResource",
      OPERATION_PATHS.DisassociateDiscoveredResource,
      body,
      options
    );
  }

  /** Registers a new migration task with Migration Hub. */
  importMigrationTask(
    body: ImportMigrationTaskRequest,
    options?: RequestOptions
  ): Promise<ImportMigrationTaskResponse> {
    return this.request("ImportMigrationTask", OPERATION_PATHS.ImportMigrationTask, body, options);
  }

  /** Lists migration statuses for applications, optionally filtered by ids. */
  listApplicationStates(
    body: ListApplicationStatesRequest = {},
    options?: RequestOptions
  ): Promise<ListApplicationStatesResponse> {
    const path = appendQuery(OPERATION_PATHS.ListApplicationStates, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request("ListApplicationStates", path, body, options);
  }

  /** Lists created artifacts attached to a migration task. */
  listCreatedArtifacts(
    body: ListCreatedArtifactsRequest,
    options?: RequestOptions
  ): Promise<ListCreatedArtifactsResponse> {
    const path = appendQuery(OPERATION_PATHS.ListCreatedArtifacts, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request("ListCreatedArtifacts", path, body, options);
  }

  /** Lists discovered resources associated with a migration task. */
  listDiscoveredResources(
    body: ListDiscoveredResourcesRequest,
    options?: RequestOptions
  ): Promise<ListDiscoveredResourcesResponse> {
    const path = appendQuery(OPERATION_PATHS.ListDiscoveredResources, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request("ListDiscoveredResources", path, body, options);
  }

  /** Lists migration tasks for the account, optionally filtered by resource name. */
  listMigrationTasks(
    body: ListMigrationTasksRequest = {},
    options?: RequestOptions
  ): Promise<ListMigrationTasksResponse> {
    const path = appendQuery(OPERATION_PATHS.ListMigrationTasks, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request("ListMigrationTasks", path, body, options);
  }

  /** Lists progress update streams for the account. */
  listProgressUpdateStreams(
    body: ListProgressUpdateStreamsRequest = {},
    options?: RequestOptions
  ): Promise<ListProgressUpdateStreamsResponse> {
    const path = appendQuery(OPERATION_PATHS.ListProgressUpdateStreams, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request("ListProgressUpdateStreams", path, body, options);
  }

  /** Sets the migration state of an application. */
  notifyApplicationState(
    body: NotifyApplicationStateRequest,
    options?: RequestOptions
  ): Promise<NotifyApplicationStateResponse> {
    return this.request(
      "NotifyApplicationState",
      OPERATION_PATHS.NotifyApplicationState,
      body,
      options
    );
  }

  /** Notifies Migration Hub of the current status or progress of a migration task. */
  notifyMigrationTaskState(
    body: NotifyMigrationTaskStateRequest,
    options?: RequestOptions
  ): Promise<NotifyMigrationTaskStateResponse> {
    return this.request(
      "NotifyMigrationTaskState",
      OPERATION_PATHS.NotifyMigrationTaskState,
      body,
      options
    );
  }

  /** Provides identifying details of the resource being migrated. */
  putResourceAttributes(
    body: PutResourceAttributesRequest,
    options?: RequestOptions
  ): Promise<PutResourceAttributesResponse> {
    return this.request("PutResourceAttributes", OPERATION_PATHS.PutResourceAttributes, body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: MigrationHubClientConfig = {}): MigrationHubClient {
  return new MigrationHubClient(config);
}
