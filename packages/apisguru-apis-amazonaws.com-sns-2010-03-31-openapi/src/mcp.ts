/**
 * Semantic MCP server for Amazon Simple Notification Service (2010-03-31).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * The Amazon SNS query protocol declares both a `GET` and a `POST` variant for
 * each action, so each action yields two tools that share one schema.
 */
import { z } from "zod";
import { SnsClient, type JsonObject, type SnsAction, type SnsParams } from "./client";

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SnsClient) => Promise<unknown>;
}

/** Declarative description of one Amazon SNS action. */
interface ActionSpec {
  readonly action: SnsAction;
  readonly description: string;
  readonly fields: z.ZodRawShape;
}

let sharedClient: SnsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SnsClient {
  if (sharedClient === null) {
    sharedClient = new SnsClient();
  }
  return sharedClient;
}

const arnSchema = z
  .string()
  .min(1)
  .max(1011)
  .describe("Amazon Resource Name (ARN) of the resource.");

const topicArnSchema = arnSchema.describe("The ARN of the topic.");
const endpointArnSchema = arnSchema.describe("The ARN of the platform endpoint.");
const platformApplicationArnSchema = arnSchema.describe("The ARN of the platform application.");
const subscriptionArnSchema = arnSchema.describe("The ARN of the subscription.");
const resourceArnSchema = arnSchema.describe("The ARN of the resource to operate on.");

const phoneNumberSchema = z
  .string()
  .max(20)
  .regex(/^(\+[0-9]{8,}|[0-9]{0,9})$/, "Must be an E.164 phone number or a short code.")
  .describe("The destination phone number.");

const nextTokenSchema = z
  .string()
  .min(1)
  .describe("Token returned by a previous request to fetch the next page of results.");

const attributeMapSchema = z
  .record(z.string())
  .describe("Map of attribute names to attribute values.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("The tag key."),
    Value: z.string().max(256).describe("The tag value."),
  })
  .describe("A key/value tag.");

const messageAttributeSchema = z
  .object({
    DataType: z.string().describe("Logical data type: String, String.Array, Number or Binary."),
    StringValue: z.string().optional().describe("Value for string data types."),
    BinaryValue: z.string().optional().describe("Base64 value for the Binary data type."),
  })
  .describe("One message attribute value.");

const publishBatchEntrySchema = z
  .object({
    Id: z.string().min(1).max(80).describe("Identifier of the message inside the batch."),
    Message: z.string().describe("The body of the message."),
    Subject: z.string().optional().describe("The subject of the message."),
    MessageStructure: z.string().optional().describe("Set to json for per-protocol messages."),
    MessageAttributes: z.record(messageAttributeSchema).optional(),
    MessageDeduplicationId: z.string().max(128).optional(),
    MessageGroupId: z.string().max(128).optional(),
  })
  .describe("One entry of a PublishBatch request.");

/** Every Amazon SNS action with its MCP description and input fields. */
const ACTION_SPECS: readonly ActionSpec[] = [
  {
    action: "AddPermission",
    description: "Adds a statement to a topic's access control policy.",
    fields: {
      TopicArn: topicArnSchema,
      Label: z.string().describe("A unique identifier for the new policy statement."),
      AWSAccountId: z.array(z.string()).describe("Account IDs of the principals to grant access."),
      ActionName: z.array(z.string()).describe("The actions to allow for the principals."),
    },
  },
  {
    action: "CheckIfPhoneNumberIsOptedOut",
    description: "Reports whether a phone number opted out of receiving SMS messages.",
    fields: { phoneNumber: phoneNumberSchema },
  },
  {
    action: "ConfirmSubscription",
    description: "Confirms a subscription using the token sent to an endpoint.",
    fields: {
      TopicArn: topicArnSchema,
      Token: z.string().describe("Short-lived token sent to an endpoint by Subscribe."),
      AuthenticateOnUnsubscribe: z
        .string()
        .optional()
        .describe("Set to true to disallow unauthenticated unsubscribes."),
    },
  },
  {
    action: "CreatePlatformApplication",
    description: "Creates a platform application object for a push notification service.",
    fields: {
      Name: z.string().min(1).max(256).describe("The name of the platform application."),
      Platform: z.string().describe("The push notification platform, for example APNS or GCM."),
      Attributes: attributeMapSchema.describe("PlatformPrincipal and PlatformCredential values."),
    },
  },
  {
    action: "CreatePlatformEndpoint",
    description: "Creates an endpoint for a device and mobile app.",
    fields: {
      PlatformApplicationArn: platformApplicationArnSchema,
      Token: z.string().describe("Unique identifier issued by the notification service."),
      CustomUserData: z.string().max(2048).optional().describe("Arbitrary user data."),
      Attributes: attributeMapSchema.optional(),
    },
  },
  {
    action: "CreateSMSSandboxPhoneNumber",
    description: "Adds a destination phone number to the SMS sandbox and sends an OTP.",
    fields: {
      PhoneNumber: phoneNumberSchema,
      LanguageCode: z
        .enum([
          "en-US",
          "en-GB",
          "es-419",
          "es-ES",
          "de-DE",
          "fr-CA",
          "fr-FR",
          "it-IT",
          "ja-JP",
          "pt-BR",
          "kr-KR",
          "zh-CN",
          "zh-TW",
        ])
        .optional()
        .describe("Language of the one-time password message."),
    },
  },
  {
    action: "CreateTopic",
    description: "Creates a topic to which notifications can be published.",
    fields: {
      Name: z.string().min(1).max(256).describe("The name of the topic."),
      Attributes: attributeMapSchema.optional(),
      Tags: z.array(tagSchema).optional().describe("Tags to add to the new topic."),
      DataProtectionPolicy: z
        .string()
        .max(30720)
        .optional()
        .describe("JSON data protection policy document."),
    },
  },
  {
    action: "DeleteEndpoint",
    description: "Deletes the endpoint for a device and mobile app.",
    fields: { EndpointArn: endpointArnSchema },
  },
  {
    action: "DeletePlatformApplication",
    description: "Deletes a platform application object.",
    fields: { PlatformApplicationArn: platformApplicationArnSchema },
  },
  {
    action: "DeleteSMSSandboxPhoneNumber",
    description: "Deletes a verified or pending SMS sandbox phone number.",
    fields: { PhoneNumber: phoneNumberSchema },
  },
  {
    action: "DeleteTopic",
    description: "Deletes a topic and all its subscriptions.",
    fields: { TopicArn: topicArnSchema },
  },
  {
    action: "GetDataProtectionPolicy",
    description: "Retrieves a topic's inline data protection policy.",
    fields: { ResourceArn: resourceArnSchema },
  },
  {
    action: "GetEndpointAttributes",
    description: "Retrieves the attributes of a platform endpoint.",
    fields: { EndpointArn: endpointArnSchema },
  },
  {
    action: "GetPlatformApplicationAttributes",
    description: "Retrieves the attributes of a platform application.",
    fields: { PlatformApplicationArn: platformApplicationArnSchema },
  },
  {
    action: "GetSMSAttributes",
    description: "Returns the SMS settings of the account.",
    fields: {
      attributes: z.array(z.string()).optional().describe("Attribute names to return."),
    },
  },
  {
    action: "GetSMSSandboxAccountStatus",
    description: "Reports whether the account is in the SMS sandbox.",
    fields: {},
  },
  {
    action: "GetSubscriptionAttributes",
    description: "Returns the properties of a subscription.",
    fields: { SubscriptionArn: subscriptionArnSchema },
  },
  {
    action: "GetTopicAttributes",
    description: "Returns the properties of a topic.",
    fields: { TopicArn: topicArnSchema },
  },
  {
    action: "ListEndpointsByPlatformApplication",
    description: "Lists the endpoints of a platform application.",
    fields: {
      PlatformApplicationArn: platformApplicationArnSchema,
      NextToken: nextTokenSchema.optional(),
    },
  },
  {
    action: "ListOriginationNumbers",
    description: "Lists the account's dedicated origination numbers.",
    fields: {
      NextToken: nextTokenSchema.optional(),
      MaxResults: z.number().int().min(1).max(30).optional().describe("Maximum results to return."),
    },
  },
  {
    action: "ListPhoneNumbersOptedOut",
    description: "Lists the phone numbers that opted out of SMS messages.",
    fields: { nextToken: nextTokenSchema.optional() },
  },
  {
    action: "ListPlatformApplications",
    description: "Lists the platform applications.",
    fields: { NextToken: nextTokenSchema.optional() },
  },
  {
    action: "ListSMSSandboxPhoneNumbers",
    description: "Lists the SMS sandbox phone numbers of the account.",
    fields: {
      NextToken: nextTokenSchema.optional(),
      MaxResults: z.number().int().min(1).max(100).optional(),
    },
  },
  {
    action: "ListSubscriptions",
    description: "Lists the requester's subscriptions.",
    fields: { NextToken: nextTokenSchema.optional() },
  },
  {
    action: "ListSubscriptionsByTopic",
    description: "Lists the subscriptions of one topic.",
    fields: { TopicArn: topicArnSchema, NextToken: nextTokenSchema.optional() },
  },
  {
    action: "ListTagsForResource",
    description: "Lists the tags of a topic.",
    fields: { ResourceArn: resourceArnSchema },
  },
  {
    action: "ListTopics",
    description: "Lists the requester's topics.",
    fields: { NextToken: nextTokenSchema.optional() },
  },
  {
    action: "OptInPhoneNumber",
    description: "Opts a phone number back in to receive SMS messages.",
    fields: { phoneNumber: phoneNumberSchema },
  },
  {
    action: "Publish",
    description: "Sends a message to a topic, a phone number or an endpoint.",
    fields: {
      Message: z.string().describe("The message to send."),
      TopicArn: topicArnSchema.optional(),
      TargetArn: arnSchema.optional().describe("The ARN of the endpoint to target."),
      PhoneNumber: phoneNumberSchema.optional(),
      Subject: z.string().max(100).optional().describe("Subject line for email endpoints."),
      MessageStructure: z.string().optional().describe("Set to json for per-protocol messages."),
      MessageAttributes: z.record(messageAttributeSchema).optional(),
      MessageDeduplicationId: z.string().max(128).optional(),
      MessageGroupId: z.string().max(128).optional(),
    },
  },
  {
    action: "PublishBatch",
    description: "Publishes up to ten messages to one topic in a single call.",
    fields: {
      TopicArn: topicArnSchema,
      PublishBatchRequestEntries: z.array(publishBatchEntrySchema).min(1).max(10),
    },
  },
  {
    action: "PutDataProtectionPolicy",
    description: "Adds or updates a topic's data protection policy.",
    fields: {
      ResourceArn: resourceArnSchema,
      DataProtectionPolicy: z.string().max(30720).describe("JSON policy document."),
    },
  },
  {
    action: "RemovePermission",
    description: "Removes a statement from a topic's access control policy.",
    fields: {
      TopicArn: topicArnSchema,
      Label: z.string().describe("The label of the statement to remove."),
    },
  },
  {
    action: "SetEndpointAttributes",
    description: "Sets the attributes of a platform endpoint.",
    fields: { EndpointArn: endpointArnSchema, Attributes: attributeMapSchema },
  },
  {
    action: "SetPlatformApplicationAttributes",
    description: "Sets the attributes of a platform application.",
    fields: { PlatformApplicationArn: platformApplicationArnSchema, Attributes: attributeMapSchema },
  },
  {
    action: "SetSMSAttributes",
    description: "Sets the default SMS settings of the account.",
    fields: { attributes: attributeMapSchema.describe("SMS attribute names and their values.") },
  },
  {
    action: "SetSubscriptionAttributes",
    description: "Sets an attribute of a subscription.",
    fields: {
      SubscriptionArn: subscriptionArnSchema,
      AttributeName: z.string().describe("The name of the attribute to set."),
      AttributeValue: z.string().optional().describe("The new value, in JSON format."),
    },
  },
  {
    action: "SetTopicAttributes",
    description: "Sets an attribute of a topic.",
    fields: {
      TopicArn: topicArnSchema,
      AttributeName: z.string().describe("The name of the attribute to set."),
      AttributeValue: z.string().optional().describe("The new value of the attribute."),
    },
  },
  {
    action: "Subscribe",
    description: "Subscribes an endpoint to a topic.",
    fields: {
      TopicArn: topicArnSchema,
      Protocol: z.string().describe("The delivery protocol, for example https or sqs."),
      Endpoint: z.string().optional().describe("The endpoint that receives notifications."),
      Attributes: attributeMapSchema.optional(),
      ReturnSubscriptionArn: z.boolean().optional(),
    },
  },
  {
    action: "TagResource",
    description: "Adds tags to a topic.",
    fields: { ResourceArn: resourceArnSchema, Tags: z.array(tagSchema).min(1) },
  },
  {
    action: "Unsubscribe",
    description: "Deletes a subscription.",
    fields: { SubscriptionArn: subscriptionArnSchema },
  },
  {
    action: "UntagResource",
    description: "Removes tags from a topic.",
    fields: {
      ResourceArn: resourceArnSchema,
      TagKeys: z.array(z.string()).min(1).describe("The tag keys to remove."),
    },
  },
  {
    action: "VerifySMSSandboxPhoneNumber",
    description: "Verifies an SMS sandbox phone number with a one-time password.",
    fields: {
      PhoneNumber: phoneNumberSchema,
      OneTimePassword: z
        .string()
        .min(5)
        .max(8)
        .regex(/^[0-9]+$/, "Must be numeric.")
        .describe("The OTP sent to the destination number."),
    },
  },
];

const METHODS = ["GET", "POST"] as const;

function buildTools(spec: ActionSpec): McpTool[] {
  const inputSchema = z.object(spec.fields).passthrough();
  return METHODS.map((method) => ({
    name: `${method}_${spec.action}`,
    description: `${spec.description} (${method} /?Action=${spec.action})`,
    method,
    path: `/#Action=${spec.action}`,
    inputSchema,
    handler: (input: unknown, client?: SnsClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input);
      const active = client ?? getSharedClient();
      return active.call(spec.action, parsed as SnsParams, method);
    },
  }));
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = ACTION_SPECS.flatMap(buildTools);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: SnsClient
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
