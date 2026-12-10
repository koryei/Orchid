/**
 * Zero-dependency TypeScript SDK for Amazon Relational Database Service
 * (RDS, API version 2014-09-01).
 *
 * The OpenAPI document describes the AWS Query protocol: every operation is
 * reachable as `GET /#Action=<Name>` (all parameters in the query string) and
 * `POST /#Action=<Name>` (parameters form-encoded in the body). This SDK
 * implements both verb variants for all 54 actions using only Web Standards:
 * `fetch`, `URL`, `URLSearchParams`, `Headers` and `AbortController`.
 */

/** Primitive value accepted as an AWS Query parameter. */
export type ParamValue = string | number | boolean | readonly string[] | undefined;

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

/** Kinds of parameter documented for an operation. */
export type ParamKind = "str" | "num" | "bool" | "date" | "list";

/** One documented request parameter. */
export interface OperationParam {
  readonly name: string;
  readonly kind: ParamKind;
  readonly required: boolean;
}

/** One RDS action and its documented parameters. */
export interface Operation {
  readonly id: string;
  readonly summary: string;
  readonly params: readonly OperationParam[];
}

/** Options accepted by every SDK call. */
export interface RequestOptions {
  /** HTTP verb of the AWS Query request, `GET` (default) or `POST`. */
  method?: "GET" | "POST";
  /** Extra headers merged into the request. */
  headers?: Record<string, string>;
  /** Caller abort signal, forwarded to the underlying fetch. */
  signal?: AbortSignal;
}

/** Minimal single-flight credential source used for bearer authentication. */
export interface TokenSource {
  /** Current token generation, bumped by every successful refresh. */
  generation(): number;
  /** Returns a usable token, refreshing (single-flight) when it is expired. */
  getToken(): Promise<string>;
  /** Refreshes only when no other caller refreshed since `seenGeneration`. */
  refreshIfStale(seenGeneration: number): Promise<string>;
}

/** Configuration for {@link RdsClient}. */
export interface RdsClientConfig {
  /** Service endpoint, defaults to `https://rds.us-east-1.amazonaws.com`. */
  baseUrl?: string;
  /** AWS region used to derive the default endpoint. */
  region?: string;
  /** Extra headers sent with every request (for example SigV4 signing). */
  headers?: Record<string, string>;
  /** Injectable fetch implementation, defaults to `globalThis.fetch`. */
  fetch?: typeof globalThis.fetch;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for throttling, 5xx and network failures (default 2). */
  maxRetries?: number;
  /** Base retry delay in milliseconds (default 25). */
  baseDelayMs?: number;
  /** Maximum retry delay in milliseconds (default 1000). */
  maxDelayMs?: number;
  /** Abort signal applied to every request. */
  signal?: AbortSignal;
  /** Bearer token source refreshed single-flight on `401` responses. */
  tokens?: TokenSource;
}

/** Normalised result of an RDS call. */
export interface RdsResult {
  /** HTTP status code. */
  readonly status: number;
  /** Response headers. */
  readonly headers: Headers;
  /** Raw response text (the service answers with `text/xml`). */
  readonly text: string;
  /** Parsed JSON when the payload is JSON, otherwise the raw text. */
  readonly data: unknown;
}

/** Error thrown for every non-2xx response. */
export class RdsApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly body: unknown;

  constructor(message: string, status: number, code: string, body: unknown) {
    super(message);
    this.name = "RdsApiError";
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

/** Error thrown when one attempt exceeds {@link RdsClientConfig.timeoutMs}. */
export class RdsTimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.name = "RdsTimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

/** Error thrown when the caller aborts a request through an `AbortSignal`. */
export class RdsAbortError extends Error {
  constructor(message = "The request was aborted by the caller") {
    super(message);
    this.name = "RdsAbortError";
  }
}

export const API_VERSION = "2014-09-01";
export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://rds.${DEFAULT_REGION}.amazonaws.com`;

const p = (name: string, kind: ParamKind = "str", required = false): OperationParam => ({
  name,
  kind,
  required,
});

/** Every action defined by the OpenAPI document, with its documented parameters. */
export const OPERATIONS: readonly Operation[] = [
  {
    id: "AddSourceIdentifierToSubscription",
    summary: "Adds a source identifier to an existing RDS event notification subscription.",
    params: [p("SubscriptionName", "str", true), p("SourceIdentifier", "str", true)],
  },
  {
    id: "AddTagsToResource",
    summary: "Adds metadata tags to an RDS resource such as a DB instance or snapshot.",
    params: [p("ResourceName", "str", true), p("Tags", "list", true)],
  },
  {
    id: "AuthorizeDBSecurityGroupIngress",
    summary: "Enables ingress to a DB security group from an IP range or an EC2 group.",
    params: [
      p("DBSecurityGroupName", "str", true),
      p("CIDRIP"),
      p("EC2SecurityGroupName"),
      p("EC2SecurityGroupId"),
      p("EC2SecurityGroupOwnerId"),
    ],
  },
  {
    id: "CopyDBParameterGroup",
    summary: "Copies the specified DB parameter group.",
    params: [
      p("SourceDBParameterGroupIdentifier", "str", true),
      p("TargetDBParameterGroupIdentifier", "str", true),
      p("TargetDBParameterGroupDescription", "str", true),
      p("Tags", "list"),
    ],
  },
  {
    id: "CopyDBSnapshot",
    summary: "Copies the specified DB snapshot.",
    params: [
      p("SourceDBSnapshotIdentifier", "str", true),
      p("TargetDBSnapshotIdentifier", "str", true),
      p("Tags", "list"),
    ],
  },
  {
    id: "CopyOptionGroup",
    summary: "Copies the specified option group.",
    params: [
      p("SourceOptionGroupIdentifier", "str", true),
      p("TargetOptionGroupIdentifier", "str", true),
      p("TargetOptionGroupDescription", "str", true),
      p("Tags", "list"),
    ],
  },
  {
    id: "CreateDBInstance",
    summary: "Creates a new DB instance.",
    params: [
      p("DBName"),
      p("DBInstanceIdentifier", "str", true),
      p("AllocatedStorage", "num", true),
      p("DBInstanceClass", "str", true),
      p("Engine", "str", true),
      p("MasterUsername", "str", true),
      p("MasterUserPassword", "str", true),
      p("DBSecurityGroups", "list"),
      p("VpcSecurityGroupIds", "list"),
      p("AvailabilityZone"),
      p("DBSubnetGroupName"),
      p("PreferredMaintenanceWindow"),
      p("DBParameterGroupName"),
      p("BackupRetentionPeriod", "num"),
      p("PreferredBackupWindow"),
      p("Port", "num"),
      p("MultiAZ", "bool"),
      p("EngineVersion"),
      p("AutoMinorVersionUpgrade", "bool"),
      p("LicenseModel"),
      p("Iops", "num"),
      p("OptionGroupName"),
      p("CharacterSetName"),
      p("PubliclyAccessible", "bool"),
      p("Tags", "list"),
      p("StorageType"),
      p("TdeCredentialArn"),
      p("TdeCredentialPassword"),
    ],
  },
  {
    id: "CreateDBInstanceReadReplica",
    summary: "Creates a DB instance as a read replica of an existing DB instance.",
    params: [
      p("DBInstanceIdentifier", "str", true),
      p("SourceDBInstanceIdentifier", "str", true),
      p("DBInstanceClass"),
      p("AvailabilityZone"),
      p("Port", "num"),
      p("AutoMinorVersionUpgrade", "bool"),
      p("Iops", "num"),
      p("OptionGroupName"),
      p("PubliclyAccessible", "bool"),
      p("Tags", "list"),
      p("DBSubnetGroupName"),
      p("StorageType"),
    ],
  },
  {
    id: "CreateDBParameterGroup",
    summary: "Creates a new DB parameter group.",
    params: [
      p("DBParameterGroupName", "str", true),
      p("DBParameterGroupFamily", "str", true),
      p("Description", "str", true),
      p("Tags", "list"),
    ],
  },
  {
    id: "CreateDBSecurityGroup",
    summary: "Creates a new DB security group.",
    params: [
      p("DBSecurityGroupName", "str", true),
      p("DBSecurityGroupDescription", "str", true),
      p("Tags", "list"),
    ],
  },
  {
    id: "CreateDBSnapshot",
    summary: "Creates a DB snapshot of an available DB instance.",
    params: [
      p("DBSnapshotIdentifier", "str", true),
      p("DBInstanceIdentifier", "str", true),
      p("Tags", "list"),
    ],
  },
  {
    id: "CreateDBSubnetGroup",
    summary: "Creates a new DB subnet group for a VPC.",
    params: [
      p("DBSubnetGroupName", "str", true),
      p("DBSubnetGroupDescription", "str", true),
      p("SubnetIds", "list", true),
      p("Tags", "list"),
    ],
  },
  {
    id: "CreateEventSubscription",
    summary: "Creates an RDS event notification subscription.",
    params: [
      p("SubscriptionName", "str", true),
      p("SnsTopicArn", "str", true),
      p("SourceType"),
      p("EventCategories", "list"),
      p("SourceIds", "list"),
      p("Enabled", "bool"),
      p("Tags", "list"),
    ],
  },
  {
    id: "CreateOptionGroup",
    summary: "Creates a new option group.",
    params: [
      p("OptionGroupName", "str", true),
      p("EngineName", "str", true),
      p("MajorEngineVersion", "str", true),
      p("OptionGroupDescription", "str", true),
      p("Tags", "list"),
    ],
  },
  {
    id: "DeleteDBInstance",
    summary: "Deletes a DB instance, optionally taking a final snapshot first.",
    params: [
      p("DBInstanceIdentifier", "str", true),
      p("SkipFinalSnapshot", "bool"),
      p("FinalDBSnapshotIdentifier"),
    ],
  },
  {
    id: "DeleteDBParameterGroup",
    summary: "Deletes a DB parameter group.",
    params: [p("DBParameterGroupName", "str", true)],
  },
  {
    id: "DeleteDBSecurityGroup",
    summary: "Deletes a DB security group.",
    params: [p("DBSecurityGroupName", "str", true)],
  },
  {
    id: "DeleteDBSnapshot",
    summary: "Deletes a DB snapshot.",
    params: [p("DBSnapshotIdentifier", "str", true)],
  },
  {
    id: "DeleteDBSubnetGroup",
    summary: "Deletes a DB subnet group.",
    params: [p("DBSubnetGroupName", "str", true)],
  },
  {
    id: "DeleteEventSubscription",
    summary: "Deletes an RDS event notification subscription.",
    params: [p("SubscriptionName", "str", true)],
  },
  {
    id: "DeleteOptionGroup",
    summary: "Deletes an existing option group.",
    params: [p("OptionGroupName", "str", true)],
  },
  {
    id: "DescribeDBEngineVersions",
    summary: "Returns a list of the available DB engines.",
    params: [
      p("Engine"),
      p("EngineVersion"),
      p("DBParameterGroupFamily"),
      p("Filters", "list"),
      p("MaxRecords", "num"),
      p("Marker"),
      p("DefaultOnly", "bool"),
      p("ListSupportedCharacterSets", "bool"),
    ],
  },
  {
    id: "DescribeDBInstances",
    summary: "Returns information about provisioned RDS instances.",
    params: [p("DBInstanceIdentifier"), p("Filters", "list"), p("MaxRecords", "num"), p("Marker")],
  },
  {
    id: "DescribeDBLogFiles",
    summary: "Returns a list of log files for a DB instance.",
    params: [
      p("DBInstanceIdentifier", "str", true),
      p("FilenameContains"),
      p("FileLastWritten", "num"),
      p("FileSize", "num"),
      p("Filters", "list"),
      p("MaxRecords", "num"),
      p("Marker"),
    ],
  },
  {
    id: "DescribeDBParameterGroups",
    summary: "Returns a list of DBParameterGroup descriptions.",
    params: [p("DBParameterGroupName"), p("Filters", "list"), p("MaxRecords", "num"), p("Marker")],
  },
  {
    id: "DescribeDBParameters",
    summary: "Returns the detailed parameter list for a DB parameter group.",
    params: [
      p("DBParameterGroupName", "str", true),
      p("Source"),
      p("Filters", "list"),
      p("MaxRecords", "num"),
      p("Marker"),
    ],
  },
  {
    id: "DescribeDBSecurityGroups",
    summary: "Returns a list of DBSecurityGroup descriptions.",
    params: [p("DBSecurityGroupName"), p("Filters", "list"), p("MaxRecords", "num"), p("Marker")],
  },
  {
    id: "DescribeDBSnapshots",
    summary: "Returns information about DB snapshots.",
    params: [
      p("DBInstanceIdentifier"),
      p("DBSnapshotIdentifier"),
      p("SnapshotType"),
      p("Filters", "list"),
      p("MaxRecords", "num"),
      p("Marker"),
    ],
  },
  {
    id: "DescribeDBSubnetGroups",
    summary: "Returns a list of DBSubnetGroup descriptions.",
    params: [p("DBSubnetGroupName"), p("Filters", "list"), p("MaxRecords", "num"), p("Marker")],
  },
  {
    id: "DescribeEngineDefaultParameters",
    summary: "Returns the default engine and system parameter information.",
    params: [
      p("DBParameterGroupFamily", "str", true),
      p("Filters", "list"),
      p("MaxRecords", "num"),
      p("Marker"),
    ],
  },
  {
    id: "DescribeEventCategories",
    summary: "Lists all supported event categories for a source type.",
    params: [p("SourceType"), p("Filters", "list")],
  },
  {
    id: "DescribeEventSubscriptions",
    summary: "Lists all the subscription descriptions for an account.",
    params: [p("SubscriptionName"), p("Filters", "list"), p("MaxRecords", "num"), p("Marker")],
  },
  {
    id: "DescribeEvents",
    summary: "Returns events related to DB instances, security groups and snapshots.",
    params: [
      p("SourceIdentifier"),
      p("SourceType"),
      p("StartTime", "date"),
      p("EndTime", "date"),
      p("Duration", "num"),
      p("EventCategories", "list"),
      p("Filters", "list"),
      p("MaxRecords", "num"),
      p("Marker"),
    ],
  },
  {
    id: "DescribeOptionGroupOptions",
    summary: "Describes all available options for an engine.",
    params: [
      p("EngineName", "str", true),
      p("MajorEngineVersion"),
      p("Filters", "list"),
      p("MaxRecords", "num"),
      p("Marker"),
    ],
  },
  {
    id: "DescribeOptionGroups",
    summary: "Describes the available option groups.",
    params: [
      p("OptionGroupName"),
      p("Filters", "list"),
      p("Marker"),
      p("MaxRecords", "num"),
      p("EngineName"),
      p("MajorEngineVersion"),
    ],
  },
  {
    id: "DescribeOrderableDBInstanceOptions",
    summary: "Returns a list of orderable DB instance options for an engine.",
    params: [
      p("Engine", "str", true),
      p("EngineVersion"),
      p("DBInstanceClass"),
      p("LicenseModel"),
      p("Vpc", "bool"),
      p("Filters", "list"),
      p("MaxRecords", "num"),
      p("Marker"),
    ],
  },
  {
    id: "DescribeReservedDBInstances",
    summary: "Returns information about reserved DB instances for an account.",
    params: [
      p("ReservedDBInstanceId"),
      p("ReservedDBInstancesOfferingId"),
      p("DBInstanceClass"),
      p("Duration"),
      p("ProductDescription"),
      p("OfferingType"),
      p("MultiAZ", "bool"),
      p("Filters", "list"),
      p("MaxRecords", "num"),
      p("Marker"),
    ],
  },
  {
    id: "DescribeReservedDBInstancesOfferings",
    summary: "Lists available reserved DB instance offerings.",
    params: [
      p("ReservedDBInstancesOfferingId"),
      p("DBInstanceClass"),
      p("Duration"),
      p("ProductDescription"),
      p("OfferingType"),
      p("MultiAZ", "bool"),
      p("Filters", "list"),
      p("MaxRecords", "num"),
      p("Marker"),
    ],
  },
  {
    id: "DownloadDBLogFilePortion",
    summary: "Downloads all or a portion of a specified log file.",
    params: [
      p("DBInstanceIdentifier", "str", true),
      p("LogFileName", "str", true),
      p("Marker"),
      p("NumberOfLines", "num"),
    ],
  },
  {
    id: "ListTagsForResource",
    summary: "Lists all tags on an RDS resource.",
    params: [p("ResourceName", "str", true), p("Filters", "list")],
  },
  {
    id: "ModifyDBInstance",
    summary: "Modifies settings for a DB instance.",
    params: [
      p("DBInstanceIdentifier", "str", true),
      p("AllocatedStorage", "num"),
      p("DBInstanceClass"),
      p("DBSecurityGroups", "list"),
      p("VpcSecurityGroupIds", "list"),
      p("ApplyImmediately", "bool"),
      p("MasterUserPassword"),
      p("DBParameterGroupName"),
      p("BackupRetentionPeriod", "num"),
      p("PreferredBackupWindow"),
      p("PreferredMaintenanceWindow"),
      p("MultiAZ", "bool"),
      p("EngineVersion"),
      p("AllowMajorVersionUpgrade", "bool"),
      p("AutoMinorVersionUpgrade", "bool"),
      p("Iops", "num"),
      p("OptionGroupName"),
      p("NewDBInstanceIdentifier"),
      p("StorageType"),
      p("TdeCredentialArn"),
      p("TdeCredentialPassword"),
    ],
  },
  {
    id: "ModifyDBParameterGroup",
    summary: "Modifies the parameters of a DB parameter group.",
    params: [p("DBParameterGroupName", "str", true), p("Parameters", "list", true)],
  },
  {
    id: "ModifyDBSubnetGroup",
    summary: "Modifies an existing DB subnet group.",
    params: [
      p("DBSubnetGroupName", "str", true),
      p("DBSubnetGroupDescription"),
      p("SubnetIds", "list", true),
    ],
  },
  {
    id: "ModifyEventSubscription",
    summary: "Modifies an existing RDS event notification subscription.",
    params: [
      p("SubscriptionName", "str", true),
      p("SnsTopicArn"),
      p("SourceType"),
      p("EventCategories", "list"),
      p("Enabled", "bool"),
    ],
  },
  {
    id: "ModifyOptionGroup",
    summary: "Modifies an existing option group.",
    params: [
      p("OptionGroupName", "str", true),
      p("OptionsToInclude", "list"),
      p("OptionsToRemove", "list"),
      p("ApplyImmediately", "bool"),
    ],
  },
  {
    id: "PromoteReadReplica",
    summary: "Promotes a read replica to a standalone DB instance.",
    params: [
      p("DBInstanceIdentifier", "str", true),
      p("BackupRetentionPeriod", "num"),
      p("PreferredBackupWindow"),
    ],
  },
  {
    id: "PurchaseReservedDBInstancesOffering",
    summary: "Purchases a reserved DB instance offering.",
    params: [
      p("ReservedDBInstancesOfferingId", "str", true),
      p("ReservedDBInstanceId"),
      p("DBInstanceCount", "num"),
      p("Tags", "list"),
    ],
  },
  {
    id: "RebootDBInstance",
    summary: "Reboots a DB instance, optionally forcing a failover.",
    params: [p("DBInstanceIdentifier", "str", true), p("ForceFailover", "bool")],
  },
  {
    id: "RemoveSourceIdentifierFromSubscription",
    summary: "Removes a source identifier from an existing event subscription.",
    params: [p("SubscriptionName", "str", true), p("SourceIdentifier", "str", true)],
  },
  {
    id: "RemoveTagsFromResource",
    summary: "Removes metadata tags from an RDS resource.",
    params: [p("ResourceName", "str", true), p("TagKeys", "list", true)],
  },
  {
    id: "ResetDBParameterGroup",
    summary: "Resets parameters of a DB parameter group to their defaults.",
    params: [
      p("DBParameterGroupName", "str", true),
      p("ResetAllParameters", "bool"),
      p("Parameters", "list"),
    ],
  },
  {
    id: "RestoreDBInstanceFromDBSnapshot",
    summary: "Creates a new DB instance from a DB snapshot.",
    params: [
      p("DBInstanceIdentifier", "str", true),
      p("DBSnapshotIdentifier", "str", true),
      p("DBInstanceClass"),
      p("Port", "num"),
      p("AvailabilityZone"),
      p("DBSubnetGroupName"),
      p("MultiAZ", "bool"),
      p("PubliclyAccessible", "bool"),
      p("AutoMinorVersionUpgrade", "bool"),
      p("LicenseModel"),
      p("DBName"),
      p("Engine"),
      p("Iops", "num"),
      p("OptionGroupName"),
      p("Tags", "list"),
      p("StorageType"),
      p("TdeCredentialArn"),
      p("TdeCredentialPassword"),
    ],
  },
  {
    id: "RestoreDBInstanceToPointInTime",
    summary: "Restores a DB instance to a point in time.",
    params: [
      p("SourceDBInstanceIdentifier", "str", true),
      p("TargetDBInstanceIdentifier", "str", true),
      p("RestoreTime", "date"),
      p("UseLatestRestorableTime", "bool"),
      p("DBInstanceClass"),
      p("Port", "num"),
      p("AvailabilityZone"),
      p("DBSubnetGroupName"),
      p("MultiAZ", "bool"),
      p("PubliclyAccessible", "bool"),
      p("AutoMinorVersionUpgrade", "bool"),
      p("LicenseModel"),
      p("DBName"),
      p("Engine"),
      p("Iops", "num"),
      p("OptionGroupName"),
      p("Tags", "list"),
      p("StorageType"),
      p("TdeCredentialArn"),
      p("TdeCredentialPassword"),
    ],
  },
  {
    id: "RevokeDBSecurityGroupIngress",
    summary: "Revokes ingress from a DB security group.",
    params: [
      p("DBSecurityGroupName", "str", true),
      p("CIDRIP"),
      p("EC2SecurityGroupName"),
      p("EC2SecurityGroupId"),
      p("EC2SecurityGroupOwnerId"),
    ],
  },
];

/** Every action id defined by the OpenAPI document. */
export const OPERATION_IDS: readonly string[] = OPERATIONS.map((operation) => operation.id);

const OPERATIONS_BY_ID: ReadonlyMap<string, Operation> = new Map(
  OPERATIONS.map((operation) => [operation.id, operation])
);

/** Path of an AWS Query action, e.g. `/#Action=DescribeDBInstances`. */
export function actionPath(operationId: string): string {
  return `/#Action=${operationId}`;
}

const HTTP_METHODS: readonly string[] = ["GET", "POST"];

/** Every (method, path) pair exposed by this SDK: GET and POST per action. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.flatMap((operation) =>
  HTTP_METHODS.map((method) => ({
    method,
    path: actionPath(operation.id),
    operationId: `${method}_${operation.id}`,
  }))
);

const RETRYABLE_STATUS = new Set([429, 480, 500, 502, 503, 504]);
const RETRYABLE_CODES = new Set([
  "Throttling",
  "ThrottlingException",
  "RequestLimitExceeded",
  "ServiceUnavailable",
  "InternalFailure",
  "InternalServerError",
  "SlowDown",
]);

const MAX_RETRY_AFTER_MS = 2_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/**
 * Parses a `Retry-After` header value, accepting either delay-seconds or an
 * HTTP-date. Returns `undefined` for absent, malformed or past values.
 */
export function parseRetryAfter(value: string | null, now = Date.now()): number | undefined {
  if (value === null) {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return seconds > 0 ? seconds * 1000 : undefined;
  }
  const at = Date.parse(trimmed);
  if (Number.isNaN(at)) {
    return undefined;
  }
  const delta = at - now;
  return delta > 0 ? delta : undefined;
}

function backoffMs(
  attempt: number,
  retryAfter: string | null,
  baseDelayMs: number,
  maxDelayMs: number
): number {
  const hinted = parseRetryAfter(retryAfter);
  if (hinted !== undefined) {
    return Math.min(hinted, MAX_RETRY_AFTER_MS);
  }
  return Math.min(baseDelayMs * 2 ** attempt, maxDelayMs);
}

function parseData(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function xmlField(text: string, tag: string): string | undefined {
  const match = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(text);
  return match?.[1];
}

function errorCode(text: string, status: number): string {
  const code = xmlField(text, "Code");
  if (code !== undefined && code.length > 0) {
    return code;
  }
  return `HttpStatus${status}`;
}

function errorMessage(text: string, status: number, code: string): string {
  const message = xmlField(text, "Message");
  return message !== undefined && message.length > 0
    ? `${code}: ${message}`
    : `HTTP ${status} ${code}`;
}

/**
 * Resolves `path` against the origin of `baseUrl`, refusing protocol-relative,
 * absolute or backslash-smuggled paths that would escape it (SSRF guard).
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
 * empty values are dropped and array values repeat the key.
 */
export function appendQuery(path: string, params: Record<string, ParamValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, String(item));
      }
    } else {
      search.append(key, String(value));
    }
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const separator = head.includes("?") ? "&" : "?";
  return `${head}${separator}${qs}${tail}`;
}

interface AttemptOutcome {
  readonly kind: "ok" | "retry" | "fatal";
  readonly result?: RdsResult;
  readonly error?: unknown;
  readonly retryAfter?: string | null;
}

/**
 * Client for Amazon RDS (2014-09-01).
 *
 * Origin locking, timeouts, abort forwarding, single-flight token refresh and
 * retry with exponential backoff live in {@link RdsClient.invoke}; each action
 * method is a thin typed wrapper around it.
 */
export class RdsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly signal: AbortSignal | undefined;
  private readonly tokens: TokenSource | undefined;
  private cachedToken: string | null = null;

  constructor(config: RdsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://rds.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = {
      Accept: "text/xml, application/xml",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 25;
    this.maxDelayMs = config.maxDelayMs ?? 1_000;
    this.signal = config.signal;
    this.tokens = config.tokens;
  }

  /** Resolves an action path against the configured base URL, locked to its origin. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Validates the request parameters of an action against the OpenAPI document. */
  static validateParams(operationId: string, params: Record<string, ParamValue>): Operation {
    const operation = OPERATIONS_BY_ID.get(operationId);
    if (operation === undefined) {
      throw new Error(`Unknown RDS operation: ${operationId}`);
    }
    const known = new Map(operation.params.map((param) => [param.name, param]));
    for (const [name, value] of Object.entries(params)) {
      if (!known.has(name)) {
        throw new Error(`Unknown parameter "${name}" for ${operationId}`);
      }
      if (value === undefined || value === "") {
        continue;
      }
      if (Array.isArray(value) && value.length === 0) {
        throw new Error(`Parameter "${name}" must not be an empty list`);
      }
    }
    for (const param of operation.params) {
      if (!param.required) {
        continue;
      }
      const value = params[param.name];
      if (value === undefined || value === "") {
        throw new Error(`Missing required parameter "${param.name}" for ${operationId}`);
      }
    }
    return operation;
  }

  /** Returns a cached bearer token, refreshing it single-flight when needed. */
  async authToken(): Promise<string | null> {
    if (this.tokens === undefined) {
      return null;
    }
    if (this.cachedToken === null) {
      this.cachedToken = await this.tokens.getToken();
    }
    return this.cachedToken;
  }

  /**
   * Refreshes the bearer token after a `401`, unless another concurrent caller
   * already refreshed it since `seenGeneration` (single-flight refresh race).
   */
  private async refreshToken(seenGeneration: number): Promise<void> {
    if (this.tokens === undefined) {
      return;
    }
    this.cachedToken = await this.tokens.refreshIfStale(seenGeneration);
  }

  private buildRequest(
    verb: string,
    body: string | undefined,
    headers: Record<string, string>,
    token: string | null,
    controller: AbortController
  ): RequestInit {
    const merged = new Headers(this.defaultHeaders);
    if (verb === "POST") {
      merged.set("Content-Type", "application/x-www-form-urlencoded");
    }
    for (const [key, value] of Object.entries(headers)) {
      merged.set(key, value);
    }
    if (token !== null) {
      merged.set("Authorization", `Bearer ${token}`);
    }
    return { method: verb, headers: merged, body, signal: controller.signal };
  }

  private async attempt(
    url: string,
    verb: string,
    body: string | undefined,
    headers: Record<string, string>,
    token: string | null,
    external: AbortSignal | undefined
  ): Promise<AttemptOutcome> {
    if (isAborted(external)) {
      return { kind: "fatal", error: new RdsAbortError() };
    }
    const controller = new AbortController();
    const state = { timedOut: false };
    const timer = setTimeout(() => {
      state.timedOut = true;
      controller.abort();
    }, this.timeoutMs);
    const onAbort = (): void => controller.abort();
    external?.addEventListener("abort", onAbort);
    try {
      const response = await this.fetchImpl(
        url,
        this.buildRequest(verb, body, headers, token, controller)
      );
      const text = await response.text();
      if (response.ok) {
        return {
          kind: "ok",
          result: {
            status: response.status,
            headers: response.headers,
            text,
            data: parseData(text),
          },
        };
      }
      const code = errorCode(text, response.status);
      const retryable = RETRYABLE_STATUS.has(response.status) || RETRYABLE_CODES.has(code);
      return {
        kind: retryable ? "retry" : "fatal",
        retryAfter: response.headers.get("Retry-After"),
        error: new RdsApiError(
          errorMessage(text, response.status, code),
          response.status,
          code,
          text
        ),
      };
    } catch (error) {
      if (isAborted(external)) {
        return { kind: "fatal", error: new RdsAbortError() };
      }
      if (state.timedOut) {
        return { kind: "retry", error: new RdsTimeoutError(this.timeoutMs), retryAfter: null };
      }
      return { kind: "retry", error, retryAfter: null };
    } finally {
      clearTimeout(timer);
      external?.removeEventListener("abort", onAbort);
    }
  }

  /** Invokes any RDS action by operation id over `GET` or `POST`. */
  async invoke(
    method: string,
    operationId: string,
    params: Record<string, ParamValue> = {},
    options: RequestOptions = {}
  ): Promise<RdsResult> {
    const verb = method.toUpperCase();
    if (!HTTP_METHODS.includes(verb)) {
      throw new Error(`Unsupported HTTP method: ${method}`);
    }
    RdsClient.validateParams(operationId, params);

    const control: Record<string, ParamValue> = { Action: operationId, Version: API_VERSION };
    let path: string;
    let body: string | undefined;
    if (verb === "GET") {
      path = appendQuery(actionPath(operationId), { ...params, ...control });
    } else {
      path = appendQuery(actionPath(operationId), control);
      const form = new URLSearchParams();
      for (const [key, value] of Object.entries(params)) {
        if (value === undefined || value === "") {
          continue;
        }
        if (Array.isArray(value)) {
          value.forEach((item, index) => form.append(`${key}.member.${index + 1}`, String(item)));
        } else {
          form.append(key, String(value));
        }
      }
      body = form.toString();
    }
    const url = this.buildUrl(path);
    const external = options.signal ?? this.signal;
    const headers = options.headers ?? {};
    let token = await this.authToken();
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const generation = this.tokens?.generation() ?? 0;
      const outcome = await this.attempt(url, verb, body, headers, token, external);
      if (outcome.kind === "ok" && outcome.result !== undefined) {
        return outcome.result;
      }
      lastError = outcome.error;
      if (outcome.kind === "fatal") {
        const status = outcome.error instanceof RdsApiError ? outcome.error.status : 0;
        if (status === 401 && this.tokens !== undefined && attempt < this.maxRetries) {
          await this.refreshToken(generation);
          token = this.cachedToken;
          continue;
        }
        throw outcome.error;
      }
      if (attempt < this.maxRetries) {
        await sleep(
          backoffMs(attempt, outcome.retryAfter ?? null, this.baseDelayMs, this.maxDelayMs)
        );
        continue;
      }
      throw outcome.error;
    }
    throw lastError;
  }

  /** Adds a source identifier to an event notification subscription. */
  addSourceIdentifierToSubscription(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "AddSourceIdentifierToSubscription", params, options);
  }

  /** Adds tags to an RDS resource. */
  addTagsToResource(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "AddTagsToResource", params, options);
  }

  /** Authorizes ingress to a DB security group. */
  authorizeDBSecurityGroupIngress(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "AuthorizeDBSecurityGroupIngress", params, options);
  }

  /** Copies a DB parameter group. */
  copyDBParameterGroup(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "CopyDBParameterGroup", params, options);
  }

  /** Copies a DB snapshot. */
  copyDBSnapshot(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "CopyDBSnapshot", params, options);
  }

  /** Copies an option group. */
  copyOptionGroup(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "CopyOptionGroup", params, options);
  }

  /** Creates a DB instance. */
  createDBInstance(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "CreateDBInstance", params, options);
  }

  /** Creates a read replica DB instance. */
  createDBInstanceReadReplica(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "CreateDBInstanceReadReplica", params, options);
  }

  /** Creates a DB parameter group. */
  createDBParameterGroup(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "CreateDBParameterGroup", params, options);
  }

  /** Creates a DB security group. */
  createDBSecurityGroup(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "CreateDBSecurityGroup", params, options);
  }

  /** Creates a DB snapshot. */
  createDBSnapshot(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "CreateDBSnapshot", params, options);
  }

  /** Creates a DB subnet group. */
  createDBSubnetGroup(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "CreateDBSubnetGroup", params, options);
  }

  /** Creates an event notification subscription. */
  createEventSubscription(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "CreateEventSubscription", params, options);
  }

  /** Creates an option group. */
  createOptionGroup(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "CreateOptionGroup", params, options);
  }

  /** Deletes a DB instance. */
  deleteDBInstance(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "DeleteDBInstance", params, options);
  }

  /** Deletes a DB parameter group. */
  deleteDBParameterGroup(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "DeleteDBParameterGroup", params, options);
  }

  /** Deletes a DB security group. */
  deleteDBSecurityGroup(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "DeleteDBSecurityGroup", params, options);
  }

  /** Deletes a DB snapshot. */
  deleteDBSnapshot(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "DeleteDBSnapshot", params, options);
  }

  /** Deletes a DB subnet group. */
  deleteDBSubnetGroup(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "DeleteDBSubnetGroup", params, options);
  }

  /** Deletes an event notification subscription. */
  deleteEventSubscription(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "DeleteEventSubscription", params, options);
  }

  /** Deletes an option group. */
  deleteOptionGroup(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "DeleteOptionGroup", params, options);
  }

  /** Describes available DB engines. */
  describeDBEngineVersions(params: Record<string, ParamValue> = {}, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "DescribeDBEngineVersions", params, options);
  }

  /** Describes provisioned DB instances. */
  describeDBInstances(params: Record<string, ParamValue> = {}, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "DescribeDBInstances", params, options);
  }

  /** Lists log files for a DB instance. */
  describeDBLogFiles(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "DescribeDBLogFiles", params, options);
  }

  /** Describes DB parameter groups. */
  describeDBParameterGroups(params: Record<string, ParamValue> = {}, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "DescribeDBParameterGroups", params, options);
  }

  /** Describes the parameters of a DB parameter group. */
  describeDBParameters(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "DescribeDBParameters", params, options);
  }

  /** Describes DB security groups. */
  describeDBSecurityGroups(params: Record<string, ParamValue> = {}, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "DescribeDBSecurityGroups", params, options);
  }

  /** Describes DB snapshots. */
  describeDBSnapshots(params: Record<string, ParamValue> = {}, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "DescribeDBSnapshots", params, options);
  }

  /** Describes DB subnet groups. */
  describeDBSubnetGroups(params: Record<string, ParamValue> = {}, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "DescribeDBSubnetGroups", params, options);
  }

  /** Describes the default engine parameters. */
  describeEngineDefaultParameters(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "DescribeEngineDefaultParameters", params, options);
  }

  /** Describes supported event categories. */
  describeEventCategories(params: Record<string, ParamValue> = {}, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "DescribeEventCategories", params, options);
  }

  /** Describes event subscriptions. */
  describeEventSubscriptions(params: Record<string, ParamValue> = {}, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "DescribeEventSubscriptions", params, options);
  }

  /** Describes RDS events. */
  describeEvents(params: Record<string, ParamValue> = {}, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "DescribeEvents", params, options);
  }

  /** Describes available options for an engine. */
  describeOptionGroupOptions(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "DescribeOptionGroupOptions", params, options);
  }

  /** Describes option groups. */
  describeOptionGroups(params: Record<string, ParamValue> = {}, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "DescribeOptionGroups", params, options);
  }

  /** Describes orderable DB instance options. */
  describeOrderableDBInstanceOptions(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "DescribeOrderableDBInstanceOptions", params, options);
  }

  /** Describes reserved DB instances. */
  describeReservedDBInstances(params: Record<string, ParamValue> = {}, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "DescribeReservedDBInstances", params, options);
  }

  /** Describes reserved DB instance offerings. */
  describeReservedDBInstancesOfferings(params: Record<string, ParamValue> = {}, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "DescribeReservedDBInstancesOfferings", params, options);
  }

  /** Downloads a portion of a log file. */
  downloadDBLogFilePortion(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "DownloadDBLogFilePortion", params, options);
  }

  /** Lists tags for a resource. */
  listTagsForResource(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "ListTagsForResource", params, options);
  }

  /** Modifies a DB instance. */
  modifyDBInstance(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "ModifyDBInstance", params, options);
  }

  /** Modifies a DB parameter group. */
  modifyDBParameterGroup(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "ModifyDBParameterGroup", params, options);
  }

  /** Modifies a DB subnet group. */
  modifyDBSubnetGroup(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "ModifyDBSubnetGroup", params, options);
  }

  /** Modifies an event subscription. */
  modifyEventSubscription(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "ModifyEventSubscription", params, options);
  }

  /** Modifies an option group. */
  modifyOptionGroup(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "ModifyOptionGroup", params, options);
  }

  /** Promotes a read replica. */
  promoteReadReplica(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "PromoteReadReplica", params, options);
  }

  /** Purchases a reserved DB instance offering. */
  purchaseReservedDBInstancesOffering(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "PurchaseReservedDBInstancesOffering", params, options);
  }

  /** Reboots a DB instance. */
  rebootDBInstance(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "RebootDBInstance", params, options);
  }

  /** Removes a source identifier from a subscription. */
  removeSourceIdentifierFromSubscription(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "RemoveSourceIdentifierFromSubscription", params, options);
  }

  /** Removes tags from a resource. */
  removeTagsFromResource(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "RemoveTagsFromResource", params, options);
  }

  /** Resets a DB parameter group. */
  resetDBParameterGroup(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "ResetDBParameterGroup", params, options);
  }

  /** Restores a DB instance from a snapshot. */
  restoreDBInstanceFromDBSnapshot(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "RestoreDBInstanceFromDBSnapshot", params, options);
  }

  /** Restores a DB instance to a point in time. */
  restoreDBInstanceToPointInTime(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "RestoreDBInstanceToPointInTime", params, options);
  }

  /** Revokes ingress from a DB security group. */
  revokeDBSecurityGroupIngress(params: Record<string, ParamValue>, options?: RequestOptions): Promise<RdsResult> {
    return this.invoke("GET", "RevokeDBSecurityGroupIngress", params, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: RdsClientConfig = {}): RdsClient {
  return new RdsClient(config);
}
