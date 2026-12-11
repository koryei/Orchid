/**
 * Zero-dependency TypeScript SDK for AWS Network Firewall (2020-11-12).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose path selects the
 * operation, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-network-firewall-2020-11-12-openapi.json`.
 *
 * The runtime is a compact operation table: one shared request pipeline plus a
 * typed method per operation, so the minified gzipped bundle stays tiny while
 * the public type surface remains fully documented.
 */
import {
  assertSafeBaseUrl,
  assertSafeHeader,
  redactSecrets,
  sanitizePayload,
} from "./security";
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

/** Configuration for {@link NetworkFirewallClient}. */
export interface NetworkFirewallClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Amazon Resource Name identifying a Network Firewall resource. */
export type ResourceArn = string;
/** Descriptive resource name: letters, digits and hyphens. */
export type ResourceName = string;
/** Unique resource identifier (UUID). */
export type ResourceId = string;
/** Optimistic locking token returned by write operations. */
export type UpdateToken = string;
/** Opaque pagination token. */
export type PaginationToken = string;
/** Identifier of a VPC. */
export type VpcId = string;
/** Size of a rule group's operating capacity. */
export type RuleCapacity = number;
/** Kind of rule group. */
export type RuleGroupType = "STATELESS" | "STATEFUL";
/** Kind of resources listed. */
export type ResourceManagedStatus = "MANAGED" | "ACCOUNT";
/** Category of an AWS managed rule group. */
export type ResourceManagedType = "AWS_MANAGED_THREAT_SIGNATURES" | "AWS_MANAGED_DOMAIN_LISTS";
/** Kind of log emitted by the firewall. */
export type LogType = "ALERT" | "FLOW";
/** Storage destination for firewall logs. */
export type LogDestinationType = "S3" | "CloudWatchLogs" | "KinesisDataFirehose";
/** Lifecycle state of a resource. */
export type ResourceStatus = "ACTIVE" | "DELETING";
/** Readiness of a firewall. */
export type FirewallStatusValue = "PROVISIONING" | "DELETING" | "READY";
/** Sync state of the firewall configuration. */
export type ConfigurationSyncState = "PENDING" | "IN_SYNC" | "CAPACITY_CONSTRAINED";
/** KMS key ownership. */
export type EncryptionType = "CUSTOMER_KMS" | "AWS_OWNED_KMS_KEY";
/** Order in which stateful rules are evaluated. */
export type RuleOrder = "DEFAULT_ACTION_ORDER" | "STRICT_ORDER";
/** How mid-stream failures are handled. */
export type StreamExceptionPolicy = "DROP" | "CONTINUE" | "REJECT";
/** Action taken by a stateful rule. */
export type StatefulAction = "PASS" | "DROP" | "ALERT" | "REJECT";
/** Override applied to a managed rule group inside a policy. */
export type OverrideAction = "DROP_TO_ALERT";
/** IP address family of a subnet mapping. */
export type IPAddressType = "DUALSTACK" | "IPV4" | "IPV6";
/** Subnet association state. */
export type AttachmentStatus = "CREATING" | "DELETING" | "FAILED" | "ERROR" | "SCALING" | "READY";
/** Per-object sync state. */
export type PerObjectSyncStatus = "PENDING" | "IN_SYNC" | "CAPACITY_CONSTRAINED";

/** A tag attached to a resource. */
export interface Tag {
  Key: string;
  Value: string;
}

/** A subnet that the firewall uses for an endpoint. */
export interface SubnetMapping {
  SubnetId: string;
  IPAddressType?: IPAddressType;
}

/** Attachment status for one firewall endpoint. */
export interface Attachment {
  SubnetId?: string;
  EndpointId?: string;
  Status?: AttachmentStatus;
  StatusMessage?: string;
}

/** Per-object configuration status inside one sync state. */
export interface PerObjectStatus {
  SyncStatus?: PerObjectSyncStatus;
  UpdateToken?: UpdateToken;
}

/** Sync state of one Availability Zone. */
export interface SyncState {
  Attachment?: Attachment;
  Config?: Record<string, PerObjectStatus>;
}

/** CIDR usage of the IP set references in a firewall. */
export interface CIDRSummary {
  AvailableCIDRCount?: number;
  UtilizedCIDRCount?: number;
  IPSetReferences?: Record<string, { ResolvedCIDRCount?: number }>;
}

/** Capacity usage summary of a firewall's reference sets. */
export interface CapacityUsageSummary {
  CIDRs?: CIDRSummary;
}

/** Detailed status of a firewall. */
export interface FirewallStatus {
  Status: FirewallStatusValue;
  ConfigurationSyncStateSummary: ConfigurationSyncState;
  SyncStates?: Record<string, SyncState>;
  CapacityUsageSummary?: CapacityUsageSummary;
}

/** Encryption settings for a resource. */
export interface EncryptionConfiguration {
  KeyId?: string;
  Type: EncryptionType;
}

/** Firewall configuration. */
export interface Firewall {
  FirewallName?: ResourceName;
  FirewallArn?: ResourceArn;
  FirewallPolicyArn: ResourceArn;
  VpcId: VpcId;
  SubnetMappings: SubnetMapping[];
  DeleteProtection?: boolean;
  SubnetChangeProtection?: boolean;
  FirewallPolicyChangeProtection?: boolean;
  Description?: string;
  FirewallId: ResourceId;
  Tags?: Tag[];
  EncryptionConfiguration?: EncryptionConfiguration;
}

/** High-level firewall metadata. */
export interface FirewallMetadata {
  FirewallName?: ResourceName;
  FirewallArn?: ResourceArn;
}

/** High-level firewall policy metadata. */
export interface FirewallPolicyMetadata {
  Name?: ResourceName;
  Arn?: ResourceArn;
}

/** High-level rule group metadata. */
export interface RuleGroupMetadata {
  Name?: ResourceName;
  Arn?: ResourceArn;
}

/** High-level TLS inspection configuration metadata. */
export interface TLSInspectionConfigurationMetadata {
  Name?: ResourceName;
  Arn?: ResourceArn;
}

/** High-level properties of a firewall policy. */
export interface FirewallPolicyResponse {
  FirewallPolicyName: ResourceName;
  FirewallPolicyArn: ResourceArn;
  FirewallPolicyId: ResourceId;
  Description?: string;
  FirewallPolicyStatus?: ResourceStatus;
  Tags?: Tag[];
  ConsumedStatelessRuleCapacity?: RuleCapacity;
  ConsumedStatefulRuleCapacity?: RuleCapacity;
  NumberOfAssociations?: number;
  EncryptionConfiguration?: EncryptionConfiguration;
  LastModifiedTime?: string;
}

/** High-level properties of a rule group. */
export interface RuleGroupResponse {
  RuleGroupArn: ResourceArn;
  RuleGroupName: ResourceName;
  RuleGroupId: ResourceId;
  Description?: string;
  Type?: RuleGroupType;
  Capacity?: RuleCapacity;
  RuleGroupStatus?: ResourceStatus;
  Tags?: Tag[];
  ConsumedCapacity?: RuleCapacity;
  NumberOfAssociations?: number;
  EncryptionConfiguration?: EncryptionConfiguration;
  SourceMetadata?: SourceMetadata;
  SnsTopic?: ResourceArn;
  LastModifiedTime?: string;
}

/** High-level properties of a TLS inspection configuration. */
export interface TLSInspectionConfigurationResponse {
  TLSInspectionConfigurationArn: ResourceArn;
  TLSInspectionConfigurationName: ResourceName;
  TLSInspectionConfigurationId: ResourceId;
  TLSInspectionConfigurationStatus?: ResourceStatus;
  Description?: string;
  Tags?: Tag[];
  LastModifiedTime?: string;
  NumberOfAssociations?: number;
  EncryptionConfiguration?: EncryptionConfiguration;
  Certificates?: TlsCertificateData[];
}

/** Certificate metadata used by a TLS inspection configuration. */
export interface TlsCertificateData {
  CertificateArn?: ResourceArn;
  CertificateSerial?: string;
  Status?: string;
  StatusMessage?: string;
}

/** Metadata about the managed rule group a rule group is copied from. */
export interface SourceMetadata {
  SourceArn?: ResourceArn;
  SourceUpdateToken?: UpdateToken;
}

/** Port range used by stateless match attributes. */
export interface PortRange {
  FromPort: number;
  ToPort: number;
}

/** TCP flag and mask pair. */
export interface TCPFlagField {
  Flags: string[];
  Masks?: string[];
}

/** Stateless packet match criteria. */
export interface MatchAttributes {
  Sources?: Array<{ AddressDefinition: string }>;
  Destinations?: Array<{ AddressDefinition: string }>;
  SourcePorts?: PortRange[];
  DestinationPorts?: PortRange[];
  Protocols?: number[];
  TCPFlags?: TCPFlagField[];
}

/** One dimension of a published CloudWatch metric. */
export interface Dimension {
  Value: string;
}

/** Custom stateless action definition. */
export interface ActionDefinition {
  PublishMetricAction?: { Dimensions: Dimension[] };
}

/** Named custom action. */
export interface CustomAction {
  ActionName: string;
  ActionDefinition: ActionDefinition;
}

/** A single stateless rule. */
export interface StatelessRule {
  RuleDefinition: { MatchAttributes: MatchAttributes; Actions: string[] };
  Priority: number;
}

/** Stateless rules plus their custom actions. */
export interface StatelessRulesAndCustomActions {
  StatelessRules: StatelessRule[];
  CustomActions?: CustomAction[];
}

/** Reference to a stateless rule group inside a policy. */
export interface StatelessRuleGroupReference {
  ResourceArn: ResourceArn;
  Priority: number;
}

/** Override applied to a stateful rule group inside a policy. */
export interface StatefulRuleGroupOverride {
  Action?: OverrideAction;
}

/** Reference to a stateful rule group inside a policy. */
export interface StatefulRuleGroupReference {
  ResourceArn: ResourceArn;
  Priority?: number;
  Override?: StatefulRuleGroupOverride;
}

/** Options governing stateful rule evaluation. */
export interface StatefulEngineOptions {
  RuleOrder?: RuleOrder;
  StreamExceptionPolicy?: StreamExceptionPolicy;
}

/** Options governing a stateful rule group. */
export interface StatefulRuleOptions {
  RuleOrder?: RuleOrder;
}

/** Header of a stateful rule. */
export interface Header {
  Protocol: string;
  Source: string;
  SourcePort: string;
  Direction: "FORWARD" | "ANY";
  Destination: string;
  DestinationPort: string;
}

/** One Suricata rule option. */
export interface RuleOption {
  Keyword: string;
  Settings?: string[];
}

/** A single stateful Suricata rule. */
export interface StatefulRule {
  Action: StatefulAction;
  Header: Header;
  RuleOptions: RuleOption[];
}

/** Domain list rule group source. */
export interface RulesSourceList {
  Targets: string[];
  TargetTypes: string[];
  GeneratedRulesType: "ALLOWLIST" | "DENYLIST";
}

/** Rule source for a rule group. */
export interface RulesSource {
  RulesString?: string;
  RulesSourceList?: RulesSourceList;
  StatefulRules?: StatefulRule[];
  StatelessRulesAndCustomActions?: StatelessRulesAndCustomActions;
}

/** IP set reference used as a rule variable. */
export interface IPSetReference {
  ReferenceArn?: ResourceArn;
}

/** Rule variables available to the rules of a rule group. */
export interface RuleVariables {
  IPSets?: Record<string, { Definition: string[] }>;
  PortSets?: Record<string, { Definition: string[] }>;
}

/** The rules of a rule group. */
export interface RuleGroup {
  RuleVariables?: RuleVariables;
  ReferenceSets?: { IPSetReferences?: Record<string, IPSetReference> };
  RulesSource: RulesSource;
  StatefulRuleOptions?: StatefulRuleOptions;
}

/** A firewall policy definition. */
export interface FirewallPolicy {
  StatelessRuleGroupReferences?: StatelessRuleGroupReference[];
  StatelessDefaultActions: string[];
  StatelessFragmentDefaultActions: string[];
  StatelessCustomActions?: CustomAction[];
  StatefulRuleGroupReferences?: StatefulRuleGroupReference[];
  StatefulDefaultActions?: string[];
  StatefulEngineOptions?: StatefulEngineOptions;
  TLSInspectionConfigurationArn?: ResourceArn;
  PolicyVariables?: PolicyVariables;
}

/** Variables that override default Suricata settings in a policy. */
export interface PolicyVariables {
  RuleVariables?: { IPSets?: Record<string, { Definition: string[] }> };
}

/** Server certificate used for TLS decryption. */
export interface ServerCertificate {
  ResourceArn?: ResourceArn;
}

/** Scope of traffic decrypted by a server certificate configuration. */
export interface ServerCertificateScope {
  Sources?: Array<{ AddressDefinition: string }>;
  Destinations?: Array<{ AddressDefinition: string }>;
  SourcePorts?: PortRange[];
  DestinationPorts?: PortRange[];
  Protocols?: number[];
}

/** Server certificates plus the scope they apply to. */
export interface ServerCertificateConfiguration {
  ServerCertificates?: ServerCertificate[];
  Scopes?: ServerCertificateScope[];
}

/** A TLS inspection configuration definition. */
export interface TLSInspectionConfiguration {
  ServerCertificateConfigurations?: ServerCertificateConfiguration[];
}

/** Logging destination settings for one log type. */
export interface LogDestinationConfig {
  LogType: LogType;
  LogDestinationType: LogDestinationType;
  LogDestination: Record<string, string>;
}

/** Logging configuration of a firewall. */
export interface LoggingConfiguration {
  LogDestinationConfigs: LogDestinationConfig[];
}

/** A single request parameter of an operation. */
export interface OperationParameter {
  name: string;
  in: "header" | "query";
  required: boolean;
  description?: string;
}

/** One operation of the SDK. */
export interface Operation {
  operationId: string;
  method: "POST";
  path: string;
  description: string;
}

/** Typed method for every operation, keyed by its camelCase operation id. */
export interface NetworkFirewallMethods {
  associateFirewallPolicy(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  associateSubnets(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  createFirewall(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  createFirewallPolicy(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  createRuleGroup(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  createTLSInspectionConfiguration(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  deleteFirewall(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  deleteFirewallPolicy(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  deleteResourcePolicy(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  deleteRuleGroup(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  deleteTLSInspectionConfiguration(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  describeFirewall(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  describeFirewallPolicy(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  describeLoggingConfiguration(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  describeResourcePolicy(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  describeRuleGroup(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  describeRuleGroupMetadata(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  describeTLSInspectionConfiguration(
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject>;
  disassociateSubnets(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  listFirewallPolicies(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  listFirewalls(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  listRuleGroups(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  listTLSInspectionConfigurations(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  listTagsForResource(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  putResourcePolicy(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  tagResource(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  untagResource(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  updateFirewallDeleteProtection(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  updateFirewallDescription(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  updateFirewallEncryptionConfiguration(
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject>;
  updateFirewallPolicy(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  updateFirewallPolicyChangeProtection(
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject>;
  updateLoggingConfiguration(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  updateRuleGroup(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  updateSubnetChangeProtection(body?: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  updateTLSInspectionConfiguration(
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject>;
}

/**
 * Error thrown for every non-2xx response.
 *
 * The message is credential-free: only the status and the operation id are
 * included, and the response body is redacted before it is stored.
 */
export class NetworkFirewallApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: unknown
  ) {
    super(message);
    this.name = "NetworkFirewallApiError";
  }
}

export const DEFAULT_REGION = "us-east-1";
export const TARGET_PREFIX = "NetworkFirewall_20201112";
export const DEFAULT_BASE_URL = `https://network-firewall.${DEFAULT_REGION}.amazonaws.com`;

const ENDPOINT_HOST = "network-firewall.";
const RETRYABLE = [429, 500, 502, 503, 504];
/** Upper bound on a server-supplied Retry-After, in milliseconds. */
const MAX_RETRY_AFTER_MS = 2000;
/** Upper bound on exponential backoff, in milliseconds. */
const MAX_BACKOFF_MS = 800;

/** `[operationId, description, paginated]` rows backing the operation table. */
type Row = readonly [string, string, number?];

const TABLE: readonly Row[] = [
  ["AssociateFirewallPolicy", "Associates a firewall policy with a firewall."],
  ["AssociateSubnets", "Associates the specified VPC subnets with a firewall."],
  ["CreateFirewall", "Creates a firewall and its accompanying status object."],
  ["CreateFirewallPolicy", "Creates a firewall policy."],
  ["CreateRuleGroup", "Creates a stateless or stateful rule group."],
  ["CreateTLSInspectionConfiguration", "Creates a TLS inspection configuration."],
  ["DeleteFirewall", "Deletes the specified firewall and its status."],
  ["DeleteFirewallPolicy", "Deletes the specified firewall policy."],
  ["DeleteResourcePolicy", "Deletes a resource policy."],
  ["DeleteRuleGroup", "Deletes the specified rule group."],
  ["DeleteTLSInspectionConfiguration", "Deletes the specified TLS inspection configuration."],
  ["DescribeFirewall", "Returns the data objects for the specified firewall."],
  ["DescribeFirewallPolicy", "Returns the data objects for the specified firewall policy."],
  ["DescribeLoggingConfiguration", "Returns the logging configuration of a firewall."],
  ["DescribeResourcePolicy", "Retrieves a resource policy."],
  ["DescribeRuleGroup", "Returns the data objects for the specified rule group."],
  ["DescribeRuleGroupMetadata", "Returns high-level metadata about a rule group."],
  ["DescribeTLSInspectionConfiguration", "Returns the data objects for a TLS inspection configuration."],
  ["DisassociateSubnets", "Removes the specified subnet associations from a firewall."],
  ["ListFirewallPolicies", "Retrieves metadata for the firewall policies you defined.", 1],
  ["ListFirewalls", "Retrieves metadata for the firewalls you defined.", 1],
  ["ListRuleGroups", "Retrieves metadata for the rule groups you defined.", 1],
  ["ListTLSInspectionConfigurations", "Retrieves metadata for the TLS inspection configurations.", 1],
  ["ListTagsForResource", "Retrieves the tags associated with the specified resource.", 1],
  ["PutResourcePolicy", "Creates or updates an IAM policy for a rule group or firewall policy."],
  ["TagResource", "Adds the specified tags to the specified resource."],
  ["UntagResource", "Removes the tags with the specified keys from a resource."],
  ["UpdateFirewallDeleteProtection", "Modifies the delete protection flag of a firewall."],
  ["UpdateFirewallDescription", "Modifies the description of a firewall."],
  ["UpdateFirewallEncryptionConfiguration", "Updates the encryption configuration of a firewall."],
  ["UpdateFirewallPolicy", "Updates the properties of a firewall policy."],
  ["UpdateFirewallPolicyChangeProtection", "Modifies the policy change protection flag of a firewall."],
  ["UpdateLoggingConfiguration", "Sets the logging configuration for a firewall."],
  ["UpdateRuleGroup", "Updates the rule settings for a rule group."],
  ["UpdateSubnetChangeProtection", "Modifies the subnet change protection flag of a firewall."],
  ["UpdateTLSInspectionConfiguration", "Updates a TLS inspection configuration."],
];

const targetPath = (operationId: string): string => `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;

/** Every operation defined by the Network Firewall OpenAPI document. */
export const OPERATIONS: Operation[] = TABLE.map(([operationId, description]) => ({
  operationId,
  method: "POST",
  path: targetPath(operationId),
  description,
}));

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = TABLE.map(([operationId]) => ({
  method: "POST",
  path: targetPath(operationId),
  operationId,
}));

/** Looks up the operation metadata registered under `operationId`. */
export function getOperation(operationId: string): Operation | undefined {
  return OPERATIONS.find((operation) => operation.operationId === operationId);
}

const text = (value: unknown): string | undefined =>
  typeof value === "string" ? value : undefined;

function parseBody(raw: string): unknown {
  if (raw.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return raw;
  }
}

/**
 * Summarises a response body for an error, keeping only short, redacted text so
 * a hostile or credential-bearing body can never leak through an exception.
 */
function summarizeBody(body: unknown): unknown {
  if (typeof body === "string") {
    return redactSecrets(body);
  }
  if (body === null || typeof body !== "object") {
    return body;
  }
  const record = body as Record<string, unknown>;
  const summary: Record<string, unknown> = {};
  for (const key of ["__type", "code", "Message", "message"]) {
    const value = record[key];
    if (typeof value === "string") {
      summary[key] = key === "__type" || key === "code" ? value.slice(0, 120) : redactSecrets(value);
    }
  }
  return summary;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Computes the retry delay: a finite, non-negative Retry-After wins (clamped),
 * otherwise capped exponential backoff.
 */
function backoff(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
  }
  return Math.min(50 * 2 ** attempt, MAX_BACKOFF_MS);
}

/**
 * Client for the AWS Network Firewall API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in the
 * single {@link NetworkFirewallClient.request} pipeline; every endpoint method
 * is a thin typed wrapper over the compact operation table. Hostile input is
 * refused before any network call: unsafe base URLs, header injection,
 * prototype-polluting payload keys and over-deep or oversized payloads.
 */
export class NetworkFirewallClient implements NetworkFirewallMethods {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: NetworkFirewallClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    const baseUrl = (config.baseUrl ?? `https://${ENDPOINT_HOST}${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    assertSafeBaseUrl(baseUrl);
    this.baseUrl = baseUrl;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
    };
    for (const [name, value] of Object.entries({ ...config.headers })) {
      assertSafeHeader(name, value);
      headers[name] = value;
    }
    this.defaultHeaders = headers;
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /**
   * Resolves a relative endpoint path against the configured base URL.
   *
   * @throws Error when the path would escape the configured origin.
   */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request(
    operationId: string,
    body: JsonObject = {},
    options?: RequestOptions,
    paginated = false
  ): Promise<JsonObject> {
    const safeBody = sanitizePayload(body) as JsonObject;
    let path = targetPath(operationId);
    if (paginated) {
      path = appendQuery(path, {
        MaxResults: text(safeBody.MaxResults),
        NextToken: text(safeBody.NextToken),
      });
    }
    const url = this.buildUrl(path);
    const payload = JSON.stringify(safeBody);
    const extraHeaders = Object.entries(options?.headers ?? {});
    for (const [name, value] of extraHeaders) {
      assertSafeHeader(name, value);
    }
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
        for (const [name, value] of extraHeaders) {
          headers.set(name, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as JsonObject;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await sleep(backoff(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new NetworkFirewallApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          summarizeBody(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof NetworkFirewallApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoff(attempt, null));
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

  associateFirewallPolicy(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("AssociateFirewallPolicy", b, o);
  }

  associateSubnets(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("AssociateSubnets", b, o);
  }

  createFirewall(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("CreateFirewall", b, o);
  }

  createFirewallPolicy(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("CreateFirewallPolicy", b, o);
  }

  createRuleGroup(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("CreateRuleGroup", b, o);
  }

  createTLSInspectionConfiguration(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("CreateTLSInspectionConfiguration", b, o);
  }

  deleteFirewall(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("DeleteFirewall", b, o);
  }

  deleteFirewallPolicy(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("DeleteFirewallPolicy", b, o);
  }

  deleteResourcePolicy(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("DeleteResourcePolicy", b, o);
  }

  deleteRuleGroup(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("DeleteRuleGroup", b, o);
  }

  deleteTLSInspectionConfiguration(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("DeleteTLSInspectionConfiguration", b, o);
  }

  describeFirewall(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("DescribeFirewall", b, o);
  }

  describeFirewallPolicy(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("DescribeFirewallPolicy", b, o);
  }

  describeLoggingConfiguration(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("DescribeLoggingConfiguration", b, o);
  }

  describeResourcePolicy(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("DescribeResourcePolicy", b, o);
  }

  describeRuleGroup(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("DescribeRuleGroup", b, o);
  }

  describeRuleGroupMetadata(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("DescribeRuleGroupMetadata", b, o);
  }

  describeTLSInspectionConfiguration(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("DescribeTLSInspectionConfiguration", b, o);
  }

  disassociateSubnets(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("DisassociateSubnets", b, o);
  }

  listFirewallPolicies(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("ListFirewallPolicies", b, o, true);
  }

  listFirewalls(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("ListFirewalls", b, o, true);
  }

  listRuleGroups(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("ListRuleGroups", b, o, true);
  }

  listTLSInspectionConfigurations(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("ListTLSInspectionConfigurations", b, o, true);
  }

  listTagsForResource(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("ListTagsForResource", b, o, true);
  }

  putResourcePolicy(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("PutResourcePolicy", b, o);
  }

  tagResource(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("TagResource", b, o);
  }

  untagResource(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("UntagResource", b, o);
  }

  updateFirewallDeleteProtection(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateFirewallDeleteProtection", b, o);
  }

  updateFirewallDescription(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateFirewallDescription", b, o);
  }

  updateFirewallEncryptionConfiguration(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateFirewallEncryptionConfiguration", b, o);
  }

  updateFirewallPolicy(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateFirewallPolicy", b, o);
  }

  updateFirewallPolicyChangeProtection(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateFirewallPolicyChangeProtection", b, o);
  }

  updateLoggingConfiguration(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateLoggingConfiguration", b, o);
  }

  updateRuleGroup(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateRuleGroup", b, o);
  }

  updateSubnetChangeProtection(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateSubnetChangeProtection", b, o);
  }

  updateTLSInspectionConfiguration(b?: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateTLSInspectionConfiguration", b, o);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: NetworkFirewallClientConfig = {}): NetworkFirewallClient {
  return new NetworkFirewallClient(config);
}
