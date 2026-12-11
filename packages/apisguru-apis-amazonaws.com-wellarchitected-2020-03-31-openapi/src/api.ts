/**
 * The typed method surface of the SDK client.
 *
 * Declarations only: they are erased at build time, while the runtime methods
 * are installed from the operation table when a client is constructed.
 */
import type { MethodInput, MethodOptions } from "./client";

/** Loose JSON response shape; every field is itself a JSON object. */
export type ApiResult = Record<string, Record<string, unknown>>;

/** Signature shared by every generated endpoint method. */
export type Fn = <T = ApiResult>(input?: MethodInput, options?: MethodOptions) => Promise<T>;

/** One property per OpenAPI operation, named after its operationId. */
export interface WellArchitectedApi {
  associateLenses: Fn;
  associateProfiles: Fn;
  createLensShare: Fn;
  listLensShares: Fn;
  createLensVersion: Fn;
  createMilestone: Fn;
  createProfile: Fn;
  createProfileShare: Fn;
  listProfileShares: Fn;
  createWorkload: (input?: MethodInput, options?: MethodOptions) => Promise<{ WorkloadId?: string; WorkloadArn?: string }>;
  createWorkloadShare: Fn;
  listWorkloadShares: Fn;
  deleteLens: Fn;
  deleteLensShare: Fn;
  deleteProfile: Fn;
  deleteProfileShare: Fn;
  deleteWorkload: Fn;
  deleteWorkloadShare: Fn;
  disassociateLenses: Fn;
  disassociateProfiles: Fn;
  exportLens: Fn;
  getAnswer: (input?: MethodInput, options?: MethodOptions) => Promise<{ Answer?: { QuestionId?: string; Risk?: string } }>;
  updateAnswer: Fn;
  getConsolidatedReport: Fn;
  getLens: Fn;
  getLensReview: Fn;
  updateLensReview: Fn;
  getLensReviewReport: Fn;
  getLensVersionDifference: Fn;
  getMilestone: Fn;
  getProfile: Fn;
  updateProfile: Fn;
  getProfileTemplate: Fn;
  getWorkload: (input?: MethodInput, options?: MethodOptions) => Promise<{ Workload?: { WorkloadId?: string; WorkloadName?: string } }>;
  updateWorkload: Fn;
  importLens: Fn;
  listAnswers: Fn;
  listCheckDetails: Fn;
  listCheckSummaries: Fn;
  listLensReviewImprovements: Fn;
  listLensReviews: Fn;
  listLenses: Fn;
  listMilestones: Fn;
  listNotifications: Fn;
  listProfileNotifications: Fn;
  listProfiles: Fn;
  listShareInvitations: Fn;
  listTagsForResource: Fn;
  tagResource: Fn;
  listWorkloads: (input?: MethodInput, options?: MethodOptions) => Promise<{ WorkloadSummaries?: unknown[]; NextToken?: string }>;
  untagResource: Fn;
  updateGlobalSettings: Fn;
  updateShareInvitation: (input?: MethodInput, options?: MethodOptions) => Promise<{ ShareInvitation?: { WorkloadId?: string } }>;
  updateWorkloadShare: Fn;
  upgradeLensReview: Fn;
  upgradeProfileVersion: Fn;
}
