/**
 * Semantic MCP server for the Amazon Inspector API (2016-02-16).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  InspectorClient,
  type AddAttributesToFindingsRequest,
  type CreateAssessmentTargetRequest,
  type CreateAssessmentTemplateRequest,
  type CreateExclusionsPreviewRequest,
  type CreateResourceGroupRequest,
  type DeleteAssessmentRunRequest,
  type DeleteAssessmentTargetRequest,
  type DeleteAssessmentTemplateRequest,
  type DescribeAssessmentRunsRequest,
  type DescribeAssessmentTargetsRequest,
  type DescribeAssessmentTemplatesRequest,
  type DescribeExclusionsRequest,
  type DescribeFindingsRequest,
  type DescribeResourceGroupsRequest,
  type DescribeRulesPackagesRequest,
  type GetAssessmentReportRequest,
  type GetExclusionsPreviewRequest,
  type GetTelemetryMetadataRequest,
  type JsonObject,
  type ListAssessmentRunAgentsRequest,
  type ListAssessmentRunsRequest,
  type ListAssessmentTargetsRequest,
  type ListAssessmentTemplatesRequest,
  type ListEventSubscriptionsRequest,
  type ListExclusionsRequest,
  type ListFindingsRequest,
  type ListRulesPackagesRequest,
  type ListTagsForResourceRequest,
  type PreviewAgentsRequest,
  type RegisterCrossAccountAccessRoleRequest,
  type RemoveAttributesFromFindingsRequest,
  type SetTagsForResourceRequest,
  type StartAssessmentRunRequest,
  type StopAssessmentRunRequest,
  type SubscribeToEventRequest,
  type UnsubscribeFromEventRequest,
  type UpdateAssessmentTargetRequest,
} from "./client";

const TARGET_PREFIX = "InspectorService.";

/** Builds the OpenAPI path template for a JSON-RPC style Inspector operation. */
function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}${operationId}`;
}

/* -------------------------------------------------------------------------- */
/* Shared schemas                                                              */
/* -------------------------------------------------------------------------- */

const arnSchema = z
  .string()
  .min(1)
  .max(300)
  .describe("Amazon Resource Name (ARN) identifying the resource.");

const attributeSchema = z
  .object({
    key: z.string().min(1).max(128).describe("The attribute key."),
    value: z.string().min(1).max(256).describe("The value assigned to the attribute key.").optional(),
  })
  .describe("A system- or user-defined key/value attribute.");

const tagSchema = z
  .object({
    key: z.string().min(1).max(128).describe("A tag key."),
    value: z.string().min(1).max(256).describe("A value assigned to the tag key.").optional(),
  })
  .describe("A key/value tag.");

const localeSchema = z
  .enum(["EN_US"])
  .describe("Locale used to translate titles, descriptions and recommendations.")
  .optional();

const nextTokenSchema = z
  .string()
  .min(1)
  .max(300)
  .describe("Pagination token returned by a previous call.")
  .optional();

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(500)
  .describe("Maximum number of items to return in the response.")
  .optional();

const paginationShape = {
  nextToken: nextTokenSchema,
  maxResults: maxResultsSchema,
};

const agentFilterSchema = z
  .object({
    agentHealths: z
      .array(z.enum(["HEALTHY", "UNHEALTHY", "UNKNOWN"]))
      .min(0)
      .max(10)
      .describe("Current health state of the agent."),
    agentHealthCodes: z
      .array(z.enum(["IDLE", "RUNNING", "SHUTDOWN", "UNHEALTHY", "THROTTLED", "UNKNOWN"]))
      .min(0)
      .max(10)
      .describe("Detailed health state of the agent."),
  })
  .describe("Filter that narrows the agents returned for an assessment run.");

const timestampRangeSchema = z
  .object({
    beginDate: z.string().describe("The minimum value of the timestamp range.").optional(),
    endDate: z.string().describe("The maximum value of the timestamp range.").optional(),
  })
  .describe("Inclusive timestamp window.");

const durationRangeSchema = z
  .object({
    minSeconds: z.number().int().min(180).max(86400).describe("Minimum duration, in seconds.").optional(),
    maxSeconds: z.number().int().min(180).max(86400).describe("Maximum duration, in seconds.").optional(),
  })
  .describe("Inclusive duration window in seconds.");

const severitySchema = z.enum(["Low", "Medium", "High", "Informational", "Undefined"]);

const assessmentRunFilterSchema = z
  .object({
    namePattern: z.string().min(1).max(140).describe("Wildcard pattern matched against the run name.").optional(),
    states: z
      .array(
        z.enum([
          "CREATED",
          "START_DATA_COLLECTION_PENDING",
          "START_DATA_COLLECTION_IN_PROGRESS",
          "COLLECTING_DATA",
          "STOP_DATA_COLLECTION_PENDING",
          "DATA_COLLECTED",
          "START_EVALUATING_RULES_PENDING",
          "EVALUATING_RULES",
          "FAILED",
          "ERROR",
          "COMPLETED",
          "COMPLETED_WITH_ERRORS",
          "CANCELED",
        ])
      )
      .max(50)
      .describe("Assessment run states to match.")
      .optional(),
    durationRange: durationRangeSchema.optional(),
    rulesPackageArns: z.array(arnSchema).max(50).describe("Rules package ARNs to match.").optional(),
    startTimeRange: timestampRangeSchema.optional(),
    completionTimeRange: timestampRangeSchema.optional(),
    stateChangeTimeRange: timestampRangeSchema.optional(),
  })
  .describe("Filter applied when listing assessment runs.");

const assessmentTargetFilterSchema = z
  .object({
    assessmentTargetNamePattern: z
      .string()
      .min(1)
      .max(140)
      .describe("Wildcard pattern matched against the target name.")
      .optional(),
  })
  .describe("Filter applied when listing assessment targets.");

const assessmentTemplateFilterSchema = z
  .object({
    namePattern: z.string().min(1).max(140).describe("Wildcard pattern matched against the template name.").optional(),
    durationRange: durationRangeSchema.optional(),
    rulesPackageArns: z.array(arnSchema).max(50).describe("Rules package ARNs to match.").optional(),
  })
  .describe("Filter applied when listing assessment templates.");

const findingFilterSchema = z
  .object({
    agentIds: z.array(z.string().min(1).max(128)).max(99).describe("Agent IDs to match.").optional(),
    autoScalingGroups: z.array(z.string().min(1).max(256)).max(20).describe("Auto Scaling groups to match.").optional(),
    ruleNames: z.array(z.string().max(1000)).max(50).describe("Rule names to match.").optional(),
    severities: z.array(severitySchema).max(50).describe("Severities to match.").optional(),
    rulesPackageArns: z.array(arnSchema).max(50).describe("Rules package ARNs to match.").optional(),
    attributes: z.array(attributeSchema).max(50).describe("System-defined attributes to match.").optional(),
    userAttributes: z.array(attributeSchema).max(50).describe("User-defined attributes to match.").optional(),
    creationTimeRange: timestampRangeSchema.optional(),
  })
  .describe("Filter applied when listing findings.");

const inspectorEventSchema = z
  .enum([
    "ASSESSMENT_RUN_STARTED",
    "ASSESSMENT_RUN_COMPLETED",
    "ASSESSMENT_RUN_STATE_CHANGED",
    "FINDING_REPORTED",
    "OTHER",
  ])
  .describe("Inspector event delivered to an SNS topic.");

/* -------------------------------------------------------------------------- */
/* Tool plumbing                                                               */
/* -------------------------------------------------------------------------- */

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: InspectorClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly operationId: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: InspectorClient) => Promise<unknown>;
}

let sharedClient: InspectorClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): InspectorClient {
  if (sharedClient === null) {
    sharedClient = new InspectorClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: targetPath(spec.operationId),
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: InspectorClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Tools                                                                       */
/* -------------------------------------------------------------------------- */

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AddAttributesToFindings",
    description: "Assigns key/value attributes to the findings identified by their ARNs.",
    operationId: "AddAttributesToFindings",
    inputSchema: z.object({
      findingArns: z.array(arnSchema).min(1).max(10).describe("Findings that receive the attributes."),
      attributes: z.array(attributeSchema).min(0).max(10).describe("Attributes to assign."),
    }),
    handler: (input, client) =>
      client.addAttributesToFindings(input as AddAttributesToFindingsRequest),
  }),
  defineTool({
    name: "CreateAssessmentTarget",
    description: "Creates an assessment target from a resource group ARN, registering the service-linked role if needed.",
    operationId: "CreateAssessmentTarget",
    inputSchema: z.object({
      assessmentTargetName: z.string().min(1).max(140).describe("Unique name of the assessment target."),
      resourceGroupArn: arnSchema.describe("Resource group that selects the EC2 instances to assess.").optional(),
    }),
    handler: (input, client) =>
      client.createAssessmentTarget(input as CreateAssessmentTargetRequest),
  }),
  defineTool({
    name: "CreateAssessmentTemplate",
    description: "Creates an assessment template for an assessment target with a duration and rules packages.",
    operationId: "CreateAssessmentTemplate",
    inputSchema: z.object({
      assessmentTargetArn: arnSchema.describe("Assessment target the template belongs to."),
      assessmentTemplateName: z.string().min(1).max(140).describe("Unique name within the assessment target."),
      durationInSeconds: z
        .number()
        .int()
        .min(180)
        .max(86400)
        .describe("Duration of each assessment run, in seconds."),
      rulesPackageArns: z.array(arnSchema).min(0).max(50).describe("Rules packages attached to the template."),
      userAttributesForFindings: z
        .array(attributeSchema)
        .min(0)
        .max(10)
        .describe("Attributes assigned to every generated finding.")
        .optional(),
    }),
    handler: (input, client) =>
      client.createAssessmentTemplate(input as CreateAssessmentTemplateRequest),
  }),
  defineTool({
    name: "CreateExclusionsPreview",
    description: "Starts generating an exclusions preview for the specified assessment template.",
    operationId: "CreateExclusionsPreview",
    inputSchema: z.object({
      assessmentTemplateArn: arnSchema.describe("Assessment template to preview exclusions for."),
    }),
    handler: (input, client) =>
      client.createExclusionsPreview(input as CreateExclusionsPreviewRequest),
  }),
  defineTool({
    name: "CreateResourceGroup",
    description: "Creates a resource group from a set of tags that select EC2 instances.",
    operationId: "CreateResourceGroup",
    inputSchema: z.object({
      resourceGroupTags: z
        .array(
          z.object({
            key: z.string().min(1).max(128).describe("A tag key."),
            value: z.string().min(1).max(256).describe("A value assigned to the tag key.").optional(),
          })
        )
        .min(1)
        .max(10)
        .describe("Tags defining the resource group, 1 to 10 entries."),
    }),
    handler: (input, client) => client.createResourceGroup(input as CreateResourceGroupRequest),
  }),
  defineTool({
    name: "DeleteAssessmentRun",
    description: "Deletes the assessment run identified by its ARN.",
    operationId: "DeleteAssessmentRun",
    inputSchema: z.object({ assessmentRunArn: arnSchema.describe("Assessment run to delete.") }),
    handler: (input, client) => client.deleteAssessmentRun(input as DeleteAssessmentRunRequest),
  }),
  defineTool({
    name: "DeleteAssessmentTarget",
    description: "Deletes the assessment target identified by its ARN.",
    operationId: "DeleteAssessmentTarget",
    inputSchema: z.object({ assessmentTargetArn: arnSchema.describe("Assessment target to delete.") }),
    handler: (input, client) =>
      client.deleteAssessmentTarget(input as DeleteAssessmentTargetRequest),
  }),
  defineTool({
    name: "DeleteAssessmentTemplate",
    description: "Deletes the assessment template identified by its ARN.",
    operationId: "DeleteAssessmentTemplate",
    inputSchema: z.object({ assessmentTemplateArn: arnSchema.describe("Assessment template to delete.") }),
    handler: (input, client) =>
      client.deleteAssessmentTemplate(input as DeleteAssessmentTemplateRequest),
  }),
  defineTool({
    name: "DescribeAssessmentRuns",
    description: "Describes the assessment runs identified by their ARNs.",
    operationId: "DescribeAssessmentRuns",
    inputSchema: z.object({
      assessmentRunArns: z.array(arnSchema).min(1).max(10).describe("Assessment runs to describe."),
    }),
    handler: (input, client) =>
      client.describeAssessmentRuns(input as DescribeAssessmentRunsRequest),
  }),
  defineTool({
    name: "DescribeAssessmentTargets",
    description: "Describes the assessment targets identified by their ARNs.",
    operationId: "DescribeAssessmentTargets",
    inputSchema: z.object({
      assessmentTargetArns: z.array(arnSchema).min(1).max(10).describe("Assessment targets to describe."),
    }),
    handler: (input, client) =>
      client.describeAssessmentTargets(input as DescribeAssessmentTargetsRequest),
  }),
  defineTool({
    name: "DescribeAssessmentTemplates",
    description: "Describes the assessment templates identified by their ARNs.",
    operationId: "DescribeAssessmentTemplates",
    inputSchema: z.object({
      assessmentTemplateArns: z.array(arnSchema).min(1).max(10).describe("Assessment templates to describe."),
    }),
    handler: (input, client) =>
      client.describeAssessmentTemplates(input as DescribeAssessmentTemplatesRequest),
  }),
  defineTool({
    name: "DescribeCrossAccountAccessRole",
    description: "Describes the IAM role that lets Amazon Inspector access this AWS account.",
    operationId: "DescribeCrossAccountAccessRole",
    inputSchema: z.object({}),
    handler: (_input, client) => client.describeCrossAccountAccessRole(),
  }),
  defineTool({
    name: "DescribeExclusions",
    description: "Describes the exclusions identified by their ARNs.",
    operationId: "DescribeExclusions",
    inputSchema: z.object({
      exclusionArns: z.array(arnSchema).min(1).max(100).describe("Exclusions to describe."),
      locale: localeSchema,
    }),
    handler: (input, client) => client.describeExclusions(input as DescribeExclusionsRequest),
  }),
  defineTool({
    name: "DescribeFindings",
    description: "Describes the findings identified by their ARNs.",
    operationId: "DescribeFindings",
    inputSchema: z.object({
      findingArns: z.array(arnSchema).min(1).max(10).describe("Findings to describe."),
      locale: localeSchema,
    }),
    handler: (input, client) => client.describeFindings(input as DescribeFindingsRequest),
  }),
  defineTool({
    name: "DescribeResourceGroups",
    description: "Describes the resource groups identified by their ARNs.",
    operationId: "DescribeResourceGroups",
    inputSchema: z.object({
      resourceGroupArns: z.array(arnSchema).min(1).max(10).describe("Resource groups to describe."),
    }),
    handler: (input, client) =>
      client.describeResourceGroups(input as DescribeResourceGroupsRequest),
  }),
  defineTool({
    name: "DescribeRulesPackages",
    description: "Describes the rules packages identified by their ARNs.",
    operationId: "DescribeRulesPackages",
    inputSchema: z.object({
      rulesPackageArns: z.array(arnSchema).min(1).max(10).describe("Rules packages to describe."),
      locale: localeSchema,
    }),
    handler: (input, client) =>
      client.describeRulesPackages(input as DescribeRulesPackagesRequest),
  }),
  defineTool({
    name: "GetAssessmentReport",
    description: "Generates an HTML or PDF assessment report for an assessment run.",
    operationId: "GetAssessmentReport",
    inputSchema: z.object({
      assessmentRunArn: arnSchema.describe("Assessment run to report on."),
      reportFileFormat: z.enum(["HTML", "PDF"]).describe("File format of the report."),
      reportType: z.enum(["FINDING", "FULL"]).describe("Whether to report findings only or the full run."),
    }),
    handler: (input, client) =>
      client.getAssessmentReport(input as GetAssessmentReportRequest),
  }),
  defineTool({
    name: "GetExclusionsPreview",
    description: "Retrieves the exclusions preview identified by a preview token.",
    operationId: "GetExclusionsPreview",
    inputSchema: z.object({
      assessmentTemplateArn: arnSchema.describe("Assessment template the preview belongs to."),
      previewToken: z
        .string()
        .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
        .describe("Unique identifier of the exclusions preview."),
      nextToken: nextTokenSchema,
      maxResults: maxResultsSchema,
      locale: localeSchema,
    }),
    handler: (input, client) =>
      client.getExclusionsPreview(input as GetExclusionsPreviewRequest),
  }),
  defineTool({
    name: "GetTelemetryMetadata",
    description: "Returns the telemetry data collected for the specified assessment run.",
    operationId: "GetTelemetryMetadata",
    inputSchema: z.object({ assessmentRunArn: arnSchema.describe("Assessment run to inspect.") }),
    handler: (input, client) =>
      client.getTelemetryMetadata(input as GetTelemetryMetadataRequest),
  }),
  defineTool({
    name: "ListAssessmentRunAgents",
    description: "Lists the agents of the specified assessment runs.",
    operationId: "ListAssessmentRunAgents",
    inputSchema: z.object({
      assessmentRunArn: arnSchema.describe("Assessment run whose agents are listed."),
      filter: agentFilterSchema.optional(),
      nextToken: nextTokenSchema,
      maxResults: maxResultsSchema,
    }),
    handler: (input, client) =>
      client.listAssessmentRunAgents(input as ListAssessmentRunAgentsRequest),
  }),
  defineTool({
    name: "ListAssessmentRuns",
    description: "Lists the assessment runs of the specified assessment templates.",
    operationId: "ListAssessmentRuns",
    inputSchema: z.object({
      assessmentTemplateArns: z
        .array(arnSchema)
        .min(0)
        .max(50)
        .describe("Assessment templates whose runs are listed.")
        .optional(),
      filter: assessmentRunFilterSchema.optional(),
      nextToken: nextTokenSchema,
      maxResults: maxResultsSchema,
    }),
    handler: (input, client) => client.listAssessmentRuns(input as ListAssessmentRunsRequest),
  }),
  defineTool({
    name: "ListAssessmentTargets",
    description: "Lists the assessment target ARNs in this AWS account and region.",
    operationId: "ListAssessmentTargets",
    inputSchema: z.object({
      filter: assessmentTargetFilterSchema.optional(),
      nextToken: nextTokenSchema,
      maxResults: maxResultsSchema,
    }),
    handler: (input, client) =>
      client.listAssessmentTargets(input as ListAssessmentTargetsRequest),
  }),
  defineTool({
    name: "ListAssessmentTemplates",
    description: "Lists the assessment templates of the specified assessment targets.",
    operationId: "ListAssessmentTemplates",
    inputSchema: z.object({
      assessmentTargetArns: z
        .array(arnSchema)
        .min(0)
        .max(50)
        .describe("Assessment targets whose templates are listed.")
        .optional(),
      filter: assessmentTemplateFilterSchema.optional(),
      nextToken: nextTokenSchema,
      maxResults: maxResultsSchema,
    }),
    handler: (input, client) =>
      client.listAssessmentTemplates(input as ListAssessmentTemplatesRequest),
  }),
  defineTool({
    name: "ListEventSubscriptions",
    description: "Lists the SNS event subscriptions of an assessment template.",
    operationId: "ListEventSubscriptions",
    inputSchema: z.object({
      resourceArn: arnSchema.describe("Assessment template whose subscriptions are listed.").optional(),
      nextToken: nextTokenSchema,
      maxResults: maxResultsSchema,
    }),
    handler: (input, client) =>
      client.listEventSubscriptions(input as ListEventSubscriptionsRequest),
  }),
  defineTool({
    name: "ListExclusions",
    description: "Lists the exclusions generated by the specified assessment run.",
    operationId: "ListExclusions",
    inputSchema: z.object({
      assessmentRunArn: arnSchema.describe("Assessment run that generated the exclusions."),
      nextToken: nextTokenSchema,
      maxResults: maxResultsSchema,
    }),
    handler: (input, client) => client.listExclusions(input as ListExclusionsRequest),
  }),
  defineTool({
    name: "ListFindings",
    description: "Lists findings generated by the specified assessment runs.",
    operationId: "ListFindings",
    inputSchema: z.object({
      assessmentRunArns: z
        .array(arnSchema)
        .min(0)
        .max(50)
        .describe("Assessment runs whose findings are listed.")
        .optional(),
      filter: findingFilterSchema.optional(),
      nextToken: nextTokenSchema,
      maxResults: maxResultsSchema,
    }),
    handler: (input, client) => client.listFindings(input as ListFindingsRequest),
  }),
  defineTool({
    name: "ListRulesPackages",
    description: "Lists all available Amazon Inspector rules packages.",
    operationId: "ListRulesPackages",
    inputSchema: z.object({ nextToken: nextTokenSchema, maxResults: maxResultsSchema }),
    handler: (input, client) => client.listRulesPackages(input as ListRulesPackagesRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags of the specified assessment template.",
    operationId: "ListTagsForResource",
    inputSchema: z.object({ resourceArn: arnSchema.describe("Assessment template whose tags are listed.") }),
    handler: (input, client) =>
      client.listTagsForResource(input as ListTagsForResourceRequest),
  }),
  defineTool({
    name: "PreviewAgents",
    description: "Previews the agents installed on the EC2 instances of an assessment target.",
    operationId: "PreviewAgents",
    inputSchema: z.object({
      previewAgentsArn: arnSchema.describe("Assessment target whose agents are previewed."),
      nextToken: nextTokenSchema,
      maxResults: maxResultsSchema,
    }),
    handler: (input, client) => client.previewAgents(input as PreviewAgentsRequest),
  }),
  defineTool({
    name: "RegisterCrossAccountAccessRole",
    description: "Registers the IAM role that grants Amazon Inspector access to AWS services.",
    operationId: "RegisterCrossAccountAccessRole",
    inputSchema: z.object({ roleArn: arnSchema.describe("IAM role ARN used by Amazon Inspector.") }),
    handler: (input, client) =>
      client.registerCrossAccountAccessRole(input as RegisterCrossAccountAccessRoleRequest),
  }),
  defineTool({
    name: "RemoveAttributesFromFindings",
    description: "Removes the given attribute keys from the specified findings.",
    operationId: "RemoveAttributesFromFindings",
    inputSchema: z.object({
      findingArns: z.array(arnSchema).min(1).max(10).describe("Findings to modify."),
      attributeKeys: z
        .array(z.string().min(1).max(128))
        .min(0)
        .max(10)
        .describe("Attribute keys to remove."),
    }),
    handler: (input, client) =>
      client.removeAttributesFromFindings(input as RemoveAttributesFromFindingsRequest),
  }),
  defineTool({
    name: "SetTagsForResource",
    description: "Sets tags on the specified assessment template.",
    operationId: "SetTagsForResource",
    inputSchema: z.object({
      resourceArn: arnSchema.describe("Assessment template that receives the tags."),
      tags: z.array(tagSchema).min(0).max(10).describe("Tags to set.").optional(),
    }),
    handler: (input, client) => client.setTagsForResource(input as SetTagsForResourceRequest),
  }),
  defineTool({
    name: "StartAssessmentRun",
    description: "Starts an assessment run for the specified assessment template.",
    operationId: "StartAssessmentRun",
    inputSchema: z.object({
      assessmentTemplateArn: arnSchema.describe("Assessment template to run."),
      assessmentRunName: z
        .string()
        .min(1)
        .max(140)
        .describe("Unique name for the assessment run.")
        .optional(),
    }),
    handler: (input, client) => client.startAssessmentRun(input as StartAssessmentRunRequest),
  }),
  defineTool({
    name: "StopAssessmentRun",
    description: "Stops the specified assessment run, optionally skipping results evaluation.",
    operationId: "StopAssessmentRun",
    inputSchema: z.object({
      assessmentRunArn: arnSchema.describe("Assessment run to stop."),
      stopAction: z
        .enum(["START_EVALUATION", "SKIP_EVALUATION"])
        .describe("Whether to evaluate results or cancel the run immediately.")
        .optional(),
    }),
    handler: (input, client) => client.stopAssessmentRun(input as StopAssessmentRunRequest),
  }),
  defineTool({
    name: "SubscribeToEvent",
    description: "Sends SNS notifications about an event on an assessment template to a topic.",
    operationId: "SubscribeToEvent",
    inputSchema: z.object({
      resourceArn: arnSchema.describe("Assessment template that produces the event."),
      event: inspectorEventSchema,
      topicArn: arnSchema.describe("SNS topic that receives the notifications."),
    }),
    handler: (input, client) => client.subscribeToEvent(input as SubscribeToEventRequest),
  }),
  defineTool({
    name: "UnsubscribeFromEvent",
    description: "Stops sending SNS notifications about an event on an assessment template.",
    operationId: "UnsubscribeFromEvent",
    inputSchema: z.object({
      resourceArn: arnSchema.describe("Assessment template that produces the event."),
      event: inspectorEventSchema,
      topicArn: arnSchema.describe("SNS topic that received the notifications."),
    }),
    handler: (input, client) =>
      client.unsubscribeFromEvent(input as UnsubscribeFromEventRequest),
  }),
  defineTool({
    name: "UpdateAssessmentTarget",
    description: "Updates the name or resource group of the specified assessment target.",
    operationId: "UpdateAssessmentTarget",
    inputSchema: z.object({
      assessmentTargetArn: arnSchema.describe("Assessment target to update."),
      assessmentTargetName: z.string().min(1).max(140).describe("New name of the assessment target."),
      resourceGroupArn: arnSchema.describe("Resource group to associate instead.").optional(),
    }),
    handler: (input, client) =>
      client.updateAssessmentTarget(input as UpdateAssessmentTargetRequest),
  }),
];

/* -------------------------------------------------------------------------- */
/* MCP helpers                                                                 */
/* -------------------------------------------------------------------------- */

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: InspectorClient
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

/* -------------------------------------------------------------------------- */
/* Hardening pass                                                              */
/* -------------------------------------------------------------------------- */

/*
 * Module imports are hoisted wherever they appear in a module, so these two
 * stay next to the code that uses them instead of disturbing the block above.
 */
import { jsonSafety } from "./guard";
import { guardToolInput } from "./mcp-safety";
import { scrubError } from "./redact";

/** Writable view of a tool, used only by the hardening pass below. */
interface HardenableTool {
  inputSchema: z.ZodTypeAny;
  handler: (input: unknown, client?: InspectorClient) => Promise<unknown>;
}

/**
 * Cheap pre-check that runs before a tool's real schema: it walks the raw
 * input iteratively and rejects a payload that is too deep, too large or that
 * carries prototype-polluting keys. Doing it first matters, because a deeply
 * nested payload would otherwise exhaust the stack inside the recursive
 * schema parser itself.
 */
const inputGuard = z.unknown().superRefine((value: unknown, ctx: z.RefinementCtx) => {
  const reason = jsonSafety(value);
  if (reason !== null) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Unsafe MCP input rejected: ${reason}` });
  }
});

for (const tool of MCP_TOOLS as unknown as HardenableTool[]) {
  const baseSchema = tool.inputSchema;
  const baseHandler = tool.handler;
  tool.inputSchema = inputGuard.pipe(baseSchema);
  tool.handler = async (input: unknown, client?: InspectorClient): Promise<unknown> => {
    guardToolInput(input);
    try {
      return await baseHandler(input, client);
    } catch (error) {
      throw scrubError(error);
    }
  };
}
