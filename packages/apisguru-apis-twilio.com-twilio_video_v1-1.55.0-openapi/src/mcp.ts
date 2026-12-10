/**
 * Semantic MCP server for the Twilio Video REST API (v1).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link TwilioVideoClient}.
 */
import { z } from "zod";
import {
  TwilioVideoClient,
  type ClientConfig,
  type CompositionHookParams,
  type CompositionParams,
  type Json,
  type RoomParams,
  type StorageSettingsParams,
} from "./client.js";

const jsonSchema: z.ZodType<Json> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonSchema), z.record(jsonSchema)])
);

const httpMethodSchema = z.enum(["HEAD", "GET", "POST", "PATCH", "PUT", "DELETE"]);

const sid = (label: string) => z.string().min(1).describe(label);
const roomSid = sid("The SID of the Room resource, e.g. 'RM' followed by 32 hex characters.");
const participantSid = sid("The SID of the Participant resource, e.g. 'PA' followed by 32 hex characters.");
const trackSid = sid("The SID of the Track resource, e.g. 'MT' followed by 32 hex characters.");
const compositionSid = sid("The SID of the Composition resource, e.g. 'CJ' followed by 32 hex characters.");
const compositionHookSid = sid("The SID of the CompositionHook resource, e.g. 'HK' followed by 32 hex characters.");
const recordingSid = sid("The SID of the Recording resource, e.g. 'RT' followed by 32 hex characters.");

const pageShape = {
  PageSize: z.number().int().min(1).max(1000).optional().describe("How many resources to return per page (max 1000)."),
  Page: z.number().int().min(0).optional().describe("The page index, used for client-side state only."),
  PageToken: z.string().optional().describe("The page token provided by the API."),
};

const dateRangeShape = {
  DateCreatedAfter: z.string().optional().describe("Only include resources created on or after this ISO 8601 date-time."),
  DateCreatedBefore: z.string().optional().describe("Only include resources created before this ISO 8601 date-time."),
};

const mediaShape = {
  AudioSources: z.array(z.string()).optional().describe("Track names to merge into the composition; '*' wildcards allowed."),
  AudioSourcesExcluded: z.array(z.string()).optional().describe("Track names to exclude from the composition."),
  Format: z.enum(["mp4", "webm"]).optional().describe("Container format of the media files."),
  Resolution: z.string().optional().describe("Output size as '{width}x{height}', e.g. '1280x720'."),
  StatusCallback: z.string().optional().describe("URL called with status information on every event."),
  StatusCallbackMethod: httpMethodSchema.optional().describe("HTTP method used to call the status callback."),
  Trim: z.boolean().optional().describe("Whether to clip intervals without active media."),
  VideoLayout: jsonSchema.optional().describe("Object describing the video layout in terms of regions."),
};

const storageShape = {
  FriendlyName: z.string().min(1).describe("A descriptive string shown to users in the console."),
  AwsCredentialsSid: z.string().optional().describe("The SID of the stored Credential resource."),
  AwsS3Url: z.string().optional().describe("The URL of the AWS S3 bucket where media should be stored."),
  AwsStorageEnabled: z.boolean().optional().describe("Whether all media is written to the S3 bucket."),
  EncryptionEnabled: z.boolean().optional().describe("Whether all media is stored encrypted."),
  EncryptionKeySid: z.string().optional().describe("The SID of the Public Key used for encryption."),
};

const rulesShape = {
  Rules: jsonSchema.optional().describe("A JSON-encoded array of rules."),
};

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: TwilioVideoClient;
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

interface EmptyInput {
  readonly [key: string]: never;
}

const emptySchema = z.object({}).strict() as z.ZodType<EmptyInput, z.ZodTypeDef, unknown>;

interface PageInput {
  readonly PageSize?: number;
  readonly Page?: number;
  readonly PageToken?: string;
}

interface DateRangeInput {
  readonly DateCreatedAfter?: string;
  readonly DateCreatedBefore?: string;
}

interface RulesInput {
  readonly Rules?: Json;
}

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "twilio_video_list_composition_hooks",
    description: "List all Recording CompositionHook resources of the account.",
    method: "GET",
    path: "/v1/CompositionHooks",
    operationId: "ListCompositionHook",
    inputSchema: z
      .object({
        Enabled: z.boolean().optional().describe("Only return hooks whose enabled flag matches this value."),
        FriendlyName: z.string().optional().describe("Case-insensitive friendly name filter; '*' wildcards allowed."),
        ...dateRangeShape,
        ...pageShape,
      })
      .strict(),
    handler: (
      input: PageInput &
        DateRangeInput & { readonly Enabled?: boolean; readonly FriendlyName?: string },
      { client }
    ) => client.listCompositionHooks(input),
  }),
  defineTool({
    name: "twilio_video_create_composition_hook",
    description: "Create a new CompositionHook that composes completed Group Rooms automatically.",
    method: "POST",
    path: "/v1/CompositionHooks",
    operationId: "CreateCompositionHook",
    inputSchema: z
      .object({
        FriendlyName: z.string().min(1).describe("Unique descriptive name, up to 100 characters."),
        Enabled: z.boolean().optional().describe("Whether the composition hook is active."),
        ...mediaShape,
      })
      .strict(),
    handler: (input: CompositionHookParams, { client }) => client.createCompositionHook(input),
  }),
  defineTool({
    name: "twilio_video_fetch_composition_hook",
    description: "Fetch a single CompositionHook resource identified by its SID.",
    method: "GET",
    path: "/v1/CompositionHooks/{Sid}",
    operationId: "FetchCompositionHook",
    inputSchema: z.object({ Sid: compositionHookSid }).strict(),
    handler: (input: { Sid: string }, { client }) => client.fetchCompositionHook(input.Sid),
  }),
  defineTool({
    name: "twilio_video_update_composition_hook",
    description: "Update an existing CompositionHook resource.",
    method: "POST",
    path: "/v1/CompositionHooks/{Sid}",
    operationId: "UpdateCompositionHook",
    inputSchema: z
      .object({
        Sid: compositionHookSid,
        FriendlyName: z.string().min(1).describe("Unique descriptive name, up to 100 characters."),
        Enabled: z.boolean().optional().describe("Whether the composition hook is active."),
        ...mediaShape,
      })
      .strict(),
    handler: (input: CompositionHookParams & { Sid: string }, { client }) => {
      const { Sid, ...params } = input;
      return client.updateCompositionHook(Sid, params);
    },
  }),
  defineTool({
    name: "twilio_video_delete_composition_hook",
    description: "Delete a CompositionHook resource identified by its SID.",
    method: "DELETE",
    path: "/v1/CompositionHooks/{Sid}",
    operationId: "DeleteCompositionHook",
    inputSchema: z.object({ Sid: compositionHookSid }).strict(),
    handler: (input: { Sid: string }, { client }) => client.deleteCompositionHook(input.Sid),
  }),
  defineTool({
    name: "twilio_video_fetch_composition_settings",
    description: "Fetch the account's composition settings.",
    method: "GET",
    path: "/v1/CompositionSettings/Default",
    operationId: "FetchCompositionSettings",
    inputSchema: emptySchema,
    handler: (_input: EmptyInput, { client }) => client.fetchCompositionSettings(),
  }),
  defineTool({
    name: "twilio_video_create_composition_settings",
    description: "Create or replace the account's composition settings.",
    method: "POST",
    path: "/v1/CompositionSettings/Default",
    operationId: "CreateCompositionSettings",
    inputSchema: z.object(storageShape).strict(),
    handler: (input: StorageSettingsParams, { client }) => client.createCompositionSettings(input),
  }),
  defineTool({
    name: "twilio_video_list_compositions",
    description: "List all Recording Composition resources.",
    method: "GET",
    path: "/v1/Compositions",
    operationId: "ListComposition",
    inputSchema: z
      .object({
        Status: z
          .enum(["enqueued", "processing", "completed", "deleted", "failed"])
          .optional()
          .describe("Only return compositions with this status."),
        RoomSid: roomSid.optional(),
        ...dateRangeShape,
        ...pageShape,
      })
      .strict(),
    handler: (
      input: PageInput &
        DateRangeInput & {
          readonly Status?: "enqueued" | "processing" | "completed" | "deleted" | "failed";
          readonly RoomSid?: string;
        },
      { client }
    ) => client.listCompositions(input),
  }),
  defineTool({
    name: "twilio_video_create_composition",
    description: "Create a Composition from the media tracks of a Group Room.",
    method: "POST",
    path: "/v1/Compositions",
    operationId: "CreateComposition",
    inputSchema: z
      .object({
        RoomSid: roomSid,
        ...mediaShape,
      })
      .strict(),
    handler: (input: CompositionParams, { client }) => client.createComposition(input),
  }),
  defineTool({
    name: "twilio_video_fetch_composition",
    description: "Fetch a single Composition resource identified by its SID.",
    method: "GET",
    path: "/v1/Compositions/{Sid}",
    operationId: "FetchComposition",
    inputSchema: z.object({ Sid: compositionSid }).strict(),
    handler: (input: { Sid: string }, { client }) => client.fetchComposition(input.Sid),
  }),
  defineTool({
    name: "twilio_video_delete_composition",
    description: "Delete a Composition resource identified by its SID.",
    method: "DELETE",
    path: "/v1/Compositions/{Sid}",
    operationId: "DeleteComposition",
    inputSchema: z.object({ Sid: compositionSid }).strict(),
    handler: (input: { Sid: string }, { client }) => client.deleteComposition(input.Sid),
  }),
  defineTool({
    name: "twilio_video_fetch_recording_settings",
    description: "Fetch the account's recording settings.",
    method: "GET",
    path: "/v1/RecordingSettings/Default",
    operationId: "FetchRecordingSettings",
    inputSchema: emptySchema,
    handler: (_input: EmptyInput, { client }) => client.fetchRecordingSettings(),
  }),
  defineTool({
    name: "twilio_video_create_recording_settings",
    description: "Create or replace the account's recording settings.",
    method: "POST",
    path: "/v1/RecordingSettings/Default",
    operationId: "CreateRecordingSettings",
    inputSchema: z.object(storageShape).strict(),
    handler: (input: StorageSettingsParams, { client }) => client.createRecordingSettings(input),
  }),
  defineTool({
    name: "twilio_video_list_recordings",
    description: "List all single-track, single-media Track recordings.",
    method: "GET",
    path: "/v1/Recordings",
    operationId: "ListRecording",
    inputSchema: z
      .object({
        Status: z
          .enum(["processing", "completed", "deleted", "failed"])
          .optional()
          .describe("Only return recordings with this status."),
        SourceSid: z.string().optional().describe("Only return recordings with this source SID."),
        GroupingSid: z.array(z.string()).optional().describe("Only return recordings matching these grouping SIDs."),
        MediaType: z.enum(["audio", "video", "data"]).optional().describe("Only return recordings of this media type."),
        ...dateRangeShape,
        ...pageShape,
      })
      .strict(),
    handler: (
      input: PageInput &
        DateRangeInput & {
          readonly Status?: "processing" | "completed" | "deleted" | "failed";
          readonly SourceSid?: string;
          readonly GroupingSid?: ReadonlyArray<string>;
          readonly MediaType?: "audio" | "video" | "data";
        },
      { client }
    ) => client.listRecordings(input),
  }),
  defineTool({
    name: "twilio_video_fetch_recording",
    description: "Fetch a single Recording resource identified by its SID.",
    method: "GET",
    path: "/v1/Recordings/{Sid}",
    operationId: "FetchRecording",
    inputSchema: z.object({ Sid: recordingSid }).strict(),
    handler: (input: { Sid: string }, { client }) => client.fetchRecording(input.Sid),
  }),
  defineTool({
    name: "twilio_video_delete_recording",
    description: "Delete a Recording resource identified by its SID.",
    method: "DELETE",
    path: "/v1/Recordings/{Sid}",
    operationId: "DeleteRecording",
    inputSchema: z.object({ Sid: recordingSid }).strict(),
    handler: (input: { Sid: string }, { client }) => client.deleteRecording(input.Sid),
  }),
  defineTool({
    name: "twilio_video_list_rooms",
    description: "List Video rooms, optionally filtered by status or unique name.",
    method: "GET",
    path: "/v1/Rooms",
    operationId: "ListRoom",
    inputSchema: z
      .object({
        Status: z
          .enum(["in-progress", "completed", "failed"])
          .optional()
          .describe("Only return rooms with this status."),
        UniqueName: z.string().optional().describe("Only return rooms with this unique name."),
        ...dateRangeShape,
        ...pageShape,
      })
      .strict(),
    handler: (
      input: PageInput &
        DateRangeInput & {
          readonly Status?: "in-progress" | "completed" | "failed";
          readonly UniqueName?: string;
        },
      { client }
    ) => client.listRooms(input),
  }),
  defineTool({
    name: "twilio_video_create_room",
    description: "Create a new Video Room.",
    method: "POST",
    path: "/v1/Rooms",
    operationId: "CreateRoom",
    inputSchema: z
      .object({
        UniqueName: z.string().optional().describe("Application-defined unique name for the room."),
        Type: z
          .enum(["go", "peer-to-peer", "group", "group-small"])
          .optional()
          .describe("The type of room; defaults to 'group'."),
        StatusCallback: z.string().optional().describe("URL called on every room event."),
        StatusCallbackMethod: httpMethodSchema.optional().describe("HTTP method used to call the status callback."),
        MaxParticipants: z.number().int().optional().describe("Maximum number of concurrent participants."),
        RecordParticipantsOnConnect: z.boolean().optional().describe("Whether to record when participants connect."),
        VideoCodecs: z.array(z.enum(["VP8", "H264"])).optional().describe("Video codecs allowed in the room."),
        MediaRegion: z.string().optional().describe("Media server region for Group Rooms."),
        RecordingRules: jsonSchema.optional().describe("Recording rules describing which tracks to record."),
        AudioOnly: z.boolean().optional().describe("Whether participants may only publish audio."),
        MaxParticipantDuration: z.number().int().optional().describe("Maximum seconds a participant may stay connected."),
        UnusedRoomTimeout: z.number().int().optional().describe("Minutes the room stays active when nobody joins."),
        EmptyRoomTimeout: z.number().int().optional().describe("Minutes the room stays active after the last leave."),
        LargeRoom: z.boolean().optional().describe("Whether this is a large room."),
        EnableTurn: z.boolean().optional().describe("Deprecated; TURN is always enabled."),
      })
      .strict(),
    handler: (input: RoomParams, { client }) => client.createRoom(input),
  }),
  defineTool({
    name: "twilio_video_fetch_room",
    description: "Fetch a single Room resource by SID or unique name.",
    method: "GET",
    path: "/v1/Rooms/{Sid}",
    operationId: "FetchRoom",
    inputSchema: z.object({ Sid: sid("The SID or unique name of the Room resource.") }).strict(),
    handler: (input: { Sid: string }, { client }) => client.fetchRoom(input.Sid),
  }),
  defineTool({
    name: "twilio_video_update_room",
    description: "Update a Room, for example to end it by setting its status to 'completed'.",
    method: "POST",
    path: "/v1/Rooms/{Sid}",
    operationId: "UpdateRoom",
    inputSchema: z
      .object({
        Sid: sid("The SID or unique name of the Room resource."),
        Status: z.enum(["in-progress", "completed", "failed"]).describe("The new status of the room."),
      })
      .strict(),
    handler: (input: { Sid: string; Status: "in-progress" | "completed" | "failed" }, { client }) =>
      client.updateRoom(input.Sid, { Status: input.Status }),
  }),
  defineTool({
    name: "twilio_video_list_room_participants",
    description: "List the Participants of a Room.",
    method: "GET",
    path: "/v1/Rooms/{RoomSid}/Participants",
    operationId: "ListRoomParticipant",
    inputSchema: z
      .object({
        RoomSid: roomSid,
        Status: z
          .enum(["connected", "disconnected"])
          .optional()
          .describe("Only return participants with this status."),
        Identity: z.string().optional().describe("Only return participants with this User identity."),
        ...dateRangeShape,
        ...pageShape,
      })
      .strict(),
    handler: (
      input: PageInput &
        DateRangeInput & {
          readonly RoomSid: string;
          readonly Status?: "connected" | "disconnected";
          readonly Identity?: string;
        },
      { client }
    ) => {
      const { RoomSid, ...params } = input;
      return client.listRoomParticipants(RoomSid, params);
    },
  }),
  defineTool({
    name: "twilio_video_fetch_room_participant",
    description: "Fetch a single Participant of a Room.",
    method: "GET",
    path: "/v1/Rooms/{RoomSid}/Participants/{Sid}",
    operationId: "FetchRoomParticipant",
    inputSchema: z.object({ RoomSid: roomSid, Sid: participantSid }).strict(),
    handler: (input: { RoomSid: string; Sid: string }, { client }) =>
      client.fetchRoomParticipant(input.RoomSid, input.Sid),
  }),
  defineTool({
    name: "twilio_video_update_room_participant",
    description: "Update a Participant's status inside a Room.",
    method: "POST",
    path: "/v1/Rooms/{RoomSid}/Participants/{Sid}",
    operationId: "UpdateRoomParticipant",
    inputSchema: z
      .object({
        RoomSid: roomSid,
        Sid: participantSid,
        Status: z.enum(["connected", "disconnected"]).optional().describe("The new status of the participant."),
      })
      .strict(),
    handler: (
      input: { RoomSid: string; Sid: string; Status?: "connected" | "disconnected" },
      { client }
    ) => client.updateRoomParticipant(input.RoomSid, input.Sid, input.Status ? { Status: input.Status } : {}),
  }),
  defineTool({
    name: "twilio_video_update_room_participant_anonymize",
    description: "Anonymize a Participant of a Room.",
    method: "POST",
    path: "/v1/Rooms/{RoomSid}/Participants/{Sid}/Anonymize",
    operationId: "UpdateRoomParticipantAnonymize",
    inputSchema: z.object({ RoomSid: roomSid, Sid: participantSid }).strict(),
    handler: (input: { RoomSid: string; Sid: string }, { client }) =>
      client.updateRoomParticipantAnonymize(input.RoomSid, input.Sid),
  }),
  defineTool({
    name: "twilio_video_list_room_participant_published_tracks",
    description: "List the tracks currently published by a Participant.",
    method: "GET",
    path: "/v1/Rooms/{RoomSid}/Participants/{ParticipantSid}/PublishedTracks",
    operationId: "ListRoomParticipantPublishedTrack",
    inputSchema: z.object({ RoomSid: roomSid, ParticipantSid: participantSid, ...pageShape }).strict(),
    handler: (input: PageInput & { readonly RoomSid: string; readonly ParticipantSid: string }, { client }) =>
      client.listRoomParticipantPublishedTracks(input.RoomSid, input.ParticipantSid, {
        PageSize: input.PageSize,
        Page: input.Page,
        PageToken: input.PageToken,
      }),
  }),
  defineTool({
    name: "twilio_video_fetch_room_participant_published_track",
    description: "Fetch a single published Track of a Participant.",
    method: "GET",
    path: "/v1/Rooms/{RoomSid}/Participants/{ParticipantSid}/PublishedTracks/{Sid}",
    operationId: "FetchRoomParticipantPublishedTrack",
    inputSchema: z.object({ RoomSid: roomSid, ParticipantSid: participantSid, Sid: trackSid }).strict(),
    handler: (input: { RoomSid: string; ParticipantSid: string; Sid: string }, { client }) =>
      client.fetchRoomParticipantPublishedTrack(input.RoomSid, input.ParticipantSid, input.Sid),
  }),
  defineTool({
    name: "twilio_video_fetch_room_participant_subscribe_rules",
    description: "Fetch the Subscribe Rules of a Participant.",
    method: "GET",
    path: "/v1/Rooms/{RoomSid}/Participants/{ParticipantSid}/SubscribeRules",
    operationId: "FetchRoomParticipantSubscribeRule",
    inputSchema: z.object({ RoomSid: roomSid, ParticipantSid: participantSid }).strict(),
    handler: (input: { RoomSid: string; ParticipantSid: string }, { client }) =>
      client.fetchRoomParticipantSubscribeRules(input.RoomSid, input.ParticipantSid),
  }),
  defineTool({
    name: "twilio_video_update_room_participant_subscribe_rules",
    description: "Update the Subscribe Rules of a Participant.",
    method: "POST",
    path: "/v1/Rooms/{RoomSid}/Participants/{ParticipantSid}/SubscribeRules",
    operationId: "UpdateRoomParticipantSubscribeRule",
    inputSchema: z.object({ RoomSid: roomSid, ParticipantSid: participantSid, ...rulesShape }).strict(),
    handler: (input: RulesInput & { readonly RoomSid: string; readonly ParticipantSid: string }, { client }) =>
      client.updateRoomParticipantSubscribeRules(input.RoomSid, input.ParticipantSid, { Rules: input.Rules }),
  }),
  defineTool({
    name: "twilio_video_list_room_participant_subscribed_tracks",
    description: "List the tracks a Participant is subscribed to.",
    method: "GET",
    path: "/v1/Rooms/{RoomSid}/Participants/{ParticipantSid}/SubscribedTracks",
    operationId: "ListRoomParticipantSubscribedTrack",
    inputSchema: z.object({ RoomSid: roomSid, ParticipantSid: participantSid, ...pageShape }).strict(),
    handler: (input: PageInput & { readonly RoomSid: string; readonly ParticipantSid: string }, { client }) =>
      client.listRoomParticipantSubscribedTracks(input.RoomSid, input.ParticipantSid, {
        PageSize: input.PageSize,
        Page: input.Page,
        PageToken: input.PageToken,
      }),
  }),
  defineTool({
    name: "twilio_video_fetch_room_participant_subscribed_track",
    description: "Fetch a single Track a Participant is subscribed to.",
    method: "GET",
    path: "/v1/Rooms/{RoomSid}/Participants/{ParticipantSid}/SubscribedTracks/{Sid}",
    operationId: "FetchRoomParticipantSubscribedTrack",
    inputSchema: z.object({ RoomSid: roomSid, ParticipantSid: participantSid, Sid: trackSid }).strict(),
    handler: (input: { RoomSid: string; ParticipantSid: string; Sid: string }, { client }) =>
      client.fetchRoomParticipantSubscribedTrack(input.RoomSid, input.ParticipantSid, input.Sid),
  }),
  defineTool({
    name: "twilio_video_fetch_room_recording_rules",
    description: "Fetch the Recording Rules of a Room.",
    method: "GET",
    path: "/v1/Rooms/{RoomSid}/RecordingRules",
    operationId: "FetchRoomRecordingRule",
    inputSchema: z.object({ RoomSid: roomSid }).strict(),
    handler: (input: { RoomSid: string }, { client }) => client.fetchRoomRecordingRules(input.RoomSid),
  }),
  defineTool({
    name: "twilio_video_update_room_recording_rules",
    description: "Update the Recording Rules of a Room.",
    method: "POST",
    path: "/v1/Rooms/{RoomSid}/RecordingRules",
    operationId: "UpdateRoomRecordingRule",
    inputSchema: z.object({ RoomSid: roomSid, ...rulesShape }).strict(),
    handler: (input: RulesInput & { readonly RoomSid: string }, { client }) =>
      client.updateRoomRecordingRules(input.RoomSid, { Rules: input.Rules }),
  }),
  defineTool({
    name: "twilio_video_list_room_recordings",
    description: "List the single-track recordings of a Room.",
    method: "GET",
    path: "/v1/Rooms/{RoomSid}/Recordings",
    operationId: "ListRoomRecording",
    inputSchema: z
      .object({
        RoomSid: roomSid,
        Status: z
          .enum(["processing", "completed", "deleted", "failed"])
          .optional()
          .describe("Only return recordings with this status."),
        SourceSid: z.string().optional().describe("Only return recordings with this source SID."),
        ...dateRangeShape,
        ...pageShape,
      })
      .strict(),
    handler: (
      input: PageInput &
        DateRangeInput & {
          readonly RoomSid: string;
          readonly Status?: "processing" | "completed" | "deleted" | "failed";
          readonly SourceSid?: string;
        },
      { client }
    ) => {
      const { RoomSid, ...params } = input;
      return client.listRoomRecordings(RoomSid, params);
    },
  }),
  defineTool({
    name: "twilio_video_fetch_room_recording",
    description: "Fetch a single Room Recording resource.",
    method: "GET",
    path: "/v1/Rooms/{RoomSid}/Recordings/{Sid}",
    operationId: "FetchRoomRecording",
    inputSchema: z.object({ RoomSid: roomSid, Sid: recordingSid }).strict(),
    handler: (input: { RoomSid: string; Sid: string }, { client }) =>
      client.fetchRoomRecording(input.RoomSid, input.Sid),
  }),
  defineTool({
    name: "twilio_video_delete_room_recording",
    description: "Delete a single Room Recording resource.",
    method: "DELETE",
    path: "/v1/Rooms/{RoomSid}/Recordings/{Sid}",
    operationId: "DeleteRoomRecording",
    inputSchema: z.object({ RoomSid: roomSid, Sid: recordingSid }).strict(),
    handler: (input: { RoomSid: string; Sid: string }, { client }) =>
      client.deleteRoomRecording(input.RoomSid, input.Sid),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new TwilioVideoClient(config) };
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
