/**
 * Zero-dependency TypeScript SDK for the AWS Well-Architected Tool API
 * (2020-03-31).
 *
 * The transport (origin locking, retry with backoff, timeouts, abort signals)
 * lives in `./transport`; this module declares the typed endpoint surface and
 * the `SDK_ENDPOINTS` manifest covering 100% of the operations defined in
 * `specs/valid/apisguru-apis-amazonaws.com-wellarchitected-2020-03-31-openapi.json`.
 */
import {
  WellArchitectedTransport,
  type EndpointSpec,
  type JsonObject,
  type RequestOptions,
  type WellArchitectedClientConfig,
} from "./transport";

export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  WellArchitectedApiError,
} from "./transport";

export type {
  EndpointSpec,
  JsonObject,
  RequestOptions,
  WellArchitectedClientConfig,
} from "./transport";

/** ID assigned to a workload, 32 lowercase hex characters. */
export type WorkloadId = string;
/** ARN of a workload, lens, or profile. */
export type WorkloadArn = string;
/** Alias or ARN identifying a lens. */
export type LensAlias = string;
/** ARN of a lens. */
export type LensArn = string;
/** ARN of a profile. */
export type ProfileArn = string;
/** ID of a question. */
export type QuestionId = string;
/** ID of a choice. */
export type ChoiceId = string;
/** ID of a pillar, for example `security`. */
export type PillarId = string;
/** ID associated with a share. */
export type ShareId = string;
/** ID assigned to a share invitation. */
export type ShareInvitationId = string;
/** Milestone number, 1 to 100. */
export type MilestoneNumber = number;
/** Idempotency token. */
export type ClientRequestToken = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Tag key. */
export type TagKey = string;
/** Tag value. */
export type TagValue = string;
/** Map of tag key to tag value. */
export type TagsMap = Record<string, TagValue>;
/** 12 digit Amazon Web Services account ID. */
export type AwsAccountId = string;
/** Amazon Web Services region name. */
export type AwsRegion = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Map from risk name to count. */
export type RiskCounts = Record<string, number>;

/** Environment of a workload. */
export type WorkloadEnvironment = "PRODUCTION" | "PREPRODUCTION";
/** Improvement status of a workload. */
export type WorkloadImprovementStatus =
  | "NOT_APPLICABLE"
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "COMPLETE"
  | "RISK_ACKNOWLEDGED";
/** Permission granted on a share request. */
export type PermissionType = "READONLY" | "CONTRIBUTOR";
/** Status of a share request. */
export type ShareStatus =
  | "ACCEPTED"
  | "REJECTED"
  | "PENDING"
  | "REVOKED"
  | "EXPIRED"
  | "ASSOCIATING"
  | "ASSOCIATED"
  | "FAILED";
/** Type of shared resource. */
export type ShareResourceType = "WORKLOAD" | "LENS" | "PROFILE";
/** Type of lens. */
export type LensType = "AWS_OFFICIAL" | "CUSTOM_SHARED" | "CUSTOM_SELF";
/** Status filter for lenses. */
export type LensStatusType = "ALL" | "DRAFT" | "PUBLISHED";
/** Status of a lens. */
export type LensStatus = "CURRENT" | "NOT_CURRENT" | "DEPRECATED" | "DELETED" | "UNSHARED";
/** Action taken on a share invitation. */
export type ShareInvitationAction = "ACCEPT" | "REJECT";
/** Format of the consolidated report. */
export type ReportFormat = "PDF" | "JSON";
/** Priority of a question. */
export type QuestionPriority = "PRIORITIZED" | "NONE";
/** Risk rating of a question, pillar or workload. */
export type Risk = "UNANSWERED" | "HIGH" | "MEDIUM" | "NONE" | "NOT_APPLICABLE";
/** Reason a question or choice is not applicable. */
export type AnswerReason =
  | "OUT_OF_SCOPE"
  | "BUSINESS_PRIORITIES"
  | "ARCHITECTURE_CONSTRAINTS"
  | "OTHER"
  | "NONE";
/** Status of a choice in an answer. */
export type ChoiceStatus = "SELECTED" | "NOT_APPLICABLE" | "UNSELECTED";
/** Status of a Trusted Advisor check. */
export type CheckStatus = "OKAY" | "WARNING" | "ERROR" | "NOT_AVAILABLE" | "FETCH_FAILED";
/** Status of organization sharing settings. */
export type OrganizationSharingStatus = "ENABLED" | "DISABLED";
/** Status of discovery integration. */
export type DiscoveryIntegrationStatus = "ENABLED" | "DISABLED";
/** Status of Trusted Advisor discovery integration. */
export type TrustedAdvisorIntegrationStatus = "ENABLED" | "DISABLED";
/** Definition type used when discovering resources. */
export type DefinitionType = "WORKLOAD_METADATA" | "APP_REGISTRY";
/** Difference status between two lens versions. */
export type DifferenceStatus = "UPDATED" | "NEW" | "DELETED";
/** Status of an imported lens. */
export type ImportLensStatus = "IN_PROGRESS" | "COMPLETE" | "ERROR";
/** Owner type filter for profiles. */
export type ProfileOwnerType = "SELF" | "SHARED";
/** Profile notification type. */
export type ProfileNotificationType = "PROFILE_ANSWERS_UPDATED" | "PROFILE_DELETED";
/** Notification type for lens upgrades. */
export type NotificationType = "LENS_VERSION_UPGRADED" | "LENS_VERSION_DEPRECATED";
/** Type of additional resource for a custom lens. */
export type AdditionalResourceType = "HELPFUL_RESOURCE" | "IMPROVEMENT_PLAN";

/** Discovery configuration associated to a workload. */
export interface WorkloadDiscoveryConfig {
  TrustedAdvisorIntegrationStatus?: TrustedAdvisorIntegrationStatus;
  WorkloadResourceDefinition?: DefinitionType[];
}

/** Profile associated with a workload. */
export interface WorkloadProfile {
  ProfileArn?: ProfileArn;
  ProfileVersion?: string;
}

/** A workload return object. */
export interface Workload {
  WorkloadId?: WorkloadId;
  WorkloadArn?: WorkloadArn;
  WorkloadName?: string;
  Description?: string;
  Environment?: WorkloadEnvironment;
  UpdatedAt?: Timestamp;
  AccountIds?: AwsAccountId[];
  AwsRegions?: AwsRegion[];
  NonAwsRegions?: string[];
  ArchitecturalDesign?: string;
  ReviewOwner?: string;
  ReviewRestrictionDate?: Timestamp;
  IsReviewOwnerUpdateAcknowledged?: boolean;
  IndustryType?: string;
  Industry?: string;
  Notes?: string;
  ImprovementStatus?: WorkloadImprovementStatus;
  RiskCounts?: RiskCounts;
  PillarPriorities?: PillarId[];
  Lenses?: LensAlias[];
  Owner?: AwsAccountId;
  ShareInvitationId?: ShareInvitationId;
  Tags?: TagsMap;
  DiscoveryConfig?: WorkloadDiscoveryConfig;
  Applications?: string[];
  Profiles?: WorkloadProfile[];
  PrioritizedRiskCounts?: RiskCounts;
}

/** A workload summary return object. */
export interface WorkloadSummary {
  WorkloadId?: WorkloadId;
  WorkloadArn?: WorkloadArn;
  WorkloadName?: string;
  Owner?: AwsAccountId;
  UpdatedAt?: Timestamp;
  Lenses?: LensAlias[];
  RiskCounts?: RiskCounts;
  ImprovementStatus?: WorkloadImprovementStatus;
  Profiles?: WorkloadProfile[];
  PrioritizedRiskCounts?: RiskCounts;
}

/** A milestone return object. */
export interface Milestone {
  MilestoneNumber?: MilestoneNumber;
  MilestoneName?: string;
  RecordedAt?: Timestamp;
  Workload?: Workload;
}

/** A milestone summary return object. */
export interface MilestoneSummary {
  MilestoneNumber?: MilestoneNumber;
  MilestoneName?: string;
  RecordedAt?: Timestamp;
  WorkloadSummary?: WorkloadSummary;
}

/** A pillar review summary of a lens review. */
export interface PillarReviewSummary {
  PillarId?: PillarId;
  PillarName?: string;
  Notes?: string;
  RiskCounts?: RiskCounts;
  PrioritizedRiskCounts?: RiskCounts;
}

/** A lens review of a question. */
export interface LensReview {
  LensAlias?: LensAlias;
  LensArn?: LensArn;
  LensVersion?: string;
  LensName?: string;
  LensStatus?: LensStatus;
  PillarReviewSummaries?: PillarReviewSummary[];
  UpdatedAt?: Timestamp;
  Notes?: string;
  RiskCounts?: RiskCounts;
  NextToken?: NextToken;
  Profiles?: WorkloadProfile[];
  PrioritizedRiskCounts?: RiskCounts;
}

/** A lens review summary of a workload. */
export interface LensReviewSummary {
  LensAlias?: LensAlias;
  LensArn?: LensArn;
  LensVersion?: string;
  LensName?: string;
  LensStatus?: LensStatus;
  UpdatedAt?: Timestamp;
  RiskCounts?: RiskCounts;
  Profiles?: WorkloadProfile[];
  PrioritizedRiskCounts?: RiskCounts;
}

/** An answer of a question. */
export interface Answer {
  QuestionId?: QuestionId;
  PillarId?: PillarId;
  QuestionTitle?: string;
  QuestionDescription?: string;
  ImprovementPlanUrl?: string;
  HelpfulResourceUrl?: string;
  HelpfulResourceDisplayText?: string;
  Choices?: JsonObject[];
  SelectedChoices?: ChoiceId[];
  ChoiceAnswers?: JsonObject[];
  IsApplicable?: boolean;
  Risk?: Risk;
  Notes?: string;
  Reason?: AnswerReason;
}

/** A choice update on a question in a workload. */
export interface ChoiceUpdate {
  Status: ChoiceStatus;
  Reason?: AnswerReason;
  Notes?: string;
}

/** A profile. */
export interface Profile {
  ProfileArn?: ProfileArn;
  ProfileVersion?: string;
  ProfileName?: string;
  ProfileDescription?: string;
  ProfileQuestions?: JsonObject[];
  Owner?: AwsAccountId;
  CreatedAt?: Timestamp;
  UpdatedAt?: Timestamp;
  ShareInvitationId?: ShareInvitationId;
  Tags?: TagsMap;
}

/** A profile summary. */
export interface ProfileSummary {
  ProfileArn?: ProfileArn;
  ProfileVersion?: string;
  ProfileName?: string;
  ProfileDescription?: string;
  Owner?: AwsAccountId;
  CreatedAt?: Timestamp;
  UpdatedAt?: Timestamp;
}

/** The profile template. */
export interface ProfileTemplate {
  TemplateName?: string;
  TemplateQuestions?: JsonObject[];
  CreatedAt?: Timestamp;
  UpdatedAt?: Timestamp;
}

/** A share invitation summary return object. */
export interface ShareInvitationSummary {
  ShareInvitationId?: ShareInvitationId;
  SharedBy?: AwsAccountId;
  SharedWith?: string;
  PermissionType?: PermissionType;
  ShareResourceType?: ShareResourceType;
  WorkloadName?: string;
  WorkloadId?: WorkloadId;
  LensName?: string;
  LensArn?: LensArn;
  ProfileName?: string;
  ProfileArn?: ProfileArn;
}

/** Input to an update of a profile question. */
export interface ProfileQuestionUpdate {
  QuestionId?: QuestionId;
  SelectedChoiceIds?: ChoiceId[];
}

/** A lens return object. */
export interface Lens {
  LensArn?: LensArn;
  LensVersion?: string;
  Name?: string;
  Description?: string;
  Owner?: string;
  ShareInvitationId?: ShareInvitationId;
  Tags?: TagsMap;
}

/** A lens summary of a lens. */
export interface LensSummary {
  LensArn?: LensArn;
  LensAlias?: LensAlias;
  LensName?: string;
  LensType?: LensType;
  Description?: string;
  CreatedAt?: Timestamp;
  UpdatedAt?: Timestamp;
  LensVersion?: string;
  Owner?: AwsAccountId;
  LensStatus?: LensStatus;
}

/** A lens share summary return object. */
export interface LensShareSummary {
  ShareId?: ShareId;
  SharedWith?: string;
  Status?: ShareStatus;
  StatusMessage?: string;
}

/** A profile share summary. */
export interface ProfileShareSummary {
  ShareId?: ShareId;
  SharedWith?: string;
  Status?: ShareStatus;
  StatusMessage?: string;
}

/** A workload share summary return object. */
export interface WorkloadShareSummary {
  ShareId?: ShareId;
  SharedWith?: string;
  PermissionType?: PermissionType;
  Status?: ShareStatus;
  StatusMessage?: string;
}

/** A workload share return object. */
export interface WorkloadShare {
  ShareId?: ShareId;
  SharedBy?: AwsAccountId;
  SharedWith?: string;
  PermissionType?: PermissionType;
  Status?: ShareStatus;
  WorkloadName?: string;
  WorkloadId?: WorkloadId;
}

/** The share invitation. */
export interface ShareInvitation {
  ShareInvitationId?: ShareInvitationId;
  ShareResourceType?: ShareResourceType;
  WorkloadId?: WorkloadId;
  LensAlias?: LensAlias;
  LensArn?: LensArn;
  ProfileArn?: ProfileArn;
}

/** An answer summary of a lens review in a workload. */
export interface AnswerSummary {
  QuestionId?: QuestionId;
  PillarId?: PillarId;
  QuestionTitle?: string;
  Choices?: JsonObject[];
  SelectedChoices?: ChoiceId[];
  ChoiceAnswerSummaries?: JsonObject[];
  IsApplicable?: boolean;
  Risk?: Risk;
  Reason?: AnswerReason;
  QuestionType?: "PRIORITIZED" | "NON_PRIORITIZED";
}

/** An improvement summary of a lens review in a workload. */
export interface ImprovementSummary {
  QuestionId?: QuestionId;
  PillarId?: PillarId;
  QuestionTitle?: string;
  Risk?: Risk;
  ImprovementPlanUrl?: string;
  ImprovementPlans?: JsonObject[];
}

/** A report of a lens review. */
export interface LensReviewReport {
  LensAlias?: LensAlias;
  LensArn?: LensArn;
  Base64String?: string;
}

/** A pillar difference return object. */
export interface PillarDifference {
  PillarId?: PillarId;
  PillarName?: string;
  DifferenceStatus?: DifferenceStatus;
  QuestionDifferences?: JsonObject[];
}

/** The differences between the base and latest versions of the lens. */
export interface VersionDifferences {
  PillarDifferences?: PillarDifference[];
}

/** A metric that contributes to the consolidated report. */
export interface ConsolidatedReportMetric {
  MetricType?: "WORKLOAD";
  RiskCounts?: RiskCounts;
  WorkloadId?: WorkloadId;
  WorkloadName?: string;
  WorkloadArn?: WorkloadArn;
  UpdatedAt?: Timestamp;
  Lenses?: JsonObject[];
  LensesAppliedCount?: number;
}

/** Account details for a best practice in relation to Trusted Advisor checks. */
export interface CheckDetail {
  Id?: string;
  Name?: string;
  Description?: string;
  Provider?: "TRUSTED_ADVISOR";
  LensArn?: LensArn;
  PillarId?: PillarId;
  QuestionId?: QuestionId;
  ChoiceId?: ChoiceId;
  Status?: CheckStatus;
  AccountId?: AwsAccountId;
  FlaggedResources?: number;
  Reason?: string;
  UpdatedAt?: Timestamp;
}

/** Trusted Advisor check summary. */
export interface CheckSummary {
  Id?: string;
  Name?: string;
  Provider?: "TRUSTED_ADVISOR";
  Description?: string;
  UpdatedAt?: Timestamp;
  LensArn?: LensArn;
  PillarId?: PillarId;
  QuestionId?: QuestionId;
  ChoiceId?: ChoiceId;
  Status?: CheckStatus;
  AccountSummary?: Record<string, number>;
}

/** A notification summary return object. */
export interface NotificationSummary {
  Type?: NotificationType;
  LensUpgradeSummary?: JsonObject;
}

/** The profile notification summary. */
export interface ProfileNotificationSummary {
  CurrentProfileVersion?: string;
  LatestProfileVersion?: string;
  Type?: ProfileNotificationType;
  ProfileArn?: ProfileArn;
  ProfileName?: string;
  WorkloadId?: WorkloadId;
  WorkloadName?: string;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "PATCH", path: "/workloads/{WorkloadId}/associateLenses", operationId: "AssociateLenses" },
  { method: "PATCH", path: "/workloads/{WorkloadId}/associateProfiles", operationId: "AssociateProfiles" },
  { method: "POST", path: "/lenses/{LensAlias}/shares", operationId: "CreateLensShare" },
  { method: "GET", path: "/lenses/{LensAlias}/shares", operationId: "ListLensShares" },
  { method: "POST", path: "/lenses/{LensAlias}/versions", operationId: "CreateLensVersion" },
  { method: "POST", path: "/workloads/{WorkloadId}/milestones", operationId: "CreateMilestone" },
  { method: "POST", path: "/profiles", operationId: "CreateProfile" },
  { method: "POST", path: "/profiles/{ProfileArn}/shares", operationId: "CreateProfileShare" },
  { method: "GET", path: "/profiles/{ProfileArn}/shares", operationId: "ListProfileShares" },
  { method: "POST", path: "/workloads", operationId: "CreateWorkload" },
  { method: "POST", path: "/workloads/{WorkloadId}/shares", operationId: "CreateWorkloadShare" },
  { method: "GET", path: "/workloads/{WorkloadId}/shares", operationId: "ListWorkloadShares" },
  {
    method: "DELETE",
    path: "/lenses/{LensAlias}#ClientRequestToken&LensStatus",
    operationId: "DeleteLens",
  },
  {
    method: "DELETE",
    path: "/lenses/{LensAlias}/shares/{ShareId}#ClientRequestToken",
    operationId: "DeleteLensShare",
  },
  { method: "DELETE", path: "/profiles/{ProfileArn}#ClientRequestToken", operationId: "DeleteProfile" },
  {
    method: "DELETE",
    path: "/profiles/{ProfileArn}/shares/{ShareId}#ClientRequestToken",
    operationId: "DeleteProfileShare",
  },
  { method: "DELETE", path: "/workloads/{WorkloadId}#ClientRequestToken", operationId: "DeleteWorkload" },
  {
    method: "DELETE",
    path: "/workloads/{WorkloadId}/shares/{ShareId}#ClientRequestToken",
    operationId: "DeleteWorkloadShare",
  },
  {
    method: "PATCH",
    path: "/workloads/{WorkloadId}/disassociateLenses",
    operationId: "DisassociateLenses",
  },
  {
    method: "PATCH",
    path: "/workloads/{WorkloadId}/disassociateProfiles",
    operationId: "DisassociateProfiles",
  },
  { method: "GET", path: "/lenses/{LensAlias}/export", operationId: "ExportLens" },
  {
    method: "GET",
    path: "/workloads/{WorkloadId}/lensReviews/{LensAlias}/answers/{QuestionId}",
    operationId: "GetAnswer",
  },
  {
    method: "PATCH",
    path: "/workloads/{WorkloadId}/lensReviews/{LensAlias}/answers/{QuestionId}",
    operationId: "UpdateAnswer",
  },
  { method: "GET", path: "/consolidatedReport#Format", operationId: "GetConsolidatedReport" },
  { method: "GET", path: "/lenses/{LensAlias}", operationId: "GetLens" },
  {
    method: "GET",
    path: "/workloads/{WorkloadId}/lensReviews/{LensAlias}",
    operationId: "GetLensReview",
  },
  {
    method: "PATCH",
    path: "/workloads/{WorkloadId}/lensReviews/{LensAlias}",
    operationId: "UpdateLensReview",
  },
  {
    method: "GET",
    path: "/workloads/{WorkloadId}/lensReviews/{LensAlias}/report",
    operationId: "GetLensReviewReport",
  },
  { method: "GET", path: "/lenses/{LensAlias}/versionDifference", operationId: "GetLensVersionDifference" },
  {
    method: "GET",
    path: "/workloads/{WorkloadId}/milestones/{MilestoneNumber}",
    operationId: "GetMilestone",
  },
  { method: "GET", path: "/profiles/{ProfileArn}", operationId: "GetProfile" },
  { method: "PATCH", path: "/profiles/{ProfileArn}", operationId: "UpdateProfile" },
  { method: "GET", path: "/profileTemplate", operationId: "GetProfileTemplate" },
  { method: "GET", path: "/workloads/{WorkloadId}", operationId: "GetWorkload" },
  { method: "PATCH", path: "/workloads/{WorkloadId}", operationId: "UpdateWorkload" },
  { method: "PUT", path: "/importLens", operationId: "ImportLens" },
  {
    method: "GET",
    path: "/workloads/{WorkloadId}/lensReviews/{LensAlias}/answers",
    operationId: "ListAnswers",
  },
  { method: "POST", path: "/workloads/{WorkloadId}/checks", operationId: "ListCheckDetails" },
  { method: "POST", path: "/workloads/{WorkloadId}/checkSummaries", operationId: "ListCheckSummaries" },
  {
    method: "GET",
    path: "/workloads/{WorkloadId}/lensReviews/{LensAlias}/improvements",
    operationId: "ListLensReviewImprovements",
  },
  { method: "GET", path: "/workloads/{WorkloadId}/lensReviews", operationId: "ListLensReviews" },
  { method: "GET", path: "/lenses", operationId: "ListLenses" },
  { method: "POST", path: "/workloads/{WorkloadId}/milestonesSummaries", operationId: "ListMilestones" },
  { method: "POST", path: "/notifications", operationId: "ListNotifications" },
  { method: "GET", path: "/profileNotifications/", operationId: "ListProfileNotifications" },
  { method: "GET", path: "/profileSummaries", operationId: "ListProfiles" },
  { method: "GET", path: "/shareInvitations", operationId: "ListShareInvitations" },
  { method: "GET", path: "/tags/{WorkloadArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{WorkloadArn}", operationId: "TagResource" },
  { method: "POST", path: "/workloadsSummaries", operationId: "ListWorkloads" },
  { method: "DELETE", path: "/tags/{WorkloadArn}#tagKeys", operationId: "UntagResource" },
  { method: "PATCH", path: "/global-settings", operationId: "UpdateGlobalSettings" },
  { method: "PATCH", path: "/shareInvitations/{ShareInvitationId}", operationId: "UpdateShareInvitation" },
  { method: "PATCH", path: "/workloads/{WorkloadId}/shares/{ShareId}", operationId: "UpdateWorkloadShare" },
  {
    method: "PUT",
    path: "/workloads/{WorkloadId}/lensReviews/{LensAlias}/upgrade",
    operationId: "UpgradeLensReview",
  },
  {
    method: "PUT",
    path: "/workloads/{WorkloadId}/profiles/{ProfileArn}/upgrade",
    operationId: "UpgradeProfileVersion",
  },
];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Arguments understood by one endpoint method. */
interface CallOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Pagination fields shared by every paginated request body. */
export interface PageBody {
  NextToken?: NextToken;
  MaxResults?: number;
}

/** Share listing filters shared by lens, profile and workload shares. */
export interface ShareListQuery {
  SharedWithPrefix?: string;
  NextToken?: NextToken;
  MaxResults?: number;
  Status?: ShareStatus;
}

/** Body of a workload creation request. */
export interface CreateWorkloadBody {
  WorkloadName: string;
  Description: string;
  Environment: WorkloadEnvironment;
  Lenses: LensAlias[];
  ClientRequestToken: ClientRequestToken;
  AccountIds?: AwsAccountId[];
  AwsRegions?: AwsRegion[];
  NonAwsRegions?: string[];
  PillarPriorities?: PillarId[];
  ArchitecturalDesign?: string;
  ReviewOwner?: string;
  IndustryType?: string;
  Industry?: string;
  Notes?: string;
  Tags?: TagsMap;
  DiscoveryConfig?: WorkloadDiscoveryConfig;
  Applications?: string[];
  ProfileArns?: ProfileArn[];
}

/** Body of a workload update request. */
export interface UpdateWorkloadBody {
  WorkloadName?: string;
  Description?: string;
  Environment?: WorkloadEnvironment;
  AccountIds?: AwsAccountId[];
  AwsRegions?: AwsRegion[];
  NonAwsRegions?: string[];
  PillarPriorities?: PillarId[];
  ArchitecturalDesign?: string;
  ReviewOwner?: string;
  IsReviewOwnerUpdateAcknowledged?: boolean;
  IndustryType?: string;
  Industry?: string;
  Notes?: string;
  ImprovementStatus?: WorkloadImprovementStatus;
  DiscoveryConfig?: WorkloadDiscoveryConfig;
  Applications?: string[];
}

/**
 * Client for the AWS Well-Architected Tool API.
 *
 * Every method is a thin typed wrapper over the shared transport and maps
 * one-to-one onto an entry of {@link SDK_ENDPOINTS}.
 */
export class WellArchitectedClient extends WellArchitectedTransport {
  /** Associates one or more lenses with a workload. */
  associateLenses(
    input: { WorkloadId: WorkloadId; LensAliases: LensAlias[] },
    o?: CallOptions
  ): Promise<void> {
    const { WorkloadId, ...body } = input;
    return this.request<void>("PATCH", "AssociateLenses", "/workloads/{WorkloadId}/associateLenses", {
      pathParams: { WorkloadId },
      body,
      ...o,
    });
  }

  /** Associates one or more profiles with a workload. */
  associateProfiles(
    input: { WorkloadId: WorkloadId; ProfileArns: ProfileArn[] },
    o?: CallOptions
  ): Promise<void> {
    const { WorkloadId, ...body } = input;
    return this.request<void>("PATCH", "AssociateProfiles", "/workloads/{WorkloadId}/associateProfiles", {
      pathParams: { WorkloadId },
      body,
      ...o,
    });
  }

  /** Creates a share for a lens. */
  createLensShare(
    input: { LensAlias: LensAlias; SharedWith: string; ClientRequestToken: ClientRequestToken },
    o?: CallOptions
  ): Promise<{ ShareId?: ShareId }> {
    const { LensAlias, ...body } = input;
    return this.request("POST", "CreateLensShare", "/lenses/{LensAlias}/shares", {
      pathParams: { LensAlias },
      body,
      ...o,
    });
  }

  /** Lists the lens shares associated with a lens. */
  listLensShares(
    input: ShareListQuery & { LensAlias: LensAlias },
    o?: CallOptions
  ): Promise<{ LensShareSummaries?: LensShareSummary[]; NextToken?: NextToken }> {
    const { LensAlias, ...query } = input;
    return this.request("GET", "ListLensShares", "/lenses/{LensAlias}/shares", {
      pathParams: { LensAlias },
      query,
      ...o,
    });
  }

  /** Publishes a new version of a lens. */
  createLensVersion(
    input: {
      LensAlias: LensAlias;
      LensVersion: string;
      ClientRequestToken: ClientRequestToken;
      IsMajorVersion?: boolean;
    },
    o?: CallOptions
  ): Promise<{ LensArn?: LensArn; LensVersion?: string }> {
    const { LensAlias, ...body } = input;
    return this.request("POST", "CreateLensVersion", "/lenses/{LensAlias}/versions", {
      pathParams: { LensAlias },
      body,
      ...o,
    });
  }

  /** Creates a milestone for an existing workload. */
  createMilestone(
    input: { WorkloadId: WorkloadId; MilestoneName: string; ClientRequestToken: ClientRequestToken },
    o?: CallOptions
  ): Promise<{ WorkloadId?: WorkloadId; MilestoneNumber?: MilestoneNumber }> {
    const { WorkloadId, ...body } = input;
    return this.request("POST", "CreateMilestone", "/workloads/{WorkloadId}/milestones", {
      pathParams: { WorkloadId },
      body,
      ...o,
    });
  }

  /** Creates a profile. */
  createProfile(
    input: {
      ProfileName: string;
      ProfileDescription: string;
      ProfileQuestions: ProfileQuestionUpdate[];
      ClientRequestToken: ClientRequestToken;
      Tags?: TagsMap;
    },
    o?: CallOptions
  ): Promise<{ ProfileArn?: ProfileArn; ProfileVersion?: string }> {
    return this.request("POST", "CreateProfile", "/profiles", { body: input, ...o });
  }

  /** Creates a share for a profile. */
  createProfileShare(
    input: { ProfileArn: ProfileArn; SharedWith: string; ClientRequestToken: ClientRequestToken },
    o?: CallOptions
  ): Promise<{ ShareId?: ShareId; ProfileArn?: ProfileArn }> {
    const { ProfileArn, ...body } = input;
    return this.request("POST", "CreateProfileShare", "/profiles/{ProfileArn}/shares", {
      pathParams: { ProfileArn },
      body,
      ...o,
    });
  }

  /** Lists the shares of a profile. */
  listProfileShares(
    input: ShareListQuery & { ProfileArn: ProfileArn },
    o?: CallOptions
  ): Promise<{ ProfileShareSummaries?: ProfileShareSummary[]; NextToken?: NextToken }> {
    const { ProfileArn, ...query } = input;
    return this.request("GET", "ListProfileShares", "/profiles/{ProfileArn}/shares", {
      pathParams: { ProfileArn },
      query,
      ...o,
    });
  }

  /** Creates a new workload. */
  createWorkload(
    input: CreateWorkloadBody,
    o?: CallOptions
  ): Promise<{ WorkloadId?: WorkloadId; WorkloadArn?: WorkloadArn }> {
    return this.request("POST", "CreateWorkload", "/workloads", { body: input, ...o });
  }

  /** Creates a share for a workload. */
  createWorkloadShare(
    input: {
      WorkloadId: WorkloadId;
      SharedWith: string;
      PermissionType: PermissionType;
      ClientRequestToken: ClientRequestToken;
    },
    o?: CallOptions
  ): Promise<{ WorkloadId?: WorkloadId; ShareId?: ShareId }> {
    const { WorkloadId, ...body } = input;
    return this.request("POST", "CreateWorkloadShare", "/workloads/{WorkloadId}/shares", {
      pathParams: { WorkloadId },
      body,
      ...o,
    });
  }

  /** Lists the workload shares associated with a workload. */
  listWorkloadShares(
    input: ShareListQuery & { WorkloadId: WorkloadId },
    o?: CallOptions
  ): Promise<{
    WorkloadId?: WorkloadId;
    WorkloadShareSummaries?: WorkloadShareSummary[];
    NextToken?: NextToken;
  }> {
    const { WorkloadId, ...query } = input;
    return this.request("GET", "ListWorkloadShares", "/workloads/{WorkloadId}/shares", {
      pathParams: { WorkloadId },
      query,
      ...o,
    });
  }

  /** Deletes an existing lens. */
  deleteLens(
    input: {
      LensAlias: LensAlias;
      ClientRequestToken: ClientRequestToken;
      LensStatus: LensStatusType;
    },
    o?: CallOptions
  ): Promise<void> {
    const { LensAlias, ...query } = input;
    return this.request<void>(
      "DELETE",
      "DeleteLens",
      "/lenses/{LensAlias}#ClientRequestToken&LensStatus",
      { pathParams: { LensAlias }, query, ...o }
    );
  }

  /** Deletes a lens share. */
  deleteLensShare(
    input: { ShareId: ShareId; LensAlias: LensAlias; ClientRequestToken: ClientRequestToken },
    o?: CallOptions
  ): Promise<void> {
    const { ShareId, LensAlias, ...query } = input;
    return this.request<void>(
      "DELETE",
      "DeleteLensShare",
      "/lenses/{LensAlias}/shares/{ShareId}#ClientRequestToken",
      { pathParams: { ShareId, LensAlias }, query, ...o }
    );
  }

  /** Deletes a profile. */
  deleteProfile(
    input: { ProfileArn: ProfileArn; ClientRequestToken: ClientRequestToken },
    o?: CallOptions
  ): Promise<void> {
    const { ProfileArn, ...query } = input;
    return this.request<void>("DELETE", "DeleteProfile", "/profiles/{ProfileArn}#ClientRequestToken", {
      pathParams: { ProfileArn },
      query,
      ...o,
    });
  }

  /** Deletes a profile share. */
  deleteProfileShare(
    input: { ShareId: ShareId; ProfileArn: ProfileArn; ClientRequestToken: ClientRequestToken },
    o?: CallOptions
  ): Promise<void> {
    const { ShareId, ProfileArn, ...query } = input;
    return this.request<void>(
      "DELETE",
      "DeleteProfileShare",
      "/profiles/{ProfileArn}/shares/{ShareId}#ClientRequestToken",
      { pathParams: { ShareId, ProfileArn }, query, ...o }
    );
  }

  /** Deletes an existing workload. */
  deleteWorkload(
    input: { WorkloadId: WorkloadId; ClientRequestToken: ClientRequestToken },
    o?: CallOptions
  ): Promise<void> {
    const { WorkloadId, ...query } = input;
    return this.request<void>("DELETE", "DeleteWorkload", "/workloads/{WorkloadId}#ClientRequestToken", {
      pathParams: { WorkloadId },
      query,
      ...o,
    });
  }

  /** Deletes a workload share. */
  deleteWorkloadShare(
    input: { ShareId: ShareId; WorkloadId: WorkloadId; ClientRequestToken: ClientRequestToken },
    o?: CallOptions
  ): Promise<void> {
    const { ShareId, WorkloadId, ...query } = input;
    return this.request<void>(
      "DELETE",
      "DeleteWorkloadShare",
      "/workloads/{WorkloadId}/shares/{ShareId}#ClientRequestToken",
      { pathParams: { ShareId, WorkloadId }, query, ...o }
    );
  }

  /** Disassociates lenses from a workload. */
  disassociateLenses(
    input: { WorkloadId: WorkloadId; LensAliases: LensAlias[] },
    o?: CallOptions
  ): Promise<void> {
    const { WorkloadId, ...body } = input;
    return this.request<void>(
      "PATCH",
      "DisassociateLenses",
      "/workloads/{WorkloadId}/disassociateLenses",
      { pathParams: { WorkloadId }, body, ...o }
    );
  }

  /** Disassociates profiles from a workload. */
  disassociateProfiles(
    input: { WorkloadId: WorkloadId; ProfileArns: ProfileArn[] },
    o?: CallOptions
  ): Promise<void> {
    const { WorkloadId, ...body } = input;
    return this.request<void>(
      "PATCH",
      "DisassociateProfiles",
      "/workloads/{WorkloadId}/disassociateProfiles",
      { pathParams: { WorkloadId }, body, ...o }
    );
  }

  /** Exports a lens as JSON. */
  exportLens(
    input: { LensAlias: LensAlias; LensVersion?: string },
    o?: CallOptions
  ): Promise<{ LensJSON?: string }> {
    const { LensAlias, ...query } = input;
    return this.request("GET", "ExportLens", "/lenses/{LensAlias}/export", {
      pathParams: { LensAlias },
      query,
      ...o,
    });
  }

  /** Gets the answer to a specific question in a workload review. */
  getAnswer(
    input: {
      WorkloadId: WorkloadId;
      LensAlias: LensAlias;
      QuestionId: QuestionId;
      MilestoneNumber?: MilestoneNumber;
    },
    o?: CallOptions
  ): Promise<{
    WorkloadId?: WorkloadId;
    MilestoneNumber?: MilestoneNumber;
    LensAlias?: LensAlias;
    LensArn?: LensArn;
    Answer?: Answer;
  }> {
    const { WorkloadId, LensAlias, QuestionId, ...query } = input;
    return this.request(
      "GET",
      "GetAnswer",
      "/workloads/{WorkloadId}/lensReviews/{LensAlias}/answers/{QuestionId}",
      { pathParams: { WorkloadId, LensAlias, QuestionId }, query, ...o }
    );
  }

  /** Updates the answer to a specific question in a workload review. */
  updateAnswer(
    input: {
      WorkloadId: WorkloadId;
      LensAlias: LensAlias;
      QuestionId: QuestionId;
      SelectedChoices?: ChoiceId[];
      ChoiceUpdates?: Record<string, ChoiceUpdate>;
      Notes?: string;
      IsApplicable?: boolean;
      Reason?: AnswerReason;
    },
    o?: CallOptions
  ): Promise<{
    WorkloadId?: WorkloadId;
    LensAlias?: LensAlias;
    LensArn?: LensArn;
    Answer?: Answer;
  }> {
    const { WorkloadId, LensAlias, QuestionId, ...body } = input;
    return this.request(
      "PATCH",
      "UpdateAnswer",
      "/workloads/{WorkloadId}/lensReviews/{LensAlias}/answers/{QuestionId}",
      { pathParams: { WorkloadId, LensAlias, QuestionId }, body, ...o }
    );
  }

  /** Gets a consolidated report of your workloads. */
  getConsolidatedReport(
    input: {
      Format: ReportFormat;
      IncludeSharedResources?: boolean;
      NextToken?: NextToken;
      MaxResults?: number;
    },
    o?: CallOptions
  ): Promise<{
    Metrics?: ConsolidatedReportMetric[];
    NextToken?: NextToken;
    Base64String?: string;
  }> {
    return this.request("GET", "GetConsolidatedReport", "/consolidatedReport#Format", {
      query: input,
      ...o,
    });
  }

  /** Gets an existing lens. */
  getLens(input: { LensAlias: LensAlias; LensVersion?: string }, o?: CallOptions): Promise<{ Lens?: Lens }> {
    const { LensAlias, ...query } = input;
    return this.request("GET", "GetLens", "/lenses/{LensAlias}", {
      pathParams: { LensAlias },
      query,
      ...o,
    });
  }

  /** Gets a lens review. */
  getLensReview(
    input: { WorkloadId: WorkloadId; LensAlias: LensAlias; MilestoneNumber?: MilestoneNumber },
    o?: CallOptions
  ): Promise<{
    WorkloadId?: WorkloadId;
    MilestoneNumber?: MilestoneNumber;
    LensReview?: LensReview;
  }> {
    const { WorkloadId, LensAlias, ...query } = input;
    return this.request("GET", "GetLensReview", "/workloads/{WorkloadId}/lensReviews/{LensAlias}", {
      pathParams: { WorkloadId, LensAlias },
      query,
      ...o,
    });
  }

  /** Updates a lens review for a particular workload. */
  updateLensReview(
    input: {
      WorkloadId: WorkloadId;
      LensAlias: LensAlias;
      LensNotes?: string;
      PillarNotes?: Record<string, string>;
    },
    o?: CallOptions
  ): Promise<{ WorkloadId?: WorkloadId; LensReview?: LensReview }> {
    const { WorkloadId, LensAlias, ...body } = input;
    return this.request(
      "PATCH",
      "UpdateLensReview",
      "/workloads/{WorkloadId}/lensReviews/{LensAlias}",
      { pathParams: { WorkloadId, LensAlias }, body, ...o }
    );
  }

  /** Gets a lens review report. */
  getLensReviewReport(
    input: { WorkloadId: WorkloadId; LensAlias: LensAlias; MilestoneNumber?: MilestoneNumber },
    o?: CallOptions
  ): Promise<{
    WorkloadId?: WorkloadId;
    MilestoneNumber?: MilestoneNumber;
    LensReviewReport?: LensReviewReport;
  }> {
    const { WorkloadId, LensAlias, ...query } = input;
    return this.request(
      "GET",
      "GetLensReviewReport",
      "/workloads/{WorkloadId}/lensReviews/{LensAlias}/report",
      { pathParams: { WorkloadId, LensAlias }, query, ...o }
    );
  }

  /** Gets the differences between two versions of a lens. */
  getLensVersionDifference(
    input: { LensAlias: LensAlias; BaseLensVersion?: string; TargetLensVersion?: string },
    o?: CallOptions
  ): Promise<{
    LensAlias?: LensAlias;
    LensArn?: LensArn;
    BaseLensVersion?: string;
    TargetLensVersion?: string;
    LatestLensVersion?: string;
    VersionDifferences?: VersionDifferences;
  }> {
    const { LensAlias, ...query } = input;
    return this.request("GET", "GetLensVersionDifference", "/lenses/{LensAlias}/versionDifference", {
      pathParams: { LensAlias },
      query,
      ...o,
    });
  }

  /** Gets a milestone for an existing workload. */
  getMilestone(
    input: { WorkloadId: WorkloadId; MilestoneNumber: MilestoneNumber },
    o?: CallOptions
  ): Promise<{ WorkloadId?: WorkloadId; Milestone?: Milestone }> {
    return this.request(
      "GET",
      "GetMilestone",
      "/workloads/{WorkloadId}/milestones/{MilestoneNumber}",
      { pathParams: { ...input }, ...o }
    );
  }

  /** Gets profile information. */
  getProfile(
    input: { ProfileArn: ProfileArn; ProfileVersion?: string },
    o?: CallOptions
  ): Promise<{ Profile?: Profile }> {
    const { ProfileArn, ...query } = input;
    return this.request("GET", "GetProfile", "/profiles/{ProfileArn}", {
      pathParams: { ProfileArn },
      query,
      ...o,
    });
  }

  /** Updates a profile. */
  updateProfile(
    input: { ProfileArn: ProfileArn; ProfileDescription?: string; ProfileQuestions?: ProfileQuestionUpdate[] },
    o?: CallOptions
  ): Promise<{ Profile?: Profile }> {
    const { ProfileArn, ...body } = input;
    return this.request("PATCH", "UpdateProfile", "/profiles/{ProfileArn}", {
      pathParams: { ProfileArn },
      body,
      ...o,
    });
  }

  /** Gets the profile template. */
  getProfileTemplate(o?: CallOptions): Promise<{ ProfileTemplate?: ProfileTemplate }> {
    return this.request("GET", "GetProfileTemplate", "/profileTemplate", { ...o });
  }

  /** Gets an existing workload. */
  getWorkload(input: { WorkloadId: WorkloadId }, o?: CallOptions): Promise<{ Workload?: Workload }> {
    return this.request("GET", "GetWorkload", "/workloads/{WorkloadId}", {
      pathParams: { ...input },
      ...o,
    });
  }

  /** Updates an existing workload. */
  updateWorkload(
    input: UpdateWorkloadBody & { WorkloadId: WorkloadId },
    o?: CallOptions
  ): Promise<{ Workload?: Workload }> {
    const { WorkloadId, ...body } = input;
    return this.request("PATCH", "UpdateWorkload", "/workloads/{WorkloadId}", {
      pathParams: { WorkloadId },
      body,
      ...o,
    });
  }

  /** Imports a new custom lens or updates an existing one. */
  importLens(
    input: {
      JSONString: string;
      ClientRequestToken: ClientRequestToken;
      LensAlias?: LensAlias;
      Tags?: TagsMap;
    },
    o?: CallOptions
  ): Promise<{ LensArn?: LensArn; Status?: ImportLensStatus }> {
    return this.request("PUT", "ImportLens", "/importLens", { body: input, ...o });
  }

  /** Lists the answers for a particular workload and lens. */
  listAnswers(
    input: {
      WorkloadId: WorkloadId;
      LensAlias: LensAlias;
      PillarId?: PillarId;
      MilestoneNumber?: MilestoneNumber;
      NextToken?: NextToken;
      MaxResults?: number;
      QuestionPriority?: QuestionPriority;
    },
    o?: CallOptions
  ): Promise<{
    WorkloadId?: WorkloadId;
    MilestoneNumber?: MilestoneNumber;
    LensAlias?: LensAlias;
    LensArn?: LensArn;
    AnswerSummaries?: AnswerSummary[];
    NextToken?: NextToken;
  }> {
    const { WorkloadId, LensAlias, ...query } = input;
    return this.request(
      "GET",
      "ListAnswers",
      "/workloads/{WorkloadId}/lensReviews/{LensAlias}/answers",
      { pathParams: { WorkloadId, LensAlias }, query, ...o }
    );
  }

  /** Lists Trusted Advisor check details by account related to the workload. */
  listCheckDetails(
    input: {
      WorkloadId: WorkloadId;
      LensArn: LensArn;
      PillarId: PillarId;
      QuestionId: QuestionId;
      ChoiceId: ChoiceId;
      NextToken?: NextToken;
      MaxResults?: number;
      pageMaxResults?: string;
      pageNextToken?: string;
    },
    o?: CallOptions
  ): Promise<{ CheckDetails?: CheckDetail[]; NextToken?: NextToken }> {
    const { WorkloadId, pageMaxResults, pageNextToken, ...body } = input;
    return this.request("POST", "ListCheckDetails", "/workloads/{WorkloadId}/checks", {
      pathParams: { WorkloadId },
      query: { MaxResults: pageMaxResults, NextToken: pageNextToken },
      body,
      ...o,
    });
  }

  /** Lists Trusted Advisor checks summarized for all accounts related to the workload. */
  listCheckSummaries(
    input: {
      WorkloadId: WorkloadId;
      LensArn: LensArn;
      PillarId: PillarId;
      QuestionId: QuestionId;
      ChoiceId: ChoiceId;
      NextToken?: NextToken;
      MaxResults?: number;
      pageMaxResults?: string;
      pageNextToken?: string;
    },
    o?: CallOptions
  ): Promise<{ CheckSummaries?: CheckSummary[]; NextToken?: NextToken }> {
    const { WorkloadId, pageMaxResults, pageNextToken, ...body } = input;
    return this.request("POST", "ListCheckSummaries", "/workloads/{WorkloadId}/checkSummaries", {
      pathParams: { WorkloadId },
      query: { MaxResults: pageMaxResults, NextToken: pageNextToken },
      body,
      ...o,
    });
  }

  /** Lists the improvements for a lens review. */
  listLensReviewImprovements(
    input: {
      WorkloadId: WorkloadId;
      LensAlias: LensAlias;
      PillarId?: PillarId;
      MilestoneNumber?: MilestoneNumber;
      NextToken?: NextToken;
      MaxResults?: number;
      QuestionPriority?: QuestionPriority;
    },
    o?: CallOptions
  ): Promise<{
    WorkloadId?: WorkloadId;
    MilestoneNumber?: MilestoneNumber;
    LensAlias?: LensAlias;
    LensArn?: LensArn;
    ImprovementSummaries?: ImprovementSummary[];
    NextToken?: NextToken;
  }> {
    const { WorkloadId, LensAlias, ...query } = input;
    return this.request(
      "GET",
      "ListLensReviewImprovements",
      "/workloads/{WorkloadId}/lensReviews/{LensAlias}/improvements",
      { pathParams: { WorkloadId, LensAlias }, query, ...o }
    );
  }

  /** Lists the lens reviews for a particular workload. */
  listLensReviews(
    input: { WorkloadId: WorkloadId; MilestoneNumber?: MilestoneNumber; NextToken?: NextToken; MaxResults?: number },
    o?: CallOptions
  ): Promise<{
    WorkloadId?: WorkloadId;
    MilestoneNumber?: MilestoneNumber;
    LensReviewSummaries?: LensReviewSummary[];
    NextToken?: NextToken;
  }> {
    const { WorkloadId, ...query } = input;
    return this.request("GET", "ListLensReviews", "/workloads/{WorkloadId}/lensReviews", {
      pathParams: { WorkloadId },
      query,
      ...o,
    });
  }

  /** Lists the available lenses. */
  listLenses(
    input: {
      NextToken?: NextToken;
      MaxResults?: number;
      LensType?: LensType;
      LensStatus?: LensStatusType;
      LensName?: string;
    } = {},
    o?: CallOptions
  ): Promise<{ LensSummaries?: LensSummary[]; NextToken?: NextToken }> {
    return this.request("GET", "ListLenses", "/lenses", { query: input, ...o });
  }

  /** Lists all milestones for an existing workload. */
  listMilestones(
    input: { WorkloadId: WorkloadId } & PageBody,
    o?: CallOptions
  ): Promise<{ WorkloadId?: WorkloadId; MilestoneSummaries?: MilestoneSummary[]; NextToken?: NextToken }> {
    const { WorkloadId, ...body } = input;
    return this.request("POST", "ListMilestones", "/workloads/{WorkloadId}/milestonesSummaries", {
      pathParams: { WorkloadId },
      query: { MaxResults: input.MaxResults, NextToken: input.NextToken },
      body,
      ...o,
    });
  }

  /** Lists the lens notifications. */
  listNotifications(
    input: PageBody & { WorkloadId?: WorkloadId } = {},
    o?: CallOptions
  ): Promise<{ NotificationSummaries?: NotificationSummary[]; NextToken?: NextToken }> {
    const { MaxResults, NextToken, ...body } = input;
    return this.request("POST", "ListNotifications", "/notifications", {
      query: { MaxResults, NextToken },
      body,
      ...o,
    });
  }

  /** Lists profile notifications. */
  listProfileNotifications(
    input: { WorkloadId?: WorkloadId; NextToken?: NextToken; MaxResults?: number } = {},
    o?: CallOptions
  ): Promise<{ NotificationSummaries?: ProfileNotificationSummary[]; NextToken?: NextToken }> {
    return this.request("GET", "ListProfileNotifications", "/profileNotifications/", {
      query: input,
      ...o,
    });
  }

  /** Lists profiles. */
  listProfiles(
    input: {
      ProfileNamePrefix?: string;
      ProfileOwnerType?: ProfileOwnerType;
      NextToken?: NextToken;
      MaxResults?: number;
    } = {},
    o?: CallOptions
  ): Promise<{ ProfileSummaries?: ProfileSummary[]; NextToken?: NextToken }> {
    return this.request("GET", "ListProfiles", "/profileSummaries", { query: input, ...o });
  }

  /** Lists the workload invitations. */
  listShareInvitations(
    input: {
      WorkloadNamePrefix?: string;
      LensNamePrefix?: string;
      ShareResourceType?: ShareResourceType;
      NextToken?: NextToken;
      MaxResults?: number;
      ProfileNamePrefix?: string;
    } = {},
    o?: CallOptions
  ): Promise<{ ShareInvitationSummaries?: ShareInvitationSummary[]; NextToken?: NextToken }> {
    return this.request("GET", "ListShareInvitations", "/shareInvitations", {
      query: input,
      ...o,
    });
  }

  /** Lists the tags for a resource. */
  listTagsForResource(
    input: { WorkloadArn: WorkloadArn },
    o?: CallOptions
  ): Promise<{ Tags?: TagsMap }> {
    return this.request("GET", "ListTagsForResource", "/tags/{WorkloadArn}", {
      pathParams: { ...input },
      ...o,
    });
  }

  /** Adds one or more tags to the specified resource. */
  tagResource(input: { WorkloadArn: WorkloadArn; Tags: TagsMap }, o?: CallOptions): Promise<JsonObject> {
    const { WorkloadArn, ...body } = input;
    return this.request<JsonObject>("POST", "TagResource", "/tags/{WorkloadArn}", {
      pathParams: { WorkloadArn },
      body,
      ...o,
    });
  }

  /** Paginated list of workloads. */
  listWorkloads(
    input: { WorkloadNamePrefix?: string } & PageBody = {},
    o?: CallOptions
  ): Promise<{ WorkloadSummaries?: WorkloadSummary[]; NextToken?: NextToken }> {
    const { MaxResults, NextToken, ...body } = input;
    return this.request("POST", "ListWorkloads", "/workloadsSummaries", {
      query: { MaxResults, NextToken },
      body,
      ...o,
    });
  }

  /** Deletes specified tags from a resource. */
  untagResource(
    input: { WorkloadArn: WorkloadArn; tagKeys: TagKey[] },
    o?: CallOptions
  ): Promise<JsonObject> {
    const { WorkloadArn, ...query } = input;
    return this.request<JsonObject>("DELETE", "UntagResource", "/tags/{WorkloadArn}#tagKeys", {
      pathParams: { WorkloadArn },
      query,
      ...o,
    });
  }

  /** Updates the global settings of the account. */
  updateGlobalSettings(
    input: {
      OrganizationSharingStatus?: OrganizationSharingStatus;
      DiscoveryIntegrationStatus?: DiscoveryIntegrationStatus;
    } = {},
    o?: CallOptions
  ): Promise<void> {
    return this.request<void>("PATCH", "UpdateGlobalSettings", "/global-settings", {
      body: input,
      ...o,
    });
  }

  /** Updates a workload, lens or profile share invitation. */
  updateShareInvitation(
    input: { ShareInvitationId: ShareInvitationId; ShareInvitationAction: ShareInvitationAction },
    o?: CallOptions
  ): Promise<{ ShareInvitation?: ShareInvitation }> {
    const { ShareInvitationId, ...body } = input;
    return this.request("PATCH", "UpdateShareInvitation", "/shareInvitations/{ShareInvitationId}", {
      pathParams: { ShareInvitationId },
      body,
      ...o,
    });
  }

  /** Updates a workload share. */
  updateWorkloadShare(
    input: { WorkloadId: WorkloadId; ShareId: ShareId; PermissionType: PermissionType },
    o?: CallOptions
  ): Promise<{ WorkloadId?: WorkloadId; WorkloadShare?: WorkloadShare }> {
    const { WorkloadId, ShareId, ...body } = input;
    return this.request("PATCH", "UpdateWorkloadShare", "/workloads/{WorkloadId}/shares/{ShareId}", {
      pathParams: { WorkloadId, ShareId },
      body,
      ...o,
    });
  }

  /** Upgrades a lens review for a particular workload. */
  upgradeLensReview(
    input: { WorkloadId: WorkloadId; LensAlias: LensAlias; MilestoneName: string; ClientRequestToken?: ClientRequestToken },
    o?: CallOptions
  ): Promise<void> {
    const { WorkloadId, LensAlias, ...body } = input;
    return this.request<void>(
      "PUT",
      "UpgradeLensReview",
      "/workloads/{WorkloadId}/lensReviews/{LensAlias}/upgrade",
      { pathParams: { WorkloadId, LensAlias }, body, ...o }
    );
  }

  /** Upgrades a profile attached to a workload. */
  upgradeProfileVersion(
    input: {
      WorkloadId: WorkloadId;
      ProfileArn: ProfileArn;
      MilestoneName?: string;
      ClientRequestToken?: ClientRequestToken;
    },
    o?: CallOptions
  ): Promise<void> {
    const { WorkloadId, ProfileArn, ...body } = input;
    return this.request<void>("PUT", "UpgradeProfileVersion", "/workloads/{WorkloadId}/profiles/{ProfileArn}/upgrade", {
      pathParams: { WorkloadId, ProfileArn },
      body,
      ...o,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: WellArchitectedClientConfig = {}): WellArchitectedClient {
  return new WellArchitectedClient(config);
}
