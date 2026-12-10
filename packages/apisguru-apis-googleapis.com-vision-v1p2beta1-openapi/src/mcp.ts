import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AnnotateFileRequest,
  type AnnotateImageRequest,
  type AsyncAnnotateFileRequest,
  type BatchAnnotateFilesResponse,
  type BatchAnnotateImagesResponse,
  type ClientOptions,
  type Operation,
  type OutputConfig,
  type RequestOptions,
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

/** Semantic MCP server exposing every operation of the Cloud Vision API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-vision-v1p2beta1-openapi";
const SERVER_VERSION = "0.0.1";

const parentSchema = z
  .string()
  .min(1)
  .describe(
    "Target project and location, e.g. projects/project-A/locations/eu. Supported location-ids: us, asia, eu."
  );

const globalSchema = z
  .object({
    xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
    access_token: z.string().optional().describe("OAuth access token."),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
    callback: z.string().optional().describe("JSONP callback."),
    fields: z.string().optional().describe("Selector specifying which fields to include."),
    key: z.string().optional().describe("API key overriding the client key."),
    oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
    prettyPrint: z.boolean().optional().describe("Return indented responses."),
    quotaUser: z.string().max(40).optional().describe("Quota identity for the call."),
    uploadType: z.string().optional().describe("Legacy upload protocol."),
    upload_protocol: z.string().optional().describe("Upload protocol."),
  })
  .strict()
  .optional()
  .describe("Common Google API query parameters.");

const labelsSchema = z
  .record(z.string())
  .optional()
  .describe("User-defined request labels; keys must start with a letter.");

const featureSchema = z
  .object({
    maxResults: z.number().int().optional().describe("Maximum number of results of this type."),
    model: z.string().optional().describe("Model to use, e.g. builtin/stable or builtin/latest."),
    type: z
      .enum([
        "TYPE_UNSPECIFIED",
        "FACE_DETECTION",
        "LANDMARK_DETECTION",
        "LOGO_DETECTION",
        "LABEL_DETECTION",
        "TEXT_DETECTION",
        "DOCUMENT_TEXT_DETECTION",
        "SAFE_SEARCH_DETECTION",
        "IMAGE_PROPERTIES",
        "CROP_HINTS",
        "WEB_DETECTION",
        "PRODUCT_SEARCH",
        "OBJECT_LOCALIZATION",
      ])
      .optional()
      .describe("The feature type to detect."),
  })
  .strict();

const gcsSourceSchema = z.object({ uri: z.string().optional().describe("gs:// bucket object URI.") }).strict();

const gcsDestinationSchema = z
  .object({ uri: z.string().optional().describe("gs:// output prefix.") })
  .strict();

const inputConfigSchema = z
  .object({
    content: z.string().optional().describe("Base64 encoded file content."),
    gcsSource: gcsSourceSchema.optional().describe("Cloud Storage input location."),
    mimeType: z
      .string()
      .optional()
      .describe('File type: "application/pdf", "image/tiff" or "image/gif".'),
  })
  .strict();

const outputConfigSchema = z
  .object({
    batchSize: z.number().int().min(1).max(100).optional().describe("Max response protos per output file."),
    gcsDestination: gcsDestinationSchema.optional().describe("Cloud Storage output location."),
  })
  .strict();

const imageSchema = z
  .object({
    content: z.string().optional().describe("Base64 encoded image bytes."),
    source: z
      .object({
        gcsImageUri: z.string().optional().describe("Cloud Storage image URI."),
        imageUri: z.string().optional().describe("Public HTTP(S) image URL or gs:// URI."),
      })
      .strict()
      .optional()
      .describe("External image source."),
  })
  .strict();

const imageContextSchema = z
  .object({
    cropHintsParams: z
      .object({ aspectRatios: z.array(z.number()).max(16).optional() })
      .strict()
      .optional()
      .describe("Crop hints parameters."),
    languageHints: z.array(z.string()).optional().describe("Language hints for TEXT_DETECTION."),
    textDetectionParams: z
      .object({
        advancedOcrOptions: z.array(z.string()).optional(),
        enableTextDetectionConfidenceScore: z.boolean().optional(),
      })
      .strict()
      .optional()
      .describe("Text detection tuning."),
    webDetectionParams: z
      .object({ includeGeoResults: z.boolean().optional() })
      .strict()
      .optional()
      .describe("Web detection tuning."),
  })
  .strict();

const annotateImageRequestSchema = z
  .object({
    features: z.array(featureSchema).optional().describe("Requested detection features."),
    image: imageSchema.optional().describe("The image to process."),
    imageContext: imageContextSchema.optional().describe("Additional image context."),
  })
  .strict();

const annotateFileRequestSchema = z
  .object({
    features: z.array(featureSchema).optional().describe("Requested detection features."),
    imageContext: imageContextSchema.optional().describe("Additional context for the file images."),
    inputConfig: inputConfigSchema.optional().describe("Information about the input file."),
    pages: z
      .array(z.number().int())
      .max(5)
      .optional()
      .describe("Pages to annotate (1-based, negative counts from the end)."),
  })
  .strict();

const asyncAnnotateFileRequestSchema = z
  .object({
    features: z.array(featureSchema).optional().describe("Requested detection features."),
    imageContext: imageContextSchema.optional().describe("Additional context for the file images."),
    inputConfig: inputConfigSchema.optional().describe("Information about the input file."),
    outputConfig: outputConfigSchema.optional().describe("Desired output location and metadata."),
  })
  .strict();

const filesBodySchema = z
  .object({
    labels: labelsSchema,
    parent: parentSchema.optional(),
    requests: z.array(annotateFileRequestSchema).optional().describe("The list of file annotation requests."),
  })
  .strict();

const asyncFilesBodySchema = z
  .object({
    labels: labelsSchema,
    parent: parentSchema.optional(),
    requests: z
      .array(asyncAnnotateFileRequestSchema)
      .optional()
      .describe("Individual async file annotation requests."),
  })
  .strict();

const imagesBodySchema = z
  .object({
    labels: labelsSchema,
    parent: parentSchema.optional(),
    requests: z.array(annotateImageRequestSchema).optional().describe("Individual image annotation requests."),
  })
  .strict();

const asyncImagesBodySchema = z
  .object({
    labels: labelsSchema,
    outputConfig: outputConfigSchema.optional().describe("Required. Desired output location."),
    parent: parentSchema.optional(),
    requests: z.array(annotateImageRequestSchema).optional().describe("Individual image annotation requests."),
  })
  .strict();

const filesSchema = filesBodySchema.extend({ global: globalSchema }).strict();
const asyncFilesSchema = asyncFilesBodySchema.extend({ global: globalSchema }).strict();
const imagesSchema = imagesBodySchema.extend({ global: globalSchema }).strict();
const asyncImagesSchema = asyncImagesBodySchema.extend({ global: globalSchema }).strict();

const projectFilesSchema = z
  .object({ parent: parentSchema, body: filesBodySchema.optional(), global: globalSchema })
  .strict();
const projectAsyncFilesSchema = z
  .object({ parent: parentSchema, body: asyncFilesBodySchema.optional(), global: globalSchema })
  .strict();
const projectImagesSchema = z
  .object({ parent: parentSchema, body: imagesBodySchema.optional(), global: globalSchema })
  .strict();
const projectAsyncImagesSchema = z
  .object({ parent: parentSchema, body: asyncImagesBodySchema.optional(), global: globalSchema })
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

function options(global: z.infer<typeof globalSchema>): RequestOptions {
  return global === undefined ? {} : { global };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "vision_files_annotate",
      description:
        "Run image detection and annotation for a batch of files (PDF, TIFF, GIF) via POST /v1p2beta1/files:annotate.",
      method: "POST",
      path: "/v1p2beta1/files:annotate",
      operationId: "vision.files.annotate",
      inputSchema: filesSchema,
      handler: (input) =>
        run(filesSchema, input, async (parsed): Promise<BatchAnnotateFilesResponse> =>
          client.annotateFiles(
            {
              labels: parsed.labels,
              parent: parsed.parent,
              requests: parsed.requests as readonly AnnotateFileRequest[] | undefined,
            },
            options(parsed.global)
          )
        ),
    },
    {
      name: "vision_files_async_batch_annotate",
      description:
        "Run asynchronous file annotation for PDF/TIFF/GIF files via POST /v1p2beta1/files:asyncBatchAnnotate; returns a long-running Operation.",
      method: "POST",
      path: "/v1p2beta1/files:asyncBatchAnnotate",
      operationId: "vision.files.asyncBatchAnnotate",
      inputSchema: asyncFilesSchema,
      handler: (input) =>
        run(asyncFilesSchema, input, async (parsed): Promise<Operation> =>
          client.asyncBatchAnnotateFiles(
            {
              labels: parsed.labels,
              parent: parsed.parent,
              requests: parsed.requests as readonly AsyncAnnotateFileRequest[] | undefined,
            },
            options(parsed.global)
          )
        ),
    },
    {
      name: "vision_images_annotate",
      description:
        "Run image detection and annotation for a batch of images via POST /v1p2beta1/images:annotate.",
      method: "POST",
      path: "/v1p2beta1/images:annotate",
      operationId: "vision.images.annotate",
      inputSchema: imagesSchema,
      handler: (input) =>
        run(imagesSchema, input, async (parsed): Promise<BatchAnnotateImagesResponse> =>
          client.annotateImages(
            {
              labels: parsed.labels,
              parent: parsed.parent,
              requests: parsed.requests as readonly AnnotateImageRequest[] | undefined,
            },
            options(parsed.global)
          )
        ),
    },
    {
      name: "vision_images_async_batch_annotate",
      description:
        "Run asynchronous image annotation writing results to a GCS bucket via POST /v1p2beta1/images:asyncBatchAnnotate; returns a long-running Operation.",
      method: "POST",
      path: "/v1p2beta1/images:asyncBatchAnnotate",
      operationId: "vision.images.asyncBatchAnnotate",
      inputSchema: asyncImagesSchema,
      handler: (input) =>
        run(asyncImagesSchema, input, async (parsed): Promise<Operation> =>
          client.asyncBatchAnnotateImages(
            {
              labels: parsed.labels,
              outputConfig: parsed.outputConfig as OutputConfig | undefined,
              parent: parsed.parent,
              requests: parsed.requests as readonly AnnotateImageRequest[] | undefined,
            },
            options(parsed.global)
          )
        ),
    },
    {
      name: "vision_projects_locations_files_annotate",
      description:
        "Annotate a batch of files for a project location via POST /v1p2beta1/{parent}/files:annotate.",
      method: "POST",
      path: "/v1p2beta1/{parent}/files:annotate",
      operationId: "vision.projects.locations.files.annotate",
      inputSchema: projectFilesSchema,
      handler: (input) =>
        run(projectFilesSchema, input, async (parsed): Promise<BatchAnnotateFilesResponse> =>
          client.annotateProjectFiles(
            parsed.parent,
            {
              labels: parsed.body?.labels,
              parent: parsed.body?.parent,
              requests: parsed.body?.requests as readonly AnnotateFileRequest[] | undefined,
            },
            options(parsed.global)
          )
        ),
    },
    {
      name: "vision_projects_locations_files_async_batch_annotate",
      description:
        "Asynchronously annotate files for a project location via POST /v1p2beta1/{parent}/files:asyncBatchAnnotate.",
      method: "POST",
      path: "/v1p2beta1/{parent}/files:asyncBatchAnnotate",
      operationId: "vision.projects.locations.files.asyncBatchAnnotate",
      inputSchema: projectAsyncFilesSchema,
      handler: (input) =>
        run(projectAsyncFilesSchema, input, async (parsed): Promise<Operation> =>
          client.asyncBatchAnnotateProjectFiles(
            parsed.parent,
            {
              labels: parsed.body?.labels,
              parent: parsed.body?.parent,
              requests: parsed.body?.requests as readonly AsyncAnnotateFileRequest[] | undefined,
            },
            options(parsed.global)
          )
        ),
    },
    {
      name: "vision_projects_locations_images_annotate",
      description:
        "Annotate a batch of images for a project location via POST /v1p2beta1/{parent}/images:annotate.",
      method: "POST",
      path: "/v1p2beta1/{parent}/images:annotate",
      operationId: "vision.projects.locations.images.annotate",
      inputSchema: projectImagesSchema,
      handler: (input) =>
        run(projectImagesSchema, input, async (parsed): Promise<BatchAnnotateImagesResponse> =>
          client.annotateProjectImages(
            parsed.parent,
            {
              labels: parsed.body?.labels,
              parent: parsed.body?.parent,
              requests: parsed.body?.requests as readonly AnnotateImageRequest[] | undefined,
            },
            options(parsed.global)
          )
        ),
    },
    {
      name: "vision_projects_locations_images_async_batch_annotate",
      description:
        "Asynchronously annotate images for a project location via POST /v1p2beta1/{parent}/images:asyncBatchAnnotate.",
      method: "POST",
      path: "/v1p2beta1/{parent}/images:asyncBatchAnnotate",
      operationId: "vision.projects.locations.images.asyncBatchAnnotate",
      inputSchema: projectAsyncImagesSchema,
      handler: (input) =>
        run(projectAsyncImagesSchema, input, async (parsed): Promise<Operation> =>
          client.asyncBatchAnnotateProjectImages(
            parsed.parent,
            {
              labels: parsed.body?.labels,
              outputConfig: parsed.body?.outputConfig as OutputConfig | undefined,
              parent: parsed.body?.parent,
              requests: parsed.body?.requests as readonly AnnotateImageRequest[] | undefined,
            },
            options(parsed.global)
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
