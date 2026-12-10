/**
 * Semantic MCP server for the Vonage (Nexmo) Voice API.
 * Every OpenAPI operation is exposed as a tool with a strict Zod input schema
 * and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  VoiceClient,
  type CreateCallRequest,
  type JsonObject,
  type UpdateCallRequest,
} from "./client.js";

const jsonObjectSchema: z.ZodType<JsonObject> = z.record(z.unknown());

const callSchema = z
  .object({
    headers: z.record(z.string()).optional().describe("Extra HTTP headers merged over the client defaults."),
  })
  .strict()
  .optional()
  .describe("Per-call options such as extra headers.");

const uuidField = z.string().min(1).describe("UUID of the call leg.");

const bodySchema = (what: string): z.ZodType<JsonObject> =>
  jsonObjectSchema.describe(`JSON request body: ${what}`);

const uuidInputSchema = z.object({ uuid: uuidField, call: callSchema }).strict();

const getCallsInputSchema = z
  .object({
    status: z
      .enum([
        "started",
        "ringing",
        "answered",
        "machine",
        "completed",
        "busy",
        "cancelled",
        "failed",
        "rejected",
        "timeout",
        "unanswered",
      ])
      .optional()
      .describe("Filter by call status."),
    date_start: z.string().optional().describe("Return records that occurred after this point in time."),
    date_end: z.string().optional().describe("Return records that occurred before this point in time."),
    page_size: z.number().int().min(1).max(100).optional().describe("How many records to return."),
    record_index: z.number().int().min(0).optional().describe("Return calls from this index."),
    order: z.enum(["asc", "desc"]).optional().describe("Ascending or descending order."),
    conversation_uuid: z.string().optional().describe("Only records of a specific conversation."),
    call: callSchema,
  })
  .strict();

const createCallInputSchema = z
  .object({
    body: bodySchema(
      "Either { ncco, to, from, ... } or { answer_url, to, from, ... } describing the outbound call."
    ),
    call: callSchema,
  })
  .strict();

const updateCallInputSchema = z
  .object({
    uuid: uuidField,
    body: bodySchema("One of transfer, hangup, mute, unmute, earmuff or unearmuff actions."),
    call: callSchema,
  })
  .strict();

const dtmfInputSchema = z
  .object({
    uuid: uuidField,
    digits: z.string().min(1).describe("The DTMF digits to send, for example 1713 or p*123#."),
    call: callSchema,
  })
  .strict();

const startStreamInputSchema = z
  .object({
    uuid: uuidField,
    stream_url: z.array(z.string()).min(1).describe("URLs of the audio files to stream."),
    level: z.string().optional().describe("Audio level between -1 and 1 with 0.1 precision."),
    loop: z.number().int().min(0).optional().describe("How many times to play, 0 for infinite."),
    call: callSchema,
  })
  .strict();

const startTalkInputSchema = z
  .object({
    uuid: uuidField,
    text: z.string().min(1).describe("The text to read out."),
    language: z.string().optional().describe("The language to use, for example en-US."),
    style: z.number().int().optional().describe("The vocal style to use."),
    level: z.string().optional().describe("Volume level between -1 and 1."),
    loop: z.number().int().min(0).optional().describe("How many times to repeat, 0 for infinite."),
    premium: z.boolean().optional().describe("Use the premium voice when available."),
    voice_name: z.string().optional().describe("Deprecated voice name."),
    call: callSchema,
  })
  .strict();

/** A tool exposed by the MCP server. */
export interface McpTool<Input> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<Input>;
  handler: (input: Input, client?: VoiceClient) => Promise<unknown>;
}

function makeTool<Input>(tool: McpTool<Input>): McpTool<Input> {
  return tool;
}

/** Tool for `GET /`. */
export const getCallsTool = makeTool({
  name: "voice_getCalls",
  description: "List your calls, optionally filtered by status, date range or conversation.",
  method: "GET",
  path: "/",
  operationId: "getCalls",
  inputSchema: getCallsInputSchema,
  handler: async (
    input: z.infer<typeof getCallsInputSchema>,
    client: VoiceClient = new VoiceClient()
  ): Promise<unknown> =>
    client.getCalls(
      {
        status: input.status,
        date_start: input.date_start,
        date_end: input.date_end,
        page_size: input.page_size,
        record_index: input.record_index,
        order: input.order,
        conversation_uuid: input.conversation_uuid,
      },
      input.call
    ),
});

/** Tool for `POST /`. */
export const createCallTool = makeTool({
  name: "voice_createCall",
  description: "Create an outbound call driven by an inline NCCO or an answer URL.",
  method: "POST",
  path: "/",
  operationId: "createCall",
  inputSchema: createCallInputSchema,
  handler: async (
    input: z.infer<typeof createCallInputSchema>,
    client: VoiceClient = new VoiceClient()
  ): Promise<unknown> => client.createCall(input.body as CreateCallRequest, input.call),
});

/** Tool for `GET /{uuid}`. */
export const getCallTool = makeTool({
  name: "voice_getCall",
  description: "Get the details of a specific call by its UUID.",
  method: "GET",
  path: "/{uuid}",
  operationId: "getCall",
  inputSchema: uuidInputSchema,
  handler: async (
    input: z.infer<typeof uuidInputSchema>,
    client: VoiceClient = new VoiceClient()
  ): Promise<unknown> => client.getCall(input.uuid, input.call),
});

/** Tool for `PUT /{uuid}`. */
export const updateCallTool = makeTool({
  name: "voice_updateCall",
  description: "Modify an in-progress call: transfer, hang up, mute, unmute, earmuff or unearmuff.",
  method: "PUT",
  path: "/{uuid}",
  operationId: "updateCall",
  inputSchema: updateCallInputSchema,
  handler: async (
    input: z.infer<typeof updateCallInputSchema>,
    client: VoiceClient = new VoiceClient()
  ): Promise<unknown> => client.updateCall(input.uuid, input.body as UpdateCallRequest, input.call),
});

/** Tool for `PUT /{uuid}/dtmf`. */
export const startDTMFTool = makeTool({
  name: "voice_startDTMF",
  description: "Play DTMF tones into an active call.",
  method: "PUT",
  path: "/{uuid}/dtmf",
  operationId: "startDTMF",
  inputSchema: dtmfInputSchema,
  handler: async (
    input: z.infer<typeof dtmfInputSchema>,
    client: VoiceClient = new VoiceClient()
  ): Promise<unknown> => client.startDTMF(input.uuid, { digits: input.digits }, input.call),
});

/** Tool for `PUT /{uuid}/stream`. */
export const startStreamTool = makeTool({
  name: "voice_startStream",
  description: "Play an audio file into an active call.",
  method: "PUT",
  path: "/{uuid}/stream",
  operationId: "startStream",
  inputSchema: startStreamInputSchema,
  handler: async (
    input: z.infer<typeof startStreamInputSchema>,
    client: VoiceClient = new VoiceClient()
  ): Promise<unknown> =>
    client.startStream(
      input.uuid,
      { stream_url: input.stream_url, level: input.level, loop: input.loop },
      input.call
    ),
});

/** Tool for `DELETE /{uuid}/stream`. */
export const stopStreamTool = makeTool({
  name: "voice_stopStream",
  description: "Stop playing an audio file into a call.",
  method: "DELETE",
  path: "/{uuid}/stream",
  operationId: "stopStream",
  inputSchema: uuidInputSchema,
  handler: async (
    input: z.infer<typeof uuidInputSchema>,
    client: VoiceClient = new VoiceClient()
  ): Promise<unknown> => client.stopStream(input.uuid, input.call),
});

/** Tool for `PUT /{uuid}/talk`. */
export const startTalkTool = makeTool({
  name: "voice_startTalk",
  description: "Play text to speech into an active call.",
  method: "PUT",
  path: "/{uuid}/talk",
  operationId: "startTalk",
  inputSchema: startTalkInputSchema,
  handler: async (
    input: z.infer<typeof startTalkInputSchema>,
    client: VoiceClient = new VoiceClient()
  ): Promise<unknown> =>
    client.startTalk(
      input.uuid,
      {
        text: input.text,
        language: input.language,
        style: input.style,
        level: input.level,
        loop: input.loop,
        premium: input.premium,
        voice_name: input.voice_name,
      },
      input.call
    ),
});

/** Tool for `DELETE /{uuid}/talk`. */
export const stopTalkTool = makeTool({
  name: "voice_stopTalk",
  description: "Stop text to speech in a call.",
  method: "DELETE",
  path: "/{uuid}/talk",
  operationId: "stopTalk",
  inputSchema: uuidInputSchema,
  handler: async (
    input: z.infer<typeof uuidInputSchema>,
    client: VoiceClient = new VoiceClient()
  ): Promise<unknown> => client.stopTalk(input.uuid, input.call),
});

/** All tools exposed by the Voice MCP server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool<unknown>[] = [
  getCallsTool,
  createCallTool,
  getCallTool,
  updateCallTool,
  startDTMFTool,
  startStreamTool,
  stopStreamTool,
  startTalkTool,
  stopTalkTool,
] as McpTool<unknown>[];

/** Looks up a tool by its MCP name. */
export function getTool(name: string): McpTool<unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Executes a tool by name after validating its input against the strict schema. */
export async function callTool(name: string, rawInput: unknown, client?: VoiceClient): Promise<unknown> {
  const tool = getTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  const parsed = tool.inputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(`Invalid input for ${name}: ${parsed.error.message}`);
  }
  return tool.handler(parsed.data, client);
}
