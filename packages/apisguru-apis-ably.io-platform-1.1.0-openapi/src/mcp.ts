/**
 * Semantic MCP server for the Ably Platform REST API.
 *
 * Every OpenAPI operation is exposed as a single MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link AblyPlatformClient}.
 */
import { z } from "zod";
import {
  AblyPlatformClient,
  type ClientConfig,
  type ChannelSubscriptionRequest,
  type DeviceDetails,
  type Json,
  type Message,
  type PushPublishRequest,
  type TokenRequest,
} from "./client.js";

const jsonSchema: z.ZodType<Json> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonSchema),
    z.record(jsonSchema),
  ])
);

const channelId = z.string().min(1).describe("The channel's ID, e.g. 'my:channel'.");
const deviceId = z.string().min(1).describe("The device's unique ID.");
const keyName = z
  .string()
  .min(1)
  .describe("API key name comprising the app ID and key ID, e.g. 'xVLyHw.LMJZxw'.");

const historyShape = {
  start: z.string().optional().describe("Lower bound of the time range, in milliseconds since epoch."),
  limit: z.number().int().positive().max(1000).optional().describe("Maximum number of records to return."),
  end: z.string().optional().describe("Upper bound of the time range, in milliseconds since epoch."),
  direction: z.enum(["forwards", "backwards"]).optional().describe("Result ordering direction."),
};

const recipientSchema = z
  .object({
    clientId: z.string().optional().describe("Client ID of the recipient."),
    deviceId: z.string().optional().describe("Device ID of the recipient."),
    deviceToken: z.string().optional().describe("APNs device token."),
    registrationToken: z.string().optional().describe("GCM/FCM registration token."),
    transportType: z.enum(["apns", "fcm", "gcm"]).optional().describe("Push transport platform."),
  })
  .strict();

const notificationSchema = z
  .object({
    body: z.string().optional(),
    collapseKey: z.string().optional(),
    icon: z.string().optional(),
    sound: z.string().optional(),
    title: z.string().optional(),
  })
  .strict();

const pushSchema = z
  .object({
    apns: z.object({ notification: notificationSchema.optional() }).strict().optional(),
    data: z.string().optional().describe("Arbitrary key-value string payload."),
    fcm: z.object({ notification: notificationSchema.optional() }).strict().optional(),
    notification: notificationSchema.optional(),
    web: z.object({ notification: notificationSchema.optional() }).strict().optional(),
  })
  .strict();

const messageSchema = z
  .object({
    clientId: z.string().optional().describe("Client ID of the publisher."),
    connectionId: z.string().optional().describe("Connection ID of the publisher."),
    data: z.string().optional().describe("String encoded payload."),
    encoding: z.string().optional().describe("Remaining transformations not applied to the payload."),
    extras: z.object({ push: pushSchema.optional() }).strict().optional(),
    id: z.string().optional().describe("Publisher supplied idempotency ID."),
    name: z.string().optional().describe("Event name."),
    timestamp: z.number().int().optional().describe("Receive timestamp in milliseconds since epoch."),
  })
  .strict();

const deviceDetailsSchema = z
  .object({
    clientId: z.string().optional().describe("Trusted client identifier for the device."),
    deviceSecret: z.string().optional().describe("Secret value for the device."),
    formFactor: z.enum(["phone", "tablet", "desktop", "tv", "watch", "car", "embedded"]).optional(),
    id: z.string().optional().describe("Device generated unique identifier."),
    metadata: z.record(jsonSchema).optional().describe("Optional metadata object for this device."),
    platform: z.enum(["ios", "android"]).optional(),
    "push.recipient": recipientSchema.optional(),
    "push.state": z.enum(["Active", "Failing", "Failed"]).optional(),
  })
  .strict();

const tokenRequestSchema = z
  .object({
    capability: jsonSchema.describe("Capabilities requested for the token."),
    clientId: z.string().optional().describe("Client ID to associate with the token."),
    keyName: z.string().min(1).describe("Name of the key used for the TokenRequest."),
    nonce: z.string().min(16).describe("Random string of at least 16 characters."),
    timestamp: z.number().int().describe("Creation time of the TokenRequest."),
    mac: z.string().optional().describe("HMAC signature, present for signed TokenRequests."),
  })
  .strict();

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AblyPlatformClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      const parsed = definition.inputSchema.parse(input);
      return definition.handler(parsed, context);
    },
  };
}

interface ChannelListInput {
  readonly limit?: number;
  readonly prefix?: string;
  readonly by?: "value" | "id";
}

interface HistoryInput {
  readonly start?: string;
  readonly limit?: number;
  readonly end?: string;
  readonly direction?: "forwards" | "backwards";
}

interface StatsInput extends HistoryInput {
  readonly unit?: "minute" | "hour" | "day" | "month";
}

interface PresenceInput {
  readonly clientId?: string;
  readonly connectionId?: string;
  readonly limit?: number;
}

interface SubscriptionFilterInput {
  readonly channel?: string;
  readonly deviceId?: string;
  readonly clientId?: string;
  readonly limit?: number;
}

interface DeviceFilterInput {
  readonly deviceId?: string;
  readonly clientId?: string;
  readonly limit?: number;
}

interface EmptyInput {
  readonly [key: string]: never;
}

const emptySchema = z.object({}).strict() as z.ZodType<EmptyInput, z.ZodTypeDef, unknown>;

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "ably_getMetadataOfAllChannels",
    description: "Enumerate all active channels of the application.",
    method: "GET",
    path: "/channels",
    operationId: "getMetadataOfAllChannels",
    inputSchema: z
      .object({
        limit: z.number().int().positive().optional().describe("Maximum number of channels to return."),
        prefix: z.string().optional().describe("Only return channels whose name starts with this prefix."),
        by: z.enum(["value", "id"]).optional().describe("Return channel names ('id') or ChannelDetails ('value')."),
      })
      .strict(),
    handler: (input: ChannelListInput, { client }) => client.getMetadataOfAllChannels(input),
  }),
  defineTool({
    name: "ably_getMetadataOfChannel",
    description: "Get metadata of a single channel.",
    method: "GET",
    path: "/channels/{channel_id}",
    operationId: "getMetadataOfChannel",
    inputSchema: z.object({ channelId }).strict(),
    handler: (input: { channelId: string }, { client }) => client.getMetadataOfChannel(input.channelId),
  }),
  defineTool({
    name: "ably_getMessagesByChannel",
    description: "Get message history for a channel.",
    method: "GET",
    path: "/channels/{channel_id}/messages",
    operationId: "getMessagesByChannel",
    inputSchema: z.object({ channelId, ...historyShape }).strict(),
    handler: (input: { channelId: string } & HistoryInput, { client }) =>
      client.getMessagesByChannel(input.channelId, input),
  }),
  defineTool({
    name: "ably_publishMessagesToChannel",
    description: "Publish a message to the specified channel.",
    method: "POST",
    path: "/channels/{channel_id}/messages",
    operationId: "publishMessagesToChannel",
    inputSchema: z.object({ channelId, message: messageSchema }).strict(),
    handler: (input: { channelId: string; message: Message }, { client }) =>
      client.publishMessagesToChannel(input.channelId, input.message),
  }),
  defineTool({
    name: "ably_getPresenceOfChannel",
    description: "Get the presence members of a channel.",
    method: "GET",
    path: "/channels/{channel_id}/presence",
    operationId: "getPresenceOfChannel",
    inputSchema: z
      .object({
        channelId,
        clientId: z.string().optional().describe("Filter by client ID."),
        connectionId: z.string().optional().describe("Filter by connection ID."),
        limit: z.number().int().positive().optional().describe("Maximum number of members to return."),
      })
      .strict(),
    handler: (input: { channelId: string } & PresenceInput, { client }) =>
      client.getPresenceOfChannel(input.channelId, input),
  }),
  defineTool({
    name: "ably_getPresenceHistoryOfChannel",
    description: "Get presence history of a channel.",
    method: "GET",
    path: "/channels/{channel_id}/presence/history",
    operationId: "getPresenceHistoryOfChannel",
    inputSchema: z.object({ channelId, ...historyShape }).strict(),
    handler: (input: { channelId: string } & HistoryInput, { client }) =>
      client.getPresenceHistoryOfChannel(input.channelId, input),
  }),
  defineTool({
    name: "ably_requestAccessToken",
    description: "Exchange an Ably TokenRequest for an access token.",
    method: "POST",
    path: "/keys/{keyName}/requestToken",
    operationId: "requestAccessToken",
    inputSchema: z.object({ keyName, tokenRequest: tokenRequestSchema }).strict(),
    handler: (input: { keyName: string; tokenRequest: TokenRequest }, { client }) =>
      client.requestAccessToken(input.keyName, input.tokenRequest),
  }),
  defineTool({
    name: "ably_deletePushDeviceDetails",
    description: "Delete a registered device's update token / channel subscription.",
    method: "DELETE",
    path: "/push/channelSubscriptions",
    operationId: "deletePushDeviceDetails",
    inputSchema: z
      .object({
        channel: z.string().optional().describe("Restrict to subscriptions on that channel."),
        deviceId: z.string().optional().describe("Must be set when clientId is empty."),
        clientId: z.string().optional().describe("Must be set when deviceId is empty."),
      })
      .strict(),
    handler: (input: Omit<SubscriptionFilterInput, "limit">, { client }) => client.deletePushDeviceDetails(input),
  }),
  defineTool({
    name: "ably_getPushSubscriptionsOnChannels",
    description: "List push notification channel subscriptions.",
    method: "GET",
    path: "/push/channelSubscriptions",
    operationId: "getPushSubscriptionsOnChannels",
    inputSchema: z
      .object({
        channel: z.string().optional(),
        deviceId: z.string().optional(),
        clientId: z.string().optional(),
        limit: z.number().int().positive().max(1000).optional(),
      })
      .strict(),
    handler: (input: SubscriptionFilterInput, { client }) => client.getPushSubscriptionsOnChannels(input),
  }),
  defineTool({
    name: "ably_subscribePushDeviceToChannel",
    description: "Subscribe a device or client ID to a channel's push notifications.",
    method: "POST",
    path: "/push/channelSubscriptions",
    operationId: "subscribePushDeviceToChannel",
    inputSchema: z
      .object({
        channel: z.string().min(1).describe("Channel name."),
        deviceId: z.string().optional().describe("Must be set when clientId is empty."),
        clientId: z.string().optional().describe("Must be set when deviceId is empty."),
      })
      .strict(),
    handler: (input: ChannelSubscriptionRequest, { client }) => client.subscribePushDeviceToChannel(input),
  }),
  defineTool({
    name: "ably_getChannelsWithPushSubscribers",
    description: "List all channels with at least one subscribed device.",
    method: "GET",
    path: "/push/channels",
    operationId: "getChannelsWithPushSubscribers",
    inputSchema: emptySchema,
    handler: (_input: EmptyInput, { client }) => client.getChannelsWithPushSubscribers(),
  }),
  defineTool({
    name: "ably_unregisterAllPushDevices",
    description: "Unregister matching devices for push notifications.",
    method: "DELETE",
    path: "/push/deviceRegistrations",
    operationId: "unregisterAllPushDevices",
    inputSchema: z
      .object({
        deviceId: z.string().optional(),
        clientId: z.string().optional(),
      })
      .strict(),
    handler: (input: Omit<DeviceFilterInput, "limit">, { client }) => client.unregisterAllPushDevices(input),
  }),
  defineTool({
    name: "ably_getRegisteredPushDevices",
    description: "List devices registered for receiving push notifications.",
    method: "GET",
    path: "/push/deviceRegistrations",
    operationId: "getRegisteredPushDevices",
    inputSchema: z
      .object({
        deviceId: z.string().optional(),
        clientId: z.string().optional(),
        limit: z.number().int().positive().max(1000).optional(),
      })
      .strict(),
    handler: (input: DeviceFilterInput, { client }) => client.getRegisteredPushDevices(input),
  }),
  defineTool({
    name: "ably_registerPushDevice",
    description: "Register a device for receiving push notifications.",
    method: "POST",
    path: "/push/deviceRegistrations",
    operationId: "registerPushDevice",
    inputSchema: z.object({ device: deviceDetailsSchema }).strict(),
    handler: (input: { device: DeviceDetails }, { client }) => client.registerPushDevice(input.device),
  }),
  defineTool({
    name: "ably_unregisterPushDevice",
    description: "Unregister a single device for push notifications.",
    method: "DELETE",
    path: "/push/deviceRegistrations/{device_id}",
    operationId: "unregisterPushDevice",
    inputSchema: z.object({ deviceId }).strict(),
    handler: (input: { deviceId: string }, { client }) => client.unregisterPushDevice(input.deviceId),
  }),
  defineTool({
    name: "ably_getPushDeviceDetails",
    description: "Get the full details of a device registration.",
    method: "GET",
    path: "/push/deviceRegistrations/{device_id}",
    operationId: "getPushDeviceDetails",
    inputSchema: z.object({ deviceId }).strict(),
    handler: (input: { deviceId: string }, { client }) => client.getPushDeviceDetails(input.deviceId),
  }),
  defineTool({
    name: "ably_patchPushDeviceDetails",
    description: "Update selected attributes of an existing device registration.",
    method: "PATCH",
    path: "/push/deviceRegistrations/{device_id}",
    operationId: "patchPushDeviceDetails",
    inputSchema: z.object({ deviceId, device: deviceDetailsSchema }).strict(),
    handler: (input: { deviceId: string; device: DeviceDetails }, { client }) =>
      client.patchPushDeviceDetails(input.deviceId, input.device),
  }),
  defineTool({
    name: "ably_putPushDeviceDetails",
    description: "Upsert a device registration, replacing the existing one entirely.",
    method: "PUT",
    path: "/push/deviceRegistrations/{device_id}",
    operationId: "putPushDeviceDetails",
    inputSchema: z.object({ deviceId, device: deviceDetailsSchema }).strict(),
    handler: (input: { deviceId: string; device: DeviceDetails }, { client }) =>
      client.putPushDeviceDetails(input.deviceId, input.device),
  }),
  defineTool({
    name: "ably_updatePushDeviceDetails",
    description: "Reset a registered device's update token.",
    method: "GET",
    path: "/push/deviceRegistrations/{device_id}/resetUpdateToken",
    operationId: "updatePushDeviceDetails",
    inputSchema: z.object({ deviceId }).strict(),
    handler: (input: { deviceId: string }, { client }) => client.updatePushDeviceDetails(input.deviceId),
  }),
  defineTool({
    name: "ably_publishPushNotificationToDevices",
    description: "Publish a push notification to one or more devices.",
    method: "POST",
    path: "/push/publish",
    operationId: "publishPushNotificationToDevices",
    inputSchema: z
      .object({
        recipient: recipientSchema,
        push: pushSchema.optional(),
      })
      .strict(),
    handler: (input: PushPublishRequest, { client }) => client.publishPushNotificationToDevices(input),
  }),
  defineTool({
    name: "ably_getStats",
    description: "Retrieve usage statistics for an application.",
    method: "GET",
    path: "/stats",
    operationId: "getStats",
    inputSchema: z
      .object({
        ...historyShape,
        unit: z.enum(["minute", "hour", "day", "month"]).optional().describe("Aggregation unit."),
      })
      .strict(),
    handler: (input: StatsInput, { client }) => client.getStats(input),
  }),
  defineTool({
    name: "ably_getTime",
    description: "Get the Ably service time in milliseconds since the epoch.",
    method: "GET",
    path: "/time",
    operationId: "getTime",
    inputSchema: emptySchema,
    handler: (_input: EmptyInput, { client }) => client.getTime(),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new AblyPlatformClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
