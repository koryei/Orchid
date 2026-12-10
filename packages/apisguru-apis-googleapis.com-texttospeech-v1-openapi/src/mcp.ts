import { z } from "zod";
import {
  ApiError,
  TextToSpeechClient,
  type CancelOperationRequest,
  type ClientOptions,
  type ListOperationsResponse,
  type ListVoicesResponse,
  type Operation,
  type SynthesizeLongAudioRequest,
  type SynthesizeSpeechRequest,
  type SynthesizeSpeechResponse,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Cloud Text-to-Speech API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-texttospeech-v1-openapi";
const SERVER_VERSION = "0.0.1";

const commonSchema = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback"),
  fields: z.string().min(1).optional().describe("Partial response field selector"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return response with indentation"),
  quotaUser: z.string().max(40).optional().describe("Quota user identifier"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
};

const audioConfigSchema = z
  .object({
    audioEncoding: z
      .enum(["AUDIO_ENCODING_UNSPECIFIED", "LINEAR16", "MP3", "OGG_OPUS", "MULAW", "ALAW"])
      .optional()
      .describe("The format of the audio byte stream"),
    effectsProfileId: z.array(z.string().min(1)).optional().describe("Audio effects profile ids"),
    pitch: z.number().min(-20).max(20).optional().describe("Speaking pitch in semitones"),
    sampleRateHertz: z.number().int().positive().optional().describe("Synthesis sample rate in hertz"),
    speakingRate: z.number().min(0.25).max(4).optional().describe("Speaking rate/speed"),
    volumeGainDb: z.number().min(-96).max(16).optional().describe("Volume gain in dB"),
  })
  .strict();

const synthesisInputSchema = z
  .object({
    ssml: z.string().min(1).optional().describe("SSML document to synthesize"),
    text: z.string().min(1).optional().describe("Raw text to synthesize"),
  })
  .strict();

const voiceSelectionSchema = z
  .object({
    customVoice: z
      .object({
        model: z.string().min(1).optional().describe("AutoML model name"),
        reportedUsage: z.enum(["REPORTED_USAGE_UNSPECIFIED", "REALTIME", "OFFLINE"]).optional(),
      })
      .strict()
      .optional(),
    languageCode: z.string().min(1).optional().describe("BCP-47 language tag, e.g. en-US"),
    name: z.string().min(1).optional().describe("Voice name"),
    ssmlGender: z.enum(["SSML_VOICE_GENDER_UNSPECIFIED", "MALE", "FEMALE", "NEUTRAL"]).optional(),
  })
  .strict();

const synthesizeSpeechSchema = z
  .object({
    audioConfig: audioConfigSchema.optional().describe("Configuration of the synthesized audio"),
    input: synthesisInputSchema.optional().describe("Text or SSML to synthesize"),
    voice: voiceSelectionSchema.optional().describe("Desired voice"),
    ...commonSchema,
  })
  .strict();

const listVoicesSchema = z
  .object({
    languageCode: z.string().min(1).optional().describe("BCP-47 language tag filter"),
    ...commonSchema,
  })
  .strict();

const operationNameSchema = z
  .object({
    name: z.string().min(1).describe("The operation resource name"),
    ...commonSchema,
  })
  .strict();

const listOperationsSchema = z
  .object({
    name: z.string().min(1).describe("The operation's parent resource name"),
    filter: z.string().min(1).optional().describe("The standard list filter"),
    pageSize: z.number().int().positive().optional().describe("The standard list page size"),
    pageToken: z.string().min(1).optional().describe("The standard list page token"),
    ...commonSchema,
  })
  .strict();

const cancelOperationSchema = z
  .object({
    name: z.string().min(1).describe("The operation resource name to cancel"),
    body: z.object({}).strict().optional().describe("CancelOperationRequest payload"),
    ...commonSchema,
  })
  .strict();

const synthesizeLongAudioSchema = z
  .object({
    parent: z.string().min(1).describe("Resource name in the form projects/*/locations/*"),
    audioConfig: audioConfigSchema.optional(),
    input: synthesisInputSchema.optional(),
    outputGcsUri: z.string().min(1).optional().describe("Cloud Storage URI for the synthesis results"),
    voice: voiceSelectionSchema.optional(),
    ...commonSchema,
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: TextToSpeechClient): readonly McpTool[] {
  return [
    {
      name: "text_synthesize",
      description:
        "Synthesize speech synchronously: receive results after all text input has been processed (POST /v1/text:synthesize).",
      method: "POST",
      path: "/v1/text:synthesize",
      operationId: "texttospeech.text.synthesize",
      inputSchema: synthesizeSpeechSchema,
      handler: (input) =>
        run(synthesizeSpeechSchema, input, async (parsed): Promise<SynthesizeSpeechResponse> => {
          const body: SynthesizeSpeechRequest = {
            audioConfig: parsed.audioConfig,
            input: parsed.input,
            voice: parsed.voice,
          };
          return client.synthesizeSpeech(body, parsed);
        }),
    },
    {
      name: "voices_list",
      description: "Returns a list of Voice supported for synthesis (GET /v1/voices).",
      method: "GET",
      path: "/v1/voices",
      operationId: "texttospeech.voices.list",
      inputSchema: listVoicesSchema,
      handler: (input) =>
        run(listVoicesSchema, input, async (parsed): Promise<ListVoicesResponse> =>
          client.listVoices(parsed)
        ),
    },
    {
      name: "operations_delete",
      description:
        "Deletes a long-running operation: the client is no longer interested in the result (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "texttospeech.operations.delete",
      inputSchema: operationNameSchema,
      handler: (input) =>
        run(operationNameSchema, input, async (parsed) => client.deleteOperation(parsed.name, parsed)),
    },
    {
      name: "operations_get",
      description:
        "Gets the latest state of a long-running operation for polling the result (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "texttospeech.projects.locations.operations.get",
      inputSchema: operationNameSchema,
      handler: (input) =>
        run(operationNameSchema, input, async (parsed): Promise<Operation> =>
          client.getOperation(parsed.name, parsed)
        ),
    },
    {
      name: "operations_list",
      description:
        "Lists operations that match the specified filter in the request (GET /v1/{name}/operations).",
      method: "GET",
      path: "/v1/{name}/operations",
      operationId: "texttospeech.projects.locations.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed): Promise<ListOperationsResponse> =>
          client.listOperations(parsed.name, parsed)
        ),
    },
    {
      name: "operations_cancel",
      description:
        "Starts asynchronous cancellation on a long-running operation (POST /v1/{name}:cancel).",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "texttospeech.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) =>
        run(cancelOperationSchema, input, async (parsed) => {
          const body: CancelOperationRequest = {};
          return client.cancelOperation(parsed.name, body, parsed);
        }),
    },
    {
      name: "projects_locations_synthesize_long_audio",
      description:
        "Synthesizes long form text asynchronously (POST /v1/{parent}:synthesizeLongAudio).",
      method: "POST",
      path: "/v1/{parent}:synthesizeLongAudio",
      operationId: "texttospeech.projects.locations.synthesizeLongAudio",
      inputSchema: synthesizeLongAudioSchema,
      handler: (input) =>
        run(synthesizeLongAudioSchema, input, async (parsed): Promise<Operation> => {
          const body: SynthesizeLongAudioRequest = {
            audioConfig: parsed.audioConfig,
            input: parsed.input,
            outputGcsUri: parsed.outputGcsUri,
            voice: parsed.voice,
          };
          return client.synthesizeLongAudio(parsed.parent, body, parsed);
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: TextToSpeechClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new TextToSpeechClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new TextToSpeechClient());

export type { ClientOptions };
