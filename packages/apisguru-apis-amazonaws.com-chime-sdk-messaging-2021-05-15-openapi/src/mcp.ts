/**
 * Semantic MCP server for the Amazon Chime SDK Messaging API (2021-05-15).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { ChimeMessagingClient, type JsonObject } from "./client";

const arnSchema = z
  .string()
  .regex(/^arn:[a-z0-9-.]{1,63}:[a-z0-9-.]{0,63}:[a-z0-9-.]{0,63}:[a-z0-9-.]{0,63}:[^/].{0,1023}$/)
  .describe("ARN of an Amazon Chime SDK resource.");

const messageIdSchema = z
  .string()
  .regex(/^[-_a-zA-Z0-9]*$/)
  .min(1)
  .max(128)
  .describe("Identifier of a channel message.");

const subChannelIdSchema = z
  .string()
  .regex(/^[-_a-zA-Z0-9]*$/)
  .min(1)
  .max(128)
  .describe("Identifier of a sub-channel in an elastic channel.");

const nextTokenSchema = z.string().min(0).max(2048).describe("Pagination token.");
const nextTokenStringSchema = z.string().describe("Pagination token.");
const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(50)
  .describe("Maximum number of results to return.");
const maxResultsStringSchema = z.string().describe("Pagination limit.");

const membershipTypeSchema = z
  .enum(["DEFAULT", "HIDDEN"])
  .describe("Membership type of the member in the channel.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("The tag key."),
    Value: z.string().min(1).max(256).describe("The tag value."),
  })
  .describe("A key-value tag pair.");

const processorSchema = z
  .object({
    Name: z.string().min(1).max(256).describe("The name of the processor."),
    Configuration: z
      .object({
        Lambda: z.object({
          ResourceArn: z
            .string()
            .regex(
              /^arn:aws:lambda:[a-z]{2}-[a-z]+-\d{1}:\d{12}:function:[a-zA-Z0-9\-_.]+(?::(?:\$LATEST|[a-zA-Z0-9\-_]+))?$/
            )
            .describe("ARN of the Lambda message processing function."),
          InvocationType: z.enum(["ASYNC"]).describe("How the Lambda function is invoked."),
        }),
      })
      .describe("Configuration of the processor."),
    ExecutionOrder: z.number().int().min(1).max(3).describe("The order in which the processor runs."),
    FallbackAction: z
      .enum(["CONTINUE", "ABORT"])
      .describe("What to do when communication with the processor fails."),
  })
  .describe("A processor Lambda function in a channel flow.");

const pushNotificationSchema = z
  .object({
    Title: z.string().min(1).max(50).optional(),
    Body: z.string().min(1).max(150).optional(),
    Type: z.enum(["DEFAULT", "VOIP"]).optional(),
  })
  .describe("The push notification configuration of a message.");

const messageAttributeMapSchema = z
  .record(
    z.string().min(1).max(64),
    z.object({ StringValues: z.array(z.string().min(1).max(512)).optional() })
  )
  .describe("Message attributes used for filtering.");

const targetSchema = z
  .object({ MemberArn: arnSchema.optional() })
  .describe("The target of a message.");

const expirationSettingsSchema = z
  .object({
    ExpirationDays: z.number().int().min(1).max(5475),
    ExpirationCriterion: z.enum(["CREATED_TIMESTAMP", "LAST_MESSAGE_TIMESTAMP"]),
  })
  .describe("Settings that control when a channel expires.");

const elasticChannelConfigurationSchema = z
  .object({
    MaximumSubChannels: z.number().int().min(2),
    TargetMembershipsPerSubChannel: z.number().int().min(2),
    MinimumMembershipPercentage: z.number().int().min(1).max(40),
  })
  .describe("Configuration of an elastic channel.");

const streamingConfigurationSchema = z
  .object({
    DataType: z.enum(["Channel", "ChannelMessage"]),
    ResourceArn: arnSchema,
  })
  .describe("A streaming configuration for Kinesis export.");

const searchFieldSchema = z
  .object({
    Key: z.enum(["MEMBERS"]).describe("The field to search on."),
    Values: z.array(z.string().min(1).max(512)).min(1).max(20).describe("Values to search for."),
    Operator: z.enum(["EQUALS", "INCLUDES"]).describe("How to compare the values."),
  })
  .describe("A field of the channel that is searched.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ChimeMessagingClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ChimeMessagingClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: ChimeMessagingClient) => Promise<unknown>;
}

let sharedClient: ChimeMessagingClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ChimeMessagingClient {
  if (sharedClient === null) {
    sharedClient = new ChimeMessagingClient();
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
    handler: (input: unknown, client?: ChimeMessagingClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateChannelFlow",
    description: "Associates a channel flow with a channel so messages are processed.",
    method: "PUT",
    path: "/channels/{channelArn}/channel-flow#x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      ChannelFlowArn: arnSchema,
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.associateChannelFlow(
        input.channelArn,
        { ChannelFlowArn: input.ChannelFlowArn },
        { chimeBearer: input.chimeBearer }
      ),
  }),
  defineTool({
    name: "BatchCreateChannelMembership",
    description: "Adds a specified number of users and bots to a channel.",
    method: "POST",
    path: "/channels/{channelArn}/memberships#operation=batch-create&x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      MemberArns: z.array(arnSchema).min(1).max(100),
      Type: membershipTypeSchema.optional(),
      SubChannelId: subChannelIdSchema.optional(),
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.batchCreateChannelMembership(
        input.channelArn,
        { MemberArns: input.MemberArns, Type: input.Type, SubChannelId: input.SubChannelId },
        { chimeBearer: input.chimeBearer }
      ),
  }),
  defineTool({
    name: "ChannelFlowCallback",
    description: "Calls back Chime SDK messaging with a channel-flow processing response.",
    method: "POST",
    path: "/channels/{channelArn}#operation=channel-flow-callback",
    inputSchema: z.object({
      channelArn: arnSchema,
      CallbackId: z.string().min(32).max(64),
      DeleteResource: z.boolean().optional(),
      ChannelMessage: z.object({
        MessageId: messageIdSchema,
        Content: z.string().min(1).optional(),
        Metadata: z.string().max(1024).optional(),
        PushNotification: pushNotificationSchema.optional(),
        MessageAttributes: messageAttributeMapSchema.optional(),
        SubChannelId: subChannelIdSchema.optional(),
        ContentType: z.string().max(45).optional(),
      }),
    }),
    handler: (input, client) =>
      client.channelFlowCallback(
        input.channelArn,
        {
          CallbackId: input.CallbackId,
          DeleteResource: input.DeleteResource,
          ChannelMessage: input.ChannelMessage,
        },
        {}
      ),
  }),
  defineTool({
    name: "CreateChannel",
    description: "Creates a channel to which users and bots can be added.",
    method: "POST",
    path: "/channels#x-amz-chime-bearer",
    inputSchema: z.object({
      AppInstanceArn: arnSchema,
      Name: z.string().min(1).max(256),
      ClientRequestToken: z
        .string()
        .regex(/^[-_a-zA-Z0-9]*$/)
        .min(2)
        .max(64),
      Mode: z.enum(["UNRESTRICTED", "RESTRICTED"]).optional(),
      Privacy: z.enum(["PUBLIC", "PRIVATE"]).optional(),
      Metadata: z.string().max(1024).optional(),
      Tags: z.array(tagSchema).min(1).max(50).optional(),
      ChannelId: z.string().min(1).max(64).optional(),
      MemberArns: z.array(arnSchema).min(1).max(10).optional(),
      ModeratorArns: z.array(arnSchema).min(1).max(10).optional(),
      ElasticChannelConfiguration: elasticChannelConfigurationSchema.optional(),
      ExpirationSettings: expirationSettingsSchema.optional(),
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.createChannel(
        {
          AppInstanceArn: input.AppInstanceArn,
          Name: input.Name,
          ClientRequestToken: input.ClientRequestToken,
          Mode: input.Mode,
          Privacy: input.Privacy,
          Metadata: input.Metadata,
          Tags: input.Tags,
          ChannelId: input.ChannelId,
          MemberArns: input.MemberArns,
          ModeratorArns: input.ModeratorArns,
          ElasticChannelConfiguration: input.ElasticChannelConfiguration,
          ExpirationSettings: input.ExpirationSettings,
        },
        { chimeBearer: input.chimeBearer }
      ),
  }),
  defineTool({
    name: "CreateChannelBan",
    description: "Permanently bans a member from a channel.",
    method: "POST",
    path: "/channels/{channelArn}/bans#x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      MemberArn: arnSchema,
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.createChannelBan(input.channelArn, { MemberArn: input.MemberArn }, {
        chimeBearer: input.chimeBearer,
      }),
  }),
  defineTool({
    name: "ListChannelBans",
    description: "Lists all the users and bots banned from a channel.",
    method: "GET",
    path: "/channels/{channelArn}/bans#x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      "max-results": maxResultsSchema.optional(),
      "next-token": nextTokenSchema.optional(),
      MaxResults: maxResultsStringSchema.optional(),
      NextToken: nextTokenStringSchema.optional(),
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.listChannelBans(input.channelArn, {
        chimeBearer: input.chimeBearer,
        query: {
          "max-results": input["max-results"],
          "next-token": input["next-token"],
          MaxResults: input.MaxResults,
          NextToken: input.NextToken,
        },
      }),
  }),
  defineTool({
    name: "CreateChannelFlow",
    description: "Creates a channel flow, a container for message processors.",
    method: "POST",
    path: "/channel-flows",
    inputSchema: z.object({
      AppInstanceArn: arnSchema,
      Processors: z.array(processorSchema).min(1).max(3),
      Name: z.string().min(1).max(256),
      ClientRequestToken: z
        .string()
        .regex(/^[-_a-zA-Z0-9]*$/)
        .min(2)
        .max(64),
      Tags: z.array(tagSchema).min(1).max(50).optional(),
    }),
    handler: (input, client) =>
      client.createChannelFlow(
        {
          AppInstanceArn: input.AppInstanceArn,
          Processors: input.Processors,
          Name: input.Name,
          ClientRequestToken: input.ClientRequestToken,
          Tags: input.Tags,
        },
        {}
      ),
  }),
  defineTool({
    name: "CreateChannelMembership",
    description: "Adds a member to a channel.",
    method: "POST",
    path: "/channels/{channelArn}/memberships#x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      MemberArn: arnSchema,
      Type: membershipTypeSchema,
      SubChannelId: subChannelIdSchema.optional(),
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.createChannelMembership(
        input.channelArn,
        { MemberArn: input.MemberArn, Type: input.Type, SubChannelId: input.SubChannelId },
        { chimeBearer: input.chimeBearer }
      ),
  }),
  defineTool({
    name: "ListChannelMemberships",
    description: "Lists all channel memberships in a channel.",
    method: "GET",
    path: "/channels/{channelArn}/memberships#x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      type: membershipTypeSchema.optional(),
      "max-results": maxResultsSchema.optional(),
      "next-token": nextTokenSchema.optional(),
      "sub-channel-id": subChannelIdSchema.optional(),
      MaxResults: maxResultsStringSchema.optional(),
      NextToken: nextTokenStringSchema.optional(),
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.listChannelMemberships(input.channelArn, {
        chimeBearer: input.chimeBearer,
        query: {
          type: input.type,
          "max-results": input["max-results"],
          "next-token": input["next-token"],
          "sub-channel-id": input["sub-channel-id"],
          MaxResults: input.MaxResults,
          NextToken: input.NextToken,
        },
      }),
  }),
  defineTool({
    name: "CreateChannelModerator",
    description: "Creates a new channel moderator.",
    method: "POST",
    path: "/channels/{channelArn}/moderators#x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      ChannelModeratorArn: arnSchema,
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.createChannelModerator(
        input.channelArn,
        { ChannelModeratorArn: input.ChannelModeratorArn },
        { chimeBearer: input.chimeBearer }
      ),
  }),
  defineTool({
    name: "ListChannelModerators",
    description: "Lists all the moderators for a channel.",
    method: "GET",
    path: "/channels/{channelArn}/moderators#x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      "max-results": maxResultsSchema.optional(),
      "next-token": nextTokenSchema.optional(),
      MaxResults: maxResultsStringSchema.optional(),
      NextToken: nextTokenStringSchema.optional(),
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.listChannelModerators(input.channelArn, {
        chimeBearer: input.chimeBearer,
        query: {
          "max-results": input["max-results"],
          "next-token": input["next-token"],
          MaxResults: input.MaxResults,
          NextToken: input.NextToken,
        },
      }),
  }),
  defineTool({
    name: "DeleteChannel",
    description: "Immediately makes a channel and its memberships inaccessible.",
    method: "DELETE",
    path: "/channels/{channelArn}#x-amz-chime-bearer",
    inputSchema: z.object({ channelArn: arnSchema, chimeBearer: arnSchema.optional() }),
    handler: (input, client) =>
      client.deleteChannel(input.channelArn, { chimeBearer: input.chimeBearer }),
  }),
  defineTool({
    name: "DescribeChannel",
    description: "Returns the full details of a channel in an app instance.",
    method: "GET",
    path: "/channels/{channelArn}#x-amz-chime-bearer",
    inputSchema: z.object({ channelArn: arnSchema, chimeBearer: arnSchema.optional() }),
    handler: (input, client) =>
      client.describeChannel(input.channelArn, { chimeBearer: input.chimeBearer }),
  }),
  defineTool({
    name: "UpdateChannel",
    description: "Updates a channel's name, mode or metadata.",
    method: "PUT",
    path: "/channels/{channelArn}#x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      Name: z.string().min(1).max(256).optional(),
      Mode: z.enum(["UNRESTRICTED", "RESTRICTED"]).optional(),
      Metadata: z.string().max(1024).optional(),
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateChannel(
        input.channelArn,
        { Name: input.Name, Mode: input.Mode, Metadata: input.Metadata },
        { chimeBearer: input.chimeBearer }
      ),
  }),
  defineTool({
    name: "DeleteChannelBan",
    description: "Removes a member from a channel's ban list.",
    method: "DELETE",
    path: "/channels/{channelArn}/bans/{memberArn}#x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      memberArn: arnSchema,
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.deleteChannelBan(input.channelArn, input.memberArn, {
        chimeBearer: input.chimeBearer,
      }),
  }),
  defineTool({
    name: "DescribeChannelBan",
    description: "Returns the full details of a channel ban.",
    method: "GET",
    path: "/channels/{channelArn}/bans/{memberArn}#x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      memberArn: arnSchema,
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeChannelBan(input.channelArn, input.memberArn, {
        chimeBearer: input.chimeBearer,
      }),
  }),
  defineTool({
    name: "DeleteChannelFlow",
    description: "Deletes a channel flow.",
    method: "DELETE",
    path: "/channel-flows/{channelFlowArn}",
    inputSchema: z.object({ channelFlowArn: arnSchema }),
    handler: (input, client) => client.deleteChannelFlow(input.channelFlowArn, {}),
  }),
  defineTool({
    name: "DescribeChannelFlow",
    description: "Returns the full details of a channel flow.",
    method: "GET",
    path: "/channel-flows/{channelFlowArn}",
    inputSchema: z.object({ channelFlowArn: arnSchema }),
    handler: (input, client) => client.describeChannelFlow(input.channelFlowArn, {}),
  }),
  defineTool({
    name: "UpdateChannelFlow",
    description: "Updates channel flow attributes.",
    method: "PUT",
    path: "/channel-flows/{channelFlowArn}",
    inputSchema: z.object({
      channelFlowArn: arnSchema,
      Processors: z.array(processorSchema).min(1).max(3),
      Name: z.string().min(1).max(256),
    }),
    handler: (input, client) =>
      client.updateChannelFlow(
        input.channelFlowArn,
        { Processors: input.Processors, Name: input.Name },
        {}
      ),
  }),
  defineTool({
    name: "DeleteChannelMembership",
    description: "Removes a member from a channel.",
    method: "DELETE",
    path: "/channels/{channelArn}/memberships/{memberArn}#x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      memberArn: arnSchema,
      "sub-channel-id": subChannelIdSchema.optional(),
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.deleteChannelMembership(input.channelArn, input.memberArn, {
        chimeBearer: input.chimeBearer,
        query: { "sub-channel-id": input["sub-channel-id"] },
      }),
  }),
  defineTool({
    name: "DescribeChannelMembership",
    description: "Returns the full details of a user's channel membership.",
    method: "GET",
    path: "/channels/{channelArn}/memberships/{memberArn}#x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      memberArn: arnSchema,
      "sub-channel-id": subChannelIdSchema.optional(),
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeChannelMembership(input.channelArn, input.memberArn, {
        chimeBearer: input.chimeBearer,
        query: { "sub-channel-id": input["sub-channel-id"] },
      }),
  }),
  defineTool({
    name: "DeleteChannelMessage",
    description: "Deletes a channel message.",
    method: "DELETE",
    path: "/channels/{channelArn}/messages/{messageId}#x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      messageId: messageIdSchema,
      "sub-channel-id": subChannelIdSchema.optional(),
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.deleteChannelMessage(input.channelArn, input.messageId, {
        chimeBearer: input.chimeBearer,
        query: { "sub-channel-id": input["sub-channel-id"] },
      }),
  }),
  defineTool({
    name: "GetChannelMessage",
    description: "Gets the full details of a channel message.",
    method: "GET",
    path: "/channels/{channelArn}/messages/{messageId}#x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      messageId: messageIdSchema,
      "sub-channel-id": subChannelIdSchema.optional(),
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.getChannelMessage(input.channelArn, input.messageId, {
        chimeBearer: input.chimeBearer,
        query: { "sub-channel-id": input["sub-channel-id"] },
      }),
  }),
  defineTool({
    name: "UpdateChannelMessage",
    description: "Updates the content of a message.",
    method: "PUT",
    path: "/channels/{channelArn}/messages/{messageId}#x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      messageId: messageIdSchema,
      Content: z.string().min(1),
      Metadata: z.string().max(1024).optional(),
      SubChannelId: subChannelIdSchema.optional(),
      ContentType: z.string().max(45).optional(),
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateChannelMessage(
        input.channelArn,
        input.messageId,
        {
          Content: input.Content,
          Metadata: input.Metadata,
          SubChannelId: input.SubChannelId,
          ContentType: input.ContentType,
        },
        { chimeBearer: input.chimeBearer }
      ),
  }),
  defineTool({
    name: "DeleteChannelModerator",
    description: "Deletes a channel moderator.",
    method: "DELETE",
    path: "/channels/{channelArn}/moderators/{channelModeratorArn}#x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      channelModeratorArn: arnSchema,
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.deleteChannelModerator(input.channelArn, input.channelModeratorArn, {
        chimeBearer: input.chimeBearer,
      }),
  }),
  defineTool({
    name: "DescribeChannelModerator",
    description: "Returns the full details of a single channel moderator.",
    method: "GET",
    path: "/channels/{channelArn}/moderators/{channelModeratorArn}#x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      channelModeratorArn: arnSchema,
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeChannelModerator(input.channelArn, input.channelModeratorArn, {
        chimeBearer: input.chimeBearer,
      }),
  }),
  defineTool({
    name: "DeleteMessagingStreamingConfigurations",
    description: "Deletes the streaming configurations for an app instance.",
    method: "DELETE",
    path: "/app-instances/{appInstanceArn}/streaming-configurations",
    inputSchema: z.object({ appInstanceArn: arnSchema }),
    handler: (input, client) =>
      client.deleteMessagingStreamingConfigurations(input.appInstanceArn, {}),
  }),
  defineTool({
    name: "GetMessagingStreamingConfigurations",
    description: "Retrieves the data streaming configuration for an app instance.",
    method: "GET",
    path: "/app-instances/{appInstanceArn}/streaming-configurations",
    inputSchema: z.object({ appInstanceArn: arnSchema }),
    handler: (input, client) =>
      client.getMessagingStreamingConfigurations(input.appInstanceArn, {}),
  }),
  defineTool({
    name: "PutMessagingStreamingConfigurations",
    description: "Sets the data streaming configuration for an app instance.",
    method: "PUT",
    path: "/app-instances/{appInstanceArn}/streaming-configurations",
    inputSchema: z.object({
      appInstanceArn: arnSchema,
      StreamingConfigurations: z.array(streamingConfigurationSchema).min(1).max(2),
    }),
    handler: (input, client) =>
      client.putMessagingStreamingConfigurations(
        input.appInstanceArn,
        { StreamingConfigurations: input.StreamingConfigurations },
        {}
      ),
  }),
  defineTool({
    name: "DescribeChannelMembershipForAppInstanceUser",
    description: "Returns the details of a channel based on a user's membership.",
    method: "GET",
    path: "/channels/{channelArn}#scope=app-instance-user-membership&app-instance-user-arn&x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      "app-instance-user-arn": arnSchema,
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeChannelMembershipForAppInstanceUser(input.channelArn, {
        chimeBearer: input.chimeBearer,
        query: { "app-instance-user-arn": input["app-instance-user-arn"] },
      }),
  }),
  defineTool({
    name: "DescribeChannelModeratedByAppInstanceUser",
    description: "Returns the full details of a channel moderated by a user or bot.",
    method: "GET",
    path: "/channels/{channelArn}#scope=app-instance-user-moderated-channel&app-instance-user-arn&x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      "app-instance-user-arn": arnSchema,
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeChannelModeratedByAppInstanceUser(input.channelArn, {
        chimeBearer: input.chimeBearer,
        query: { "app-instance-user-arn": input["app-instance-user-arn"] },
      }),
  }),
  defineTool({
    name: "DisassociateChannelFlow",
    description: "Disassociates a channel flow from a channel.",
    method: "DELETE",
    path: "/channels/{channelArn}/channel-flow/{channelFlowArn}#x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      channelFlowArn: arnSchema,
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.disassociateChannelFlow(input.channelArn, input.channelFlowArn, {
        chimeBearer: input.chimeBearer,
      }),
  }),
  defineTool({
    name: "GetChannelMembershipPreferences",
    description: "Gets the membership preferences of a member for a channel.",
    method: "GET",
    path: "/channels/{channelArn}/memberships/{memberArn}/preferences#x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      memberArn: arnSchema,
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.getChannelMembershipPreferences(input.channelArn, input.memberArn, {
        chimeBearer: input.chimeBearer,
      }),
  }),
  defineTool({
    name: "PutChannelMembershipPreferences",
    description: "Sets the membership preferences of a member for a channel.",
    method: "PUT",
    path: "/channels/{channelArn}/memberships/{memberArn}/preferences#x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      memberArn: arnSchema,
      Preferences: z.object({
        PushNotifications: z
          .object({
            AllowNotifications: z.enum(["ALL", "NONE", "FILTERED"]),
            FilterRule: z.string().min(1).optional(),
          })
          .optional(),
      }),
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.putChannelMembershipPreferences(
        input.channelArn,
        input.memberArn,
        { Preferences: input.Preferences },
        { chimeBearer: input.chimeBearer }
      ),
  }),
  defineTool({
    name: "GetChannelMessageStatus",
    description: "Gets the intermediate status of a message going through channel flows.",
    method: "GET",
    path: "/channels/{channelArn}/messages/{messageId}#scope=message-status&x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      messageId: messageIdSchema,
      "sub-channel-id": subChannelIdSchema.optional(),
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.getChannelMessageStatus(input.channelArn, input.messageId, {
        chimeBearer: input.chimeBearer,
        query: { "sub-channel-id": input["sub-channel-id"] },
      }),
  }),
  defineTool({
    name: "GetMessagingSessionEndpoint",
    description: "Returns the details of the endpoint for the messaging session.",
    method: "GET",
    path: "/endpoints/messaging-session",
    inputSchema: z.object({}),
    handler: (_input, client) => client.getMessagingSessionEndpoint({}),
  }),
  defineTool({
    name: "ListChannelFlows",
    description: "Returns a paginated list of all channel flows under an app instance.",
    method: "GET",
    path: "/channel-flows#app-instance-arn",
    inputSchema: z.object({
      "app-instance-arn": arnSchema,
      "max-results": maxResultsSchema.optional(),
      "next-token": nextTokenSchema.optional(),
      MaxResults: maxResultsStringSchema.optional(),
      NextToken: nextTokenStringSchema.optional(),
    }),
    handler: (input, client) =>
      client.listChannelFlows({
        query: {
          "app-instance-arn": input["app-instance-arn"],
          "max-results": input["max-results"],
          "next-token": input["next-token"],
          MaxResults: input.MaxResults,
          NextToken: input.NextToken,
        },
      }),
  }),
  defineTool({
    name: "ListChannelMembershipsForAppInstanceUser",
    description: "Lists all channels that a user or bot is a part of.",
    method: "GET",
    path: "/channels#scope=app-instance-user-memberships&x-amz-chime-bearer",
    inputSchema: z.object({
      "app-instance-user-arn": arnSchema.optional(),
      "max-results": maxResultsSchema.optional(),
      "next-token": nextTokenSchema.optional(),
      MaxResults: maxResultsStringSchema.optional(),
      NextToken: nextTokenStringSchema.optional(),
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.listChannelMembershipsForAppInstanceUser({
        chimeBearer: input.chimeBearer,
        query: {
          "app-instance-user-arn": input["app-instance-user-arn"],
          "max-results": input["max-results"],
          "next-token": input["next-token"],
          MaxResults: input.MaxResults,
          NextToken: input.NextToken,
        },
      }),
  }),
  defineTool({
    name: "ListChannelMessages",
    description: "Lists all the messages in a channel, newest first by default.",
    method: "GET",
    path: "/channels/{channelArn}/messages#x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      "sort-order": z.enum(["ASCENDING", "DESCENDING"]).optional(),
      "not-before": z.string().datetime().optional(),
      "not-after": z.string().datetime().optional(),
      "max-results": maxResultsSchema.optional(),
      "next-token": nextTokenSchema.optional(),
      "sub-channel-id": subChannelIdSchema.optional(),
      MaxResults: maxResultsStringSchema.optional(),
      NextToken: nextTokenStringSchema.optional(),
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.listChannelMessages(input.channelArn, {
        chimeBearer: input.chimeBearer,
        query: {
          "sort-order": input["sort-order"],
          "not-before": input["not-before"],
          "not-after": input["not-after"],
          "max-results": input["max-results"],
          "next-token": input["next-token"],
          "sub-channel-id": input["sub-channel-id"],
          MaxResults: input.MaxResults,
          NextToken: input.NextToken,
        },
      }),
  }),
  defineTool({
    name: "SendChannelMessage",
    description: "Sends a message to a channel that the member belongs to.",
    method: "POST",
    path: "/channels/{channelArn}/messages#x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      Content: z.string().min(1),
      Type: z.enum(["STANDARD", "CONTROL"]),
      Persistence: z.enum(["PERSISTENT", "NON_PERSISTENT"]),
      ClientRequestToken: z
        .string()
        .regex(/^[-_a-zA-Z0-9]*$/)
        .min(2)
        .max(64),
      Metadata: z.string().max(1024).optional(),
      PushNotification: pushNotificationSchema.optional(),
      MessageAttributes: messageAttributeMapSchema.optional(),
      SubChannelId: subChannelIdSchema.optional(),
      ContentType: z.string().max(45).optional(),
      Target: z.array(targetSchema).min(1).max(1).optional(),
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.sendChannelMessage(
        input.channelArn,
        {
          Content: input.Content,
          Type: input.Type,
          Persistence: input.Persistence,
          ClientRequestToken: input.ClientRequestToken,
          Metadata: input.Metadata,
          PushNotification: input.PushNotification,
          MessageAttributes: input.MessageAttributes,
          SubChannelId: input.SubChannelId,
          ContentType: input.ContentType,
          Target: input.Target,
        },
        { chimeBearer: input.chimeBearer }
      ),
  }),
  defineTool({
    name: "ListChannels",
    description: "Lists all channels created under a single app instance.",
    method: "GET",
    path: "/channels#app-instance-arn&x-amz-chime-bearer",
    inputSchema: z.object({
      "app-instance-arn": arnSchema,
      privacy: z.enum(["PUBLIC", "PRIVATE"]).optional(),
      "max-results": maxResultsSchema.optional(),
      "next-token": nextTokenSchema.optional(),
      MaxResults: maxResultsStringSchema.optional(),
      NextToken: nextTokenStringSchema.optional(),
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.listChannels({
        chimeBearer: input.chimeBearer,
        query: {
          "app-instance-arn": input["app-instance-arn"],
          privacy: input.privacy,
          "max-results": input["max-results"],
          "next-token": input["next-token"],
          MaxResults: input.MaxResults,
          NextToken: input.NextToken,
        },
      }),
  }),
  defineTool({
    name: "ListChannelsAssociatedWithChannelFlow",
    description: "Lists all channels associated with a specified channel flow.",
    method: "GET",
    path: "/channels#scope=channel-flow-associations&channel-flow-arn",
    inputSchema: z.object({
      "channel-flow-arn": arnSchema,
      "max-results": maxResultsSchema.optional(),
      "next-token": nextTokenSchema.optional(),
      MaxResults: maxResultsStringSchema.optional(),
      NextToken: nextTokenStringSchema.optional(),
    }),
    handler: (input, client) =>
      client.listChannelsAssociatedWithChannelFlow({
        query: {
          "channel-flow-arn": input["channel-flow-arn"],
          "max-results": input["max-results"],
          "next-token": input["next-token"],
          MaxResults: input.MaxResults,
          NextToken: input.NextToken,
        },
      }),
  }),
  defineTool({
    name: "ListChannelsModeratedByAppInstanceUser",
    description: "Lists the channels moderated by a user or bot.",
    method: "GET",
    path: "/channels#scope=app-instance-user-moderated-channels&x-amz-chime-bearer",
    inputSchema: z.object({
      "app-instance-user-arn": arnSchema.optional(),
      "max-results": maxResultsSchema.optional(),
      "next-token": nextTokenSchema.optional(),
      MaxResults: maxResultsStringSchema.optional(),
      NextToken: nextTokenStringSchema.optional(),
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.listChannelsModeratedByAppInstanceUser({
        chimeBearer: input.chimeBearer,
        query: {
          "app-instance-user-arn": input["app-instance-user-arn"],
          "max-results": input["max-results"],
          "next-token": input["next-token"],
          MaxResults: input.MaxResults,
          NextToken: input.NextToken,
        },
      }),
  }),
  defineTool({
    name: "ListSubChannels",
    description: "Lists all the sub-channels in an elastic channel.",
    method: "GET",
    path: "/channels/{channelArn}/subchannels#x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      "max-results": maxResultsSchema.optional(),
      "next-token": nextTokenSchema.optional(),
      MaxResults: maxResultsStringSchema.optional(),
      NextToken: nextTokenStringSchema.optional(),
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.listSubChannels(input.channelArn, {
        chimeBearer: input.chimeBearer,
        query: {
          "max-results": input["max-results"],
          "next-token": input["next-token"],
          MaxResults: input.MaxResults,
          NextToken: input.NextToken,
        },
      }),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags applied to a Chime SDK messaging resource.",
    method: "GET",
    path: "/tags#arn",
    inputSchema: z.object({ arn: arnSchema }),
    handler: (input, client) => client.listTagsForResource(input.arn, {}),
  }),
  defineTool({
    name: "PutChannelExpirationSettings",
    description: "Sets the number of days before a channel is automatically deleted.",
    method: "PUT",
    path: "/channels/{channelArn}/expiration-settings",
    inputSchema: z.object({
      channelArn: arnSchema,
      ExpirationSettings: expirationSettingsSchema.optional(),
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.putChannelExpirationSettings(
        input.channelArn,
        { ExpirationSettings: input.ExpirationSettings },
        { chimeBearer: input.chimeBearer }
      ),
  }),
  defineTool({
    name: "RedactChannelMessage",
    description: "Redacts message content, but not metadata.",
    method: "POST",
    path: "/channels/{channelArn}/messages/{messageId}#operation=redact&x-amz-chime-bearer",
    inputSchema: z.object({
      channelArn: arnSchema,
      messageId: messageIdSchema,
      SubChannelId: subChannelIdSchema.optional(),
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.redactChannelMessage(
        input.channelArn,
        input.messageId,
        { SubChannelId: input.SubChannelId },
        { chimeBearer: input.chimeBearer }
      ),
  }),
  defineTool({
    name: "SearchChannels",
    description: "Searches channels by channel members.",
    method: "POST",
    path: "/channels#operation=search",
    inputSchema: z.object({
      Fields: z.array(searchFieldSchema).min(1).max(20),
      "max-results": maxResultsSchema.optional(),
      "next-token": nextTokenSchema.optional(),
      MaxResults: maxResultsStringSchema.optional(),
      NextToken: nextTokenStringSchema.optional(),
      chimeBearer: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.searchChannels(
        { Fields: input.Fields },
        {
          chimeBearer: input.chimeBearer,
          query: {
            "max-results": input["max-results"],
            "next-token": input["next-token"],
            MaxResults: input.MaxResults,
            NextToken: input.NextToken,
          },
        }
      ),
  }),
  defineTool({
    name: "TagResource",
    description: "Applies the specified tags to a Chime SDK messaging resource.",
    method: "POST",
    path: "/tags#operation=tag-resource",
    inputSchema: z.object({
      ResourceARN: arnSchema,
      Tags: z.array(tagSchema).min(1).max(50),
    }),
    handler: (input, client) =>
      client.tagResource({ ResourceARN: input.ResourceARN, Tags: input.Tags }, {}),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes the specified tags from a Chime SDK messaging resource.",
    method: "POST",
    path: "/tags#operation=untag-resource",
    inputSchema: z.object({
      ResourceARN: arnSchema,
      TagKeys: z.array(z.string().min(1).max(128)).min(1).max(50),
    }),
    handler: (input, client) =>
      client.untagResource({ ResourceARN: input.ResourceARN, TagKeys: input.TagKeys }, {}),
  }),
  defineTool({
    name: "UpdateChannelReadMarker",
    description: "Updates the read marker of a user in a channel.",
    method: "PUT",
    path: "/channels/{channelArn}/readMarker#x-amz-chime-bearer",
    inputSchema: z.object({ channelArn: arnSchema, chimeBearer: arnSchema.optional() }),
    handler: (input, client) =>
      client.updateChannelReadMarker(input.channelArn, { chimeBearer: input.chimeBearer }),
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
  client?: ChimeMessagingClient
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

/** Every MCP tool name, useful for discovery and smoke tests. */
export const MCP_TOOL_NAMES: readonly string[] = MCP_TOOLS.map((tool) => tool.name);
