/**
 * Semantic MCP server for the AWS Health APIs and Notifications service
 * (2016-08-04).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  HealthClient,
  type DescribeAffectedAccountsForOrganizationRequest,
  type DescribeAffectedEntitiesForOrganizationRequest,
  type DescribeAffectedEntitiesRequest,
  type DescribeEntityAggregatesRequest,
  type DescribeEventAggregatesRequest,
  type DescribeEventDetailsForOrganizationRequest,
  type DescribeEventDetailsRequest,
  type DescribeEventTypesRequest,
  type DescribeEventsForOrganizationRequest,
  type DescribeEventsRequest,
  type JsonObject,
} from "./client";

const eventArnSchema = z
  .string()
  .min(1)
  .max(1600)
  .describe(
    "Health event ARN, e.g. arn:aws:health:us-east-1::event/EC2/EC2_INSTANCE_RETIREMENT_SCHEDULED/EC2_INSTANCE_RETIREMENT_SCHEDULED_ABC123-DEF456."
  );

const eventArnListSchema = z
  .array(eventArnSchema)
  .min(1)
  .max(10)
  .describe("Between 1 and 10 event ARNs.");

const entityArnSchema = z.string().min(1).max(1600).describe("Affected entity ARN.");
const entityValueSchema = z
  .string()
  .min(1)
  .max(1224)
  .describe("Entity identifier such as an EC2 instance ID or an EBS volume ID.");
const accountIdSchema = z
  .string()
  .regex(/^\S{1,12}$/)
  .describe("12 digit AWS account ID.");
const regionNameSchema = z.string().min(2).max(25).describe("AWS Region code, e.g. us-east-1.");
const serviceNameSchema = z
  .string()
  .min(2)
  .max(30)
  .describe("AWS service namespace, e.g. EC2 or RDS.");
const availabilityZoneSchema = z
  .string()
  .min(6)
  .max(18)
  .describe("AWS Availability Zone, e.g. us-east-1a.");
const eventTypeCodeSchema = z
  .string()
  .min(3)
  .max(100)
  .describe("Event type code, e.g. AWS_EC2_SYSTEM_MAINTENANCE_EVENT.");
const eventTypeCategorySchema = z
  .enum(["issue", "accountNotification", "scheduledChange", "investigation"])
  .describe("Category of the event type.");
const eventStatusCodeSchema = z
  .enum(["open", "closed", "upcoming"])
  .describe("Status of the event.");
const entityStatusCodeSchema = z
  .enum(["IMPAIRED", "UNIMPAIRED", "UNKNOWN"])
  .describe("Status of the affected entity.");
const localeSchema = z
  .string()
  .min(2)
  .max(256)
  .describe("Locale to return information in; English (en) is the only supported value.");
const nextTokenSchema = z
  .string()
  .min(4)
  .max(10000)
  .describe("Opaque pagination token from a previous truncated response.");
const maxResultsSchema = z
  .number()
  .int()
  .min(10)
  .max(100)
  .describe("Maximum number of items to return, between 10 and 100.");
const maxResultsLowerSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of items to return, between 1 and 100.");

const dateTimeRangeSchema = z
  .object({
    from: z.string().datetime({ offset: true }).optional().describe("Start of the range, inclusive."),
    to: z.string().datetime({ offset: true }).optional().describe("End of the range, inclusive."),
  })
  .describe("Inclusive time range filter.");

const tagFilterSchema = z
  .array(z.record(z.string().max(255)))
  .max(50)
  .describe("Entity tag filters (currently unsupported by the service).");

const entityFilterSchema = z
  .object({
    eventArns: z.array(eventArnSchema).min(1).describe("Event ARNs to filter on; at least one is required."),
    entityArns: z.array(entityArnSchema).min(1).max(99).optional(),
    entityValues: z.array(entityValueSchema).min(1).max(99).optional(),
    lastUpdatedTimes: z.array(dateTimeRangeSchema).min(1).max(10).optional(),
    tags: tagFilterSchema.optional(),
    statusCodes: z.array(entityStatusCodeSchema).min(1).max(3).optional(),
  })
  .describe("Values to narrow the entities returned.");

const eventFilterSchema = z
  .object({
    eventArns: z.array(eventArnSchema).optional(),
    eventTypeCodes: z.array(eventTypeCodeSchema).optional(),
    services: z.array(serviceNameSchema).min(1).max(10).optional(),
    regions: z.array(regionNameSchema).min(1).max(10).optional(),
    availabilityZones: z.array(availabilityZoneSchema).optional(),
    startTimes: z.array(dateTimeRangeSchema).min(1).max(10).optional(),
    endTimes: z.array(dateTimeRangeSchema).min(1).max(10).optional(),
    lastUpdatedTimes: z.array(dateTimeRangeSchema).min(1).max(10).optional(),
    entityArns: z.array(entityArnSchema).min(1).max(99).optional(),
    entityValues: z.array(entityValueSchema).min(1).max(99).optional(),
    eventTypeCategories: z.array(eventTypeCategorySchema).min(1).max(10).optional(),
    tags: tagFilterSchema.optional(),
    eventStatusCodes: z.array(eventStatusCodeSchema).min(1).max(6).optional(),
  })
  .describe("Values to narrow the events returned.");

const organizationEventFilterSchema = z
  .object({
    eventTypeCodes: z.array(eventTypeCodeSchema).min(1).max(10).optional(),
    awsAccountIds: z.array(accountIdSchema).min(1).max(50).optional(),
    services: z.array(serviceNameSchema).min(1).max(10).optional(),
    regions: z.array(regionNameSchema).min(1).max(10).optional(),
    startTime: dateTimeRangeSchema.optional(),
    endTime: dateTimeRangeSchema.optional(),
    lastUpdatedTime: dateTimeRangeSchema.optional(),
    entityArns: z.array(entityArnSchema).min(1).max(99).optional(),
    entityValues: z.array(entityValueSchema).min(1).max(99).optional(),
    eventTypeCategories: z.array(eventTypeCategorySchema).min(1).max(10).optional(),
    eventStatusCodes: z.array(eventStatusCodeSchema).min(1).max(6).optional(),
  })
  .describe("Values to narrow the organization events returned.");

const eventTypeFilterSchema = z
  .object({
    eventTypeCodes: z.array(eventTypeCodeSchema).min(1).max(10).optional(),
    services: z.array(serviceNameSchema).min(1).max(10).optional(),
    eventTypeCategories: z.array(eventTypeCategorySchema).min(1).max(10).optional(),
  })
  .describe("Values to narrow the event types returned.");

const eventAccountFilterSchema = z
  .object({
    eventArn: eventArnSchema,
    awsAccountId: accountIdSchema.optional(),
  })
  .describe("Event ARN paired with the AWS account it belongs to.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: HealthClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: HealthClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, ctx: McpToolContext) => Promise<unknown>;
}

let sharedClient: HealthClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): HealthClient {
  if (sharedClient === null) {
    sharedClient = new HealthClient();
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
    handler: (input: unknown, client?: HealthClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "DescribeAffectedAccountsForOrganization",
    description:
      "Lists the AWS accounts in your organization that are affected by the provided Health event.",
    method: "POST",
    path: "/#X-Amz-Target=AWSHealth_20160804.DescribeAffectedAccountsForOrganization",
    inputSchema: z.object({
      eventArn: eventArnSchema,
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, { client }) =>
      client.describeAffectedAccountsForOrganization(
        input as DescribeAffectedAccountsForOrganizationRequest
      ),
  }),
  defineTool({
    name: "DescribeAffectedEntities",
    description:
      "Lists the entities affected by the specified Health events, filtered by event, entity, tag or status.",
    method: "POST",
    path: "/#X-Amz-Target=AWSHealth_20160804.DescribeAffectedEntities",
    inputSchema: z.object({
      filter: entityFilterSchema,
      locale: localeSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, { client }) =>
      client.describeAffectedEntities(input as DescribeAffectedEntitiesRequest),
  }),
  defineTool({
    name: "DescribeAffectedEntitiesForOrganization",
    description:
      "Lists the entities affected by one or more events for one or more accounts in your organization.",
    method: "POST",
    path: "/#X-Amz-Target=AWSHealth_20160804.DescribeAffectedEntitiesForOrganization",
    inputSchema: z.object({
      organizationEntityFilters: z.array(eventAccountFilterSchema).min(1).max(10),
      locale: localeSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsLowerSchema.optional(),
    }),
    handler: (input, { client }) =>
      client.describeAffectedEntitiesForOrganization(
        input as DescribeAffectedEntitiesForOrganizationRequest
      ),
  }),
  defineTool({
    name: "DescribeEntityAggregates",
    description: "Returns the number of entities that are affected by each of the specified events.",
    method: "POST",
    path: "/#X-Amz-Target=AWSHealth_20160804.DescribeEntityAggregates",
    inputSchema: z.object({
      eventArns: z.array(eventArnSchema).min(1).max(50).optional(),
    }),
    handler: (input, { client }) =>
      client.describeEntityAggregates(input as DescribeEntityAggregatesRequest),
  }),
  defineTool({
    name: "DescribeEventAggregates",
    description: "Returns the number of events of each event type category that match the filter.",
    method: "POST",
    path: "/#X-Amz-Target=AWSHealth_20160804.DescribeEventAggregates",
    inputSchema: z.object({
      filter: eventFilterSchema.optional(),
      aggregateField: z
        .enum(["eventTypeCategory"])
        .describe("Aggregation dimension; only eventTypeCategory is supported."),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, { client }) =>
      client.describeEventAggregates(input as DescribeEventAggregatesRequest),
  }),
  defineTool({
    name: "DescribeEventDetails",
    description:
      "Returns detailed information about one or more specified Health events, including descriptions and metadata.",
    method: "POST",
    path: "/#X-Amz-Target=AWSHealth_20160804.DescribeEventDetails",
    inputSchema: z.object({
      eventArns: eventArnListSchema,
      locale: localeSchema.optional(),
    }),
    handler: (input, { client }) =>
      client.describeEventDetails(input as DescribeEventDetailsRequest),
  }),
  defineTool({
    name: "DescribeEventDetailsForOrganization",
    description:
      "Returns detailed information about specified events for one or more accounts in your organization.",
    method: "POST",
    path: "/#X-Amz-Target=AWSHealth_20160804.DescribeEventDetailsForOrganization",
    inputSchema: z.object({
      organizationEventDetailFilters: z.array(eventAccountFilterSchema).min(1).max(10),
      locale: localeSchema.optional(),
    }),
    handler: (input, { client }) =>
      client.describeEventDetailsForOrganization(
        input as DescribeEventDetailsForOrganizationRequest
      ),
  }),
  defineTool({
    name: "DescribeEventTypes",
    description:
      "Returns the Health event types that meet the specified filter criteria, with category, service and code.",
    method: "POST",
    path: "/#X-Amz-Target=AWSHealth_20160804.DescribeEventTypes",
    inputSchema: z.object({
      filter: eventTypeFilterSchema.optional(),
      locale: localeSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, { client }) => client.describeEventTypes(input as DescribeEventTypesRequest),
  }),
  defineTool({
    name: "DescribeEvents",
    description:
      "Returns summary information about Health events that meet the specified filter criteria.",
    method: "POST",
    path: "/#X-Amz-Target=AWSHealth_20160804.DescribeEvents",
    inputSchema: z.object({
      filter: eventFilterSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      locale: localeSchema.optional(),
    }),
    handler: (input, { client }) => client.describeEvents(input as DescribeEventsRequest),
  }),
  defineTool({
    name: "DescribeEventsForOrganization",
    description:
      "Returns summary information about Health events across every account in your organization.",
    method: "POST",
    path: "/#X-Amz-Target=AWSHealth_20160804.DescribeEventsForOrganization",
    inputSchema: z.object({
      filter: organizationEventFilterSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsLowerSchema.optional(),
      locale: localeSchema.optional(),
    }),
    handler: (input, { client }) =>
      client.describeEventsForOrganization(input as DescribeEventsForOrganizationRequest),
  }),
  defineTool({
    name: "DescribeHealthServiceStatusForOrganization",
    description:
      "Reports the status of enabling or disabling the Health organizational view feature for the account.",
    method: "POST",
    path: "/#X-Amz-Target=AWSHealth_20160804.DescribeHealthServiceStatusForOrganization",
    inputSchema: z.object({}).describe("This operation takes no parameters."),
    handler: (_input, { client }) => client.describeHealthServiceStatusForOrganization(),
  }),
  defineTool({
    name: "DisableHealthServiceAccessForOrganization",
    description:
      "Disables Health from working with Organizations so events stop aggregating across accounts.",
    method: "POST",
    path: "/#X-Amz-Target=AWSHealth_20160804.DisableHealthServiceAccessForOrganization",
    inputSchema: z.object({}).describe("This operation takes no parameters."),
    handler: (_input, { client }) => client.disableHealthServiceAccessForOrganization(),
  }),
  defineTool({
    name: "EnableHealthServiceAccessForOrganization",
    description:
      "Enables Health to work with Organizations so events aggregate across every account in the organization.",
    method: "POST",
    path: "/#X-Amz-Target=AWSHealth_20160804.EnableHealthServiceAccessForOrganization",
    inputSchema: z.object({}).describe("This operation takes no parameters."),
    handler: (_input, { client }) => client.enableHealthServiceAccessForOrganization(),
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
  client?: HealthClient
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
