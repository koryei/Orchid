/**
 * Semantic MCP server for Amazon CloudWatch Application Insights
 * (2018-11-25).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ApplicationInsightsClient,
  type AddWorkloadRequest,
  type CreateApplicationRequest,
  type CreateComponentRequest,
  type CreateLogPatternRequest,
  type DeleteApplicationRequest,
  type DeleteComponentRequest,
  type DeleteLogPatternRequest,
  type DescribeApplicationRequest,
  type DescribeComponentConfigurationRecommendationRequest,
  type DescribeComponentConfigurationRequest,
  type DescribeComponentRequest,
  type DescribeLogPatternRequest,
  type DescribeObservationRequest,
  type DescribeProblemObservationsRequest,
  type DescribeProblemRequest,
  type DescribeWorkloadRequest,
  type JsonObject,
  type ListApplicationsRequest,
  type ListComponentsRequest,
  type ListConfigurationHistoryRequest,
  type ListLogPatternSetsRequest,
  type ListLogPatternsRequest,
  type ListProblemsRequest,
  type ListTagsForResourceRequest,
  type ListWorkloadsRequest,
  type RemoveWorkloadRequest,
  type TagResourceRequest,
  type UntagResourceRequest,
  type UpdateApplicationRequest,
  type UpdateComponentConfigurationRequest,
  type UpdateComponentRequest,
  type UpdateLogPatternRequest,
  type UpdateProblemRequest,
  type UpdateWorkloadRequest,
} from "./client";

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Name of the resource group that identifies the application.");

const componentNameSchema = z
  .string()
  .min(1)
  .max(1011)
  .describe("Name of the component, or its resource ARN.");

const accountIdSchema = z
  .string()
  .regex(/^\d{12}$/)
  .describe("12 digit AWS account ID; defaults to the caller's account when omitted.");

const tierSchema = z
  .string()
  .min(1)
  .max(50)
  .describe("Stack tier, e.g. DOT_NET_WEB, SQL_SERVER or DEFAULT.");

const paginationSchema = {
  MaxResults: z
    .number()
    .int()
    .min(1)
    .max(40)
    .optional()
    .describe("Maximum number of items to return, between 1 and 40."),
  NextToken: z
    .string()
    .min(1)
    .max(1024)
    .optional()
    .describe("Opaque pagination token from a previous truncated response."),
};

const patternSetNameSchema = z
  .string()
  .min(1)
  .max(30)
  .describe("Name of the log pattern set.");

const patternNameSchema = z.string().min(1).max(50).describe("Name of the log pattern.");

const patternSchema = z
  .string()
  .min(1)
  .max(50)
  .describe("DFA compatible regular expression for the log pattern.");

const rankSchema = z
  .number()
  .int()
  .describe("Rank between 1 and 1,000,000; lower ranks match first.");

const workloadIdSchema = z
  .string()
  .min(38)
  .max(38)
  .describe("Workload ID such as w-0123456789abcdef0.");

const workloadConfigurationSchema = z
  .object({
    WorkloadName: z.string().min(1).max(8).optional().describe("Name of the workload."),
    Tier: tierSchema.optional(),
    Configuration: z
      .string()
      .min(1)
      .max(10000)
      .optional()
      .describe("Escaped JSON configuration of the workload."),
  })
  .describe("Configuration of the workload.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Tag key."),
    Value: z.string().min(0).max(256).describe("Tag value."),
  })
  .describe("A tag key/value pair.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(1011)
  .describe("Amazon Resource Name of the application.");

const resourceGroupBody = {
  ResourceGroupName: resourceGroupNameSchema,
  AccountId: accountIdSchema.optional(),
};

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ApplicationInsightsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ApplicationInsightsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: ApplicationInsightsClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: ApplicationInsightsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ApplicationInsightsClient {
  if (sharedClient === null) {
    sharedClient = new ApplicationInsightsClient();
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
    handler: (input: unknown, client?: ApplicationInsightsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

const TARGET = "EC2WindowsBarleyService";

function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET}.${operationId}`;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AddWorkload",
    description: "Adds a workload to a component. Each component can have at most five workloads.",
    method: "POST",
    path: targetPath("AddWorkload"),
    inputSchema: z.object({
      ResourceGroupName: resourceGroupNameSchema,
      ComponentName: componentNameSchema,
      WorkloadConfiguration: workloadConfigurationSchema,
    }),
    handler: (input, client) => client.addWorkload(input as AddWorkloadRequest),
  }),
  defineTool({
    name: "CreateApplication",
    description: "Adds an application that is created from a resource group.",
    method: "POST",
    path: targetPath("CreateApplication"),
    inputSchema: z.object({
      ResourceGroupName: resourceGroupNameSchema.optional(),
      OpsCenterEnabled: z.boolean().optional().describe("Create opsItems for detected problems."),
      CWEMonitorEnabled: z.boolean().optional().describe("Listen to CloudWatch events."),
      OpsItemSNSTopicArn: z.string().min(20).max(300).optional().describe("SNS topic ARN."),
      Tags: z.array(tagSchema).max(200).optional().describe("Tags to add to the application."),
      AutoConfigEnabled: z.boolean().optional().describe("Auto-configure unmonitored resources."),
      AutoCreate: z.boolean().optional().describe("Apply recommended configurations."),
      GroupingType: z
        .enum(["ACCOUNT_BASED"])
        .optional()
        .describe("Create an account-based application instead of a resource-group one."),
    }),
    handler: (input, client) => client.createApplication(input as CreateApplicationRequest),
  }),
  defineTool({
    name: "CreateComponent",
    description: "Creates a custom component by grouping similar standalone instances to monitor.",
    method: "POST",
    path: targetPath("CreateComponent"),
    inputSchema: z.object({
      ResourceGroupName: resourceGroupNameSchema,
      ComponentName: componentNameSchema,
      ResourceList: z.array(z.string()).describe("Resource ARNs that belong to the component."),
    }),
    handler: (input, client) => client.createComponent(input as CreateComponentRequest),
  }),
  defineTool({
    name: "CreateLogPattern",
    description: "Adds a log pattern to a LogPatternSet.",
    method: "POST",
    path: targetPath("CreateLogPattern"),
    inputSchema: z.object({
      ResourceGroupName: resourceGroupNameSchema,
      PatternSetName: patternSetNameSchema,
      PatternName: patternNameSchema,
      Pattern: patternSchema,
      Rank: rankSchema,
    }),
    handler: (input, client) => client.createLogPattern(input as CreateLogPatternRequest),
  }),
  defineTool({
    name: "DeleteApplication",
    description:
      "Removes the specified application from monitoring. Does not delete the application.",
    method: "POST",
    path: targetPath("DeleteApplication"),
    inputSchema: z.object({ ResourceGroupName: resourceGroupNameSchema }),
    handler: (input, client) => client.deleteApplication(input as DeleteApplicationRequest),
  }),
  defineTool({
    name: "DeleteComponent",
    description:
      "Ungroups a custom component, removing its monitors and reverting instances to standalone.",
    method: "POST",
    path: targetPath("DeleteComponent"),
    inputSchema: z.object({
      ResourceGroupName: resourceGroupNameSchema,
      ComponentName: componentNameSchema,
    }),
    handler: (input, client) => client.deleteComponent(input as DeleteComponentRequest),
  }),
  defineTool({
    name: "DeleteLogPattern",
    description: "Removes the specified log pattern from a LogPatternSet.",
    method: "POST",
    path: targetPath("DeleteLogPattern"),
    inputSchema: z.object({
      ResourceGroupName: resourceGroupNameSchema,
      PatternSetName: patternSetNameSchema,
      PatternName: patternNameSchema,
    }),
    handler: (input, client) => client.deleteLogPattern(input as DeleteLogPatternRequest),
  }),
  defineTool({
    name: "DescribeApplication",
    description: "Describes the application.",
    method: "POST",
    path: targetPath("DescribeApplication"),
    inputSchema: z.object(resourceGroupBody),
    handler: (input, client) => client.describeApplication(input as DescribeApplicationRequest),
  }),
  defineTool({
    name: "DescribeComponent",
    description: "Describes a component and lists the resources that are grouped together in it.",
    method: "POST",
    path: targetPath("DescribeComponent"),
    inputSchema: z.object({
      ResourceGroupName: resourceGroupNameSchema,
      ComponentName: componentNameSchema,
      AccountId: accountIdSchema.optional(),
    }),
    handler: (input, client) => client.describeComponent(input as DescribeComponentRequest),
  }),
  defineTool({
    name: "DescribeComponentConfiguration",
    description: "Describes the monitoring configuration of the component.",
    method: "POST",
    path: targetPath("DescribeComponentConfiguration"),
    inputSchema: z.object({
      ResourceGroupName: resourceGroupNameSchema,
      ComponentName: componentNameSchema,
      AccountId: accountIdSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeComponentConfiguration(input as DescribeComponentConfigurationRequest),
  }),
  defineTool({
    name: "DescribeComponentConfigurationRecommendation",
    description: "Describes the recommended monitoring configuration of the component.",
    method: "POST",
    path: targetPath("DescribeComponentConfigurationRecommendation"),
    inputSchema: z.object({
      ResourceGroupName: resourceGroupNameSchema,
      ComponentName: componentNameSchema,
      Tier: tierSchema,
      RecommendationType: z
        .enum(["INFRA_ONLY", "WORKLOAD_ONLY", "ALL"])
        .optional()
        .describe("The recommended configuration type."),
    }),
    handler: (input, client) =>
      client.describeComponentConfigurationRecommendation(
        input as DescribeComponentConfigurationRecommendationRequest
      ),
  }),
  defineTool({
    name: "DescribeLogPattern",
    description: "Describe a specific log pattern from a LogPatternSet.",
    method: "POST",
    path: targetPath("DescribeLogPattern"),
    inputSchema: z.object({
      ResourceGroupName: resourceGroupNameSchema,
      PatternSetName: patternSetNameSchema,
      PatternName: patternNameSchema,
      AccountId: accountIdSchema.optional(),
    }),
    handler: (input, client) => client.describeLogPattern(input as DescribeLogPatternRequest),
  }),
  defineTool({
    name: "DescribeObservation",
    description: "Describes an anomaly or error with the application.",
    method: "POST",
    path: targetPath("DescribeObservation"),
    inputSchema: z.object({
      ObservationId: z.string().min(38).max(38).describe("ID of the observation."),
      AccountId: accountIdSchema.optional(),
    }),
    handler: (input, client) => client.describeObservation(input as DescribeObservationRequest),
  }),
  defineTool({
    name: "DescribeProblem",
    description: "Describes an application problem.",
    method: "POST",
    path: targetPath("DescribeProblem"),
    inputSchema: z.object({
      ProblemId: z.string().min(38).max(38).describe("ID of the problem."),
      AccountId: accountIdSchema.optional(),
    }),
    handler: (input, client) => client.describeProblem(input as DescribeProblemRequest),
  }),
  defineTool({
    name: "DescribeProblemObservations",
    description: "Describes the anomalies or errors associated with the problem.",
    method: "POST",
    path: targetPath("DescribeProblemObservations"),
    inputSchema: z.object({
      ProblemId: z.string().min(38).max(38).describe("ID of the problem."),
      AccountId: accountIdSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeProblemObservations(input as DescribeProblemObservationsRequest),
  }),
  defineTool({
    name: "DescribeWorkload",
    description: "Describes a workload and its configuration.",
    method: "POST",
    path: targetPath("DescribeWorkload"),
    inputSchema: z.object({
      ResourceGroupName: resourceGroupNameSchema,
      ComponentName: componentNameSchema,
      WorkloadId: workloadIdSchema,
      AccountId: accountIdSchema.optional(),
    }),
    handler: (input, client) => client.describeWorkload(input as DescribeWorkloadRequest),
  }),
  defineTool({
    name: "ListApplications",
    description: "Lists the IDs of the applications that you are monitoring.",
    method: "POST",
    path: targetPath("ListApplications"),
    inputSchema: z.object({
      ...paginationSchema,
      AccountId: accountIdSchema.optional(),
    }),
    handler: (input, client) => client.listApplications(input as ListApplicationsRequest),
  }),
  defineTool({
    name: "ListComponents",
    description: "Lists the auto-grouped, standalone, and custom components of the application.",
    method: "POST",
    path: targetPath("ListComponents"),
    inputSchema: z.object({
      ResourceGroupName: resourceGroupNameSchema,
      ...paginationSchema,
      AccountId: accountIdSchema.optional(),
    }),
    handler: (input, client) => client.listComponents(input as ListComponentsRequest),
  }),
  defineTool({
    name: "ListConfigurationHistory",
    description: "Lists the INFO, WARN, and ERROR events for periodic configuration updates.",
    method: "POST",
    path: targetPath("ListConfigurationHistory"),
    inputSchema: z.object({
      ResourceGroupName: resourceGroupNameSchema.optional(),
      StartTime: z.string().optional().describe("Start time of the events, ISO-8601."),
      EndTime: z.string().optional().describe("End time of the events, ISO-8601."),
      EventStatus: z
        .enum(["INFO", "WARN", "ERROR"])
        .optional()
        .describe("Status of the configuration update event."),
      ...paginationSchema,
      AccountId: accountIdSchema.optional(),
    }),
    handler: (input, client) =>
      client.listConfigurationHistory(input as ListConfigurationHistoryRequest),
  }),
  defineTool({
    name: "ListLogPatternSets",
    description: "Lists the log pattern sets in the specific application.",
    method: "POST",
    path: targetPath("ListLogPatternSets"),
    inputSchema: z.object({
      ResourceGroupName: resourceGroupNameSchema,
      ...paginationSchema,
      AccountId: accountIdSchema.optional(),
    }),
    handler: (input, client) => client.listLogPatternSets(input as ListLogPatternSetsRequest),
  }),
  defineTool({
    name: "ListLogPatterns",
    description: "Lists the log patterns in the specific LogPatternSet.",
    method: "POST",
    path: targetPath("ListLogPatterns"),
    inputSchema: z.object({
      ResourceGroupName: resourceGroupNameSchema,
      PatternSetName: patternSetNameSchema.optional(),
      ...paginationSchema,
      AccountId: accountIdSchema.optional(),
    }),
    handler: (input, client) => client.listLogPatterns(input as ListLogPatternsRequest),
  }),
  defineTool({
    name: "ListProblems",
    description: "Lists the problems with your application.",
    method: "POST",
    path: targetPath("ListProblems"),
    inputSchema: z.object({
      AccountId: accountIdSchema.optional(),
      ResourceGroupName: resourceGroupNameSchema.optional(),
      StartTime: z.string().optional().describe("Time the problem was detected, ISO-8601."),
      EndTime: z.string().optional().describe("Time the problem ended, ISO-8601."),
      ...paginationSchema,
      ComponentName: componentNameSchema.optional(),
      Visibility: z
        .enum(["IGNORED", "VISIBLE"])
        .optional()
        .describe("Restrict to ignored or visible problems."),
    }),
    handler: (input, client) => client.listProblems(input as ListProblemsRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Retrieves the tags associated with a specified application.",
    method: "POST",
    path: targetPath("ListTagsForResource"),
    inputSchema: z.object({ ResourceARN: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input as ListTagsForResourceRequest),
  }),
  defineTool({
    name: "ListWorkloads",
    description: "Lists the workloads that are configured on a given component.",
    method: "POST",
    path: targetPath("ListWorkloads"),
    inputSchema: z.object({
      ResourceGroupName: resourceGroupNameSchema,
      ComponentName: componentNameSchema,
      ...paginationSchema,
      AccountId: accountIdSchema.optional(),
    }),
    handler: (input, client) => client.listWorkloads(input as ListWorkloadsRequest),
  }),
  defineTool({
    name: "RemoveWorkload",
    description: "Remove workload from a component.",
    method: "POST",
    path: targetPath("RemoveWorkload"),
    inputSchema: z.object({
      ResourceGroupName: resourceGroupNameSchema,
      ComponentName: componentNameSchema,
      WorkloadId: workloadIdSchema,
    }),
    handler: (input, client) => client.removeWorkload(input as RemoveWorkloadRequest),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds one or more tags (keys and values) to a specified application.",
    method: "POST",
    path: targetPath("TagResource"),
    inputSchema: z.object({
      ResourceARN: resourceArnSchema,
      Tags: z.array(tagSchema).max(200).describe("Tags to add to the application."),
    }),
    handler: (input, client) => client.tagResource(input as TagResourceRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes one or more tags (keys and values) from a specified application.",
    method: "POST",
    path: targetPath("UntagResource"),
    inputSchema: z.object({
      ResourceARN: resourceArnSchema,
      TagKeys: z.array(z.string().min(1).max(128)).max(200).describe("Tag keys to remove."),
    }),
    handler: (input, client) => client.untagResource(input as UntagResourceRequest),
  }),
  defineTool({
    name: "UpdateApplication",
    description: "Updates the application.",
    method: "POST",
    path: targetPath("UpdateApplication"),
    inputSchema: z.object({
      ResourceGroupName: resourceGroupNameSchema,
      OpsCenterEnabled: z.boolean().optional().describe("Create opsItems for detected problems."),
      CWEMonitorEnabled: z.boolean().optional().describe("Listen to CloudWatch events."),
      OpsItemSNSTopicArn: z.string().min(20).max(300).optional().describe("SNS topic ARN."),
      RemoveSNSTopic: z.boolean().optional().describe("Disassociate the SNS topic."),
      AutoConfigEnabled: z.boolean().optional().describe("Turn auto-configuration on or off."),
    }),
    handler: (input, client) => client.updateApplication(input as UpdateApplicationRequest),
  }),
  defineTool({
    name: "UpdateComponent",
    description:
      "Updates the custom component name and/or the list of resources that make up the component.",
    method: "POST",
    path: targetPath("UpdateComponent"),
    inputSchema: z.object({
      ResourceGroupName: resourceGroupNameSchema,
      ComponentName: componentNameSchema,
      NewComponentName: componentNameSchema.optional(),
      ResourceList: z.array(z.string()).optional().describe("Resource ARNs of the component."),
    }),
    handler: (input, client) => client.updateComponent(input as UpdateComponentRequest),
  }),
  defineTool({
    name: "UpdateComponentConfiguration",
    description: "Updates the monitoring configurations for the component.",
    method: "POST",
    path: targetPath("UpdateComponentConfiguration"),
    inputSchema: z.object({
      ResourceGroupName: resourceGroupNameSchema,
      ComponentName: componentNameSchema,
      Monitor: z.boolean().optional().describe("Whether the component is monitored."),
      Tier: tierSchema.optional(),
      ComponentConfiguration: z
        .string()
        .min(1)
        .max(10000)
        .optional()
        .describe("Escaped JSON configuration of the component."),
      AutoConfigEnabled: z.boolean().optional().describe("Apply recommended configurations."),
    }),
    handler: (input, client) =>
      client.updateComponentConfiguration(input as UpdateComponentConfigurationRequest),
  }),
  defineTool({
    name: "UpdateLogPattern",
    description: "Adds a log pattern to a LogPatternSet.",
    method: "POST",
    path: targetPath("UpdateLogPattern"),
    inputSchema: z.object({
      ResourceGroupName: resourceGroupNameSchema,
      PatternSetName: patternSetNameSchema,
      PatternName: patternNameSchema,
      Pattern: patternSchema.optional(),
      Rank: rankSchema.optional(),
    }),
    handler: (input, client) => client.updateLogPattern(input as UpdateLogPatternRequest),
  }),
  defineTool({
    name: "UpdateProblem",
    description: "Updates the visibility of the problem or specifies the problem as RESOLVED.",
    method: "POST",
    path: targetPath("UpdateProblem"),
    inputSchema: z.object({
      ProblemId: z.string().min(38).max(38).describe("ID of the problem."),
      UpdateStatus: z.enum(["RESOLVED"]).optional().describe("New status of the problem."),
      Visibility: z
        .enum(["IGNORED", "VISIBLE"])
        .optional()
        .describe("Visibility of the problem."),
    }),
    handler: (input, client) => client.updateProblem(input as UpdateProblemRequest),
  }),
  defineTool({
    name: "UpdateWorkload",
    description: "Adds a workload to a component. Each component can have at most five workloads.",
    method: "POST",
    path: targetPath("UpdateWorkload"),
    inputSchema: z.object({
      ResourceGroupName: resourceGroupNameSchema,
      ComponentName: componentNameSchema,
      WorkloadId: workloadIdSchema.optional(),
      WorkloadConfiguration: workloadConfigurationSchema,
    }),
    handler: (input, client) => client.updateWorkload(input as UpdateWorkloadRequest),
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
  client?: ApplicationInsightsClient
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
