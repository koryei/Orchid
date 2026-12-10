import { z } from "zod";
import {
  ComputerVisionClient,
  type ClientOptions,
  type ImageInput,
} from "./client.js";

export const ImageInputSchema = z
  .union([
    z.object({ url: z.string().url().describe("Publicly reachable URL of the image.") }).strict(),
    z
      .object({
        data: z.instanceof(Uint8Array).describe("Raw image bytes."),
        contentType: z
          .string()
          .min(1)
          .optional()
          .describe("MIME type of the raw bytes, for example image/jpeg."),
      })
      .strict(),
  ])
  .describe("Either a publicly reachable image URL or raw image bytes.");

export const VisualFeatureSchema = z.enum([
  "ImageType",
  "Faces",
  "Adult",
  "Categories",
  "Color",
  "Tags",
  "Description",
  "Objects",
  "Brands",
]);

export const DetailSchema = z.enum(["Celebrities", "Landmarks"]);

export const ServiceLanguageSchema = z.enum(["en", "es", "ja", "pt", "zh"]);

export const OcrLanguageSchema = z.enum([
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
]);

export const AnalyzeImageInput = z
  .object({
    image: ImageInputSchema,
    visualFeatures: z.array(VisualFeatureSchema).optional().describe("Visual feature types to return."),
    details: z.array(DetailSchema).optional().describe("Domain-specific details to return."),
    language: ServiceLanguageSchema.optional().describe("Desired language for output generation."),
  })
  .strict();

export const AreaOfInterestInput = z
  .object({
    image: ImageInputSchema,
  })
  .strict();

export const DescribeImageInput = z
  .object({
    image: ImageInputSchema,
    maxCandidates: z
      .number()
      .int()
      .min(1)
      .optional()
      .describe("Maximum number of candidate descriptions to return. Defaults to 1."),
    language: ServiceLanguageSchema.optional().describe("Desired language for output generation."),
  })
  .strict();

export const DetectObjectsInput = z
  .object({
    image: ImageInputSchema,
  })
  .strict();

export const GenerateThumbnailInput = z
  .object({
    image: ImageInputSchema,
    width: z.number().int().min(1).max(1024).describe("Width of the thumbnail in pixels."),
    height: z.number().int().min(1).max(1024).describe("Height of the thumbnail in pixels."),
    smartCropping: z.boolean().optional().describe("Enable smart cropping around the region of interest."),
  })
  .strict();

export const ListModelsInput = z.object({}).strict();

export const AnalyzeImageByDomainInput = z
  .object({
    model: z.string().min(1).describe("Domain model name, for example celebrities or landmarks."),
    image: ImageInputSchema,
    language: ServiceLanguageSchema.optional().describe("Desired language for output generation."),
  })
  .strict();

export const RecognizePrintedTextInput = z
  .object({
    image: ImageInputSchema,
    detectOrientation: z.boolean().describe("Detect and correct the text orientation before recognition."),
    language: OcrLanguageSchema.optional().describe("BCP-47 language code of the text in the image."),
  })
  .strict();

export const TagImageInput = z
  .object({
    image: ImageInputSchema,
    language: ServiceLanguageSchema.optional().describe("Desired language for output generation."),
  })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export interface McpToolMeta<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
}

function makeTool<TInput, TOutput>(
  options: ClientOptions,
  meta: McpToolMeta<TInput>,
  run: (client: ComputerVisionClient, input: TInput) => Promise<TOutput>
): McpTool<TInput, TOutput> {
  return {
    name: meta.name,
    description: meta.description,
    method: meta.method,
    path: meta.path,
    operationId: meta.operationId,
    inputSchema: meta.inputSchema,
    handler: async (input: TInput): Promise<TOutput> => {
      const parsed = meta.inputSchema.parse(input);
      return run(new ComputerVisionClient(options), parsed);
    },
  };
}

/**
 * Build every MCP tool for the Computer Vision API. The returned tuple keeps each
 * tool's concrete input/output types so callers can invoke handlers type-safely.
 */
export function createMcpTools(options: ClientOptions = {}) {
  const analyzeImage = makeTool(options, {
    name: "analyze_image",
    description:
      "Extract a rich set of visual features (categories, tags, description, faces, color, adult, objects, brands) from an image supplied by URL or raw bytes.",
    method: "POST",
    path: "/analyze",
    operationId: "AnalyzeImage",
    inputSchema: AnalyzeImageInput,
  }, (client, input) => client.analyzeImage(input));

  const getAreaOfInterest = makeTool(options, {
    name: "get_area_of_interest",
    description: "Return a bounding box around the most important area of an image.",
    method: "POST",
    path: "/areaOfInterest",
    operationId: "GetAreaOfInterest",
    inputSchema: AreaOfInterestInput,
  }, (client, input) => client.getAreaOfInterest(input.image));

  const describeImage = makeTool(options, {
    name: "describe_image",
    description: "Generate a human readable description of an image with complete sentences.",
    method: "POST",
    path: "/describe",
    operationId: "DescribeImage",
    inputSchema: DescribeImageInput,
  }, (client, input) => client.describeImage(input));

  const detectObjects = makeTool(options, {
    name: "detect_objects",
    description: "Perform object detection on an image and return detected objects with bounding boxes.",
    method: "POST",
    path: "/detect",
    operationId: "DetectObjects",
    inputSchema: DetectObjectsInput,
  }, (client, input) => client.detectObjects(input.image));

  const generateThumbnail = makeTool(options, {
    name: "generate_thumbnail",
    description: "Generate a thumbnail image binary with the requested width and height, optionally smart cropped.",
    method: "POST",
    path: "/generateThumbnail",
    operationId: "GenerateThumbnail",
    inputSchema: GenerateThumbnailInput,
  }, (client, input) => client.generateThumbnail(input));

  const listModels = makeTool(options, {
    name: "list_models",
    description: "List the domain-specific models (celebrities, landmarks) supported by the Computer Vision API.",
    method: "GET",
    path: "/models",
    operationId: "ListModels",
    inputSchema: ListModelsInput,
  }, (client) => client.listModels());

  const analyzeImageByDomain = makeTool(options, {
    name: "analyze_image_by_domain",
    description: "Recognize content within an image by applying a domain-specific model such as celebrities or landmarks.",
    method: "POST",
    path: "/models/{model}/analyze",
    operationId: "AnalyzeImageByDomain",
    inputSchema: AnalyzeImageByDomainInput,
  }, (client, input) => client.analyzeImageByDomain(input));

  const recognizePrintedText = makeTool(options, {
    name: "recognize_printed_text",
    description: "Detect text in an image with OCR and extract it into a machine-usable character stream.",
    method: "POST",
    path: "/ocr",
    operationId: "RecognizePrintedText",
    inputSchema: RecognizePrintedTextInput,
  }, (client, input) => client.recognizePrintedText(input));

  const tagImage = makeTool(options, {
    name: "tag_image",
    description: "Generate a list of words, or tags, that are relevant to the content of the supplied image.",
    method: "POST",
    path: "/tag",
    operationId: "TagImage",
    inputSchema: TagImageInput,
  }, (client, input) => client.tagImage(input));

  return [
    analyzeImage,
    getAreaOfInterest,
    describeImage,
    detectObjects,
    generateThumbnail,
    listModels,
    analyzeImageByDomain,
    recognizePrintedText,
    tagImage,
  ] as const;
}

export type McpTools = ReturnType<typeof createMcpTools>;
export type AnyMcpTool = McpTools[number];

export const MCP_TOOLS: McpTools = createMcpTools();

export const MCP_TOOLS_BY_NAME = {
  analyze_image: MCP_TOOLS[0],
  get_area_of_interest: MCP_TOOLS[1],
  describe_image: MCP_TOOLS[2],
  detect_objects: MCP_TOOLS[3],
  generate_thumbnail: MCP_TOOLS[4],
  list_models: MCP_TOOLS[5],
  analyze_image_by_domain: MCP_TOOLS[6],
  recognize_printed_text: MCP_TOOLS[7],
  tag_image: MCP_TOOLS[8],
} as const;

export function findTool(name: keyof typeof MCP_TOOLS_BY_NAME): AnyMcpTool {
  return MCP_TOOLS_BY_NAME[name];
}

export type { ImageInput };
