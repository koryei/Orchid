import { z } from "zod";
import {
  ApimaticTransformerClient,
  TRANSFORM_FORMATS,
  type ClientOptions,
  type TransformFormat,
  type TransformResult,
} from "./client.js";

const FORMAT_VALUES = TRANSFORM_FORMATS as unknown as [TransformFormat, ...TransformFormat[]];

export const TransformFileInput = z
  .object({
    content: z.string().min(1).describe("Raw API description text to convert."),
    filename: z
      .string()
      .min(1)
      .optional()
      .describe("Filename reported in the multipart body, for example swagger.json."),
    contentType: z
      .string()
      .min(1)
      .optional()
      .describe("Media type of the uploaded description, for example application/json."),
  })
  .strict();

export const ConvertApiInput = z
  .object({
    format: z
      .enum(FORMAT_VALUES)
      .describe("Target format of the converted API description."),
    url: z
      .string()
      .url()
      .optional()
      .describe("Public URL of the API description to fetch and convert."),
    file: TransformFileInput.optional().describe("Inline API description uploaded with the request."),
    apiKey: z
      .string()
      .min(1)
      .optional()
      .describe("API Transformer key forwarded as the apikey query parameter."),
    accept: z
      .string()
      .min(1)
      .optional()
      .describe("Preferred response media type, defaults to application/json."),
  })
  .strict();

export type ConvertApiInput = z.infer<typeof ConvertApiInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TransformResult>;
}

export function createConvertApiTool(options: ClientOptions = {}): McpTool<ConvertApiInput> {
  return {
    name: "convert_api_description",
    description:
      "Transform an API description between Swagger 1.x/2.0, OpenAPI, API Blueprint, RAML, WADL 2009 and APIMATIC formats.",
    method: "POST",
    path: "/transform",
    operationId: "ConvertAPI",
    inputSchema: ConvertApiInput,
    handler: async (input: ConvertApiInput): Promise<TransformResult> => {
      const parsed = ConvertApiInput.parse(input);
      if (!parsed.url && !parsed.file) {
        throw new Error("Provide either a url or a file to transform");
      }
      const client = new ApimaticTransformerClient(options);
      return client.transform(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<ConvertApiInput>[] = [createConvertApiTool()];

export function findTool(name: string): McpTool<ConvertApiInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
