import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  TEMPLATE_NAMES,
  type EmailTemplateUpdateParameters,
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

/** Summary entry returned by {@link McpServer.listTools}. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Email Templates API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimemailtemplate-2017-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service.");
const templateName = z
  .enum(TEMPLATE_NAMES as [string, ...string[]])
  .describe("Email Template Name Identifier.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request.");
const ifMatch = z
  .string()
  .min(1)
  .describe(
    "ETag of the entity. Should match the current entity state from the GET response header or be * for unconditional update."
  );

const parameterProperties = z
  .object({
    description: z.string().min(1).max(256).optional().describe("Template parameter description."),
    name: z.string().min(1).max(256).optional().describe("Template parameter name."),
    title: z.string().min(1).max(4096).optional().describe("Template parameter title."),
  })
  .strict();

const updateProperties = z
  .object({
    body: z.string().min(1).optional().describe("Email Template Body. This should be a valid XDocument."),
    description: z.string().optional().describe("Description of the Email Template."),
    parameters: z.array(parameterProperties).optional().describe("Email Template Parameter values."),
    subject: z.string().min(1).max(1000).optional().describe("Subject of the Template."),
    title: z.string().optional().describe("Title of the Template."),
  })
  .strict();

const updateParameters = z
  .object({ properties: updateProperties.optional() })
  .strict()
  .describe("Email Template update parameters.");

const listByServiceSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    top: z.number().int().min(1).optional().describe("Number of records to return."),
    skip: z.number().int().min(0).optional().describe("Number of records to skip."),
    apiVersion,
  })
  .strict();

const templateUrlSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, templateName, apiVersion })
  .strict();

const deleteSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, templateName, ifMatch, apiVersion })
  .strict();

const updateSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, templateName, apiVersion, body: updateParameters })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    templateName,
    ifMatch: ifMatch.optional(),
    apiVersion,
    body: updateParameters,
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    const output = await execute(parsed.data);
    return textResult(output === undefined ? { status: "ok" } : output);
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

function toUpdateBody(parsed: z.infer<typeof updateParameters>): EmailTemplateUpdateParameters {
  return { properties: parsed.properties };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "email_template_list_by_service",
      description:
        "Lists a collection of email template properties defined within an Azure API Management service instance, with paging.",
      ...endpoint("EmailTemplate_ListByService"),
      operationId: "EmailTemplate_ListByService",
      inputSchema: listByServiceSchema,
      handler: (input) =>
        run(listByServiceSchema, input, async (parsed) =>
          client.listByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              top: parsed.top,
              skip: parsed.skip,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "email_template_get",
      description: "Gets the details of the email template specified by its identifier.",
      ...endpoint("EmailTemplate_Get"),
      operationId: "EmailTemplate_Get",
      inputSchema: templateUrlSchema,
      handler: (input) =>
        run(templateUrlSchema, input, async (parsed) =>
          client.get(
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
      name: "email_template_get_entity_tag",
      description: "Gets the entity state (ETag) version of the email template specified by its identifier.",
      ...endpoint("EmailTemplate_GetEntityTag"),
      operationId: "EmailTemplate_GetEntityTag",
      inputSchema: templateUrlSchema,
      handler: (input) =>
        run(templateUrlSchema, input, async (parsed) =>
          client.getEntityTag(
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
      name: "email_template_delete",
      description: "Resets the email template to the default template provided by the API Management service instance.",
      ...endpoint("EmailTemplate_Delete"),
      operationId: "EmailTemplate_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) =>
          client.delete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              templateName: parsed.templateName,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "email_template_update",
      description: "Updates the specific email template.",
      ...endpoint("EmailTemplate_Update"),
      operationId: "EmailTemplate_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          client.update(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              templateName: parsed.templateName,
              body: toUpdateBody(parsed.body),
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "email_template_create_or_update",
      description: "Updates an email template, creating it when it does not exist.",
      ...endpoint("EmailTemplate_CreateOrUpdate"),
      operationId: "EmailTemplate_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed) =>
          client.createOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              templateName: parsed.templateName,
              ifMatch: parsed.ifMatch,
              body: toUpdateBody(parsed.body),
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
