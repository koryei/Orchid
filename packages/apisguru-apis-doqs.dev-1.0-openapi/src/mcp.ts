import { z } from "zod";
import {
  ApiError,
  DoqsClient,
  type ClientOptions,
  type CreateOrUpdateTemplateRequest,
  type DataPayload,
  type FillTemplateRequest,
  type GeneratePDFPayload,
  type Margin,
  type PreviewModel,
  type TemplateField,
  type UpdateTemplateRequest,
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

/** Semantic MCP server exposing every operation of the doqs.dev API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-doqs.dev-1.0-openapi";
const SERVER_VERSION = "1.0";

/** Identifier of a template or designer template. */
const idSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, "id must be a plain identifier")
  .describe("Template ID");

const idObjectSchema = z.object({ id: idSchema }).strict();

const paginationSchema = z
  .object({
    limit: z
      .number()
      .int()
      .min(1)
      .max(1000)
      .optional()
      .describe("Maximum number of items (default 100)"),
    offset: z.number().int().min(0).optional().describe("Number of items to skip (default 0)"),
  })
  .strict();

const formatSchema = z.enum(["a0", "a1", "a2", "a3", "a4", "a5", "a6"]).describe("Page format");
const orientationSchema = z.enum(["landscape", "portrait"]).describe("Page orientation");
const fontSchema = z.enum(["courier", "helvetica", "times_roman"]).describe("Font family");
const hAlignSchema = z.enum(["L", "C", "R"]).describe("Horizontal alignment");
const vAlignSchema = z.enum(["T", "C", "B"]).describe("Vertical alignment");
const anchorSchema = z.enum(["nw", "n", "ne", "w", "c", "e", "sw", "s"]).describe("Image anchor");

const bboxSchema = z
  .object({
    x: z.number().min(0).describe("X coordinate in points"),
    y: z.number().min(0).describe("Y coordinate in points"),
    width: z.number().min(1).describe("Width in points"),
    height: z.number().min(1).describe("Height in points"),
  })
  .strict();

const marginSchema = z
  .object({
    top: z.number().int().min(0).optional(),
    right: z.number().int().min(0).optional(),
    bottom: z.number().int().min(0).optional(),
    left: z.number().int().min(0).optional(),
  })
  .strict();

const fieldBase = {
  bbox: bboxSchema,
  name: z.string().min(1).describe("Field name used as the data key"),
  page: z.number().int().min(0).describe("Zero-based page index"),
  required: z.boolean().optional().describe("Whether the field must be filled (default true)"),
};

const textFieldSchema = z
  .object({
    ...fieldBase,
    type: z.literal("text"),
    cells: z.boolean().optional(),
    cell_count: z.number().int().min(0).optional(),
    cell_offset: z.number().int().min(0).optional(),
    color: z.string().optional().describe("CSS color, default black"),
    font: fontSchema.optional(),
    font_size: z.number().int().min(1).optional(),
    h_align: hAlignSchema.optional(),
    v_align: vAlignSchema.optional(),
  })
  .strict();

const dateFieldSchema = z
  .object({
    ...fieldBase,
    type: z.literal("date"),
    format: z.string().min(1).describe("Date pattern, for example dd/MM/yyyy"),
    cells: z.boolean().optional(),
    cell_count: z.number().int().min(0).optional(),
    cell_offset: z.number().int().min(0).optional(),
    color: z.string().optional(),
    font: fontSchema.optional(),
    font_size: z.number().int().min(1).optional(),
    h_align: hAlignSchema.optional(),
    v_align: vAlignSchema.optional(),
    locale: z.string().length(5).optional().describe("Locale such as en_US"),
  })
  .strict();

const imageFieldSchema = z
  .object({
    ...fieldBase,
    type: z.literal("image").optional(),
    anchor: anchorSchema.optional(),
  })
  .strict();

const checkBoxFieldSchema = z
  .object({
    ...fieldBase,
    type: z.literal("check"),
    eval: z.union([z.boolean(), z.string().min(1)]).optional(),
  })
  .strict();

const fieldSchema = z.union([dateFieldSchema, textFieldSchema, imageFieldSchema, checkBoxFieldSchema]);

const dataSchema = z.record(z.string(), z.unknown()).describe("Values keyed by field name");

const templateBodySchema = z
  .object({
    components: z.array(z.record(z.string(), z.unknown())).describe("Designer components"),
    name: z.string().describe("Template name"),
    template_html: z.string().describe("Handlebars HTML of the template"),
    css: z.string().describe("Stylesheet applied to the template"),
    format: formatSchema,
    orientation: orientationSchema,
    preview_payload: z.record(z.string(), z.unknown()).describe("Sample data used by the preview"),
    margin: marginSchema.optional(),
    header_html: z.string().optional(),
    footer_html: z.string().optional(),
  })
  .strict();

const previewSchema = z
  .object({
    data: z.record(z.string(), z.unknown()),
    template_html: z.string(),
    css: z.string(),
    header_html: z.string().optional(),
    footer_html: z.string().optional(),
  })
  .strict();

const generateSchema = z
  .object({
    id: idSchema,
    data: dataSchema,
  })
  .strict();

const fillSchema = z
  .object({
    id: idSchema,
    data: dataSchema.optional().describe("Values keyed by field name (default empty object)"),
  })
  .strict();

const updateTemplateSchema = z
  .object({
    id: idSchema,
    fields: z.array(fieldSchema).describe("Complete list of fields of the template"),
    name: z.string().optional(),
  })
  .strict();

const updateDesignerTemplateSchema = z
  .object({
    id: idSchema,
  })
  .extend(templateBodySchema.shape)
  .strict();

const uploadSchema = z
  .object({
    filename: z
      .string()
      .min(1)
      .max(200)
      .regex(/^[A-Za-z0-9._-]+$/, "filename must not contain path separators")
      .describe("Name of the uploaded PDF, for example invoice.pdf"),
    content: z.string().describe("Base64 or plain text content of the PDF"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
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

function toTemplateBody(parsed: z.infer<typeof templateBodySchema>): CreateOrUpdateTemplateRequest {
  const margin: Margin | undefined = parsed.margin;
  return {
    components: parsed.components,
    name: parsed.name,
    template_html: parsed.template_html,
    css: parsed.css,
    format: parsed.format,
    orientation: parsed.orientation,
    preview_payload: parsed.preview_payload,
    ...(margin ? { margin } : {}),
    ...(parsed.header_html !== undefined ? { header_html: parsed.header_html } : {}),
    ...(parsed.footer_html !== undefined ? { footer_html: parsed.footer_html } : {}),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: DoqsClient): readonly McpTool[] {
  return [
    {
      name: "list_designer_templates",
      description:
        "List the designer templates of the workspace with pagination (GET /designer/templates).",
      method: "GET",
      path: "/designer/templates",
      operationId: "list_templates_designer_templates_get",
      inputSchema: paginationSchema,
      handler: (input) =>
        run(paginationSchema, input, async (parsed) => client.listDesignerTemplates(parsed)),
    },
    {
      name: "create_designer_template",
      description:
        "Create a designer template from HTML, CSS, page format and component list (POST /designer/templates).",
      method: "POST",
      path: "/designer/templates",
      operationId: "create_template_designer_templates_post",
      inputSchema: templateBodySchema,
      handler: (input) =>
        run(templateBodySchema, input, async (parsed) =>
          client.createDesignerTemplate(toTemplateBody(parsed))
        ),
    },
    {
      name: "preview_designer_template",
      description:
        "Render the HTML preview of a template without storing it (POST /designer/templates/preview).",
      method: "POST",
      path: "/designer/templates/preview",
      operationId: "preview_designer_templates_preview_post",
      inputSchema: previewSchema,
      handler: (input) =>
        run(previewSchema, input, async (parsed) => {
          const body: PreviewModel = {
            data: parsed.data,
            template_html: parsed.template_html,
            css: parsed.css,
            ...(parsed.header_html !== undefined ? { header_html: parsed.header_html } : {}),
            ...(parsed.footer_html !== undefined ? { footer_html: parsed.footer_html } : {}),
          };
          return client.previewDesignerTemplate(body);
        }),
    },
    {
      name: "delete_designer_template",
      description: "Delete a designer template by ID (DELETE /designer/templates/{id}).",
      method: "DELETE",
      path: "/designer/templates/{id}",
      operationId: "delete_designer_templates__id__delete",
      inputSchema: idObjectSchema,
      handler: (input) =>
        run(idObjectSchema, input, async (parsed) => {
          await client.deleteDesignerTemplate(parsed.id);
          return { deleted: parsed.id };
        }),
    },
    {
      name: "get_designer_template",
      description: "Read one designer template by ID (GET /designer/templates/{id}).",
      method: "GET",
      path: "/designer/templates/{id}",
      operationId: "list_templates_designer_templates__id__get",
      inputSchema: idObjectSchema,
      handler: (input) =>
        run(idObjectSchema, input, async (parsed) => client.getDesignerTemplate(parsed.id)),
    },
    {
      name: "update_designer_template",
      description:
        "Replace the HTML, CSS, format and components of a designer template (PUT /designer/templates/{id}).",
      method: "PUT",
      path: "/designer/templates/{id}",
      operationId: "update_template_designer_templates__id__put",
      inputSchema: updateDesignerTemplateSchema,
      handler: (input) =>
        run(updateDesignerTemplateSchema, input, async (parsed) =>
          client.updateDesignerTemplate(parsed.id, toTemplateBody(parsed))
        ),
    },
    {
      name: "generate_pdf",
      description:
        "Generate a PDF from a designer template and a data payload (POST /designer/templates/{id}/generate).",
      method: "POST",
      path: "/designer/templates/{id}/generate",
      operationId: "generate_pdf_designer_templates__id__generate_post",
      inputSchema: generateSchema,
      handler: (input) =>
        run(generateSchema, input, async (parsed) => {
          const body: GeneratePDFPayload = { data: parsed.data };
          return client.generatePdf(parsed.id, body);
        }),
    },
    {
      name: "list_templates",
      description: "List the uploaded PDF templates with pagination (GET /templates).",
      method: "GET",
      path: "/templates",
      operationId: "list",
      inputSchema: paginationSchema,
      handler: (input) =>
        run(paginationSchema, input, async (parsed) => client.listTemplates(parsed)),
    },
    {
      name: "create_template",
      description:
        "Upload a PDF template as multipart/form-data and let the API detect its fields (POST /templates).",
      method: "POST",
      path: "/templates",
      operationId: "create",
      inputSchema: uploadSchema,
      handler: (input) =>
        run(uploadSchema, input, async (parsed) =>
          client.createTemplate({ filename: parsed.filename, data: parsed.content })
        ),
    },
    {
      name: "delete_template",
      description: "Delete an uploaded template by ID (DELETE /templates/{id}).",
      method: "DELETE",
      path: "/templates/{id}",
      operationId: "delete__templates__id__delete",
      inputSchema: idObjectSchema,
      handler: (input) =>
        run(idObjectSchema, input, async (parsed) => {
          await client.deleteTemplate(parsed.id);
          return { deleted: parsed.id };
        }),
    },
    {
      name: "get_template",
      description: "Read one template with its fields and size (GET /templates/{id}).",
      method: "GET",
      path: "/templates/{id}",
      operationId: "get",
      inputSchema: idObjectSchema,
      handler: (input) =>
        run(idObjectSchema, input, async (parsed) => client.getTemplate(parsed.id)),
    },
    {
      name: "update_template",
      description:
        "Replace the field definitions of a template and optionally rename it (PUT /templates/{id}).",
      method: "PUT",
      path: "/templates/{id}",
      operationId: "update",
      inputSchema: updateTemplateSchema,
      handler: (input) =>
        run(updateTemplateSchema, input, async (parsed) => {
          const body: UpdateTemplateRequest = {
            fields: parsed.fields as readonly TemplateField[],
            ...(parsed.name !== undefined ? { name: parsed.name } : {}),
          };
          return client.updateTemplate(parsed.id, body);
        }),
    },
    {
      name: "get_template_file",
      description: "Read the signed URL of the source PDF of a template (GET /templates/{id}/file).",
      method: "GET",
      path: "/templates/{id}/file",
      operationId: "get_file_templates__id__file_get",
      inputSchema: idObjectSchema,
      handler: (input) =>
        run(idObjectSchema, input, async (parsed) => client.getTemplateFile(parsed.id)),
    },
    {
      name: "fill_template",
      description:
        "Fill a template with a data payload and return the generated PDF (POST /templates/{id}/fill).",
      method: "POST",
      path: "/templates/{id}/fill",
      operationId: "fill",
      inputSchema: fillSchema,
      handler: (input) =>
        run(fillSchema, input, async (parsed) => {
          const data: DataPayload = parsed.data ?? {};
          const body: FillTemplateRequest = { data };
          return client.fillTemplate(parsed.id, body);
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DoqsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DoqsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DoqsClient());

export type { ClientOptions };
