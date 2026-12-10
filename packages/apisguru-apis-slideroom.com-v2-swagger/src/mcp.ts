import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AttributeMap,
  type ExportResultV2,
  type RequestApplicationExportResultV2,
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

/** Semantic MCP server exposing every operation of the SlideRoom API V2. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-slideroom.com-v2-swagger";
const SERVER_VERSION = "0.0.1";

const attributeMapSchema = z
  .record(z.string(), z.string())
  .describe("Name/value pairs of the attributes, e.g. {\"name1\":\"Value1\"}");

const poolSchema = z.enum(["Standard", "CommonAppSDS"]).describe("Applicant attribute pool");

const applicationIdSchema = z.string().min(1).describe("The ID of the application");

const exportQueryShape = {
  format: z.enum(["csv", "tsv", "txt", "tab", "xlsx", "pdf", "zip", "json"]).optional(),
  roundType: z.enum(["Assigned", "Current", "Named", "All"]).optional(),
  roundName: z.string().optional(),
  "tab.export": z.string().optional(),
  "pdf.includeForms": z.boolean().optional(),
  "pdf.includeReferences": z.boolean().optional(),
  "pdf.includeMedia": z.boolean().optional(),
  "pdf.includeApplicantAttachments": z.boolean().optional(),
  "pdf.includeOrganizationAttachments": z.boolean().optional(),
  "pdf.includeRatings": z.boolean().optional(),
  "pdf.includeFullPageMedia": z.boolean().optional(),
  "pdf.includeHighlights": z.boolean().optional(),
  "pdf.includeComments": z.boolean().optional(),
  "pdf.includeCommonApp": z.boolean().optional(),
  "zip.originalMedia": z.boolean().optional(),
  "zip.includeForms": z.boolean().optional(),
  "zip.includeReferences": z.boolean().optional(),
  "zip.includeMedia": z.boolean().optional(),
  "zip.includeApplicantAttachments": z.boolean().optional(),
  "zip.includeOrganizationAttachments": z.boolean().optional(),
  "zip.includeRatings": z.boolean().optional(),
  "zip.includeComments": z.boolean().optional(),
  "zip.includeCommonApp": z.boolean().optional(),
  "delivery.account": z.string().optional(),
  "delivery.folder": z.string().optional(),
};

const applicantReadSchema = z
  .object({
    email: z.string().min(1).describe("The email address of the applicant"),
    pool: poolSchema.optional(),
    commonAppYear: z.number().int().optional(),
  })
  .strict();

const applicantDeleteSchema = z
  .object({
    email: z.string().min(1).describe("The email address of the applicant"),
    name: z.string().min(1).describe("The name of the attribute to be deleted"),
    pool: poolSchema.optional(),
    commonAppYear: z.number().int().optional(),
  })
  .strict();

const applicantPostSchema = z
  .object({
    email: z.string().min(1).describe("The email address of the applicant"),
    attributes: attributeMapSchema,
    pool: poolSchema.optional(),
    commonAppYear: z.number().int().optional(),
  })
  .strict();

const emptySchema = z.object({}).strict();

const exportSchema = z
  .object({
    ...exportQueryShape,
    pool: z.enum(["All", "Current", "Archived", "CommonAppSDS"]).optional(),
    status: z.enum(["All", "InProgress", "Submitted"]).optional(),
    searchName: z.string().optional(),
    email: z.string().optional(),
    since: z.number().int().optional(),
  })
  .strict();

const exportByApplicationSchema = z
  .object({
    applicationId: applicationIdSchema,
    ...exportQueryShape,
  })
  .strict();

const applicationIdSchemaOnly = z.object({ applicationId: applicationIdSchema }).strict();

const applicationPostSchema = z
  .object({ applicationId: applicationIdSchema, attributes: attributeMapSchema })
  .strict();

const applicationDeleteSchema = z
  .object({
    applicationId: applicationIdSchema,
    name: z.string().min(1).describe("The name of the attribute to be deleted"),
  })
  .strict();

const exportTokenSchema = z
  .object({ token: z.number().int().describe("The export token returned by a request-export call") })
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "applicant_delete_attributes",
      description: "Deletes a custom attribute for an applicant (DELETE /api/v2/applicant/attributes).",
      method: "DELETE",
      path: "/api/v2/applicant/attributes",
      operationId: "Applicant_DeleteAttributesV2",
      inputSchema: applicantDeleteSchema,
      handler: (input) =>
        run(applicantDeleteSchema, input, async (parsed): Promise<string> =>
          client.deleteApplicantAttributes({
            email: parsed.email,
            name: parsed.name,
            pool: parsed.pool,
            commonAppYear: parsed.commonAppYear,
          })
        ),
    },
    {
      name: "applicant_get_attributes",
      description: "Gets the custom attributes for an applicant (GET /api/v2/applicant/attributes).",
      method: "GET",
      path: "/api/v2/applicant/attributes",
      operationId: "Applicant_GetAttributesV2",
      inputSchema: applicantReadSchema,
      handler: (input) =>
        run(applicantReadSchema, input, async (parsed): Promise<AttributeMap> =>
          client.getApplicantAttributes({
            email: parsed.email,
            pool: parsed.pool,
            commonAppYear: parsed.commonAppYear,
          })
        ),
    },
    {
      name: "applicant_post_attributes",
      description:
        "Updates the custom attributes for an applicant; null values are updated, not deleted (POST /api/v2/applicant/attributes).",
      method: "POST",
      path: "/api/v2/applicant/attributes",
      operationId: "Applicant_PostAttributesV2",
      inputSchema: applicantPostSchema,
      handler: (input) =>
        run(applicantPostSchema, input, async (parsed): Promise<string> =>
          client.postApplicantAttributes(
            { email: parsed.email, pool: parsed.pool, commonAppYear: parsed.commonAppYear },
            parsed.attributes
          )
        ),
    },
    {
      name: "applicant_get_attribute_names",
      description:
        "Gets the custom applicant attributes used by the organization (GET /api/v2/applicant/attributes/names).",
      method: "GET",
      path: "/api/v2/applicant/attributes/names",
      operationId: "Applicant_GetAttributeNamesV2",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<string[]> => client.getApplicantAttributeNames()),
    },
    {
      name: "application_get_attribute_names",
      description:
        "Gets the custom application attributes used by the organization (GET /api/v2/application/attributes/names).",
      method: "GET",
      path: "/api/v2/application/attributes/names",
      operationId: "Application_GetAttributeNamesV2",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<string[]> => client.getApplicationAttributeNames()),
    },
    {
      name: "application_request_export",
      description:
        "Requests generation of application export files (tabular, pdf, zip) (POST /api/v2/application/request-export).",
      method: "POST",
      path: "/api/v2/application/request-export",
      operationId: "Application_RequestExportV2",
      inputSchema: exportSchema,
      handler: (input) =>
        run(exportSchema, input, async (parsed): Promise<RequestApplicationExportResultV2> =>
          client.requestApplicationExport(parsed)
        ),
    },
    {
      name: "application_delete_attributes",
      description:
        "Deletes a custom attribute for an application (DELETE /api/v2/application/{applicationId}/attributes).",
      method: "DELETE",
      path: "/api/v2/application/{applicationId}/attributes",
      operationId: "Application_DeleteAttributesV2",
      inputSchema: applicationDeleteSchema,
      handler: (input) =>
        run(applicationDeleteSchema, input, async (parsed): Promise<string> =>
          client.deleteApplicationAttributes(parsed.applicationId, parsed.name)
        ),
    },
    {
      name: "application_get_attributes",
      description:
        "Gets the custom attributes for an application (GET /api/v2/application/{applicationId}/attributes).",
      method: "GET",
      path: "/api/v2/application/{applicationId}/attributes",
      operationId: "Application_GetAttributesV2",
      inputSchema: applicationIdSchemaOnly,
      handler: (input) =>
        run(applicationIdSchemaOnly, input, async (parsed): Promise<AttributeMap> =>
          client.getApplicationAttributes(parsed.applicationId)
        ),
    },
    {
      name: "application_post_attributes",
      description:
        "Updates the custom attributes for an application (POST /api/v2/application/{applicationId}/attributes).",
      method: "POST",
      path: "/api/v2/application/{applicationId}/attributes",
      operationId: "Application_PostAttributesV2",
      inputSchema: applicationPostSchema,
      handler: (input) =>
        run(applicationPostSchema, input, async (parsed): Promise<string> =>
          client.postApplicationAttributes(parsed.applicationId, parsed.attributes)
        ),
    },
    {
      name: "application_request_export_by_application_id",
      description:
        "Requests generation of a single application export file (POST /api/v2/application/{applicationId}/request-export).",
      method: "POST",
      path: "/api/v2/application/{applicationId}/request-export",
      operationId: "Application_RequestExportByApplicationIdV2",
      inputSchema: exportByApplicationSchema,
      handler: (input) =>
        run(exportByApplicationSchema, input, async (parsed): Promise<RequestApplicationExportResultV2> => {
          const { applicationId, ...query } = parsed;
          return client.requestApplicationExportByApplicationId(applicationId, query);
        }),
    },
    {
      name: "export_get",
      description: "Gets the status/result of a requested export (GET /api/v2/export/{token}).",
      method: "GET",
      path: "/api/v2/export/{token}",
      operationId: "Export_GetV2",
      inputSchema: exportTokenSchema,
      handler: (input) =>
        run(exportTokenSchema, input, async (parsed): Promise<ExportResultV2> => client.getExport(parsed.token)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
