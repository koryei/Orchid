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

/** Semantic MCP server exposing every operation of the Azure API Management Email Template provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-14";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const TEMPLATES_PATH = `${SERVICE_BASE}/templates`;
const TEMPLATE_PATH = `${TEMPLATES_PATH}/{templateName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const templateNameSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Email Template Name Identifier");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2021-04-01-preview)");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity, sent as the If-Match header");

const templateParameterSchema = z
  .object({
    name: z.string().min(1).describe("Name of the parameter"),
    title: z.string().optional().describe("Title of the parameter"),
    description: z.string().optional().describe("Description of the parameter"),
  })
  .strict()
  .describe("Email Template Parameter contract");

const templateUpdateSchema = z
  .object({
    properties: z
      .object({
        subject: z.string().optional().describe("Subject of the Email Template"),
        body: z.string().optional().describe("Html Encoded Email Template body"),
        title: z.string().optional().describe("Title of the Email Template"),
        description: z.string().optional().describe("Description of the Email Template"),
        parameters: z.array(templateParameterSchema).optional().describe("Email Template Parameter values"),
      })
      .strict()
      .optional()
      .describe("Email Template Update contract properties"),
  })
  .strict()
  .describe("Email Template update parameters");

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    $filter: z
      .string()
      .optional()
      .describe("OData filter on `name` supporting ge, le, eq, ne, gt, lt and substringof, contains, startswith, endswith"),
    $top: z.number().int().min(1).optional().describe("Number of records to return"),
    $skip: z.number().int().min(0).optional().describe("Number of records to skip"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const templateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    templateName: templateNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const upsertSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    templateName: templateNameSchema,
    body: templateUpdateSchema,
    ifMatch: z.string().min(1).optional().describe("Optional ETag sent as the If-Match header"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    templateName: templateNameSchema,
    body: templateUpdateSchema,
    ifMatch: ifMatchSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const deleteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    templateName: templateNameSchema,
    ifMatch: ifMatchSchema,
    apiVersion: apiVersionSchema,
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
      description: "Gets all email templates of the API Management service instance.",
      method: "GET",
      path: TEMPLATES_PATH,
      operationId: "EmailTemplate_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<EmailTemplateCollection> =>
          client.emailTemplateListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              $filter: parsed.$filter,
              $top: parsed.$top,
              $skip: parsed.$skip,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "email_template_get_entity_tag",
      description: "Gets the entity state (Etag) version of the email template specified by its identifier.",
      method: "HEAD",
      path: TEMPLATE_PATH,
      operationId: "EmailTemplate_GetEntityTag",
      inputSchema: templateSchema,
      handler: (input) =>
        run(templateSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.emailTemplateGetEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              templateName: parsed.templateName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "email_template_get",
      description: "Gets the details of the email template specified by its identifier.",
      method: "GET",
      path: TEMPLATE_PATH,
      operationId: "EmailTemplate_Get",
      inputSchema: templateSchema,
      handler: (input) =>
        run(templateSchema, input, async (parsed): Promise<EmailTemplateContract> =>
          client.emailTemplateGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              templateName: parsed.templateName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "email_template_create_or_update",
      description: "Updates an email template.",
      method: "PUT",
      path: TEMPLATE_PATH,
      operationId: "EmailTemplate_CreateOrUpdate",
      inputSchema: upsertSchema,
      handler: (input) =>
        run(upsertSchema, input, async (parsed): Promise<EmailTemplateContract> =>
          client.emailTemplateCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              templateName: parsed.templateName,
              body: parsed.body,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "email_template_update",
      description: "Updates API Management email template.",
      method: "PATCH",
      path: TEMPLATE_PATH,
      operationId: "EmailTemplate_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<EmailTemplateContract> =>
          client.emailTemplateUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              templateName: parsed.templateName,
              body: parsed.body,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "email_template_delete",
      description: "Reset the email template to the default template provided by the API Management service instance.",
      method: "DELETE",
      path: TEMPLATE_PATH,
      operationId: "EmailTemplate_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<{ deleted: true }> => {
          await client.emailTemplateDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              templateName: parsed.templateName,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          );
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
