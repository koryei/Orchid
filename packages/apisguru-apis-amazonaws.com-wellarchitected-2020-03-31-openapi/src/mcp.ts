/**
 * Semantic MCP server for the AWS Well-Architected Tool API (2020-03-31).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import {
  WellArchitectedClient,
  type JsonObject,
  type LensAlias,
  type ProfileArn,
  type QuestionId,
  type WorkloadId,
} from "./client";

const workloadIdSchema = z
  .string()
  .regex(/^[0-9a-f]{32}$/)
  .describe("32 character hexadecimal workload ID assigned by the service.");

const workloadArnSchema = z
  .string()
  .min(1)
  .describe("ARN of a workload, lens or profile, e.g. arn:aws:wellarchitected:us-east-1:123456789012:workload/abc.");

const lensAliasSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("Alias or ARN of a lens, e.g. serverless or arn:aws:wellarchitected:us-east-1::lens/serverless.");

const lensArnSchema = z.string().min(1).describe("ARN of a lens.");

const profileArnSchema = z
  .string()
  .max(2084)
  .regex(/^arn:aws[-a-z]*:wellarchitected:[a-z]{2}(-gov)?-[a-z]+-\d:\d{12}:profile\/[a-z0-9]+$/)
  .describe("ARN of a profile, e.g. arn:aws:wellarchitected:us-east-1:123456789012:profile/abc123.");

const questionIdSchema = z.string().min(1).max(128).describe("ID of a Well-Architected question.");
const choiceIdSchema = z.string().min(1).max(64).describe("ID of a question choice.");
const pillarIdSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("ID of a pillar, for example security or reliability.");

const shareIdSchema = z
  .string()
  .regex(/^[0-9a-f]{32}$/)
  .describe("32 character hexadecimal ID of a share.");

const shareInvitationIdSchema = z
  .string()
  .regex(/^[0-9a-f]{32}$/)
  .describe("32 character hexadecimal ID of a share invitation.");

const milestoneNumberSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Milestone number; a workload holds at most 100 milestones.");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Idempotency token; retries with the same token return the original result.");

const nextTokenSchema = z
  .string()
  .describe("Opaque pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .describe("Maximum number of results to return in the response.");

const tagsSchema = z.record(z.string(), z.string()).describe("Map of tag key to tag value.");

const shareStatusSchema = z
  .enum(["ACCEPTED", "REJECTED", "PENDING", "REVOKED", "EXPIRED", "ASSOCIATING", "ASSOCIATED", "FAILED"])
  .describe("Status of the share request.");

const riskSchema = z
  .enum(["UNANSWERED", "HIGH", "MEDIUM", "NONE", "NOT_APPLICABLE"])
  .describe("Risk rating of a question, pillar or workload.");

const answerReasonSchema = z
  .enum(["OUT_OF_SCOPE", "BUSINESS_PRIORITIES", "ARCHITECTURE_CONSTRAINTS", "OTHER", "NONE"])
  .describe("Reason a question or choice is not applicable.");

const choiceStatusSchema = z
  .enum(["SELECTED", "NOT_APPLICABLE", "UNSELECTED"])
  .describe("Status of a choice in an answer.");

const permissionTypeSchema = z
  .enum(["READONLY", "CONTRIBUTOR"])
  .describe("Permission granted on a share request.");

const profileQuestionUpdateSchema = z.object({
  QuestionId: questionIdSchema.optional(),
  SelectedChoiceIds: z.array(choiceIdSchema).optional().describe("The selected choices."),
});

const discoveryConfigSchema = z
  .object({
    TrustedAdvisorIntegrationStatus: z.enum(["ENABLED", "DISABLED"]).optional(),
    WorkloadResourceDefinition: z.enum(["WORKLOAD_METADATA", "APP_REGISTRY"]).array().optional(),
  })
  .describe("Discovery configuration associated to the workload.");

const pageBodySchema = {
  NextToken: nextTokenSchema.optional(),
  MaxResults: maxResultsSchema.optional(),
};

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: WellArchitectedClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: WellArchitectedClient) => Promise<unknown>;
}

let sharedClient: WellArchitectedClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): WellArchitectedClient {
  if (sharedClient === null) {
    sharedClient = new WellArchitectedClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: WellArchitectedClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateLenses",
    description: "Associates one or more lenses with a workload, up to 10 lenses per call.",
    method: "PATCH",
    path: "/workloads/{WorkloadId}/associateLenses",
    inputSchema: z.object({
      WorkloadId: workloadIdSchema,
      LensAliases: z.array(lensAliasSchema).min(1).describe("Lens aliases to associate."),
    }),
    handler: (input, client) => client.associateLenses(input),
  }),
  defineTool({
    name: "AssociateProfiles",
    description: "Associates one or more profiles with a workload.",
    method: "PATCH",
    path: "/workloads/{WorkloadId}/associateProfiles",
    inputSchema: z.object({
      WorkloadId: workloadIdSchema,
      ProfileArns: z.array(profileArnSchema).min(1).describe("Profile ARNs to associate."),
    }),
    handler: (input, client) => client.associateProfiles(input),
  }),
  defineTool({
    name: "CreateLensShare",
    description: "Creates a share for a custom lens with an account, role, organization or OU.",
    method: "POST",
    path: "/lenses/{LensAlias}/shares",
    inputSchema: z.object({
      LensAlias: lensAliasSchema,
      SharedWith: z.string().min(12).max(2048).describe("Account, IAM role, organization or OU to share with."),
      ClientRequestToken: clientTokenSchema,
    }),
    handler: (input, client) => client.createLensShare(input),
  }),
  defineTool({
    name: "ListLensShares",
    description: "Lists the lens shares associated with a lens.",
    method: "GET",
    path: "/lenses/{LensAlias}/shares",
    inputSchema: z.object({
      LensAlias: lensAliasSchema,
      SharedWithPrefix: z.string().max(100).optional().describe("Filter by the entity the lens is shared with."),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      Status: shareStatusSchema.optional(),
    }),
    handler: (input, client) => client.listLensShares(input),
  }),
  defineTool({
    name: "CreateLensVersion",
    description: "Publishes a new version of an imported lens.",
    method: "POST",
    path: "/lenses/{LensAlias}/versions",
    inputSchema: z.object({
      LensAlias: lensAliasSchema,
      LensVersion: z.string().min(1).max(32).describe("Version of the lens being created."),
      ClientRequestToken: clientTokenSchema,
      IsMajorVersion: z.boolean().optional().describe("Set to true to publish a new major version."),
    }),
    handler: (input, client) => client.createLensVersion(input),
  }),
  defineTool({
    name: "CreateMilestone",
    description: "Creates a milestone for an existing workload.",
    method: "POST",
    path: "/workloads/{WorkloadId}/milestones",
    inputSchema: z.object({
      WorkloadId: workloadIdSchema,
      MilestoneName: z.string().min(3).max(100).describe("Unique milestone name within the workload."),
      ClientRequestToken: clientTokenSchema,
    }),
    handler: (input, client) => client.createMilestone(input),
  }),
  defineTool({
    name: "CreateProfile",
    description: "Creates a reusable profile of Well-Architected questions and choices.",
    method: "POST",
    path: "/profiles",
    inputSchema: z.object({
      ProfileName: z.string().min(3).max(100).describe("Name of the profile."),
      ProfileDescription: z.string().min(3).max(100).describe("Description of the profile."),
      ProfileQuestions: z.array(profileQuestionUpdateSchema).describe("Questions selected for the profile."),
      ClientRequestToken: clientTokenSchema,
      Tags: tagsSchema.optional(),
    }),
    handler: (input, client) => client.createProfile(input),
  }),
  defineTool({
    name: "CreateProfileShare",
    description: "Creates a share for a profile with an account, role, organization or OU.",
    method: "POST",
    path: "/profiles/{ProfileArn}/shares",
    inputSchema: z.object({
      ProfileArn: profileArnSchema,
      SharedWith: z.string().min(12).max(2048).describe("Account, IAM role, organization or OU to share with."),
      ClientRequestToken: clientTokenSchema,
    }),
    handler: (input, client) => client.createProfileShare(input),
  }),
  defineTool({
    name: "ListProfileShares",
    description: "Lists the shares of a profile.",
    method: "GET",
    path: "/profiles/{ProfileArn}/shares",
    inputSchema: z.object({
      ProfileArn: profileArnSchema,
      SharedWithPrefix: z.string().max(100).optional().describe("Filter by the entity the profile is shared with."),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      Status: shareStatusSchema.optional(),
    }),
    handler: (input, client) => client.listProfileShares(input),
  }),
  defineTool({
    name: "CreateWorkload",
    description: "Creates a new workload that groups the resources under architectural review.",
    method: "POST",
    path: "/workloads",
    inputSchema: z.object({
      WorkloadName: z.string().min(3).max(100).describe("Unique workload name within the account and region."),
      Description: z.string().min(3).max(250).describe("Description of the workload."),
      Environment: z.enum(["PRODUCTION", "PREPRODUCTION"]).describe("Environment of the workload."),
      Lenses: z.array(lensAliasSchema).describe("Lenses applied to the workload."),
      ClientRequestToken: clientTokenSchema,
      AccountIds: z.array(z.string().regex(/^\d{12}$/)).max(100).optional(),
      AwsRegions: z.array(z.string().max(100)).max(50).optional(),
      NonAwsRegions: z.array(z.string().min(3).max(25)).max(5).optional(),
      PillarPriorities: z.array(pillarIdSchema).optional(),
      ArchitecturalDesign: z.string().max(2048).optional(),
      ReviewOwner: z.string().min(3).max(255).optional(),
      IndustryType: z.string().max(100).optional(),
      Industry: z.string().max(100).optional(),
      Notes: z.string().max(2084).optional(),
      Tags: tagsSchema.optional(),
      DiscoveryConfig: discoveryConfigSchema.optional(),
      Applications: z.array(z.string()).max(1).optional(),
      ProfileArns: z.array(profileArnSchema).max(1).optional(),
    }),
    handler: (input, client) => client.createWorkload(input),
  }),
  defineTool({
    name: "CreateWorkloadShare",
    description: "Creates a share for a workload with another account, role, organization or OU.",
    method: "POST",
    path: "/workloads/{WorkloadId}/shares",
    inputSchema: z.object({
      WorkloadId: workloadIdSchema,
      SharedWith: z.string().min(12).max(2048).describe("Account, IAM role, organization or OU to share with."),
      PermissionType: permissionTypeSchema,
      ClientRequestToken: clientTokenSchema,
    }),
    handler: (input, client) => client.createWorkloadShare(input),
  }),
  defineTool({
    name: "ListWorkloadShares",
    description: "Lists the workload shares associated with a workload.",
    method: "GET",
    path: "/workloads/{WorkloadId}/shares",
    inputSchema: z.object({
      WorkloadId: workloadIdSchema,
      SharedWithPrefix: z.string().max(100).optional().describe("Filter by the entity the workload is shared with."),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      Status: shareStatusSchema.optional(),
    }),
    handler: (input, client) => client.listWorkloadShares(input),
  }),
  defineTool({
    name: "DeleteLens",
    description: "Deletes an existing custom lens. Only the owner of a lens can delete it.",
    method: "DELETE",
    path: "/lenses/{LensAlias}#ClientRequestToken&LensStatus",
    inputSchema: z.object({
      LensAlias: lensAliasSchema,
      ClientRequestToken: clientTokenSchema,
      LensStatus: z.enum(["ALL", "DRAFT", "PUBLISHED"]).describe("Status of the lens to delete."),
    }),
    handler: (input, client) => client.deleteLens(input),
  }),
  defineTool({
    name: "DeleteLensShare",
    description: "Deletes a lens share, revoking access for the previously shared entity.",
    method: "DELETE",
    path: "/lenses/{LensAlias}/shares/{ShareId}#ClientRequestToken",
    inputSchema: z.object({
      ShareId: shareIdSchema,
      LensAlias: lensAliasSchema,
      ClientRequestToken: clientTokenSchema,
    }),
    handler: (input, client) => client.deleteLensShare(input),
  }),
  defineTool({
    name: "DeleteProfile",
    description: "Deletes a profile. Shared accounts may keep using their copy.",
    method: "DELETE",
    path: "/profiles/{ProfileArn}#ClientRequestToken",
    inputSchema: z.object({ ProfileArn: profileArnSchema, ClientRequestToken: clientTokenSchema }),
    handler: (input, client) => client.deleteProfile(input),
  }),
  defineTool({
    name: "DeleteProfileShare",
    description: "Deletes a profile share.",
    method: "DELETE",
    path: "/profiles/{ProfileArn}/shares/{ShareId}#ClientRequestToken",
    inputSchema: z.object({
      ShareId: shareIdSchema,
      ProfileArn: profileArnSchema,
      ClientRequestToken: clientTokenSchema,
    }),
    handler: (input, client) => client.deleteProfileShare(input),
  }),
  defineTool({
    name: "DeleteWorkload",
    description: "Deletes an existing workload. Only the owner of a workload can delete it.",
    method: "DELETE",
    path: "/workloads/{WorkloadId}#ClientRequestToken",
    inputSchema: z.object({ WorkloadId: workloadIdSchema, ClientRequestToken: clientTokenSchema }),
    handler: (input, client) => client.deleteWorkload(input),
  }),
  defineTool({
    name: "DeleteWorkloadShare",
    description: "Deletes a workload share.",
    method: "DELETE",
    path: "/workloads/{WorkloadId}/shares/{ShareId}#ClientRequestToken",
    inputSchema: z.object({
      ShareId: shareIdSchema,
      WorkloadId: workloadIdSchema,
      ClientRequestToken: clientTokenSchema,
    }),
    handler: (input, client) => client.deleteWorkloadShare(input),
  }),
  defineTool({
    name: "DisassociateLenses",
    description: "Disassociates lenses from a workload; the framework lens cannot be removed.",
    method: "PATCH",
    path: "/workloads/{WorkloadId}/disassociateLenses",
    inputSchema: z.object({
      WorkloadId: workloadIdSchema,
      LensAliases: z.array(lensAliasSchema).min(1).describe("Lens aliases to disassociate."),
    }),
    handler: (input, client) => client.disassociateLenses(input),
  }),
  defineTool({
    name: "DisassociateProfiles",
    description: "Disassociates profiles from a workload.",
    method: "PATCH",
    path: "/workloads/{WorkloadId}/disassociateProfiles",
    inputSchema: z.object({
      WorkloadId: workloadIdSchema,
      ProfileArns: z.array(profileArnSchema).min(1).describe("Profile ARNs to disassociate."),
    }),
    handler: (input, client) => client.disassociateProfiles(input),
  }),
  defineTool({
    name: "ExportLens",
    description: "Exports an existing custom lens as JSON. Only the owner of a lens can export it.",
    method: "GET",
    path: "/lenses/{LensAlias}/export",
    inputSchema: z.object({
      LensAlias: lensAliasSchema,
      LensVersion: z.string().min(1).max(32).optional().describe("Lens version to export."),
    }),
    handler: (input, client) => client.exportLens(input),
  }),
  defineTool({
    name: "GetAnswer",
    description: "Gets the answer to a specific question in a workload review.",
    method: "GET",
    path: "/workloads/{WorkloadId}/lensReviews/{LensAlias}/answers/{QuestionId}",
    inputSchema: z.object({
      WorkloadId: workloadIdSchema,
      LensAlias: lensAliasSchema,
      QuestionId: questionIdSchema,
      MilestoneNumber: milestoneNumberSchema.optional(),
    }),
    handler: (input, client) => client.getAnswer(input),
  }),
  defineTool({
    name: "UpdateAnswer",
    description: "Updates the answer to a specific question in a workload review.",
    method: "PATCH",
    path: "/workloads/{WorkloadId}/lensReviews/{LensAlias}/answers/{QuestionId}",
    inputSchema: z.object({
      WorkloadId: workloadIdSchema,
      LensAlias: lensAliasSchema,
      QuestionId: questionIdSchema,
      SelectedChoices: z.array(choiceIdSchema).optional().describe("Choice IDs replacing the current selection."),
      ChoiceUpdates: z
        .record(
          z.string(),
          z.object({
            Status: choiceStatusSchema,
            Reason: answerReasonSchema.optional(),
            Notes: z.string().max(250).optional(),
          })
        )
        .optional()
        .describe("Map of choice ID to the update to apply."),
      Notes: z.string().max(2084).optional(),
      IsApplicable: z.boolean().optional(),
      Reason: answerReasonSchema.optional(),
    }),
    handler: (input, client) => client.updateAnswer(input),
  }),
  defineTool({
    name: "GetConsolidatedReport",
    description: "Gets a consolidated risk report across your workloads as PDF or JSON.",
    method: "GET",
    path: "/consolidatedReport#Format",
    inputSchema: z.object({
      Format: z.enum(["PDF", "JSON"]).describe("Report format; PDF returns Base64String, JSON returns Metrics."),
      IncludeSharedResources: z.boolean().optional().describe("Include shared resources in the report."),
      NextToken: nextTokenSchema.optional(),
      MaxResults: z.number().int().min(1).max(15).optional(),
    }),
    handler: (input, client) => client.getConsolidatedReport(input),
  }),
  defineTool({
    name: "GetLens",
    description: "Gets an existing lens, including its metadata and tags.",
    method: "GET",
    path: "/lenses/{LensAlias}",
    inputSchema: z.object({
      LensAlias: lensAliasSchema,
      LensVersion: z.string().min(1).max(32).optional().describe("Lens version to retrieve."),
    }),
    handler: (input, client) => client.getLens(input),
  }),
  defineTool({
    name: "GetLensReview",
    description: "Gets a lens review for a workload, optionally at a milestone.",
    method: "GET",
    path: "/workloads/{WorkloadId}/lensReviews/{LensAlias}",
    inputSchema: z.object({
      WorkloadId: workloadIdSchema,
      LensAlias: lensAliasSchema,
      MilestoneNumber: milestoneNumberSchema.optional(),
    }),
    handler: (input, client) => client.getLensReview(input),
  }),
  defineTool({
    name: "UpdateLensReview",
    description: "Updates the notes of a lens review for a particular workload.",
    method: "PATCH",
    path: "/workloads/{WorkloadId}/lensReviews/{LensAlias}",
    inputSchema: z.object({
      WorkloadId: workloadIdSchema,
      LensAlias: lensAliasSchema,
      LensNotes: z.string().max(2084).optional(),
      PillarNotes: z.record(z.string(), z.string().max(2084)).optional().describe("Notes per pillar ID."),
    }),
    handler: (input, client) => client.updateLensReview(input),
  }),
  defineTool({
    name: "GetLensReviewReport",
    description: "Gets a lens review report for a workload as a Base64 encoded string.",
    method: "GET",
    path: "/workloads/{WorkloadId}/lensReviews/{LensAlias}/report",
    inputSchema: z.object({
      WorkloadId: workloadIdSchema,
      LensAlias: lensAliasSchema,
      MilestoneNumber: milestoneNumberSchema.optional(),
    }),
    handler: (input, client) => client.getLensReviewReport(input),
  }),
  defineTool({
    name: "GetLensVersionDifference",
    description: "Gets the differences between two versions of a lens.",
    method: "GET",
    path: "/lenses/{LensAlias}/versionDifference",
    inputSchema: z.object({
      LensAlias: lensAliasSchema,
      BaseLensVersion: z.string().min(1).max(32).optional().describe("Base version of the lens."),
      TargetLensVersion: z.string().min(1).max(32).optional().describe("Version to compare against."),
    }),
    handler: (input, client) => client.getLensVersionDifference(input),
  }),
  defineTool({
    name: "GetMilestone",
    description: "Gets a milestone for an existing workload.",
    method: "GET",
    path: "/workloads/{WorkloadId}/milestones/{MilestoneNumber}",
    inputSchema: z.object({ WorkloadId: workloadIdSchema, MilestoneNumber: milestoneNumberSchema }),
    handler: (input, client) => client.getMilestone(input),
  }),
  defineTool({
    name: "GetProfile",
    description: "Gets profile information, optionally for a specific version.",
    method: "GET",
    path: "/profiles/{ProfileArn}",
    inputSchema: z.object({
      ProfileArn: profileArnSchema,
      ProfileVersion: z.string().min(1).max(32).optional().describe("Profile version to retrieve."),
    }),
    handler: (input, client) => client.getProfile(input),
  }),
  defineTool({
    name: "UpdateProfile",
    description: "Updates the description and questions of a profile.",
    method: "PATCH",
    path: "/profiles/{ProfileArn}",
    inputSchema: z.object({
      ProfileArn: profileArnSchema,
      ProfileDescription: z.string().min(3).max(100).optional(),
      ProfileQuestions: z.array(profileQuestionUpdateSchema).optional(),
    }),
    handler: (input, client) => client.updateProfile(input),
  }),
  defineTool({
    name: "GetProfileTemplate",
    description: "Gets the profile template listing the questions available to profiles.",
    method: "GET",
    path: "/profileTemplate",
    inputSchema: z.object({}),
    handler: (_input, client) => client.getProfileTemplate(),
  }),
  defineTool({
    name: "GetWorkload",
    description: "Gets an existing workload.",
    method: "GET",
    path: "/workloads/{WorkloadId}",
    inputSchema: z.object({ WorkloadId: workloadIdSchema }),
    handler: (input, client) => client.getWorkload(input),
  }),
  defineTool({
    name: "UpdateWorkload",
    description: "Updates the properties of an existing workload.",
    method: "PATCH",
    path: "/workloads/{WorkloadId}",
    inputSchema: z.object({
      WorkloadId: workloadIdSchema,
      WorkloadName: z.string().min(3).max(100).optional(),
      Description: z.string().min(3).max(250).optional(),
      Environment: z.enum(["PRODUCTION", "PREPRODUCTION"]).optional(),
      AccountIds: z.array(z.string().regex(/^\d{12}$/)).max(100).optional(),
      AwsRegions: z.array(z.string().max(100)).max(50).optional(),
      NonAwsRegions: z.array(z.string().min(3).max(25)).max(5).optional(),
      PillarPriorities: z.array(pillarIdSchema).optional(),
      ArchitecturalDesign: z.string().max(2048).optional(),
      ReviewOwner: z.string().min(3).max(255).optional(),
      IsReviewOwnerUpdateAcknowledged: z.boolean().optional(),
      IndustryType: z.string().max(100).optional(),
      Industry: z.string().max(100).optional(),
      Notes: z.string().max(2084).optional(),
      ImprovementStatus: z
        .enum(["NOT_APPLICABLE", "NOT_STARTED", "IN_PROGRESS", "COMPLETE", "RISK_ACKNOWLEDGED"])
        .optional(),
      DiscoveryConfig: discoveryConfigSchema.optional(),
      Applications: z.array(z.string()).max(1).optional(),
    }),
    handler: (input, client) => client.updateWorkload(input),
  }),
  defineTool({
    name: "ImportLens",
    description: "Imports a new custom lens or updates an existing one from its JSON representation.",
    method: "PUT",
    path: "/importLens",
    inputSchema: z.object({
      JSONString: z.string().min(2).max(500000).describe("JSON representation of the lens, at most 500 KB."),
      ClientRequestToken: clientTokenSchema,
      LensAlias: lensAliasSchema.optional(),
      Tags: tagsSchema.optional(),
    }),
    handler: (input, client) => client.importLens(input),
  }),
  defineTool({
    name: "ListAnswers",
    description: "Lists the answers for a particular workload and lens.",
    method: "GET",
    path: "/workloads/{WorkloadId}/lensReviews/{LensAlias}/answers",
    inputSchema: z.object({
      WorkloadId: workloadIdSchema,
      LensAlias: lensAliasSchema,
      PillarId: pillarIdSchema.optional(),
      MilestoneNumber: milestoneNumberSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      QuestionPriority: z.enum(["PRIORITIZED", "NONE"]).optional(),
    }),
    handler: (input, client) => client.listAnswers(input),
  }),
  defineTool({
    name: "ListCheckDetails",
    description: "Lists Trusted Advisor check details by account related to the workload.",
    method: "POST",
    path: "/workloads/{WorkloadId}/checks",
    inputSchema: z.object({
      WorkloadId: workloadIdSchema,
      LensArn: lensArnSchema,
      PillarId: pillarIdSchema,
      QuestionId: questionIdSchema,
      ChoiceId: choiceIdSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listCheckDetails(input),
  }),
  defineTool({
    name: "ListCheckSummaries",
    description: "Lists Trusted Advisor checks summarized for all accounts related to the workload.",
    method: "POST",
    path: "/workloads/{WorkloadId}/checkSummaries",
    inputSchema: z.object({
      WorkloadId: workloadIdSchema,
      LensArn: lensArnSchema,
      PillarId: pillarIdSchema,
      QuestionId: questionIdSchema,
      ChoiceId: choiceIdSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listCheckSummaries(input),
  }),
  defineTool({
    name: "ListLensReviewImprovements",
    description: "Lists the improvement plan items for a lens review of a workload.",
    method: "GET",
    path: "/workloads/{WorkloadId}/lensReviews/{LensAlias}/improvements",
    inputSchema: z.object({
      WorkloadId: workloadIdSchema,
      LensAlias: lensAliasSchema,
      PillarId: pillarIdSchema.optional(),
      MilestoneNumber: milestoneNumberSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      QuestionPriority: z.enum(["PRIORITIZED", "NONE"]).optional(),
    }),
    handler: (input, client) => client.listLensReviewImprovements(input),
  }),
  defineTool({
    name: "ListLensReviews",
    description: "Lists the lens reviews for a particular workload.",
    method: "GET",
    path: "/workloads/{WorkloadId}/lensReviews",
    inputSchema: z.object({
      WorkloadId: workloadIdSchema,
      MilestoneNumber: milestoneNumberSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listLensReviews(input),
  }),
  defineTool({
    name: "ListLenses",
    description: "Lists the available lenses, optionally filtered by type, status or name.",
    method: "GET",
    path: "/lenses",
    inputSchema: z.object({
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      LensType: z.enum(["AWS_OFFICIAL", "CUSTOM_SHARED", "CUSTOM_SELF"]).optional(),
      LensStatus: z.enum(["ALL", "DRAFT", "PUBLISHED"]).optional(),
      LensName: z.string().min(1).max(128).optional(),
    }),
    handler: (input, client) => client.listLenses(input),
  }),
  defineTool({
    name: "ListMilestones",
    description: "Lists all milestones for an existing workload.",
    method: "POST",
    path: "/workloads/{WorkloadId}/milestonesSummaries",
    inputSchema: z.object({ WorkloadId: workloadIdSchema, ...pageBodySchema }),
    handler: (input, client) => client.listMilestones(input),
  }),
  defineTool({
    name: "ListNotifications",
    description: "Lists lens upgrade notifications, optionally for one workload.",
    method: "POST",
    path: "/notifications",
    inputSchema: z.object({
      WorkloadId: workloadIdSchema.optional(),
      ...pageBodySchema,
    }),
    handler: (input, client) => client.listNotifications(input),
  }),
  defineTool({
    name: "ListProfileNotifications",
    description: "Lists profile notifications, optionally for one workload.",
    method: "GET",
    path: "/profileNotifications/",
    inputSchema: z.object({
      WorkloadId: workloadIdSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listProfileNotifications(input),
  }),
  defineTool({
    name: "ListProfiles",
    description: "Lists profiles, optionally filtered by name prefix or owner type.",
    method: "GET",
    path: "/profileSummaries",
    inputSchema: z.object({
      ProfileNamePrefix: z.string().max(100).optional(),
      ProfileOwnerType: z.enum(["SELF", "SHARED"]).optional(),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listProfiles(input),
  }),
  defineTool({
    name: "ListShareInvitations",
    description: "Lists the workload, lens and profile share invitations.",
    method: "GET",
    path: "/shareInvitations",
    inputSchema: z.object({
      WorkloadNamePrefix: z.string().max(100).optional(),
      LensNamePrefix: z.string().max(100).optional(),
      ShareResourceType: z.enum(["WORKLOAD", "LENS", "PROFILE"]).optional(),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      ProfileNamePrefix: z.string().max(100).optional(),
    }),
    handler: (input, client) => client.listShareInvitations(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags for a workload, lens or profile resource.",
    method: "GET",
    path: "/tags/{WorkloadArn}",
    inputSchema: z.object({ WorkloadArn: workloadArnSchema }),
    handler: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds one or more tags to the specified resource.",
    method: "POST",
    path: "/tags/{WorkloadArn}",
    inputSchema: z.object({
      WorkloadArn: workloadArnSchema,
      Tags: z.record(z.string(), z.string()).describe("Tags to add to the resource."),
    }),
    handler: (input, client) => client.tagResource(input),
  }),
  defineTool({
    name: "ListWorkloads",
    description: "Lists workloads in the account, optionally filtered by name prefix.",
    method: "POST",
    path: "/workloadsSummaries",
    inputSchema: z.object({ WorkloadNamePrefix: z.string().max(100).optional(), ...pageBodySchema }),
    handler: (input, client) => client.listWorkloads(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Deletes the specified tag keys from a resource.",
    method: "DELETE",
    path: "/tags/{WorkloadArn}#tagKeys",
    inputSchema: z.object({
      WorkloadArn: workloadArnSchema,
      tagKeys: z.array(z.string().min(1).max(128)).min(1).max(50).describe("Tag keys to remove."),
    }),
    handler: (input, client) => client.untagResource(input),
  }),
  defineTool({
    name: "UpdateGlobalSettings",
    description: "Updates organization sharing and discovery integration settings for the account.",
    method: "PATCH",
    path: "/global-settings",
    inputSchema: z.object({
      OrganizationSharingStatus: z.enum(["ENABLED", "DISABLED"]).optional(),
      DiscoveryIntegrationStatus: z.enum(["ENABLED", "DISABLED"]).optional(),
    }),
    handler: (input, client) => client.updateGlobalSettings(input),
  }),
  defineTool({
    name: "UpdateShareInvitation",
    description: "Accepts or rejects a workload, lens or profile share invitation.",
    method: "PATCH",
    path: "/shareInvitations/{ShareInvitationId}",
    inputSchema: z.object({
      ShareInvitationId: shareInvitationIdSchema,
      ShareInvitationAction: z.enum(["ACCEPT", "REJECT"]).describe("Action taken on the invitation."),
    }),
    handler: (input, client) => client.updateShareInvitation(input),
  }),
  defineTool({
    name: "UpdateWorkloadShare",
    description: "Updates the permission type of a workload share.",
    method: "PATCH",
    path: "/workloads/{WorkloadId}/shares/{ShareId}",
    inputSchema: z.object({
      WorkloadId: workloadIdSchema,
      ShareId: shareIdSchema,
      PermissionType: permissionTypeSchema,
    }),
    handler: (input, client) => client.updateWorkloadShare(input),
  }),
  defineTool({
    name: "UpgradeLensReview",
    description: "Upgrades a lens review of a workload to the latest lens version.",
    method: "PUT",
    path: "/workloads/{WorkloadId}/lensReviews/{LensAlias}/upgrade",
    inputSchema: z.object({
      WorkloadId: workloadIdSchema,
      LensAlias: lensAliasSchema,
      MilestoneName: z.string().min(3).max(100).describe("Milestone to record the upgrade in."),
      ClientRequestToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.upgradeLensReview(input),
  }),
  defineTool({
    name: "UpgradeProfileVersion",
    description: "Upgrades a profile attached to a workload to its latest version.",
    method: "PUT",
    path: "/workloads/{WorkloadId}/profiles/{ProfileArn}/upgrade",
    inputSchema: z.object({
      WorkloadId: workloadIdSchema,
      ProfileArn: profileArnSchema,
      MilestoneName: z.string().min(3).max(100).optional(),
      ClientRequestToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.upgradeProfileVersion(input),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: WellArchitectedClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Workload identifier, re-exported for tool consumers. */
export type WellArchitectedWorkloadId = WorkloadId;
/** Lens alias, re-exported for tool consumers. */
export type WellArchitectedLensAlias = LensAlias;
/** Profile ARN, re-exported for tool consumers. */
export type WellArchitectedProfileArn = ProfileArn;
/** Question identifier, re-exported for tool consumers. */
export type WellArchitectedQuestionId = QuestionId;
/** Risk rating, re-exported for tool consumers. */
export type WellArchitectedRisk = z.infer<typeof riskSchema>;

/**
 * Hardening pass applied to every registered tool.
 *
 * Raw tool input is untrusted: it can carry `__proto__` keys, megabytes of
 * text or 100k-deep nesting that would blow the stack inside a recursive Zod
 * schema. `assertBoundedValue` walks the value iteratively and rejects all of
 * that before any schema sees it.
 */
import { assertBoundedValue, MAX_INPUT_DEPTH, MAX_INPUT_NODES } from "./security";

export { MAX_INPUT_DEPTH, MAX_INPUT_NODES };

/** Limits enforced on every MCP tool input. */
export const MCP_INPUT_LIMITS = {
  maxDepth: MAX_INPUT_DEPTH,
  maxNodes: MAX_INPUT_NODES,
} as const;

for (let index = 0; index < MCP_TOOLS.length; index += 1) {
  const tool = MCP_TOOLS[index];
  if (tool === undefined) {
    continue;
  }
  MCP_TOOLS[index] = {
    ...tool,
    handler: (input: unknown, client?: WellArchitectedClient): Promise<unknown> => {
      assertBoundedValue(input, MCP_INPUT_LIMITS);
      return tool.handler(input, client);
    },
  };
}
