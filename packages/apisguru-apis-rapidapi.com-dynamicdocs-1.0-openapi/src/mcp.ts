import { z } from "zod";
import { DynamicDocsClient, type ClientOptions, type CompileDocumentResult } from "./client.js";

export const CompileInput = z
  .object({
    templateToken: z
      .string()
      .min(1)
      .describe("Template token shown in the template settings after the template is published."),
    data: z
      .record(z.unknown())
      .optional()
      .describe("Dynamic JSON data injected into the LaTeX template placeholders."),
    contentType: z
      .string()
      .min(1)
      .optional()
      .describe('Request content type header. Defaults to "application/json".'),
    docUrlExpiresIn: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe("Seconds the generated document download URL stays available."),
    latexCompiler: z
      .enum(["pdflatex", "lualatex"])
      .optional()
      .describe("LaTeX compiler used to build the PDF."),
    latexRuns: z
      .number()
      .int()
      .min(1)
      .max(3)
      .optional()
      .describe("Number of LaTeX compilation passes (1, 2 or 3)."),
    mainFileName: z
      .string()
      .min(1)
      .optional()
      .describe("Main LaTeX file to compile, for example inputFile.tex."),
    docFileName: z
      .string()
      .min(1)
      .optional()
      .describe("Output document file name without extension."),
  })
  .strict();

export type CompileInput = z.infer<typeof CompileInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CompileDocumentResult>;
}

export function createCompileTool(options: ClientOptions = {}): McpTool<CompileInput> {
  return {
    name: "compile_document",
    description:
      "Compile a PDF document from a published DynamicDocs LaTeX template by posting dynamic JSON data.",
    method: "POST",
    path: "/templates/{template-token}/compile",
    operationId: "compile",
    inputSchema: CompileInput,
    handler: async (input: CompileInput): Promise<CompileDocumentResult> => {
      const parsed = CompileInput.parse(input);
      const client = new DynamicDocsClient(options);
      return client.compile({
        templateToken: parsed.templateToken,
        data: parsed.data,
        contentType: parsed.contentType,
        docUrlExpiresIn: parsed.docUrlExpiresIn,
        latexCompiler: parsed.latexCompiler,
        latexRuns: parsed.latexRuns,
        mainFileName: parsed.mainFileName,
        docFileName: parsed.docFileName,
      });
    },
  };
}

export const MCP_TOOLS: readonly McpTool<CompileInput>[] = [createCompileTool()];

export function findTool(name: string): McpTool<CompileInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
