/**
 * Semantic MCP server for the perfectpdf API.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { PerfectPdfClient, type ClientOptions } from "./client.js";

/** Request body of `POST /perfectpdf/api` (`perfectpdf_api_body`). */
export const perfectPdfApiBodyInput = z
  .object({
    api_key: z.string().min(1).describe("api key issued by scideas for the perfectpdf service."),
    html: z
      .string()
      .min(1)
      .describe("html/css markup to render, for example a full document with head and body."),
  })
  .strict();

/** Tool input for `POST /perfectpdf/api`; `api_key` falls back to the client key. */
export const convertHtmlToPdfInput = z
  .object({
    html: z
      .string()
      .min(1)
      .describe("html/css markup to render as a PDF document with headless Google Chrome."),
    api_key: z
      .string()
      .min(1)
      .optional()
      .describe("api key override; defaults to the key configured on the MCP server."),
  })
  .strict();

export type PerfectPdfApiBodyInput = z.infer<typeof perfectPdfApiBodyInput>;
export type ConvertHtmlToPdfInput = z.infer<typeof convertHtmlToPdfInput>;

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
export function createTools(client: PerfectPdfClient): readonly McpTool[] {
  return [
    {
      name: "convert_html_to_pdf",
      description:
        "Convert html/css markup into a PDF document with headless Google Chrome. Returns the PDF document or the service error message.",
      method: "POST",
      path: "/perfectpdf/api",
      operationId: "post_perfectpdf_api",
      inputSchema: convertHtmlToPdfInput,
      handler: async (input: unknown): Promise<string> =>
        client.convertToPdf(convertHtmlToPdfInput.parse(input)),
    },
  ];
}

/** Default tool manifest using a client configured from the environment. */
export const MCP_TOOLS: readonly McpTool[] = createTools(new PerfectPdfClient());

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
  const tools = createTools(new PerfectPdfClient(options));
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
