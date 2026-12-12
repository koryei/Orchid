/**
 * Domain model of the AWS Network Firewall API (2020-11-12).
 *
 * These are the response and request shapes documented by the OpenAPI
 * document: firewalls, policies, rule groups, TLS inspection configurations,
 * logging and their supporting value objects.
 */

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
