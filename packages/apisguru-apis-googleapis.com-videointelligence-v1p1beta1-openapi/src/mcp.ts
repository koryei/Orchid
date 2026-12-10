import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AnnotateVideoRequest,
  type ClientOptions,
  type LongRunningOperation,
  type SystemParams,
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

/** Semantic MCP server exposing every operation of the Cloud Video Intelligence API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-videointelligence-v1p1beta1-openapi";
const SERVER_VERSION = "0.1.0";

const videoFeatureSchema = z.enum([
  "FEATURE_UNSPECIFIED",
  "LABEL_DETECTION",
  "SHOT_CHANGE_DETECTION",
  "EXPLICIT_CONTENT_DETECTION",
  "FACE_DETECTION",
  "SPEECH_TRANSCRIPTION",
  "TEXT_DETECTION",
  "OBJECT_TRACKING",
  "LOGO_RECOGNITION",
  "PERSON_DETECTION",
]);

const videoSegmentSchema = z
  .object({
    startTimeOffset: z.string().min(1).optional().describe("Segment start, e.g. 1.5s"),
    endTimeOffset: z.string().min(1).optional().describe("Segment end (inclusive), e.g. 5s"),
  })
  .strict();

const labelDetectionConfigSchema = z
  .object({
    labelDetectionMode: z
      .enum(["LABEL_DETECTION_MODE_UNSPECIFIED", "SHOT_MODE", "FRAME_MODE", "SHOT_AND_FRAME_MODE"])
      .optional()
      .describe("Which label granularities to detect"),
    stationaryCamera: z.boolean().optional().describe("Video was shot from a stationary camera"),
    model: z.string().min(1).optional().describe('Model name, e.g. "builtin/latest"'),
    frameConfidenceThreshold: z.number().min(0).max(1).optional().describe("Frame-level filter threshold"),
    videoConfidenceThreshold: z.number().min(0).max(1).optional().describe("Video/shot-level filter threshold"),
  })
  .strict();

const shotChangeDetectionConfigSchema = z
  .object({
    model: z.string().min(1).optional().describe('Model name, e.g. "builtin/stable"'),
  })
  .strict();

const explicitContentDetectionConfigSchema = z
  .object({
    model: z.string().min(1).optional().describe('Model name, e.g. "builtin/stable"'),
  })
  .strict();

const faceDetectionConfigSchema = z
  .object({
    model: z.string().min(1).optional().describe("Model to use for face detection"),
    includeBoundingBoxes: z.boolean().optional().describe("Include bounding boxes in the output"),
    includeAttributes: z.boolean().optional().describe("Include face attributes such as glasses"),
  })
  .strict();

const objectTrackingConfigSchema = z
  .object({
    model: z.string().min(1).optional().describe("Model to use for object tracking"),
  })
  .strict();

const personDetectionConfigSchema = z
  .object({
    includeBoundingBoxes: z.boolean().optional().describe("Include bounding boxes in the output"),
    includeAttributes: z.boolean().optional().describe("Include person attributes"),
    includePoseLandmarks: z.boolean().optional().describe("Include pose landmarks"),
  })
  .strict();

const textDetectionConfigSchema = z
  .object({
    languageHints: z.array(z.string().min(1)).optional().describe("BCP-47 language hints"),
    model: z.string().min(1).optional().describe("Model to use for text detection"),
  })
  .strict();

const speechContextSchema = z
  .object({
    phrases: z.array(z.string().min(1)).optional().describe("Words and phrases to bias recognition toward"),
  })
  .strict();

const speechTranscriptionConfigSchema = z
  .object({
    languageCode: z.string().min(1).optional().describe('Required by the API, e.g. "en-US"'),
    maxAlternatives: z.number().int().min(0).max(30).optional().describe("Maximum recognition hypotheses"),
    audioTracks: z.array(z.number().int().min(0)).max(2).optional().describe("Audio track indexes"),
    enableAutomaticPunctuation: z.boolean().optional().describe("Add punctuation to hypotheses"),
    enableWordConfidence: z.boolean().optional().describe("Return per-word confidence"),
    enableSpeakerDiarization: z.boolean().optional().describe("Detect speakers per word"),
    diarizationSpeakerCount: z.number().int().min(1).optional().describe("Estimated speaker count"),
    filterProfanity: z.boolean().optional().describe("Mask profanities in the transcript"),
    speechContexts: z.array(speechContextSchema).optional().describe("Context hints for the recognizer"),
  })
  .strict();

const videoContextSchema = z
  .object({
    segments: z.array(videoSegmentSchema).optional().describe("Segments of the video to annotate"),
    labelDetectionConfig: labelDetectionConfigSchema.optional(),
    shotChangeDetectionConfig: shotChangeDetectionConfigSchema.optional(),
    explicitContentDetectionConfig: explicitContentDetectionConfigSchema.optional(),
    faceDetectionConfig: faceDetectionConfigSchema.optional(),
    objectTrackingConfig: objectTrackingConfigSchema.optional(),
    personDetectionConfig: personDetectionConfigSchema.optional(),
    speechTranscriptionConfig: speechTranscriptionConfigSchema.optional(),
    textDetectionConfig: textDetectionConfigSchema.optional(),
  })
  .strict();

const systemParamsSchema = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback"),
  fields: z.string().min(1).optional().describe("Partial response field selector"),
  key: z.string().min(1).optional().describe("API key overriding the client key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Pretty-print the response"),
  quotaUser: z.string().min(1).max(40).optional().describe("Quota bucket identifier"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
};

const annotateVideoSchema = z
  .object({
    request: z
      .object({
        features: z.array(videoFeatureSchema).optional().describe("Requested annotation features"),
        inputUri: z.string().min(1).optional().describe("gs://bucket-id/object-id video location"),
        inputContent: z.string().min(1).optional().describe("Base64 encoded inline video bytes"),
        outputUri: z.string().min(1).optional().describe("gs:// destination for JSON results"),
        locationId: z.string().min(1).optional().describe("Cloud region, e.g. us-east1"),
        videoContext: videoContextSchema.optional(),
      })
      .strict()
      .describe("AnnotateVideoRequest body"),
    params: z.object(systemParamsSchema).strict().optional().describe("Google API system parameters"),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "annotate_video",
      description:
        "Performs asynchronous video annotation (labels, shots, explicit content, faces, speech, text, objects, logos, people) via POST /v1p1beta1/videos:annotate. Returns a long-running Operation whose metadata carries AnnotateVideoProgress and whose response carries AnnotateVideoResponse.",
      method: "POST",
      path: "/v1p1beta1/videos:annotate",
      operationId: "videointelligence.videos.annotate",
      inputSchema: annotateVideoSchema,
      handler: (input) =>
        run(annotateVideoSchema, input, async (parsed): Promise<LongRunningOperation> => {
          const request = parsed.request as AnnotateVideoRequest;
          const params = (parsed.params ?? {}) as SystemParams;
          return client.annotateVideo(request, params);
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
