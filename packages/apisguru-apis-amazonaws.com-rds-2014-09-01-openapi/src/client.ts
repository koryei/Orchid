/**
 * Zero-dependency TypeScript SDK for Amazon Relational Database Service
 * (RDS, API version 2014-09-01).
 *
 * The OpenAPI document describes the AWS Query protocol: every operation is
 * reachable as `GET /#Action=<Name>` (all parameters in the query string) and
 * `POST /#Action=<Name>` (parameters form-encoded in the body). This SDK
 * implements both verb variants for all 54 actions using only Web Standards:
 * `fetch`, `URL`, `URLSearchParams`, `Headers` and `AbortController`.
 *
 * Every untrusted input (base URL, region, paths, parameter names, headers,
 * bearer tokens and response payloads) passes through the guards defined in
 * this module before it can reach the network or an error message.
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

export const API_VERSION = "2014-09-01";
export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://rds.${DEFAULT_REGION}.amazonaws.com`;

/** Maximum number of response characters retained from a single payload. */
export const MAX_RESPONSE_CHARS = 4_000_000;
/** Maximum number of characters of an error payload scanned for codes. */
export const MAX_ERROR_SCAN = 65_536;
/** Maximum length of a `Retry-After` value that is parsed. */
export const MAX_RETRY_AFTER_CHARS = 128;
/** Maximum length of a resolved request URL. */
export const MAX_URL_CHARS = 8_192;
/** Maximum length of a single header value. */
export const MAX_HEADER_VALUE_CHARS = 4_096;

/** Keys that can mutate object prototypes when copied into a target object. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** RFC 7230 token characters allowed in a header name. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Lower-case AWS region identifiers (for example `us-east-1`, `cn-north-1`). */
const REGION_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Carriage return, line feed and NUL are the header-splitting characters. */
const CONTROL_CHARS = /[\r\n\0]/;

/** Percent-encoded path traversal, separator and null-byte sequences. */
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%00/i;

/** Credential-shaped substrings that must never reach an error or a log. */
const BEARER_PATTERN = /\bBearer\s+[^\s"',;]+/gi;
const SECRET_PATTERN =
  /\b(access_token|refresh_token|id_token|client_secret|session_token)(["']?\s*[:=]\s*["']?)[^\s"',;&]+/gi;

/**
 * Removes credentials from text that may be surfaced in errors, logs or
 * telemetry so a hostile upstream payload cannot leak a bearer token.
 */
export function redact(text: string): string {
  return text
    .replace(BEARER_PATTERN, "Bearer [redacted]")
    .replace(SECRET_PATTERN, (_match, key: string, separator: string) => `${key}${separator}[redacted]`);
}

/** Rejects object keys that could pollute a prototype when copied. */
export function assertSafeKey(key: string): string {
  if (UNSAFE_KEYS.has(key)) {
    throw new Error(`Refusing unsafe object key: ${key}`);
  }
  return key;
}

/** Rejects header names or values that could smuggle an extra header. */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Refusing invalid header name");
  }
  if (CONTROL_CHARS.test(name) || CONTROL_CHARS.test(value)) {
    throw new Error(`Refusing header ${name} containing control characters`);
  }
  if (value.length > MAX_HEADER_VALUE_CHARS) {
    throw new Error(`Refusing oversized value for header ${name}`);
  }
}

/** Rejects bearer tokens containing control characters or an empty value. */
export function assertSafeToken(token: string): string {
  if (token.length === 0) {
    throw new Error("Refusing empty bearer token");
  }
  if (CONTROL_CHARS.test(token)) {
    throw new Error("Refusing bearer token containing control characters");
  }
  return token;
}

/** Error thrown for every non-2xx response. */
export class RdsApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly body: unknown;

  constructor(message: string, status: number, code: string, body: unknown) {
    super(redact(message));
    this.name = "RdsApiError";
    this.status = status;
    this.code = code;
    this.body = typeof body === "string" ? redact(body) : body;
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

function param(name: string, kind: ParamKind = "str", required = false): OperationParam {
  return { name, kind, required };
}

/**
 * Packed action table: one row per action, `<Action>:<parameter>,...` where a
 * parameter is its documented name (lower case unless the document spells it
 * with capitals), optionally followed by `~<kind>` (`n` number, `b` boolean,
 * `d` date, `l` list) and by `*` when it is required. Every action of the
 * OpenAPI document appears exactly once, in document order.
 */
const ACTION_TABLE = [
  "AddSourceIdentifierToSubscription:SubscriptionName*,SourceIdentifier*",
  "AddTagsToResource:ResourceName*,Tags~l*",
  "AuthorizeDBSecurityGroupIngress:DBSecurityGroupName*,CIDRIP,EC2SecurityGroupName,EC2SecurityGroupId,EC2SecurityGroupOwnerId",
  "CopyDBParameterGroup:SourceDBParameterGroupIdentifier*,TargetDBParameterGroupIdentifier*,TargetDBParameterGroupDescription*,Tags~l",
  "CopyDBSnapshot:SourceDBSnapshotIdentifier*,TargetDBSnapshotIdentifier*,Tags~l",
  "CopyOptionGroup:SourceOptionGroupIdentifier*,TargetOptionGroupIdentifier*,TargetOptionGroupDescription*,Tags~l",
  "CreateDBInstance:DBName,DBInstanceIdentifier*,AllocatedStorage~n*,DBInstanceClass*,Engine*,MasterUsername*,MasterUserPassword*,DBSecurityGroups~l,VpcSecurityGroupIds~l,AvailabilityZone,DBSubnetGroupName,PreferredMaintenanceWindow,DBParameterGroupName,BackupRetentionPeriod~n,PreferredBackupWindow,Port~n,MultiAZ~b,EngineVersion,AutoMinorVersionUpgrade~b,LicenseModel,Iops~n,OptionGroupName,CharacterSetName,PubliclyAccessible~b,Tags~l,StorageType,TdeCredentialArn,TdeCredentialPassword",
  "CreateDBInstanceReadReplica:DBInstanceIdentifier*,SourceDBInstanceIdentifier*,DBInstanceClass,AvailabilityZone,Port~n,AutoMinorVersionUpgrade~b,Iops~n,OptionGroupName,PubliclyAccessible~b,Tags~l,DBSubnetGroupName,StorageType",
  "CreateDBParameterGroup:DBParameterGroupName*,DBParameterGroupFamily*,Description*,Tags~l",
  "CreateDBSecurityGroup:DBSecurityGroupName*,DBSecurityGroupDescription*,Tags~l",
  "CreateDBSnapshot:DBSnapshotIdentifier*,DBInstanceIdentifier*,Tags~l",
  "CreateDBSubnetGroup:DBSubnetGroupName*,DBSubnetGroupDescription*,SubnetIds~l*,Tags~l",
  "CreateEventSubscription:SubscriptionName*,SnsTopicArn*,SourceType,EventCategories~l,SourceIds~l,Enabled~b,Tags~l",
  "CreateOptionGroup:OptionGroupName*,EngineName*,MajorEngineVersion*,OptionGroupDescription*,Tags~l",
  "DeleteDBInstance:DBInstanceIdentifier*,SkipFinalSnapshot~b,FinalDBSnapshotIdentifier",
  "DeleteDBParameterGroup:DBParameterGroupName*",
  "DeleteDBSecurityGroup:DBSecurityGroupName*",
  "DeleteDBSnapshot:DBSnapshotIdentifier*",
  "DeleteDBSubnetGroup:DBSubnetGroupName*",
  "DeleteEventSubscription:SubscriptionName*",
  "DeleteOptionGroup:OptionGroupName*",
  "DescribeDBEngineVersions:Engine,EngineVersion,DBParameterGroupFamily,Filters~l,MaxRecords~n,Marker,DefaultOnly~b,ListSupportedCharacterSets~b",
  "DescribeDBInstances:DBInstanceIdentifier,Filters~l,MaxRecords~n,Marker",
  "DescribeDBLogFiles:DBInstanceIdentifier*,FilenameContains,FileLastWritten~n,FileSize~n,Filters~l,MaxRecords~n,Marker",
  "DescribeDBParameterGroups:DBParameterGroupName,Filters~l,MaxRecords~n,Marker",
  "DescribeDBParameters:DBParameterGroupName*,Source,Filters~l,MaxRecords~n,Marker",
  "DescribeDBSecurityGroups:DBSecurityGroupName,Filters~l,MaxRecords~n,Marker",
  "DescribeDBSnapshots:DBInstanceIdentifier,DBSnapshotIdentifier,SnapshotType,Filters~l,MaxRecords~n,Marker",
  "DescribeDBSubnetGroups:DBSubnetGroupName,Filters~l,MaxRecords~n,Marker",
  "DescribeEngineDefaultParameters:DBParameterGroupFamily*,Filters~l,MaxRecords~n,Marker",
  "DescribeEventCategories:SourceType,Filters~l",
  "DescribeEventSubscriptions:SubscriptionName,Filters~l,MaxRecords~n,Marker",
  "DescribeEvents:SourceIdentifier,SourceType,StartTime~d,EndTime~d,Duration~n,EventCategories~l,Filters~l,MaxRecords~n,Marker",
  "DescribeOptionGroupOptions:EngineName*,MajorEngineVersion,Filters~l,MaxRecords~n,Marker",
  "DescribeOptionGroups:OptionGroupName,Filters~l,Marker,MaxRecords~n,EngineName,MajorEngineVersion",
  "DescribeOrderableDBInstanceOptions:Engine*,EngineVersion,DBInstanceClass,LicenseModel,Vpc~b,Filters~l,MaxRecords~n,Marker",
  "DescribeReservedDBInstances:ReservedDBInstanceId,ReservedDBInstancesOfferingId,DBInstanceClass,Duration,ProductDescription,OfferingType,MultiAZ~b,Filters~l,MaxRecords~n,Marker",
  "DescribeReservedDBInstancesOfferings:ReservedDBInstancesOfferingId,DBInstanceClass,Duration,ProductDescription,OfferingType,MultiAZ~b,Filters~l,MaxRecords~n,Marker",
  "DownloadDBLogFilePortion:DBInstanceIdentifier*,LogFileName*,Marker,NumberOfLines~n",
  "ListTagsForResource:ResourceName*,Filters~l",
  "ModifyDBInstance:DBInstanceIdentifier*,AllocatedStorage~n,DBInstanceClass,DBSecurityGroups~l,VpcSecurityGroupIds~l,ApplyImmediately~b,MasterUserPassword,DBParameterGroupName,BackupRetentionPeriod~n,PreferredBackupWindow,PreferredMaintenanceWindow,MultiAZ~b,EngineVersion,AllowMajorVersionUpgrade~b,AutoMinorVersionUpgrade~b,Iops~n,OptionGroupName,NewDBInstanceIdentifier,StorageType,TdeCredentialArn,TdeCredentialPassword",
  "ModifyDBParameterGroup:DBParameterGroupName*,Parameters~l*",
  "ModifyDBSubnetGroup:DBSubnetGroupName*,DBSubnetGroupDescription,SubnetIds~l*",
  "ModifyEventSubscription:SubscriptionName*,SnsTopicArn,SourceType,EventCategories~l,Enabled~b",
  "ModifyOptionGroup:OptionGroupName*,OptionsToInclude~l,OptionsToRemove~l,ApplyImmediately~b",
  "PromoteReadReplica:DBInstanceIdentifier*,BackupRetentionPeriod~n,PreferredBackupWindow",
  "PurchaseReservedDBInstancesOffering:ReservedDBInstancesOfferingId*,ReservedDBInstanceId,DBInstanceCount~n,Tags~l",
  "RebootDBInstance:DBInstanceIdentifier*,ForceFailover~b",
  "RemoveSourceIdentifierFromSubscription:SubscriptionName*,SourceIdentifier*",
  "RemoveTagsFromResource:ResourceName*,TagKeys~l*",
  "ResetDBParameterGroup:DBParameterGroupName*,ResetAllParameters~b,Parameters~l",
  "RestoreDBInstanceFromDBSnapshot:DBInstanceIdentifier*,DBSnapshotIdentifier*,DBInstanceClass,Port~n,AvailabilityZone,DBSubnetGroupName,MultiAZ~b,PubliclyAccessible~b,AutoMinorVersionUpgrade~b,LicenseModel,DBName,Engine,Iops~n,OptionGroupName,Tags~l,StorageType,TdeCredentialArn,TdeCredentialPassword",
  "RestoreDBInstanceToPointInTime:SourceDBInstanceIdentifier*,TargetDBInstanceIdentifier*,RestoreTime~d,UseLatestRestorableTime~b,DBInstanceClass,Port~n,AvailabilityZone,DBSubnetGroupName,MultiAZ~b,PubliclyAccessible~b,AutoMinorVersionUpgrade~b,LicenseModel,DBName,Engine,Iops~n,OptionGroupName,Tags~l,StorageType,TdeCredentialArn,TdeCredentialPassword",
  "RevokeDBSecurityGroupIngress:DBSecurityGroupName*,CIDRIP,EC2SecurityGroupName,EC2SecurityGroupId,EC2SecurityGroupOwnerId",
] as const;

const KIND_BY_MARKER: Record<string, ParamKind> = { n: "num", b: "bool", d: "date", l: "list" };

function decodeParam(token: string): OperationParam {
  const required = token.endsWith("*");
  const body = required ? token.slice(0, -1) : token;
  const at = body.indexOf("~");
  if (at < 0) {
    return param(body, "str", required);
  }
  return param(body.slice(0, at), KIND_BY_MARKER[body.slice(at + 1)] ?? "str", required);
}

function decodeAction(row: string): Operation {
  const cut = row.indexOf(":");
  const id = row.slice(0, cut);
  const rest = row.slice(cut + 1);
  return {
    id,
    summary: `AWS Query action ${id}.`,
    params: rest.length === 0 ? [] : rest.split(",").map(decodeParam),
  };
}

/** Every action defined by the OpenAPI document, with its documented parameters. */
export const OPERATIONS: readonly Operation[] = ACTION_TABLE.map(decodeAction);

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

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 480, 500, 502, 503, 504]);
const RETRYABLE_CODES: ReadonlySet<string> = new Set([
  "Throttling",
  "ThrottlingException",
  "RequestLimitExceeded",
  "ServiceUnavailable",
  "InternalFailure",
  "InternalServerError",
  "SlowDown",
]);

/** Upper bound applied to any server-supplied retry hint. */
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
 * HTTP-date. Returns `undefined` for absent, malformed, oversized or past
 * values. The numeric form is validated with a linear scan instead of a
 * backtracking regular expression.
 */
export function parseRetryAfter(value: string | null, now = Date.now()): number | undefined {
  if (value === null || value.length > MAX_RETRY_AFTER_CHARS) {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  let numeric = true;
  let dots = 0;
  for (const char of trimmed) {
    if (char === ".") {
      dots += 1;
      if (dots > 1) {
        numeric = false;
        break;
      }
    } else if (char < "0" || char > "9") {
      numeric = false;
      break;
    }
  }
  if (numeric) {
    const seconds = Number(trimmed);
    return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : undefined;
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

/** Walks a parsed payload looking for `__proto__`, `constructor` or `prototype`. */
export function containsUnsafeKey(value: unknown, depth: number): boolean {
  if (depth > 64 || value === null || typeof value !== "object") {
    return false;
  }
  if (Array.isArray(value)) {
    return value.some((item) => containsUnsafeKey(item, depth + 1));
  }
  for (const key of Object.keys(value)) {
    if (UNSAFE_KEYS.has(key)) {
      return true;
    }
    if (containsUnsafeKey((value as Record<string, unknown>)[key], depth + 1)) {
      return true;
    }
  }
  return false;
}

/**
 * Parses a response payload defensively: oversized payloads are truncated,
 * JSON is parsed and JSON documents carrying prototype-mutating keys are
 * rejected instead of being handed to the caller as trusted data.
 */
export function parseData(text: string): unknown {
  const bounded = text.length > MAX_RESPONSE_CHARS ? text.slice(0, MAX_RESPONSE_CHARS) : text;
  if (bounded.length === 0) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(bounded) as unknown;
  } catch {
    return bounded;
  }
  if (containsUnsafeKey(parsed, 0)) {
    throw new Error("Refusing response payload containing prototype-polluting keys");
  }
  return parsed;
}

/** Extracts the first `<tag>value</tag>` field with a linear, non-backtracking scan. */
function xmlField(text: string, tag: string): string | undefined {
  const open = `<${tag}>`;
  const close = `</${tag}>`;
  const start = text.indexOf(open);
  if (start < 0) {
    return undefined;
  }
  const from = start + open.length;
  const end = text.indexOf(close, from);
  return end < 0 ? undefined : text.slice(from, end);
}

function errorCode(text: string, status: number): string {
  const code = xmlField(text.slice(0, MAX_ERROR_SCAN), "Code");
  return code !== undefined && code.length > 0 ? code : `HttpStatus${status}`;
}

function errorMessage(text: string, status: number, code: string): string {
  const message = xmlField(text.slice(0, MAX_ERROR_SCAN), "Message");
  return redact(
    message !== undefined && message.length > 0 ? `${code}: ${message}` : `HTTP ${status} ${code}`
  );
}

/**
 * Splits a path into its head (path part) and tail (query plus fragment), so
 * traversal checks only ever inspect the part that influences the origin.
 */
function splitPath(path: string): { head: string; tail: string } {
  const cut = path.search(/[?#]/);
  return cut < 0 ? { head: path, tail: "" } : { head: path.slice(0, cut), tail: path.slice(cut) };
}

/**
 * Resolves `path` against the origin of `baseUrl`, refusing protocol-relative,
 * absolute, backslash-smuggled, credential-bearing or path-traversing paths
 * that would escape it (SSRF guard).
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  let base: URL;
  try {
    base = new URL(baseUrl);
  } catch {
    throw new Error("Refusing to use an invalid base URL");
  }
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error("Refusing to use a non-HTTP base URL");
  }
  if (base.username.length > 0 || base.password.length > 0) {
    throw new Error("Refusing to use a base URL with embedded credentials");
  }
  const { head, tail } = splitPath(path);
  const traversal = /(?:^|\/)\.\.(?:\/|$)/.test(head);
  if (/[\s\\]/.test(head) || traversal || ENCODED_TRAVERSAL.test(head)) {
    throw new Error("Refusing to send a request with a suspicious path");
  }
  const relative = head.startsWith("/") ? `${head}${tail}` : `/${head}${tail}`;
  if (relative.startsWith("//")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (url.toString().length > MAX_URL_CHARS) {
    throw new Error("Refusing to send an oversized request URL");
  }
  return url.toString();
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined` and
 * empty values are dropped and array values repeat the key. Prototype-mutating
 * keys, nested objects and non-finite numbers are rejected.
 */
export function appendQuery(path: string, params: Record<string, ParamValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    assertSafeKey(key);
    if (value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, String(item));
      }
    } else if (typeof value === "string" || typeof value === "boolean") {
      search.append(key, String(value));
    } else if (typeof value === "number") {
      if (!Number.isFinite(value)) {
        throw new Error(`Parameter "${key}" must be a finite number`);
      }
      search.append(key, String(value));
    } else {
      throw new Error(`Parameter "${key}" must be a primitive value`);
    }
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const { head, tail } = splitPath(path);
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
 * Origin locking, header/token validation, response bounding, timeouts, abort
 * forwarding, single-flight token refresh and retry with exponential backoff
 * live in {@link RdsClient.invoke}; each action method is a thin typed wrapper
 * installed from {@link OPERATIONS} on the prototype.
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
    if (!REGION_NAME.test(region)) {
      throw new Error("Refusing invalid AWS region");
    }
    this.baseUrl = resolveBaseUrl(config.baseUrl ?? `https://rds.${region}.amazonaws.com`);
    this.defaultHeaders = {
      Accept: "text/xml, application/xml",
      ...config.headers,
    };
    for (const [name, value] of Object.entries(this.defaultHeaders)) {
      assertSafeHeader(name, value);
    }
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
    const known = new Set(operation.params.map((entry) => entry.name));
    for (const [name, value] of Object.entries(params)) {
      assertSafeKey(name);
      if (!known.has(name)) {
        throw new Error(`Unknown parameter "${name}" for ${operationId}`);
      }
      if (value === undefined || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        if (value.length === 0) {
          throw new Error(`Parameter "${name}" must not be an empty list`);
        }
        continue;
      }
      if (typeof value === "number" && !Number.isFinite(value)) {
        throw new Error(`Parameter "${name}" must be a finite number`);
      }
      if (typeof value === "object") {
        throw new Error(`Parameter "${name}" must be a primitive value`);
      }
    }
    for (const entry of operation.params) {
      if (!entry.required) {
        continue;
      }
      const value = params[entry.name];
      if (value === undefined || value === "") {
        throw new Error(`Missing required parameter "${entry.name}" for ${operationId}`);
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
      this.cachedToken = assertSafeToken(await this.tokens.getToken());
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
    this.cachedToken = assertSafeToken(await this.tokens.refreshIfStale(seenGeneration));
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
      assertSafeHeader(key, value);
      merged.set(key, value);
    }
    if (token !== null) {
      assertSafeHeader("Authorization", `Bearer ${token}`);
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
        const bounded = text.length > MAX_RESPONSE_CHARS ? text.slice(0, MAX_RESPONSE_CHARS) : text;
        return {
          kind: "ok",
          result: {
            status: response.status,
            headers: response.headers,
            text: bounded,
            data: parseData(bounded),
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
          text.slice(0, MAX_ERROR_SCAN)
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
          value.forEach((item, index) => form.append(`${key}.member.${index + 1}`, item));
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
}

/** Operation ids declared by {@link ACTION_TABLE}. */
type ActionId = (typeof ACTION_TABLE)[number] extends `${infer Head}:${string}` ? Head : never;

/** Typed per-action methods installed on {@link RdsClient}. */
export type ActionMethods = {
  [K in ActionId as Uncapitalize<K>]: (
    params?: Record<string, ParamValue>,
    options?: RequestOptions
  ) => Promise<RdsResult>;
};

/** The client also exposes one typed method per action of the OpenAPI document. */
export interface RdsClient extends ActionMethods {}

/**
 * Installs one typed method per action (`describeDBInstances`, ...) on the
 * client prototype by lower-casing the first letter of the action id. The
 * wrapper body is shared, so the per-action cost is one table row, not one
 * distinct function.
 */
for (const operation of OPERATIONS) {
  const method = operation.id.charAt(0).toLowerCase() + operation.id.slice(1);
  (RdsClient.prototype as unknown as Record<string, unknown>)[method] = function (
    this: RdsClient,
    params: Record<string, ParamValue> = {},
    options?: RequestOptions
  ): Promise<RdsResult> {
    return this.invoke("GET", operation.id, params, options);
  };
}

/** Validates and normalises a configured base URL (scheme, host, path prefix). */
export function resolveBaseUrl(baseUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error("Refusing to use an invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Refusing to use a non-HTTP base URL");
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new Error("Refusing to use a base URL with embedded credentials");
  }
  return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, "");
}

/** Creates a client with the given configuration. */
export function createClient(config: RdsClientConfig = {}): RdsClient {
  return new RdsClient(config);
}
