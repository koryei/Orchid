/**
 * Semantic MCP (Model Context Protocol) server surface for the logoraisr.com API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link LogoRaisrClient}.
 */
import { z } from "zod";
import { LogoRaisrClient } from "./client";

/** A single MCP tool exposing one logoraisr operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: LogoRaisrClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: LogoRaisrClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: LogoRaisrClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const fileId = z.string().min(1).max(128).describe("Identifier of an uploaded file");
const resultFileId = z.string().min(1).max(128).describe("Identifier of a processed result file");
const projectNumber = z
  .union([z.string().min(1).max(64), z.number().int()])
  .describe("Number of the project");
const reportNumber = z
  .union([z.string().min(1).max(64), z.number().int()])
  .describe("Number of the report");

const queryParams = z
  .record(z.union([z.string(), z.number(), z.boolean()]))
  .optional()
  .describe("Optional query string parameters forwarded verbatim");

const processSchema = z
  .object({
    processing_algorithm: z
      .string()
      .min(1)
      .describe('Verarbeitungs-Algorithmus: "logo-to-vector", "logo-super-resolution", "logo-segmentation" oder "image-processing"'),
    crop: z.string().min(1).max(255).optional().describe('Crop: "200x300", "200,300,150,300" oder "faces"'),
    resize: z.string().min(1).max(255).optional().describe('Target size, e.g. "200x300"'),
    rotate: z.number().int().min(0).max(360).optional().describe("Rotation in degrees around the center"),
    flip: z.boolean().optional().describe("Flip the image around the horizontal axis"),
    mirror: z.boolean().optional().describe("Mirror the image around the vertical axis"),
  })
  .strict();

const projectRequestSchema = z
  .object({
    file_id: fileId,
    project_title: z.string().min(1).describe("Name of the project with which it is saved"),
    process: processSchema.optional(),
  })
  .strict();

const reportRequestSchema = z
  .object({
    file_id: fileId,
    process: z.string().min(1).describe('Process which should be applied, e.g. "color-classification"'),
  })
  .strict();

const uploadSchema = z
  .object({
    file: z.union([z.string().min(1), z.instanceof(Blob)]).describe("File content as text or a Blob (JPEG/PNG)"),
    filename: z.string().min(1).max(255).optional().describe("Filename of the multipart part"),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "get_preview",
    description: "Returns the URL where the preview image of an uploaded file can be downloaded from.",
    method: "GET",
    path: "/previews/{file_id}/",
    inputSchema: z.object({ file_id: fileId }).strict(),
    handler: (input, client) => client.getPreview(input.file_id),
  }),
  defineTool({
    name: "list_processes",
    description: "Lists all processes available on logoraisr.",
    method: "GET",
    path: "/processes/",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.listProcesses(),
  }),
  defineTool({
    name: "list_projects",
    description: "Lists the projects of the authenticated user.",
    method: "GET",
    path: "/projects/",
    inputSchema: z.object({ query: queryParams }).strict(),
    handler: (input, client) => client.listProjects(input.query),
  }),
  defineTool({
    name: "create_project",
    description: "Creates a new project applying a process to an uploaded file.",
    method: "POST",
    path: "/projects/",
    inputSchema: z.object({ body: projectRequestSchema }).strict(),
    handler: (input, client) => client.createProject(input.body),
  }),
  defineTool({
    name: "get_project",
    description: "Returns the details of a specific project.",
    method: "GET",
    path: "/projects/{project_number}/",
    inputSchema: z.object({ project_number: projectNumber }).strict(),
    handler: (input, client) => client.getProject(input.project_number),
  }),
  defineTool({
    name: "list_reports",
    description: "Lists the reports of the authenticated user.",
    method: "GET",
    path: "/reports/",
    inputSchema: z.object({ query: queryParams }).strict(),
    handler: (input, client) => client.listReports(input.query),
  }),
  defineTool({
    name: "create_report",
    description: "Creates a new report for a file using a given process.",
    method: "POST",
    path: "/reports/",
    inputSchema: z.object({ body: reportRequestSchema }).strict(),
    handler: (input, client) => client.createReport(input.body),
  }),
  defineTool({
    name: "get_report",
    description: "Returns the details of a specific report.",
    method: "GET",
    path: "/reports/{report_number}/",
    inputSchema: z.object({ report_number: reportNumber }).strict(),
    handler: (input, client) => client.getReport(input.report_number),
  }),
  defineTool({
    name: "get_result",
    description: "Returns the URL where the result of an image processing job can be downloaded from.",
    method: "GET",
    path: "/results/{result_file_id}/",
    inputSchema: z.object({ result_file_id: resultFileId }).strict(),
    handler: (input, client) => client.getResult(input.result_file_id),
  }),
  defineTool({
    name: "upload_file",
    description: "Uploads a new image (JPEG or PNG) and returns its file_id.",
    method: "POST",
    path: "/uploads/",
    inputSchema: uploadSchema,
    handler: (input, client) => client.uploadFile({ file: input.file, filename: input.filename }),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: LogoRaisrClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
