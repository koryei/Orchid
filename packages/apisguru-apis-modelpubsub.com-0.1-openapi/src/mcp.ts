import { z } from "zod";
import {
  ModelPubSubClient,
  type ClientOptions,
  type ImageTagRequest,
  type ImageTagResponse,
} from "./client.js";

export const TagImageInput = z
  .object({
    base64Image: z
      .string()
      .min(1)
      .describe("Base64 encoded image payload scored by the tag classifier."),
    apiKey: z.string().min(1).optional().describe("Optional ModelPubSub API key for the request."),
  })
  .strict();

export type TagImageInput = z.infer<typeof TagImageInput>;

export const TagImageRawInput = z
  .object({
    base64_image: z.string().min(1).optional().describe("Base64 encoded image payload."),
    api_key: z.string().min(1).optional().describe("ModelPubSub API key."),
  })
  .strict();

export type TagImageRawInput = z.infer<typeof TagImageRawInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export type TaggingTool = McpTool<TagImageInput, ImageTagResponse> | McpTool<TagImageRawInput, ImageTagResponse>;

export function createTagImageTool(options: ClientOptions = {}): McpTool<TagImageInput, ImageTagResponse> {
  return {
    name: "tag_image",
    description:
      "Score a base64 image against the NSFW tag vocabulary and return per-tag confidences plus an error code.",
    method: "POST",
    path: "/api-v1.0/SafeUnsafeImageWithTags",
    operationId: "postApiV10SafeUnsafeImageWithTags",
    inputSchema: TagImageInput,
    handler: async (input: TagImageInput): Promise<ImageTagResponse> => {
      const parsed = TagImageInput.parse(input);
      const client = new ModelPubSubClient(options);
      return client.tagImage({ apiKey: parsed.apiKey, base64Image: parsed.base64Image });
    },
  };
}

export function createTagImageRawTool(
  options: ClientOptions = {}
): McpTool<TagImageRawInput, ImageTagResponse> {
  return {
    name: "tag_image_raw",
    description:
      "Post an explicit image tagging request body (api_key and base64_image) to the ModelPubSub endpoint.",
    method: "POST",
    path: "/api-v1.0/SafeUnsafeImageWithTags",
    operationId: "postApiV10SafeUnsafeImageWithTags",
    inputSchema: TagImageRawInput,
    handler: async (input: TagImageRawInput): Promise<ImageTagResponse> => {
      const parsed = TagImageRawInput.parse(input);
      const client = new ModelPubSubClient(options);
      const body: ImageTagRequest = {};
      if (parsed.base64_image !== undefined) body.base64_image = parsed.base64_image;
      if (parsed.api_key !== undefined) body.api_key = parsed.api_key;
      return client.tagImageRaw(body);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<TagImageInput, ImageTagResponse>[] = [createTagImageTool()];

const TOOL_REGISTRY: ReadonlyMap<string, TaggingTool> = new Map<string, TaggingTool>([
  ["tag_image", createTagImageTool()],
  ["tag_image_raw", createTagImageRawTool()],
]);

export function findTool(name: string): TaggingTool | undefined {
  return TOOL_REGISTRY.get(name);
}

export function listToolNames(): string[] {
  return [...TOOL_REGISTRY.keys()];
}
