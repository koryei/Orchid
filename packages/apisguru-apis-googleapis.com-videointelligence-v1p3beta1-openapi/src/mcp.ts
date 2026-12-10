import { z } from "zod";
import {
  VideoIntelligenceClient,
  type AnnotateVideoRequest,
  type ClientOptions,
  type Operation,
} from "./client.js";

const VideoFeatureEnum = z.enum([
  "FEATURE_UNSPECIFIED",
  "LABEL_DETECTION",
  "SHOT_CHANGE_DETECTION",
  "EXPLICIT_CONTENT_DETECTION",
  "FACE_DETECTION",
  "SPEECH_TRANSCRIPTION",
  "TEXT_DETECTION",
  "OBJECT_TRACKING",
  "LOGO_RECOGNITION",
  "CELEBRITY_RECOGNITION",
  "PERSON_DETECTION",
]);

const VideoSegmentInput = z
  .object({
    startTimeOffset: z.string().optional().describe("Segment start, e.g. 0s or 1.500s."),
    endTimeOffset: z.string().optional().describe("Segment end, e.g. 12s or 12.250s."),
  })
  .strict();

const SpeechTranscriptionConfigInput = z
  .object({
    languageCode: z.string().optional().describe("BCP-47 language tag such as en-US."),
    maxAlternatives: z.number().int().min(0).max(30).optional(),
    enableAutomaticPunctuation: z.boolean().optional(),
    enableWordConfidence: z.boolean().optional(),
    enableSpeakerDiarization: z.boolean().optional(),
    diarizationSpeakerCount: z.number().int().min(1).optional(),
    audioTracks: z.array(z.number().int().min(0)).optional(),
    filterProfanity: z.boolean().optional(),
    speechContexts: z.array(z.object({ phrases: z.array(z.string()) }).strict()).optional(),
  })
  .strict();

const VideoContextInput = z
  .object({
    segments: z.array(VideoSegmentInput).optional(),
    labelDetectionConfig: z
      .object({
        labelDetectionMode: z
          .enum(["LABEL_DETECTION_MODE_UNSPECIFIED", "SHOT_MODE", "FRAME_MODE", "SHOT_AND_FRAME_MODE"])
          .optional(),
        stationaryCamera: z.boolean().optional(),
        model: z.string().optional(),
        frameConfidenceThreshold: z.number().min(0).max(1).optional(),
        videoConfidenceThreshold: z.number().min(0).max(1).optional(),
      })
      .strict()
      .optional(),
    shotChangeDetectionConfig: z.object({ model: z.string().optional() }).strict().optional(),
    explicitContentDetectionConfig: z.object({ model: z.string().optional() }).strict().optional(),
    faceDetectionConfig: z
      .object({
        model: z.string().optional(),
        includeBoundingBoxes: z.boolean().optional(),
        includeAttributes: z.boolean().optional(),
      })
      .strict()
      .optional(),
    speechTranscriptionConfig: SpeechTranscriptionConfigInput.optional(),
    textDetectionConfig: z
      .object({ languageHints: z.array(z.string()).optional(), model: z.string().optional() })
      .strict()
      .optional(),
    objectTrackingConfig: z.object({ model: z.string().optional() }).strict().optional(),
    personDetectionConfig: z
      .object({
        includeBoundingBoxes: z.boolean().optional(),
        includeAttributes: z.boolean().optional(),
        includePoseLandmarks: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const AnnotateVideoInput = z
  .object({
    inputUri: z
      .string()
      .min(1)
      .optional()
      .describe("Cloud Storage URI of the input video, e.g. gs://bucket/clip.mp4. Wildcards * and ? are supported."),
    inputContent: z
      .string()
      .min(1)
      .optional()
      .describe("Base64-encoded video bytes. Mutually exclusive with inputUri."),
    features: z
      .array(VideoFeatureEnum)
      .min(1)
      .describe("Requested annotation features, e.g. LABEL_DETECTION or SPEECH_TRANSCRIPTION."),
    videoContext: VideoContextInput.optional().describe("Feature-specific configuration and segment selection."),
    outputUri: z.string().min(1).optional().describe("Cloud Storage URI where JSON results should be written."),
    locationId: z
      .string()
      .min(1)
      .optional()
      .describe("Cloud region for annotation, such as us-east1 or europe-west1."),
    accessToken: z.string().min(1).optional().describe("OAuth 2.0 access token for the cloud-platform scope."),
    apiKey: z.string().min(1).optional().describe("Google API key used when no OAuth token is supplied."),
    quotaUser: z.string().max(40).optional().describe("Opaque value used for quota accounting."),
    fields: z.string().min(1).optional().describe("Partial-response field selector."),
    prettyPrint: z.boolean().optional().describe("Return indented JSON."),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.inputUri && value.inputContent) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "inputUri and inputContent are mutually exclusive",
        path: ["inputContent"],
      });
    }
    if (!value.inputUri && !value.inputContent) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "one of inputUri or inputContent is required",
        path: ["inputUri"],
      });
    }
  });

export type AnnotateVideoInput = z.infer<typeof AnnotateVideoInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<Operation>;
}

function toRequest(input: AnnotateVideoInput): AnnotateVideoRequest {
  const body: AnnotateVideoRequest = {};
  if (input.inputUri !== undefined) body.inputUri = input.inputUri;
  if (input.inputContent !== undefined) body.inputContent = input.inputContent;
  body.features = [...input.features];
  if (input.videoContext !== undefined) body.videoContext = input.videoContext;
  if (input.outputUri !== undefined) body.outputUri = input.outputUri;
  if (input.locationId !== undefined) body.locationId = input.locationId;
  return body;
}

export function createAnnotateVideoTool(options: ClientOptions = {}): McpTool<AnnotateVideoInput> {
  return {
    name: "annotate_video",
    description:
      "Run asynchronous annotation on a video (labels, shots, explicit content, faces, speech, OCR text, objects, logos, celebrities, people) and return the long-running Operation.",
    method: "POST",
    path: "/v1p3beta1/videos:annotate",
    operationId: "videointelligence.videos.annotate",
    inputSchema: AnnotateVideoInput,
    handler: async (input: AnnotateVideoInput): Promise<Operation> => {
      const parsed = AnnotateVideoInput.parse(input);
      const client = new VideoIntelligenceClient(options);
      return client.annotateVideo({
        body: toRequest(parsed),
        access_token: parsed.accessToken,
        key: parsed.apiKey,
        quotaUser: parsed.quotaUser,
        fields: parsed.fields,
        prettyPrint: parsed.prettyPrint,
      });
    },
  };
}

export const MCP_TOOLS: readonly McpTool<AnnotateVideoInput>[] = [createAnnotateVideoTool()];

export function findTool(name: string): McpTool<AnnotateVideoInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
