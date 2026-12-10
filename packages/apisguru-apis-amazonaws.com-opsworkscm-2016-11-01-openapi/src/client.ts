/**
 * Zero-dependency TypeScript SDK for AWS OpsWorks CM (2016-11-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests follow the AWS JSON 1.1 protocol: every operation
 * is a POST to the service root with an `X-Amz-Target` header naming the
 * operation and a JSON body.
 */
import { appendQuery } from "./query";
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

/** Configuration for {@link OpsWorksCmClient}. */
export interface OpsWorksCmClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class OpsWorksCmApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "OpsWorksCmApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://opsworks-cm.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "OpsWorksCM_V2016_11_01";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Free-form string bounded to 10000 characters. */
export type String_ = string;
/** Whole number. */
export type Integer = number;
/** Boolean flag. */
export type Boolean_ = boolean;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Name of a server: starts with a letter, then letters, digits or hyphens. */
export type ServerName = string;
/** Name of a node managed by a server. */
export type NodeName = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Maximum number of results returned by a paginated call. */
export type MaxResults = number;
/** Identifier of a server backup. */
export type BackupId = string;
/** Name of an engine attribute. */
export type AttributeName = string;
/** Value of an engine attribute. */
export type AttributeValue = string;
/** Amazon Resource Name of an OpsWorks CM resource. */
export type AwssOpsWorksCmResourceArn = string;
/** Token returned by node association requests. */
export type NodeAssociationStatusToken = string;

/** Status of a backup. */
export type BackupStatus = "IN_PROGRESS" | "OK" | "FAILED" | "DELETING";
/** Kind of a backup. */
export type BackupType = "AUTOMATED" | "MANUAL";
/** Status of a node association or disassociation request. */
export type NodeAssociationStatus = "SUCCESS" | "FAILED" | "IN_PROGRESS";
/** Status of the most recent maintenance run. */
export type MaintenanceStatus = "SUCCESS" | "FAILED";
/** Lifecycle status of a server. */
export type ServerStatus =
  | "BACKING_UP"
  | "CONNECTION_LOST"
  | "CREATING"
  | "DELETING"
  | "MODIFYING"
  | "FAILED"
  | "HEALTHY"
  | "RUNNING"
  | "RESTORING"
  | "SETUP"
  | "UNDER_MAINTENANCE"
  | "UNHEALTHY"
  | "TERMINATED";

/** A name and value pair that is specific to the engine of the server. */
export interface EngineAttribute {
  Name?: string;
  Value?: string;
}

/** A list of engine attributes. */
export type EngineAttributes = EngineAttribute[];

/** A map that contains tag keys and tag values. */
export interface Tag {
  Key: string;
  Value: string;
}

/** A list of tags. */
export type TagList = Tag[];

/** Keys of tags. */
export type TagKeyList = string[];

/** A list of strings. */
export type Strings = string[];

/** Stores one account attribute, such as a server or backup limit. */
export interface AccountAttribute {
  Name?: string;
  Maximum?: Integer;
  Used?: Integer;
}

/** A list of individual account attributes. */
export type AccountAttributes = AccountAttribute[];

/** Describes a single backup. */
export interface Backup {
  BackupArn?: string;
  BackupId?: BackupId;
  BackupType?: BackupType;
  CreatedAt?: Timestamp;
  Description?: string;
  Engine?: string;
  EngineModel?: string;
  EngineVersion?: string;
  InstanceProfileArn?: string;
  InstanceType?: string;
  KeyPair?: string;
  PreferredBackupWindow?: string;
  PreferredMaintenanceWindow?: string;
  S3DataSize?: Integer;
  S3DataUrl?: string;
  S3LogUrl?: string;
  SecurityGroupIds?: Strings;
  ServerName?: ServerName;
  ServiceRoleArn?: string;
  Status?: BackupStatus;
  StatusDescription?: string;
  SubnetIds?: Strings;
  ToolsVersion?: string;
  UserArn?: string;
}

/** A list of backups. */
export type Backups = Backup[];

/** Describes a configuration management server. */
export interface Server {
  AssociatePublicIpAddress?: Boolean_;
  BackupRetentionCount?: Integer;
  ServerName?: string;
  CreatedAt?: Timestamp;
  CloudFormationStackArn?: string;
  CustomDomain?: string;
  DisableAutomatedBackup?: Boolean_;
  Endpoint?: string;
  Engine?: string;
  EngineModel?: string;
  EngineAttributes?: EngineAttributes;
  EngineVersion?: string;
  InstanceProfileArn?: string;
  InstanceType?: string;
  KeyPair?: string;
  MaintenanceStatus?: MaintenanceStatus;
  PreferredMaintenanceWindow?: string;
  PreferredBackupWindow?: string;
  SecurityGroupIds?: Strings;
  ServiceRoleArn?: string;
  Status?: ServerStatus;
  StatusReason?: string;
  SubnetIds?: Strings;
  ServerArn?: string;
}

/** A list of servers. */
export type Servers = Server[];

/** An event related to a server, such as the start of maintenance or backup. */
export interface ServerEvent {
  CreatedAt?: Timestamp;
  ServerName?: string;
  Message?: string;
  LogUrl?: string;
}

/** A list of server events. */
export type ServerEvents = ServerEvent[];

export interface AssociateNodeRequest extends JsonObject {
  ServerName: ServerName;
  NodeName: NodeName;
  EngineAttributes: EngineAttributes;
}

export interface AssociateNodeResponse extends JsonObject {
  NodeAssociationStatusToken?: NodeAssociationStatusToken;
}

export interface CreateBackupRequest extends JsonObject {
  ServerName: ServerName;
  Description?: string;
  Tags?: TagList;
}

export interface CreateBackupResponse extends JsonObject {
  Backup?: Backup;
}

export interface CreateServerRequest extends JsonObject {
  AssociatePublicIpAddress?: Boolean_;
  CustomDomain?: string;
  CustomCertificate?: string;
  CustomPrivateKey?: string;
  DisableAutomatedBackup?: Boolean_;
  Engine: string;
  EngineModel?: string;
  EngineVersion?: string;
  EngineAttributes?: EngineAttributes;
  BackupRetentionCount?: number;
  ServerName: ServerName;
  InstanceProfileArn: string;
  InstanceType: string;
  KeyPair?: string;
  PreferredMaintenanceWindow?: string;
  PreferredBackupWindow?: string;
  SecurityGroupIds?: Strings;
  ServiceRoleArn: string;
  SubnetIds?: Strings;
  Tags?: TagList;
  BackupId?: BackupId;
}

export interface CreateServerResponse extends JsonObject {
  Server?: Server;
}

export interface DeleteBackupRequest extends JsonObject {
  BackupId: BackupId;
}

export type DeleteBackupResponse = JsonObject;

export interface DeleteServerRequest extends JsonObject {
  ServerName: ServerName;
}

export type DeleteServerResponse = JsonObject;

export type DescribeAccountAttributesRequest = JsonObject;

export interface DescribeAccountAttributesResponse extends JsonObject {
  Attributes?: AccountAttributes;
}

export interface DescribeBackupsRequest extends JsonObject {
  BackupId?: BackupId;
  ServerName?: ServerName;
  NextToken?: NextToken;
  MaxResults?: MaxResults;
}

export interface DescribeBackupsResponse extends JsonObject {
  Backups?: Backups;
  NextToken?: string;
}

export interface DescribeEventsRequest extends JsonObject {
  ServerName: ServerName;
  NextToken?: NextToken;
  MaxResults?: MaxResults;
}

export interface DescribeEventsResponse extends JsonObject {
  ServerEvents?: ServerEvents;
  NextToken?: string;
}

export interface DescribeNodeAssociationStatusRequest extends JsonObject {
  NodeAssociationStatusToken: NodeAssociationStatusToken;
  ServerName: ServerName;
}

export interface DescribeNodeAssociationStatusResponse extends JsonObject {
  NodeAssociationStatus?: NodeAssociationStatus;
  EngineAttributes?: EngineAttributes;
}

export interface DescribeServersRequest extends JsonObject {
  ServerName?: ServerName;
  NextToken?: NextToken;
  MaxResults?: MaxResults;
}

export interface DescribeServersResponse extends JsonObject {
  Servers?: Servers;
  NextToken?: string;
}

export interface DisassociateNodeRequest extends JsonObject {
  ServerName: ServerName;
  NodeName: NodeName;
  EngineAttributes?: EngineAttributes;
}

export interface DisassociateNodeResponse extends JsonObject {
  NodeAssociationStatusToken?: NodeAssociationStatusToken;
}

export interface ExportServerEngineAttributeRequest extends JsonObject {
  ExportAttributeName: string;
  ServerName: ServerName;
  InputAttributes?: EngineAttributes;
}

export interface ExportServerEngineAttributeResponse extends JsonObject {
  EngineAttribute?: EngineAttribute;
  ServerName?: ServerName;
}

export interface ListTagsForResourceRequest extends JsonObject {
  ResourceArn: AwssOpsWorksCmResourceArn;
  NextToken?: NextToken;
  MaxResults?: MaxResults;
}

export interface ListTagsForResourceResponse extends JsonObject {
  Tags?: TagList;
  NextToken?: NextToken;
}

export interface RestoreServerRequest extends JsonObject {
  BackupId: BackupId;
  ServerName: ServerName;
  InstanceType?: string;
  KeyPair?: string;
}

export interface RestoreServerResponse extends JsonObject {
  Server?: Server;
}

export interface StartMaintenanceRequest extends JsonObject {
  ServerName: ServerName;
  EngineAttributes?: EngineAttributes;
}

export interface StartMaintenanceResponse extends JsonObject {
  Server?: Server;
}

export interface TagResourceRequest extends JsonObject {
  ResourceArn: AwssOpsWorksCmResourceArn;
  Tags: TagList;
}

export type TagResourceResponse = JsonObject;

export interface UntagResourceRequest extends JsonObject {
  ResourceArn: AwssOpsWorksCmResourceArn;
  TagKeys: TagKeyList;
}

export type UntagResourceResponse = JsonObject;

export interface UpdateServerRequest extends JsonObject {
  DisableAutomatedBackup?: Boolean_;
  BackupRetentionCount?: Integer;
  ServerName: ServerName;
  PreferredMaintenanceWindow?: string;
  PreferredBackupWindow?: string;
}

export interface UpdateServerResponse extends JsonObject {
  Server?: Server;
}

export interface UpdateServerEngineAttributesRequest extends JsonObject {
  ServerName: ServerName;
  AttributeName: AttributeName;
  AttributeValue?: AttributeValue;
}

export interface UpdateServerEngineAttributesResponse extends JsonObject {
  Server?: Server;
}

/** Result of an operation whose OpenAPI response carries no body. */
export type EmptyResult = JsonObject;

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "AssociateNode",
  "CreateBackup",
  "CreateServer",
  "DeleteBackup",
  "DeleteServer",
  "DescribeAccountAttributes",
  "DescribeBackups",
  "DescribeEvents",
  "DescribeNodeAssociationStatus",
  "DescribeServers",
  "DisassociateNode",
  "ExportServerEngineAttribute",
  "ListTagsForResource",
  "RestoreServer",
  "StartMaintenance",
  "TagResource",
  "UntagResource",
  "UpdateServer",
  "UpdateServerEngineAttributes",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`,
  operationId,
}));

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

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

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for AWS OpsWorks CM.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class OpsWorksCmClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: OpsWorksCmClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://opsworks-cm.${region}.amazonaws.com`).replace(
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

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: OperationId): string {
    return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
  }

  private async invoke<T>(
    operationId: OperationId,
    body: JsonObject | undefined,
    options?: RequestOptions,
    query?: Record<string, string | number | undefined>
  ): Promise<T> {
    const path = appendQuery(this.operationPath(operationId), query ?? {});
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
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
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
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
        throw new OpsWorksCmApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof OpsWorksCmApiError || external?.aborted === true) {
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

  /** Associates a new node with the server. */
  associateNode(
    body: AssociateNodeRequest,
    options?: RequestOptions
  ): Promise<AssociateNodeResponse> {
    return this.invoke<AssociateNodeResponse>("AssociateNode", body, options);
  }

  /** Creates an application-level backup of a server. */
  createBackup(body: CreateBackupRequest, options?: RequestOptions): Promise<CreateBackupResponse> {
    return this.invoke<CreateBackupResponse>("CreateBackup", body, options);
  }

  /** Creates and immediately starts a new server. */
  createServer(body: CreateServerRequest, options?: RequestOptions): Promise<CreateServerResponse> {
    return this.invoke<CreateServerResponse>("CreateServer", body, options);
  }

  /** Deletes a backup, either manual or automated. */
  deleteBackup(
    body: DeleteBackupRequest,
    options?: RequestOptions
  ): Promise<DeleteBackupResponse> {
    return this.invoke<DeleteBackupResponse>("DeleteBackup", body, options);
  }

  /** Deletes a server and its underlying CloudFormation stacks. */
  deleteServer(
    body: DeleteServerRequest,
    options?: RequestOptions
  ): Promise<DeleteServerResponse> {
    return this.invoke<DeleteServerResponse>("DeleteServer", body, options);
  }

  /** Describes the OpsWorks CM account attributes. */
  describeAccountAttributes(
    body: DescribeAccountAttributesRequest = {},
    options?: RequestOptions
  ): Promise<DescribeAccountAttributesResponse> {
    return this.invoke<DescribeAccountAttributesResponse>(
      "DescribeAccountAttributes",
      body,
      options
    );
  }

  /** Describes backups, newest first. */
  describeBackups(
    body: DescribeBackupsRequest = {},
    options?: RequestOptions
  ): Promise<DescribeBackupsResponse> {
    return this.invoke<DescribeBackupsResponse>("DescribeBackups", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Describes events for a specified server, newest first. */
  describeEvents(
    body: DescribeEventsRequest,
    options?: RequestOptions
  ): Promise<DescribeEventsResponse> {
    return this.invoke<DescribeEventsResponse>("DescribeEvents", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Returns the current status of an existing association or disassociation request. */
  describeNodeAssociationStatus(
    body: DescribeNodeAssociationStatusRequest,
    options?: RequestOptions
  ): Promise<DescribeNodeAssociationStatusResponse> {
    return this.invoke<DescribeNodeAssociationStatusResponse>(
      "DescribeNodeAssociationStatus",
      body,
      options
    );
  }

  /** Lists configuration management servers identified with the account. */
  describeServers(
    body: DescribeServersRequest = {},
    options?: RequestOptions
  ): Promise<DescribeServersResponse> {
    return this.invoke<DescribeServersResponse>("DescribeServers", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Disassociates a node from a server. */
  disassociateNode(
    body: DisassociateNodeRequest,
    options?: RequestOptions
  ): Promise<DisassociateNodeResponse> {
    return this.invoke<DisassociateNodeResponse>("DisassociateNode", body, options);
  }

  /** Exports a server engine attribute as a base64-encoded string. */
  exportServerEngineAttribute(
    body: ExportServerEngineAttributeRequest,
    options?: RequestOptions
  ): Promise<ExportServerEngineAttributeResponse> {
    return this.invoke<ExportServerEngineAttributeResponse>(
      "ExportServerEngineAttribute",
      body,
      options
    );
  }

  /** Lists the tags applied to a server or backup. */
  listTagsForResource(
    body: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.invoke<ListTagsForResourceResponse>("ListTagsForResource", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Restores a backup to a server. */
  restoreServer(
    body: RestoreServerRequest,
    options?: RequestOptions
  ): Promise<RestoreServerResponse> {
    return this.invoke<RestoreServerResponse>("RestoreServer", body, options);
  }

  /** Manually starts server maintenance. */
  startMaintenance(
    body: StartMaintenanceRequest,
    options?: RequestOptions
  ): Promise<StartMaintenanceResponse> {
    return this.invoke<StartMaintenanceResponse>("StartMaintenance", body, options);
  }

  /** Applies tags to a server or server backup. */
  tagResource(body: TagResourceRequest, options?: RequestOptions): Promise<TagResourceResponse> {
    return this.invoke<TagResourceResponse>("TagResource", body, options);
  }

  /** Removes specified tags from a server or backup. */
  untagResource(
    body: UntagResourceRequest,
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    return this.invoke<UntagResourceResponse>("UntagResource", body, options);
  }

  /** Updates settings for a server. */
  updateServer(body: UpdateServerRequest, options?: RequestOptions): Promise<UpdateServerResponse> {
    return this.invoke<UpdateServerResponse>("UpdateServer", body, options);
  }

  /** Updates engine-specific attributes on a specified server. */
  updateServerEngineAttributes(
    body: UpdateServerEngineAttributesRequest,
    options?: RequestOptions
  ): Promise<UpdateServerEngineAttributesResponse> {
    return this.invoke<UpdateServerEngineAttributesResponse>(
      "UpdateServerEngineAttributes",
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: OpsWorksCmClientConfig = {}): OpsWorksCmClient {
  return new OpsWorksCmClient(config);
}
