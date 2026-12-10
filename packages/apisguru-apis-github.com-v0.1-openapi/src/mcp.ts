import { z } from "zod";
import { ApiError, EqivoClient, type ClientOptions } from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Eqivo telephony API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-github.com-v0.1-openapi";
const SERVER_VERSION = "v0.1";

const uuid = (label: string): z.ZodString =>
  z.string().min(1).max(128).describe(`${label} (UUIDv4 identifier)`);

const phone = (label: string): z.ZodString =>
  z.string().min(1).max(64).describe(`${label} (E.164 phone number)`);

const url = (label: string): z.ZodString =>
  z.string().min(1).describe(`${label} (fully qualified http(s) URL)`);

const emptySchema = z.object({}).strict();

const callBaseShape = {
  AnswerUrl: url("AnswerUrl"),
  From: phone("From"),
  To: phone("To"),
  Gateways: z.string().min(1).describe("Comma separated FreeSWITCH gateway strings"),
  CallerName: z.string().optional().describe("Caller name to be set for the call"),
  CoreUUID: z.string().optional().describe("Core UUID of the desired FreeSWITCH instance"),
  ExtraDialString: z.string().optional().describe("Additional FreeSWITCH channel variables"),
  GatewayCodecs: z.string().optional().describe("List of codec(s) for each gateway"),
  GatewayRetries: z.string().optional().describe("List of maximum retry counts per gateway"),
  GatewayTimeouts: z.string().optional().describe("List of maximum timeouts (seconds) per gateway"),
  HangupOnRing: z.number().int().min(1).optional().describe("Hangup offset after ringing"),
  HangupUrl: url("HangupUrl").optional(),
  RingUrl: url("RingUrl").optional(),
  SendDigits: z.string().optional().describe("DTMF tones sent when the call is answered"),
  SendOnPreanswer: z.boolean().optional().describe("Send DTMF as early media"),
  TimeLimit: z.number().int().min(1).optional().describe("Hangup offset after the call is answered"),
} as const;

const callSchema = z
  .object({
    ...callBaseShape,
    AsyncAMD: z.boolean().optional().describe("Run answering machine detection asynchronously"),
    AsyncAmdStatusCallback: url("AsyncAmdStatusCallback").optional(),
    AsyncAmdStatusCallbackMethod: z.enum(["POST", "GET"]).optional(),
    MachineDetection: z.enum(["Enable", "DetectMessageEnd"]).optional(),
    MachineDetectionSilenceTimeout: z.number().int().min(2000).max(10000).optional(),
    MachineDetectionSpeechEndThreshold: z.number().int().min(500).max(5000).optional(),
    MachineDetectionSpeechThreshold: z.number().int().min(1000).max(6000).optional(),
    MachineDetectionTimeout: z.number().int().min(3).max(59).optional(),
  })
  .strict();

const multiCallSchema = z
  .object({
    ...callBaseShape,
    Delimiter: z.string().min(1).max(1).describe("Separator used within several parameters"),
    ConfirmKey: z.string().optional().describe("DTMF tone the called party must send"),
    ConfirmSound: url("ConfirmSound").optional(),
    RejectCauses: z.string().optional().describe("Comma separated reject causes"),
  })
  .strict();

const memberSchema = z
  .object({
    ConferenceName: z.string().min(1).describe("Name of the conference"),
    MemberID: z.string().min(1).describe("Comma separated member IDs, or all"),
  })
  .strict();

const conferenceFilterShape = {
  CallUUIDFilter: z.string().optional().describe("Comma separated call UUID filter"),
  DeafFilter: z.boolean().optional().describe("Restrict to deaf members"),
  MemberFilter: z.string().optional().describe("Comma separated member ID filter"),
  MutedFilter: z.boolean().optional().describe("Restrict to muted members"),
} as const;

const conferenceListSchema = z.object(conferenceFilterShape).strict();

const conferenceListMembersSchema = z
  .object({
    ConferenceName: z.string().min(1).describe("Name of the conference"),
    ...conferenceFilterShape,
  })
  .strict();

const conferencePlaySchema = z
  .object({
    ConferenceName: z.string().min(1).describe("Name of the conference"),
    FilePath: z.string().min(1).describe("Path or URI of the media file to be played"),
    MemberID: z.string().min(1).describe("Comma separated member IDs, or all"),
  })
  .strict();

const conferenceRecordStartSchema = z
  .object({
    ConferenceName: z.string().min(1).describe("Name of the conference"),
    FileFormat: z.enum(["wav", "mp3"]).optional().describe("Recording file format"),
    FileName: z.string().optional().describe("Recording file name without extension"),
    FilePath: z.string().optional().describe("Directory where the recording is saved"),
  })
  .strict();

const conferenceRecordStopSchema = z
  .object({
    ConferenceName: z.string().min(1).describe("Name of the conference"),
    RecordFile: z.string().min(1).describe("Full path to the recording file, or all"),
  })
  .strict();

const conferenceSpeakSchema = z
  .object({
    ConferenceName: z.string().min(1).describe("Name of the conference"),
    Text: z.string().min(1).describe("Text to be synthesized"),
    MemberID: z.string().min(1).describe("Comma separated member IDs, or all"),
  })
  .strict();

const hangupCallSchema = z
  .object({
    CallUUID: uuid("CallUUID").optional(),
    RequestUUID: uuid("RequestUUID").optional(),
  })
  .strict();

const playShape = {
  CallUUID: uuid("CallUUID"),
  Sounds: z.string().min(1).describe("Comma separated list of media file paths"),
  Legs: z.enum(["aleg", "bleg", "both"]).optional().describe("Call legs to play into"),
  Length: z.number().int().min(1).optional().describe("Maximum playback time in seconds"),
  Loop: z.boolean().optional().describe("Loop the media file indefinitely"),
  Mix: z.boolean().optional().describe("Mix the media with the call audio stream"),
} as const;

const playSchema = z.object(playShape).strict();

const playStopSchema = z.object({ CallUUID: uuid("CallUUID") }).strict();

const recordStartSchema = z
  .object({
    CallUUID: uuid("CallUUID"),
    FileFormat: z.enum(["wav", "mp3"]).optional().describe("Recording file format"),
    FileName: z.string().optional().describe("Recording file name without extension"),
    FilePath: z.string().optional().describe("Directory where the recording is saved"),
    TimeLimit: z.number().int().min(1).optional().describe("Maximum recording length in seconds"),
  })
  .strict();

const recordStopSchema = z
  .object({
    CallUUID: uuid("CallUUID"),
    RecordFile: z.string().min(1).describe("Full path to the recording file, or all"),
  })
  .strict();

const scheduleHangupSchema = z
  .object({
    CallUUID: uuid("CallUUID"),
    Time: z.number().int().min(1).describe("Seconds after which the call is hung up"),
  })
  .strict();

const schedulePlaySchema = z
  .object({
    ...playShape,
    Time: z.number().int().min(1).describe("Seconds after which the media is played"),
  })
  .strict();

const sendDigitsSchema = z
  .object({
    CallUUID: uuid("CallUUID"),
    Digits: z.string().min(1).describe("DTMF tones to be sent"),
    Leg: z.enum(["aleg", "bleg", "both"]).optional().describe("Call leg receiving the DTMFs"),
  })
  .strict();

const soundTouchSchema = z
  .object({
    CallUUID: uuid("CallUUID"),
    AudioDirection: z.enum(["in", "out"]).optional().describe("Media stream to be altered"),
    Pitch: z.number().min(0).optional().describe("Adjust the pitch"),
    PitchOctaves: z.number().min(-1).max(1).optional().describe("Adjust the pitch in octaves"),
    PitchSemiTones: z.number().min(-14).max(14).optional().describe("Adjust the pitch in semitones"),
    Rate: z.number().min(0).optional().describe("Adjust the rate"),
    Tempo: z.number().min(0).optional().describe("Adjust the tempo"),
  })
  .strict();

const soundTouchStopSchema = z.object({ CallUUID: uuid("CallUUID") }).strict();

const transferCallSchema = z
  .object({
    CallUUID: uuid("CallUUID"),
    Url: url("Url"),
  })
  .strict();

const singleUuidSchema = (field: "SchedHangupId" | "SchedPlayId"): z.ZodObject<z.ZodRawShape> =>
  z
    .object({
      [field]: uuid(field),
    })
    .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** A tool definition without the bound handler. */
interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly operationId: string;
  readonly path: string;
  readonly schema: Schema;
}

function tool<Schema extends z.ZodTypeAny, Out>(
  spec: ToolSpec<Schema>,
  execute: (client: EqivoClient, parsed: z.infer<Schema>) => Promise<Out>
): (client: EqivoClient) => McpTool<Schema> {
  return (client) => ({
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.schema,
    handler: (input) =>
      run(spec.schema, input, async (parsed) => execute(client, parsed)),
  });
}

const callTool = tool(
  {
    name: "call",
    description: "Initiates an outbound call via POST /v0.1/Call/.",
    operationId: "call",
    path: "/v0.1/Call/",
    schema: callSchema,
  },
  (client, parsed) => client.call(parsed)
);

const bulkCallTool = tool(
  {
    name: "bulk_call",
    description: "Initiates multiple concurrent outbound calls via POST /v0.1/BulkCall/.",
    operationId: "bulkCall",
    path: "/v0.1/BulkCall/",
    schema: multiCallSchema,
  },
  (client, parsed) => client.bulkCall(parsed)
);

const groupCallTool = tool(
  {
    name: "group_call",
    description: "Initiate multiple racing outbound calls via POST /v0.1/GroupCall/.",
    operationId: "groupCall",
    path: "/v0.1/GroupCall/",
    schema: multiCallSchema,
  },
  (client, parsed) => client.groupCall(parsed)
);

const cancelScheduledHangupTool = tool(
  {
    name: "cancel_scheduled_hangup",
    description: "Cancels a scheduled hangup for a call via POST /v0.1/CancelScheduledHangup/.",
    operationId: "cancelScheduledHangup",
    path: "/v0.1/CancelScheduledHangup/",
    schema: singleUuidSchema("SchedHangupId"),
  },
  (client, parsed) => client.cancelScheduledHangup({ SchedHangupId: String(parsed.SchedHangupId) })
);

const cancelScheduledPlayTool = tool(
  {
    name: "cancel_scheduled_play",
    description: "Cancels a scheduled playback request via POST /v0.1/CancelScheduledPlay/.",
    operationId: "cancelScheduledPlay",
    path: "/v0.1/CancelScheduledPlay/",
    schema: singleUuidSchema("SchedPlayId"),
  },
  (client, parsed) => client.cancelScheduledPlay({ SchedPlayId: String(parsed.SchedPlayId) })
);

const conferenceDeafTool = tool(
  {
    name: "conference_deaf",
    description: "Blocks audio to conference members via POST /v0.1/ConferenceDeaf/.",
    operationId: "conferenceDeaf",
    path: "/v0.1/ConferenceDeaf/",
    schema: memberSchema,
  },
  (client, parsed) => client.conferenceDeaf(parsed)
);

const conferenceHangupTool = tool(
  {
    name: "conference_hangup",
    description: "Kicks conference members quietly via POST /v0.1/ConferenceHangup/.",
    operationId: "conferenceHangup",
    path: "/v0.1/ConferenceHangup/",
    schema: memberSchema,
  },
  (client, parsed) => client.conferenceHangup(parsed)
);

const conferenceKickTool = tool(
  {
    name: "conference_kick",
    description: "Kicks conference members via POST /v0.1/ConferenceKick/.",
    operationId: "conferenceKick",
    path: "/v0.1/ConferenceKick/",
    schema: memberSchema,
  },
  (client, parsed) => client.conferenceKick(parsed)
);

const conferenceListTool = tool(
  {
    name: "conference_list",
    description: "Returns a list of all established conferences via POST /v0.1/ConferenceList/.",
    operationId: "conferenceList",
    path: "/v0.1/ConferenceList/",
    schema: conferenceListSchema,
  },
  (client, parsed) => client.conferenceList(parsed)
);

const conferenceListMembersTool = tool(
  {
    name: "conference_list_members",
    description: "Retrieves the member list of a conference via POST /v0.1/ConferenceListMembers/.",
    operationId: "conferenceListMembers",
    path: "/v0.1/ConferenceListMembers/",
    schema: conferenceListMembersSchema,
  },
  (client, parsed) => client.conferenceListMembers(parsed)
);

const conferenceMuteTool = tool(
  {
    name: "conference_mute",
    description: "Blocks audio from conference members via POST /v0.1/ConferenceMute/.",
    operationId: "conferenceMute",
    path: "/v0.1/ConferenceMute/",
    schema: memberSchema,
  },
  (client, parsed) => client.conferenceMute(parsed)
);

const conferencePlayTool = tool(
  {
    name: "conference_play",
    description: "Plays media to conference members via POST /v0.1/ConferencePlay/.",
    operationId: "conferencePlay",
    path: "/v0.1/ConferencePlay/",
    schema: conferencePlaySchema,
  },
  (client, parsed) => client.conferencePlay(parsed)
);

const conferenceRecordStartTool = tool(
  {
    name: "conference_record_start",
    description: "Initiates a conference recording via POST /v0.1/ConferenceRecordStart/.",
    operationId: "conferenceRecordStart",
    path: "/v0.1/ConferenceRecordStart/",
    schema: conferenceRecordStartSchema,
  },
  (client, parsed) => client.conferenceRecordStart(parsed)
);

const conferenceRecordStopTool = tool(
  {
    name: "conference_record_stop",
    description: "Stops a conference recording via POST /v0.1/ConferenceRecordStop/.",
    operationId: "conferenceRecordStop",
    path: "/v0.1/ConferenceRecordStop/",
    schema: conferenceRecordStopSchema,
  },
  (client, parsed) => client.conferenceRecordStop(parsed)
);

const conferenceSpeakTool = tool(
  {
    name: "conference_speak",
    description: "Plays synthesized speech into a conference via POST /v0.1/ConferenceSpeak/.",
    operationId: "conferenceSpeak",
    path: "/v0.1/ConferenceSpeak/",
    schema: conferenceSpeakSchema,
  },
  (client, parsed) => client.conferenceSpeak(parsed)
);

const conferenceUndeafTool = tool(
  {
    name: "conference_undeaf",
    description: "Restores audio to conference members via POST /v0.1/ConferenceUndeaf/.",
    operationId: "conferenceUndeaf",
    path: "/v0.1/ConferenceUndeaf/",
    schema: memberSchema,
  },
  (client, parsed) => client.conferenceUndeaf(parsed)
);

const conferenceUnmuteTool = tool(
  {
    name: "conference_unmute",
    description: "Restores audio from conference members via POST /v0.1/ConferenceUnmute/.",
    operationId: "conferenceUnmute",
    path: "/v0.1/ConferenceUnmute/",
    schema: memberSchema,
  },
  (client, parsed) => client.conferenceUnmute(parsed)
);

const hangupAllCallsTool = tool(
  {
    name: "hangup_all_calls",
    description: "Hangs up all established calls via POST /v0.1/HangupAllCalls/.",
    operationId: "hangupAllCalls",
    path: "/v0.1/HangupAllCalls/",
    schema: emptySchema,
  },
  (client) => client.hangupAllCalls()
);

const hangupCallTool = tool(
  {
    name: "hangup_call",
    description: "Hangs up a specific call via POST /v0.1/HangupCall/.",
    operationId: "hangupCall",
    path: "/v0.1/HangupCall/",
    schema: hangupCallSchema,
  },
  (client, parsed) => client.hangupCall(parsed)
);

const playTool = tool(
  {
    name: "play",
    description: "Plays media into a live call via POST /v0.1/Play/.",
    operationId: "play",
    path: "/v0.1/Play/",
    schema: playSchema,
  },
  (client, parsed) => client.play(parsed)
);

const playStopTool = tool(
  {
    name: "play_stop",
    description: "Interrupts media playback on a call via POST /v0.1/PlayStop/.",
    operationId: "playStop",
    path: "/v0.1/PlayStop/",
    schema: playStopSchema,
  },
  (client, parsed) => client.playStop(parsed)
);

const recordStartTool = tool(
  {
    name: "record_start",
    description: "Initiates recording of a call via POST /v0.1/RecordStart/.",
    operationId: "recordStart",
    path: "/v0.1/RecordStart/",
    schema: recordStartSchema,
  },
  (client, parsed) => client.recordStart(parsed)
);

const recordStopTool = tool(
  {
    name: "record_stop",
    description: "Stops the recording of a call via POST /v0.1/RecordStop/.",
    operationId: "recordStop",
    path: "/v0.1/RecordStop/",
    schema: recordStopSchema,
  },
  (client, parsed) => client.recordStop(parsed)
);

const scheduleHangupTool = tool(
  {
    name: "schedule_hangup",
    description: "Schedules a hangup for a call via POST /v0.1/ScheduleHangup/.",
    operationId: "scheduleHangup",
    path: "/v0.1/ScheduleHangup/",
    schema: scheduleHangupSchema,
  },
  (client, parsed) => client.scheduleHangup(parsed)
);

const schedulePlayTool = tool(
  {
    name: "schedule_play",
    description: "Schedules media playback for a call via POST /v0.1/SchedulePlay/.",
    operationId: "schedulePlay",
    path: "/v0.1/SchedulePlay/",
    schema: schedulePlaySchema,
  },
  (client, parsed) => client.schedulePlay(parsed)
);

const sendDigitsTool = tool(
  {
    name: "send_digits",
    description: "Emits DTMF tones to a call via POST /v0.1/SendDigits/.",
    operationId: "sendDigits",
    path: "/v0.1/SendDigits/",
    schema: sendDigitsSchema,
  },
  (client, parsed) => client.sendDigits(parsed)
);

const soundTouchTool = tool(
  {
    name: "sound_touch",
    description: "Applies SoundTouch effects to a live call via POST /v0.1/SoundTouch/.",
    operationId: "soundTouch",
    path: "/v0.1/SoundTouch/",
    schema: soundTouchSchema,
  },
  (client, parsed) => client.soundTouch(parsed)
);

const soundTouchStopTool = tool(
  {
    name: "sound_touch_stop",
    description: "Removes SoundTouch effects from a call via POST /v0.1/SoundTouchStop/.",
    operationId: "soundTouchStop",
    path: "/v0.1/SoundTouchStop/",
    schema: soundTouchStopSchema,
  },
  (client, parsed) => client.soundTouchStop(parsed)
);

const transferCallTool = tool(
  {
    name: "transfer_call",
    description: "Replaces the RestXML flow of a live call via POST /v0.1/TransferCall/.",
    operationId: "transferCall",
    path: "/v0.1/TransferCall/",
    schema: transferCallSchema,
  },
  (client, parsed) => client.transferCall(parsed)
);

const TOOL_FACTORIES = [
  bulkCallTool,
  callTool,
  cancelScheduledHangupTool,
  cancelScheduledPlayTool,
  conferenceDeafTool,
  conferenceHangupTool,
  conferenceKickTool,
  conferenceListTool,
  conferenceListMembersTool,
  conferenceMuteTool,
  conferencePlayTool,
  conferenceRecordStartTool,
  conferenceRecordStopTool,
  conferenceSpeakTool,
  conferenceUndeafTool,
  conferenceUnmuteTool,
  groupCallTool,
  hangupAllCallsTool,
  hangupCallTool,
  playTool,
  playStopTool,
  recordStartTool,
  recordStopTool,
  scheduleHangupTool,
  schedulePlayTool,
  sendDigitsTool,
  soundTouchTool,
  soundTouchStopTool,
  transferCallTool,
] as const;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: EqivoClient): readonly McpTool[] {
  return TOOL_FACTORIES.map((factory) => factory(client));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: EqivoClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const entry = tools.find((candidate) => candidate.name === name);
      if (!entry) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return entry.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new EqivoClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new EqivoClient());

export type { ClientOptions };
