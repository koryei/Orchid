/**
 * Zero-dependency TypeScript SDK for AWS Network Firewall (2020-11-12).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose path selects the
 * operation, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-network-firewall-2020-11-12-openapi.json`.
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

/** Error thrown for every non-2xx response. */
export class NetworkFirewallApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "NetworkFirewallApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const TARGET_PREFIX = "NetworkFirewall_20201112";
export const DEFAULT_BASE_URL = `https://network-firewall.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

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
  parameters: OperationParameter[];
}

const TARGET_PATH = (operationId: string): string => `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;

const QUERY_PARAMETERS: OperationParameter[] = [
  { name: "MaxResults", in: "query", required: false, description: "Pagination limit" },
  { name: "NextToken", in: "query", required: false, description: "Pagination token" },
];

function op(operationId: string, description: string, paginated = false): Operation {
  return {
    operationId,
    method: "POST",
    path: TARGET_PATH(operationId),
    description,
    parameters: paginated ? [...QUERY_PARAMETERS] : [],
  };
}

/** Every operation defined by the Network Firewall OpenAPI document. */
export const OPERATIONS: Operation[] = [
  op("AssociateFirewallPolicy", "Associates a firewall policy with a firewall."),
  op("AssociateSubnets", "Associates the specified VPC subnets with a firewall."),
  op("CreateFirewall", "Creates a firewall and its accompanying status object."),
  op("CreateFirewallPolicy", "Creates a firewall policy."),
  op("CreateRuleGroup", "Creates a stateless or stateful rule group."),
  op("CreateTLSInspectionConfiguration", "Creates a TLS inspection configuration."),
  op("DeleteFirewall", "Deletes the specified firewall and its status."),
  op("DeleteFirewallPolicy", "Deletes the specified firewall policy."),
  op("DeleteResourcePolicy", "Deletes a resource policy."),
  op("DeleteRuleGroup", "Deletes the specified rule group."),
  op("DeleteTLSInspectionConfiguration", "Deletes the specified TLS inspection configuration."),
  op("DescribeFirewall", "Returns the data objects for the specified firewall."),
  op("DescribeFirewallPolicy", "Returns the data objects for the specified firewall policy."),
  op("DescribeLoggingConfiguration", "Returns the logging configuration of a firewall."),
  op("DescribeResourcePolicy", "Retrieves a resource policy."),
  op("DescribeRuleGroup", "Returns the data objects for the specified rule group."),
  op("DescribeRuleGroupMetadata", "Returns high-level metadata about a rule group."),
  op("DescribeTLSInspectionConfiguration", "Returns the data objects for a TLS inspection configuration."),
  op("DisassociateSubnets", "Removes the specified subnet associations from a firewall."),
  op("ListFirewallPolicies", "Retrieves metadata for the firewall policies you defined.", true),
  op("ListFirewalls", "Retrieves metadata for the firewalls you defined.", true),
  op("ListRuleGroups", "Retrieves metadata for the rule groups you defined.", true),
  op("ListTLSInspectionConfigurations", "Retrieves metadata for the TLS inspection configurations.", true),
  op("ListTagsForResource", "Retrieves the tags associated with the specified resource.", true),
  op("PutResourcePolicy", "Creates or updates an IAM policy for a rule group or firewall policy."),
  op("TagResource", "Adds the specified tags to the specified resource."),
  op("UntagResource", "Removes the tags with the specified keys from a resource."),
  op("UpdateFirewallDeleteProtection", "Modifies the delete protection flag of a firewall."),
  op("UpdateFirewallDescription", "Modifies the description of a firewall."),
  op("UpdateFirewallEncryptionConfiguration", "Updates the encryption configuration of a firewall."),
  op("UpdateFirewallPolicy", "Updates the properties of a firewall policy."),
  op("UpdateFirewallPolicyChangeProtection", "Modifies the policy change protection flag of a firewall."),
  op("UpdateLoggingConfiguration", "Sets the logging configuration for a firewall."),
  op("UpdateRuleGroup", "Updates the rule settings for a rule group."),
  op("UpdateSubnetChangeProtection", "Modifies the subnet change protection flag of a firewall."),
  op("UpdateTLSInspectionConfiguration", "Updates a TLS inspection configuration."),
];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATIONS.map((operation) => ({
  method: operation.method,
  path: operation.path,
  operationId: operation.operationId,
}));

const OPERATIONS_BY_ID = new Map<string, Operation>(
  OPERATIONS.map((operation) => [operation.operationId, operation])
);

/** Looks up the operation metadata registered under `operationId`. */
export function getOperation(operationId: string): Operation | undefined {
  return OPERATIONS_BY_ID.get(operationId);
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
 * Client for the AWS Network Firewall API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class NetworkFirewallClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: NetworkFirewallClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://network-firewall.${region}.amazonaws.com`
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
        throw new NetworkFirewallApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof NetworkFirewallApiError) {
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

  /** Associates a firewall policy with a firewall. */
  associateFirewallPolicy(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "AssociateFirewallPolicy",
      TARGET_PATH("AssociateFirewallPolicy"),
      body,
      options
    );
  }

  /** Associates the specified VPC subnets with a firewall. */
  associateSubnets(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("AssociateSubnets", TARGET_PATH("AssociateSubnets"), body, options);
  }

  /** Creates a firewall and its accompanying status object. */
  createFirewall(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("CreateFirewall", TARGET_PATH("CreateFirewall"), body, options);
  }

  /** Creates a firewall policy. */
  createFirewallPolicy(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "CreateFirewallPolicy",
      TARGET_PATH("CreateFirewallPolicy"),
      body,
      options
    );
  }

  /** Creates a stateless or stateful rule group. */
  createRuleGroup(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("CreateRuleGroup", TARGET_PATH("CreateRuleGroup"), body, options);
  }

  /** Creates a TLS inspection configuration. */
  createTLSInspectionConfiguration(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "CreateTLSInspectionConfiguration",
      TARGET_PATH("CreateTLSInspectionConfiguration"),
      body,
      options
    );
  }

  /** Deletes the specified firewall and its status. */
  deleteFirewall(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("DeleteFirewall", TARGET_PATH("DeleteFirewall"), body, options);
  }

  /** Deletes the specified firewall policy. */
  deleteFirewallPolicy(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DeleteFirewallPolicy",
      TARGET_PATH("DeleteFirewallPolicy"),
      body,
      options
    );
  }

  /** Deletes a resource policy. */
  deleteResourcePolicy(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DeleteResourcePolicy",
      TARGET_PATH("DeleteResourcePolicy"),
      body,
      options
    );
  }

  /** Deletes the specified rule group. */
  deleteRuleGroup(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("DeleteRuleGroup", TARGET_PATH("DeleteRuleGroup"), body, options);
  }

  /** Deletes the specified TLS inspection configuration. */
  deleteTLSInspectionConfiguration(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DeleteTLSInspectionConfiguration",
      TARGET_PATH("DeleteTLSInspectionConfiguration"),
      body,
      options
    );
  }

  /** Returns the data objects for the specified firewall. */
  describeFirewall(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("DescribeFirewall", TARGET_PATH("DescribeFirewall"), body, options);
  }

  /** Returns the data objects for the specified firewall policy. */
  describeFirewallPolicy(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DescribeFirewallPolicy",
      TARGET_PATH("DescribeFirewallPolicy"),
      body,
      options
    );
  }

  /** Returns the logging configuration of a firewall. */
  describeLoggingConfiguration(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DescribeLoggingConfiguration",
      TARGET_PATH("DescribeLoggingConfiguration"),
      body,
      options
    );
  }

  /** Retrieves a resource policy. */
  describeResourcePolicy(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DescribeResourcePolicy",
      TARGET_PATH("DescribeResourcePolicy"),
      body,
      options
    );
  }

  /** Returns the data objects for the specified rule group. */
  describeRuleGroup(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DescribeRuleGroup",
      TARGET_PATH("DescribeRuleGroup"),
      body,
      options
    );
  }

  /** Returns high-level metadata about a rule group. */
  describeRuleGroupMetadata(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DescribeRuleGroupMetadata",
      TARGET_PATH("DescribeRuleGroupMetadata"),
      body,
      options
    );
  }

  /** Returns the data objects for a TLS inspection configuration. */
  describeTLSInspectionConfiguration(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DescribeTLSInspectionConfiguration",
      TARGET_PATH("DescribeTLSInspectionConfiguration"),
      body,
      options
    );
  }

  /** Removes the specified subnet associations from a firewall. */
  disassociateSubnets(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DisassociateSubnets",
      TARGET_PATH("DisassociateSubnets"),
      body,
      options
    );
  }

  /** Retrieves metadata for the firewall policies you defined. */
  listFirewallPolicies(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = appendQuery(TARGET_PATH("ListFirewallPolicies"), {
      MaxResults: typeof body.MaxResults === "string" ? body.MaxResults : undefined,
      NextToken: typeof body.NextToken === "string" ? body.NextToken : undefined,
    });
    return this.request<JsonObject>("ListFirewallPolicies", path, body, options);
  }

  /** Retrieves metadata for the firewalls you defined. */
  listFirewalls(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    const path = appendQuery(TARGET_PATH("ListFirewalls"), {
      MaxResults: typeof body.MaxResults === "string" ? body.MaxResults : undefined,
      NextToken: typeof body.NextToken === "string" ? body.NextToken : undefined,
    });
    return this.request<JsonObject>("ListFirewalls", path, body, options);
  }

  /** Retrieves metadata for the rule groups you defined. */
  listRuleGroups(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    const path = appendQuery(TARGET_PATH("ListRuleGroups"), {
      MaxResults: typeof body.MaxResults === "string" ? body.MaxResults : undefined,
      NextToken: typeof body.NextToken === "string" ? body.NextToken : undefined,
    });
    return this.request<JsonObject>("ListRuleGroups", path, body, options);
  }

  /** Retrieves metadata for the TLS inspection configurations. */
  listTLSInspectionConfigurations(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = appendQuery(TARGET_PATH("ListTLSInspectionConfigurations"), {
      MaxResults: typeof body.MaxResults === "string" ? body.MaxResults : undefined,
      NextToken: typeof body.NextToken === "string" ? body.NextToken : undefined,
    });
    return this.request<JsonObject>("ListTLSInspectionConfigurations", path, body, options);
  }

  /** Retrieves the tags associated with the specified resource. */
  listTagsForResource(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    const path = appendQuery(TARGET_PATH("ListTagsForResource"), {
      MaxResults: typeof body.MaxResults === "string" ? body.MaxResults : undefined,
      NextToken: typeof body.NextToken === "string" ? body.NextToken : undefined,
    });
    return this.request<JsonObject>("ListTagsForResource", path, body, options);
  }

  /** Creates or updates an IAM policy for a rule group or firewall policy. */
  putResourcePolicy(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("PutResourcePolicy", TARGET_PATH("PutResourcePolicy"), body, options);
  }

  /** Adds the specified tags to the specified resource. */
  tagResource(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("TagResource", TARGET_PATH("TagResource"), body, options);
  }

  /** Removes the tags with the specified keys from a resource. */
  untagResource(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("UntagResource", TARGET_PATH("UntagResource"), body, options);
  }

  /** Modifies the delete protection flag of a firewall. */
  updateFirewallDeleteProtection(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "UpdateFirewallDeleteProtection",
      TARGET_PATH("UpdateFirewallDeleteProtection"),
      body,
      options
    );
  }

  /** Modifies the description of a firewall. */
  updateFirewallDescription(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "UpdateFirewallDescription",
      TARGET_PATH("UpdateFirewallDescription"),
      body,
      options
    );
  }

  /** Updates the encryption configuration of a firewall. */
  updateFirewallEncryptionConfiguration(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "UpdateFirewallEncryptionConfiguration",
      TARGET_PATH("UpdateFirewallEncryptionConfiguration"),
      body,
      options
    );
  }

  /** Updates the properties of a firewall policy. */
  updateFirewallPolicy(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "UpdateFirewallPolicy",
      TARGET_PATH("UpdateFirewallPolicy"),
      body,
      options
    );
  }

  /** Modifies the policy change protection flag of a firewall. */
  updateFirewallPolicyChangeProtection(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "UpdateFirewallPolicyChangeProtection",
      TARGET_PATH("UpdateFirewallPolicyChangeProtection"),
      body,
      options
    );
  }

  /** Sets the logging configuration for a firewall. */
  updateLoggingConfiguration(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "UpdateLoggingConfiguration",
      TARGET_PATH("UpdateLoggingConfiguration"),
      body,
      options
    );
  }

  /** Updates the rule settings for a rule group. */
  updateRuleGroup(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("UpdateRuleGroup", TARGET_PATH("UpdateRuleGroup"), body, options);
  }

  /** Modifies the subnet change protection flag of a firewall. */
  updateSubnetChangeProtection(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "UpdateSubnetChangeProtection",
      TARGET_PATH("UpdateSubnetChangeProtection"),
      body,
      options
    );
  }

  /** Updates a TLS inspection configuration. */
  updateTLSInspectionConfiguration(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "UpdateTLSInspectionConfiguration",
      TARGET_PATH("UpdateTLSInspectionConfiguration"),
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: NetworkFirewallClientConfig = {}): NetworkFirewallClient {
  return new NetworkFirewallClient(config);
}
