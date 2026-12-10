import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

/** Semantic MCP server exposing every operation of the Email Templates API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-7";
const SERVER_VERSION = "0.0.1";
const TEMPLATES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates";
const TEMPLATE_PATH = `${TEMPLATES_PATH}/{templateName}`;

/** Email Template Name Identifiers recognised by the service. */
export const TEMPLATE_NAMES = [
  "applicationApprovedNotificationMessage",
  "accountClosedDeveloper",
  "quotaLimitApproachingDeveloperNotificationMessage",
  "newDeveloperNotificationMessage",
  "emailChangeIdentityDefault",
  "inviteUserNotificationMessage",
  "newCommentNotificationMessage",
  "confirmSignUpIdentityDefault",
  "newIssueNotificationMessage",
  "purchaseDeveloperNotificationMessage",
  "passwordResetIdentityDefault",
  "passwordResetByAdminNotificationMessage",
  "rejectDeveloperNotificationMessage",
  "requestDeveloperNotificationMessage",
] as const;

const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request, e.g. 2019-12-01-preview");

const scopeShape = {
  resourceGroupName: z.string().min(1).describe("The name of the resource group, e.g. rg1"),
  serviceName: z
    .string()
    .min(1)
    .max(50)
    .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
    .describe("The name of the API Management service, e.g. apimService1"),
  apiVersion,
};

const templateName = z
  .string()
  .min(1)
  .max(80)
  .describe(`Email Template Name Identifier, one of: ${TEMPLATE_NAMES.join(", ")}`);

const templateParameter = z
  .object({
    name: z.string().min(1).max(256).optional().describe("Template parameter name"),
    title: z.string().min(1).max(4096).optional().describe("Template parameter title"),
    description: z
      .string()
      .min(1)
      .max(256)
      .optional()
      .describe("Template parameter description"),
  })
  .strict();

const updateProperties = z
  .object({
    subject: z.string().min(1).max(1000).optional().describe("Subject of the Template"),
    body: z.string().min(1).optional().describe("Email Template Body as a valid XDocument"),
    title: z.string().min(1).optional().describe("Title of the Template"),
    description: z.string().min(1).optional().describe("Description of the Email Template"),
    parameters: z.array(templateParameter).optional().describe("Email Template Parameter values"),
  })
  .strict();

const updateBody = z
  .object({ properties: updateProperties.optional() })
  .strict()
  .describe("Email Template update parameters");

const listByServiceSchema = z
  .object({
    ...scopeShape,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe(
        "OData filter over name supporting ge, le, eq, ne, gt, lt and substringof, contains, startswith, endswith"
      ),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
  })
  .strict();

const getSchema = z.object({ ...scopeShape, templateName }).strict();

const getEntityTagSchema = z.object({ ...scopeShape, templateName }).strict();

const updateSchema = z
  .object({
    ...scopeShape,
    templateName,
    ifMatch: z
      .string()
      .min(1)
      .describe("ETag of the entity, or * for an unconditional update"),
    body: updateBody,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...scopeShape,
    templateName,
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("ETag of the entity, required when updating an existing template"),
    body: updateBody,
  })
  .strict();

const deleteSchema = z
  .object({
    ...scopeShape,
    templateName,
    ifMatch: z
      .string()
      .min(1)
      .describe("ETag of the entity, or * for an unconditional update"),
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
      description:
        "Lists a collection of email template properties defined within an Azure API Management service instance (GET .../templates).",
      method: "GET",
      path: TEMPLATES_PATH,
      operationId: "EmailTemplate_ListByService",
      inputSchema: listByServiceSchema,
      handler: (input) =>
        run(
          listByServiceSchema,
          input,
          async (parsed): Promise<EmailTemplateCollection> =>
            client.emailTemplateListByService({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "email_template_delete",
      description:
        "Resets the email template to the default template provided by the API Management service instance (DELETE .../templates/{templateName}).",
      method: "DELETE",
      path: TEMPLATE_PATH,
      operationId: "EmailTemplate_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<{ status: number }> => ({
          status: await client.emailTemplateDelete({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            templateName: parsed.templateName,
            ifMatch: parsed.ifMatch,
            apiVersion: parsed.apiVersion,
          }),
        })),
    },
    {
      name: "email_template_get",
      description:
        "Gets the details of the email template specified by its identifier (GET .../templates/{templateName}).",
      method: "GET",
      path: TEMPLATE_PATH,
      operationId: "EmailTemplate_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(
          getSchema,
          input,
          async (parsed): Promise<EmailTemplateContract> =>
            client.emailTemplateGet({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              templateName: parsed.templateName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "email_template_get_entity_tag",
      description:
        "Gets the entity state (ETag) version of the email template specified by its identifier (HEAD .../templates/{templateName}).",
      method: "HEAD",
      path: TEMPLATE_PATH,
      operationId: "EmailTemplate_GetEntityTag",
      inputSchema: getEntityTagSchema,
      handler: (input) =>
        run(
          getEntityTagSchema,
          input,
          async (parsed): Promise<{ etag: string | null }> => ({
            etag:
              (await client.emailTemplateGetEntityTag({
                resourceGroupName: parsed.resourceGroupName,
                serviceName: parsed.serviceName,
                templateName: parsed.templateName,
                apiVersion: parsed.apiVersion,
              })) ?? null,
          })
        ),
    },
    {
      name: "email_template_update",
      description: "Updates the specific email template (PATCH .../templates/{templateName}).",
      method: "PATCH",
      path: TEMPLATE_PATH,
      operationId: "EmailTemplate_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<{ status: number }> => ({
          status: await client.emailTemplateUpdate({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            templateName: parsed.templateName,
            ifMatch: parsed.ifMatch,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          }),
        })),
    },
    {
      name: "email_template_create_or_update",
      description:
        "Updates an email template, creating it when it does not exist (PUT .../templates/{templateName}).",
      method: "PUT",
      path: TEMPLATE_PATH,
      operationId: "EmailTemplate_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<EmailTemplateContract> =>
            client.emailTemplateCreateOrUpdate({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              templateName: parsed.templateName,
              ifMatch: parsed.ifMatch,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
