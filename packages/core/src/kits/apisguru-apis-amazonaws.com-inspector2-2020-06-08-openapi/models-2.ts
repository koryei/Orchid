/**
 * Criteria and resource shapes used by the Inspector2 operations.
 */
import type {
  AccountId,
  CoverageDateFilter,
  CoverageMapFilter,
  CoverageStringFilter,
  DateFilter,
  FilterAction,
  FilterArn,
  FindingArn,
  GroupKey,
  JsonObject,
  MapFilter,
  NumberFilter,
  PackageFilter,
  PortRangeFilter,
  ResourceMapFilter,
  ResourceStringFilter,
  ScanType,
  Severity,
  Status,
  StringFilter,
  TagMap,
  Timestamp,
} from "./models";

/** Criteria used to filter findings. */
export interface FilterCriteria {
  awsAccountId?: StringFilter[];
  codeVulnerabilityDetectorName?: StringFilter[];
  codeVulnerabilityDetectorTags?: StringFilter[];
  codeVulnerabilityFilePath?: StringFilter[];
  componentId?: StringFilter[];
  componentType?: StringFilter[];
  ec2InstanceImageId?: StringFilter[];
  ec2InstanceSubnetId?: StringFilter[];
  ec2InstanceVpcId?: StringFilter[];
  ecrImageArchitecture?: StringFilter[];
  ecrImageHash?: StringFilter[];
  ecrImagePushedAt?: DateFilter[];
  ecrImageRegistry?: StringFilter[];
  ecrImageRepositoryName?: StringFilter[];
  ecrImageTags?: StringFilter[];
  epssScore?: NumberFilter[];
  exploitAvailable?: StringFilter[];
  findingArn?: StringFilter[];
  findingStatus?: StringFilter[];
  findingType?: StringFilter[];
  firstObservedAt?: DateFilter[];
  fixAvailable?: StringFilter[];
  inspectorScore?: NumberFilter[];
  lambdaFunctionExecutionRoleArn?: StringFilter[];
  lambdaFunctionLastModifiedAt?: DateFilter[];
  lambdaFunctionLayers?: StringFilter[];
  lambdaFunctionName?: StringFilter[];
  lambdaFunctionRuntime?: StringFilter[];
  lastObservedAt?: DateFilter[];
  networkProtocol?: StringFilter[];
  portRange?: PortRangeFilter[];
  relatedVulnerabilities?: StringFilter[];
  resourceId?: StringFilter[];
  resourceTags?: MapFilter[];
  resourceType?: StringFilter[];
  severity?: StringFilter[];
  title?: StringFilter[];
  updatedAt?: DateFilter[];
  vendorSeverity?: StringFilter[];
  vulnerabilityId?: StringFilter[];
  vulnerabilitySource?: StringFilter[];
  vulnerablePackages?: PackageFilter[];
}

/** Criteria used to filter coverage resources. */
export interface CoverageFilterCriteria {
  accountId?: CoverageStringFilter[];
  ec2InstanceTags?: CoverageMapFilter[];
  ecrImageTags?: CoverageStringFilter[];
  ecrRepositoryName?: CoverageStringFilter[];
  lambdaFunctionName?: CoverageStringFilter[];
  lambdaFunctionRuntime?: CoverageStringFilter[];
  lambdaFunctionTags?: CoverageMapFilter[];
  lastScannedAt?: CoverageDateFilter[];
  resourceId?: CoverageStringFilter[];
  resourceType?: CoverageStringFilter[];
  scanStatusCode?: CoverageStringFilter[];
  scanStatusReason?: CoverageStringFilter[];
  scanType?: CoverageStringFilter[];
}

/** Criteria used to filter SBOM resources. */
export interface ResourceFilterCriteria {
  accountId?: ResourceStringFilter[];
  ec2InstanceTags?: ResourceMapFilter[];
  ecrImageTags?: ResourceStringFilter[];
  ecrRepositoryName?: ResourceStringFilter[];
  lambdaFunctionName?: ResourceStringFilter[];
  lambdaFunctionTags?: ResourceMapFilter[];
  resourceId?: ResourceStringFilter[];
  resourceType?: ResourceStringFilter[];
}

/** Amazon S3 bucket and KMS key used to export a report. */
export interface Destination {
  bucketName: string;
  keyPrefix?: string;
  kmsKeyArn: string;
}

/** Scan status by resource type. */
export interface ResourceStatus {
  ec2: Status;
  ecr: Status;
  lambda?: Status;
  lambdaCode?: Status;
}

/** Status of Amazon Inspector for one account. */
export interface Account {
  accountId: AccountId;
  resourceStatus: ResourceStatus;
  status: Status;
}

/** Error code explaining why an account is in its current state. */
export type ErrorCode =
  | "ALREADY_ENABLED"
  | "ENABLE_IN_PROGRESS"
  | "DISABLE_IN_PROGRESS"
  | "SUSPEND_IN_PROGRESS"
  | "RESOURCE_NOT_FOUND"
  | "ACCESS_DENIED"
  | "INTERNAL_ERROR"
  | "SSM_UNAVAILABLE"
  | "SSM_THROTTLED"
  | "EVENTBRIDGE_UNAVAILABLE"
  | "EVENTBRIDGE_THROTTLED"
  | "RESOURCE_SCAN_NOT_DISABLED"
  | "DISASSOCIATE_ALL_MEMBERS"
  | "ACCOUNT_IS_ISOLATED";

/** State of Amazon Inspector for one resource type. */
export interface State {
  errorCode: ErrorCode;
  errorMessage: string;
  status: Status;
}

/** Relationship status of an organization member. */
export type RelationshipStatus =
  | "CREATED"
  | "INVITED"
  | "DISABLED"
  | "ENABLED"
  | "REMOVED"
  | "RESIGNED"
  | "DELETED"
  | "EMAIL_VERIFICATION_IN_PROGRESS"
  | "EMAIL_VERIFICATION_FAILED"
  | "REGION_DISABLED"
  | "ACCOUNT_SUSPENDED"
  | "CANNOT_CREATE_DETECTOR_IN_ORG_MASTER";

/** Member account record. */
export interface Member {
  accountId?: AccountId;
  delegatedAdminAccountId?: AccountId;
  relationshipStatus?: RelationshipStatus;
  updatedAt?: Timestamp;
}

/** Delegated administrator account record. */
export interface DelegatedAdminAccount {
  accountId?: AccountId;
  status?: "ENABLED" | "DISABLE_IN_PROGRESS";
}

/** Filter resource record. */
export interface Filter {
  action: FilterAction;
  arn: FilterArn;
  createdAt: Timestamp;
  criteria: FilterCriteria;
  description?: string;
  name: string;
  ownerId: string;
  reason?: string;
  tags?: TagMap;
  updatedAt: Timestamp;
}

/** Metadata about a scanned resource. */
export interface ResourceScanMetadata {
  ec2?: JsonObject;
  ecrImage?: JsonObject;
  ecrRepository?: JsonObject;
  lambdaFunction?: JsonObject;
}

/** Status of a scan. */
export interface ScanStatus {
  reason: string;
  statusCode: string;
}

/** Summary of one covered resource. */
export interface CoveredResource {
  accountId: AccountId;
  resourceId: string;
  resourceType: string;
  scanType: ScanType;
  lastScannedAt?: Timestamp;
  resourceMetadata?: ResourceScanMetadata;
  scanStatus?: ScanStatus;
}

/** One aggregated finding response entry. */
export interface AggregationResponse {
  accountAggregation?: JsonObject;
  amiAggregation?: JsonObject;
  awsEcrContainerAggregation?: JsonObject;
  ec2InstanceAggregation?: JsonObject;
  findingTypeAggregation?: JsonObject;
  imageLayerAggregation?: JsonObject;
  lambdaFunctionAggregation?: JsonObject;
  lambdaLayerAggregation?: JsonObject;
  packageAggregation?: JsonObject;
  repositoryAggregation?: JsonObject;
  titleAggregation?: JsonObject;
}

/** One aggregation request entry. */
export interface AggregationRequest {
  accountAggregation?: JsonObject;
  amiAggregation?: JsonObject;
  awsEcrContainerAggregation?: JsonObject;
  ec2InstanceAggregation?: JsonObject;
  findingTypeAggregation?: JsonObject;
  imageLayerAggregation?: JsonObject;
  lambdaFunctionAggregation?: JsonObject;
  lambdaLayerAggregation?: JsonObject;
  packageAggregation?: JsonObject;
  repositoryAggregation?: JsonObject;
  titleAggregation?: JsonObject;
}

/** One finding returned by ListFindings. */
export interface Finding {
  awsAccountId: AccountId;
  description: string;
  findingArn: FindingArn;
  firstObservedAt: Timestamp;
  lastObservedAt: Timestamp;
  remediation: JsonObject;
  resources: JsonObject[];
  severity: Severity;
  status: "ACTIVE" | "SUPPRESSED" | "CLOSED";
  type: "NETWORK_REACHABILITY" | "PACKAGE_VULNERABILITY" | "CODE_VULNERABILITY";
  codeVulnerabilityDetails?: JsonObject;
  epss?: JsonObject;
  exploitAvailable?: "YES" | "NO";
  exploitabilityDetails?: JsonObject;
  fixAvailable?: "YES" | "NO" | "PARTIAL";
  inspectorScore?: number;
  inspectorScoreDetails?: JsonObject;
  networkReachabilityDetails?: JsonObject;
  packageVulnerabilityDetails?: JsonObject;
  title?: string;
  updatedAt?: Timestamp;
}

/** One usage total entry. */
export interface UsageTotal {
  accountId?: string;
  usage?: JsonObject[];
}

/** ECR re-scan duration state. */
export interface EcrRescanDurationState {
  rescanDuration?: "LIFETIME" | "DAYS_30" | "DAYS_180";
  status?: "SUCCESS" | "PENDING" | "FAILED";
  updatedAt?: Timestamp;
}

/** ECR configuration state. */
export interface EcrConfigurationState {
  rescanDurationState?: EcrRescanDurationState;
}

/** Automatically enabled scan types for new organization members. */
export interface AutoEnable {
  ec2: boolean;
  ecr: boolean;
  lambda?: boolean;
  lambdaCode?: boolean;
}

/** One count entry for coverage statistics. */
export interface Counts {
  count?: number;
  groupKey?: GroupKey;
}
