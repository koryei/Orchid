/**
 * Semantic MCP server for the Amazon CloudWatch Internet Monitor API
 * (2021-06-03).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import {
  InternetMonitorClient,
  type Arn,
  type HealthEventStatus,
  type JsonObject,
  type MonitorConfigState,
  type TagKey,
  type TagMap,
} from "./client";

const monitorNameSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[a-zA-Z0-9_.-]+$/)
  .describe("Name of the monitor, matching [a-zA-Z0-9_.-]+ (max 255 characters).");

const resourceArnSchema = z
  .string()
  .min(20)
  .max(512)
  .regex(/^arn:.*/)
  .describe("Amazon Resource Name of a resource or monitor, e.g. arn:aws:cloudwatch:us-east-1:123456789012:monitor/m1.");

const arnSchema = z
  .string()
  .min(20)
  .max(2048)
  .regex(/^arn:.*/)
  .describe("Amazon Resource Name to include in a monitor, e.g. an NLB, VPC, CloudFront distribution or WorkSpaces directory.");

const eventIdSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[a-zA-Z0-9/_.-]+$/)
  .describe("Internally generated health event ID; it may contain '/' and must be URL-encoded on the wire.");

const tokenSchema = z
  .string()
  .describe("Opaque pagination token returned by a previous truncated response.");

const timestampSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/)
  .describe("ISO-8601 timestamp, e.g. 2024-01-31T12:00:00Z.");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Idempotency token; retries with the same token return the original result.");

const percentageSchema = z
  .number()
  .min(0)
  .max(100)
  .describe("Percentage value between 0 and 100.");

const maxCityNetworksSchema = z
  .number()
  .int()
  .min(1)
  .max(500000)
  .describe("Maximum number of city-networks to monitor; caps billing.");

const trafficPercentageSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Percentage of internet-facing traffic to monitor.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(25)
  .describe("Maximum number of objects to return (1-25).");

const tagValueSchema = z.string().max(256).describe("Value of one tag.");

const tagsSchema = z.record(z.string().max(128), tagValueSchema).describe("Map of tag key to tag value.");

const tagKeySchema = z.string().min(1).max(128).describe("Key of one tag.");

const monitorStatusSchema = z
  .enum(["PENDING", "ACTIVE", "INACTIVE", "ERROR"])
  .describe("Lifecycle state of a monitor.");

const healthEventStatusSchema = z
  .enum(["ACTIVE", "RESOLVED"])
  .describe("Status of a health event.");

const s3ConfigSchema = z
  .object({
    BucketName: z.string().min(3).optional().describe("Amazon S3 bucket name."),
    BucketPrefix: z.string().optional().describe("Amazon S3 bucket prefix."),
    LogDeliveryStatus: z
      .enum(["ENABLED", "DISABLED"])
      .optional()
      .describe("Whether measurements are delivered to the S3 bucket."),
  })
  .strict()
  .describe("Configuration for publishing measurements to Amazon S3.");

const internetMeasurementsLogDeliverySchema = z
  .object({ S3Config: s3ConfigSchema.optional() })
  .strict()
  .describe("Publish internet measurements to an Amazon S3 bucket in addition to CloudWatch Logs.");

const localHealthEventsConfigSchema = z
  .object({
    Status: z
      .enum(["ENABLED", "DISABLED"])
      .optional()
      .describe("Whether the local health threshold is honoured."),
    HealthScoreThreshold: percentageSchema.optional().describe("Local health score threshold."),
    MinTrafficImpact: percentageSchema
      .optional()
      .describe("Minimum overall traffic impact before a local event is created."),
  })
  .strict()
  .describe("Threshold configuration for one local health score.");

const healthEventsConfigSchema = z
  .object({
    AvailabilityScoreThreshold: percentageSchema.optional().describe("Availability score threshold."),
    PerformanceScoreThreshold: percentageSchema.optional().describe("Performance score threshold."),
    AvailabilityLocalHealthEventsConfig: localHealthEventsConfigSchema.optional(),
    PerformanceLocalHealthEventsConfig: localHealthEventsConfigSchema.optional(),
  })
  .strict()
  .describe("Thresholds that decide when Internet Monitor creates a health event.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: InternetMonitorClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: InternetMonitorClient) => Promise<unknown>;
}

let sharedClient: InternetMonitorClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): InternetMonitorClient {
  if (sharedClient === null) {
    sharedClient = new InternetMonitorClient();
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
    handler: (input: unknown, client?: InternetMonitorClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateMonitor",
    description:
      "Creates a monitor for your application resources (VPCs, NLBs, CloudFront distributions, WorkSpaces directories) so Internet Monitor can measure internet performance and availability.",
    method: "POST",
    path: "/v20210603/Monitors",
    inputSchema: z
      .object({
        MonitorName: monitorNameSchema,
        Resources: z.array(arnSchema).optional().describe("Resources to include in the monitor."),
        ClientToken: clientTokenSchema.optional(),
        Tags: tagsSchema.optional(),
        MaxCityNetworksToMonitor: maxCityNetworksSchema.optional(),
        InternetMeasurementsLogDelivery: internetMeasurementsLogDeliverySchema.optional(),
        TrafficPercentageToMonitor: trafficPercentageSchema.optional(),
        HealthEventsConfig: healthEventsConfigSchema.optional(),
      })
      .strict(),
    handler: (input, client) => client.createMonitor(input),
  }),
  defineTool({
    name: "ListMonitors",
    description: "Lists all monitors for the account with their statuses, ARNs and names.",
    method: "GET",
    path: "/v20210603/Monitors",
    inputSchema: z
      .object({
        NextToken: tokenSchema.optional(),
        MaxResults: maxResultsSchema.optional(),
        MonitorStatus: z.string().optional().describe("Only return monitors in this status."),
      })
      .strict(),
    handler: (input, client) => client.listMonitors(input),
  }),
  defineTool({
    name: "DeleteMonitor",
    description: "Deletes a monitor. This cannot be undone.",
    method: "DELETE",
    path: "/v20210603/Monitors/{MonitorName}",
    inputSchema: z.object({ MonitorName: monitorNameSchema }).strict(),
    handler: (input, client) => client.deleteMonitor(input),
  }),
  defineTool({
    name: "GetMonitor",
    description:
      "Gets one monitor by name, including its ARN, resources, status, processing status, tags and thresholds.",
    method: "GET",
    path: "/v20210603/Monitors/{MonitorName}",
    inputSchema: z.object({ MonitorName: monitorNameSchema }).strict(),
    handler: (input, client) => client.getMonitor(input),
  }),
  defineTool({
    name: "UpdateMonitor",
    description:
      "Updates a monitor: traffic percentage, city-network maximum, added or removed resources, status or health event thresholds. The monitor name cannot change.",
    method: "PATCH",
    path: "/v20210603/Monitors/{MonitorName}",
    inputSchema: z
      .object({
        MonitorName: monitorNameSchema,
        ResourcesToAdd: z.array(arnSchema).optional(),
        ResourcesToRemove: z.array(arnSchema).optional(),
        Status: monitorStatusSchema.optional(),
        ClientToken: clientTokenSchema.optional(),
        MaxCityNetworksToMonitor: maxCityNetworksSchema.optional(),
        InternetMeasurementsLogDelivery: internetMeasurementsLogDeliverySchema.optional(),
        TrafficPercentageToMonitor: trafficPercentageSchema.optional(),
        HealthEventsConfig: healthEventsConfigSchema.optional(),
      })
      .strict(),
    handler: (input, client) => client.updateMonitor(input),
  }),
  defineTool({
    name: "GetHealthEvent",
    description:
      "Gets one stored health event of a monitor, including impacted locations, impact type and traffic impact.",
    method: "GET",
    path: "/v20210603/Monitors/{MonitorName}/HealthEvents/{EventId}",
    inputSchema: z.object({ MonitorName: monitorNameSchema, EventId: eventIdSchema }).strict(),
    handler: (input, client) => client.getHealthEvent(input),
  }),
  defineTool({
    name: "ListHealthEvents",
    description:
      "Lists the health events of a monitor, optionally filtered by start time, end time or event status.",
    method: "GET",
    path: "/v20210603/Monitors/{MonitorName}/HealthEvents",
    inputSchema: z
      .object({
        MonitorName: monitorNameSchema,
        StartTime: timestampSchema.optional(),
        EndTime: timestampSchema.optional(),
        NextToken: tokenSchema.optional(),
        MaxResults: maxResultsSchema.optional(),
        EventStatus: healthEventStatusSchema.optional(),
      })
      .strict(),
    handler: (input, client) => client.listHealthEvents(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags for a resource. Tags are supported only for monitors.",
    method: "GET",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({ ResourceArn: resourceArnSchema }).strict(),
    handler: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds tags to a monitor resource; at least one tag is required.",
    method: "POST",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({ ResourceArn: resourceArnSchema, Tags: tagsSchema }).strict(),
    handler: (input, client) => client.tagResource(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes one or more tags from a monitor resource.",
    method: "DELETE",
    path: "/tags/{ResourceArn}#tagKeys",
    inputSchema: z
      .object({
        ResourceArn: resourceArnSchema,
        tagKeys: z.array(tagKeySchema).max(200).describe("Tag keys to remove."),
      })
      .strict(),
    handler: (input, client) => client.untagResource(input),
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
  client?: InternetMonitorClient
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

/** Resource ARN type, re-exported for tool consumers. */
export type InternetMonitorArn = Arn;
/** Tag map type, re-exported for tool consumers. */
export type InternetMonitorTags = TagMap;
/** Monitor lifecycle state, re-exported for tool consumers. */
export type InternetMonitorMonitorStatus = MonitorConfigState;
/** Health event status, re-exported for tool consumers. */
export type InternetMonitorHealthEventStatus = HealthEventStatus;
/** Tag key type, re-exported for tool consumers. */
export type InternetMonitorTagKey = TagKey;
