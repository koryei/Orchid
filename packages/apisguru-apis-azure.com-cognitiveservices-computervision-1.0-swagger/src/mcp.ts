import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DomainModelResults,
  type ImageAnalysis,
  type ImageDescription,
  type ListModelsResult,
  type OcrResult,
  type TagResult,
  type TextOperationAccepted,
  type TextOperationResult,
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

/** Semantic MCP server exposing every operation of the Computer Vision API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cognitiveservices-computervision-1.0-swagger";
const SERVER_VERSION = "0.0.1";

const sourceFields = {
  url: z.string().url().optional().describe("Publicly reachable URL of the image to analyse"),
  image: z.string().min(1).optional().describe("Base64 image bytes sent as application/octet-stream"),
  contentType: z.string().min(1).optional().describe("Content type for the inline image bytes"),
};

const visualFeaturesSchema = z
  .union([
    z.enum(["ImageType", "Faces", "Adult", "Categories", "Color", "Tags", "Description"]),
    z
      .array(z.enum(["ImageType", "Faces", "Adult", "Categories", "Color", "Tags", "Description"]))
      .min(1),
  ])
  .optional()
  .describe("Visual feature types to return, comma-separated on the wire");

const detailsSchema = z
  .union([z.enum(["Celebrities", "Landmarks"]), z.array(z.enum(["Celebrities", "Landmarks"])).min(1)])
  .optional()
  .describe("Domain-specific details to return");

const serviceLanguageSchema = z
  .enum(["en", "es", "ja", "pt", "zh"])
  .optional()
  .describe("Desired output language, defaults to en");

const ocrLanguageSchema = z
  .enum([
    "unk",
    "zh-Hans",
    "zh-Hant",
    "cs",
    "da",
    "nl",
    "en",
    "fi",
    "fr",
    "de",
    "el",
    "hu",
    "it",
    "ja",
    "ko",
    "nb",
    "pl",
    "pt",
    "ru",
    "es",
    "sv",
    "tr",
    "ar",
    "ro",
    "sr-Cyrl",
    "sr-Latn",
    "sk",
  ])
  .optional()
  .describe("BCP-47 language code of the text in the image, defaults to unk");

const analyzeSchema = z
  .object({
    ...sourceFields,
    visualFeatures: visualFeaturesSchema,
    details: detailsSchema,
    language: serviceLanguageSchema,
  })
  .strict();

const describeSchema = z
  .object({
    ...sourceFields,
    maxCandidates: z.string().min(1).optional().describe("Maximum candidate descriptions, default 1"),
    language: serviceLanguageSchema,
  })
  .strict();

const thumbnailSchema = z
  .object({
    ...sourceFields,
    width: z.number().int().min(1).max(1023).describe("Thumbnail width in pixels"),
    height: z.number().int().min(1).max(1023).describe("Thumbnail height in pixels"),
    smartCropping: z.boolean().optional().describe("Enable smart cropping around the region of interest"),
  })
  .strict();

const emptySchema = z.object({}).strict();

const domainSchema = z
  .object({
    ...sourceFields,
    model: z.string().min(1).describe("Domain-specific model name, e.g. celebrities"),
    language: serviceLanguageSchema,
  })
  .strict();

const ocrSchema = z
  .object({
    ...sourceFields,
    detectOrientation: z.boolean().describe("Whether to detect and correct text orientation"),
    language: ocrLanguageSchema,
  })
  .strict();

const recognizeTextSchema = z
  .object({
    ...sourceFields,
    detectHandwriting: z.boolean().optional().describe("Recognise handwriting instead of printed text"),
  })
  .strict();

const tagSchema = z
  .object({
    ...sourceFields,
    language: serviceLanguageSchema,
  })
  .strict();

const operationSchema = z
  .object({
    operationId: z.string().min(1).describe("Operation id from the Operation-Location response header"),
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
      name: "analyze_image",
      description:
        "Extract a rich set of visual features (categories, tags, faces, colour, adult content, description) from an image supplied by URL or raw bytes via POST /analyze.",
      method: "POST",
      path: "/analyze",
      operationId: "AnalyzeImage",
      inputSchema: analyzeSchema,
      handler: (input) =>
        run(analyzeSchema, input, async (parsed): Promise<ImageAnalysis> =>
          client.analyzeImage(parsed)
        ),
    },
    {
      name: "describe_image",
      description:
        "Generate human readable captions in complete English sentences together with content tags via POST /describe.",
      method: "POST",
      path: "/describe",
      operationId: "DescribeImage",
      inputSchema: describeSchema,
      handler: (input) =>
        run(describeSchema, input, async (parsed): Promise<ImageDescription> =>
          client.describeImage(parsed)
        ),
    },
    {
      name: "generate_thumbnail",
      description:
        "Generate a smart-cropped thumbnail of the requested width and height and return its base64 binary payload via POST /generateThumbnail.",
      method: "POST",
      path: "/generateThumbnail",
      operationId: "GenerateThumbnail",
      inputSchema: thumbnailSchema,
      handler: (input) =>
        run(thumbnailSchema, input, async (parsed): Promise<string> => {
          const bytes = await client.generateThumbnail(parsed);
          return btoa(String.fromCharCode(...new Uint8Array(bytes)));
        }),
    },
    {
      name: "list_models",
      description: "List the domain-specific models supported by the Computer Vision API via GET /models.",
      method: "GET",
      path: "/models",
      operationId: "ListModels",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<ListModelsResult> => client.listModels()),
    },
    {
      name: "analyze_image_by_domain",
      description:
        "Recognise content within an image using a domain-specific model such as celebrities via POST /models/{model}/analyze.",
      method: "POST",
      path: "/models/{model}/analyze",
      operationId: "AnalyzeImageByDomain",
      inputSchema: domainSchema,
      handler: (input) =>
        run(domainSchema, input, async (parsed): Promise<DomainModelResults> =>
          client.analyzeImageByDomain(parsed)
        ),
    },
    {
      name: "recognize_printed_text",
      description:
        "Detect printed text in an image and return the recognised characters as a region/line/word hierarchy via POST /ocr.",
      method: "POST",
      path: "/ocr",
      operationId: "RecognizePrintedText",
      inputSchema: ocrSchema,
      handler: (input) =>
        run(ocrSchema, input, async (parsed): Promise<OcrResult> =>
          client.recognizePrintedText(parsed)
        ),
    },
    {
      name: "recognize_text",
      description:
        "Start an asynchronous text recognition operation and return the Operation-Location URL used to poll for the result via POST /recognizeText.",
      method: "POST",
      path: "/recognizeText",
      operationId: "RecognizeText",
      inputSchema: recognizeTextSchema,
      handler: (input) =>
        run(recognizeTextSchema, input, async (parsed): Promise<TextOperationAccepted> =>
          client.recognizeText(parsed)
        ),
    },
    {
      name: "tag_image",
      description:
        "Generate the list of words or tags relevant to the content of the supplied image via POST /tag.",
      method: "POST",
      path: "/tag",
      operationId: "TagImage",
      inputSchema: tagSchema,
      handler: (input) =>
        run(tagSchema, input, async (parsed): Promise<TagResult> => client.tagImage(parsed)),
    },
    {
      name: "get_text_operation_result",
      description:
        "Poll the status and recognition result of a text operation using the id from the Operation-Location header via GET /textOperations/{operationId}.",
      method: "GET",
      path: "/textOperations/{operationId}",
      operationId: "GetTextOperationResult",
      inputSchema: operationSchema,
      handler: (input) =>
        run(operationSchema, input, async (parsed): Promise<TextOperationResult> =>
          client.getTextOperationResult(parsed)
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
