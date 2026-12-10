/**
 * Semantic MCP server for the AWS Systems Manager Incident Manager API
 * (2018-05-10).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import { SsmIncidentsClient, type JsonObject } from "./client";

const arnSchema = z
  .string()
  .max(1000)
  .regex(/^arn:aws(-cn|-us-gov)?:[a-z0-9-]*:[a-z0-9-]*:([0-9]{12})?:.+$/)
  .describe(
    "ARN of the Incident Manager resource, e.g. arn:aws:ssm-incidents:us-east-1:123456789012:response-plan/my-plan."
  );

const resourceArnSchema = z
  .string()
  .min(1)
  .describe("ARN of the resource whose tags are accessed.");

const clientTokenSchema = z
  .string()
  .max(128)
  .optional()
  .describe("Idempotency token ensuring the operation runs only once for the same details.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("Maximum number of results to return per page (1-100).");

const nextTokenSchema = z
  .string()
  .max(2000)
  .optional()
  .describe("Pagination token returned by a previous truncated response.");

const timestampSchema = z
  .string()
  .describe("ISO-8601 timestamp, e.g. 2024-01-01T00:00:00Z.");

const tagsSchema = z
  .record(z.string(), z.string().max(256))
  .describe("Map of tag key to tag value (1-50 entries).");

const impactSchema = z
  .number()
  .int()
  .min(1)
  .max(5)
  .optional()
  .describe("Impact of the incident: 1 critical through 5 no impact.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SsmIncidentsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: SsmIncidentsClient) => Promise<unknown>;
}

let sharedClient: SsmIncidentsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SsmIncidentsClient {
  if (sharedClient === null) {
    sharedClient = new SsmIncidentsClient();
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
    handler: (input: unknown, client?: SsmIncidentsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateReplicationSet",
    description: "Creates the replication set that stores Incident Manager data across Regions.",
    method: "POST",
    path: "/createReplicationSet",
    inputSchema: z.object({
      regions: z
        .record(
          z.string().max(20),
          z.object({
            sseKmsKeyId: z.string().max(2048).optional().describe("KMS key encrypting the Region's data."),
          })
        )
        .describe("Regions to replicate data to (1-3), mapped to their KMS key."),
      clientToken: clientTokenSchema,
      tags: tagsSchema.optional(),
    }),
    handler: (input, client) => client.createReplicationSet(input),
  }),
  defineTool({
    name: "CreateResponsePlan",
    description: "Creates a response plan that automates the initial response to incidents.",
    method: "POST",
    path: "/createResponsePlan",
    inputSchema: z.object({
      name: z
        .string()
        .min(1)
        .max(200)
        .regex(/^[a-zA-Z0-9-_]*$/)
        .describe("Short response plan name without spaces."),
      incidentTemplate: z
        .object({
          impact: z.number().int().min(1).max(5).describe("Impact of the incident: 1 critical, 5 no impact."),
          title: z.string().max(200).describe("Title of the incident created by this plan."),
          dedupeString: z.string().max(1000).optional().describe("String that suppresses duplicate incidents."),
          incidentTags: tagsSchema.optional(),
          notificationTargets: z
            .array(z.object({ snsTopicArn: arnSchema.optional() }))
            .max(10)
            .optional()
            .describe("SNS topics notified when the incident updates."),
          summary: z.string().max(8000).optional().describe("Summary of the incident."),
        })
        .describe("Template used to create incidents from this plan."),
      actions: z
        .array(z.record(z.string(), z.unknown()))
        .max(1)
        .optional()
        .describe("Actions started at the beginning of an incident, e.g. an SSM automation runbook."),
      chatChannel: z
        .record(z.string(), z.unknown())
        .optional()
        .describe("Chatbot chat channel used for collaboration during an incident."),
      clientToken: clientTokenSchema,
      displayName: z.string().max(200).optional().describe("Long format name; may contain spaces."),
      engagements: z
        .array(z.string().max(2048))
        .max(5)
        .optional()
        .describe("ARNs of the contacts and escalation plans engaged during an incident."),
      integrations: z
        .array(z.record(z.string(), z.unknown()))
        .max(1)
        .optional()
        .describe("Third-party integrations such as PagerDuty."),
      tags: tagsSchema.optional(),
    }),
    handler: (input, client) => client.createResponsePlan(input),
  }),
  defineTool({
    name: "CreateTimelineEvent",
    description: "Creates a custom timeline event on the incident details page.",
    method: "POST",
    path: "/createTimelineEvent",
    inputSchema: z.object({
      eventData: z.string().max(12000).describe("Short description of the event."),
      eventTime: timestampSchema,
      eventType: z.string().max(100).describe("Type of the event, e.g. Custom Event."),
      incidentRecordArn: arnSchema,
      clientToken: clientTokenSchema,
      eventReferences: z
        .array(z.record(z.string(), z.unknown()))
        .max(10)
        .optional()
        .describe("Resources or related items referenced by the event."),
    }),
    handler: (input, client) => client.createTimelineEvent(input),
  }),
  defineTool({
    name: "DeleteIncidentRecord",
    description: "Deletes one incident record.",
    method: "POST",
    path: "/deleteIncidentRecord",
    inputSchema: z.object({ arn: arnSchema }),
    handler: (input, client) => client.deleteIncidentRecord(input),
  }),
  defineTool({
    name: "DeleteReplicationSet",
    description: "Deletes every Region of the replication set and all Incident Manager data.",
    method: "POST",
    path: "/deleteReplicationSet#arn",
    inputSchema: z.object({ arn: arnSchema }),
    handler: (input, client) => client.deleteReplicationSet(input),
  }),
  defineTool({
    name: "DeleteResourcePolicy",
    description: "Deletes the resource policy that Resource Access Manager shares.",
    method: "POST",
    path: "/deleteResourcePolicy",
    inputSchema: z.object({
      policyId: z.string().max(256).describe("ID of the resource policy to delete."),
      resourceArn: arnSchema,
    }),
    handler: (input, client) => client.deleteResourcePolicy(input),
  }),
  defineTool({
    name: "DeleteResponsePlan",
    description: "Deletes one response plan and stops linked alarms from creating incidents.",
    method: "POST",
    path: "/deleteResponsePlan",
    inputSchema: z.object({ arn: arnSchema }),
    handler: (input, client) => client.deleteResponsePlan(input),
  }),
  defineTool({
    name: "DeleteTimelineEvent",
    description: "Deletes one timeline event from an incident.",
    method: "POST",
    path: "/deleteTimelineEvent",
    inputSchema: z.object({
      eventId: z.string().max(50).describe("ID of the event, as returned by ListTimelineEvents."),
      incidentRecordArn: arnSchema,
    }),
    handler: (input, client) => client.deleteTimelineEvent(input),
  }),
  defineTool({
    name: "GetIncidentRecord",
    description: "Returns the details of one incident record.",
    method: "GET",
    path: "/getIncidentRecord#arn",
    inputSchema: z.object({ arn: arnSchema }),
    handler: (input, client) => client.getIncidentRecord(input),
  }),
  defineTool({
    name: "GetReplicationSet",
    description: "Retrieves the Incident Manager replication set.",
    method: "GET",
    path: "/getReplicationSet#arn",
    inputSchema: z.object({ arn: arnSchema }),
    handler: (input, client) => client.getReplicationSet(input),
  }),
  defineTool({
    name: "GetResourcePolicies",
    description: "Retrieves the resource policies attached to one response plan.",
    method: "POST",
    path: "/getResourcePolicies#resourceArn",
    inputSchema: z.object({
      resourceArn: arnSchema,
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    }),
    handler: (input, client) => client.getResourcePolicies(input),
  }),
  defineTool({
    name: "GetResponsePlan",
    description: "Retrieves the details of one response plan.",
    method: "GET",
    path: "/getResponsePlan#arn",
    inputSchema: z.object({ arn: arnSchema }),
    handler: (input, client) => client.getResponsePlan(input),
  }),
  defineTool({
    name: "GetTimelineEvent",
    description: "Retrieves one timeline event by its ID and incident record.",
    method: "GET",
    path: "/getTimelineEvent#eventId&incidentRecordArn",
    inputSchema: z.object({
      eventId: z.string().max(50).describe("ID of the event."),
      incidentRecordArn: arnSchema,
    }),
    handler: (input, client) => client.getTimelineEvent(input),
  }),
  defineTool({
    name: "ListIncidentRecords",
    description: "Lists the incident records in the account.",
    method: "POST",
    path: "/listIncidentRecords",
    inputSchema: z.object({
      filters: z
        .array(z.record(z.string(), z.unknown()))
        .max(5)
        .optional()
        .describe("Filters on creationTime, impact, status or createdBy."),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    }),
    handler: (input, client) => {
      const { maxResults, nextToken, ...body } = input;
      return client.listIncidentRecords(body, { maxResults, nextToken });
    },
  }),
  defineTool({
    name: "ListRelatedItems",
    description: "Lists every related item of one incident record.",
    method: "POST",
    path: "/listRelatedItems",
    inputSchema: z.object({
      incidentRecordArn: arnSchema,
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    }),
    handler: (input, client) => {
      const { maxResults, nextToken, ...body } = input;
      return client.listRelatedItems(body, { maxResults, nextToken });
    },
  }),
  defineTool({
    name: "ListReplicationSets",
    description: "Lists the replication sets configured in the account.",
    method: "POST",
    path: "/listReplicationSets",
    inputSchema: z.object({ maxResults: maxResultsSchema, nextToken: nextTokenSchema }),
    handler: (input, client) => client.listReplicationSets(input, input),
  }),
  defineTool({
    name: "ListResponsePlans",
    description: "Lists the response plans in the account.",
    method: "POST",
    path: "/listResponsePlans",
    inputSchema: z.object({ maxResults: maxResultsSchema, nextToken: nextTokenSchema }),
    handler: (input, client) => client.listResponsePlans(input, input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags attached to one Incident Manager resource.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds tags to one Incident Manager resource.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema, tags: tagsSchema }),
    handler: (input, client) => client.tagResource(input),
  }),
  defineTool({
    name: "ListTimelineEvents",
    description: "Lists the timeline events of one incident record.",
    method: "POST",
    path: "/listTimelineEvents",
    inputSchema: z.object({
      incidentRecordArn: arnSchema,
      filters: z
        .array(z.record(z.string(), z.unknown()))
        .max(5)
        .optional()
        .describe("Filters on eventTime or eventType."),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
      sortBy: z.enum(["EVENT_TIME"]).optional().describe("Key to sort timeline events by."),
      sortOrder: z.enum(["ASCENDING", "DESCENDING"]).optional().describe("Sort direction."),
    }),
    handler: (input, client) => {
      const { maxResults, nextToken, ...body } = input;
      return client.listTimelineEvents(body, { maxResults, nextToken });
    },
  }),
  defineTool({
    name: "PutResourcePolicy",
    description: "Adds a resource policy to one response plan so it can be shared with RAM.",
    method: "POST",
    path: "/putResourcePolicy",
    inputSchema: z.object({
      policy: z.string().max(4000).describe("JSON resource policy document."),
      resourceArn: arnSchema,
    }),
    handler: (input, client) => client.putResourcePolicy(input),
  }),
  defineTool({
    name: "StartIncident",
    description: "Starts an incident from a CloudWatch alarm, EventBridge event or manually.",
    method: "POST",
    path: "/startIncident",
    inputSchema: z.object({
      responsePlanArn: arnSchema,
      clientToken: clientTokenSchema,
      impact: impactSchema,
      relatedItems: z
        .array(z.record(z.string(), z.unknown()))
        .max(100)
        .optional()
        .describe("Related items added to the incident for responders."),
      title: z.string().max(200).optional().describe("Title overriding the response plan title."),
      triggerDetails: z
        .record(z.string(), z.unknown())
        .optional()
        .describe("Details about what created the incident."),
    }),
    handler: (input, client) => client.startIncident(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from one Incident Manager resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tagKeys: z.array(z.string().max(128)).min(1).max(50).describe("Tag keys to remove."),
    }),
    handler: (input, client) => client.untagResource(input),
  }),
  defineTool({
    name: "UpdateDeletionProtection",
    description: "Allows or denies deletion of the final Region in the replication set.",
    method: "POST",
    path: "/updateDeletionProtection",
    inputSchema: z.object({
      arn: arnSchema,
      deletionProtected: z.boolean().describe("Whether deletion protection is on."),
      clientToken: clientTokenSchema,
    }),
    handler: (input, client) => client.updateDeletionProtection(input),
  }),
  defineTool({
    name: "UpdateIncidentRecord",
    description: "Updates the details of one incident record.",
    method: "POST",
    path: "/updateIncidentRecord",
    inputSchema: z.object({
      arn: arnSchema,
      chatChannel: z
        .record(z.string(), z.unknown())
        .optional()
        .describe("Chatbot chat channel used for collaboration."),
      clientToken: clientTokenSchema,
      impact: impactSchema,
      notificationTargets: z
        .array(z.object({ snsTopicArn: arnSchema.optional() }))
        .max(10)
        .optional()
        .describe("SNS topics notified when the incident updates."),
      status: z.enum(["OPEN", "RESOLVED"]).optional().describe("Status of the incident."),
      summary: z.string().max(8000).optional().describe("Longer description of the incident."),
      title: z.string().max(200).optional().describe("Brief description of the incident."),
    }),
    handler: (input, client) => client.updateIncidentRecord(input),
  }),
  defineTool({
    name: "UpdateRelatedItems",
    description: "Adds or removes related items from one incident record.",
    method: "POST",
    path: "/updateRelatedItems",
    inputSchema: z.object({
      incidentRecordArn: arnSchema,
      relatedItemsUpdate: z
        .object({
          itemToAdd: z.record(z.string(), z.unknown()).optional().describe("Related item to add."),
          itemToRemove: z.record(z.string(), z.unknown()).optional().describe("Related item to remove."),
        })
        .describe("Details about the related item change."),
      clientToken: clientTokenSchema,
    }),
    handler: (input, client) => client.updateRelatedItems(input),
  }),
  defineTool({
    name: "UpdateReplicationSet",
    description: "Adds or deletes Regions from the replication set.",
    method: "POST",
    path: "/updateReplicationSet",
    inputSchema: z.object({
      actions: z
        .array(z.record(z.string(), z.unknown()))
        .min(1)
        .max(1)
        .describe("Exactly one add or delete Region action."),
      arn: arnSchema,
      clientToken: clientTokenSchema,
    }),
    handler: (input, client) => client.updateReplicationSet(input),
  }),
  defineTool({
    name: "UpdateResponsePlan",
    description: "Updates one response plan.",
    method: "POST",
    path: "/updateResponsePlan",
    inputSchema: z.object({
      arn: arnSchema,
      actions: z
        .array(z.record(z.string(), z.unknown()))
        .max(1)
        .optional()
        .describe("Actions taken at the beginning of an incident."),
      chatChannel: z
        .record(z.string(), z.unknown())
        .optional()
        .describe("Chat channel used during an incident."),
      clientToken: clientTokenSchema,
      displayName: z.string().max(200).optional().describe("Long format name of the response plan."),
      engagements: z
        .array(z.string().max(2048))
        .max(5)
        .optional()
        .describe("ARNs of engaged contacts and escalation plans."),
      incidentTemplateDedupeString: z
        .string()
        .max(1000)
        .optional()
        .describe("String that suppresses duplicate incidents."),
      incidentTemplateImpact: impactSchema,
      incidentTemplateNotificationTargets: z
        .array(z.object({ snsTopicArn: arnSchema.optional() }))
        .max(10)
        .optional()
        .describe("SNS topics notified when the incident updates."),
      incidentTemplateSummary: z
        .string()
        .max(8000)
        .optional()
        .describe("Brief summary of the incident."),
      incidentTemplateTags: tagsSchema.optional(),
      incidentTemplateTitle: z.string().max(200).optional().describe("Title of the incident."),
      integrations: z
        .array(z.record(z.string(), z.unknown()))
        .max(1)
        .optional()
        .describe("Third-party integrations."),
    }),
    handler: (input, client) => client.updateResponsePlan(input),
  }),
  defineTool({
    name: "UpdateTimelineEvent",
    description: "Updates one custom timeline event.",
    method: "POST",
    path: "/updateTimelineEvent",
    inputSchema: z.object({
      eventId: z.string().max(50).describe("ID of the event to update."),
      incidentRecordArn: arnSchema,
      clientToken: clientTokenSchema,
      eventData: z.string().max(12000).optional().describe("Short description of the event."),
      eventReferences: z
        .array(z.record(z.string(), z.unknown()))
        .max(10)
        .optional()
        .describe("Replaces all references of the event."),
      eventTime: timestampSchema.optional(),
      eventType: z.string().max(100).optional().describe("Type of the event."),
    }),
    handler: (input, client) => client.updateTimelineEvent(input),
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
  client?: SsmIncidentsClient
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
