import { z } from "zod";
import {
  ApiError,
  PdfGeneratorClient,
  type BatchMergeItem,
  type ClientOptions,
  type DocumentOptions,
  type DocumentResponse,
  type EditorUrlResponse,
  type MergeData,
  type SuccessResponse,
  type TemplateConfigResponse,
  type TemplateDefinitionInput,
  type TemplateListResponse,
  type WorkspaceResponse,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the PDF Generator API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-pdfgeneratorapi.com-3.1.1-openapi";
const SERVER_VERSION = "0.0.1";

const marginsSchema = z
  .object({
    top: z.number().optional(),
    right: z.number().optional(),
    bottom: z.number().optional(),
    left: z.number().optional(),
  })
  .strict();

const layoutSchema = z
  .object({
    format: z.enum(["A4", "letter", "custom"]).optional(),
    width: z.number().optional(),
    height: z.number().optional(),
    unit: z.enum(["cm", "in"]).optional(),
    orientation: z.enum(["portrait", "landscape"]).optional(),
    rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).optional(),
    margins: marginsSchema.optional(),
    repeatLayout: z
      .object({
        format: z.enum(["A4", "letter", "custom"]).optional(),
        width: z.number().optional(),
        height: z.number().optional(),
      })
      .strict()
      .nullable()
      .optional(),
    emptyLabels: z.number().int().min(0).optional(),
  })
  .strict();

const componentSchema = z
  .object({
    cls: z
      .enum([
        "labelComponent",
        "numberComponent",
        "textComponent",
        "imageComponent",
        "dateComponent",
        "hlineComponent",
        "vlineComponent",
        "tableComponent",
        "compositeComponent",
        "barcodeComponent",
        "qrcodeComponent",
        "chartComponent",
        "rectangleComponent",
        "headerComponent",
        "footerComponent",
        "checkboxComponent",
        "radioComponent",
      ])
      .optional(),
    dataIndex: z.string().optional(),
    height: z.number().optional(),
    id: z.string().optional(),
    left: z.number().optional(),
    top: z.number().optional(),
    value: z.string().optional(),
    width: z.number().optional(),
    zindex: z.number().int().optional(),
  })
  .strict();

const pageSchema = z
  .object({
    components: z.array(componentSchema).optional(),
    height: z.number().optional(),
    margins: z
      .object({ bottom: z.number().optional(), right: z.number().optional() })
      .strict()
      .optional(),
    width: z.number().optional(),
  })
  .strict();

const templateDefinitionSchema = z
  .object({
    name: z.string().min(1),
    isDraft: z.boolean().optional(),
    tags: z.array(z.string()).optional(),
    layout: layoutSchema.optional(),
    pages: z.array(pageSchema).optional(),
  })
  .strict();

const templateIdSchema = z
  .object({ templateId: z.number().int().positive() })
  .strict();

const workspaceIdSchema = z
  .object({ workspaceId: z.string().min(1) })
  .strict();

const documentOptionsShape = {
  name: z.string().min(1).optional().describe("Document name recorded in the response metadata"),
  format: z.enum(["pdf", "html", "zip", "xlsx"]).optional().describe("Document format"),
  output: z
    .enum(["base64", "url", "I"])
    .optional()
    .describe("Response format: base64 payload, public URL, or inline"),
};

const mergeDataSchema: z.ZodType<MergeData> = z.union([z.record(z.unknown()), z.string().min(1)]);

const listTemplatesSchema = z.object({}).strict();

const createTemplateSchema = z.object({ template: templateDefinitionSchema }).strict();

const updateTemplateSchema = z
  .object({ templateId: z.number().int().positive(), template: templateDefinitionSchema })
  .strict();

const copyTemplateSchema = z
  .object({ templateId: z.number().int().positive(), name: z.string().min(1).optional() })
  .strict();

const editorUrlSchema = z
  .object({
    templateId: z.number().int().positive(),
    language: z.enum(["en", "et", "cs", "sk", "ru"]).optional(),
    data: z.record(z.unknown()),
  })
  .strict();

const mergeTemplateSchema = z
  .object({ templateId: z.number().int().positive(), data: mergeDataSchema, ...documentOptionsShape })
  .strict();

const mergeTemplatesSchema = z
  .object({
    templates: z
      .array(
        z
          .object({ template: z.number().int().positive(), data: mergeDataSchema })
          .strict()
      )
      .min(1),
    ...documentOptionsShape,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function documentQuery(input: {
  name?: string;
  format?: "pdf" | "html" | "zip" | "xlsx";
  output?: "base64" | "url" | "I";
}): DocumentOptions {
  return { name: input.name, format: input.format, output: input.output };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: PdfGeneratorClient): readonly McpTool[] {
  return [
    {
      name: "list_templates",
      description: "List every template available to the authenticated workspace (GET /templates).",
      method: "GET",
      path: "/templates",
      operationId: "getTemplates",
      inputSchema: listTemplatesSchema,
      handler: (input) =>
        run(listTemplatesSchema, input, async (): Promise<TemplateListResponse> => client.getTemplates()),
    },
    {
      name: "create_template",
      description:
        "Create a template in the authenticated workspace from a full template configuration (POST /templates).",
      method: "POST",
      path: "/templates",
      operationId: "createTemplate",
      inputSchema: createTemplateSchema,
      handler: (input) =>
        run(createTemplateSchema, input, async (parsed): Promise<TemplateConfigResponse> =>
          client.createTemplate(parsed.template as TemplateDefinitionInput)
        ),
    },
    {
      name: "merge_templates",
      description:
        "Merge several templates with their data and return one base64 document or public URL (POST /templates/output).",
      method: "POST",
      path: "/templates/output",
      operationId: "mergeTemplates",
      inputSchema: mergeTemplatesSchema,
      handler: (input) =>
        run(mergeTemplatesSchema, input, async (parsed): Promise<DocumentResponse> =>
          client.mergeTemplates(parsed.templates as readonly BatchMergeItem[], documentQuery(parsed))
        ),
    },
    {
      name: "delete_template",
      description: "Delete a template from the workspace (DELETE /templates/templateId).",
      method: "DELETE",
      path: "/templates/templateId",
      operationId: "deleteTemplate",
      inputSchema: templateIdSchema,
      handler: (input) =>
        run(templateIdSchema, input, async (parsed): Promise<SuccessResponse> =>
          client.deleteTemplate(parsed.templateId)
        ),
    },
    {
      name: "get_template",
      description: "Read one template configuration by id (GET /templates/templateId).",
      method: "GET",
      path: "/templates/templateId",
      operationId: "getTemplate",
      inputSchema: templateIdSchema,
      handler: (input) =>
        run(templateIdSchema, input, async (parsed): Promise<TemplateConfigResponse> =>
          client.getTemplate(parsed.templateId)
        ),
    },
    {
      name: "update_template",
      description:
        "Replace a template configuration entirely, pages and layout included (PUT /templates/templateId).",
      method: "PUT",
      path: "/templates/templateId",
      operationId: "updateTemplate",
      inputSchema: updateTemplateSchema,
      handler: (input) =>
        run(updateTemplateSchema, input, async (parsed): Promise<TemplateConfigResponse> =>
          client.updateTemplate(parsed.templateId, parsed.template as TemplateDefinitionInput)
        ),
    },
    {
      name: "copy_template",
      description:
        "Copy a template into the authenticated workspace, optionally renaming it (POST /templates/templateId/copy).",
      method: "POST",
      path: "/templates/templateId/copy",
      operationId: "copyTemplate",
      inputSchema: copyTemplateSchema,
      handler: (input) =>
        run(copyTemplateSchema, input, async (parsed): Promise<TemplateConfigResponse> =>
          client.copyTemplate(parsed.templateId, parsed.name)
        ),
    },
    {
      name: "open_editor",
      description:
        "Get a signed editor URL for a template, usable as redirect or iframe source (POST /templates/templateId/editor).",
      method: "POST",
      path: "/templates/templateId/editor",
      operationId: "getEditorUrl",
      inputSchema: editorUrlSchema,
      handler: (input) =>
        run(editorUrlSchema, input, async (parsed): Promise<EditorUrlResponse> =>
          client.getEditorUrl(parsed.templateId, parsed.data, parsed.language)
        ),
    },
    {
      name: "generate_document",
      description:
        "Merge one template with data and return a base64 document or public URL (POST /templates/templateId/output).",
      method: "POST",
      path: "/templates/templateId/output",
      operationId: "mergeTemplate",
      inputSchema: mergeTemplateSchema,
      handler: (input) =>
        run(mergeTemplateSchema, input, async (parsed): Promise<DocumentResponse> =>
          client.mergeTemplate(parsed.templateId, parsed.data, documentQuery(parsed))
        ),
    },
    {
      name: "delete_workspace",
      description: "Delete a workspace by identifier (DELETE /workspaces/workspaceId).",
      method: "DELETE",
      path: "/workspaces/workspaceId",
      operationId: "deleteWorkspace",
      inputSchema: workspaceIdSchema,
      handler: (input) =>
        run(workspaceIdSchema, input, async (parsed): Promise<SuccessResponse> =>
          client.deleteWorkspace(parsed.workspaceId)
        ),
    },
    {
      name: "get_workspace",
      description: "Read workspace information by identifier (GET /workspaces/workspaceId).",
      method: "GET",
      path: "/workspaces/workspaceId",
      operationId: "getWorkspace",
      inputSchema: workspaceIdSchema,
      handler: (input) =>
        run(workspaceIdSchema, input, async (parsed): Promise<WorkspaceResponse> =>
          client.getWorkspace(parsed.workspaceId)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PdfGeneratorClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PdfGeneratorClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PdfGeneratorClient());

export type { ClientOptions };
