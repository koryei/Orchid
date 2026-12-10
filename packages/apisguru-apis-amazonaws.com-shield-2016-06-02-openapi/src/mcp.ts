/**
 * Semantic MCP server for AWS Shield Advanced (API version 2016-06-02).
 *
 * Every operation of the OpenAPI document is exposed as exactly one MCP tool
 * with a strict Zod input schema and an executable handler wired to the
 * zero-dependency SDK client.
 */
import { z } from "zod";
import { ShieldClient, TARGET_PATH, type JsonObject } from "./client";

const protectionIdSchema = z
  .string()
  .min(36)
  .max(36)
  .regex(/^[a-zA-Z0-9-]*$/)
  .describe("The unique identifier (ID) for a Protection object, 36 characters.");

const protectionGroupIdSchema = z
  .string()
  .min(1)
  .max(36)
  .regex(/^[a-zA-Z0-9-]*$/)
  .describe("The name of the protection group, 1-36 alphanumeric or hyphen characters.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(2048)
  .regex(/^arn:aws.*/)
  .describe("An Amazon Resource Name (ARN) of an AWS resource.");

const logBucketSchema = z
  .string()
  .min(3)
  .max(63)
  .describe("The name of an Amazon S3 bucket that holds Shield log data.");

const roleArnSchema = z
  .string()
  .min(1)
  .max(2048)
  .regex(/^arn:aws:iam::\d{12}:role\/?[a-zA-Z_0-9+=,.@\-_/]+$/)
  .describe("The ARN of the IAM role the Shield Response Team will assume.");

const healthCheckArnSchema = z
  .string()
  .min(1)
  .max(2048)
  .regex(/^arn:aws:route53:::healthcheck\/\S{36}$/)
  .describe("The ARN of the Route 53 health check to associate.");

const attackIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9-]*$/)
  .describe("The unique identifier (ID) for the attack.");

const emailAddressSchema = z
  .string()
  .min(1)
  .max(150)
  .regex(/^\S+@\S+\.\S+$/)
  .describe("An email address the Shield Response Team can contact.");

const phoneNumberSchema = z
  .string()
  .min(1)
  .max(16)
  .regex(/^\+[1-9]\d{1,14}$/)
  .describe("A phone number in E.164 format, for example +12065551234.");

const contactNotesSchema = z
  .string()
  .min(1)
  .max(1024)
  .regex(/^[\w\s.,\-:/()+@]*$/)
  .describe("Additional notes regarding the contact.");

const emergencyContactSchema = z
  .object({
    EmailAddress: emailAddressSchema,
    PhoneNumber: phoneNumberSchema.describe("Optional phone number for the contact.").optional(),
    ContactNotes: contactNotesSchema.optional(),
  })
  .describe("Contact information used by the Shield Response Team (SRT).");

const emergencyContactListSchema = z
  .array(emergencyContactSchema)
  .min(0)
  .max(10)
  .describe("Up to 10 emergency contacts; at least one phone number enables engagement.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Tag key, case-sensitive.").optional(),
    Value: z.string().min(0).max(256).describe("Tag value, case-sensitive.").optional(),
  })
  .describe("A tag key/value pair.");

const tagListSchema = z.array(tagSchema).min(0).max(200).describe("Up to 200 resource tags.");

const tagKeyListSchema = z
  .array(z.string().min(1).max(128))
  .min(0)
  .max(200)
  .describe("The tag keys to remove from the resource.");

const protectionGroupAggregationSchema = z
  .enum(["SUM", "MEAN", "MAX"])
  .describe("How Shield combines resource data for the group.");

const protectionGroupPatternSchema = z
  .enum(["ALL", "ARBITRARY", "BY_RESOURCE_TYPE"])
  .describe("The criteria used to choose protected resources for the group.");

const protectedResourceTypeSchema = z
  .enum([
    "CLOUDFRONT_DISTRIBUTION",
    "ROUTE_53_HOSTED_ZONE",
    "ELASTIC_IP_ALLOCATION",
    "CLASSIC_LOAD_BALANCER",
    "APPLICATION_LOAD_BALANCER",
    "GLOBAL_ACCELERATOR",
  ])
  .describe("The AWS resource type protected by Shield Advanced.");

const protectionGroupMembersSchema = z
  .array(resourceArnSchema)
  .min(0)
  .max(10000)
  .describe("ARNs of the resources to include when Pattern is ARBITRARY.");

const maxResultsSchema = z
  .number()
  .int()
  .min(0)
  .max(10000)
  .describe("The greatest number of objects Shield Advanced should return.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(4096)
  .describe("Pagination token returned by a previous list call.");

const protectionNameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[ a-zA-Z0-9_.-]*$/)
  .describe("The friendly name of a protection.");

const timeRangeSchema = z
  .object({
    FromInclusive: z.string().describe("The start time, in Unix time in seconds.").optional(),
    ToExclusive: z.string().describe("The end time, in Unix time in seconds.").optional(),
  })
  .describe("A time range expressed as inclusive start and exclusive end timestamps.");

const autoRenewSchema = z
  .enum(["ENABLED", "DISABLED"])
  .describe("Whether the subscription renews automatically at the end of its term.");

const responseActionSchema = z
  .object({
    Block: z
      .object({})
      .describe("Configure WAF rules with the Block action.")
      .optional(),
    Count: z
      .object({})
      .describe("Configure WAF rules with the Count action.")
      .optional(),
  })
  .describe("The WAF action Shield Advanced should use in the rules it creates.");

const inclusionProtectionFiltersSchema = z
  .object({
    ResourceArns: z
      .array(resourceArnSchema)
      .min(1)
      .max(1)
      .describe("The ARN of the resource whose protection you want to retrieve.")
      .optional(),
    ProtectionNames: z
      .array(protectionNameSchema)
      .min(1)
      .max(1)
      .describe("The name of the protection that you want to retrieve.")
      .optional(),
    ResourceTypes: z
      .array(protectedResourceTypeSchema)
      .min(1)
      .max(1)
      .describe("The type of protected resource whose protections you want to retrieve.")
      .optional(),
  })
  .describe("Narrows the set of protections the call retrieves.");

const inclusionProtectionGroupFiltersSchema = z
  .object({
    ProtectionGroupIds: z
      .array(protectionGroupIdSchema)
      .min(1)
      .max(1)
      .describe("The ID of the protection group that you want to retrieve.")
      .optional(),
    Patterns: z
      .array(protectionGroupPatternSchema)
      .min(1)
      .max(1)
      .describe("The pattern of the protection groups that you want to retrieve.")
      .optional(),
    ResourceTypes: z
      .array(protectedResourceTypeSchema)
      .min(1)
      .max(1)
      .describe("The resource type of the protection groups that you want to retrieve.")
      .optional(),
    Aggregations: z
      .array(protectionGroupAggregationSchema)
      .min(1)
      .max(1)
      .describe("The aggregation setting of the protection groups that you want to retrieve.")
      .optional(),
  })
  .describe("Narrows the set of protection groups the call retrieves.");

const emptyInputSchema = z.object({}).describe("This operation takes no parameters.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ShieldClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ShieldClient) => Promise<unknown>;
}

interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

let sharedClient: ShieldClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ShieldClient {
  if (sharedClient === null) {
    sharedClient = new ShieldClient();
  }
  return sharedClient;
}

function defineTool(spec: ToolSpec): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: `${TARGET_PATH}${spec.name}`,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: ShieldClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as JsonObject;
      const active = client ?? getSharedClient();
      return active.call(spec.name, parsed);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateDRTLogBucket",
    description:
      "Authorizes the Shield Response Team (SRT) to access the specified Amazon S3 bucket containing log data.",
    inputSchema: z.object({
      LogBucket: logBucketSchema,
    }),
  }),
  defineTool({
    name: "AssociateDRTRole",
    description:
      "Authorizes the Shield Response Team (SRT) using the specified role to access your AWS account.",
    inputSchema: z.object({
      RoleArn: roleArnSchema,
    }),
  }),
  defineTool({
    name: "AssociateHealthCheck",
    description: "Adds health-based detection to the Shield Advanced protection for a resource.",
    inputSchema: z.object({
      ProtectionId: protectionIdSchema,
      HealthCheckArn: healthCheckArnSchema,
    }),
  }),
  defineTool({
    name: "AssociateProactiveEngagementDetails",
    description:
      "Initializes proactive engagement and sets the list of contacts for the Shield Response Team.",
    inputSchema: z.object({
      EmergencyContactList: emergencyContactListSchema,
    }),
  }),
  defineTool({
    name: "CreateProtection",
    description: "Enables Shield Advanced for a specific AWS resource.",
    inputSchema: z.object({
      Name: protectionNameSchema,
      ResourceArn: resourceArnSchema,
      Tags: tagListSchema.describe("Tags for the protection that is created.").optional(),
    }),
  }),
  defineTool({
    name: "CreateProtectionGroup",
    description:
      "Creates a grouping of protected resources so they can be handled as a collective.",
    inputSchema: z.object({
      ProtectionGroupId: protectionGroupIdSchema,
      Aggregation: protectionGroupAggregationSchema,
      Pattern: protectionGroupPatternSchema,
      ResourceType: protectedResourceTypeSchema
        .describe("Required when Pattern is BY_RESOURCE_TYPE."),
      Members: protectionGroupMembersSchema
        .describe("Required when Pattern is ARBITRARY.")
        .optional(),
      Tags: tagListSchema.describe("Tags for the protection group.").optional(),
    }),
  }),
  defineTool({
    name: "CreateSubscription",
    description: "Activates Shield Advanced for an account.",
    inputSchema: emptyInputSchema,
  }),
  defineTool({
    name: "DeleteProtection",
    description: "Deletes a Shield Advanced Protection.",
    inputSchema: z.object({
      ProtectionId: protectionIdSchema,
    }),
  }),
  defineTool({
    name: "DeleteProtectionGroup",
    description: "Removes the specified protection group.",
    inputSchema: z.object({
      ProtectionGroupId: protectionGroupIdSchema,
    }),
  }),
  defineTool({
    name: "DeleteSubscription",
    description: "Removes Shield Advanced from an account (deprecated by AWS).",
    inputSchema: emptyInputSchema,
  }),
  defineTool({
    name: "DescribeAttack",
    description: "Describes the details of a DDoS attack.",
    inputSchema: z.object({
      AttackId: attackIdSchema,
    }),
  }),
  defineTool({
    name: "DescribeAttackStatistics",
    description:
      "Provides information about the number and type of attacks Shield detected in the last year.",
    inputSchema: emptyInputSchema,
  }),
  defineTool({
    name: "DescribeDRTAccess",
    description:
      "Returns the current role and list of S3 log buckets used by the Shield Response Team.",
    inputSchema: emptyInputSchema,
  }),
  defineTool({
    name: "DescribeEmergencyContactSettings",
    description: "Lists the email addresses and phone numbers the SRT can use to contact you.",
    inputSchema: emptyInputSchema,
  }),
  defineTool({
    name: "DescribeProtection",
    description: "Lists the details of a Protection object.",
    inputSchema: z.object({
      ProtectionId: protectionIdSchema.optional(),
      ResourceArn: resourceArnSchema.optional(),
    }),
  }),
  defineTool({
    name: "DescribeProtectionGroup",
    description: "Returns the specification for the specified protection group.",
    inputSchema: z.object({
      ProtectionGroupId: protectionGroupIdSchema,
    }),
  }),
  defineTool({
    name: "DescribeSubscription",
    description: "Provides details about the Shield Advanced subscription for an account.",
    inputSchema: emptyInputSchema,
  }),
  defineTool({
    name: "DisableApplicationLayerAutomaticResponse",
    description:
      "Disables automatic application layer DDoS mitigation for the protected resource.",
    inputSchema: z.object({
      ResourceArn: resourceArnSchema,
    }),
  }),
  defineTool({
    name: "DisableProactiveEngagement",
    description: "Removes authorization from the SRT to notify contacts about escalations.",
    inputSchema: emptyInputSchema,
  }),
  defineTool({
    name: "DisassociateDRTLogBucket",
    description: "Removes the Shield Response Team's access to the specified Amazon S3 bucket.",
    inputSchema: z.object({
      LogBucket: logBucketSchema,
    }),
  }),
  defineTool({
    name: "DisassociateDRTRole",
    description: "Removes the Shield Response Team's access to your AWS account.",
    inputSchema: emptyInputSchema,
  }),
  defineTool({
    name: "DisassociateHealthCheck",
    description: "Removes health-based detection from the Shield Advanced protection.",
    inputSchema: z.object({
      ProtectionId: protectionIdSchema,
      HealthCheckArn: healthCheckArnSchema,
    }),
  }),
  defineTool({
    name: "EnableApplicationLayerAutomaticResponse",
    description:
      "Enables automatic application layer DDoS mitigation for the protected resource.",
    inputSchema: z.object({
      ResourceArn: resourceArnSchema,
      Action: responseActionSchema,
    }),
  }),
  defineTool({
    name: "EnableProactiveEngagement",
    description: "Authorizes the SRT to use email and phone to notify contacts about escalations.",
    inputSchema: emptyInputSchema,
  }),
  defineTool({
    name: "GetSubscriptionState",
    description: "Returns the SubscriptionState, either Active or Inactive.",
    inputSchema: emptyInputSchema,
  }),
  defineTool({
    name: "ListAttacks",
    description: "Returns all ongoing DDoS attacks or all attacks during a specified time period.",
    inputSchema: z.object({
      ResourceArns: z
        .array(resourceArnSchema)
        .describe("The ARNs of the resources that were attacked.")
        .optional(),
      StartTime: timeRangeSchema.describe("The start of the time period for the attacks.").optional(),
      EndTime: timeRangeSchema.describe("The end of the time period for the attacks.").optional(),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
  }),
  defineTool({
    name: "ListProtectionGroups",
    description: "Retrieves ProtectionGroup objects for the account, optionally filtered.",
    inputSchema: z.object({
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      InclusionFilters: inclusionProtectionGroupFiltersSchema.optional(),
    }),
  }),
  defineTool({
    name: "ListProtections",
    description: "Retrieves Protection objects for the account, optionally filtered.",
    inputSchema: z.object({
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      InclusionFilters: inclusionProtectionFiltersSchema.optional(),
    }),
  }),
  defineTool({
    name: "ListResourcesInProtectionGroup",
    description: "Retrieves the resources that are included in the protection group.",
    inputSchema: z.object({
      ProtectionGroupId: protectionGroupIdSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Gets information about AWS tags for a specified ARN in Shield.",
    inputSchema: z.object({
      ResourceARN: resourceArnSchema,
    }),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds or updates tags for a resource in Shield.",
    inputSchema: z.object({
      ResourceARN: resourceArnSchema,
      Tags: tagListSchema,
    }),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from a resource in Shield.",
    inputSchema: z.object({
      ResourceARN: resourceArnSchema,
      TagKeys: tagKeyListSchema,
    }),
  }),
  defineTool({
    name: "UpdateApplicationLayerAutomaticResponse",
    description:
      "Updates an existing automatic application layer DDoS mitigation configuration.",
    inputSchema: z.object({
      ResourceArn: resourceArnSchema,
      Action: responseActionSchema,
    }),
  }),
  defineTool({
    name: "UpdateEmergencyContactSettings",
    description: "Updates the list of email addresses and phone numbers the SRT can use.",
    inputSchema: z.object({
      EmergencyContactList: emergencyContactListSchema.optional(),
    }),
  }),
  defineTool({
    name: "UpdateProtectionGroup",
    description: "Updates an existing protection group.",
    inputSchema: z.object({
      ProtectionGroupId: protectionGroupIdSchema,
      Aggregation: protectionGroupAggregationSchema,
      Pattern: protectionGroupPatternSchema,
      ResourceType: protectedResourceTypeSchema
        .describe("Required when Pattern is BY_RESOURCE_TYPE.")
        .optional(),
      Members: protectionGroupMembersSchema
        .describe("Required when Pattern is ARBITRARY.")
        .optional(),
    }),
  }),
  defineTool({
    name: "UpdateSubscription",
    description: "Updates the details of an existing subscription.",
    inputSchema: z.object({
      AutoRenew: autoRenewSchema.optional(),
    }),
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
  client?: ShieldClient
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
