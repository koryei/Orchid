import { z } from "zod";
import {
  RemoveBgClient,
  type AccountInfo,
  type ClientOptions,
  type ImprovementProgramResponse,
  type RemoveBgResult,
} from "./client.js";

export const GetAccountInput = z.object({}).strict();

export type GetAccountInput = z.infer<typeof GetAccountInput>;

export const ImproveImageInput = z
  .object({
    imageUrl: z
      .string()
      .url()
      .optional()
      .describe("Source image URL. Must be the only image source parameter."),
    imageFileB64: z
      .string()
      .min(1)
      .optional()
      .describe("Source image as a base64-encoded string. Must be the only image source parameter."),
    imageFilename: z
      .string()
      .min(1)
      .optional()
      .describe("Filename of the image; autodetected from the submitted data when omitted."),
    tag: z
      .string()
      .min(1)
      .optional()
      .describe("Group tag: images with the same tag are grouped together."),
  })
  .strict();

export type ImproveImageInput = z.infer<typeof ImproveImageInput>;

export const RemoveBackgroundInput = z
  .object({
    imageUrl: z
      .string()
      .url()
      .optional()
      .describe("Source image URL. Must be the only image source parameter."),
    imageFileB64: z
      .string()
      .min(1)
      .optional()
      .describe("Source image as a base64-encoded string. Must be the only image source parameter."),
    bgColor: z
      .string()
      .min(1)
      .optional()
      .describe("Solid background color as hex code (81d4fa, fff) or color name (green)."),
    bgImageUrl: z
      .string()
      .url()
      .optional()
      .describe("Background image URL, centered and resized to fill the canvas."),
    size: z
      .enum(["preview", "full", "auto", "medium", "hd", "4k", "small", "regular"])
      .optional()
      .describe("Maximum output resolution: preview (0.25 MP), full (up to 25 MP) or auto."),
    format: z
      .enum(["auto", "png", "jpg", "zip"])
      .optional()
      .describe("Result image format: auto, png, jpg or zip (color image plus alpha matte)."),
    channels: z
      .enum(["rgba", "alpha"])
      .optional()
      .describe("Request the finalized image (rgba, default) or an alpha mask (alpha)."),
    type: z
      .enum(["auto", "person", "product", "car"])
      .optional()
      .describe("Foreground type hint: auto, person, product or car."),
    typeLevel: z
      .enum(["none", "1", "2", "latest"])
      .optional()
      .describe("Classification level of the detected foreground type."),
    crop: z.boolean().optional().describe("Crop off all empty regions around the subject."),
    cropMargin: z
      .string()
      .min(1)
      .optional()
      .describe("Margin around the cropped subject, e.g. 30px, 10%, or four values."),
    scale: z.string().min(1).optional().describe("Subject scale from 10% to 100%, or original."),
    position: z
      .string()
      .min(1)
      .optional()
      .describe("Position of the subject: original, center, or percentages."),
    roi: z
      .string()
      .min(1)
      .optional()
      .describe("Region of interest as x1 y1 x2 y2 coordinates, in px or %."),
    addShadow: z.boolean().optional().describe("Add an artificial shadow (car photos only)."),
    semitransparency: z
      .boolean()
      .optional()
      .describe("Keep semi-transparent regions in the result (car windows only)."),
  })
  .strict();

export type RemoveBackgroundInput = z.infer<typeof RemoveBackgroundInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createGetAccountTool(options: ClientOptions = {}): McpTool<GetAccountInput, AccountInfo> {
  return {
    name: "get_account",
    description:
      "Fetch the current remove.bg credit balance (subscription, pay-as-you-go, enterprise) and free API call count.",
    method: "GET",
    path: "/account",
    operationId: "getAccount",
    inputSchema: GetAccountInput,
    handler: async (input: GetAccountInput): Promise<AccountInfo> => {
      GetAccountInput.parse(input);
      return new RemoveBgClient(options).getAccount();
    },
  };
}

export function createImproveImageTool(
  options: ClientOptions = {}
): McpTool<ImproveImageInput, ImprovementProgramResponse> {
  return {
    name: "improve_image",
    description:
      "Submit an image to the remove.bg Improvement program so similar images get better results in the future.",
    method: "POST",
    path: "/improve",
    operationId: "improveImage",
    inputSchema: ImproveImageInput,
    handler: async (input: ImproveImageInput): Promise<ImprovementProgramResponse> => {
      const parsed = ImproveImageInput.parse(input);
      return new RemoveBgClient(options).improveImage({
        imageUrl: parsed.imageUrl,
        imageFileB64: parsed.imageFileB64,
        imageFilename: parsed.imageFilename,
        tag: parsed.tag,
      });
    },
  };
}

export function createRemoveBackgroundTool(
  options: ClientOptions = {}
): McpTool<RemoveBackgroundInput, RemoveBgResult> {
  return {
    name: "remove_background",
    description:
      "Remove the background of a JPG/PNG image, optionally adding a solid color or image background, cropping, scaling and positioning the subject.",
    method: "POST",
    path: "/removebg",
    operationId: "removeBackground",
    inputSchema: RemoveBackgroundInput,
    handler: async (input: RemoveBackgroundInput): Promise<RemoveBgResult> => {
      const parsed = RemoveBackgroundInput.parse(input);
      return new RemoveBgClient(options).removeBackground({
        imageUrl: parsed.imageUrl,
        imageFileB64: parsed.imageFileB64,
        bgColor: parsed.bgColor,
        bgImageUrl: parsed.bgImageUrl,
        size: parsed.size,
        format: parsed.format,
        channels: parsed.channels,
        type: parsed.type,
        typeLevel: parsed.typeLevel,
        crop: parsed.crop,
        cropMargin: parsed.cropMargin,
        scale: parsed.scale,
        position: parsed.position,
        roi: parsed.roi,
        addShadow: parsed.addShadow,
        semitransparency: parsed.semitransparency,
      });
    },
  };
}

export interface McpToolEntry {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

function asEntry<TInput, TOutput>(tool: McpTool<TInput, TOutput>): McpToolEntry {
  return {
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
    operationId: tool.operationId,
    inputSchema: tool.inputSchema as z.ZodType<unknown>,
    handler: (input: unknown) => tool.handler(tool.inputSchema.parse(input)),
  };
}

export const MCP_TOOLS: readonly McpToolEntry[] = [
  asEntry(createGetAccountTool()),
  asEntry(createImproveImageTool()),
  asEntry(createRemoveBackgroundTool()),
];

export function findTool(name: string): McpToolEntry | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
