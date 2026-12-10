/**
 * Semantic MCP server for the Microsoft Azure Computer Vision API v2.1.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import type { ImageStream } from "./body";
import type { ComputerVisionClient } from "./client";
import { ComputerVisionClient as ComputerVisionClientImpl } from "./client";

const serviceLanguage = z.enum(["en", "es", "ja", "pt", "zh"]);
const detailEnum = z.enum(["Celebrities", "Landmarks"]);
const visualFeature = z.enum([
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
const ocrLanguage = z.enum([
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

/** JSON image reference accepted by the URL-based operations. */
export const imageUrlSchema = z
  .object({
    /** Publicly reachable URL of an image. */
    url: z.string().url().describe("Publicly reachable URL of an image"),
  })
  .strict();

/** Base64-encoded image bytes accepted by the `*InStream` operations. */
export const imageStreamSchema = z
  .object({
    /** Base64 encoded image bytes. */
    base64: z.string().min(1).describe("Base64 encoded image bytes"),
  })
  .strict();

/** Schema for tools that take no arguments. */
export const emptyInputSchema = z.object({}).strict();

const singleImageSchema = z.object({ image: imageUrlSchema }).strict();
const singleStreamSchema = z.object({ image: imageStreamSchema }).strict();

const analyzeSchema = z
  .object({
    image: imageUrlSchema,
    descriptionExclude: z.array(detailEnum).optional(),
    details: z.array(detailEnum).optional(),
    language: serviceLanguage.optional(),
    visualFeatures: z.array(visualFeature).optional(),
  })
  .strict();

const describeSchema = z
  .object({
    image: imageUrlSchema,
    descriptionExclude: z.array(detailEnum).optional(),
    language: serviceLanguage.optional(),
    maxCandidates: z.number().int().min(1).optional(),
  })
  .strict();

const thumbnailSchema = z
  .object({
    image: imageUrlSchema,
    height: z.number().int().min(1).max(1024),
    smartCropping: z.boolean().optional(),
    width: z.number().int().min(1).max(1024),
  })
  .strict();

const domainSchema = z
  .object({
    image: imageUrlSchema,
    language: serviceLanguage.optional(),
    model: z.string().min(1).describe("The domain-specific content to recognize"),
  })
  .strict();

const ocrSchema = z
  .object({
    detectOrientation: z.boolean(),
    image: imageUrlSchema,
    language: ocrLanguage.optional(),
  })
  .strict();

const tagSchema = z
  .object({
    image: imageUrlSchema,
    language: serviceLanguage.optional(),
  })
  .strict();

const analyzeStreamSchema = analyzeSchema.omit({ image: true }).extend({ image: imageStreamSchema }).strict();
const describeStreamSchema = describeSchema
  .omit({ image: true })
  .extend({ image: imageStreamSchema })
  .strict();
const thumbnailStreamSchema = thumbnailSchema
  .omit({ image: true })
  .extend({ image: imageStreamSchema })
  .strict();
const domainStreamSchema = domainSchema.omit({ image: true }).extend({ image: imageStreamSchema }).strict();
const ocrStreamSchema = ocrSchema.omit({ image: true }).extend({ image: imageStreamSchema }).strict();
const tagStreamSchema = tagSchema.omit({ image: true }).extend({ image: imageStreamSchema }).strict();

/** Decode a base64 image payload into raw bytes. */
export function decodeImage(input: { base64: string }): ImageStream {
  const binary = atob(input.base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/** A single MCP tool definition. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  /** Executes the tool against a configured SDK client. */
  readonly handler: (client: ComputerVisionClient, args: unknown) => Promise<unknown>;
}

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = [
  {
    name: "analyze_image",
    description:
      "Extract a rich set of visual features (categories, tags, faces, color, objects, brands) from an image URL.",
    method: "POST",
    path: "/analyze",
    operationId: "AnalyzeImage",
    inputSchema: analyzeSchema,
    handler: async (client, args) => {
      const input = analyzeSchema.parse(args);
      return client.analyzeImage(input.image, input);
    },
  },
  {
    name: "get_area_of_interest",
    description: "Return a bounding box around the most important area of an image.",
    method: "POST",
    path: "/areaOfInterest",
    operationId: "GetAreaOfInterest",
    inputSchema: singleImageSchema,
    handler: async (client, args) => {
      const input = singleImageSchema.parse(args);
      return client.getAreaOfInterest(input.image);
    },
  },
  {
    name: "describe_image",
    description:
      "Generate a human readable description of an image with complete sentences, ordered by confidence.",
    method: "POST",
    path: "/describe",
    operationId: "DescribeImage",
    inputSchema: describeSchema,
    handler: async (client, args) => {
      const input = describeSchema.parse(args);
      return client.describeImage(input.image, input);
    },
  },
  {
    name: "detect_objects",
    description: "Perform object detection on an image and return the detected objects with bounding boxes.",
    method: "POST",
    path: "/detect",
    operationId: "DetectObjects",
    inputSchema: singleImageSchema,
    handler: async (client, args) => {
      const input = singleImageSchema.parse(args);
      return client.detectObjects(input.image);
    },
  },
  {
    name: "generate_thumbnail",
    description:
      "Generate a thumbnail image with the requested width and height, optionally using smart cropping.",
    method: "POST",
    path: "/generateThumbnail",
    operationId: "GenerateThumbnail",
    inputSchema: thumbnailSchema,
    handler: async (client, args) => {
      const input = thumbnailSchema.parse(args);
      return client.generateThumbnail(input.image, input);
    },
  },
  {
    name: "list_models",
    description:
      "List the domain-specific models (celebrities, landmarks) supported by the Computer Vision API.",
    method: "GET",
    path: "/models",
    operationId: "ListModels",
    inputSchema: emptyInputSchema,
    handler: async (client) => client.listModels(),
  },
  {
    name: "analyze_image_by_domain",
    description:
      "Recognize content within an image by applying a domain-specific model such as celebrities or landmarks.",
    method: "POST",
    path: "/models/{model}/analyze",
    operationId: "AnalyzeImageByDomain",
    inputSchema: domainSchema,
    handler: async (client, args) => {
      const input = domainSchema.parse(args);
      return client.analyzeImageByDomain(input.image, input);
    },
  },
  {
    name: "recognize_printed_text",
    description:
      "Detect text in an image and extract the recognized characters into a machine-usable stream.",
    method: "POST",
    path: "/ocr",
    operationId: "RecognizePrintedText",
    inputSchema: ocrSchema,
    handler: async (client, args) => {
      const input = ocrSchema.parse(args);
      return client.recognizePrintedText(input.image, input);
    },
  },
  {
    name: "tag_image",
    description: "Generate a list of words, or tags, relevant to the content of the supplied image.",
    method: "POST",
    path: "/tag",
    operationId: "TagImage",
    inputSchema: tagSchema,
    handler: async (client, args) => {
      const input = tagSchema.parse(args);
      return client.tagImage(input.image, input);
    },
  },
  {
    name: "analyze_image_in_stream",
    description: "Extract visual features from raw image bytes uploaded as a binary stream.",
    method: "POST",
    path: "/analyze?overload=stream",
    operationId: "AnalyzeImageInStream",
    inputSchema: analyzeStreamSchema,
    handler: async (client, args) => {
      const input = analyzeStreamSchema.parse(args);
      return client.analyzeImageInStream(decodeImage(input.image), input);
    },
  },
  {
    name: "get_area_of_interest_in_stream",
    description: "Return a bounding box around the most important area of an uploaded image stream.",
    method: "POST",
    path: "/areaOfInterest?overload=stream",
    operationId: "GetAreaOfInterestInStream",
    inputSchema: singleStreamSchema,
    handler: async (client, args) => {
      const input = singleStreamSchema.parse(args);
      return client.getAreaOfInterestInStream(decodeImage(input.image));
    },
  },
  {
    name: "describe_image_in_stream",
    description: "Generate a human readable description of an uploaded image stream.",
    method: "POST",
    path: "/describe?overload=stream",
    operationId: "DescribeImageInStream",
    inputSchema: describeStreamSchema,
    handler: async (client, args) => {
      const input = describeStreamSchema.parse(args);
      return client.describeImageInStream(decodeImage(input.image), input);
    },
  },
  {
    name: "detect_objects_in_stream",
    description: "Perform object detection on an uploaded image stream.",
    method: "POST",
    path: "/detect?overload=stream",
    operationId: "DetectObjectsInStream",
    inputSchema: singleStreamSchema,
    handler: async (client, args) => {
      const input = singleStreamSchema.parse(args);
      return client.detectObjectsInStream(decodeImage(input.image));
    },
  },
  {
    name: "generate_thumbnail_in_stream",
    description: "Generate a thumbnail from an uploaded image stream with the requested dimensions.",
    method: "POST",
    path: "/generateThumbnail?overload=stream",
    operationId: "GenerateThumbnailInStream",
    inputSchema: thumbnailStreamSchema,
    handler: async (client, args) => {
      const input = thumbnailStreamSchema.parse(args);
      return client.generateThumbnailInStream(decodeImage(input.image), input);
    },
  },
  {
    name: "analyze_image_by_domain_in_stream",
    description: "Recognize domain-specific content in an uploaded image stream.",
    method: "POST",
    path: "/models/{model}/analyze?overload=stream",
    operationId: "AnalyzeImageByDomainInStream",
    inputSchema: domainStreamSchema,
    handler: async (client, args) => {
      const input = domainStreamSchema.parse(args);
      return client.analyzeImageByDomainInStream(decodeImage(input.image), input);
    },
  },
  {
    name: "recognize_printed_text_in_stream",
    description: "Detect text in an uploaded image stream and extract the recognized characters.",
    method: "POST",
    path: "/ocr?overload=stream",
    operationId: "RecognizePrintedTextInStream",
    inputSchema: ocrStreamSchema,
    handler: async (client, args) => {
      const input = ocrStreamSchema.parse(args);
      return client.recognizePrintedTextInStream(decodeImage(input.image), input);
    },
  },
  {
    name: "tag_image_in_stream",
    description: "Generate a list of tags relevant to an uploaded image stream.",
    method: "POST",
    path: "/tag?overload=stream",
    operationId: "TagImageInStream",
    inputSchema: tagStreamSchema,
    handler: async (client, args) => {
      const input = tagStreamSchema.parse(args);
      return client.tagImageInStream(decodeImage(input.image), input);
    },
  },
];

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Validate tool arguments and run the matching handler. */
export async function callTool(
  client: ComputerVisionClient,
  name: string,
  args: unknown,
): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(client, args);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to the given client (or a default one). */
export function createMcpServer(client: ComputerVisionClient = new ComputerVisionClientImpl()): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
