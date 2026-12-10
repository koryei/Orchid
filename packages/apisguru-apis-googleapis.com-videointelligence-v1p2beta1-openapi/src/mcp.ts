import { z } from "zod";
import {
  VideoIntelligenceClient,
  VIDEO_FEATURES,
  type AnnotateVideoRequest,
  type ClientOptions,
  type Operation,
} from "./client.js";

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

interface ToolConfig<T> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<T>;
  run: (input: T, client: VideoIntelligenceClient) => Promise<unknown>;
}

const featureSchema = z
  .enum(VIDEO_FEATURES)
  .describe("Requested video annotation feature, such as LABEL_DETECTION or SPEECH_TRANSCRIPTION.");

const segmentSchema = z
  .object({
    startTimeOffset: z.string().optional().describe("Segment start as a duration, e.g. 1.500s."),
    endTimeOffset: z.string().optional().describe("Segment end as a duration, e.g. 4.000s."),
  })
  .strict();

const labelDetectionConfigSchema = z
  .object({
    labelDetectionMode: z
      .enum(["LABEL_DETECTION_MODE_UNSPECIFIED", "SHOT_MODE", "FRAME_MODE", "SHOT_AND_FRAME_MODE"])
      .optional()
      .describe("Which label granularity to detect."),
    stationaryCamera: z.boolean().optional().describe("Whether the camera is stationary."),
    model: z.string().optional().describe("Model name, e.g. builtin/stable or builtin/latest."),
    videoConfidenceThreshold: z
      .number()
      .optional()
      .describe("Confidence threshold for video and shot level labels."),
    frameConfidenceThreshold: z
      .number()
      .optional()
      .describe("Confidence threshold for frame level labels."),
  })
  .strict();

const speechContextSchema = z
  .object({ phrases: z.array(z.string()).optional().describe("Phrases the recognizer should favour.") })
  .strict();

const speechTranscriptionConfigSchema = z
  .object({
    languageCode: z.string().optional().describe("BCP-47 language tag of the audio, e.g. en-US."),
    maxAlternatives: z
      .number()
      .int()
      .min(0)
      .max(30)
      .optional()
      .describe("Maximum number of recognition hypotheses to return."),
    filterProfanity: z.boolean().optional().describe("Whether profanities are filtered out."),
    speechContexts: z.array(speechContextSchema).optional().describe("Hints for the recognizer."),
    enableAutomaticPunctuation: z
      .boolean()
      .optional()
      .describe("Whether punctuation is added to the transcription."),
    audioTracks: z.array(z.number().int()).optional().describe("Audio tracks to transcribe."),
    enableSpeakerDiarization: z
      .boolean()
      .optional()
      .describe("Whether speaker tags are produced per recognised word."),
    diarizationSpeakerCount: z
      .number()
      .int()
      .optional()
      .describe("Estimated number of speakers in the conversation."),
    enableWordConfidence: z
      .boolean()
      .optional()
      .describe("Whether word level confidence is returned."),
  })
  .strict();

const videoContextSchema = z
  .object({
    segments: z.array(segmentSchema).optional().describe("Video segments to annotate."),
    labelDetectionConfig: labelDetectionConfigSchema.optional(),
    shotChangeDetectionConfig: z
      .object({ model: z.string().optional() })
      .strict()
      .optional()
      .describe("Config for SHOT_CHANGE_DETECTION."),
    explicitContentDetectionConfig: z
      .object({ model: z.string().optional() })
      .strict()
      .optional()
      .describe("Config for EXPLICIT_CONTENT_DETECTION."),
    faceDetectionConfig: z
      .object({
        model: z.string().optional(),
        includeBoundingBoxes: z.boolean().optional(),
        includeAttributes: z.boolean().optional(),
      })
      .strict()
      .optional()
      .describe("Config for FACE_DETECTION."),
    speechTranscriptionConfig: speechTranscriptionConfigSchema.optional(),
    textDetectionConfig: z
      .object({
        languageHints: z.array(z.string()).optional(),
        model: z.string().optional(),
      })
      .strict()
      .optional()
      .describe("Config for TEXT_DETECTION."),
    objectTrackingConfig: z
      .object({ model: z.string().optional() })
      .strict()
      .optional()
      .describe("Config for OBJECT_TRACKING."),
    personDetectionConfig: z
      .object({
        includeBoundingBoxes: z.boolean().optional(),
        includeAttributes: z.boolean().optional(),
        includePoseLandmarks: z.boolean().optional(),
      })
      .strict()
      .optional()
      .describe("Config for PERSON_DETECTION."),
  })
  .strict();

const annotateInputSchema = z
  .object({
    inputUri: z
      .string()
      .min(1)
      .optional()
      .describe("Cloud Storage URI of the input video, e.g. gs://bucket/object.mp4."),
    inputContent: z
      .string()
      .min(1)
      .optional()
      .describe("Base64 encoded video bytes, used instead of inputUri."),
    features: z.array(featureSchema).optional().describe("Requested annotation features."),
    videoContext: videoContextSchema.optional().describe("Feature specific annotation parameters."),
    outputUri: z
      .string()
      .min(1)
      .optional()
      .describe("Cloud Storage URI where the JSON output is written."),
    locationId: z.string().min(1).optional().describe("Cloud region where annotation should run."),
    alt: z
      .enum(["json", "media", "proto"])
      .optional()
      .describe("Data format for the response."),
    fields: z.string().optional().describe("Selector for a subset of response fields."),
    key: z.string().optional().describe("API key used for the request."),
    oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user."),
    prettyPrint: z.boolean().optional().describe("Whether the response is pretty printed."),
    quotaUser: z.string().optional().describe("Opaque quota identifier for the request."),
    uploadType: z.string().optional().describe("Legacy upload protocol for media requests."),
    uploadProtocol: z.string().optional().describe("Upload protocol for media requests."),
    accessToken: z.string().optional().describe("OAuth access token query parameter."),
    xgafv: z.enum(["1", "2"]).optional().describe("Google API error format version."),
  })
  .strict()
  .refine((value) => value.inputUri !== undefined || value.inputContent !== undefined, {
    message: "Either inputUri or inputContent is required",
    path: ["inputUri"],
  })
  .refine((value) => !(value.inputUri !== undefined && value.inputContent !== undefined), {
    message: "inputUri and inputContent are mutually exclusive",
    path: ["inputContent"],
  });

export type AnnotateVideoToolInput = z.infer<typeof annotateInputSchema>;

export function createMcpTools(options: ClientOptions = {}): McpTool[] {
  function defineTool<T>(config: ToolConfig<T>): McpTool {
    return {
      name: config.name,
      description: config.description,
      method: config.method,
      path: config.path,
      operationId: config.operationId,
      inputSchema: config.inputSchema,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = config.inputSchema.parse(input);
        const client = new VideoIntelligenceClient(options);
        return config.run(parsed, client);
      },
    };
  }

  return [
    defineTool({
      name: "annotateVideo",
      description:
        "Performs asynchronous video annotation, returning a long-running Operation whose metadata holds AnnotateVideoProgress and whose response holds AnnotateVideoResponse.",
      method: "POST",
      path: "/v1p2beta1/videos:annotate",
      operationId: "videointelligence.videos.annotate",
      inputSchema: annotateInputSchema,
      run: (input, client): Promise<Operation> => {
        const payload: AnnotateVideoRequest = {
          inputUri: input.inputUri,
          inputContent: input.inputContent,
          features: input.features,
          videoContext: input.videoContext,
          outputUri: input.outputUri,
          locationId: input.locationId,
        };
        return client.annotateVideo(payload, {
          alt: input.alt,
          fields: input.fields,
          key: input.key,
          oauthToken: input.oauthToken,
          prettyPrint: input.prettyPrint,
          quotaUser: input.quotaUser,
          uploadType: input.uploadType,
          uploadProtocol: input.uploadProtocol,
          accessToken: input.accessToken,
          xgafv: input.xgafv,
        });
      },
    }),
  ];
}

export const MCP_TOOLS: readonly McpTool[] = createMcpTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
