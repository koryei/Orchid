/**
 * Zero-dependency TypeScript SDK for AWS Application Migration Service (MGN).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. Every operation of
 * `specs/valid/apisguru-apis-amazonaws.com-mgn-2020-02-26-openapi.json` is
 * exposed as a typed method and listed in {@link SDK_ENDPOINTS}. The wire
 * method, path and argument shape of each operation live once in the `OPS`
 * table; methods are installed from that table, so the minified bundle carries
 * one short row per endpoint instead of one function per endpoint.
 */
import {
  assertBoundedInput,
  assertSafeBaseUrl,
  assertSafePathParam,
  assertSafeQueryValue,
  redactError,
  sanitizeHeaders,
} from "./security";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** One entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call transport options. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Query string values used by the paginated and tag operations. */
export interface QueryOptions {
  maxResults?: string | number;
  nextToken?: string;
  tagKeys?: string[];
}

/** A request handed to an optional signer hook (for example AWS SigV4). */
export interface SignableRequest {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: string | undefined;
}

/** Returns extra headers, such as an `Authorization` signature, for a request. */
export type Signer = (
  request: SignableRequest
) => Record<string, string> | Promise<Record<string, string>>;

/** Configuration for {@link MgnClient}. */
export interface MgnClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  signer?: Signer;
}

/** Error thrown for every non-2xx response. */
export class MgnApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "MgnApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://mgn.${DEFAULT_REGION}.amazonaws.com`;

/** Map of tag key to tag value. */
export type TagsMap = Record<string, string>;
/** Account identifier, 12 or more digits. */
export type AccountID = string;
/** Application identifier, `app-` followed by 17 alphanumerics. */
export type ApplicationID = string;
/** Wave identifier, `wave-` followed by 17 alphanumerics. */
export type WaveID = string;
/** Source Server identifier, `s-` followed by 17 alphanumerics. */
export type SourceServerID = string;
/** Launch Configuration Template identifier. */
export type LaunchConfigurationTemplateID = string;
/** Replication Configuration Template identifier. */
export type ReplicationConfigurationTemplateID = string;
/** Job identifier, `mgnjob-` followed by 17 alphanumerics. */
export type JobID = string;
/** Export identifier, `export-` followed by 17 alphanumerics. */
export type ExportID = string;
/** Import identifier, `import-` followed by 17 alphanumerics. */
export type ImportID = string;
/** vCenter client identifier. */
export type VcenterClientID = string;
/** Amazon Resource Name. */
export type Arn = string;
/** Opaque pagination token. */
export type PaginationToken = string;
/** ISO-8601 timestamp string. */
export type ISO8601DatetimeString = string;
/** Launch disposition of a target instance in EC2. */
export type LaunchDisposition = "STOPPED" | "STARTED";
/** Target instance type right-sizing method. */
export type TargetInstanceTypeRightSizingMethod = "NONE" | "BASIC";
/** Replication engine used by a Source Server. */
export type ReplicationType = "AGENT_BASED" | "SNAPSHOT_SHIPPING";
/** Lifecycle state of a Source Server. */
export type LifeCycleState =
  | "STOPPED"
  | "NOT_READY"
  | "READY_FOR_TEST"
  | "TESTING"
  | "READY_FOR_CUTOVER"
  | "CUTTING_OVER"
  | "CUTOVER"
  | "DISCONNECTED"
  | "DISCOVERED"
  | "PENDING_INSTALLATION";

/** Machine license configuration. */
export interface Licensing {
  osByol?: boolean;
}

/** Launch template disk configuration. */
export interface LaunchTemplateDiskConf {
  iops?: number;
  throughput?: number;
  volumeType?: "io1" | "io2" | "gp3" | "gp2" | "st1" | "sc1" | "standard";
}

/** AWS Systems Manager Document executed after launch. */
export interface SsmDocument {
  actionName: string;
  ssmDocumentName: string;
  mustSucceedForCutover?: boolean;
  timeoutSeconds?: number;
  parameters?: Record<string, unknown>;
  externalParameters?: Record<string, unknown>;
}

/** Post launch actions executed on the Test or Cutover instance. */
export interface PostLaunchActions {
  deployment?: "TEST_AND_CUTOVER" | "CUTOVER_ONLY" | "TEST_ONLY";
  s3LogBucket?: string;
  s3OutputKeyPrefix?: string;
  cloudWatchLogGroupName?: string;
  ssmDocuments?: SsmDocument[];
}

/** Configuration of a replicated disk. */
export interface ReplicationConfigurationReplicatedDisk {
  deviceName?: string;
  iops?: number;
  isBootDisk?: boolean;
  stagingDiskType?: "AUTO" | "GP2" | "IO1" | "SC1" | "ST1" | "STANDARD" | "GP3" | "IO2";
  throughput?: number;
}

/** An Application grouping Source Servers and Waves. */
export interface Application extends JsonObject {
  applicationID?: ApplicationID;
  arn?: Arn;
  name?: string;
  description?: string;
  isArchived?: boolean;
  waveID?: WaveID;
  tags?: TagsMap;
}

/** A Wave grouping Applications. */
export interface Wave extends JsonObject {
  waveID?: WaveID;
  arn?: Arn;
  name?: string;
  description?: string;
  isArchived?: boolean;
  tags?: TagsMap;
}

/** A Source Server protected by MGN. */
export interface SourceServer extends JsonObject {
  sourceServerID?: SourceServerID;
  arn?: Arn;
  applicationID?: ApplicationID;
  isArchived?: boolean;
  replicationType?: ReplicationType;
  tags?: TagsMap;
}

/** An asynchronous MGN workflow. */
export interface Job extends JsonObject {
  jobID: JobID;
  arn?: Arn;
  type?: "LAUNCH" | "TERMINATE";
  status?: "PENDING" | "STARTED" | "COMPLETED";
  initiatedBy?: "START_TEST" | "START_CUTOVER" | "DIAGNOSTIC" | "TERMINATE";
  creationDateTime?: ISO8601DatetimeString;
  endDateTime?: ISO8601DatetimeString;
  tags?: TagsMap;
}

/** Account level Launch Configuration Template. */
export interface LaunchConfigurationTemplate extends JsonObject {
  launchConfigurationTemplateID: LaunchConfigurationTemplateID;
  arn?: Arn;
  ec2LaunchTemplateID?: string;
  launchDisposition?: LaunchDisposition;
  targetInstanceTypeRightSizingMethod?: TargetInstanceTypeRightSizingMethod;
  copyPrivateIp?: boolean;
  copyTags?: boolean;
  licensing?: Licensing;
  tags?: TagsMap;
}

/** Account level Replication Configuration Template. */
export interface ReplicationConfigurationTemplate extends JsonObject {
  replicationConfigurationTemplateID: ReplicationConfigurationTemplateID;
  arn?: Arn;
  stagingAreaSubnetId?: string;
  associateDefaultSecurityGroup?: boolean;
  replicationServersSecurityGroupsIDs?: string[];
  replicationServerInstanceType?: string;
  useDedicatedReplicationServer?: boolean;
  defaultLargeStagingDiskType?: "GP2" | "ST1" | "GP3";
  ebsEncryption?: "DEFAULT" | "CUSTOM";
  ebsEncryptionKeyArn?: Arn;
  bandwidthThrottling?: number;
  dataPlaneRouting?: "PRIVATE_IP" | "PUBLIC_IP";
  createPublicIP?: boolean;
  stagingAreaTags?: TagsMap;
  useFipsEndpoint?: boolean;
  tags?: TagsMap;
}

/** Launch configuration of a Source Server. */
export interface LaunchConfiguration extends JsonObject {
  sourceServerID?: SourceServerID;
  name?: string;
  ec2LaunchTemplateID?: string;
  launchDisposition?: LaunchDisposition;
  targetInstanceTypeRightSizingMethod?: TargetInstanceTypeRightSizingMethod;
  copyPrivateIp?: boolean;
  copyTags?: boolean;
  licensing?: Licensing;
  postLaunchActions?: PostLaunchActions;
}

/** Replication configuration of a Source Server. */
export interface ReplicationConfiguration extends JsonObject {
  sourceServerID?: SourceServerID;
  name?: string;
  stagingAreaSubnetId?: string;
  associateDefaultSecurityGroup?: boolean;
  replicationServersSecurityGroupsIDs?: string[];
  replicationServerInstanceType?: string;
  useDedicatedReplicationServer?: boolean;
  defaultLargeStagingDiskType?: "GP2" | "ST1" | "GP3";
  ebsEncryption?: "DEFAULT" | "CUSTOM";
  ebsEncryptionKeyArn?: Arn;
  bandwidthThrottling?: number;
  dataPlaneRouting?: "PRIVATE_IP" | "PUBLIC_IP";
  createPublicIP?: boolean;
  stagingAreaTags?: TagsMap;
  useFipsEndpoint?: boolean;
  replicatedDisks?: ReplicationConfigurationReplicatedDisk[];
}

/** Post migration custom action attached to a Source Server. */
export interface SourceServerActionDocument extends JsonObject {
  actionID?: string;
  actionName?: string;
  documentIdentifier?: string;
  order?: number;
  active?: boolean;
  timeoutSeconds?: number;
  sourceServerID?: SourceServerID;
}

/** Post migration custom action attached to a Launch Configuration Template. */
export interface TemplateActionDocument extends JsonObject {
  actionID?: string;
  actionName?: string;
  documentIdentifier?: string;
  order?: number;
  active?: boolean;
  timeoutSeconds?: number;
  launchConfigurationTemplateID?: LaunchConfigurationTemplateID;
}

export interface AssociateSourceServersRequest extends JsonObject {
  applicationID: ApplicationID;
  sourceServerIDs: SourceServerID[];
  accountID?: AccountID;
}

export interface CreateApplicationRequest extends JsonObject {
  name: string;
  description?: string;
  tags?: TagsMap;
  accountID?: AccountID;
}

export interface CreateWaveRequest extends JsonObject {
  name: string;
  description?: string;
  tags?: TagsMap;
  accountID?: AccountID;
}

export interface StartCutoverRequest extends JsonObject {
  sourceServerIDs: SourceServerID[];
  tags?: TagsMap;
  accountID?: AccountID;
}

export interface StartTestRequest extends JsonObject {
  sourceServerIDs: SourceServerID[];
  tags?: TagsMap;
  accountID?: AccountID;
}

export interface TerminateTargetInstancesRequest extends JsonObject {
  sourceServerIDs: SourceServerID[];
  tags?: TagsMap;
  accountID?: AccountID;
}

export interface TagResourceRequest extends JsonObject {
  tags: TagsMap;
}

export interface StartExportRequest extends JsonObject {
  s3Bucket: string;
  s3Key: string;
  s3BucketOwner?: AccountID;
}

export interface StartImportRequest extends JsonObject {
  s3BucketSource: { s3Bucket?: string; s3BucketOwner?: AccountID; s3Key?: string };
  clientToken?: string;
}

/**
 * `[method, path, argTemplate]` per operation, keyed by operation ID.
 * `argTemplate` names how the method's positional arguments map onto
 * {@link SendOptions}: `p`/`q` add a path parameter or query, `b` adds a body.
 */
const OPS = {
  ArchiveApplication: ["POST", "/ArchiveApplication"],
  ArchiveWave: ["POST", "/ArchiveWave"],
  AssociateApplications: ["POST", "/AssociateApplications"],
  AssociateSourceServers: ["POST", "/AssociateSourceServers"],
  ChangeServerLifeCycleState: ["POST", "/ChangeServerLifeCycleState"],
  CreateApplication: ["POST", "/CreateApplication"],
  CreateLaunchConfigurationTemplate: ["POST", "/CreateLaunchConfigurationTemplate"],
  CreateReplicationConfigurationTemplate: ["POST", "/CreateReplicationConfigurationTemplate"],
  CreateWave: ["POST", "/CreateWave"],
  DeleteApplication: ["POST", "/DeleteApplication"],
  DeleteJob: ["POST", "/DeleteJob"],
  DeleteLaunchConfigurationTemplate: ["POST", "/DeleteLaunchConfigurationTemplate"],
  DeleteReplicationConfigurationTemplate: ["POST", "/DeleteReplicationConfigurationTemplate"],
  DeleteSourceServer: ["POST", "/DeleteSourceServer"],
  DeleteVcenterClient: ["POST", "/DeleteVcenterClient"],
  DeleteWave: ["POST", "/DeleteWave"],
  DescribeJobLogItems: ["POST", "/DescribeJobLogItems"],
  DescribeJobs: ["POST", "/DescribeJobs"],
  DescribeLaunchConfigurationTemplates: ["POST", "/DescribeLaunchConfigurationTemplates"],
  DescribeReplicationConfigurationTemplates: ["POST", "/DescribeReplicationConfigurationTemplates"],
  DescribeSourceServers: ["POST", "/DescribeSourceServers"],
  DescribeVcenterClients: ["GET", "/DescribeVcenterClients", "q"],
  DisassociateApplications: ["POST", "/DisassociateApplications"],
  DisassociateSourceServers: ["POST", "/DisassociateSourceServers"],
  DisconnectFromService: ["POST", "/DisconnectFromService"],
  FinalizeCutover: ["POST", "/FinalizeCutover"],
  GetLaunchConfiguration: ["POST", "/GetLaunchConfiguration"],
  GetReplicationConfiguration: ["POST", "/GetReplicationConfiguration"],
  InitializeService: ["POST", "/InitializeService", "o"],
  ListApplications: ["POST", "/ListApplications"],
  ListExportErrors: ["POST", "/ListExportErrors"],
  ListExports: ["POST", "/ListExports"],
  ListImportErrors: ["POST", "/ListImportErrors"],
  ListImports: ["POST", "/ListImports"],
  ListManagedAccounts: ["POST", "/ListManagedAccounts"],
  ListSourceServerActions: ["POST", "/ListSourceServerActions"],
  ListTagsForResource: ["GET", "/tags/{resourceArn}", "p"],
  TagResource: ["POST", "/tags/{resourceArn}", "pb"],
  ListTemplateActions: ["POST", "/ListTemplateActions"],
  ListWaves: ["POST", "/ListWaves"],
  MarkAsArchived: ["POST", "/MarkAsArchived"],
  PauseReplication: ["POST", "/PauseReplication"],
  PutSourceServerAction: ["POST", "/PutSourceServerAction"],
  PutTemplateAction: ["POST", "/PutTemplateAction"],
  RemoveSourceServerAction: ["POST", "/RemoveSourceServerAction"],
  RemoveTemplateAction: ["POST", "/RemoveTemplateAction"],
  ResumeReplication: ["POST", "/ResumeReplication"],
  RetryDataReplication: ["POST", "/RetryDataReplication"],
  StartCutover: ["POST", "/StartCutover"],
  StartExport: ["POST", "/StartExport"],
  StartImport: ["POST", "/StartImport"],
  StartReplication: ["POST", "/StartReplication"],
  StartTest: ["POST", "/StartTest"],
  StopReplication: ["POST", "/StopReplication"],
  TerminateTargetInstances: ["POST", "/TerminateTargetInstances"],
  UnarchiveApplication: ["POST", "/UnarchiveApplication"],
  UnarchiveWave: ["POST", "/UnarchiveWave"],
  UntagResource: ["DELETE", "/tags/{resourceArn}#tagKeys", "pq"],
  UpdateApplication: ["POST", "/UpdateApplication"],
  UpdateLaunchConfiguration: ["POST", "/UpdateLaunchConfiguration"],
  UpdateLaunchConfigurationTemplate: ["POST", "/UpdateLaunchConfigurationTemplate"],
  UpdateReplicationConfiguration: ["POST", "/UpdateReplicationConfiguration"],
  UpdateReplicationConfigurationTemplate: ["POST", "/UpdateReplicationConfigurationTemplate"],
  UpdateSourceServerReplicationType: ["POST", "/UpdateSourceServerReplicationType"],
  UpdateWave: ["POST", "/UpdateWave"],
} as const;

/** Operation ID of one row of {@link OPS}. */
export type OperationId = keyof typeof OPS;

/** One row of {@link OPS}: method, path and an optional argument template. */
type Row = readonly [string, string, string?];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.keys(OPS).map((operationId) => {
  const row = OPS[operationId as OperationId] as Row;
  return { method: row[0], path: row[1], operationId };
});

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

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

function fillPath(path: string, params: Record<string, string> | undefined): string {
  const filled = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params?.[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    assertSafePathParam(key, value);
    return encodeURIComponent(value);
  });
  const relative = filled.startsWith("/") ? filled : `/${filled}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return relative;
}

function appendQuery(url: URL, query: QueryOptions | undefined): void {
  if (query === undefined) {
    return;
  }
  if (query.maxResults !== undefined) {
    url.searchParams.set("maxResults", assertSafeQueryValue("maxResults", String(query.maxResults)));
  }
  if (query.nextToken !== undefined && query.nextToken !== "") {
    url.searchParams.set("nextToken", assertSafeQueryValue("nextToken", query.nextToken));
  }
  for (const key of query.tagKeys ?? []) {
    url.searchParams.append("tagKeys", assertSafeQueryValue("tagKeys", key));
  }
}

/**
 * Builds an absolute request URL, refusing anything that escapes the
 * configured origin so a hostile path parameter cannot cause SSRF.
 */
export function buildRequestUrl(
  baseUrl: string,
  path: string,
  pathParams?: Record<string, string>,
  query?: QueryOptions
): string {
  const base = new URL(assertSafeBaseUrl(baseUrl));
  const url = new URL(`${base.origin}${fillPath(path, pathParams)}`);
  if (url.origin !== base.origin) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  appendQuery(url, query);
  return url.toString();
}

/** Arguments of one `call`: path parameters, query string and JSON body. */
export interface SendOptions {
  pathParams?: Record<string, string>;
  query?: QueryOptions;
  body?: JsonObject;
}

/**
 * Client for AWS Application Migration Service.
 *
 * Transport concerns (origin locking, header validation, payload bounds,
 * timeouts, abort signals and retry with backoff) live in one place so every
 * endpoint method stays a thin wrapper over {@link MgnClient.call}. The
 * wrappers themselves are installed from {@link OPS} on the prototype.
 */
export class MgnClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly signer: Signer | undefined;

  constructor(config: MgnClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = assertSafeBaseUrl(config.baseUrl ?? `https://mgn.${region}.amazonaws.com`);
    this.defaultHeaders = sanitizeHeaders({
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    });
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.signer = config.signer;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string, pathParams?: Record<string, string>, query?: QueryOptions): string {
    return buildRequestUrl(this.baseUrl, path, pathParams, query);
  }

  /**
   * Performs one operation by ID: resolves its method and path from the
   * operation table, then runs the bounded, retrying transport.
   */
  async call<T>(operationId: OperationId, sendOptions?: SendOptions, options?: RequestOptions): Promise<T> {
    const row = OPS[operationId] as Row;
    const method = row[0];
    const url = this.buildUrl(row[1], sendOptions?.pathParams, sendOptions?.query);
    if (sendOptions?.body !== undefined) {
      assertBoundedInput(sendOptions.body);
    }
    const payload = sendOptions?.body === undefined ? undefined : JSON.stringify(sendOptions.body);
    const requestHeaders = sanitizeHeaders(options?.headers);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headerRecord: Record<string, string> = { ...this.defaultHeaders, ...requestHeaders };
        if (this.signer !== undefined) {
          const signed = await this.signer({ method, url, headers: headerRecord, body: payload });
          for (const [key, value] of Object.entries(sanitizeHeaders(signed))) {
            headerRecord[key] = value;
          }
        }
        const response = await this.fetchImpl(url, {
          method,
          headers: new Headers(headerRecord),
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new MgnApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof MgnApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
          continue;
        }
        throw redactError(error);
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw redactError(lastError);
  }
}

const ARN_PARAM = "resourceArn";

/** Sends one installed method call using the row's argument template. */
type Sender = (
  client: MgnClient,
  operationId: OperationId,
  a?: unknown,
  b?: unknown,
  c?: unknown
) => Promise<unknown>;

const SENDERS: Record<string, Sender> = {
  o: (client, operationId, a) => client.call(operationId, undefined, a as RequestOptions),
  q: (client, operationId, a, b) =>
    client.call(operationId, { query: a as QueryOptions }, b as RequestOptions),
  p: (client, operationId, a, b) =>
    client.call(operationId, { pathParams: { [ARN_PARAM]: String(a) } }, b as RequestOptions),
  pb: (client, operationId, a, b, c) =>
    client.call(
      operationId,
      { pathParams: { [ARN_PARAM]: String(a) }, body: b as JsonObject },
      c as RequestOptions
    ),
  pq: (client, operationId, a, b, c) =>
    client.call(
      operationId,
      { pathParams: { [ARN_PARAM]: String(a) }, query: { tagKeys: b as string[] } },
      c as RequestOptions
    ),
  "": (client, operationId, a, b, c) =>
    client.call(operationId, { body: a as JsonObject, query: b as QueryOptions }, c as RequestOptions),
};

const proto = MgnClient.prototype as unknown as Record<string, unknown>;

for (const operationId of Object.keys(OPS) as OperationId[]) {
  const row = OPS[operationId] as Row;
  const send = SENDERS[row[2] ?? ""] as Sender;
  proto[operationId.charAt(0).toLowerCase() + operationId.slice(1)] = function (
    this: MgnClient,
    a?: unknown,
    b?: unknown,
    c?: unknown
  ): Promise<unknown> {
    return send(this, operationId, a, b, c);
  };
}

/** Turns `PascalCase` operation IDs into `camelCase` method names. */
type MethodName<K extends string> = K extends `${infer Head}${infer Rest}`
  ? `${Lowercase<Head>}${Rest}`
  : K;

/** Signature of an operation that only takes a JSON body and query options. */
type BodyMethod = (
  body?: JsonObject,
  query?: QueryOptions,
  options?: RequestOptions
) => Promise<JsonObject>;
/** Signature of an operation that only takes query options. */
type QueryMethod = (query?: QueryOptions, options?: RequestOptions) => Promise<JsonObject>;
/** Signature of an operation that only takes transport options. */
type OptionsMethod = (options?: RequestOptions) => Promise<JsonObject>;
/** Signature of an operation that takes one path parameter. */
type PathMethod = (value: string, options?: RequestOptions) => Promise<JsonObject>;
/** Signature of an operation that takes one path parameter and a body. */
type PathBodyMethod = (
  value: string,
  body?: JsonObject,
  options?: RequestOptions
) => Promise<JsonObject>;
/** Signature of an operation that takes one path parameter and a query list. */
type PathQueryMethod = (
  value: string,
  tagKeys: string[],
  options?: RequestOptions
) => Promise<JsonObject>;

type OptionsOnlyOp = "InitializeService";
type QueryOnlyOp = "DescribeVcenterClients";
type PathOp = "ListTagsForResource";
type PathBodyOp = "TagResource";
type PathQueryOp = "UntagResource";
type BodyOp = Exclude<
  OperationId,
  OptionsOnlyOp | QueryOnlyOp | PathOp | PathBodyOp | PathQueryOp
>;

/**
 * Every operation of the service as a method, installed from {@link OPS}.
 *
 * The declarations below are compile-time only: at runtime each method is the
 * prototype function created by the table loop above.
 */
export interface MgnClient
  extends Record<MethodName<OptionsOnlyOp>, OptionsMethod>,
    Record<MethodName<QueryOnlyOp>, QueryMethod>,
    Record<MethodName<PathOp>, PathMethod>,
    Record<MethodName<PathBodyOp>, PathBodyMethod>,
    Record<MethodName<PathQueryOp>, PathQueryMethod>,
    Record<MethodName<BodyOp>, BodyMethod> {}

/** Creates a client with the given configuration. */
export function createClient(config: MgnClientConfig = {}): MgnClient {
  return new MgnClient(config);
}
