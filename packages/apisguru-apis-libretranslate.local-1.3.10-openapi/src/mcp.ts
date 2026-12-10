/**
 * Semantic MCP (Model Context Protocol) server surface for the LibreTranslate
 * API (1.3.10).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link LibreTranslateClient}.
 */
import { z } from "zod";
import { LibreTranslateClient } from "./client";

/** A single MCP tool exposing one LibreTranslate operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: LibreTranslateClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  call: (client: LibreTranslateClient, input: z.infer<S>) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function op<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (args: unknown, client: LibreTranslateClient): Promise<unknown> =>
      spec.call(client, spec.inputSchema.parse(args)),
  };
}

// ---- shared input schemas --------------------------------------------------

const languageCode = z
  .string()
  .min(2)
  .max(8)
  .regex(/^[a-z]{2,3}(?:-[A-Za-z]{2,4})?$/, "expected a language code such as 'en' or 'pt-BR'");

const textInput = z
  .union([z.string().min(1), z.array(z.string().min(1)).min(1)])
  .describe("Text (or list of texts) to process");

const detectSchema = z
  .object({ text: z.string().min(1).describe("Text whose language should be detected") })
  .strict();

const translateSchema = z
  .object({
    text: textInput,
    target: languageCode.describe("Target language code"),
    source: languageCode.optional().describe("Source language code; auto-detected when omitted"),
    format: z.enum(["text", "html"]).optional().describe("Input format, defaults to text"),
  })
  .strict();

const translateFileSchema = z
  .object({
    file: z.instanceof(Blob).describe("File contents to translate"),
    fileName: z.string().min(1).optional().describe("File name reported to the server"),
    target: languageCode.describe("Target language code"),
    source: languageCode.optional().describe("Source language code; auto-detected when omitted"),
  })
  .strict();

const suggestSchema = z
  .object({
    q: z.string().min(1).describe("Original text that was translated"),
    suggestion: z.string().min(1).describe("Improved translation proposed by the user"),
    source: languageCode.optional().describe("Source language code"),
    target: languageCode.optional().describe("Target language code"),
  })
  .strict();

const noArgsSchema = z.object({}).strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  op({
    name: "detect_language",
    description: "Detect the language of a single text and return ranked detections with confidence.",
    method: "POST",
    path: "/detect",
    inputSchema: detectSchema,
    call: (c, i) => c.detect(i.text),
  }),
  op({
    name: "translate_text",
    description: "Translate text (or a list of texts) from a source language to a target language.",
    method: "POST",
    path: "/translate",
    inputSchema: translateSchema,
    call: (c, i) =>
      c.translate({
        q: i.text,
        target: i.target,
        ...(i.source === undefined ? {} : { source: i.source }),
        ...(i.format === undefined ? {} : { format: i.format }),
      }),
  }),
  op({
    name: "translate_file",
    description: "Upload a document and translate it, returning a URL to the translated file.",
    method: "POST",
    path: "/translate_file",
    inputSchema: translateFileSchema,
    call: (c, i) =>
      c.translateFile({
        file: i.file,
        target: i.target,
        ...(i.fileName === undefined ? {} : { fileName: i.fileName }),
        ...(i.source === undefined ? {} : { source: i.source }),
      }),
  }),
  op({
    name: "list_languages",
    description: "Retrieve the list of supported languages and their target language codes.",
    method: "GET",
    path: "/languages",
    inputSchema: noArgsSchema,
    call: (c) => c.getLanguages(),
  }),
  op({
    name: "get_frontend_settings",
    description: "Retrieve the frontend specific settings: limits, defaults and supported file formats.",
    method: "GET",
    path: "/frontend/settings",
    inputSchema: noArgsSchema,
    call: (c) => c.getFrontendSettings(),
  }),
  op({
    name: "submit_suggestion",
    description: "Submit a suggestion to improve a translation; reports whether it was accepted.",
    method: "POST",
    path: "/suggest",
    inputSchema: suggestSchema,
    call: (c, i) =>
      c.suggest({
        q: i.q,
        suggestion: i.suggestion,
        ...(i.source === undefined ? {} : { source: i.source }),
        ...(i.target === undefined ? {} : { target: i.target }),
      }),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: LibreTranslateClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
