/**
 * Semantic MCP server for Amazon Pinpoint SMS and Voice, version 2
 * (API version 2022-03-31).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  SERVICE_TARGET_PREFIX,
  SmsVoiceV2Client,
  type JsonObject,
  type OperationId,
} from "./client";

const resourceIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[A-Za-z0-9_:/-]+$/)
  .describe(
    "Resource identifier or Amazon Resource Name, for example a PoolId, PoolArn, PhoneNumberId, OptOutListName or ConfigurationSetName."
  );

const arnSchema = z
  .string()
  .min(20)
  .max(256)
  .regex(/^arn:[A-Za-z0-9_:/-]+$/)
  .describe("Amazon Resource Name of the resource, e.g. arn:aws:sms-voice:us-east-1:123456789012:pool/pool-1234.");

const isoCountryCodeSchema = z
  .string()
  .length(2)
  .regex(/^[A-Z]{2}$/)
  .describe("Two-character ISO 3166-1 alpha-2 country code, e.g. US.");

const phoneNumberSchema = z
  .string()
  .min(1)
  .max(20)
  .regex(/^\+?[1-9][0-9]{1,18}$/)
  .describe("Destination phone number in E.164 format, e.g. +12065550100.");

const messageTypeSchema = z
  .enum(["TRANSACTIONAL", "PROMOTIONAL"])
  .describe("Message type: TRANSACTIONAL for time-sensitive messages, PROMOTIONAL for marketing.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Pagination token returned by a previous call.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results to return per page.");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[!-~]+$/)
  .describe("Idempotency token; a random token is generated when omitted.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Tag key."),
    Value: z.string().max(256).describe("Tag value."),
  })
  .describe("A key and value pair tag.");

const tagListSchema = z.array(tagSchema).max(200).describe("Array of key and value pair tags.");

const eventTypeSchema = z
  .enum([
    "ALL",
    "TEXT_ALL",
    "TEXT_SENT",
    "TEXT_PENDING",
    "TEXT_QUEUED",
    "TEXT_SUCCESSFUL",
    "TEXT_DELIVERED",
    "TEXT_INVALID",
    "TEXT_INVALID_MESSAGE",
    "TEXT_UNREACHABLE",
    "TEXT_CARRIER_UNREACHABLE",
    "TEXT_BLOCKED",
    "TEXT_CARRIER_BLOCKED",
    "TEXT_SPAM",
    "TEXT_UNKNOWN",
    "TEXT_TTL_EXPIRED",
    "VOICE_ALL",
    "VOICE_INITIATED",
    "VOICE_RINGING",
    "VOICE_ANSWERED",
    "VOICE_COMPLETED",
    "VOICE_BUSY",
    "VOICE_NO_ANSWER",
    "VOICE_FAILED",
    "VOICE_TTL_EXPIRED",
  ])
  .describe("Message event type to log, or ALL for every event type.");

const eventTypeListSchema = z
  .array(eventTypeSchema)
  .min(1)
  .max(25)
  .describe("Event types that determine which events to log.");

const cloudWatchLogsDestinationSchema = z
  .object({
    IamRoleArn: z.string().min(20).max(2048).describe("IAM role able to write to CloudWatch."),
    LogGroupArn: z.string().min(20).max(2048).describe("CloudWatch log group ARN to record events in."),
  })
  .describe("CloudWatch Logs event destination.");

const kinesisFirehoseDestinationSchema = z
  .object({
    IamRoleArn: z.string().min(20).max(2048).describe("IAM role able to write to Firehose."),
    DeliveryStreamArn: z.string().min(20).max(2048).describe("Kinesis Data Firehose delivery stream ARN."),
  })
  .describe("Kinesis Data Firehose event destination.");

const snsDestinationSchema = z
  .object({
    TopicArn: z.string().min(20).max(2048).describe("Amazon SNS topic ARN to publish events to."),
  })
  .describe("Amazon SNS event destination.");

const contextMapSchema = z
  .record(z.string().min(1).max(800))
  .describe("Custom key/value data logged to the event destination.");

const filterSchema = z
  .object({
    Name: z.string().describe("Name of the attribute to filter on."),
    Values: z.array(z.string()).min(1).max(20).describe("Values to filter for."),
  })
  .describe("A single filter applied to a describe operation.");

const filtersSchema = z.array(filterSchema).max(20).describe("Filters applied to the results.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: SmsVoiceV2Client;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SmsVoiceV2Client) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: OperationId;
  readonly description: string;
  readonly inputSchema: S;
}

let sharedClient: SmsVoiceV2Client | null = null;

/** Lazily created default client used when a handler receives no explicit one. */
export function getSharedClient(): SmsVoiceV2Client {
  if (sharedClient === null) {
    sharedClient = new SmsVoiceV2Client();
  }
  return sharedClient;
}

/** Selector path of one operation, matching the OpenAPI document exactly. */
export function targetPath(name: OperationId): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${name}`;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: targetPath(spec.name),
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: SmsVoiceV2Client): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as JsonObject;
      const active = client ?? getSharedClient();
      return active.call(spec.name, parsed);
    },
  };
}

const paginationFields = {
  NextToken: nextTokenSchema.optional(),
  MaxResults: maxResultsSchema.optional(),
};

const emptyInputSchema = z.object({}).describe("This operation takes no required input parameters.");

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateOriginationIdentity",
    description: "Associates the specified origination identity with a pool.",
    inputSchema: z.object({
      PoolId: resourceIdSchema.describe("Pool to update, as a PoolId or PoolArn."),
      OriginationIdentity: resourceIdSchema.describe(
        "Origination identity such as PhoneNumberId, PhoneNumberArn, SenderId or SenderIdArn."
      ),
      IsoCountryCode: isoCountryCodeSchema,
      ClientToken: clientTokenSchema.optional(),
    }),
  }),
  defineTool({
    name: "CreateConfigurationSet",
    description: "Creates a new configuration set that groups rules for SMS and voice messages.",
    inputSchema: z.object({
      ConfigurationSetName: z.string().min(1).max(64).describe("Name for the new configuration set."),
      Tags: tagListSchema.optional(),
      ClientToken: clientTokenSchema.optional(),
    }),
  }),
  defineTool({
    name: "CreateEventDestination",
    description:
      "Creates an event destination (CloudWatch Logs, Kinesis Data Firehose or SNS) in a configuration set.",
    inputSchema: z.object({
      ConfigurationSetName: resourceIdSchema.describe("Configuration set name or ARN."),
      EventDestinationName: z
        .string()
        .min(1)
        .max(64)
        .describe("Name that identifies the event destination."),
      MatchingEventTypes: eventTypeListSchema,
      CloudWatchLogsDestination: cloudWatchLogsDestinationSchema.optional(),
      KinesisFirehoseDestination: kinesisFirehoseDestinationSchema.optional(),
      SnsDestination: snsDestinationSchema.optional(),
      ClientToken: clientTokenSchema.optional(),
    }),
  }),
  defineTool({
    name: "CreateOptOutList",
    description: "Creates a new opt-out list holding phone numbers that must not be messaged.",
    inputSchema: z.object({
      OptOutListName: z.string().min(1).max(64).describe("Name of the new opt-out list."),
      Tags: tagListSchema.optional(),
      ClientToken: clientTokenSchema.optional(),
    }),
  }),
  defineTool({
    name: "CreatePool",
    description: "Creates a new pool and associates the specified origination identity with it.",
    inputSchema: z.object({
      OriginationIdentity: resourceIdSchema.describe("Origination identity for the new pool."),
      IsoCountryCode: isoCountryCodeSchema,
      MessageType: messageTypeSchema,
      DeletionProtectionEnabled: z.boolean().optional().describe("Prevents the pool from being deleted."),
      Tags: tagListSchema.optional(),
      ClientToken: clientTokenSchema.optional(),
    }),
  }),
  defineTool({
    name: "DeleteConfigurationSet",
    description: "Deletes an existing configuration set.",
    inputSchema: z.object({
      ConfigurationSetName: resourceIdSchema.describe("Configuration set name or ARN to delete."),
    }),
  }),
  defineTool({
    name: "DeleteDefaultMessageType",
    description: "Deletes the default message type of a configuration set.",
    inputSchema: z.object({
      ConfigurationSetName: resourceIdSchema.describe("Configuration set name or ARN."),
    }),
  }),
  defineTool({
    name: "DeleteDefaultSenderId",
    description: "Deletes the default sender ID of a configuration set.",
    inputSchema: z.object({
      ConfigurationSetName: resourceIdSchema.describe("Configuration set name or ARN."),
    }),
  }),
  defineTool({
    name: "DeleteEventDestination",
    description: "Deletes an existing event destination from a configuration set.",
    inputSchema: z.object({
      ConfigurationSetName: resourceIdSchema.describe("Configuration set name or ARN."),
      EventDestinationName: z.string().min(1).max(64).describe("Event destination to delete."),
    }),
  }),
  defineTool({
    name: "DeleteKeyword",
    description: "Deletes an existing keyword from an origination phone number or pool.",
    inputSchema: z.object({
      OriginationIdentity: resourceIdSchema.describe("Phone number or pool owning the keyword."),
      Keyword: z.string().min(1).max(30).describe("Keyword to delete."),
    }),
  }),
  defineTool({
    name: "DeleteOptOutList",
    description: "Deletes an existing opt-out list and every opted out number it contains.",
    inputSchema: z.object({
      OptOutListName: resourceIdSchema.describe("Opt-out list name or ARN to delete."),
    }),
  }),
  defineTool({
    name: "DeleteOptedOutNumber",
    description: "Deletes an opted out destination number from an opt-out list.",
    inputSchema: z.object({
      OptOutListName: resourceIdSchema.describe("Opt-out list name or ARN."),
      OptedOutNumber: phoneNumberSchema,
    }),
  }),
  defineTool({
    name: "DeletePool",
    description: "Deletes an existing pool and disassociates all of its origination identities.",
    inputSchema: z.object({
      PoolId: resourceIdSchema.describe("Pool to delete, as a PoolId or PoolArn."),
    }),
  }),
  defineTool({
    name: "DeleteTextMessageSpendLimitOverride",
    description: "Deletes the account-level monthly spend limit override for text messages.",
    inputSchema: emptyInputSchema,
  }),
  defineTool({
    name: "DeleteVoiceMessageSpendLimitOverride",
    description: "Deletes the account-level monthly spend limit override for voice messages.",
    inputSchema: emptyInputSchema,
  }),
  defineTool({
    name: "DescribeAccountAttributes",
    description: "Describes attributes of the AWS account, such as account tier.",
    inputSchema: z.object(paginationFields),
  }),
  defineTool({
    name: "DescribeAccountLimits",
    description: "Describes the current resource quotas for the account.",
    inputSchema: z.object(paginationFields),
  }),
  defineTool({
    name: "DescribeConfigurationSets",
    description: "Describes the specified configuration sets or all configuration sets in the account.",
    inputSchema: z.object({
      ConfigurationSetNames: z.array(resourceIdSchema).max(5).optional(),
      Filters: filtersSchema.optional(),
      ...paginationFields,
    }),
  }),
  defineTool({
    name: "DescribeKeywords",
    description: "Describes the specified keywords or all keywords on a phone number or pool.",
    inputSchema: z.object({
      OriginationIdentity: resourceIdSchema.describe("Phone number or pool to inspect."),
      Keywords: z.array(z.string().min(1).max(30)).max(5).optional(),
      Filters: filtersSchema.optional(),
      ...paginationFields,
    }),
  }),
  defineTool({
    name: "DescribeOptOutLists",
    description: "Describes the specified opt-out lists or all opt-out lists in the account.",
    inputSchema: z.object({
      OptOutListNames: z.array(resourceIdSchema).max(5).optional(),
      ...paginationFields,
    }),
  }),
  defineTool({
    name: "DescribeOptedOutNumbers",
    description: "Describes opted out destination numbers within an opt-out list.",
    inputSchema: z.object({
      OptOutListName: resourceIdSchema.describe("Opt-out list name or ARN."),
      OptedOutNumbers: z.array(phoneNumberSchema).max(5).optional(),
      Filters: filtersSchema.optional(),
      ...paginationFields,
    }),
  }),
  defineTool({
    name: "DescribePhoneNumbers",
    description: "Describes the specified origination phone numbers or all phone numbers in the account.",
    inputSchema: z.object({
      PhoneNumberIds: z.array(resourceIdSchema).max(5).optional(),
      Filters: filtersSchema.optional(),
      ...paginationFields,
    }),
  }),
  defineTool({
    name: "DescribePools",
    description: "Retrieves the specified pools or all pools in the account.",
    inputSchema: z.object({
      PoolIds: z.array(resourceIdSchema).max(5).optional(),
      Filters: filtersSchema.optional(),
      ...paginationFields,
    }),
  }),
  defineTool({
    name: "DescribeSenderIds",
    description: "Describes the specified sender IDs or all sender IDs in the account.",
    inputSchema: z.object({
      SenderIds: z
        .array(
          z.object({ SenderId: resourceIdSchema, IsoCountryCode: isoCountryCodeSchema })
        )
        .max(5)
        .optional(),
      Filters: filtersSchema.optional(),
      ...paginationFields,
    }),
  }),
  defineTool({
    name: "DescribeSpendLimits",
    description: "Describes the monthly spend limits for sending voice and text messages.",
    inputSchema: z.object(paginationFields),
  }),
  defineTool({
    name: "DisassociateOriginationIdentity",
    description: "Removes the specified origination identity from an existing pool.",
    inputSchema: z.object({
      PoolId: resourceIdSchema.describe("Pool to disassociate, as a PoolId or PoolArn."),
      OriginationIdentity: resourceIdSchema.describe("Origination identity to remove."),
      IsoCountryCode: isoCountryCodeSchema,
      ClientToken: clientTokenSchema.optional(),
    }),
  }),
  defineTool({
    name: "ListPoolOriginationIdentities",
    description: "Lists all origination identities associated with a pool.",
    inputSchema: z.object({
      PoolId: resourceIdSchema.describe("Pool to list, as a PoolId or PoolArn."),
      Filters: filtersSchema.optional(),
      ...paginationFields,
    }),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists all tags associated with a resource.",
    inputSchema: z.object({ ResourceArn: arnSchema }),
  }),
  defineTool({
    name: "PutKeyword",
    description: "Creates or updates a keyword configuration on a phone number or pool.",
    inputSchema: z.object({
      OriginationIdentity: resourceIdSchema.describe("Phone number or pool owning the keyword."),
      Keyword: z.string().min(1).max(30).describe("Keyword to create or update."),
      KeywordMessage: z.string().min(1).max(1600).describe("Message sent when the keyword is received."),
      KeywordAction: z
        .enum(["AUTOMATIC_RESPONSE", "OPT_OUT", "OPT_IN"])
        .optional()
        .describe("Action to perform when the keyword is received."),
    }),
  }),
  defineTool({
    name: "PutOptedOutNumber",
    description: "Creates an opted out destination phone number in an opt-out list.",
    inputSchema: z.object({
      OptOutListName: resourceIdSchema.describe("Opt-out list name or ARN."),
      OptedOutNumber: phoneNumberSchema,
    }),
  }),
  defineTool({
    name: "ReleasePhoneNumber",
    description: "Releases an existing origination phone number from the account.",
    inputSchema: z.object({
      PhoneNumberId: resourceIdSchema.describe("Phone number to release, as PhoneNumberId or ARN."),
    }),
  }),
  defineTool({
    name: "RequestPhoneNumber",
    description: "Requests an origination phone number for use in the account.",
    inputSchema: z.object({
      IsoCountryCode: isoCountryCodeSchema,
      MessageType: messageTypeSchema,
      NumberCapabilities: z
        .array(z.enum(["SMS", "VOICE"]))
        .min(1)
        .max(2)
        .describe("Whether the number is used for SMS, voice or both."),
      NumberType: z
        .enum(["LONG_CODE", "TOLL_FREE", "TEN_DLC"])
        .describe("Type of phone number to request."),
      OptOutListName: resourceIdSchema.optional(),
      PoolId: resourceIdSchema.optional(),
      RegistrationId: z.string().min(1).max(64).optional(),
      DeletionProtectionEnabled: z.boolean().optional(),
      Tags: tagListSchema.optional(),
      ClientToken: clientTokenSchema.optional(),
    }),
  }),
  defineTool({
    name: "SendTextMessage",
    description: "Creates a new text message and sends it to a recipient phone number.",
    inputSchema: z.object({
      DestinationPhoneNumber: phoneNumberSchema,
      OriginationIdentity: resourceIdSchema.optional().describe(
        "Origination identity such as PhoneNumber, SenderId, PoolId or their ARNs."
      ),
      MessageBody: z.string().min(1).max(1600).optional().describe("Body of the text message."),
      MessageType: messageTypeSchema.optional(),
      Keyword: z.string().min(1).max(30).optional(),
      ConfigurationSetName: resourceIdSchema.optional(),
      MaxPrice: z.string().min(2).max(8).optional().describe("Maximum spend per message part, in USD."),
      TimeToLive: z.number().int().min(5).max(259200).optional().describe("Validity in seconds."),
      Context: contextMapSchema.optional(),
      DestinationCountryParameters: z
        .record(z.string().min(1).max(64))
        .optional()
        .describe("Country-specific registration parameters, e.g. IN_TEMPLATE_ID."),
      DryRun: z.boolean().optional().describe("Validates the message without sending it."),
    }),
  }),
  defineTool({
    name: "SendVoiceMessage",
    description: "Sends a voice message, converting the text body with Amazon Polly.",
    inputSchema: z.object({
      DestinationPhoneNumber: phoneNumberSchema,
      OriginationIdentity: resourceIdSchema.describe("Origination identity for the voice call."),
      MessageBody: z.string().min(1).max(6000).optional().describe("Text to convert to a voice message."),
      MessageBodyTextType: z.enum(["TEXT", "SSML"]).optional(),
      VoiceId: z.string().min(1).max(64).optional().describe("Amazon Polly voice ID, MATTHEW by default."),
      ConfigurationSetName: resourceIdSchema.optional(),
      MaxPricePerMinute: z.string().min(2).max(8).optional(),
      TimeToLive: z.number().int().min(5).max(259200).optional(),
      Context: contextMapSchema.optional(),
      DryRun: z.boolean().optional(),
    }),
  }),
  defineTool({
    name: "SetDefaultMessageType",
    description: "Sets the default message type on a configuration set.",
    inputSchema: z.object({
      ConfigurationSetName: resourceIdSchema.describe("Configuration set name or ARN."),
      MessageType: messageTypeSchema,
    }),
  }),
  defineTool({
    name: "SetDefaultSenderId",
    description: "Sets the default sender ID on a configuration set.",
    inputSchema: z.object({
      ConfigurationSetName: resourceIdSchema.describe("Configuration set name or ARN."),
      SenderId: z.string().min(1).max(11).describe("Default sender ID for the configuration set."),
    }),
  }),
  defineTool({
    name: "SetTextMessageSpendLimitOverride",
    description: "Sets the account-level monthly spend limit override for text messages.",
    inputSchema: z.object({
      MonthlyLimit: z.number().int().min(0).max(1_000_000_000).describe("New monthly limit in USD."),
    }),
  }),
  defineTool({
    name: "SetVoiceMessageSpendLimitOverride",
    description: "Sets the account-level monthly spend limit override for voice messages.",
    inputSchema: z.object({
      MonthlyLimit: z.number().int().min(0).max(1_000_000_000).describe("New monthly limit in USD."),
    }),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds or overwrites the specified tags for a resource.",
    inputSchema: z.object({ ResourceArn: arnSchema, Tags: tagListSchema.min(1) }),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes the association of the specified tags from a resource.",
    inputSchema: z.object({
      ResourceArn: arnSchema,
      TagKeys: z.array(z.string().min(1).max(128)).min(1).max(200).describe("Tag keys to remove."),
    }),
  }),
  defineTool({
    name: "UpdateEventDestination",
    description: "Updates an existing event destination in a configuration set.",
    inputSchema: z.object({
      ConfigurationSetName: resourceIdSchema.describe("Configuration set name or ARN."),
      EventDestinationName: z.string().min(1).max(64).describe("Event destination to update."),
      Enabled: z.boolean().optional().describe("Enables or disables logging."),
      MatchingEventTypes: eventTypeListSchema.optional(),
      CloudWatchLogsDestination: cloudWatchLogsDestinationSchema.optional(),
      KinesisFirehoseDestination: kinesisFirehoseDestinationSchema.optional(),
      SnsDestination: snsDestinationSchema.optional(),
    }),
  }),
  defineTool({
    name: "UpdatePhoneNumber",
    description: "Updates the configuration of an existing origination phone number.",
    inputSchema: z.object({
      PhoneNumberId: resourceIdSchema.describe("Phone number to update, as ID or ARN."),
      TwoWayEnabled: z.boolean().optional(),
      TwoWayChannelArn: z.string().min(20).max(2048).optional(),
      SelfManagedOptOutsEnabled: z.boolean().optional(),
      OptOutListName: resourceIdSchema.optional(),
      DeletionProtectionEnabled: z.boolean().optional(),
    }),
  }),
  defineTool({
    name: "UpdatePool",
    description: "Updates the configuration of an existing pool.",
    inputSchema: z.object({
      PoolId: resourceIdSchema.describe("Pool to update, as a PoolId or PoolArn."),
      TwoWayEnabled: z.boolean().optional(),
      TwoWayChannelArn: z.string().min(20).max(2048).optional(),
      SelfManagedOptOutsEnabled: z.boolean().optional(),
      OptOutListName: resourceIdSchema.optional(),
      SharedRoutesEnabled: z.boolean().optional(),
      DeletionProtectionEnabled: z.boolean().optional(),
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
  client?: SmsVoiceV2Client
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
