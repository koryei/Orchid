/**
 * Semantic MCP server for the Amazon CodeGuru Reviewer API (2019-09-19).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK
 * client in `./client`.
 */
import { z } from "zod";
import {
  CodeGuruReviewerClient,
  type AssociateRepositoryRequest,
  type CreateCodeReviewRequest,
  type JsonObject,
  type ListCodeReviewsRequest,
  type ListRecommendationFeedbackRequest,
  type ListRecommendationsRequest,
  type ListRepositoryAssociationsRequest,
  type PutRecommendationFeedbackRequest,
  type TagKey,
  type TagResourceRequest,
} from "./client";

/* ------------------------------------------------------------------ */
/* Primitive schemas                                                   */
/* ------------------------------------------------------------------ */

const codeReviewArnSchema = z
  .string()
  .min(1)
  .max(1600)
  .regex(/^arn:aws[^:\s]*:codeguru-reviewer:[^:\s]+:[\d]{12}:[a-z-]+:[\w-]+$/)
  .describe("ARN of a CodeReview object, e.g. arn:aws:codeguru-reviewer:us-east-1:123456789012:code-review:abc.");

const associationArnSchema = z
  .string()
  .min(1)
  .max(1600)
  .regex(
    /^arn:aws[^:\s]*:codeguru-reviewer:[^:\s]+:[\d]{12}:association:[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/
  )
  .describe("ARN of a RepositoryAssociation object.");

const resourceArnSchema = associationArnSchema.describe(
  "ARN of the repository association whose tags are addressed."
);

const nameSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^\S[\w.-]*$/)
  .describe("Repository name: no leading whitespace, letters, digits, dot, dash and underscore only.");

const ownerSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^\S(.*\S)?$/)
  .describe("Repository owner: a user name or an AWS account ID.");

const branchNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Branch name in an associated repository.");

const recommendationIdSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Identifier used to track a recommendation and collect its feedback.");

const userIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("IAM principal (account ID or ARN) that owns the feedback.");

const tagKeySchema = z.string().min(1).max(128).describe("Tag key to remove from the association.");

const tagValueSchema = z.string().max(256).describe("Tag value.");

const tagMapSchema = z
  .record(tagValueSchema)
  .refine((tags) => Object.keys(tags).length >= 1 && Object.keys(tags).length <= 50, {
    message: "Tags must contain between 1 and 50 entries",
  })
  .describe("Key-value tags, 1 to 50 entries.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Opaque pagination token from a previous truncated response.");

const maxResults100Schema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of items to return, between 1 and 100.");

const maxResults300Schema = z
  .number()
  .int()
  .min(1)
  .max(300)
  .describe("Maximum number of items to return, between 1 and 300.");

const providerTypeSchema = z
  .enum(["CodeCommit", "GitHub", "Bitbucket", "GitHubEnterpriseServer", "S3Bucket"])
  .describe("Source provider of a repository.");

const jobStateSchema = z
  .enum(["Completed", "Pending", "Failed", "Deleting"])
  .describe("State of a code review job.");

const associationStateSchema = z
  .enum(["Associated", "Associating", "Failed", "Disassociating", "Disassociated"])
  .describe("State of a repository association.");

const reactionSchema = z.enum(["ThumbsUp", "ThumbsDown"]).describe("Feedback reaction.");

const analysisTypeSchema = z
  .enum(["Security", "CodeQuality"])
  .describe("Analysis performed during the review.");

const codeReviewTypeNameSchema = z
  .enum(["PullRequest", "RepositoryAnalysis"])
  .describe("Type of code reviews to list.");

const clientRequestTokenSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[\w-]+$/)
  .optional()
  .describe("Idempotency token preventing duplicate resources on retries.");

/* ------------------------------------------------------------------ */
/* Composite schemas                                                   */
/* ------------------------------------------------------------------ */

const codeArtifactsSchema = z
  .object({
    SourceCodeArtifactsObjectKey: z.string().min(1).max(1024).describe("S3 key of the source .zip."),
    BuildArtifactsObjectKey: z
      .string()
      .min(1)
      .max(1024)
      .optional()
      .describe("S3 key of the build artifacts .zip."),
  })
  .strict()
  .describe("Source code and build artifacts used in a review.");

const s3RepositoryDetailsSchema = z
  .object({
    BucketName: z.string().min(3).max(63).optional().describe("S3 bucket name."),
    CodeArtifacts: codeArtifactsSchema.optional(),
  })
  .strict()
  .describe("S3 bucket and artifact keys for a repository.");

const requestMetadataSchema = z
  .object({
    RequestId: z.string().min(1).max(64).optional(),
    Requester: z.string().min(1).max(100).optional(),
    EventInfo: z
      .object({ Name: z.string().min(1).max(32).optional(), State: z.string().min(1).max(32).optional() })
      .strict()
      .optional(),
    VendorName: z.enum(["GitHub", "GitLab", "NativeS3"]).optional(),
  })
  .strict()
  .describe("Metadata captured for a review request.");

const sourceCodeTypeSchema = z
  .object({
    CommitDiff: z
      .object({
        SourceCommit: z.string().min(6).max(64).optional(),
        DestinationCommit: z.string().min(6).max(64).optional(),
        MergeBaseCommit: z.string().min(6).max(64).optional(),
      })
      .strict()
      .optional(),
    RepositoryHead: z.object({ BranchName: branchNameSchema }).strict().optional(),
    BranchDiff: z
      .object({ SourceBranchName: branchNameSchema, DestinationBranchName: branchNameSchema })
      .strict()
      .optional(),
    S3BucketRepository: z
      .object({ Name: nameSchema, Details: s3RepositoryDetailsSchema.optional() })
      .strict()
      .optional(),
    RequestMetadata: requestMetadataSchema.optional(),
  })
  .strict()
  .describe("Source code analysed in a code review.");

const repositorySchema = z
  .object({
    CodeCommit: z.object({ Name: nameSchema }).strict().optional(),
    Bitbucket: z
      .object({
        Name: nameSchema,
        ConnectionArn: z.string().min(0).max(256),
        Owner: ownerSchema,
      })
      .strict()
      .optional(),
    GitHubEnterpriseServer: z
      .object({
        Name: nameSchema,
        ConnectionArn: z.string().min(0).max(256),
        Owner: ownerSchema,
      })
      .strict()
      .optional(),
    S3Bucket: z.object({ Name: nameSchema, BucketName: z.string().min(3).max(63) }).strict().optional(),
  })
  .strict()
  .describe("Repository to associate with CodeGuru Reviewer.");

const codeReviewTypeSchema = z
  .object({
    RepositoryAnalysis: z
      .object({
        RepositoryHead: z.object({ BranchName: branchNameSchema }).strict().optional(),
        SourceCodeType: sourceCodeTypeSchema.optional(),
      })
      .strict()
      .describe("Repository analysis review configuration."),
    AnalysisTypes: z.array(analysisTypeSchema).optional(),
  })
  .strict()
  .describe("Type of the code review being created.");

/* ------------------------------------------------------------------ */
/* Tool plumbing                                                       */
/* ------------------------------------------------------------------ */

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CodeGuruReviewerClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: CodeGuruReviewerClient) => Promise<unknown>;
}

let sharedClient: CodeGuruReviewerClient | null = null;

/** Lazily created default client used when a handler receives no explicit one. */
export function getSharedClient(): CodeGuruReviewerClient {
  if (sharedClient === null) {
    sharedClient = new CodeGuruReviewerClient();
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
    handler: (input: unknown, client?: CodeGuruReviewerClient): Promise<unknown> => {
      const parsed: z.infer<S> = spec.inputSchema.parse(input);
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/* ------------------------------------------------------------------ */
/* Tools                                                               */
/* ------------------------------------------------------------------ */

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateRepository",
    description: "Associates a CodeCommit, CodeStar Connections or S3 repository with CodeGuru Reviewer.",
    method: "POST",
    path: "/associations",
    inputSchema: z.object({
      Repository: repositorySchema,
      ClientRequestToken: clientRequestTokenSchema,
      Tags: tagMapSchema.optional(),
      KMSKeyDetails: z
        .object({
          KMSKeyId: z.string().min(1).max(2048).optional(),
          EncryptionOption: z.enum(["AWS_OWNED_CMK", "CUSTOMER_MANAGED_CMK"]).optional(),
        })
        .strict()
        .optional(),
    }),
    handler: (input, client) =>
      client.associateRepository(input as AssociateRepositoryRequest),
  }),
  defineTool({
    name: "ListRepositoryAssociations",
    description: "Lists repository associations filtered by provider type, name, state or owner.",
    method: "GET",
    path: "/associations",
    inputSchema: z.object({
      ProviderType: z.array(providerTypeSchema).min(1).max(3).optional(),
      State: z.array(associationStateSchema).min(1).max(5).optional(),
      Name: z.array(nameSchema).min(1).max(3).optional(),
      Owner: z.array(ownerSchema).min(1).max(3).optional(),
      MaxResults: maxResults100Schema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listRepositoryAssociations(input as ListRepositoryAssociationsRequest),
  }),
  defineTool({
    name: "CreateCodeReview",
    description: "Creates a RepositoryAnalysis code review for a branch of an associated repository.",
    method: "POST",
    path: "/codereviews",
    inputSchema: z.object({
      Name: z
        .string()
        .min(1)
        .max(100)
        .regex(/[a-zA-Z0-9-_]*/)
        .describe("Unique name of the code review."),
      RepositoryAssociationArn: associationArnSchema.describe(
        "ARN of the associated repository the review runs on."
      ),
      Type: codeReviewTypeSchema,
      ClientRequestToken: clientRequestTokenSchema,
    }),
    handler: (input, client) => client.createCodeReview(input as CreateCodeReviewRequest),
  }),
  defineTool({
    name: "DescribeCodeReview",
    description: "Returns the metadata and status of a code review.",
    method: "GET",
    path: "/codereviews/{CodeReviewArn}",
    inputSchema: z.object({ CodeReviewArn: codeReviewArnSchema }),
    handler: (input, client) => client.describeCodeReview(input.CodeReviewArn),
  }),
  defineTool({
    name: "DescribeRecommendationFeedback",
    description: "Describes the customer feedback recorded for a recommendation.",
    method: "GET",
    path: "/feedback/{CodeReviewArn}#RecommendationId",
    inputSchema: z.object({
      CodeReviewArn: codeReviewArnSchema,
      RecommendationId: recommendationIdSchema,
      UserId: userIdSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeRecommendationFeedback(input.CodeReviewArn, {
        RecommendationId: input.RecommendationId,
        UserId: input.UserId,
      }),
  }),
  defineTool({
    name: "DescribeRepositoryAssociation",
    description: "Returns a RepositoryAssociation object for the requested association.",
    method: "GET",
    path: "/associations/{AssociationArn}",
    inputSchema: z.object({ AssociationArn: associationArnSchema }),
    handler: (input, client) => client.describeRepositoryAssociation(input.AssociationArn),
  }),
  defineTool({
    name: "DisassociateRepository",
    description: "Removes the association between CodeGuru Reviewer and a repository.",
    method: "DELETE",
    path: "/associations/{AssociationArn}",
    inputSchema: z.object({ AssociationArn: associationArnSchema }),
    handler: (input, client) => client.disassociateRepository(input.AssociationArn),
  }),
  defineTool({
    name: "ListCodeReviews",
    description: "Lists all code reviews created in the past 90 days, filtered by type and state.",
    method: "GET",
    path: "/codereviews#Type",
    inputSchema: z.object({
      ProviderTypes: z.array(providerTypeSchema).min(1).max(3).optional(),
      States: z.array(jobStateSchema).min(1).max(3).optional(),
      RepositoryNames: z.array(nameSchema).min(1).max(100).optional(),
      Type: codeReviewTypeNameSchema,
      MaxResults: maxResults100Schema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listCodeReviews(input as ListCodeReviewsRequest),
  }),
  defineTool({
    name: "ListRecommendationFeedback",
    description: "Lists recommendation feedback summaries for a code review.",
    method: "GET",
    path: "/feedback/{CodeReviewArn}/RecommendationFeedback",
    inputSchema: z.object({
      CodeReviewArn: codeReviewArnSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResults100Schema.optional(),
      UserIds: z.array(userIdSchema).min(1).max(100).optional(),
      RecommendationIds: z.array(recommendationIdSchema).min(1).max(100).optional(),
    }),
    handler: (input, client) =>
      client.listRecommendationFeedback(input.CodeReviewArn, {
        NextToken: input.NextToken,
        MaxResults: input.MaxResults,
        UserIds: input.UserIds,
        RecommendationIds: input.RecommendationIds,
      } as ListRecommendationFeedbackRequest),
  }),
  defineTool({
    name: "ListRecommendations",
    description: "Returns the list of all recommendations for a completed code review.",
    method: "GET",
    path: "/codereviews/{CodeReviewArn}/Recommendations",
    inputSchema: z.object({
      CodeReviewArn: codeReviewArnSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResults300Schema.optional(),
    }),
    handler: (input, client) =>
      client.listRecommendations(input.CodeReviewArn, {
        NextToken: input.NextToken,
        MaxResults: input.MaxResults,
      } as ListRecommendationsRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Returns the tags associated with a repository association.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input.resourceArn),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds one or more tags to an associated repository.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema, Tags: tagMapSchema }),
    handler: (input, client) =>
      client.tagResource(input.resourceArn, { Tags: input.Tags } as TagResourceRequest),
  }),
  defineTool({
    name: "PutRecommendationFeedback",
    description: "Stores customer feedback for a recommendation, overwriting previous feedback.",
    method: "PUT",
    path: "/feedback",
    inputSchema: z.object({
      CodeReviewArn: codeReviewArnSchema,
      RecommendationId: recommendationIdSchema,
      Reactions: z
        .array(reactionSchema)
        .min(0)
        .max(1)
        .describe("Reactions for the recommendation; an empty list clears all feedback."),
    }),
    handler: (input, client) =>
      client.putRecommendationFeedback(input as PutRecommendationFeedbackRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes one or more tags from an associated repository.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tagKeys: z.array(tagKeySchema).min(1).max(50),
    }),
    handler: (input, client) => client.untagResource(input.resourceArn, input.tagKeys as TagKey[]),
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
  client?: CodeGuruReviewerClient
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
