import { z } from "zod";
import { ApiError, OrchidClient, type AnnotateVideoRequest, type ClientOptions } from "./client";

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

const SERVER_NAME = "apisguru-apis-googleapis.com-videointelligence-v1beta2-openapi";
const SERVER_VERSION = "0.0.1";

const featureSchema = z.enum([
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

const segmentSchema = z
  .object({
    startTimeOffset: z.string().optional().describe("Start offset, e.g. 1.5s"),
    endTimeOffset: z.string().optional().describe("End offset, e.g. 9s"),
  })
  .strict();

const configSchema = z.record(z.unknown());

const videoContextSchema = z
  .object({
    explicitContentDetectionConfig: configSchema.optional(),
    faceDetectionConfig: configSchema.optional(),
    labelDetectionConfig: configSchema.optional(),
    objectTrackingConfig: configSchema.optional(),
    personDetectionConfig: configSchema.optional(),
    segments: z.array(segmentSchema).optional(),
    shotChangeDetectionConfig: configSchema.optional(),
    speechTranscriptionConfig: configSchema.optional(),
    textDetectionConfig: configSchema.optional(),
  })
  .strict();

const annotateSchema = z
  .object({
    features: z
      .array(featureSchema)
      .optional()
      .describe("Required. Requested video annotation features."),
    inputContent: z
      .string()
      .optional()
      .describe("Base64-encoded video bytes; mutually exclusive with inputUri."),
    inputUri: z
      .string()
      .optional()
      .describe("Cloud Storage URI of the input video, e.g. gs://bucket/object.mp4."),
    locationId: z
      .string()
      .optional()
      .describe("Cloud region where annotation should take place, e.g. us-east1."),
    outputUri: z.string().optional().describe("Cloud Storage URI where JSON output is stored."),
    videoContext: videoContextSchema
      .optional()
      .describe("Additional video context and/or feature-specific parameters."),
    xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
    accessToken: z.string().optional().describe("OAuth access token."),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
    callback: z.string().optional().describe("JSONP callback name."),
    fields: z.string().optional().describe("Selector for partial responses."),
    key: z.string().optional().describe("API key."),
    oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user."),
    prettyPrint: z.boolean().optional().describe("Return indented response."),
    quotaUser: z.string().optional().describe("Quota bucket identifier."),
    uploadProtocol: z.string().optional().describe("Upload protocol, e.g. raw or multipart."),
    uploadType: z.string().optional().describe("Legacy upload protocol, e.g. media."),
  })
  .strict();

type AnnotateInput = z.infer<typeof annotateSchema>;

function toRequest(input: AnnotateInput): AnnotateVideoRequest {
  const request: AnnotateVideoRequest = {};
  if (input.features !== undefined) request.features = input.features;
  if (input.inputContent !== undefined) request.inputContent = input.inputContent;
  if (input.inputUri !== undefined) request.inputUri = input.inputUri;
  if (input.locationId !== undefined) request.locationId = input.locationId;
  if (input.outputUri !== undefined) request.outputUri = input.outputUri;
  if (input.videoContext !== undefined) request.videoContext = input.videoContext;
  return request;
}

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
      name: "videos_annotate",
      description:
        "Performs asynchronous video annotation: detects objects, explicit content, labels, faces, speech, text, logos and person tracks in a video supplied by Cloud Storage URI or inline bytes (POST /v1beta2/videos:annotate). Returns a long-running Operation.",
      method: "POST",
      path: "/v1beta2/videos:annotate",
      operationId: "videointelligence.videos.annotate",
      inputSchema: annotateSchema,
      handler: (input) =>
        run(annotateSchema, input, async (parsed) =>
          client.annotateVideo(
            toRequest(parsed),
            {
              xgafv: parsed.xgafv,
              accessToken: parsed.accessToken,
              alt: parsed.alt,
              callback: parsed.callback,
              fields: parsed.fields,
              key: parsed.key,
              oauthToken: parsed.oauthToken,
              prettyPrint: parsed.prettyPrint,
              quotaUser: parsed.quotaUser,
              uploadProtocol: parsed.uploadProtocol,
              uploadType: parsed.uploadType,
            }
          )
        ),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
