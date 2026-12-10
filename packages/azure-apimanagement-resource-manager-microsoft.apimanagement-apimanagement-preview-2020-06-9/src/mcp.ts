import { z } from "zod";
import {
  ApiError,
  ApiManagementClient,
  type ClientOptions,
  type EmailTemplateCollection,
  type EmailTemplateContract,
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

/** Semantic MCP server exposing every operation of the email template API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-9";
const SERVER_VERSION = "2020-06-01-preview";

const LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates";
const ITEM_PATH = `${LIST_PATH}/{templateName}`;

const scopeSchema = z.object({
  subscriptionId: z.string().min(1).describe("Azure subscription id"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
  serviceName: z.string().min(1).describe("API Management service name"),
});

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("API version override, defaults to 2020-06-01-preview");

const templateNameSchema = z
  .string()
  .min(1)
  .describe("Email template identifier, e.g. applicationApprovedNotificationMessage");

const templateSchema = z.object({
  subject: z.string().describe("Subject line of the email template"),
  title: z.string().optional().describe("Title of the email template"),
  description: z.string().optional().describe("Description of the email template"),
  body: z.string().optional().describe("HTML body of the email template"),
  parameters: z
    .array(
      z.object({
        name: z.string().optional().describe("Parameter name"),
        title: z.string().optional().describe("Parameter title"),
        description: z.string().optional().describe("Parameter description"),
      })
    )
    .optional()
    .describe("Parameters accepted by the template body"),
});

const templateBodySchema = z.object({ properties: templateSchema }).describe("Email template update payload");

const listSchema = scopeSchema
  .extend({
    filter: z.string().optional().describe("OData filter on template name"),
    top: z.number().int().positive().optional().describe("Maximum number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const itemSchema = scopeSchema
  .extend({ templateName: templateNameSchema, apiVersion: apiVersionSchema })
  .strict();

const putSchema = scopeSchema
  .extend({
    templateName: templateNameSchema,
    ifMatch: z.string().optional().describe("ETag for an optional conditional request"),
    apiVersion: apiVersionSchema,
    body: templateBodySchema,
  })
  .strict();

const patchSchema = scopeSchema
  .extend({
    templateName: templateNameSchema,
    ifMatch: z.string().min(1).describe("ETag of the current template entity"),
    apiVersion: apiVersionSchema,
    body: templateBodySchema,
  })
  .strict();

const deleteSchema = scopeSchema
  .extend({
    templateName: templateNameSchema,
    ifMatch: z.string().min(1).describe("ETag of the current template entity"),
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ApiManagementClient): readonly McpTool[] {
  return [
    {
      name: "email_template_list_by_service",
      description: "List every email template of an API Management service, optionally filtered and paged.",
      method: "GET",
      path: LIST_PATH,
      operationId: "EmailTemplate_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<EmailTemplateCollection> => client.listTemplates(parsed)),
    },
    {
      name: "email_template_get_entity_tag",
      description: "Read the ETag entity state version of one email template.",
      method: "HEAD",
      path: ITEM_PATH,
      operationId: "EmailTemplate_GetEntityTag",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<string> => {
          const etag = await client.getTemplateEntityTag(parsed);
          return etag ?? "no-etag";
        }),
    },
    {
      name: "email_template_get",
      description: "Read the details of one email template by its identifier.",
      method: "GET",
      path: ITEM_PATH,
      operationId: "EmailTemplate_Get",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<EmailTemplateContract> => client.getTemplate(parsed)),
    },
    {
      name: "email_template_create_or_update",
      description: "Create or update an email template of an API Management service.",
      method: "PUT",
      path: ITEM_PATH,
      operationId: "EmailTemplate_CreateOrUpdate",
      inputSchema: putSchema,
      handler: (input) =>
        run(putSchema, input, async (parsed): Promise<EmailTemplateContract> =>
          client.createOrUpdateTemplate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            templateName: parsed.templateName,
            apiVersion: parsed.apiVersion,
            ifMatch: parsed.ifMatch,
            body: parsed.body,
          })
        ),
    },
    {
      name: "email_template_update",
      description: "Update an existing email template with a conditional If-Match request.",
      method: "PATCH",
      path: ITEM_PATH,
      operationId: "EmailTemplate_Update",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, async (parsed): Promise<EmailTemplateContract> =>
          client.updateTemplate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            templateName: parsed.templateName,
            apiVersion: parsed.apiVersion,
            ifMatch: parsed.ifMatch,
            body: parsed.body,
          })
        ),
    },
    {
      name: "email_template_delete",
      description: "Reset an email template to the default template of the API Management service.",
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "EmailTemplate_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<void> => {
          await client.deleteTemplate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            templateName: parsed.templateName,
            apiVersion: parsed.apiVersion,
            ifMatch: parsed.ifMatch,
          });
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ApiManagementClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ApiManagementClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ApiManagementClient());

export type { ClientOptions };
