import { z } from "zod";
import {
  CarboneClient,
  type ApiStatus,
  type ClientOptions,
  type DeleteTemplateSuccess,
  type DownloadResult,
  type RenderSuccess,
  type TemplateUploadSuccess,
} from "./client.js";

const jsonObject = z.record(z.unknown());
const translations = z.record(z.record(z.string()));

export const RenderDocumentInput = z
  .object({
    templateId: z.string().min(1).describe("Unique identifier of the uploaded template."),
    data: jsonObject.describe("Required - JSON data-set merged into the template."),
    complement: z
      .union([jsonObject, z.array(z.unknown())])
      .optional()
      .describe("Optional - extra data accessible in the template with {c.}."),
    convertTo: z
      .string()
      .min(1)
      .optional()
      .describe("Optional - convert the document into another format, for example pdf or xlsx."),
    currencyRates: z.record(z.number()).optional().describe("Optional - currency exchange rates for formatC."),
    currencySource: z.string().min(1).optional().describe("Optional - currency source of the JSON data."),
    currencyTarget: z.string().min(1).optional().describe("Optional - target currency of the generated document."),
    enum: jsonObject.optional().describe("Optional - enumerations consumed by the convEnum formatter."),
    hardRefresh: z.boolean().optional().describe("Optional - refresh the report content after rendering."),
    lang: z.string().min(1).optional().describe("Optional - locale used for translations and number formatting."),
    reportName: z.string().min(1).optional().describe("Optional - static or dynamic report file name."),
    timezone: z.string().min(1).optional().describe("Optional - timezone applied to dates formatted with formatD."),
    translations: translations.optional().describe("Optional - translation table keyed by language."),
    variableStr: z.string().min(1).optional().describe("Optional - predefined aliases, for example {#def = d.id}."),
    carboneVersion: z.number().int().positive().optional().describe("Optional - carbone-version header value."),
  })
  .strict();

export const DownloadRenderInput = z
  .object({
    renderId: z.string().min(1).describe("Unique identifier of the generated document."),
    carboneVersion: z.number().int().positive().optional().describe("Optional - carbone-version header value."),
  })
  .strict();

export const GetStatusInput = z
  .object({
    carboneVersion: z.number().int().positive().optional().describe("Optional - carbone-version header value."),
  })
  .strict();

export const UploadTemplateInput = z
  .object({
    template: z.string().min(1).describe("Base64 encoded template file contents."),
    carboneVersion: z.number().int().positive().optional().describe("Optional - carbone-version header value."),
  })
  .strict();

export const DownloadTemplateInput = z
  .object({
    templateId: z.string().min(1).describe("Unique identifier of the template."),
    carboneVersion: z.number().int().positive().optional().describe("Optional - carbone-version header value."),
  })
  .strict();

export const DeleteTemplateInput = z
  .object({
    templateId: z.string().min(1).describe("Unique identifier of the template to delete."),
    carboneVersion: z.number().int().positive().optional().describe("Optional - carbone-version header value."),
  })
  .strict();

export type RenderDocumentInput = z.infer<typeof RenderDocumentInput>;
export type DownloadRenderInput = z.infer<typeof DownloadRenderInput>;
export type GetStatusInput = z.infer<typeof GetStatusInput>;
export type UploadTemplateInput = z.infer<typeof UploadTemplateInput>;
export type DownloadTemplateInput = z.infer<typeof DownloadTemplateInput>;
export type DeleteTemplateInput = z.infer<typeof DeleteTemplateInput>;

export type ToolResult = RenderSuccess | DownloadResult | ApiStatus | TemplateUploadSuccess | DeleteTemplateSuccess;

export interface McpTool<TInput, TResult extends ToolResult = ToolResult> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TResult>;
}

function renderOptions(input: RenderDocumentInput) {
  return {
    data: input.data,
    complement: input.complement,
    convertTo: input.convertTo,
    currencyRates: input.currencyRates,
    currencySource: input.currencySource,
    currencyTarget: input.currencyTarget,
    "enum": input.enum,
    hardRefresh: input.hardRefresh,
    lang: input.lang,
    reportName: input.reportName,
    timezone: input.timezone,
    translations: input.translations,
    variableStr: input.variableStr,
  };
}

export function createRenderDocumentTool(options: ClientOptions = {}): McpTool<RenderDocumentInput, RenderSuccess> {
  return {
    name: "render_document",
    description:
      "Generate a document from a Carbone template ID and a JSON data-set, optionally converting it to another format.",
    method: "POST",
    path: "/render/{templateId}",
    operationId: "postRender",
    inputSchema: RenderDocumentInput,
    handler: async (input: RenderDocumentInput): Promise<RenderSuccess> => {
      const parsed = RenderDocumentInput.parse(input);
      const client = new CarboneClient(options);
      return client.renderDocument({
        templateId: parsed.templateId,
        options: renderOptions(parsed),
        carboneVersion: parsed.carboneVersion,
      });
    },
  };
}

export function createDownloadRenderTool(options: ClientOptions = {}): McpTool<DownloadRenderInput, DownloadResult> {
  return {
    name: "download_render",
    description: "Retrieve a generated document from a render ID, returning the binary payload and its headers.",
    method: "GET",
    path: "/render/{renderId}",
    operationId: "getRender",
    inputSchema: DownloadRenderInput,
    handler: async (input: DownloadRenderInput): Promise<DownloadResult> => {
      const parsed = DownloadRenderInput.parse(input);
      const client = new CarboneClient(options);
      return client.downloadRender({ renderId: parsed.renderId, carboneVersion: parsed.carboneVersion });
    },
  };
}

export function createGetStatusTool(options: ClientOptions = {}): McpTool<GetStatusInput, ApiStatus> {
  return {
    name: "get_status",
    description: "Fetch the Carbone API status code, message and running version.",
    method: "GET",
    path: "/status",
    operationId: "getStatus",
    inputSchema: GetStatusInput,
    handler: async (input: GetStatusInput): Promise<ApiStatus> => {
      GetStatusInput.parse(input);
      const client = new CarboneClient(options);
      return client.getStatus();
    },
  };
}

export function createUploadTemplateTool(
  options: ClientOptions = {}
): McpTool<UploadTemplateInput, TemplateUploadSuccess> {
  return {
    name: "upload_template",
    description: "Upload a base64 encoded template file and receive the template ID used for rendering.",
    method: "POST",
    path: "/template",
    operationId: "postTemplate",
    inputSchema: UploadTemplateInput,
    handler: async (input: UploadTemplateInput): Promise<TemplateUploadSuccess> => {
      const parsed = UploadTemplateInput.parse(input);
      const client = new CarboneClient(options);
      return client.uploadTemplate({ template: parsed.template, carboneVersion: parsed.carboneVersion });
    },
  };
}

export function createDownloadTemplateTool(
  options: ClientOptions = {}
): McpTool<DownloadTemplateInput, DownloadResult> {
  return {
    name: "download_template",
    description: "Download the raw content of a template from its template ID.",
    method: "GET",
    path: "/template/{templateId}",
    operationId: "getTemplate",
    inputSchema: DownloadTemplateInput,
    handler: async (input: DownloadTemplateInput): Promise<DownloadResult> => {
      const parsed = DownloadTemplateInput.parse(input);
      const client = new CarboneClient(options);
      return client.downloadTemplate({ templateId: parsed.templateId, carboneVersion: parsed.carboneVersion });
    },
  };
}

export function createDeleteTemplateTool(
  options: ClientOptions = {}
): McpTool<DeleteTemplateInput, DeleteTemplateSuccess> {
  return {
    name: "delete_template",
    description: "Delete an uploaded template from its template ID.",
    method: "DELETE",
    path: "/template/{templateId}",
    operationId: "deleteTemplate",
    inputSchema: DeleteTemplateInput,
    handler: async (input: DeleteTemplateInput): Promise<DeleteTemplateSuccess> => {
      const parsed = DeleteTemplateInput.parse(input);
      const client = new CarboneClient(options);
      return client.deleteTemplate({ templateId: parsed.templateId, carboneVersion: parsed.carboneVersion });
    },
  };
}

export const MCP_TOOLS: readonly McpTool<never>[] = [
  createRenderDocumentTool(),
  createDownloadRenderTool(),
  createGetStatusTool(),
  createUploadTemplateTool(),
  createDownloadTemplateTool(),
  createDeleteTemplateTool(),
] as unknown as readonly McpTool<never>[];

export function findTool(name: string): McpTool<never> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
