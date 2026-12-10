/**
 * Zero-dependency TypeScript SDK for the GKE Hub API (v1alpha).
 *
 * Built only on Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation declared in the OpenAPI document is
 * exposed both as a typed method and as an entry of {@link SDK_ENDPOINTS}.
 */
import { fillPath } from "./paths";

/** Loose JSON object shape used for free-form Google API payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Scalar value accepted by a query parameter. */
export type QueryValue = string | number | boolean | undefined | null;

/** Query parameters accepted by a request. */
export type QueryParams = Record<string, QueryValue | QueryValue[]>;

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-request options. */
export interface RequestOptions {
  query?: QueryParams;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link GkeHubClient}. */
export interface GkeHubClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class GkeHubApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "GkeHubApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://gkehub.googleapis.com";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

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

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * 2 ** attempt;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function appendQuery(url: URL, query: QueryParams | undefined): void {
  if (query === undefined) {
    return;
  }
  for (const [key, raw] of Object.entries(query)) {
    if (raw === undefined || raw === null) {
      continue;
    }
    const values = Array.isArray(raw) ? raw : [raw];
    for (const value of values) {
      if (value === undefined || value === null) {
        continue;
      }
      url.searchParams.append(key, String(value));
    }
  }
}

// ---------------------------------------------------------------------------
// Resource types
// ---------------------------------------------------------------------------

export interface Empty extends JsonObject {}

export interface Operation extends JsonObject {
  name?: string;
  done?: boolean;
  error?: GoogleRpcStatus;
  metadata?: JsonObject;
  response?: JsonObject;
}

export interface GoogleRpcStatus extends JsonObject {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

export interface CancelOperationRequest extends JsonObject {}

export interface Location extends JsonObject {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: JsonObject;
}

export interface ListLocationsResponse extends JsonObject {
  locations?: Location[];
  nextPageToken?: string;
}

export interface ListOperationsResponse extends JsonObject {
  operations?: Operation[];
  nextPageToken?: string;
}

export interface Policy extends JsonObject {
  version?: number;
  bindings?: Binding[];
  auditConfigs?: AuditConfig[];
  etag?: string;
}

export interface Binding extends JsonObject {
  role?: string;
  members?: string[];
  condition?: Expr;
}

export interface Expr extends JsonObject {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

export interface AuditConfig extends JsonObject {
  service?: string;
  auditLogConfigs?: AuditLogConfig[];
}

export interface AuditLogConfig extends JsonObject {
  logType?: "LOG_TYPE_UNSPECIFIED" | "ADMIN_READ" | "DATA_WRITE" | "DATA_READ";
  exemptedMembers?: string[];
}

export interface SetIamPolicyRequest extends JsonObject {
  policy?: Policy;
  updateMask?: string;
}

export interface TestIamPermissionsRequest extends JsonObject {
  permissions?: string[];
}

export interface TestIamPermissionsResponse extends JsonObject {
  permissions?: string[];
}

export interface Membership extends JsonObject {
  name?: string;
  labels?: Record<string, string>;
  description?: string;
  endpoint?: MembershipEndpoint;
  authority?: Authority;
  monitoringConfig?: MonitoringConfig;
  uniqueId?: string;
  externalId?: string;
  createTime?: string;
  updateTime?: string;
  deleteTime?: string;
  state?: MembershipState;
}

export interface MembershipEndpoint extends JsonObject {
  gkeCluster?: GkeCluster;
  onPremCluster?: OnPremCluster;
  multiCloudCluster?: MultiCloudCluster;
  edgeCluster?: EdgeCluster;
  applianceCluster?: ApplianceCluster;
  kubernetesMetadata?: KubernetesMetadata;
  kubernetesResource?: KubernetesResource;
  googleManaged?: boolean;
}

export interface GkeCluster extends JsonObject {
  resourceLink?: string;
  clusterMissing?: boolean;
}

export interface OnPremCluster extends JsonObject {
  resourceLink?: string;
  clusterMissing?: boolean;
  adminCluster?: boolean;
  clusterType?: "CLUSTERTYPE_UNSPECIFIED" | "BOOTSTRAP" | "HYBRID" | "STANDALONE" | "USER";
}

export interface MultiCloudCluster extends JsonObject {
  resourceLink?: string;
  clusterMissing?: boolean;
}

export interface EdgeCluster extends JsonObject {
  resourceLink?: string;
}

export interface ApplianceCluster extends JsonObject {
  resourceLink?: string;
}

export interface Authority extends JsonObject {
  issuer?: string;
  workloadIdentityPool?: string;
  identityProvider?: string;
  oidcJwks?: string;
}

export interface MonitoringConfig extends JsonObject {
  projectId?: string;
  location?: string;
  cluster?: string;
  clusterHash?: string;
  kubernetesMetricsPrefix?: string;
}

export interface MembershipState extends JsonObject {
  code?:
    | "CODE_UNSPECIFIED"
    | "CREATING"
    | "READY"
    | "DELETING"
    | "UPDATING"
    | "SERVICE_UPDATING";
}

export interface KubernetesMetadata extends JsonObject {
  kubernetesApiServerVersion?: string;
  nodeProviderId?: string;
  nodeCount?: number;
  vcpuCount?: number;
  memoryMb?: number;
  updateTime?: string;
}

export interface KubernetesResource extends JsonObject {
  membershipCrManifest?: string;
  membershipResources?: ResourceManifest[];
  connectResources?: ResourceManifest[];
  resourceOptions?: ResourceOptions;
}

export interface ResourceManifest extends JsonObject {
  manifest?: string;
  clusterScoped?: boolean;
}

export interface ResourceOptions extends JsonObject {
  connectVersion?: string;
  v1beta1Crd?: boolean;
  k8sVersion?: string;
}

export interface ListMembershipsResponse extends JsonObject {
  resources?: Membership[];
  nextPageToken?: string;
  unreachable?: string[];
}

export interface ListAdminClusterMembershipsResponse extends JsonObject {
  adminClusterMemberships?: Membership[];
  nextPageToken?: string;
  unreachable?: string[];
}

export interface ListBoundMembershipsResponse extends JsonObject {
  memberships?: Membership[];
  nextPageToken?: string;
  unreachable?: string[];
}

export interface ValidateCreateMembershipRequest extends JsonObject {
  membership?: Membership;
  membershipId?: string;
}

export interface ValidationResult extends JsonObject {
  validator?: "VALIDATOR_TYPE_UNSPECIFIED" | "MEMBERSHIP_ID" | "CROSS_PROJECT_PERMISSION";
  success?: boolean;
  result?: string;
}

export interface ValidateCreateMembershipResponse extends JsonObject {
  validationResults?: ValidationResult[];
}

export interface GenerateConnectManifestResponse extends JsonObject {
  manifest?: ConnectAgentResource[];
}

export interface ConnectAgentResource extends JsonObject {
  type?: TypeMeta;
  manifest?: string;
}

export interface TypeMeta extends JsonObject {
  kind?: string;
  apiVersion?: string;
}

export interface MembershipBinding extends JsonObject {
  name?: string;
  uid?: string;
  createTime?: string;
  updateTime?: string;
  deleteTime?: string;
  scope?: string;
  labels?: Record<string, string>;
  state?: LifecycleState;
}

export interface LifecycleState extends JsonObject {
  code?: "CODE_UNSPECIFIED" | "CREATING" | "READY" | "DELETING" | "UPDATING";
}

export interface ListMembershipBindingsResponse extends JsonObject {
  membershipBindings?: MembershipBinding[];
  nextPageToken?: string;
}

export interface Feature extends JsonObject {
  name?: string;
  labels?: Record<string, string>;
  spec?: CommonFeatureSpec;
  state?: CommonFeatureState;
  membershipSpecs?: Record<string, MembershipFeatureSpec>;
  membershipStates?: Record<string, MembershipFeatureState>;
  scopeSpecs?: Record<string, ScopeFeatureSpec>;
  scopeStates?: Record<string, ScopeFeatureState>;
  fleetDefaultMemberConfig?: CommonFleetDefaultMemberConfigSpec;
  createTime?: string;
  updateTime?: string;
  deleteTime?: string;
  resourceState?: FeatureResourceState;
}

export interface CommonFeatureSpec extends JsonObject {
  multiclusteringress?: MultiClusterIngressFeatureSpec;
  cloudauditlogging?: CloudAuditLoggingFeatureSpec;
  anthosobservability?: AnthosObservabilityFeatureSpec;
  appdevexperience?: AppDevExperienceFeatureSpec;
  dataplanev2?: DataplaneV2FeatureSpec;
  fleetobservability?: FleetObservabilityFeatureSpec;
  clusterupgrade?: ClusterUpgradeFleetSpec;
  namespaceactuation?: NamespaceActuationFeatureSpec;
  workloadcertificate?: FeatureSpec;
}

export interface CommonFeatureState extends JsonObject {
  state?: FeatureState;
  servicemesh?: ServiceMeshFeatureState;
  appdevexperience?: AppDevExperienceFeatureState;
  fleetobservability?: FleetObservabilityFeatureState;
  clusterupgrade?: ClusterUpgradeFleetState;
  namespaceactuation?: NamespaceActuationFeatureState;
}

export interface FeatureResourceState extends JsonObject {
  state?:
    | "STATE_UNSPECIFIED"
    | "ENABLING"
    | "ACTIVE"
    | "DISABLING"
    | "UPDATING"
    | "SERVICE_UPDATING";
}

export interface FeatureState extends JsonObject {
  code?: "CODE_UNSPECIFIED" | "OK" | "WARNING" | "ERROR";
  description?: string;
  updateTime?: string;
}

export interface FeatureSpec extends JsonObject {
  provisionGoogleCa?:
    | "GOOGLE_CA_PROVISIONING_UNSPECIFIED"
    | "DISABLED"
    | "ENABLED"
    | "ENABLED_WITH_MANAGED_CA"
    | "ENABLED_WITH_DEFAULT_CA";
  defaultConfig?: MembershipSpec;
}

export interface MembershipSpec extends JsonObject {
  certificateManagement?: "CERTIFICATE_MANAGEMENT_UNSPECIFIED" | "DISABLED" | "ENABLED";
}

export interface MembershipFeatureSpec extends JsonObject {
  configmanagement?: ConfigManagementMembershipSpec;
  policycontroller?: PolicyControllerMembershipSpec;
  mesh?: ServiceMeshMembershipSpec;
  identityservice?: IdentityServiceMembershipSpec;
  anthosobservability?: AnthosObservabilityMembershipSpec;
  workloadcertificate?: MembershipSpec;
  fleetobservability?: FleetObservabilityMembershipSpec;
  namespaceactuation?: NamespaceActuationMembershipSpec;
  cloudbuild?: CloudBuildMembershipSpec;
  origin?: Origin;
}

export interface MembershipFeatureState extends JsonObject {
  configmanagement?: ConfigManagementMembershipState;
  policycontroller?: PolicyControllerMembershipState;
  servicemesh?: ServiceMeshMembershipState;
  identityservice?: IdentityServiceMembershipState;
  appdevexperience?: AppDevExperienceFeatureState;
  fleetobservability?: FleetObservabilityMembershipState;
  clusterupgrade?: ClusterUpgradeMembershipState;
  metering?: MeteringMembershipState;
  namespaceactuation?: NamespaceActuationMembershipState;
  state?: FeatureState;
}

export interface CommonFleetDefaultMemberConfigSpec extends JsonObject {
  mesh?: ServiceMeshMembershipSpec;
  configmanagement?: ConfigManagementMembershipSpec;
  policycontroller?: PolicyControllerMembershipSpec;
  identityservice?: IdentityServiceMembershipSpec;
}

export interface ScopeFeatureSpec extends JsonObject {
  clusterupgrade?: ClusterUpgradeScopeSpec;
}

export interface ScopeFeatureState extends JsonObject {
  state?: FeatureState;
  clusterupgrade?: ClusterUpgradeScopeState;
}

export interface AnthosObservabilityFeatureSpec extends JsonObject {
  defaultMembershipSpec?: AnthosObservabilityMembershipSpec;
}

export interface AnthosObservabilityMembershipSpec extends JsonObject {
  version?: string;
  doNotOptimizeMetrics?: boolean;
  enableStackdriverOnApplications?: boolean;
}

export interface AppDevExperienceFeatureSpec extends JsonObject {}

export interface AppDevExperienceFeatureState extends JsonObject {
  networkingInstallSucceeded?: Status;
}

export interface Status extends JsonObject {
  code?: "CODE_UNSPECIFIED" | "OK" | "FAILED" | "UNKNOWN";
  description?: string;
}

export interface CloudAuditLoggingFeatureSpec extends JsonObject {
  allowlistedServiceAccounts?: string[];
}

export interface DataplaneV2FeatureSpec extends JsonObject {
  enableEncryption?: boolean;
}

export interface FleetObservabilityFeatureSpec extends JsonObject {
  loggingConfig?: FleetObservabilityLoggingConfig;
}

export interface FleetObservabilityLoggingConfig extends JsonObject {
  defaultConfig?: FleetObservabilityRoutingConfig;
  fleetScopeLogsConfig?: FleetObservabilityRoutingConfig;
}

export interface FleetObservabilityRoutingConfig extends JsonObject {
  mode?: "MODE_UNSPECIFIED" | "COPY" | "MOVE";
}

export interface FleetObservabilityFeatureState extends JsonObject {
  logging?: FleetObservabilityLoggingState;
  monitoring?: FleetObservabilityMonitoringState;
}

export interface FleetObservabilityLoggingState extends JsonObject {
  defaultLog?: FleetObservabilityBaseFeatureState;
  scopeLog?: FleetObservabilityBaseFeatureState;
}

export interface FleetObservabilityMonitoringState extends JsonObject {
  state?: FleetObservabilityBaseFeatureState;
}

export interface FleetObservabilityBaseFeatureState extends JsonObject {
  code?: "CODE_UNSPECIFIED" | "OK" | "ERROR";
  errors?: FleetObservabilityFeatureError[];
}

export interface FleetObservabilityFeatureError extends JsonObject {
  code?: string;
  description?: string;
}

export interface FleetObservabilityMembershipSpec extends JsonObject {}

export interface FleetObservabilityMembershipState extends JsonObject {}

export interface MultiClusterIngressFeatureSpec extends JsonObject {
  configMembership?: string;
  billing?: "BILLING_UNSPECIFIED" | "PAY_AS_YOU_GO" | "ANTHOS_LICENSE";
}

export interface NamespaceActuationFeatureSpec extends JsonObject {
  actuationMode?:
    | "ACTUATION_MODE_UNSPECIFIED"
    | "ACTUATION_MODE_CREATE_AND_DELETE_IF_CREATED"
    | "ACTUATION_MODE_ADD_AND_REMOVE_FLEET_LABELS";
}

export interface NamespaceActuationFeatureState extends JsonObject {}

export interface NamespaceActuationMembershipSpec extends JsonObject {}

export interface NamespaceActuationMembershipState extends JsonObject {}

export interface ClusterUpgradeFleetSpec extends JsonObject {
  upstreamFleets?: string[];
  postConditions?: ClusterUpgradePostConditions;
  gkeUpgradeOverrides?: ClusterUpgradeGKEUpgradeOverride[];
}

export interface ClusterUpgradeFleetState extends JsonObject {
  downstreamFleets?: string[];
  gkeState?: ClusterUpgradeGKEUpgradeFeatureState;
  ignored?: Record<string, ClusterUpgradeIgnoredMembership>;
}

export interface ClusterUpgradeScopeSpec extends JsonObject {
  upstreamScopes?: string[];
  postConditions?: ClusterUpgradePostConditions;
  gkeUpgradeOverrides?: ClusterUpgradeGKEUpgradeOverride[];
}

export interface ClusterUpgradeScopeState extends JsonObject {
  downstreamScopes?: string[];
  gkeState?: ClusterUpgradeGKEUpgradeFeatureState;
  ignored?: Record<string, ClusterUpgradeIgnoredMembership>;
}

export interface ClusterUpgradeMembershipState extends JsonObject {
  upgrades?: ClusterUpgradeMembershipGKEUpgradeState[];
  scopes?: string[];
  ignored?: ClusterUpgradeIgnoredMembership;
}

export interface ClusterUpgradePostConditions extends JsonObject {
  soaking?: string;
}

export interface ClusterUpgradeGKEUpgrade extends JsonObject {
  name?: string;
  version?: string;
}

export interface ClusterUpgradeGKEUpgradeOverride extends JsonObject {
  upgrade?: ClusterUpgradeGKEUpgrade;
  postConditions?: ClusterUpgradePostConditions;
}

export interface ClusterUpgradeGKEUpgradeFeatureCondition extends JsonObject {
  type?: string;
  status?: string;
  reason?: string;
  updateTime?: string;
}

export interface ClusterUpgradeGKEUpgradeFeatureState extends JsonObject {
  conditions?: ClusterUpgradeGKEUpgradeFeatureCondition[];
  upgradeState?: ClusterUpgradeGKEUpgradeState[];
}

export interface ClusterUpgradeGKEUpgradeState extends JsonObject {
  upgrade?: ClusterUpgradeGKEUpgrade;
  stats?: Record<string, string>;
  status?: ClusterUpgradeUpgradeStatus;
}

export interface ClusterUpgradeMembershipGKEUpgradeState extends JsonObject {
  upgrade?: ClusterUpgradeGKEUpgrade;
  status?: ClusterUpgradeUpgradeStatus;
}

export interface ClusterUpgradeUpgradeStatus extends JsonObject {
  code?:
    | "CODE_UNSPECIFIED"
    | "INELIGIBLE"
    | "PENDING"
    | "IN_PROGRESS"
    | "SOAKING"
    | "FORCED_SOAKING"
    | "COMPLETE";
  reason?: string;
  updateTime?: string;
}

export interface ClusterUpgradeIgnoredMembership extends JsonObject {
  ignoredTime?: string;
  reason?: string;
}

export interface ConfigManagementMembershipSpec extends JsonObject {
  version?: string;
  configSync?: ConfigManagementConfigSync;
  policyController?: ConfigManagementPolicyController;
  hierarchyController?: ConfigManagementHierarchyControllerConfig;
  binauthz?: ConfigManagementBinauthzConfig;
  cluster?: string;
  management?: "MANAGEMENT_UNSPECIFIED" | "MANAGEMENT_AUTOMATIC" | "MANAGEMENT_MANUAL";
}

export interface ConfigManagementMembershipState extends JsonObject {
  clusterName?: string;
  membershipSpec?: ConfigManagementMembershipSpec;
  operatorState?: ConfigManagementOperatorState;
  configSyncState?: ConfigManagementConfigSyncState;
  policyControllerState?: ConfigManagementPolicyControllerState;
  hierarchyControllerState?: ConfigManagementHierarchyControllerState;
  binauthzState?: ConfigManagementBinauthzState;
}

export interface ConfigManagementConfigSync extends JsonObject {
  enabled?: boolean;
  git?: ConfigManagementGitConfig;
  oci?: ConfigManagementOciConfig;
  preventDrift?: boolean;
  sourceFormat?: string;
  allowVerticalScale?: boolean;
  metricsGcpServiceAccountEmail?: string;
}

export interface ConfigManagementGitConfig extends JsonObject {
  syncRepo?: string;
  syncRev?: string;
  syncBranch?: string;
  policyDir?: string;
  syncWaitSecs?: string;
  httpsProxy?: string;
  secretType?: string;
  gcpServiceAccountEmail?: string;
}

export interface ConfigManagementOciConfig extends JsonObject {
  syncRepo?: string;
  policyDir?: string;
  syncWaitSecs?: string;
  secretType?: string;
  gcpServiceAccountEmail?: string;
}

export interface ConfigManagementPolicyController extends JsonObject {
  enabled?: boolean;
  templateLibraryInstalled?: boolean;
  auditIntervalSeconds?: string;
  exemptableNamespaces?: string[];
  referentialRulesEnabled?: boolean;
  logDeniesEnabled?: boolean;
  mutationEnabled?: boolean;
  monitoring?: ConfigManagementPolicyControllerMonitoring;
  updateTime?: string;
}

export interface ConfigManagementPolicyControllerMonitoring extends JsonObject {
  backends?: Array<"MONITORING_BACKEND_UNSPECIFIED" | "PROMETHEUS" | "CLOUD_MONITORING">;
}

export interface ConfigManagementHierarchyControllerConfig extends JsonObject {
  enabled?: boolean;
  enableHierarchicalResourceQuota?: boolean;
  enablePodTreeLabels?: boolean;
}

export interface ConfigManagementBinauthzConfig extends JsonObject {
  enabled?: boolean;
}

export interface ConfigManagementOperatorState extends JsonObject {
  deploymentState?:
    | "DEPLOYMENT_STATE_UNSPECIFIED"
    | "NOT_INSTALLED"
    | "INSTALLED"
    | "ERROR"
    | "PENDING";
  version?: string;
  errors?: ConfigManagementInstallError[];
}

export interface ConfigManagementInstallError extends JsonObject {
  errorMessage?: string;
}

export interface ConfigManagementConfigSyncState extends JsonObject {
  version?: ConfigManagementConfigSyncVersion;
  deploymentState?: ConfigManagementConfigSyncDeploymentState;
  syncState?: ConfigManagementSyncState;
  errors?: ConfigManagementConfigSyncError[];
  state?:
    | "STATE_UNSPECIFIED"
    | "CONFIG_SYNC_NOT_INSTALLED"
    | "CONFIG_SYNC_INSTALLED"
    | "CONFIG_SYNC_ERROR"
    | "CONFIG_SYNC_PENDING";
  rootsyncCrd?: CrdState;
  reposyncCrd?: CrdState;
}

export type CrdState =
  | "CRD_STATE_UNSPECIFIED"
  | "NOT_INSTALLED"
  | "INSTALLED"
  | "TERMINATING"
  | "INSTALLING";

export type DeploymentState =
  | "DEPLOYMENT_STATE_UNSPECIFIED"
  | "NOT_INSTALLED"
  | "INSTALLED"
  | "ERROR"
  | "PENDING";

export interface ConfigManagementConfigSyncVersion extends JsonObject {
  importer?: string;
  syncer?: string;
  gitSync?: string;
  monitor?: string;
  rootReconciler?: string;
  admissionWebhook?: string;
  reconcilerManager?: string;
}

export interface ConfigManagementConfigSyncDeploymentState extends JsonObject {
  importer?: DeploymentState;
  syncer?: DeploymentState;
  gitSync?: DeploymentState;
  monitor?: DeploymentState;
  rootReconciler?: DeploymentState;
  admissionWebhook?: DeploymentState;
  reconcilerManager?: DeploymentState;
}

export interface ConfigManagementSyncState extends JsonObject {
  code?:
    | "SYNC_CODE_UNSPECIFIED"
    | "SYNCED"
    | "PENDING"
    | "ERROR"
    | "NOT_CONFIGURED"
    | "NOT_INSTALLED"
    | "UNAUTHORIZED"
    | "UNREACHABLE";
  errors?: ConfigManagementSyncError[];
  importToken?: string;
  syncToken?: string;
  sourceToken?: string;
  lastSync?: string;
  lastSyncTime?: string;
}

export interface ConfigManagementSyncError extends JsonObject {
  code?: string;
  errorMessage?: string;
  errorResources?: ConfigManagementErrorResource[];
}

export interface ConfigManagementErrorResource extends JsonObject {
  resourceGvk?: ConfigManagementGroupVersionKind;
  sourcePath?: string;
  resourceNamespace?: string;
  resourceName?: string;
}

export interface ConfigManagementGroupVersionKind extends JsonObject {
  group?: string;
  version?: string;
  kind?: string;
}

export interface ConfigManagementConfigSyncError extends JsonObject {
  errorMessage?: string;
}

export interface ConfigManagementPolicyControllerState extends JsonObject {
  version?: ConfigManagementPolicyControllerVersion;
  deploymentState?: ConfigManagementGatekeeperDeploymentState;
  migration?: ConfigManagementPolicyControllerMigration;
}

export interface ConfigManagementPolicyControllerVersion extends JsonObject {
  version?: string;
}

export interface ConfigManagementGatekeeperDeploymentState extends JsonObject {
  gatekeeperControllerManagerState?: DeploymentState;
  gatekeeperAudit?: DeploymentState;
  gatekeeperMutation?: DeploymentState;
}

export interface ConfigManagementPolicyControllerMigration extends JsonObject {
  stage?: "STAGE_UNSPECIFIED" | "ACM_MANAGED" | "POCO_MANAGED";
  copyTime?: string;
}

export interface ConfigManagementHierarchyControllerState extends JsonObject {
  version?: ConfigManagementHierarchyControllerVersion;
  state?: ConfigManagementHierarchyControllerDeploymentState;
}

export interface ConfigManagementHierarchyControllerVersion extends JsonObject {
  extension?: string;
  hnc?: string;
}

export interface ConfigManagementHierarchyControllerDeploymentState extends JsonObject {
  hnc?: DeploymentState;
  extension?: DeploymentState;
}

export interface ConfigManagementBinauthzState extends JsonObject {
  webhook?: DeploymentState;
  version?: ConfigManagementBinauthzVersion;
}

export interface ConfigManagementBinauthzVersion extends JsonObject {
  webhookVersion?: string;
}

export interface PolicyControllerMembershipSpec extends JsonObject {
  policyControllerHubConfig?: PolicyControllerHubConfig;
  version?: string;
}

export interface PolicyControllerHubConfig extends JsonObject {
  installSpec?:
    | "INSTALL_SPEC_UNSPECIFIED"
    | "INSTALL_SPEC_NOT_INSTALLED"
    | "INSTALL_SPEC_ENABLED"
    | "INSTALL_SPEC_SUSPENDED"
    | "INSTALL_SPEC_DETACHED";
  exemptableNamespaces?: string[];
  referentialRulesEnabled?: boolean;
  logDeniesEnabled?: boolean;
  mutationEnabled?: boolean;
  monitoring?: PolicyControllerMonitoringConfig;
  auditIntervalSeconds?: string;
  policyContent?: PolicyControllerPolicyContentSpec;
  constraintViolationLimit?: string;
  deploymentConfigs?: Record<string, PolicyControllerDeploymentConfig>;
}

export interface PolicyControllerMonitoringConfig extends JsonObject {
  backends?: Array<"MONITORING_BACKEND_UNSPECIFIED" | "PROMETHEUS" | "CLOUD_MONITORING">;
}

export interface PolicyControllerPolicyContentSpec extends JsonObject {
  templateLibrary?: PolicyControllerTemplateLibraryConfig;
  bundles?: Record<string, PolicyControllerBundleInstallSpec>;
}

export interface PolicyControllerTemplateLibraryConfig extends JsonObject {
  installation?: "INSTALLATION_UNSPECIFIED" | "NOT_INSTALLED" | "ALL";
}

export interface PolicyControllerBundleInstallSpec extends JsonObject {
  exemptedNamespaces?: string[];
}

export interface PolicyControllerDeploymentConfig extends JsonObject {
  replicaCount?: string;
  containerResources?: PolicyControllerResourceRequirements;
  podTolerations?: PolicyControllerToleration[];
  podAffinity?: "AFFINITY_UNSPECIFIED" | "NO_AFFINITY" | "ANTI_AFFINITY";
  podAntiAffinity?: boolean;
}

export interface PolicyControllerResourceRequirements extends JsonObject {
  limits?: PolicyControllerResourceList;
  requests?: PolicyControllerResourceList;
}

export interface PolicyControllerResourceList extends JsonObject {
  cpu?: string;
  memory?: string;
}

export interface PolicyControllerToleration extends JsonObject {
  key?: string;
  operator?: string;
  value?: string;
  effect?: string;
}

export type PolicyControllerLifecycleState =
  | "LIFECYCLE_STATE_UNSPECIFIED"
  | "NOT_INSTALLED"
  | "INSTALLING"
  | "ACTIVE"
  | "UPDATING"
  | "DECOMMISSIONING"
  | "CLUSTER_ERROR"
  | "HUB_ERROR"
  | "SUSPENDED"
  | "DETACHED";

export interface PolicyControllerMembershipState extends JsonObject {
  componentStates?: Record<string, PolicyControllerOnClusterState>;
  state?: PolicyControllerLifecycleState;
  policyContentState?: PolicyControllerPolicyContentState;
}

export interface PolicyControllerPolicyContentState extends JsonObject {
  templateLibraryState?: PolicyControllerOnClusterState;
  bundleStates?: Record<string, PolicyControllerOnClusterState>;
  referentialSyncConfigState?: PolicyControllerOnClusterState;
}

export interface PolicyControllerOnClusterState extends JsonObject {
  state?: PolicyControllerLifecycleState;
  details?: string;
}

export interface ServiceMeshMembershipSpec extends JsonObject {
  management?: "MANAGEMENT_UNSPECIFIED" | "MANAGEMENT_AUTOMATIC" | "MANAGEMENT_MANUAL";
  controlPlane?: "CONTROL_PLANE_MANAGEMENT_UNSPECIFIED" | "AUTOMATIC" | "MANUAL";
  defaultChannel?: "CHANNEL_UNSPECIFIED" | "RAPID" | "REGULAR" | "STABLE";
}

export interface ServiceMeshMembershipState extends JsonObject {
  analysisMessages?: ServiceMeshAnalysisMessage[];
  controlPlaneManagement?: ServiceMeshControlPlaneManagement;
  dataPlaneManagement?: ServiceMeshDataPlaneManagement;
  configApiVersion?: string;
}

export interface ServiceMeshFeatureState extends JsonObject {
  analysisMessages?: ServiceMeshAnalysisMessage[];
}

export interface ServiceMeshAnalysisMessage extends JsonObject {
  messageBase?: ServiceMeshAnalysisMessageBase;
  description?: string;
  resourcePaths?: string[];
  args?: Record<string, unknown>;
}

export interface ServiceMeshAnalysisMessageBase extends JsonObject {
  type?: ServiceMeshType;
  level?: "LEVEL_UNSPECIFIED" | "ERROR" | "WARNING" | "INFO";
  documentationUrl?: string;
}

export interface ServiceMeshType extends JsonObject {
  code?: string;
  displayName?: string;
}

export interface ServiceMeshControlPlaneManagement extends JsonObject {
  state?: ServiceMeshLifecycleState;
  details?: ServiceMeshStatusDetails[];
}

export interface ServiceMeshDataPlaneManagement extends JsonObject {
  state?: ServiceMeshLifecycleState;
  details?: ServiceMeshStatusDetails[];
}

export type ServiceMeshLifecycleState =
  | "LIFECYCLE_STATE_UNSPECIFIED"
  | "DISABLED"
  | "FAILED_PRECONDITION"
  | "PROVISIONING"
  | "ACTIVE"
  | "STALLED"
  | "NEEDS_ATTENTION"
  | "DEGRADED";

export interface ServiceMeshStatusDetails extends JsonObject {
  code?: string;
  details?: string;
}

export interface IdentityServiceMembershipSpec extends JsonObject {
  authMethods?: IdentityServiceAuthMethod[];
}

export interface IdentityServiceAuthMethod extends JsonObject {
  name?: string;
  oidcConfig?: IdentityServiceOidcConfig;
  azureadConfig?: IdentityServiceAzureADConfig;
  googleConfig?: IdentityServiceGoogleConfig;
  proxy?: string;
}

export interface IdentityServiceOidcConfig extends JsonObject {
  issuerUri?: string;
  clientId?: string;
  certificateAuthorityData?: string;
  clientSecret?: string;
  encryptedClientSecret?: string;
  enableAccessToken?: boolean;
  kubectlRedirectUri?: string;
  extraParams?: string;
  groupPrefix?: string;
  groupsClaim?: string;
  scopes?: string;
  userClaim?: string;
  userPrefix?: string;
  deployCloudConsoleProxy?: boolean;
}

export interface IdentityServiceAzureADConfig extends JsonObject {
  clientId?: string;
  clientSecret?: string;
  encryptedClientSecret?: string;
  kubectlRedirectUri?: string;
  tenant?: string;
}

export interface IdentityServiceGoogleConfig extends JsonObject {
  disable?: boolean;
}

export interface IdentityServiceMembershipState extends JsonObject {
  installedVersion?: string;
  memberConfig?: IdentityServiceMembershipSpec;
  state?: "DEPLOYMENT_STATE_UNSPECIFIED" | "OK" | "ERROR";
  failureReason?: string;
}

export interface MeteringMembershipState extends JsonObject {
  lastMeasurementTime?: string;
  preciseLastMeasuredClusterVcpuCapacity?: number;
}

export interface Origin extends JsonObject {
  type?: "TYPE_UNSPECIFIED" | "FLEET" | "FLEET_OUT_OF_SYNC" | "USER";
}

export interface CloudBuildMembershipSpec extends JsonObject {
  version?: string;
  securityPolicy?: "SECURITY_POLICY_UNSPECIFIED" | "NON_PRIVILEGED" | "PRIVILEGED";
}

export interface ListFeaturesResponse extends JsonObject {
  resources?: Feature[];
  nextPageToken?: string;
}

export interface Fleet extends JsonObject {
  name?: string;
  displayName?: string;
  createTime?: string;
  updateTime?: string;
  deleteTime?: string;
  labels?: Record<string, string>;
  uid?: string;
  state?: FleetLifecycleState;
  defaultClusterConfig?: DefaultClusterConfig;
}

export interface FleetLifecycleState extends JsonObject {
  code?: "CODE_UNSPECIFIED" | "CREATING" | "READY" | "DELETING" | "UPDATING";
}

export interface DefaultClusterConfig extends JsonObject {
  securityPostureConfig?: SecurityPostureConfig;
  binaryAuthorizationConfig?: BinaryAuthorizationConfig;
}

export interface SecurityPostureConfig extends JsonObject {
  mode?: "MODE_UNSPECIFIED" | "DISABLED" | "BASIC";
  vulnerabilityMode?:
    | "VULNERABILITY_MODE_UNSPECIFIED"
    | "VULNERABILITY_DISABLED"
    | "VULNERABILITY_BASIC"
    | "VULNERABILITY_ENTERPRISE";
}

export interface BinaryAuthorizationConfig extends JsonObject {
  evaluationMode?: "EVALUATION_MODE_UNSPECIFIED" | "DISABLED" | "POLICY_BINDINGS";
  policyBindings?: PolicyBinding[];
}

export interface PolicyBinding extends JsonObject {
  name?: string;
}

export interface ListFleetsResponse extends JsonObject {
  fleets?: Fleet[];
  nextPageToken?: string;
}

export interface Namespace extends JsonObject {
  name?: string;
  uid?: string;
  createTime?: string;
  updateTime?: string;
  deleteTime?: string;
  labels?: Record<string, string>;
  namespaceLabels?: Record<string, string>;
  scope?: string;
  state?: LifecycleState;
}

export interface ListScopeNamespacesResponse extends JsonObject {
  scopeNamespaces?: Namespace[];
  nextPageToken?: string;
}

export interface RBACRoleBinding extends JsonObject {
  name?: string;
  uid?: string;
  createTime?: string;
  updateTime?: string;
  deleteTime?: string;
  labels?: Record<string, string>;
  state?: LifecycleState;
  role?: Role;
  user?: string;
  group?: string;
}

export interface Role extends JsonObject {
  predefinedRole?: "UNKNOWN" | "ADMIN" | "EDIT" | "VIEW" | "ANTHOS_SUPPORT";
}

export interface ListScopeRBACRoleBindingsResponse extends JsonObject {
  rbacrolebindings?: RBACRoleBinding[];
  nextPageToken?: string;
}

export interface GenerateMembershipRBACRoleBindingYAMLResponse extends JsonObject {
  roleBindingsYaml?: string;
}

export interface Scope extends JsonObject {
  name?: string;
  uid?: string;
  createTime?: string;
  updateTime?: string;
  deleteTime?: string;
  labels?: Record<string, string>;
  namespaceLabels?: Record<string, string>;
  state?: LifecycleState;
}

export interface ListScopesResponse extends JsonObject {
  scopes?: Scope[];
  nextPageToken?: string;
}

export interface ListPermittedScopesResponse extends JsonObject {
  scopes?: Scope[];
  nextPageToken?: string;
}

// ---------------------------------------------------------------------------
// Endpoint manifest
// ---------------------------------------------------------------------------

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "GET", path: "/v1alpha/{name}", operationId: "gkehub.projects.locations.scopes.rbacrolebindings.get" },
  { method: "DELETE", path: "/v1alpha/{name}", operationId: "gkehub.projects.locations.scopes.rbacrolebindings.delete" },
  { method: "PATCH", path: "/v1alpha/{name}", operationId: "gkehub.projects.locations.scopes.rbacrolebindings.patch" },
  { method: "GET", path: "/v1alpha/{name}/locations", operationId: "gkehub.projects.locations.list" },
  { method: "GET", path: "/v1alpha/{name}/operations", operationId: "gkehub.projects.locations.operations.list" },
  { method: "POST", path: "/v1alpha/{name}:cancel", operationId: "gkehub.projects.locations.operations.cancel" },
  { method: "GET", path: "/v1alpha/{name}:generateConnectManifest", operationId: "gkehub.projects.locations.memberships.generateConnectManifest" },
  { method: "GET", path: "/v1alpha/{parent}/bindings", operationId: "gkehub.projects.locations.memberships.bindings.list" },
  { method: "POST", path: "/v1alpha/{parent}/bindings", operationId: "gkehub.projects.locations.memberships.bindings.create" },
  { method: "GET", path: "/v1alpha/{parent}/features", operationId: "gkehub.projects.locations.features.list" },
  { method: "POST", path: "/v1alpha/{parent}/features", operationId: "gkehub.projects.locations.features.create" },
  { method: "GET", path: "/v1alpha/{parent}/fleets", operationId: "gkehub.projects.locations.fleets.list" },
  { method: "POST", path: "/v1alpha/{parent}/fleets", operationId: "gkehub.projects.locations.fleets.create" },
  { method: "GET", path: "/v1alpha/{parent}/memberships", operationId: "gkehub.projects.locations.memberships.list" },
  { method: "POST", path: "/v1alpha/{parent}/memberships", operationId: "gkehub.projects.locations.memberships.create" },
  { method: "GET", path: "/v1alpha/{parent}/memberships:listAdmin", operationId: "gkehub.projects.locations.memberships.listAdmin" },
  { method: "POST", path: "/v1alpha/{parent}/memberships:validateCreate", operationId: "gkehub.projects.locations.memberships.validateCreate" },
  { method: "GET", path: "/v1alpha/{parent}/namespaces", operationId: "gkehub.projects.locations.scopes.namespaces.list" },
  { method: "POST", path: "/v1alpha/{parent}/namespaces", operationId: "gkehub.projects.locations.scopes.namespaces.create" },
  { method: "GET", path: "/v1alpha/{parent}/rbacrolebindings", operationId: "gkehub.projects.locations.scopes.rbacrolebindings.list" },
  { method: "POST", path: "/v1alpha/{parent}/rbacrolebindings", operationId: "gkehub.projects.locations.scopes.rbacrolebindings.create" },
  { method: "POST", path: "/v1alpha/{parent}/rbacrolebindings:generateMembershipRBACRoleBindingYAML", operationId: "gkehub.projects.locations.memberships.rbacrolebindings.generateMembershipRBACRoleBindingYAML" },
  { method: "GET", path: "/v1alpha/{parent}/scopes", operationId: "gkehub.projects.locations.scopes.list" },
  { method: "POST", path: "/v1alpha/{parent}/scopes", operationId: "gkehub.projects.locations.scopes.create" },
  { method: "GET", path: "/v1alpha/{parent}/scopes:listPermitted", operationId: "gkehub.projects.locations.scopes.listPermitted" },
  { method: "GET", path: "/v1alpha/{resource}:getIamPolicy", operationId: "gkehub.projects.locations.scopes.getIamPolicy" },
  { method: "POST", path: "/v1alpha/{resource}:setIamPolicy", operationId: "gkehub.projects.locations.scopes.setIamPolicy" },
  { method: "POST", path: "/v1alpha/{resource}:testIamPermissions", operationId: "gkehub.projects.locations.scopes.testIamPermissions" },
  { method: "GET", path: "/v1alpha/{scopeName}:listMemberships", operationId: "gkehub.projects.locations.scopes.listMemberships" },
] as const satisfies readonly EndpointSpec[];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------

/**
 * Thin client for the GKE Hub API v1alpha.
 *
 * Transport concerns (timeouts, abort signals, retry with exponential
 * backoff honouring `Retry-After`) live in one place; each endpoint method is
 * a one-liner over {@link GkeHubClient.request}.
 */
export class GkeHubClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: GkeHubClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    appendQuery(url, query);
    return url.toString();
  }

  /** Executes one HTTP request with retries, timeouts and abort support. */
  async request<T>(
    method: string,
    path: string,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, options?.query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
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
        throw new GkeHubApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof GkeHubApiError) {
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

  // -- /v1alpha/{name} ------------------------------------------------------
  /** Returns the details of a Scope RBACRoleBinding. */
  getRbacrolebinding(params: { name: string }, options?: RequestOptions): Promise<RBACRoleBinding> {
    return this.request<RBACRoleBinding>("GET", fillPath("/v1alpha/{name}", params), undefined, options);
  }

  /** Deletes a Scope RBACRoleBinding. */
  deleteRbacrolebinding(params: { name: string }, options?: RequestOptions): Promise<Operation> {
    return this.request<Operation>("DELETE", fillPath("/v1alpha/{name}", params), undefined, options);
  }

  /** Updates a Scope RBACRoleBinding. */
  patchRbacrolebinding(
    params: { name: string },
    body: RBACRoleBinding,
    options?: RequestOptions
  ): Promise<Operation> {
    return this.request<Operation>("PATCH", fillPath("/v1alpha/{name}", params), body, options);
  }

  // -- Locations and operations --------------------------------------------
  /** Lists information about the supported locations for this service. */
  listLocations(params: { name: string }, options?: RequestOptions): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>(
      "GET",
      fillPath("/v1alpha/{name}/locations", params),
      undefined,
      options
    );
  }

  /** Lists operations that match the specified filter in the request. */
  listOperations(params: { name: string }, options?: RequestOptions): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(
      "GET",
      fillPath("/v1alpha/{name}/operations", params),
      undefined,
      options
    );
  }

  /** Starts asynchronous cancellation on a long-running operation. */
  cancelOperation(
    params: { name: string },
    body: CancelOperationRequest,
    options?: RequestOptions
  ): Promise<Empty> {
    return this.request<Empty>("POST", fillPath("/v1alpha/{name}:cancel", params), body, options);
  }

  /** Generates the manifest for deployment of the GKE connect agent. */
  generateConnectManifest(
    params: { name: string },
    options?: RequestOptions
  ): Promise<GenerateConnectManifestResponse> {
    return this.request<GenerateConnectManifestResponse>(
      "GET",
      fillPath("/v1alpha/{name}:generateConnectManifest", params),
      undefined,
      options
    );
  }

  // -- Membership bindings --------------------------------------------------
  /** Lists MembershipBindings. */
  listBindings(
    params: { parent: string },
    options?: RequestOptions
  ): Promise<ListMembershipBindingsResponse> {
    return this.request<ListMembershipBindingsResponse>(
      "GET",
      fillPath("/v1alpha/{parent}/bindings", params),
      undefined,
      options
    );
  }

  /** Creates a MembershipBinding. */
  createBinding(
    params: { parent: string },
    body: MembershipBinding,
    options?: RequestOptions
  ): Promise<Operation> {
    return this.request<Operation>("POST", fillPath("/v1alpha/{parent}/bindings", params), body, options);
  }

  // -- Features -------------------------------------------------------------
  /** Lists Features in a given project and location. */
  listFeatures(params: { parent: string }, options?: RequestOptions): Promise<ListFeaturesResponse> {
    return this.request<ListFeaturesResponse>(
      "GET",
      fillPath("/v1alpha/{parent}/features", params),
      undefined,
      options
    );
  }

  /** Adds a new Feature. */
  createFeature(
    params: { parent: string },
    body: Feature,
    options?: RequestOptions
  ): Promise<Operation> {
    return this.request<Operation>("POST", fillPath("/v1alpha/{parent}/features", params), body, options);
  }

  // -- Fleets ---------------------------------------------------------------
  /** Returns all fleets within an organization or project the caller can access. */
  listFleets(params: { parent: string }, options?: RequestOptions): Promise<ListFleetsResponse> {
    return this.request<ListFleetsResponse>(
      "GET",
      fillPath("/v1alpha/{parent}/fleets", params),
      undefined,
      options
    );
  }

  /** Creates a fleet. */
  createFleet(params: { parent: string }, body: Fleet, options?: RequestOptions): Promise<Operation> {
    return this.request<Operation>("POST", fillPath("/v1alpha/{parent}/fleets", params), body, options);
  }

  // -- Memberships ----------------------------------------------------------
  /** Lists Memberships in a given project and location. */
  listMemberships(
    params: { parent: string },
    options?: RequestOptions
  ): Promise<ListMembershipsResponse> {
    return this.request<ListMembershipsResponse>(
      "GET",
      fillPath("/v1alpha/{parent}/memberships", params),
      undefined,
      options
    );
  }

  /** Creates a new Membership. */
  createMembership(
    params: { parent: string },
    body: Membership,
    options?: RequestOptions
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      fillPath("/v1alpha/{parent}/memberships", params),
      body,
      options
    );
  }

  /** Lists Memberships of admin clusters in a given project and location. */
  listAdminMemberships(
    params: { parent: string },
    options?: RequestOptions
  ): Promise<ListAdminClusterMembershipsResponse> {
    return this.request<ListAdminClusterMembershipsResponse>(
      "GET",
      fillPath("/v1alpha/{parent}/memberships:listAdmin", params),
      undefined,
      options
    );
  }

  /** Preflight check for CreateMembership. */
  validateCreateMembership(
    params: { parent: string },
    body: ValidateCreateMembershipRequest,
    options?: RequestOptions
  ): Promise<ValidateCreateMembershipResponse> {
    return this.request<ValidateCreateMembershipResponse>(
      "POST",
      fillPath("/v1alpha/{parent}/memberships:validateCreate", params),
      body,
      options
    );
  }

  // -- Namespaces -----------------------------------------------------------
  /** Lists fleet namespaces. */
  listNamespaces(
    params: { parent: string },
    options?: RequestOptions
  ): Promise<ListScopeNamespacesResponse> {
    return this.request<ListScopeNamespacesResponse>(
      "GET",
      fillPath("/v1alpha/{parent}/namespaces", params),
      undefined,
      options
    );
  }

  /** Creates a fleet namespace. */
  createNamespace(
    params: { parent: string },
    body: Namespace,
    options?: RequestOptions
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      fillPath("/v1alpha/{parent}/namespaces", params),
      body,
      options
    );
  }

  // -- Scope RBAC role bindings ---------------------------------------------
  /** Lists all Scope RBACRoleBindings. */
  listRbacrolebindings(
    params: { parent: string },
    options?: RequestOptions
  ): Promise<ListScopeRBACRoleBindingsResponse> {
    return this.request<ListScopeRBACRoleBindingsResponse>(
      "GET",
      fillPath("/v1alpha/{parent}/rbacrolebindings", params),
      undefined,
      options
    );
  }

  /** Creates a Scope RBACRoleBinding. */
  createRbacrolebinding(
    params: { parent: string },
    body: RBACRoleBinding,
    options?: RequestOptions
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      fillPath("/v1alpha/{parent}/rbacrolebindings", params),
      body,
      options
    );
  }

  /** Generates a YAML of the RBAC policies for the specified RoleBinding. */
  generateMembershipRbacRoleBindingYaml(
    params: { parent: string },
    body: RBACRoleBinding,
    options?: RequestOptions
  ): Promise<GenerateMembershipRBACRoleBindingYAMLResponse> {
    return this.request<GenerateMembershipRBACRoleBindingYAMLResponse>(
      "POST",
      fillPath("/v1alpha/{parent}/rbacrolebindings:generateMembershipRBACRoleBindingYAML", params),
      body,
      options
    );
  }

  // -- Scopes ---------------------------------------------------------------
  /** Lists Scopes. */
  listScopes(params: { parent: string }, options?: RequestOptions): Promise<ListScopesResponse> {
    return this.request<ListScopesResponse>(
      "GET",
      fillPath("/v1alpha/{parent}/scopes", params),
      undefined,
      options
    );
  }

  /** Creates a Scope. */
  createScope(params: { parent: string }, body: Scope, options?: RequestOptions): Promise<Operation> {
    return this.request<Operation>("POST", fillPath("/v1alpha/{parent}/scopes", params), body, options);
  }

  /** Lists permitted Scopes. */
  listPermittedScopes(
    params: { parent: string },
    options?: RequestOptions
  ): Promise<ListPermittedScopesResponse> {
    return this.request<ListPermittedScopesResponse>(
      "GET",
      fillPath("/v1alpha/{parent}/scopes:listPermitted", params),
      undefined,
      options
    );
  }

  /** Lists Memberships bound to a Scope. */
  listScopeMemberships(
    params: { scopeName: string },
    options?: RequestOptions
  ): Promise<ListBoundMembershipsResponse> {
    return this.request<ListBoundMembershipsResponse>(
      "GET",
      fillPath("/v1alpha/{scopeName}:listMemberships", params),
      undefined,
      options
    );
  }

  // -- IAM ------------------------------------------------------------------
  /** Gets the access control policy for a resource. */
  getIamPolicy(params: { resource: string }, options?: RequestOptions): Promise<Policy> {
    return this.request<Policy>(
      "GET",
      fillPath("/v1alpha/{resource}:getIamPolicy", params),
      undefined,
      options
    );
  }

  /** Sets the access control policy on the specified resource. */
  setIamPolicy(
    params: { resource: string },
    body: SetIamPolicyRequest,
    options?: RequestOptions
  ): Promise<Policy> {
    return this.request<Policy>(
      "POST",
      fillPath("/v1alpha/{resource}:setIamPolicy", params),
      body,
      options
    );
  }

  /** Returns permissions that a caller has on the specified resource. */
  testIamPermissions(
    params: { resource: string },
    body: TestIamPermissionsRequest,
    options?: RequestOptions
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>(
      "POST",
      fillPath("/v1alpha/{resource}:testIamPermissions", params),
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: GkeHubClientConfig = {}): GkeHubClient {
  return new GkeHubClient(config);
}
