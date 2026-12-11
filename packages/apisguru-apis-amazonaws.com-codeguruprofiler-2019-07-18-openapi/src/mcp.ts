/**
 * Semantic MCP server for the Amazon CodeGuru Profiler API (2019-07-18).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK
 * client in `./client`.
 *
 * Schemas are hardened against hostile input: every string, array and record is
 * length-bounded (oversized payload denial of service), object shapes are
 * strictly closed (deep-nesting denial of service), every regular expression is
 * anchored and linear (ReDoS), and record keys named `__proto__`,
 * `constructor` or `prototype` are rejected (prototype pollution).
 */
import { z } from "zod";
import {
  CodeGuruProfilerClient,
  type AddNotificationChannelsRequest,
  type ActionGroup,
  type BatchGetFrameMetricDataRequest,
  type ConfigureAgentRequest,
  type CreateProfilingGroupRequest,
  type GetFindingsReportAccountSummaryQuery,
  type GetProfileQuery,
  type GetRecommendationsQuery,
  type JsonObject,
  type ListFindingsReportsQuery,
  type ListProfileTimesQuery,
  type ListProfilingGroupsQuery,
  type PostAgentProfileRequest,
  type PutPermissionRequest,
  type RemovePermissionQuery,
  type SubmitFeedbackRequest,
  type TagResourceRequest,
  type UpdateProfilingGroupRequest,
} from "./client";

/* ------------------------------------------------------------------ */
/* Hostile-input guards                                                */
/* ------------------------------------------------------------------ */

/** Keys that would rewire an object prototype when assigned. */
const RESERVED_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum size of a submitted agent profile payload. */
const MAX_AGENT_PROFILE_CHARS = 4_000_000;

/**
 * Returns the reserved keys present in `value`, so a record schema can reject
 * prototype-polluting input before it reaches an object assignment.
 */
export function reservedKeysOf(value: Record<string, unknown>): string[] {
  return Object.keys(value).filter((key) => RESERVED_KEYS.has(key));
}

/** True when `value` nests deeper than `limit` levels. */
export function exceedsDepth(value: unknown, limit: number): boolean {
  if (limit < 0) {
    return true;
  }
  if (value === null || typeof value !== "object") {
    return false;
  }
  const children = Array.isArray(value)
    ? (value as unknown[])
    : Object.values(value as Record<string, unknown>);
  return children.some((child) => exceedsDepth(child, limit - 1));
}

/** A string schema bounded in length. */
function boundedString(max: number, description: string): z.ZodString {
  return z.string().max(max).describe(description);
}

/** A record of bounded strings whose keys can never pollute a prototype. */
function safeRecord(maxValue: number, description: string): z.ZodType<Record<string, string>> {
  return z
    .record(z.string().max(maxValue))
    .superRefine((value, ctx) => {
      for (const key of reservedKeysOf(value)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `reserved key is not allowed: ${key}`,
          path: [key],
        });
      }
    })
    .describe(description);
}

/* ------------------------------------------------------------------ */
/* Primitive schemas                                                   */
/* ------------------------------------------------------------------ */

const profilingGroupNameSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[\w-]+$/)
  .describe("Name of the profiling group: letters, digits, underscore and dash only.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Amazon Resource Name (ARN) of the resource that owns the tags.");

const timestampSchema = z
  .string()
  .max(64)
  .datetime({ offset: true })
  .describe("ISO-8601 timestamp, e.g. 2020-06-01T13:15:02.001Z.");

const periodSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("ISO-8601 duration used to select an aggregated profile window, e.g. PT24H.");

const aggregationPeriodSchema = z
  .enum(["PT5M", "PT1H", "P1D"])
  .describe("Aggregation period: 5 minutes, 1 hour or 1 day.");

const orderBySchema = z
  .enum(["TimestampDescending", "TimestampAscending"])
  .describe("Ordering of listed profile times.");

const maxResultsSchema = z
  .number()
  .finite()
  .int()
  .min(1)
  .max(1000)
  .describe("Maximum number of items to return, between 1 and 1000.");

const maxDepthSchema = z
  .number()
  .finite()
  .int()
  .min(1)
  .max(10000)
  .describe("Maximum stack depth kept in the aggregated profile.");

const paginationTokenSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[\w-]+$/)
  .describe("Opaque pagination token returned by a previous call.");

const revisionIdSchema = z
  .string()
  .max(64)
  .regex(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/)
  .describe("Revision UUID of a profiling group resource-based policy.");

const channelIdSchema = z
  .string()
  .max(64)
  .regex(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/)
  .describe("UUID identifying a notification channel.");

const anomalyInstanceIdSchema = channelIdSchema.describe(
  "UUID of the AnomalyInstance included in the analysis data."
);

const actionGroupSchema = z
  .enum(["agentPermissions"])
  .describe("Action group of permissions: only agentPermissions is supported.");

const localeSchema = z
  .string()
  .max(16)
  .describe(
    "BCP47 language code for analysis text: de-DE, en-GB, en-US, es-ES, fr-FR, it-IT, ja-JP, ko-KR, pt-BR, zh-CN or zh-TW."
  );

const clientTokenSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[\w-]+$/)
  .describe("Idempotency token preventing duplicate profiling groups on retries.");

const tagMapSchema = safeRecord(256, "Key-value tags, 1 to 50 entries.").refine(
  (tags) => Object.keys(tags).length >= 1 && Object.keys(tags).length <= 50,
  { message: "tags must contain between 1 and 50 entries" }
);

/* ------------------------------------------------------------------ */
/* Composite schemas                                                   */
/* ------------------------------------------------------------------ */

const agentOrchestrationConfigSchema = z
  .object({
    profilingEnabled: z.boolean().describe("True to let the profiling agent collect data."),
  })
  .strict()
  .describe("Whether profiling is enabled for a profiling group.");

const computePlatformSchema = z
  .enum(["Default", "AWSLambda"])
  .describe("Compute platform of the profiling group.");

const channelSchema = z
  .object({
    eventPublishers: z
      .array(z.enum(["AnomalyDetection"]))
      .min(1)
      .max(1)
      .describe("Publishers of the events that trigger the notification."),
    id: channelIdSchema.optional(),
    uri: z
      .string()
      .min(1)
      .max(2048)
      .describe("ARN of the SNS topic that receives the notifications."),
  })
  .strict()
  .describe("Notification medium for events detected in an application profile.");

const channelsSchema = z
  .array(channelSchema)
  .min(1)
  .max(2)
  .describe("One or two channels reported to when anomalies are detected.");

const frameMetricSchema = z
  .object({
    frameName: z.string().min(1).max(1024).describe("Name of the method frame."),
    threadStates: z
      .array(z.string().max(256))
      .max(64)
      .describe("Thread states used to derive the metric value."),
    type: z
      .enum(["AggregatedRelativeTotalTime"])
      .describe("Aggregation applied to the frame metric."),
  })
  .strict()
  .describe("Frame name, metric type and thread states used to derive a metric value.");

const agentMetadataSchema = safeRecord(
  1024,
  "Metadata about the compute platform: COMPUTE_PLATFORM, AGENT_ID, AWS_REQUEST_ID, EXECUTION_ENVIRONMENT, LAMBDA_FUNCTION_ARN and related keys."
);

const acceptSchema = boundedString(
  256,
  "Format of the returned profiling data: application/json or application/x-amzn-ion."
);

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
  readonly handler: (input: unknown, client?: CodeGuruProfilerClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: CodeGuruProfilerClient) => Promise<unknown>;
}

let sharedClient: CodeGuruProfilerClient | null = null;

/** Lazily created default client used when a handler receives no explicit one. */
export function getSharedClient(): CodeGuruProfilerClient {
  if (sharedClient === null) {
    sharedClient = new CodeGuruProfilerClient();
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
    handler: (input: unknown, client?: CodeGuruProfilerClient): Promise<unknown> => {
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
    name: "AddNotificationChannels",
    description: "Adds up to two anomaly notification channels to a profiling group.",
    method: "POST",
    path: "/profilingGroups/{profilingGroupName}/notificationConfiguration",
    inputSchema: z
      .object({ profilingGroupName: profilingGroupNameSchema, channels: channelsSchema })
      .strict(),
    handler: (input, client) =>
      client.addNotificationChannels(input.profilingGroupName, {
        channels: input.channels,
      } as AddNotificationChannelsRequest),
  }),
  defineTool({
    name: "GetNotificationConfiguration",
    description: "Returns the current anomaly notification configuration of a profiling group.",
    method: "GET",
    path: "/profilingGroups/{profilingGroupName}/notificationConfiguration",
    inputSchema: z.object({ profilingGroupName: profilingGroupNameSchema }).strict(),
    handler: (input, client) => client.getNotificationConfiguration(input.profilingGroupName),
  }),
  defineTool({
    name: "BatchGetFrameMetricData",
    description: "Returns the time series of values for a requested list of frame metrics.",
    method: "POST",
    path: "/profilingGroups/{profilingGroupName}/frames/-/metrics",
    inputSchema: z
      .object({
        profilingGroupName: profilingGroupNameSchema,
        frameMetrics: z.array(frameMetricSchema).max(256).optional(),
        endTime: timestampSchema.optional(),
        period: periodSchema.optional(),
        startTime: timestampSchema.optional(),
        targetResolution: aggregationPeriodSchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.batchGetFrameMetricData(
        input.profilingGroupName,
        { frameMetrics: input.frameMetrics } as BatchGetFrameMetricDataRequest,
        {
          endTime: input.endTime,
          period: input.period,
          startTime: input.startTime,
          targetResolution: input.targetResolution,
        }
      ),
  }),
  defineTool({
    name: "ConfigureAgent",
    description: "Reports agent state and receives remote configuration updates.",
    method: "POST",
    path: "/profilingGroups/{profilingGroupName}/configureAgent",
    inputSchema: z
      .object({
        profilingGroupName: profilingGroupNameSchema,
        fleetInstanceId: z
          .string()
          .min(1)
          .max(255)
          .optional()
          .describe("UUID of the profiling instance, for example the EC2 instance ID."),
        metadata: agentMetadataSchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.configureAgent(input.profilingGroupName, {
        fleetInstanceId: input.fleetInstanceId,
        metadata: input.metadata,
      } as ConfigureAgentRequest),
  }),
  defineTool({
    name: "CreateProfilingGroup",
    description: "Creates a profiling group.",
    method: "POST",
    path: "/profilingGroups#clientToken",
    inputSchema: z
      .object({
        clientToken: clientTokenSchema,
        profilingGroupName: profilingGroupNameSchema,
        agentOrchestrationConfig: agentOrchestrationConfigSchema.optional(),
        computePlatform: computePlatformSchema.optional(),
        tags: tagMapSchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.createProfilingGroup(input.clientToken, {
        profilingGroupName: input.profilingGroupName,
        agentOrchestrationConfig: input.agentOrchestrationConfig,
        computePlatform: input.computePlatform,
        tags: input.tags,
      } as CreateProfilingGroupRequest),
  }),
  defineTool({
    name: "DeleteProfilingGroup",
    description: "Deletes a profiling group.",
    method: "DELETE",
    path: "/profilingGroups/{profilingGroupName}",
    inputSchema: z.object({ profilingGroupName: profilingGroupNameSchema }).strict(),
    handler: (input, client) => client.deleteProfilingGroup(input.profilingGroupName),
  }),
  defineTool({
    name: "DescribeProfilingGroup",
    description: "Returns a ProfilingGroupDescription for the requested profiling group.",
    method: "GET",
    path: "/profilingGroups/{profilingGroupName}",
    inputSchema: z.object({ profilingGroupName: profilingGroupNameSchema }).strict(),
    handler: (input, client) => client.describeProfilingGroup(input.profilingGroupName),
  }),
  defineTool({
    name: "UpdateProfilingGroup",
    description: "Updates whether profiling is enabled for a profiling group.",
    method: "PUT",
    path: "/profilingGroups/{profilingGroupName}",
    inputSchema: z
      .object({
        profilingGroupName: profilingGroupNameSchema,
        agentOrchestrationConfig: agentOrchestrationConfigSchema,
      })
      .strict(),
    handler: (input, client) =>
      client.updateProfilingGroup(input.profilingGroupName, {
        agentOrchestrationConfig: input.agentOrchestrationConfig,
      } as UpdateProfilingGroupRequest),
  }),
  defineTool({
    name: "GetFindingsReportAccountSummary",
    description: "Returns findings report summaries for all profiling groups in the account.",
    method: "GET",
    path: "/internal/findingsReports",
    inputSchema: z
      .object({
        dailyReportsOnly: z.boolean().optional().describe("Restrict results to daily profiles."),
        maxResults: maxResultsSchema.optional(),
        nextToken: paginationTokenSchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.getFindingsReportAccountSummary({
        dailyReportsOnly: input.dailyReportsOnly,
        maxResults: input.maxResults,
        nextToken: input.nextToken,
      } as GetFindingsReportAccountSummaryQuery),
  }),
  defineTool({
    name: "GetPolicy",
    description: "Returns the JSON-formatted resource-based policy on a profiling group.",
    method: "GET",
    path: "/profilingGroups/{profilingGroupName}/policy",
    inputSchema: z.object({ profilingGroupName: profilingGroupNameSchema }).strict(),
    handler: (input, client) => client.getPolicy(input.profilingGroupName),
  }),
  defineTool({
    name: "GetProfile",
    description: "Gets the aggregated profile of a profiling group for a specified time range.",
    method: "GET",
    path: "/profilingGroups/{profilingGroupName}/profile",
    inputSchema: z
      .object({
        profilingGroupName: profilingGroupNameSchema,
        accept: acceptSchema.optional(),
        endTime: timestampSchema.optional(),
        maxDepth: maxDepthSchema.optional(),
        period: periodSchema.optional(),
        startTime: timestampSchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.getProfile(input.profilingGroupName, {
        accept: input.accept,
        endTime: input.endTime,
        maxDepth: input.maxDepth,
        period: input.period,
        startTime: input.startTime,
      } as GetProfileQuery),
  }),
  defineTool({
    name: "GetRecommendations",
    description: "Returns recommendations and anomalies for a profiling group time period.",
    method: "GET",
    path: "/internal/profilingGroups/{profilingGroupName}/recommendations#endTime&startTime",
    inputSchema: z
      .object({
        profilingGroupName: profilingGroupNameSchema,
        endTime: timestampSchema,
        startTime: timestampSchema,
        locale: localeSchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.getRecommendations(input.profilingGroupName, {
        endTime: input.endTime,
        locale: input.locale,
        startTime: input.startTime,
      } as GetRecommendationsQuery),
  }),
  defineTool({
    name: "ListFindingsReports",
    description: "Lists the available findings reports for a profiling group and time range.",
    method: "GET",
    path: "/internal/profilingGroups/{profilingGroupName}/findingsReports#endTime&startTime",
    inputSchema: z
      .object({
        profilingGroupName: profilingGroupNameSchema,
        endTime: timestampSchema,
        startTime: timestampSchema,
        dailyReportsOnly: z.boolean().optional().describe("Restrict results to daily profiles."),
        maxResults: maxResultsSchema.optional(),
        nextToken: paginationTokenSchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listFindingsReports(input.profilingGroupName, {
        dailyReportsOnly: input.dailyReportsOnly,
        endTime: input.endTime,
        maxResults: input.maxResults,
        nextToken: input.nextToken,
        startTime: input.startTime,
      } as ListFindingsReportsQuery),
  }),
  defineTool({
    name: "ListProfileTimes",
    description: "Lists the start times of available aggregated profiles for an aggregation period.",
    method: "GET",
    path: "/profilingGroups/{profilingGroupName}/profileTimes#endTime&period&startTime",
    inputSchema: z
      .object({
        profilingGroupName: profilingGroupNameSchema,
        endTime: timestampSchema,
        period: aggregationPeriodSchema,
        startTime: timestampSchema,
        maxResults: maxResultsSchema.optional(),
        nextToken: paginationTokenSchema.optional(),
        orderBy: orderBySchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listProfileTimes(input.profilingGroupName, {
        endTime: input.endTime,
        maxResults: input.maxResults,
        nextToken: input.nextToken,
        orderBy: input.orderBy,
        period: input.period,
        startTime: input.startTime,
      } as ListProfileTimesQuery),
  }),
  defineTool({
    name: "ListProfilingGroups",
    description: "Returns a list of profiling groups, optionally with their descriptions.",
    method: "GET",
    path: "/profilingGroups",
    inputSchema: z
      .object({
        includeDescription: z
          .boolean()
          .optional()
          .describe("Return full ProfilingGroupDescription objects instead of names."),
        maxResults: maxResultsSchema.optional(),
        nextToken: paginationTokenSchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listProfilingGroups({
        includeDescription: input.includeDescription,
        maxResults: input.maxResults,
        nextToken: input.nextToken,
      } as ListProfilingGroupsQuery),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Returns the tags that are assigned to a specified resource.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema }).strict(),
    handler: (input, client) => client.listTagsForResource(input.resourceArn),
  }),
  defineTool({
    name: "TagResource",
    description: "Assigns one or more tags to a resource.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema, tags: tagMapSchema }).strict(),
    handler: (input, client) =>
      client.tagResource(input.resourceArn, { tags: input.tags } as TagResourceRequest),
  }),
  defineTool({
    name: "PostAgentProfile",
    description: "Submits profiling data to the aggregated profile of a profiling group.",
    method: "POST",
    path: "/profilingGroups/{profilingGroupName}/agentProfile#Content-Type",
    inputSchema: z
      .object({
        profilingGroupName: profilingGroupNameSchema,
        agentProfile: z
          .string()
          .min(1)
          .max(MAX_AGENT_PROFILE_CHARS)
          .describe("Submitted profiling data."),
        profileToken: paginationTokenSchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.postAgentProfile(
        input.profilingGroupName,
        { agentProfile: input.agentProfile } as PostAgentProfileRequest,
        { profileToken: input.profileToken }
      ),
  }),
  defineTool({
    name: "PutPermission",
    description:
      "Adds permissions to a profiling group resource-based policy using an action group.",
    method: "PUT",
    path: "/profilingGroups/{profilingGroupName}/policy/{actionGroup}",
    inputSchema: z
      .object({
        profilingGroupName: profilingGroupNameSchema,
        actionGroup: actionGroupSchema,
        principals: z
          .array(z.string().min(1).max(2048))
          .min(1)
          .max(50)
          .describe("ARNs of the roles and users granted access to the profiling group."),
        revisionId: revisionIdSchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.putPermission(
        input.profilingGroupName,
        input.actionGroup as ActionGroup,
        { principals: input.principals, revisionId: input.revisionId } as PutPermissionRequest
      ),
  }),
  defineTool({
    name: "RemoveNotificationChannel",
    description: "Removes one anomaly notification channel from a profiling group.",
    method: "DELETE",
    path: "/profilingGroups/{profilingGroupName}/notificationConfiguration/{channelId}",
    inputSchema: z
      .object({ profilingGroupName: profilingGroupNameSchema, channelId: channelIdSchema })
      .strict(),
    handler: (input, client) =>
      client.removeNotificationChannel(input.profilingGroupName, input.channelId),
  }),
  defineTool({
    name: "RemovePermission",
    description: "Removes permissions from a profiling group resource-based policy.",
    method: "DELETE",
    path: "/profilingGroups/{profilingGroupName}/policy/{actionGroup}#revisionId",
    inputSchema: z
      .object({
        profilingGroupName: profilingGroupNameSchema,
        actionGroup: actionGroupSchema,
        revisionId: revisionIdSchema,
      })
      .strict(),
    handler: (input, client) =>
      client.removePermission(
        input.profilingGroupName,
        input.actionGroup as ActionGroup,
        { revisionId: input.revisionId } as RemovePermissionQuery
      ),
  }),
  defineTool({
    name: "SubmitFeedback",
    description: "Sends feedback about whether a detected anomaly is useful.",
    method: "POST",
    path: "/internal/profilingGroups/{profilingGroupName}/anomalies/{anomalyInstanceId}/feedback",
    inputSchema: z
      .object({
        profilingGroupName: profilingGroupNameSchema,
        anomalyInstanceId: anomalyInstanceIdSchema,
        type: z.enum(["Positive", "Negative"]).describe("Feedback polarity for the anomaly."),
        comment: z.string().max(2048).optional().describe("Optional feedback about the anomaly."),
      })
      .strict(),
    handler: (input, client) =>
      client.submitFeedback(input.profilingGroupName, input.anomalyInstanceId, {
        type: input.type,
        comment: input.comment,
      } as SubmitFeedbackRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes one or more tags from a resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z
      .object({
        resourceArn: resourceArnSchema,
        tagKeys: z
          .array(z.string().min(1).max(128))
          .min(1)
          .max(50)
          .describe("Tag keys to remove."),
      })
      .strict(),
    handler: (input, client) => client.untagResource(input.resourceArn, input.tagKeys),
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
  client?: CodeGuruProfilerClient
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
