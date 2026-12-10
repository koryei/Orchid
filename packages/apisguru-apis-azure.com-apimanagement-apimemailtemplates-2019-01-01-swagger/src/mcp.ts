import { z } from "zod";
import {
  ApiError,
  EMAIL_TEMPLATE_NAMES,
  OrchidClient,
  SDK_ENDPOINTS,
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

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimemailtemplates-2019-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_ID = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");
const RESOURCE_GROUP_NAME = z.string().min(1).describe("The name of the resource group.");
const SERVICE_NAME = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service.");
const TEMPLATE_NAME = z.enum(EMAIL_TEMPLATE_NAMES).describe("Email Template Name Identifier.");
const API_VERSION = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request.");
const IF_MATCH = z
  .string()
  .min(1)
  .describe(
    "ETag of the Entity. ETag should match the current entity state from the header response of the GET request or it should be * for unconditional update."
  );

const parameterSchema = z.object({
  name: z.string().min(1).max(256).describe("Template parameter name."),
  title: z.string().min(1).max(4096).optional().describe("Template parameter title."),
  description: z.string().min(1).max(256).optional().describe("Template parameter description."),
});

const updatePropertiesSchema = z.object({
  subject: z.string().min(1).max(1000).describe("Subject of the Template."),
  body: z.string().min(1).describe("Email Template Body. This should be a valid XDocument."),
  title: z.string().optional().describe("Title of the Template."),
  description: z.string().optional().describe("Description of the Email Template."),
  parameters: z.array(parameterSchema).optional().describe("Email Template Parameter values."),
});

const updateParametersSchema = z.object({
  properties: updatePropertiesSchema.describe("Email Template Update Contract properties."),
});

const serviceFields = {
  subscriptionId: SUBSCRIPTION_ID,
  resourceGroupName: RESOURCE_GROUP_NAME,
  serviceName: SERVICE_NAME,
  apiVersion: API_VERSION,
};

const templateFields = {
  ...serviceFields,
  templateName: TEMPLATE_NAME,
};

const listSchema = z
  .object({
    ...serviceFields,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter on name with operators ge, le, eq, ne, gt, lt and functions substringof, contains, startswith, endswith."),
    top: z.number().int().min(1).optional().describe("Number of records to return."),
    skip: z.number().int().min(0).optional().describe("Number of records to skip."),
  })
  .strict();

const deleteSchema = z
  .object({
    ...templateFields,
    ifMatch: IF_MATCH,
  })
  .strict();

const getSchema = z.object({ ...templateFields }).strict();

const getEntityTagSchema = z.object({ ...templateFields }).strict();

const updateSchema = z
  .object({
    ...templateFields,
    ifMatch: IF_MATCH,
    parameters: updateParametersSchema.describe("Update parameters."),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...templateFields,
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe(
        "ETag of the Entity. Not required when creating an entity, but required when updating an entity."
      ),
    parameters: updateParametersSchema.describe("Email Template update parameters."),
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

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "email_template_list_by_service",
      description:
        "Lists a collection of email template properties defined within an Azure API Management service instance, with OData filtering and paging.",
      ...endpoint("EmailTemplate_ListByService"),
      operationId: "EmailTemplate_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<EmailTemplateCollection> =>
          client.listEmailTemplates(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "email_template_delete",
      description:
        "Resets an email template to the default template provided by the API Management service instance.",
      ...endpoint("EmailTemplate_Delete"),
      operationId: "EmailTemplate_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) => {
          await client.deleteEmailTemplate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              templateName: parsed.templateName,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { deleted: true, templateName: parsed.templateName };
        }),
    },
    {
      name: "email_template_get",
      description: "Gets the details of the email template specified by its identifier.",
      ...endpoint("EmailTemplate_Get"),
      operationId: "EmailTemplate_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) => {
          const res = await client.getEmailTemplate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              templateName: parsed.templateName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { etag: res.etag, value: res.data };
        }),
    },
    {
      name: "email_template_get_entity_tag",
      description: "Gets the entity state (ETag) version of the email template specified by its identifier.",
      ...endpoint("EmailTemplate_GetEntityTag"),
      operationId: "EmailTemplate_GetEntityTag",
      inputSchema: getEntityTagSchema,
      handler: (input) =>
        run(getEntityTagSchema, input, async (parsed) => {
          const tag = await client.getEmailTemplateEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              templateName: parsed.templateName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return tag;
        }),
    },
    {
      name: "email_template_update",
      description: "Updates the specific email template.",
      ...endpoint("EmailTemplate_Update"),
      operationId: "EmailTemplate_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) => {
          await client.updateEmailTemplate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              templateName: parsed.templateName,
              ifMatch: parsed.ifMatch,
              parameters: parsed.parameters,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { updated: true, templateName: parsed.templateName };
        }),
    },
    {
      name: "email_template_create_or_update",
      description: "Updates an email template, creating it when it does not exist yet.",
      ...endpoint("EmailTemplate_CreateOrUpdate"),
      operationId: "EmailTemplate_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<EmailTemplateContract | undefined> =>
          client.createOrUpdateEmailTemplate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              templateName: parsed.templateName,
              ifMatch: parsed.ifMatch,
              parameters: parsed.parameters,
            },
            { apiVersion: parsed.apiVersion }
          )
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

export type { ClientOptions, EmailTemplateCollection, EmailTemplateContract };
