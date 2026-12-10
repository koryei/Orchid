/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Cloud
 * Text-to-Speech API v1beta1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link TextToSpeechClient}.
 */
import { z } from "zod";
import { TextToSpeechClient } from "./client";

/** A single MCP tool exposing one Text-to-Speech operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: TextToSpeechClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: TextToSpeechClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: TextToSpeechClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

/** True when every `/`-separated segment is non-empty and not `.` or `..`. */
function isSafeResourceName(value: string): boolean {
  return value.split("/").every((segment) => segment.length > 0 && segment !== "." && segment !== "..");
}

// ---- shared schemas ------------------------------------------------------

const audioEncoding = z
  .enum(["AUDIO_ENCODING_UNSPECIFIED", "LINEAR16", "MP3", "MP3_64_KBPS", "OGG_OPUS", "MULAW", "ALAW"])
  .describe("The format of the audio byte stream");

const audioConfigSchema = z
  .object({
    audioEncoding,
    effectsProfileId: z.array(z.string()).optional().describe("Audio effect profiles applied in order"),
    pitch: z.number().min(-20).max(20).optional().describe("Speaking pitch in semitones, [-20, 20]"),
    sampleRateHertz: z.number().int().positive().optional().describe("Synthesis sample rate in hertz"),
    speakingRate: z.number().min(0.25).max(4).optional().describe("Speaking rate, [0.25, 4.0]"),
    volumeGainDb: z.number().min(-96).max(16).optional().describe("Volume gain in dB, [-96, 16]"),
  })
  .strict()
  .describe("Description of audio data to be synthesized");

const customVoiceParamsSchema = z
  .object({
    model: z.string().min(1).describe("Name of the AutoML model that synthesizes the custom voice"),
    reportedUsage: z.enum(["REPORTED_USAGE_UNSPECIFIED", "REALTIME", "OFFLINE"]).optional(),
  })
  .strict()
  .describe("Description of the custom voice to be synthesized");

const synthesisInputSchema = z
  .object({
    ssml: z.string().min(1).optional().describe("A valid, well-formed SSML document to synthesize"),
    text: z.string().min(1).optional().describe("The raw text to synthesize"),
  })
  .strict()
  .describe("Input to synthesize: exactly one of `text` or `ssml` must be supplied");

const ssmlGender = z.enum(["SSML_VOICE_GENDER_UNSPECIFIED", "MALE", "FEMALE", "NEUTRAL"]);

const voiceSelectionParamsSchema = z
  .object({
    customVoice: customVoiceParamsSchema.optional(),
    languageCode: z.string().min(1).optional().describe('BCP-47 language tag of the voice, e.g. "en-US"'),
    name: z.string().min(1).optional().describe("The name of the voice"),
    ssmlGender: ssmlGender.optional(),
  })
  .strict()
  .describe("Description of which voice to use for a synthesis request");

const resourceName = z
  .string()
  .min(1)
  .max(2048)
  .refine((value) => !/[\r\n]/.test(value), "must not contain CR or LF")
  .refine(isSafeResourceName, "must be a slash-separated resource name without empty or dot segments")
  .describe("Resource name, e.g. projects/my-project/locations/us-central1/operations/op-1");

const standardQuerySchema = z
  .object({
    "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
    access_token: z.string().optional().describe("OAuth access token"),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
    callback: z.string().optional().describe("JSONP callback name"),
    fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
    key: z.string().optional().describe("API key"),
    oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
    prettyPrint: z.boolean().optional().describe("Return the response with indentations and line breaks"),
    quotaUser: z.string().max(40).optional().describe("Arbitrary string used for quota purposes"),
    upload_protocol: z.string().optional().describe('Upload protocol, e.g. "raw" or "multipart"'),
    uploadType: z.string().optional().describe('Legacy upload protocol, e.g. "media" or "multipart"'),
  })
  .strict()
  .describe("Standard Google API query parameters supported by every method");

const synthesizeSpeechRequestSchema = z
  .object({
    audioConfig: audioConfigSchema.optional(),
    enableTimePointing: z.array(z.enum(["TIMEPOINT_TYPE_UNSPECIFIED", "SSML_MARK"])).optional(),
    input: synthesisInputSchema.optional(),
    voice: voiceSelectionParamsSchema.optional(),
  })
  .strict()
  .describe("The top-level message sent by the client for the SynthesizeSpeech method");

const synthesizeLongAudioRequestSchema = z
  .object({
    audioConfig: audioConfigSchema.optional(),
    input: synthesisInputSchema.optional(),
    outputGcsUri: z.string().min(1).optional().describe("Cloud Storage URI, gs://bucket_name/object_name"),
    voice: voiceSelectionParamsSchema.optional(),
  })
  .strict()
  .describe("The top-level message sent by the client for the SynthesizeLongAudio method");

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "synthesize_speech",
    description:
      "Synthesizes speech synchronously from text or SSML, returning base64 audio content and optional timepoints.",
    method: "POST",
    path: "/v1beta1/text:synthesize",
    inputSchema: z
      .object({ body: synthesizeSpeechRequestSchema, query: standardQuerySchema.optional() })
      .strict(),
    handler: (input, client) => client.synthesizeSpeech(input.body, input.query),
  }),
  defineTool({
    name: "list_voices",
    description: "Returns the list of voices supported for synthesis, optionally filtered by BCP-47 language code.",
    method: "GET",
    path: "/v1beta1/voices",
    inputSchema: z
      .object({
        languageCode: z.string().min(1).optional().describe("BCP-47 language tag, e.g. en-NZ or no"),
        query: standardQuerySchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listVoices({ ...input.query, languageCode: input.languageCode }),
  }),
  defineTool({
    name: "get_operation",
    description: "Gets the latest state of a long-running operation so its result can be polled.",
    method: "GET",
    path: "/v1beta1/{name}",
    inputSchema: z.object({ name: resourceName, query: standardQuerySchema.optional() }).strict(),
    handler: (input, client) => client.getOperation(input.name, input.query),
  }),
  defineTool({
    name: "list_operations",
    description: "Lists long-running operations that match a filter under a parent resource.",
    method: "GET",
    path: "/v1beta1/{name}/operations",
    inputSchema: z
      .object({
        name: resourceName.describe("The name of the operation's parent resource"),
        filter: z.string().optional().describe("The standard list filter"),
        pageSize: z.number().int().positive().optional().describe("The standard list page size"),
        pageToken: z.string().optional().describe("The standard list page token"),
        query: standardQuerySchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listOperations(input.name, {
        ...input.query,
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "synthesize_long_audio",
    description:
      "Synthesizes long-form text asynchronously and writes the audio to a Cloud Storage URI; returns a long-running Operation.",
    method: "POST",
    path: "/v1beta1/{parent}:synthesizeLongAudio",
    inputSchema: z
      .object({
        parent: resourceName.describe("Resource state of the request, of the form projects/*/locations/*"),
        body: synthesizeLongAudioRequestSchema,
        query: standardQuerySchema.optional(),
      })
      .strict(),
    handler: (input, client) => client.synthesizeLongAudio(input.parent, input.body, input.query),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: TextToSpeechClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
