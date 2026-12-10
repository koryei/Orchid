/**
 * Semantic MCP server for the EasyPDFServer API.
 *
 * The single OpenAPI operation is exposed as an MCP tool with a strict Zod
 * input schema and an executable handler wired to the SDK client.
 */
import { z } from "zod";
import { EasyPdfServerClient, type ClientOptions, type PdfResult } from "./client.js";

/** Body for POST /make-pdf. */
export const makePdfInput = z
  .object({
    key: z
      .string()
      .min(1)
      .optional()
      .describe("API key from easypdfserver.com. Falls back to the client apiKey when omitted."),
    html: z.string().min(1).optional().describe("Raw HTML to render into a PDF."),
    url: z.string().min(1).optional().describe("Page URL to render into a PDF."),
  })
  .strict()
  .refine((value) => Boolean(value.html) || Boolean(value.url), {
    message: "Provide either `html` or `url`",
  });

export type MakePdfInput = z.infer<typeof makePdfInput>;

/** A single MCP tool definition. */
export interface McpTool<TInput = unknown, TOutput = unknown> {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  /** Validates the arguments and executes the operation against the SDK client. */
  readonly handler: (input: unknown) => Promise<TOutput>;
}

/** Build the MCP tool manifest bound to one SDK client. */
export function createTools(client: EasyPdfServerClient): readonly McpTool[] {
  return [
    {
      name: "make_pdf",
      description:
        "Generate a PDF from HTML or a URL. Pass the easypdfserver.com API key and either `html` or `url`.",
      method: "POST",
      path: "/make-pdf",
      operationId: "makePdf",
      inputSchema: makePdfInput,
      handler: async (input: unknown): Promise<PdfResult> => client.makePdf(makePdfInput.parse(input)),
    },
  ];
}

/** Default tool manifest using a client configured from the environment. */
export const MCP_TOOLS: readonly McpTool[] = createTools(new EasyPdfServerClient());

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to a client built from the given options. */
export function createMcpServer(options: ClientOptions = {}): McpServer {
  const tools = createTools(new EasyPdfServerClient(options));
  return {
    tools,
    callTool: async (name: string, args: unknown): Promise<unknown> => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`Unknown MCP tool: ${name}`);
      }
      return tool.handler(args);
    },
  };
}
