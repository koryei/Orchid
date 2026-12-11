import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EmailTemplateCollection,
  type EmailTemplateContract,
  type EntityTagResult,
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

/** Semantic MCP server exposing every operation of the Email Template API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-16";
const SERVER_VERSION = "0.0.1";

const TEMPLATES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates";
const TEMPLATE_PATH = `${TEMPLATES_PATH}/{templateName}`;

const scopeShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Azure resource group name"),
  serviceName: z.string().min(1).describe("API Management service instance name"),
} as const;

const templateNameShape = {
  templateName: z.string().min(1).describe("Email template name, e.g. welcome or newIssueNotificationMessage"),
} as const;

const templateParameterSchema = z
  .object({
    name: z.string().min(1).describe("Placeholder name"),
    title: z.string().optional().describe("Placeholder title"),
    description: z.string().optional().describe("Placeholder description"),
  })
  .strict();

const templatePropertiesSchema = z
  .object({
    subject: z.string().optional().describe("Email subject line template"),
    title: z.string().optional().describe("Email template title"),
    description: z.string().optional().describe("Email template description"),
    body: z.string().optional().describe("Email body template (HTML)"),
    parameters: z.array(templateParameterSchema).optional().describe("Placeholders available in the template"),
  })
  .strict();

const updateParametersSchema = z
  .object({
    properties: templatePropertiesSchema.optional().describe("Email template properties to write"),
  })
  .strict();

const listSchema = z
  .object({
    ...scopeShape,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter, e.g. name eq 'welcome' or startswith(name,'api')"),
    top: z.number().int().positive().max(500).optional().describe("Maximum number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
  })
  .strict();

const targetSchema = z.object({ ...scopeShape, ...templateNameShape }).strict();

const createSchema = z
  .object({
    ...scopeShape,
    ...templateNameShape,
    body: updateParametersSchema.describe("Email template update parameters"),
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("Optional ETag for optimistic concurrency (If-Match)"),
  })
  .strict();

const updateSchema = z
  .object({
    ...scopeShape,
    ...templateNameShape,
    body: updateParametersSchema.describe("Email template update parameters"),
    ifMatch: z.string().min(1).describe("ETag of the current entity (If-Match, required)"),
  })
  .strict();

const deleteSchema = z
  .object({
    ...scopeShape,
    ...templateNameShape,
    ifMatch: z.string().min(1).describe("ETag of the current entity (If-Match, required)"),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "email_template_list_by_service",
      description: "List every email template of an API Management service instance (GET /templates).",
      method: "GET",
      path: TEMPLATES_PATH,
      operationId: "EmailTemplate_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<EmailTemplateCollection> =>
          client.listEmailTemplates({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "email_template_get_entity_tag",
      description: "Read the entity tag (ETag) of one email template (HEAD /templates/{templateName}).",
      method: "HEAD",
      path: TEMPLATE_PATH,
      operationId: "EmailTemplate_GetEntityTag",
      inputSchema: targetSchema,
      handler: (input) =>
        run(targetSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.getEmailTemplateEntityTag(parsed)
        ),
    },
    {
      name: "email_template_get",
      description: "Read one email template by name (GET /templates/{templateName}).",
      method: "GET",
      path: TEMPLATE_PATH,
      operationId: "EmailTemplate_Get",
      inputSchema: targetSchema,
      handler: (input) =>
        run(targetSchema, input, async (parsed): Promise<EmailTemplateContract> =>
          client.getEmailTemplate(parsed)
        ),
    },
    {
      name: "email_template_create_or_update",
      description: "Create or replace an email template (PUT /templates/{templateName}).",
      method: "PUT",
      path: TEMPLATE_PATH,
      operationId: "EmailTemplate_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<EmailTemplateContract> =>
          client.createOrUpdateEmailTemplate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            templateName: parsed.templateName,
            body: parsed.body,
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "email_template_update",
      description: "Partially update an email template (PATCH /templates/{templateName}).",
      method: "PATCH",
      path: TEMPLATE_PATH,
      operationId: "EmailTemplate_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<EmailTemplateContract> =>
          client.updateEmailTemplate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            templateName: parsed.templateName,
            body: parsed.body,
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "email_template_delete",
      description: "Reset an email template to the service default (DELETE /templates/{templateName}).",
      method: "DELETE",
      path: TEMPLATE_PATH,
      operationId: "EmailTemplate_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.deleteEmailTemplate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            templateName: parsed.templateName,
            ifMatch: parsed.ifMatch,
          });
          return { deleted: true };
        }),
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

export type { ClientOptions };
