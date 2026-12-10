import { z } from "zod";
import { ApodClient, type ApodImage, type ClientOptions } from "./client.js";

export const GetApodInput = z
  .object({
    apiKey: z.string().min(1).describe("NASA API key (DEMO_KEY works for low-volume use)."),
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .describe("Date of the APOD image to retrieve, formatted as YYYY-MM-DD."),
    hd: z
      .boolean()
      .optional()
      .describe("When true, request the high resolution image URL in addition to the standard one."),
  })
  .strict();

export type GetApodInput = z.infer<typeof GetApodInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createGetApodTool(options: ClientOptions = {}): McpTool<GetApodInput, ApodImage[]> {
  return {
    name: "get_apod",
    description:
      "Returns the Astronomy Picture of the Day with its title, explanation, media type and image URLs, optionally for a specific date or in high resolution.",
    method: "GET",
    path: "/apod",
    operationId: "getApod",
    inputSchema: GetApodInput,
    handler: async (input: GetApodInput): Promise<ApodImage[]> => {
      const parsed = GetApodInput.parse(input);
      const client = new ApodClient(options);
      return client.getApod(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GetApodInput, ApodImage[]>[] = [createGetApodTool()];

export function findTool(name: string): McpTool<GetApodInput, ApodImage[]> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
