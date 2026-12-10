import { z } from "zod";
import { VisualSearchClient, type ClientOptions, type ImageKnowledge } from "./client.js";

export const CropAreaInput = z
  .object({
    top: z.number().min(0).max(1).describe("Fractional top coordinate of the crop region."),
    bottom: z.number().min(0).max(1).describe("Fractional bottom coordinate of the crop region."),
    left: z.number().min(0).max(1).describe("Fractional left coordinate of the crop region."),
    right: z.number().min(0).max(1).describe("Fractional right coordinate of the crop region."),
  })
  .strict();

export const KnowledgeRequestInput = z
  .object({
    imageInsightsToken: z
      .string()
      .min(1)
      .optional()
      .describe("Insights token returned by an earlier image search or visual search call."),
    imageUrl: z
      .string()
      .url()
      .optional()
      .describe("Public URL of the input image. Mutually exclusive with imageInsightsToken."),
    cropArea: CropAreaInput.optional().describe("Region of interest inside the input image."),
    site: z
      .string()
      .min(1)
      .optional()
      .describe("Restrict similar images and products to a single site, for example bing.com."),
  })
  .strict();

export const VisualSearchInput = z
  .object({
    knowledgeRequest: KnowledgeRequestInput.optional().describe(
      "Identifies the image by an insights token, URL or crop area.",
    ),
    imageBase64: z
      .string()
      .min(1)
      .optional()
      .describe("Base64 encoded image binary sent as the multipart image form field."),
    market: z
      .string()
      .min(1)
      .optional()
      .describe("Market code that shapes results, for example en-US."),
    safeSearch: z
      .enum(["Off", "Moderate", "Strict"])
      .optional()
      .describe("Adult content filter applied to visual search image results."),
    setLang: z
      .string()
      .min(1)
      .optional()
      .describe("ISO 639-1 language code used for user interface strings."),
    accept: z
      .string()
      .min(1)
      .optional()
      .describe("Response media type, application/json or application/ld+json."),
    acceptLanguage: z
      .string()
      .min(1)
      .optional()
      .describe("Comma delimited list of preferred languages for user interface strings."),
    clientId: z
      .string()
      .min(1)
      .optional()
      .describe("Bing generated client identifier persisted across requests for a device."),
    clientIp: z
      .string()
      .min(1)
      .optional()
      .describe("IPv4 or IPv6 address of the client device used for location discovery."),
    location: z
      .string()
      .min(1)
      .optional()
      .describe("Semicolon delimited key:value pairs such as lat:47.6;long:-122.3;re:22."),
    userAgent: z
      .string()
      .min(1)
      .optional()
      .describe("User agent string sent with the request."),
  })
  .strict();

export type VisualSearchInput = z.infer<typeof VisualSearchInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<ImageKnowledge>;
}

function encodeBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function createVisualSearchTool(options: ClientOptions = {}): McpTool<VisualSearchInput> {
  return {
    name: "images_visual_search",
    description:
      "Discover insights about an image: visually similar images, shopping sources, related searches, text recognition and identified entities.",
    method: "POST",
    path: "/images/visualsearch",
    operationId: "Images_VisualSearch",
    inputSchema: VisualSearchInput,
    handler: async (input: VisualSearchInput): Promise<ImageKnowledge> => {
      const parsed = VisualSearchInput.parse(input);
      const client = new VisualSearchClient(options);
      const knowledge: Record<string, unknown> = {};
      const imageInfo: Record<string, unknown> = {};
      if (parsed.knowledgeRequest?.imageInsightsToken !== undefined) {
        imageInfo.imageInsightsToken = parsed.knowledgeRequest.imageInsightsToken;
      }
      if (parsed.knowledgeRequest?.imageUrl !== undefined) {
        imageInfo.url = parsed.knowledgeRequest.imageUrl;
      }
      if (parsed.knowledgeRequest?.cropArea !== undefined) {
        imageInfo.cropArea = parsed.knowledgeRequest.cropArea;
      }
      if (Object.keys(imageInfo).length > 0) {
        knowledge.imageInfo = imageInfo;
      }
      if (parsed.knowledgeRequest?.site !== undefined) {
        knowledge.knowledgeRequest = { filters: { site: parsed.knowledgeRequest.site } };
      }
      return client.visualSearch({
        knowledgeRequest:
          Object.keys(knowledge).length > 0 ? JSON.stringify(knowledge) : undefined,
        image: parsed.imageBase64 !== undefined ? encodeBase64(parsed.imageBase64) : undefined,
        market: parsed.market,
        safeSearch: parsed.safeSearch,
        setLang: parsed.setLang,
        accept: parsed.accept,
        acceptLanguage: parsed.acceptLanguage,
        clientId: parsed.clientId,
        clientIp: parsed.clientIp,
        location: parsed.location,
        userAgent: parsed.userAgent,
      });
    },
  };
}

export const MCP_TOOLS: readonly McpTool<VisualSearchInput>[] = [createVisualSearchTool()];

export function findTool(name: string): McpTool<VisualSearchInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
