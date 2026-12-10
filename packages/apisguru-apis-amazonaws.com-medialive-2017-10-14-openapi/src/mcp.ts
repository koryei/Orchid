/**
 * Semantic MCP server for the AWS Elemental MediaLive API (2017-10-14).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import { MediaLiveClient, type JsonObject } from "./client";

const idSchema = z.string().min(1).max(256).describe("Identifier of the resource.");
const arnSchema = z
  .string()
  .regex(/^arn:[^:]+:[^:]+:[^:]*:[^:]*:.+$/)
  .describe("Amazon Resource Name, e.g. arn:aws:medialive:us-east-1:123456789012:channel:1234567.");
const bodySchema = z
  .record(z.string(), z.unknown())
  .describe("JSON request body; field names and shapes follow the MediaLive API model.");
const paginationSchema = {
  maxResults: z.number().int().min(1).max(1000).optional().describe("Maximum number of items to return."),
  nextToken: z.string().optional().describe("Opaque token from a previous truncated response."),
};
const headersSchema = z
  .record(z.string(), z.string())
  .optional()
  .describe("Extra HTTP headers merged over the client defaults.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: MediaLiveClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: MediaLiveClient) => Promise<unknown>;
}

let sharedClient: MediaLiveClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MediaLiveClient {
  if (sharedClient === null) {
    sharedClient = new MediaLiveClient();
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
    handler: (input: unknown, client?: MediaLiveClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

const deviceIdInput = {
  inputDeviceId: z.string().min(1).describe("Unique ID of the input device, e.g. hd-123456789abcdef."),
};

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AcceptInputDeviceTransfer",
    description: "Accept an incoming input device transfer, taking ownership of the device.",
    method: "POST",
    path: "/prod/inputDevices/{inputDeviceId}/accept",
    inputSchema: z.object({ ...deviceIdInput, body: bodySchema.optional(), headers: headersSchema }),
    handler: (input, client) => client.acceptInputDeviceTransfer(input),
  }),
  defineTool({
    name: "BatchDelete",
    description: "Start deletion of the channels, inputs, input security groups and multiplexes listed.",
    method: "POST",
    path: "/prod/batch/delete",
    inputSchema: z.object({ body: bodySchema, headers: headersSchema }),
    handler: (input, client) => client.batchDelete(input),
  }),
  defineTool({
    name: "BatchStart",
    description: "Start the channels and multiplexes listed in the request body.",
    method: "POST",
    path: "/prod/batch/start",
    inputSchema: z.object({ body: bodySchema, headers: headersSchema }),
    handler: (input, client) => client.batchStart(input),
  }),
  defineTool({
    name: "BatchStop",
    description: "Stop the channels and multiplexes listed in the request body.",
    method: "POST",
    path: "/prod/batch/stop",
    inputSchema: z.object({ body: bodySchema, headers: headersSchema }),
    handler: (input, client) => client.batchStop(input),
  }),
  defineTool({
    name: "BatchUpdateSchedule",
    description: "Create and delete schedule actions on a channel in a single request.",
    method: "PUT",
    path: "/prod/channels/{channelId}/schedule",
    inputSchema: z.object({
      channelId: idSchema.describe("ID of the channel whose schedule is being updated."),
      body: bodySchema,
      headers: headersSchema,
    }),
    handler: (input, client) => client.batchUpdateSchedule(input),
  }),
  defineTool({
    name: "DeleteSchedule",
    description: "Delete all schedule actions on a channel.",
    method: "DELETE",
    path: "/prod/channels/{channelId}/schedule",
    inputSchema: z.object({
      channelId: idSchema.describe("ID of the channel whose schedule is being deleted."),
      headers: headersSchema,
    }),
    handler: (input, client) => client.deleteSchedule(input),
  }),
  defineTool({
    name: "DescribeSchedule",
    description: "Get one page of the schedule of a channel.",
    method: "GET",
    path: "/prod/channels/{channelId}/schedule",
    inputSchema: z.object({
      channelId: idSchema.describe("ID of the channel whose schedule is described."),
      ...paginationSchema,
      headers: headersSchema,
    }),
    handler: (input, client) =>
      client.describeSchedule({
        channelId: input.channelId,
        query: { maxResults: input.maxResults, nextToken: input.nextToken },
        headers: input.headers,
      }),
  }),
  defineTool({
    name: "CancelInputDeviceTransfer",
    description: "Cancel an input device transfer that you have requested.",
    method: "POST",
    path: "/prod/inputDevices/{inputDeviceId}/cancel",
    inputSchema: z.object({ ...deviceIdInput, body: bodySchema.optional(), headers: headersSchema }),
    handler: (input, client) => client.cancelInputDeviceTransfer(input),
  }),
  defineTool({
    name: "ClaimDevice",
    description: "Claim an AWS Elemental device purchased from a third-party vendor.",
    method: "POST",
    path: "/prod/claimDevice",
    inputSchema: z.object({
      body: bodySchema.describe("Device claim payload containing the device id."),
      headers: headersSchema,
    }),
    handler: (input, client) => client.claimDevice(input),
  }),
  defineTool({
    name: "CreateChannel",
    description: "Create a new channel with the given encoder settings and destinations.",
    method: "POST",
    path: "/prod/channels",
    inputSchema: z.object({ body: bodySchema, headers: headersSchema }),
    handler: (input, client) => client.createChannel(input),
  }),
  defineTool({
    name: "ListChannels",
    description: "List the channels that have been created in the account.",
    method: "GET",
    path: "/prod/channels",
    inputSchema: z.object({ ...paginationSchema, headers: headersSchema }),
    handler: (input, client) =>
      client.listChannels({
        query: { maxResults: input.maxResults, nextToken: input.nextToken },
        headers: input.headers,
      }),
  }),
  defineTool({
    name: "CreateInput",
    description: "Create an input of the given type and source configuration.",
    method: "POST",
    path: "/prod/inputs",
    inputSchema: z.object({ body: bodySchema, headers: headersSchema }),
    handler: (input, client) => client.createInput(input),
  }),
  defineTool({
    name: "ListInputs",
    description: "List the inputs that have been created in the account.",
    method: "GET",
    path: "/prod/inputs",
    inputSchema: z.object({ ...paginationSchema, headers: headersSchema }),
    handler: (input, client) =>
      client.listInputs({
        query: { maxResults: input.maxResults, nextToken: input.nextToken },
        headers: input.headers,
      }),
  }),
  defineTool({
    name: "CreateInputSecurityGroup",
    description: "Create an input security group for a list of whitelisted CIDR blocks.",
    method: "POST",
    path: "/prod/inputSecurityGroups",
    inputSchema: z.object({ body: bodySchema, headers: headersSchema }),
    handler: (input, client) => client.createInputSecurityGroup(input),
  }),
  defineTool({
    name: "ListInputSecurityGroups",
    description: "List the input security groups for the account.",
    method: "GET",
    path: "/prod/inputSecurityGroups",
    inputSchema: z.object({ ...paginationSchema, headers: headersSchema }),
    handler: (input, client) =>
      client.listInputSecurityGroups({
        query: { maxResults: input.maxResults, nextToken: input.nextToken },
        headers: input.headers,
      }),
  }),
  defineTool({
    name: "CreateMultiplex",
    description: "Create a new multiplex across the given availability zones.",
    method: "POST",
    path: "/prod/multiplexes",
    inputSchema: z.object({ body: bodySchema, headers: headersSchema }),
    handler: (input, client) => client.createMultiplex(input),
  }),
  defineTool({
    name: "ListMultiplexes",
    description: "Retrieve a list of the existing multiplexes.",
    method: "GET",
    path: "/prod/multiplexes",
    inputSchema: z.object({ ...paginationSchema, headers: headersSchema }),
    handler: (input, client) =>
      client.listMultiplexes({
        query: { maxResults: input.maxResults, nextToken: input.nextToken },
        headers: input.headers,
      }),
  }),
  defineTool({
    name: "CreateMultiplexProgram",
    description: "Create a new program in the multiplex.",
    method: "POST",
    path: "/prod/multiplexes/{multiplexId}/programs",
    inputSchema: z.object({
      multiplexId: idSchema.describe("ID of the multiplex where the program is created."),
      body: bodySchema,
      headers: headersSchema,
    }),
    handler: (input, client) => client.createMultiplexProgram(input),
  }),
  defineTool({
    name: "ListMultiplexPrograms",
    description: "List the programs that currently exist for a multiplex.",
    method: "GET",
    path: "/prod/multiplexes/{multiplexId}/programs",
    inputSchema: z.object({
      multiplexId: idSchema.describe("ID of the multiplex whose programs are listed."),
      ...paginationSchema,
      headers: headersSchema,
    }),
    handler: (input, client) =>
      client.listMultiplexPrograms({
        multiplexId: input.multiplexId,
        query: { maxResults: input.maxResults, nextToken: input.nextToken },
        headers: input.headers,
      }),
  }),
  defineTool({
    name: "CreatePartnerInput",
    description: "Create a partner input from an existing input.",
    method: "POST",
    path: "/prod/inputs/{inputId}/partners",
    inputSchema: z.object({
      inputId: idSchema.describe("Unique ID of the input."),
      body: bodySchema,
      headers: headersSchema,
    }),
    handler: (input, client) => client.createPartnerInput(input),
  }),
  defineTool({
    name: "CreateTags",
    description: "Create tags for a MediaLive resource.",
    method: "POST",
    path: "/prod/tags/{resource-arn}",
    inputSchema: z.object({
      resourceArn: arnSchema.describe("ARN of the resource the tags are attached to."),
      body: bodySchema.describe("Body containing a tags map of key to value."),
      headers: headersSchema,
    }),
    handler: (input, client) => client.createTags(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "List the tags attached to a MediaLive resource.",
    method: "GET",
    path: "/prod/tags/{resource-arn}",
    inputSchema: z.object({
      resourceArn: arnSchema.describe("ARN of the resource whose tags are listed."),
      headers: headersSchema,
    }),
    handler: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "DeleteChannel",
    description: "Start deletion of a channel; its associated outputs are deleted too.",
    method: "DELETE",
    path: "/prod/channels/{channelId}",
    inputSchema: z.object({ channelId: idSchema.describe("Unique ID of the channel."), headers: headersSchema }),
    handler: (input, client) => client.deleteChannel(input),
  }),
  defineTool({
    name: "DescribeChannel",
    description: "Get the details of one channel.",
    method: "GET",
    path: "/prod/channels/{channelId}",
    inputSchema: z.object({ channelId: idSchema.describe("Unique ID of the channel."), headers: headersSchema }),
    handler: (input, client) => client.describeChannel(input),
  }),
  defineTool({
    name: "UpdateChannel",
    description: "Update the configuration of an existing channel.",
    method: "PUT",
    path: "/prod/channels/{channelId}",
    inputSchema: z.object({
      channelId: idSchema.describe("Unique ID of the channel."),
      body: bodySchema,
      headers: headersSchema,
    }),
    handler: (input, client) => client.updateChannel(input),
  }),
  defineTool({
    name: "DeleteInput",
    description: "Delete an input endpoint.",
    method: "DELETE",
    path: "/prod/inputs/{inputId}",
    inputSchema: z.object({ inputId: idSchema.describe("Unique ID of the input."), headers: headersSchema }),
    handler: (input, client) => client.deleteInput(input),
  }),
  defineTool({
    name: "DescribeInput",
    description: "Produce details about one input.",
    method: "GET",
    path: "/prod/inputs/{inputId}",
    inputSchema: z.object({ inputId: idSchema.describe("Unique ID of the input."), headers: headersSchema }),
    handler: (input, client) => client.describeInput(input),
  }),
  defineTool({
    name: "UpdateInput",
    description: "Update the configuration of an existing input.",
    method: "PUT",
    path: "/prod/inputs/{inputId}",
    inputSchema: z.object({
      inputId: idSchema.describe("Unique ID of the input."),
      body: bodySchema,
      headers: headersSchema,
    }),
    handler: (input, client) => client.updateInput(input),
  }),
  defineTool({
    name: "DeleteInputSecurityGroup",
    description: "Delete an input security group.",
    method: "DELETE",
    path: "/prod/inputSecurityGroups/{inputSecurityGroupId}",
    inputSchema: z.object({
      inputSecurityGroupId: idSchema.describe("ID of the input security group to delete."),
      headers: headersSchema,
    }),
    handler: (input, client) => client.deleteInputSecurityGroup(input),
  }),
  defineTool({
    name: "DescribeInputSecurityGroup",
    description: "Produce a summary of one input security group.",
    method: "GET",
    path: "/prod/inputSecurityGroups/{inputSecurityGroupId}",
    inputSchema: z.object({
      inputSecurityGroupId: idSchema.describe("ID of the input security group to describe."),
      headers: headersSchema,
    }),
    handler: (input, client) => client.describeInputSecurityGroup(input),
  }),
  defineTool({
    name: "UpdateInputSecurityGroup",
    description: "Update the whitelist rules of an input security group.",
    method: "PUT",
    path: "/prod/inputSecurityGroups/{inputSecurityGroupId}",
    inputSchema: z.object({
      inputSecurityGroupId: idSchema.describe("ID of the input security group to update."),
      body: bodySchema,
      headers: headersSchema,
    }),
    handler: (input, client) => client.updateInputSecurityGroup(input),
  }),
  defineTool({
    name: "DeleteMultiplex",
    description: "Delete a multiplex; the multiplex must be idle.",
    method: "DELETE",
    path: "/prod/multiplexes/{multiplexId}",
    inputSchema: z.object({ multiplexId: idSchema.describe("ID of the multiplex."), headers: headersSchema }),
    handler: (input, client) => client.deleteMultiplex(input),
  }),
  defineTool({
    name: "DescribeMultiplex",
    description: "Get the details of one multiplex.",
    method: "GET",
    path: "/prod/multiplexes/{multiplexId}",
    inputSchema: z.object({ multiplexId: idSchema.describe("ID of the multiplex."), headers: headersSchema }),
    handler: (input, client) => client.describeMultiplex(input),
  }),
  defineTool({
    name: "UpdateMultiplex",
    description: "Update the settings of a multiplex.",
    method: "PUT",
    path: "/prod/multiplexes/{multiplexId}",
    inputSchema: z.object({
      multiplexId: idSchema.describe("ID of the multiplex to update."),
      body: bodySchema,
      headers: headersSchema,
    }),
    handler: (input, client) => client.updateMultiplex(input),
  }),
  defineTool({
    name: "DeleteMultiplexProgram",
    description: "Delete a program from a multiplex.",
    method: "DELETE",
    path: "/prod/multiplexes/{multiplexId}/programs/{programName}",
    inputSchema: z.object({
      multiplexId: idSchema.describe("ID of the multiplex that the program belongs to."),
      programName: z.string().min(1).describe("Name of the multiplex program."),
      headers: headersSchema,
    }),
    handler: (input, client) => client.deleteMultiplexProgram(input),
  }),
  defineTool({
    name: "DescribeMultiplexProgram",
    description: "Get the details of one program in a multiplex.",
    method: "GET",
    path: "/prod/multiplexes/{multiplexId}/programs/{programName}",
    inputSchema: z.object({
      multiplexId: idSchema.describe("ID of the multiplex that the program belongs to."),
      programName: z.string().min(1).describe("Name of the multiplex program."),
      headers: headersSchema,
    }),
    handler: (input, client) => client.describeMultiplexProgram(input),
  }),
  defineTool({
    name: "UpdateMultiplexProgram",
    description: "Update the settings of one program in a multiplex.",
    method: "PUT",
    path: "/prod/multiplexes/{multiplexId}/programs/{programName}",
    inputSchema: z.object({
      multiplexId: idSchema.describe("ID of the multiplex of the program to update."),
      programName: z.string().min(1).describe("Name of the program to update."),
      body: bodySchema,
      headers: headersSchema,
    }),
    handler: (input, client) => client.updateMultiplexProgram(input),
  }),
  defineTool({
    name: "DeleteReservation",
    description: "Delete an expired reservation.",
    method: "DELETE",
    path: "/prod/reservations/{reservationId}",
    inputSchema: z.object({
      reservationId: z.string().min(1).describe("Unique reservation ID, e.g. '1234567'."),
      headers: headersSchema,
    }),
    handler: (input, client) => client.deleteReservation(input),
  }),
  defineTool({
    name: "DescribeReservation",
    description: "Get the details of one reservation.",
    method: "GET",
    path: "/prod/reservations/{reservationId}",
    inputSchema: z.object({
      reservationId: z.string().min(1).describe("Unique reservation ID, e.g. '1234567'."),
      headers: headersSchema,
    }),
    handler: (input, client) => client.describeReservation(input),
  }),
  defineTool({
    name: "UpdateReservation",
    description: "Update the name or renewal settings of a reservation.",
    method: "PUT",
    path: "/prod/reservations/{reservationId}",
    inputSchema: z.object({
      reservationId: z.string().min(1).describe("Unique reservation ID, e.g. '1234567'."),
      body: bodySchema,
      headers: headersSchema,
    }),
    handler: (input, client) => client.updateReservation(input),
  }),
  defineTool({
    name: "DeleteTags",
    description: "Remove the listed tag keys from a MediaLive resource.",
    method: "DELETE",
    path: "/prod/tags/{resource-arn}#tagKeys",
    inputSchema: z.object({
      resourceArn: arnSchema.describe("ARN of the resource the tags belong to."),
      tagKeys: z.array(z.string().min(1)).min(1).describe("Tag keys to delete from the resource."),
      headers: headersSchema,
    }),
    handler: (input, client) => client.deleteTags(input),
  }),
  defineTool({
    name: "DescribeInputDevice",
    description: "Get the details of one input device.",
    method: "GET",
    path: "/prod/inputDevices/{inputDeviceId}",
    inputSchema: z.object({ ...deviceIdInput, headers: headersSchema }),
    handler: (input, client) => client.describeInputDevice(input),
  }),
  defineTool({
    name: "UpdateInputDevice",
    description: "Update the name, availability zone or device settings of an input device.",
    method: "PUT",
    path: "/prod/inputDevices/{inputDeviceId}",
    inputSchema: z.object({ ...deviceIdInput, body: bodySchema, headers: headersSchema }),
    handler: (input, client) => client.updateInputDevice(input),
  }),
  defineTool({
    name: "DescribeInputDeviceThumbnail",
    description: "Get the latest thumbnail that an input device sent to MediaLive.",
    method: "GET",
    path: "/prod/inputDevices/{inputDeviceId}/thumbnailData#accept",
    inputSchema: z.object({
      ...deviceIdInput,
      accept: z.enum(["image/jpeg"]).describe("Requested thumbnail media type; only image/jpeg is supported."),
      headers: headersSchema,
    }),
    handler: (input, client) => client.describeInputDeviceThumbnail(input),
  }),
  defineTool({
    name: "DescribeOffering",
    description: "Get the details of one offering.",
    method: "GET",
    path: "/prod/offerings/{offeringId}",
    inputSchema: z.object({
      offeringId: z.string().min(1).describe("Unique offering ID, e.g. '87654321'."),
      headers: headersSchema,
    }),
    handler: (input, client) => client.describeOffering(input),
  }),
  defineTool({
    name: "DescribeAccountConfiguration",
    description: "Get the account configuration, including the KMS key used for encryption.",
    method: "GET",
    path: "/prod/accountConfiguration",
    inputSchema: z.object({ headers: headersSchema }),
    handler: (input, client) => client.describeAccountConfiguration({ headers: input.headers }),
  }),
  defineTool({
    name: "UpdateAccountConfiguration",
    description: "Update the account configuration, including the KMS key used for encryption.",
    method: "PUT",
    path: "/prod/accountConfiguration",
    inputSchema: z.object({ body: bodySchema, headers: headersSchema }),
    handler: (input, client) => client.updateAccountConfiguration(input),
  }),
  defineTool({
    name: "DescribeThumbnails",
    description: "Describe the latest thumbnails for a channel pipeline.",
    method: "GET",
    path: "/prod/channels/{channelId}/thumbnails#pipelineId&thumbnailType",
    inputSchema: z.object({
      channelId: idSchema.describe("Unique ID of the channel."),
      pipelineId: z.string().min(1).describe('Pipeline ID, "0" or "1".'),
      thumbnailType: z.string().min(1).describe("Type of thumbnail requested."),
      headers: headersSchema,
    }),
    handler: (input, client) => client.describeThumbnails(input),
  }),
  defineTool({
    name: "ListInputDeviceTransfers",
    description: "List input devices currently being transferred to or from the account.",
    method: "GET",
    path: "/prod/inputDeviceTransfers#transferType",
    inputSchema: z.object({
      transferType: z.string().min(1).describe('Transfer direction, e.g. "OUTGOING" or "INCOMING".'),
      ...paginationSchema,
      headers: headersSchema,
    }),
    handler: (input, client) =>
      client.listInputDeviceTransfers({
        transferType: input.transferType,
        query: { maxResults: input.maxResults, nextToken: input.nextToken },
        headers: input.headers,
      }),
  }),
  defineTool({
    name: "ListInputDevices",
    description: "List the input devices in the account.",
    method: "GET",
    path: "/prod/inputDevices",
    inputSchema: z.object({ ...paginationSchema, headers: headersSchema }),
    handler: (input, client) =>
      client.listInputDevices({
        query: { maxResults: input.maxResults, nextToken: input.nextToken },
        headers: input.headers,
      }),
  }),
  defineTool({
    name: "ListOfferings",
    description: "List offerings available for purchase, optionally filtered by class, codec or resolution.",
    method: "GET",
    path: "/prod/offerings",
    inputSchema: z.object({
      channelClass: z.string().optional().describe('Filter by channel class, "STANDARD" or "SINGLE_PIPELINE".'),
      channelConfiguration: z.string().optional().describe("Filter to offerings matching an existing channel ID."),
      codec: z.string().optional().describe('Filter by codec, e.g. "AVC", "HEVC", "MPEG2", "AUDIO" or "LINK".'),
      duration: z.string().optional().describe('Filter by offering duration, e.g. "12".'),
      maximumBitrate: z.string().optional().describe('Filter by bitrate, "MAX_10_MBPS", "MAX_20_MBPS" or "MAX_50_MBPS".'),
      maximumFramerate: z.string().optional().describe('Filter by framerate, "MAX_30_FPS" or "MAX_60_FPS".'),
      resolution: z.string().optional().describe('Filter by resolution, "SD", "HD", "FHD" or "UHD".'),
      resourceType: z.string().optional().describe('Filter by resource type, "INPUT", "OUTPUT", "MULTIPLEX" or "CHANNEL".'),
      specialFeature: z.string().optional().describe('Filter by special feature, "ADVANCED_AUDIO" or "AUDIO_NORMALIZATION".'),
      videoQuality: z.string().optional().describe('Filter by video quality, "STANDARD", "ENHANCED" or "PREMIUM".'),
      ...paginationSchema,
      headers: headersSchema,
    }),
    handler: (input, client) => {
      const { headers, ...query } = input;
      return client.listOfferings({ query, headers });
    },
  }),
  defineTool({
    name: "ListReservations",
    description: "List purchased reservations, optionally filtered by class, codec or resolution.",
    method: "GET",
    path: "/prod/reservations",
    inputSchema: z.object({
      channelClass: z.string().optional().describe('Filter by channel class, "STANDARD" or "SINGLE_PIPELINE".'),
      codec: z.string().optional().describe('Filter by codec, e.g. "AVC", "HEVC", "MPEG2", "AUDIO" or "LINK".'),
      maximumBitrate: z.string().optional().describe('Filter by bitrate, "MAX_10_MBPS", "MAX_20_MBPS" or "MAX_50_MBPS".'),
      maximumFramerate: z.string().optional().describe('Filter by framerate, "MAX_30_FPS" or "MAX_60_FPS".'),
      resolution: z.string().optional().describe('Filter by resolution, "SD", "HD", "FHD" or "UHD".'),
      resourceType: z.string().optional().describe('Filter by resource type, "INPUT", "OUTPUT", "MULTIPLEX" or "CHANNEL".'),
      specialFeature: z.string().optional().describe('Filter by special feature, "ADVANCED_AUDIO" or "AUDIO_NORMALIZATION".'),
      videoQuality: z.string().optional().describe('Filter by video quality, "STANDARD", "ENHANCED" or "PREMIUM".'),
      ...paginationSchema,
      headers: headersSchema,
    }),
    handler: (input, client) => {
      const { headers, ...query } = input;
      return client.listReservations({ query, headers });
    },
  }),
  defineTool({
    name: "PurchaseOffering",
    description: "Purchase an offering and create a reservation from it.",
    method: "POST",
    path: "/prod/offerings/{offeringId}/purchase",
    inputSchema: z.object({
      offeringId: z.string().min(1).describe("Offering to purchase, e.g. '87654321'."),
      body: bodySchema.describe("Purchase payload with count and optional name, renewal settings and tags."),
      headers: headersSchema,
    }),
    handler: (input, client) => client.purchaseOffering(input),
  }),
  defineTool({
    name: "RebootInputDevice",
    description: "Send a reboot command to an input device.",
    method: "POST",
    path: "/prod/inputDevices/{inputDeviceId}/reboot",
    inputSchema: z.object({
      ...deviceIdInput,
      body: z
        .object({ force: z.enum(["NO", "YES"]).optional().describe("Force the reboot even if the device is in use.") })
        .optional(),
      headers: headersSchema,
    }),
    handler: (input, client) => client.rebootInputDevice(input),
  }),
  defineTool({
    name: "RejectInputDeviceTransfer",
    description: "Reject the transfer of an input device to your account.",
    method: "POST",
    path: "/prod/inputDevices/{inputDeviceId}/reject",
    inputSchema: z.object({ ...deviceIdInput, body: bodySchema.optional(), headers: headersSchema }),
    handler: (input, client) => client.rejectInputDeviceTransfer(input),
  }),
  defineTool({
    name: "StartChannel",
    description: "Start an existing channel.",
    method: "POST",
    path: "/prod/channels/{channelId}/start",
    inputSchema: z.object({ channelId: idSchema.describe("Unique ID of the channel to start."), headers: headersSchema }),
    handler: (input, client) => client.startChannel(input),
  }),
  defineTool({
    name: "StartInputDeviceMaintenanceWindow",
    description: "Start a maintenance window so an input device can install software updates.",
    method: "POST",
    path: "/prod/inputDevices/{inputDeviceId}/startInputDeviceMaintenanceWindow",
    inputSchema: z.object({ ...deviceIdInput, headers: headersSchema }),
    handler: (input, client) => client.startInputDeviceMaintenanceWindow(input),
  }),
  defineTool({
    name: "StartMultiplex",
    description: "Start (run) a multiplex; channels must still be started individually.",
    method: "POST",
    path: "/prod/multiplexes/{multiplexId}/start",
    inputSchema: z.object({ multiplexId: idSchema.describe("ID of the multiplex to start."), headers: headersSchema }),
    handler: (input, client) => client.startMultiplex(input),
  }),
  defineTool({
    name: "StopChannel",
    description: "Stop a running channel.",
    method: "POST",
    path: "/prod/channels/{channelId}/stop",
    inputSchema: z.object({ channelId: idSchema.describe("Unique ID of the channel to stop."), headers: headersSchema }),
    handler: (input, client) => client.stopChannel(input),
  }),
  defineTool({
    name: "StopMultiplex",
    description: "Stop a running multiplex; a no-op when it is not running.",
    method: "POST",
    path: "/prod/multiplexes/{multiplexId}/stop",
    inputSchema: z.object({ multiplexId: idSchema.describe("ID of the multiplex to stop."), headers: headersSchema }),
    handler: (input, client) => client.stopMultiplex(input),
  }),
  defineTool({
    name: "TransferInputDevice",
    description: "Start a transfer of an input device to another AWS account.",
    method: "POST",
    path: "/prod/inputDevices/{inputDeviceId}/transfer",
    inputSchema: z.object({
      ...deviceIdInput,
      body: z
        .object({
          targetCustomerId: z.string().optional().describe("12 digit account ID of the receiving account."),
          targetRegion: z.string().optional().describe("Region of the receiving account."),
          transferMessage: z.string().optional().describe("Message shown to the receiving account."),
        })
        .optional(),
      headers: headersSchema,
    }),
    handler: (input, client) => client.transferInputDevice(input),
  }),
  defineTool({
    name: "UpdateChannelClass",
    description: "Change the class of a channel between STANDARD and SINGLE_PIPELINE.",
    method: "PUT",
    path: "/prod/channels/{channelId}/channelClass",
    inputSchema: z.object({
      channelId: idSchema.describe("Unique ID of the channel whose class is updated."),
      body: z
        .object({
          channelClass: z.enum(["STANDARD", "SINGLE_PIPELINE"]).describe("New class for the channel."),
          destinations: z.array(z.record(z.string(), z.unknown())).optional().describe("New destinations for the channel."),
        })
        .describe("Channel class update payload."),
      headers: headersSchema,
    }),
    handler: (input, client) => client.updateChannelClass(input),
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
  client?: MediaLiveClient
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
