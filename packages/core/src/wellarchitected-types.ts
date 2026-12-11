/**
 * Public data shapes of the AWS Well-Architected Tool API.
 *
 * These declarations are the shared vocabulary of the generated SDK client and
 * the semantic MCP server, so they live in `@factory/core` and are re-used by
 * every Well-Architected package instead of being duplicated per package.
 * Everything here is type-only: the declarations are erased at build time so
 * they cost nothing in the shipped bundle.
 */
import type { JsonObject } from "./table-transport";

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
