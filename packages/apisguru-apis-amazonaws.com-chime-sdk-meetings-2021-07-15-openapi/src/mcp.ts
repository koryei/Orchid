/**
 * Semantic MCP server for the Amazon Chime SDK Meetings API (2021-07-15).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ChimeMeetingsClient,
  type AmazonResourceName,
  type BatchCreateAttendeeRequest,
  type BatchUpdateAttendeeCapabilitiesExceptRequest,
  type CreateAttendeeRequest,
  type CreateMeetingRequest,
  type CreateMeetingWithAttendeesRequest,
  type GuidString,
  type JsonObject,
  type StartMeetingTranscriptionRequest,
  type TagResourceRequest,
  type UntagResourceRequest,
  type UpdateAttendeeCapabilitiesRequest,
} from "./client";

const guidSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$/)
  .describe("Amazon Chime SDK UUID identifier.");

const arnSchema = z
  .string()
  .regex(/^arn:.*/)
  .min(1)
  .max(1011)
  .describe("ARN of the AWS resource.");

const mediaCapabilitySchema = z
  .enum(["SendReceive", "Send", "Receive", "None"])
  .describe("What a media capability can do: send, receive, both or none.");

const capabilitiesSchema = z
  .object({
    Audio: mediaCapabilitySchema,
    Video: mediaCapabilitySchema,
    Content: mediaCapabilitySchema,
  })
  .describe("Media capabilities of an attendee: audio, video and content.");

const attendeeIdItemSchema = z
  .object({ AttendeeId: guidSchema })
  .describe("A structure that contains one attendee ID.");

const externalUserIdSchema = z
  .string()
  .min(2)
  .max(64)
  .describe("External user ID linking the attendee to a builder identity.");

const createAttendeeItemSchema = z
  .object({
    ExternalUserId: externalUserIdSchema,
    Capabilities: capabilitiesSchema.optional(),
  })
  .describe("Attendee fields to create.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("The tag's key."),
    Value: z.string().min(0).max(256).describe("The tag's value."),
  })
  .describe("A key-value pair that you define.");

const notificationsConfigurationSchema = z
  .object({
    LambdaFunctionArn: arnSchema.optional(),
    SnsTopicArn: arnSchema.optional(),
    SqsQueueArn: arnSchema.optional(),
  })
  .describe("Resource targets that receive meeting and attendee notifications.");

const meetingFeaturesSchema = z
  .object({
    Audio: z
      .object({
        EchoReduction: z.enum(["AVAILABLE", "UNAVAILABLE"]).optional(),
      })
      .optional(),
  })
  .describe("Configuration settings of the features available to a meeting.");

const tenantIdsSchema = z
  .array(z.string().min(2).max(256))
  .min(1)
  .max(5)
  .describe("Opaque identifiers representing a segment of users.");

const clientRequestTokenSchema = z
  .string()
  .min(2)
  .max(64)
  .regex(/^[-_a-zA-Z0-9]*$/)
  .describe("Unique identifier for the client request.");

const mediaRegionSchema = z
  .string()
  .min(2)
  .max(64)
  .describe("The Region in which to create the meeting.");

const externalMeetingIdSchema = z
  .string()
  .min(2)
  .max(64)
  .describe("The external meeting ID; values beginning with aws: are reserved.");

const meetingHostIdSchema = z
  .string()
  .min(2)
  .max(64)
  .describe("Reserved host identifier.");

const primaryMeetingIdSchema = z
  .string()
  .min(2)
  .max(64)
  .describe("Replicates the media from the primary meeting to the new meeting.");

const nextTokenSchema = z
  .string()
  .max(4096)
  .describe("Token to retrieve the next page of results.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results to return in a single call.");

const transcriptionConfigurationSchema = z
  .object({
    EngineTranscribeSettings: z
      .object({
        LanguageCode: z
          .enum([
            "en-US",
            "en-GB",
            "es-US",
            "fr-CA",
            "fr-FR",
            "en-AU",
            "it-IT",
            "de-DE",
            "pt-BR",
            "ja-JP",
            "ko-KR",
            "zh-CN",
            "th-TH",
            "hi-IN",
          ])
          .optional(),
        VocabularyFilterMethod: z.enum(["remove", "mask", "tag"]).optional(),
        VocabularyFilterName: z.string().max(4096).optional(),
        VocabularyName: z.string().max(4096).optional(),
        Region: z
          .enum([
            "us-east-2",
            "us-east-1",
            "us-west-2",
            "ap-northeast-2",
            "ap-southeast-2",
            "ap-northeast-1",
            "ca-central-1",
            "eu-central-1",
            "eu-west-1",
            "eu-west-2",
            "sa-east-1",
            "auto",
            "us-gov-west-1",
          ])
          .optional(),
        EnablePartialResultsStabilization: z.boolean().optional(),
        PartialResultsStability: z.enum(["low", "medium", "high"]).optional(),
        ContentIdentificationType: z.enum(["PII"]).optional(),
        ContentRedactionType: z.enum(["PII"]).optional(),
        PiiEntityTypes: z.string().min(1).max(300).optional(),
        LanguageModelName: z.string().min(1).max(200).optional(),
        IdentifyLanguage: z.boolean().optional(),
        LanguageOptions: z.string().min(1).max(200).optional(),
        PreferredLanguage: z
          .enum([
            "en-US",
            "en-GB",
            "es-US",
            "fr-CA",
            "fr-FR",
            "en-AU",
            "it-IT",
            "de-DE",
            "pt-BR",
            "ja-JP",
            "ko-KR",
            "zh-CN",
            "th-TH",
            "hi-IN",
          ])
          .optional(),
        VocabularyNames: z.string().min(1).max(3000).optional(),
        VocabularyFilterNames: z.string().min(1).max(3000).optional(),
      })
      .optional(),
    EngineTranscribeMedicalSettings: z
      .object({
        LanguageCode: z.enum(["en-US"]),
        Specialty: z.enum([
          "PRIMARYCARE",
          "CARDIOLOGY",
          "NEUROLOGY",
          "ONCOLOGY",
          "RADIOLOGY",
          "UROLOGY",
        ]),
        Type: z.enum(["CONVERSATION", "DICTATION"]),
        VocabularyName: z.string().max(4096).optional(),
        Region: z
          .enum([
            "us-east-1",
            "us-east-2",
            "us-west-2",
            "ap-southeast-2",
            "ca-central-1",
            "eu-west-1",
            "auto",
          ])
          .optional(),
        ContentIdentificationType: z.enum(["PHI"]).optional(),
      })
      .optional(),
  })
  .describe("The configuration for the current transcription operation.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ChimeMeetingsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ChimeMeetingsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: ChimeMeetingsClient) => Promise<unknown>;
}

let sharedClient: ChimeMeetingsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ChimeMeetingsClient {
  if (sharedClient === null) {
    sharedClient = new ChimeMeetingsClient();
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
    handler: (input: unknown, client?: ChimeMeetingsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

const createMeetingFields = {
  ClientRequestToken: clientRequestTokenSchema,
  MediaRegion: mediaRegionSchema,
  ExternalMeetingId: externalMeetingIdSchema,
  MeetingHostId: meetingHostIdSchema.optional(),
  NotificationsConfiguration: notificationsConfigurationSchema.optional(),
  MeetingFeatures: meetingFeaturesSchema.optional(),
  PrimaryMeetingId: primaryMeetingIdSchema.optional(),
  TenantIds: tenantIdsSchema.optional(),
  Tags: z.array(tagSchema).min(0).max(50).optional(),
};

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "BatchCreateAttendee",
    description: "Creates up to 100 attendees for an active Amazon Chime SDK meeting.",
    method: "POST",
    path: "/meetings/{MeetingId}/attendees#operation=batch-create",
    inputSchema: z.object({
      MeetingId: guidSchema,
      Attendees: z.array(createAttendeeItemSchema).min(1).max(100),
    }),
    handler: (input, client) =>
      client.batchCreateAttendee(input.MeetingId, {
        Attendees: input.Attendees,
      } as BatchCreateAttendeeRequest),
  }),
  defineTool({
    name: "BatchUpdateAttendeeCapabilitiesExcept",
    description: "Updates attendee capabilities except for the excluded attendee IDs.",
    method: "PUT",
    path: "/meetings/{MeetingId}/attendees/capabilities#operation=batch-update-except",
    inputSchema: z.object({
      MeetingId: guidSchema,
      ExcludedAttendeeIds: z.array(attendeeIdItemSchema).min(1).max(250),
      Capabilities: capabilitiesSchema,
    }),
    handler: (input, client) =>
      client.batchUpdateAttendeeCapabilitiesExcept(input.MeetingId, {
        ExcludedAttendeeIds: input.ExcludedAttendeeIds,
        Capabilities: input.Capabilities,
      } as BatchUpdateAttendeeCapabilitiesExceptRequest),
  }),
  defineTool({
    name: "CreateAttendee",
    description: "Creates a new attendee for an active Amazon Chime SDK meeting.",
    method: "POST",
    path: "/meetings/{MeetingId}/attendees",
    inputSchema: z.object({
      MeetingId: guidSchema,
      ExternalUserId: externalUserIdSchema,
      Capabilities: capabilitiesSchema.optional(),
    }),
    handler: (input, client) =>
      client.createAttendee(input.MeetingId, {
        ExternalUserId: input.ExternalUserId,
        Capabilities: input.Capabilities,
      } as CreateAttendeeRequest),
  }),
  defineTool({
    name: "ListAttendees",
    description: "Lists the attendees for the specified Amazon Chime SDK meeting.",
    method: "GET",
    path: "/meetings/{MeetingId}/attendees",
    inputSchema: z.object({
      MeetingId: guidSchema,
      "next-token": nextTokenSchema.optional(),
      "max-results": maxResultsSchema.optional(),
      MaxResults: z.string().describe("Pagination limit.").optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listAttendees(input.MeetingId, {
        query: {
          "next-token": input["next-token"],
          "max-results": input["max-results"],
          MaxResults: input.MaxResults,
          NextToken: input.NextToken,
        },
      }),
  }),
  defineTool({
    name: "CreateMeeting",
    description:
      "Creates a new Amazon Chime SDK meeting in the specified media Region with no initial attendees.",
    method: "POST",
    path: "/meetings",
    inputSchema: z.object(createMeetingFields),
    handler: (input, client) => client.createMeeting(input as CreateMeetingRequest),
  }),
  defineTool({
    name: "CreateMeetingWithAttendees",
    description:
      "Creates a new Amazon Chime SDK meeting in the specified media Region, with attendees.",
    method: "POST",
    path: "/meetings#operation=create-attendees",
    inputSchema: z.object({
      ...createMeetingFields,
      Attendees: z.array(createAttendeeItemSchema).min(1).max(20),
    }),
    handler: (input, client) =>
      client.createMeetingWithAttendees(input as CreateMeetingWithAttendeesRequest),
  }),
  defineTool({
    name: "DeleteAttendee",
    description: "Deletes an attendee from a meeting and deletes their join token.",
    method: "DELETE",
    path: "/meetings/{MeetingId}/attendees/{AttendeeId}",
    inputSchema: z.object({ MeetingId: guidSchema, AttendeeId: guidSchema }),
    handler: (input, client) =>
      client.deleteAttendee(input.MeetingId, input.AttendeeId),
  }),
  defineTool({
    name: "GetAttendee",
    description: "Gets the attendee details for a specified meeting ID and attendee ID.",
    method: "GET",
    path: "/meetings/{MeetingId}/attendees/{AttendeeId}",
    inputSchema: z.object({ MeetingId: guidSchema, AttendeeId: guidSchema }),
    handler: (input, client) => client.getAttendee(input.MeetingId, input.AttendeeId),
  }),
  defineTool({
    name: "DeleteMeeting",
    description:
      "Deletes the specified meeting, all attendees, and prevents new clients from joining.",
    method: "DELETE",
    path: "/meetings/{MeetingId}",
    inputSchema: z.object({ MeetingId: guidSchema }),
    handler: (input, client) => client.deleteMeeting(input.MeetingId),
  }),
  defineTool({
    name: "GetMeeting",
    description: "Gets the Amazon Chime SDK meeting details for the specified meeting ID.",
    method: "GET",
    path: "/meetings/{MeetingId}",
    inputSchema: z.object({ MeetingId: guidSchema }),
    handler: (input, client) => client.getMeeting(input.MeetingId),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Returns a list of the tags available for the specified resource.",
    method: "GET",
    path: "/tags#arn",
    inputSchema: z.object({ arn: arnSchema }),
    handler: (input, client) =>
      client.listTagsForResource(input.arn as AmazonResourceName),
  }),
  defineTool({
    name: "StartMeetingTranscription",
    description: "Starts transcription for the specified meeting ID.",
    method: "POST",
    path: "/meetings/{MeetingId}/transcription#operation=start",
    inputSchema: z.object({
      MeetingId: guidSchema,
      TranscriptionConfiguration: transcriptionConfigurationSchema,
    }),
    handler: (input, client) =>
      client.startMeetingTranscription(input.MeetingId, {
        TranscriptionConfiguration: input.TranscriptionConfiguration,
      } as StartMeetingTranscriptionRequest),
  }),
  defineTool({
    name: "StopMeetingTranscription",
    description: "Stops transcription for the specified meeting ID.",
    method: "POST",
    path: "/meetings/{MeetingId}/transcription#operation=stop",
    inputSchema: z.object({ MeetingId: guidSchema }),
    handler: (input, client) => client.stopMeetingTranscription(input.MeetingId),
  }),
  defineTool({
    name: "TagResource",
    description: "Applies the specified tags to the specified resource.",
    method: "POST",
    path: "/tags#operation=tag-resource",
    inputSchema: z.object({
      ResourceARN: arnSchema,
      Tags: z.array(tagSchema).min(0).max(50),
    }),
    handler: (input, client) =>
      client.tagResource({
        ResourceARN: input.ResourceARN,
        Tags: input.Tags,
      } as TagResourceRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes the specified tags from the specified resource.",
    method: "POST",
    path: "/tags#operation=untag-resource",
    inputSchema: z.object({
      ResourceARN: arnSchema,
      TagKeys: z.array(z.string().min(1).max(128)).min(0).max(50),
    }),
    handler: (input, client) =>
      client.untagResource({
        ResourceARN: input.ResourceARN,
        TagKeys: input.TagKeys,
      } as UntagResourceRequest),
  }),
  defineTool({
    name: "UpdateAttendeeCapabilities",
    description: "Updates the capabilities of an attendee in a meeting.",
    method: "PUT",
    path: "/meetings/{MeetingId}/attendees/{AttendeeId}/capabilities",
    inputSchema: z.object({
      MeetingId: guidSchema,
      AttendeeId: guidSchema,
      Capabilities: capabilitiesSchema,
    }),
    handler: (input, client) =>
      client.updateAttendeeCapabilities(input.MeetingId, input.AttendeeId, {
        Capabilities: input.Capabilities,
      } as UpdateAttendeeCapabilitiesRequest),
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
  client?: ChimeMeetingsClient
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

/** Every MCP tool name, useful for smoke tests and discovery. */
export const MCP_TOOL_NAMES: readonly string[] = MCP_TOOLS.map((tool) => tool.name);

/** Re-exported identifier alias so consumers can type tool arguments. */
export type MeetingId = GuidString;
