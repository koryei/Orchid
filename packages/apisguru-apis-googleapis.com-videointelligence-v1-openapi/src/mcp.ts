/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Cloud
 * Video Intelligence API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link VideoIntelligenceClient}.
 */
import { z } from "zod";
import { VideoIntelligenceClient } from "./client";

/** A single MCP tool exposing one video-intelligence operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: VideoIntelligenceClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: VideoIntelligenceClient) => Promise<unknown>;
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
    handler: (args: unknown, client: VideoIntelligenceClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const operationName = z
  .string()
  .min(1)
  .max(1024)
  .describe("Operation resource name, e.g. projects/my-project/locations/us-east1/operations/1234567890");

const parentName = z
  .string()
  .min(1)
  .max(1024)
  .describe("Parent resource name of the operation collection, e.g. projects/my-project/locations/us-east1");

/** Optional system parameters shared by every Google API v1 method. */
const systemParams = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying your project for quota and billing."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns the response with indentations and line breaks."),
  quotaUser: z.string().optional().describe("Arbitrary string used for server-side quota accounting."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media requests."),
  upload_protocol: z.string().optional().describe("Upload protocol for media requests."),
};

const systemParamsSchema = z.object(systemParams).strict();

const videoFeature = z
  .enum([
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
  ])
  .describe("Video annotation feature to enable.");

const videoSegment = z
  .object({
    startTimeOffset: z.string().optional().describe("Start of the segment, inclusive, as a duration string."),
    endTimeOffset: z.string().optional().describe("End of the segment, inclusive, as a duration string."),
  })
  .strict();

const speechTranscriptionConfig = z
  .object({
    languageCode: z.string().optional().describe("BCP-47 language tag of the supplied audio."),
    maxAlternatives: z.number().int().min(0).max(30).optional(),
    filterProfanity: z.boolean().optional(),
    speechContexts: z.array(z.object({ phrases: z.array(z.string()).optional() }).strict()).optional(),
    enableAutomaticPunctuation: z.boolean().optional(),
    audioTracks: z.array(z.number().int().nonnegative()).optional(),
    enableSpeakerDiarization: z.boolean().optional(),
    diarizationSpeakerCount: z.number().int().positive().optional(),
    enableWordConfidence: z.boolean().optional(),
  })
  .strict();

const labelDetectionConfig = z
  .object({
    labelDetectionMode: z.enum(["LABEL_DETECTION_MODE_UNSPECIFIED", "SHOT_MODE", "FRAME_MODE", "SHOT_AND_FRAME_MODE"]).optional(),
    stationaryCamera: z.boolean().optional(),
    model: z.string().optional(),
    frameConfidenceThreshold: z.number().min(0).max(1).optional(),
    videoConfidenceThreshold: z.number().min(0).max(1).optional(),
  })
  .strict();

const modelOnlyConfig = z.object({ model: z.string().optional() }).strict();

const videoContext = z
  .object({
    segments: z.array(videoSegment).optional(),
    labelDetectionConfig: labelDetectionConfig.optional(),
    shotChangeDetectionConfig: modelOnlyConfig.optional(),
    explicitContentDetectionConfig: modelOnlyConfig.optional(),
    faceDetectionConfig: z
      .object({
        model: z.string().optional(),
        includeBoundingBoxes: z.boolean().optional(),
        includeAttributes: z.boolean().optional(),
      })
      .strict()
      .optional(),
    speechTranscriptionConfig: speechTranscriptionConfig.optional(),
    objectTrackingConfig: modelOnlyConfig.optional(),
    personDetectionConfig: z
      .object({
        includeBoundingBoxes: z.boolean().optional(),
        includeAttributes: z.boolean().optional(),
        includePoseLandmarks: z.boolean().optional(),
      })
      .strict()
      .optional(),
    textDetectionConfig: z
      .object({ languageHints: z.array(z.string()).optional(), model: z.string().optional() })
      .strict()
      .optional(),
  })
  .strict();

const annotateVideoRequest = z
  .object({
    inputUri: z.string().optional().describe("Input video location as a gs://bucket-id/object-id URI."),
    inputContent: z.string().optional().describe("Base64-encoded video bytes."),
    features: z.array(videoFeature).optional().describe("Requested video annotation features."),
    videoContext: videoContext.optional(),
    outputUri: z.string().optional().describe("Cloud Storage URI where JSON output is stored."),
    locationId: z.string().optional().describe("Cloud region where annotation should take place."),
  })
  .strict();

const cancelOperationRequest = z.object({}).strict().describe("The request message for Operations.CancelOperation.");

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "delete_operation",
    description: "Deletes a long-running operation, indicating the client no longer cares about its result.",
    method: "DELETE",
    path: "/v1/operations/{name}",
    inputSchema: z.object({ name: operationName, params: systemParamsSchema.optional() }).strict(),
    handler: (input, client) => client.deleteOperation(input.name, input.params),
  }),
  defineTool({
    name: "get_operation",
    description: "Gets the latest state of a long-running video annotation operation.",
    method: "GET",
    path: "/v1/operations/{name}",
    inputSchema: z.object({ name: operationName, params: systemParamsSchema.optional() }).strict(),
    handler: (input, client) => client.getOperation(input.name, input.params),
  }),
  defineTool({
    name: "cancel_operation",
    description: "Starts asynchronous cancellation on a long-running operation.",
    method: "POST",
    path: "/v1/operations/{name}:cancel",
    inputSchema: z.object({ name: operationName, params: systemParamsSchema.optional() }).strict(),
    handler: (input, client) => client.cancelOperation(input.name, input.params),
  }),
  defineTool({
    name: "annotate_video",
    description:
      "Performs asynchronous video annotation for one or more videos and returns a long-running operation.",
    method: "POST",
    path: "/v1/videos:annotate",
    inputSchema: z.object({ body: annotateVideoRequest, params: systemParamsSchema.optional() }).strict(),
    handler: (input, client) => client.annotateVideo(input.body, input.params),
  }),
  defineTool({
    name: "delete_project_operation",
    description: "Deletes a long-running operation addressed by its full project resource name.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z.object({ name: operationName, params: systemParamsSchema.optional() }).strict(),
    handler: (input, client) => client.deleteProjectOperation(input.name, input.params),
  }),
  defineTool({
    name: "get_project_operation",
    description: "Gets the latest state of a long-running operation addressed by its full project resource name.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ name: operationName, params: systemParamsSchema.optional() }).strict(),
    handler: (input, client) => client.getProjectOperation(input.name, input.params),
  }),
  defineTool({
    name: "list_operations",
    description: "Lists operations that match the specified filter in the request.",
    method: "GET",
    path: "/v1/{name}/operations",
    inputSchema: z
      .object({
        name: parentName,
        filter: z.string().optional().describe("The standard list filter."),
        pageSize: z.number().int().positive().optional().describe("The standard list page size."),
        pageToken: z.string().optional().describe("The standard list page token."),
        params: systemParamsSchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listOperations(input.name, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        ...input.params,
      }),
  }),
  defineTool({
    name: "cancel_project_operation",
    description: "Starts asynchronous cancellation on a long-running operation addressed by its project resource name.",
    method: "POST",
    path: "/v1/{name}:cancel",
    inputSchema: z
      .object({ name: operationName, body: cancelOperationRequest.optional(), params: systemParamsSchema.optional() })
      .strict(),
    handler: (input, client) => client.cancelProjectOperation(input.name, input.body, input.params),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: VideoIntelligenceClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
