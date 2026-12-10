/**
 * Semantic MCP server for the AWS CodePipeline API (2015-07-09).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  CodePipelineClient,
  type AcknowledgeJobInput,
  type AcknowledgeThirdPartyJobInput,
  type CreateCustomActionTypeInput,
  type CreatePipelineInput,
  type DeleteCustomActionTypeInput,
  type DeletePipelineInput,
  type DeleteWebhookInput,
  type DeregisterWebhookWithThirdPartyInput,
  type DisableStageTransitionInput,
  type EnableStageTransitionInput,
  type GetActionTypeInput,
  type GetJobDetailsInput,
  type GetPipelineExecutionInput,
  type GetPipelineInput,
  type GetPipelineStateInput,
  type GetThirdPartyJobDetailsInput,
  type JsonObject,
  type ListActionExecutionsInput,
  type ListActionTypesInput,
  type ListPipelineExecutionsInput,
  type ListPipelinesInput,
  type ListTagsForResourceInput,
  type ListWebhooksInput,
  type OperationOutput,
  type PollForJobsInput,
  type PollForThirdPartyJobsInput,
  type PutActionRevisionInput,
  type PutApprovalResultInput,
  type PutJobFailureResultInput,
  type PutJobSuccessResultInput,
  type PutThirdPartyJobFailureResultInput,
  type PutThirdPartyJobSuccessResultInput,
  type PutWebhookInput,
  type RegisterWebhookWithThirdPartyInput,
  type RetryStageExecutionInput,
  type StartPipelineExecutionInput,
  type StopPipelineExecutionInput,
  type TagResourceInput,
  type UntagResourceInput,
  type UpdateActionTypeInput,
  type UpdatePipelineInput,
  TARGET_PREFIX,
} from "./client";

const pipelineNameSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[A-Za-z0-9.@_-]+$/)
  .describe("Name of the pipeline, unique per account, e.g. MyFirstPipeline.");

const stageNameSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[A-Za-z0-9.@_-]+$/)
  .describe("Name of a stage inside the pipeline, e.g. Source.");

const actionNameSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[A-Za-z0-9.@_-]+$/)
  .describe("Name of an action inside a stage, e.g. SourceAction.");

const jobIdSchema = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
  .describe("Unique system-generated job ID, a UUID such as 1234abcd-12ab-34cd-56ef-1234567890ab.");

const nonceSchema = z
  .string()
  .min(1)
  .max(50)
  .describe("System-generated random number returned by the poll request for this job.");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("clientToken part of the clientId/clientToken pair verifying access to the job.");

const thirdPartyJobIdSchema = z
  .string()
  .min(1)
  .max(512)
  .describe("Identifier of a third party job, as returned by PollForThirdPartyJobs.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Opaque pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results to return in a single call, 1 to 100.");

const maxPipelinesSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("Maximum number of pipelines to return in a single call, 1 to 1000.");

const actionCategorySchema = z
  .enum(["Source", "Build", "Deploy", "Test", "Invoke", "Approval"])
  .describe("Category of the action, such as Source, Build, Test, Deploy, Approval or Invoke.");

const actionOwnerSchema = z
  .enum(["AWS", "ThirdParty", "Custom"])
  .describe("Creator of the action: AWS, ThirdParty or Custom.");

const providerSchema = z
  .string()
  .min(1)
  .max(35)
  .regex(/^[0-9A-Za-z_-]+$/)
  .describe("Provider of the action, such as CodeDeploy or GitHub.");

const versionSchema = z
  .string()
  .min(1)
  .max(9)
  .regex(/^[0-9A-Za-z_-]+$/)
  .describe("Version identifier of the action type, at most 9 characters.");

const actionTypeIdSchema = z
  .object({
    category: actionCategorySchema,
    owner: actionOwnerSchema,
    provider: providerSchema,
    version: versionSchema,
  })
  .describe("Identifies an action type by category, owner, provider and version.");

const artifactDetailsSchema = z
  .object({
    minimumCount: z.number().int().min(0).max(10).describe("Minimum number of artifacts allowed."),
    maximumCount: z.number().int().min(0).max(10).describe("Maximum number of artifacts allowed."),
  })
  .describe("Minimum and maximum artifact counts for an action type.");

const tagSchema = z
  .object({
    key: z.string().min(1).max(128).describe("The tag's key."),
    value: z.string().min(0).max(256).describe("The tag's value."),
  })
  .describe("Key/value metadata attached to a resource.");

const tagListSchema = z.array(tagSchema).describe("Tags to associate with the resource.");

const tagKeyListSchema = z
  .array(z.string().min(1).max(128))
  .describe("Tag keys to remove from the resource.");

const resourceArnSchema = z
  .string()
  .regex(/^arn:aws(-[\w]+)*:codepipeline:.+:[0-9]{12}:.+$/)
  .describe("ARN of a CodePipeline resource, e.g. arn:aws:codepipeline:us-east-1:123456789012:MyPipeline.");

const pipelineDeclarationSchema = z
  .object({
    name: pipelineNameSchema,
    roleArn: z
      .string()
      .max(1024)
      .describe("IAM role CodePipeline assumes to run the pipeline, e.g. arn:aws:iam::123456789012:role/AWS-CodePipeline-Service."),
    stages: z
      .array(
        z
          .object({
            name: stageNameSchema,
            actions: z.array(z.record(z.string(), z.unknown())).describe("Actions included in the stage."),
            blockers: z.array(z.record(z.string(), z.unknown())).optional().describe("Reserved for future use."),
          })
          .describe("One stage of the pipeline.")
      )
      .min(1)
      .max(50)
      .describe("Ordered stages of the pipeline, at least one."),
    artifactStore: z.record(z.string(), z.unknown()).optional().describe("S3 artifact store for the pipeline Region."),
    artifactStores: z.record(z.string(), z.unknown()).optional().describe("Per-Region artifact stores keyed by Region."),
    version: z.number().int().min(1).optional().describe("Version number of the pipeline declaration."),
  })
  .describe("Structure of actions and stages to be performed in the pipeline.");

const stringMapSchema = z
  .record(z.string(), z.string())
  .describe("Free-form string key/value map.");

const jsonObjectSchema = z
  .record(z.string(), z.unknown())
  .describe("Free-form JSON object passed through to the service.");

const transitionTypeSchema = z
  .enum(["Inbound", "Outbound"])
  .describe("Whether the transition into (Inbound) or out of (Outbound) the stage is affected.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: CodePipelineClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CodePipelineClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: CodePipelineClient,
    ctx: McpToolContext
  ) => Promise<OperationOutput>;
}

let sharedClient: CodePipelineClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CodePipelineClient {
  if (sharedClient === null) {
    sharedClient = new CodePipelineClient();
  }
  return sharedClient;
}

const targetPath = (operationId: string): string => `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: targetPath(spec.name),
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: CodePipelineClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AcknowledgeJob",
    description: "Returns information about a job and whether the job worker received it.",
    inputSchema: z.object({ jobId: jobIdSchema, nonce: nonceSchema }),
    handler: (input, client) => client.acknowledgeJob(input as AcknowledgeJobInput),
  }),
  defineTool({
    name: "AcknowledgeThirdPartyJob",
    description: "Confirms a job worker received a third party job.",
    inputSchema: z.object({
      jobId: thirdPartyJobIdSchema,
      nonce: nonceSchema,
      clientToken: clientTokenSchema,
    }),
    handler: (input, client) =>
      client.acknowledgeThirdPartyJob(input as AcknowledgeThirdPartyJobInput),
  }),
  defineTool({
    name: "CreateCustomActionType",
    description: "Creates a custom action usable by every pipeline in the account.",
    inputSchema: z.object({
      category: actionCategorySchema,
      provider: providerSchema,
      version: versionSchema,
      settings: jsonObjectSchema.optional(),
      configurationProperties: z.array(jsonObjectSchema).max(10).optional(),
      inputArtifactDetails: artifactDetailsSchema,
      outputArtifactDetails: artifactDetailsSchema,
      tags: tagListSchema.optional(),
    }),
    handler: (input, client) =>
      client.createCustomActionType(input as CreateCustomActionTypeInput),
  }),
  defineTool({
    name: "CreatePipeline",
    description: "Creates a pipeline with the given declaration.",
    inputSchema: z.object({
      pipeline: pipelineDeclarationSchema,
      tags: tagListSchema.optional(),
    }),
    handler: (input, client) => client.createPipeline(input as CreatePipelineInput),
  }),
  defineTool({
    name: "DeleteCustomActionType",
    description: "Marks a custom action as deleted.",
    inputSchema: z.object({
      category: actionCategorySchema,
      provider: providerSchema,
      version: versionSchema,
    }),
    handler: (input, client) =>
      client.deleteCustomActionType(input as DeleteCustomActionTypeInput),
  }),
  defineTool({
    name: "DeletePipeline",
    description: "Deletes the specified pipeline.",
    inputSchema: z.object({ name: pipelineNameSchema }),
    handler: (input, client) => client.deletePipeline(input as DeletePipelineInput),
  }),
  defineTool({
    name: "DeleteWebhook",
    description: "Deletes a previously created webhook by name.",
    inputSchema: z.object({
      name: z.string().min(1).max(100).describe("Name of the webhook to delete."),
    }),
    handler: (input, client) => client.deleteWebhook(input as DeleteWebhookInput),
  }),
  defineTool({
    name: "DeregisterWebhookWithThirdParty",
    description: "Removes the connection between a webhook and its external tool.",
    inputSchema: z.object({
      webhookName: z
        .string()
        .min(1)
        .max(100)
        .optional()
        .describe("Name of the webhook to deregister."),
    }),
    handler: (input, client) =>
      client.deregisterWebhookWithThirdParty(
        input as DeregisterWebhookWithThirdPartyInput
      ),
  }),
  defineTool({
    name: "DisableStageTransition",
    description: "Prevents artifacts in a pipeline from transitioning to the next stage.",
    inputSchema: z.object({
      pipelineName: pipelineNameSchema,
      stageName: stageNameSchema,
      transitionType: transitionTypeSchema,
      reason: z
        .string()
        .min(1)
        .max(300)
        .describe("Reason shown to users explaining why the stage is disabled."),
    }),
    handler: (input, client) =>
      client.disableStageTransition(input as DisableStageTransitionInput),
  }),
  defineTool({
    name: "EnableStageTransition",
    description: "Enables artifacts in a pipeline to transition to a stage.",
    inputSchema: z.object({
      pipelineName: pipelineNameSchema,
      stageName: stageNameSchema,
      transitionType: transitionTypeSchema,
    }),
    handler: (input, client) =>
      client.enableStageTransition(input as EnableStageTransitionInput),
  }),
  defineTool({
    name: "GetActionType",
    description: "Returns information about an externally provided action type.",
    inputSchema: z.object({
      category: actionCategorySchema,
      owner: actionOwnerSchema,
      provider: providerSchema,
      version: versionSchema,
    }),
    handler: (input, client) => client.getActionType(input as GetActionTypeInput),
  }),
  defineTool({
    name: "GetJobDetails",
    description: "Returns information about a job.",
    inputSchema: z.object({ jobId: jobIdSchema }),
    handler: (input, client) => client.getJobDetails(input as GetJobDetailsInput),
  }),
  defineTool({
    name: "GetPipeline",
    description: "Returns the metadata, structure, stages and actions of a pipeline.",
    inputSchema: z.object({
      name: pipelineNameSchema,
      version: z
        .number()
        .int()
        .min(1)
        .optional()
        .describe("Version number of the pipeline; defaults to the current version."),
    }),
    handler: (input, client) => client.getPipeline(input as GetPipelineInput),
  }),
  defineTool({
    name: "GetPipelineExecution",
    description: "Returns information about one execution of a pipeline.",
    inputSchema: z.object({
      pipelineName: pipelineNameSchema,
      pipelineExecutionId: z
        .string()
        .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
        .describe("ID of the pipeline execution, a UUID."),
    }),
    handler: (input, client) =>
      client.getPipelineExecution(input as GetPipelineExecutionInput),
  }),
  defineTool({
    name: "GetPipelineState",
    description: "Returns the current state of the stages and actions of a pipeline.",
    inputSchema: z.object({ name: pipelineNameSchema }),
    handler: (input, client) => client.getPipelineState(input as GetPipelineStateInput),
  }),
  defineTool({
    name: "GetThirdPartyJobDetails",
    description: "Requests the details of a third party job.",
    inputSchema: z.object({
      jobId: thirdPartyJobIdSchema,
      clientToken: clientTokenSchema,
    }),
    handler: (input, client) =>
      client.getThirdPartyJobDetails(input as GetThirdPartyJobDetailsInput),
  }),
  defineTool({
    name: "ListActionExecutions",
    description: "Lists the action executions that have occurred in a pipeline.",
    inputSchema: z.object({
      pipelineName: pipelineNameSchema,
      filter: jsonObjectSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listActionExecutions(input as ListActionExecutionsInput),
  }),
  defineTool({
    name: "ListActionTypes",
    description: "Gets a summary of all action types associated with the account.",
    inputSchema: z.object({
      actionOwnerFilter: actionOwnerSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      regionFilter: z
        .string()
        .min(4)
        .max(30)
        .optional()
        .describe("Region to filter the action types on, e.g. us-east-1."),
    }),
    handler: (input, client) => client.listActionTypes(input as ListActionTypesInput),
  }),
  defineTool({
    name: "ListPipelineExecutions",
    description: "Gets a summary of the most recent executions for a pipeline.",
    inputSchema: z.object({
      pipelineName: pipelineNameSchema,
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listPipelineExecutions(input as ListPipelineExecutionsInput),
  }),
  defineTool({
    name: "ListPipelines",
    description: "Gets a summary of every pipeline associated with the account.",
    inputSchema: z.object({
      nextToken: nextTokenSchema.optional(),
      maxResults: maxPipelinesSchema.optional(),
    }),
    handler: (input, client) => client.listPipelines(input as ListPipelinesInput),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Gets the key-value metadata used to manage the resource.",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) =>
      client.listTagsForResource(input as ListTagsForResourceInput),
  }),
  defineTool({
    name: "ListWebhooks",
    description: "Lists the webhooks in this Region for this account.",
    inputSchema: z.object({
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listWebhooks(input as ListWebhooksInput),
  }),
  defineTool({
    name: "PollForJobs",
    description: "Returns information about jobs for a custom action to act on.",
    inputSchema: z.object({
      actionTypeId: actionTypeIdSchema,
      maxBatchSize: z
        .number()
        .int()
        .min(1)
        .optional()
        .describe("Maximum number of jobs to return in the poll."),
      queryParam: stringMapSchema.optional(),
    }),
    handler: (input, client) => client.pollForJobs(input as PollForJobsInput),
  }),
  defineTool({
    name: "PollForThirdPartyJobs",
    description: "Determines whether there are third party jobs for a job worker to act on.",
    inputSchema: z.object({
      actionTypeId: actionTypeIdSchema,
      maxBatchSize: z
        .number()
        .int()
        .min(1)
        .optional()
        .describe("Maximum number of jobs to return in the poll."),
    }),
    handler: (input, client) =>
      client.pollForThirdPartyJobs(input as PollForThirdPartyJobsInput),
  }),
  defineTool({
    name: "PutActionRevision",
    description: "Provides information to CodePipeline about new revisions to a source.",
    inputSchema: z.object({
      pipelineName: pipelineNameSchema,
      stageName: stageNameSchema,
      actionName: actionNameSchema,
      actionRevision: z
        .object({
          revisionId: z.string().min(1).max(1500).describe("Revision number of the action."),
          revisionChangeId: z
            .string()
            .min(1)
            .max(100)
            .describe("Change identifier that set the state to this revision."),
          created: z.string().describe("ISO-8601 timestamp when the revision was created."),
        })
        .describe("Version (revision) of the action."),
    }),
    handler: (input, client) => client.putActionRevision(input as PutActionRevisionInput),
  }),
  defineTool({
    name: "PutApprovalResult",
    description: "Provides the response to a manual approval request.",
    inputSchema: z.object({
      pipelineName: pipelineNameSchema,
      stageName: stageNameSchema,
      actionName: actionNameSchema,
      result: z
        .object({
          summary: z.string().max(512).describe("Summary of the approval decision."),
          status: z.enum(["Approved", "Rejected"]).describe("Approval decision."),
        })
        .describe("Result of the approval request."),
      token: z
        .string()
        .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
        .describe("System-generated token identifying the approval request."),
    }),
    handler: (input, client) => client.putApprovalResult(input as PutApprovalResultInput),
  }),
  defineTool({
    name: "PutJobFailureResult",
    description: "Reports the failure of a job to the pipeline.",
    inputSchema: z.object({
      jobId: jobIdSchema,
      failureDetails: z
        .object({
          type: z
            .enum([
              "JobFailed",
              "ConfigurationError",
              "PermissionError",
              "RevisionOutOfSync",
              "RevisionUnavailable",
              "SystemUnavailable",
            ])
            .describe("Type of the failure."),
          message: z.string().min(1).max(5000).describe("Message about the failure."),
          externalExecutionId: z.string().optional().describe("External ID of the failed run."),
        })
        .describe("Details about the failure of a job."),
    }),
    handler: (input, client) =>
      client.putJobFailureResult(input as PutJobFailureResultInput),
  }),
  defineTool({
    name: "PutJobSuccessResult",
    description: "Reports the success of a job to the pipeline.",
    inputSchema: z.object({
      jobId: jobIdSchema,
      currentRevision: jsonObjectSchema.optional(),
      continuationToken: z
        .string()
        .min(1)
        .max(2048)
        .optional()
        .describe("Token identifying the running instance of the action."),
      executionDetails: jsonObjectSchema.optional(),
      outputVariables: stringMapSchema.optional(),
    }),
    handler: (input, client) =>
      client.putJobSuccessResult(input as PutJobSuccessResultInput),
  }),
  defineTool({
    name: "PutThirdPartyJobFailureResult",
    description: "Reports the failure of a third party job.",
    inputSchema: z.object({
      jobId: thirdPartyJobIdSchema,
      clientToken: clientTokenSchema,
      failureDetails: z
        .object({
          type: z
            .enum([
              "JobFailed",
              "ConfigurationError",
              "PermissionError",
              "RevisionOutOfSync",
              "RevisionUnavailable",
              "SystemUnavailable",
            ])
            .describe("Type of the failure."),
          message: z.string().min(1).max(5000).describe("Message about the failure."),
          externalExecutionId: z.string().optional().describe("External ID of the failed run."),
        })
        .describe("Details about the failure of a job."),
    }),
    handler: (input, client) =>
      client.putThirdPartyJobFailureResult(input as PutThirdPartyJobFailureResultInput),
  }),
  defineTool({
    name: "PutThirdPartyJobSuccessResult",
    description: "Reports the success of a third party job.",
    inputSchema: z.object({
      jobId: thirdPartyJobIdSchema,
      clientToken: clientTokenSchema,
      currentRevision: jsonObjectSchema.optional(),
      continuationToken: z.string().min(1).max(2048).optional(),
      executionDetails: jsonObjectSchema.optional(),
    }),
    handler: (input, client) =>
      client.putThirdPartyJobSuccessResult(input as PutThirdPartyJobSuccessResultInput),
  }),
  defineTool({
    name: "PutWebhook",
    description: "Defines a webhook and returns a unique webhook URL.",
    inputSchema: z.object({
      webhook: z
        .object({
          name: z.string().min(1).max(100).describe("Name of the webhook."),
          targetPipeline: pipelineNameSchema,
          targetAction: actionNameSchema,
          filters: z.array(jsonObjectSchema).max(5).describe("Rules applied to the webhook payload."),
          authentication: z
            .enum(["GITHUB_HMAC", "IP", "UNAUTHENTICATED"])
            .describe("Authentication applied to incoming webhook requests."),
          authenticationConfiguration: jsonObjectSchema,
        })
        .describe("Webhook definition bound to a pipeline source action."),
      tags: tagListSchema.optional(),
    }),
    handler: (input, client) => client.putWebhook(input as PutWebhookInput),
  }),
  defineTool({
    name: "RegisterWebhookWithThirdParty",
    description: "Configures a connection between a webhook and an external tool.",
    inputSchema: z.object({
      webhookName: z
        .string()
        .min(1)
        .max(100)
        .optional()
        .describe("Name of an existing webhook to register."),
    }),
    handler: (input, client) =>
      client.registerWebhookWithThirdParty(
        input as RegisterWebhookWithThirdPartyInput
      ),
  }),
  defineTool({
    name: "RetryStageExecution",
    description: "Resumes the pipeline execution by retrying the last failed actions in a stage.",
    inputSchema: z.object({
      pipelineName: pipelineNameSchema,
      stageName: stageNameSchema,
      pipelineExecutionId: z
        .string()
        .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
        .describe("ID of the pipeline execution in the failed stage."),
      retryMode: z
        .enum(["FAILED_ACTIONS"])
        .describe("Scope of the retry attempt; only FAILED_ACTIONS is supported."),
    }),
    handler: (input, client) =>
      client.retryStageExecution(input as RetryStageExecutionInput),
  }),
  defineTool({
    name: "StartPipelineExecution",
    description: "Starts the specified pipeline on the latest source revision.",
    inputSchema: z.object({
      name: pipelineNameSchema,
      clientRequestToken: z
        .string()
        .min(1)
        .max(128)
        .regex(/^[a-zA-Z0-9-]+$/)
        .optional()
        .describe("Idempotency token identifying a unique execution request."),
    }),
    handler: (input, client) =>
      client.startPipelineExecution(input as StartPipelineExecutionInput),
  }),
  defineTool({
    name: "StopPipelineExecution",
    description: "Stops the specified pipeline execution.",
    inputSchema: z.object({
      pipelineName: pipelineNameSchema,
      pipelineExecutionId: z
        .string()
        .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
        .describe("ID of the pipeline execution to stop."),
      abandon: z
        .boolean()
        .optional()
        .describe("Abandon rather than finish in-progress actions."),
      reason: z
        .string()
        .max(200)
        .optional()
        .describe("Comment explaining why the pipeline was stopped."),
    }),
    handler: (input, client) =>
      client.stopPipelineExecution(input as StopPipelineExecutionInput),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds to or modifies the tags of the given resource.",
    inputSchema: z.object({ resourceArn: resourceArnSchema, tags: tagListSchema }),
    handler: (input, client) => client.tagResource(input as TagResourceInput),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from an AWS resource.",
    inputSchema: z.object({ resourceArn: resourceArnSchema, tagKeys: tagKeyListSchema }),
    handler: (input, client) => client.untagResource(input as UntagResourceInput),
  }),
  defineTool({
    name: "UpdateActionType",
    description: "Updates an action type created with a supported integration model.",
    inputSchema: z.object({ actionType: jsonObjectSchema }),
    handler: (input, client) => client.updateActionType(input as UpdateActionTypeInput),
  }),
  defineTool({
    name: "UpdatePipeline",
    description: "Updates a specified pipeline with edits or changes to its structure.",
    inputSchema: z.object({ pipeline: pipelineDeclarationSchema }),
    handler: (input, client) => client.updatePipeline(input as UpdatePipelineInput),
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
  client?: CodePipelineClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
