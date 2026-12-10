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

/** Semantic MCP server exposing every operation of the Email Template API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-17";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const TEMPLATES_PATH = `${SERVICE_PATH}/templates`;
const TEMPLATE_PATH = `${TEMPLATES_PATH}/{templateName}`;

const serviceFields = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const templateFields = {
  ...serviceFields,
  templateName: z.string().min(1).describe("Email template name, e.g. applicationApprovedNotificationMessage"),
};

const templateUrlFields = {
  ...templateFields,
  ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency; * accepts unconditionally"),
};

const templateParameterSchema = z
  .object({
    name: z.string().optional().describe("Parameter name"),
    title: z.string().optional().describe("Parameter display title"),
    description: z.string().optional().describe("Parameter description"),
  })
  .strict();

const templatePropertiesSchema = z
  .object({
    subject: z.string().optional().describe("Email subject line"),
    body: z.string().optional().describe("Email body, typically HTML"),
    title: z.string().optional().describe("Template title"),
    description: z.string().optional().describe("Template description"),
    isDefault: z.boolean().optional().describe("Whether this is the default template"),
    parameters: z.array(templateParameterSchema).optional().describe("Template parameters"),
  })
  .strict();

const updateParametersSchema = z
  .object({
    properties: templatePropertiesSchema.optional().describe("Editable template properties"),
  })
  .strict();

const listSchema = z
  .object({
    ...serviceFields,
    filter: z.string().min(1).optional().describe("OData filter, e.g. name eq 'myTemplate'"),
    top: z.number().int().positive().optional().describe("Maximum number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
  })
  .strict();

const itemSchema = z.object({ ...templateFields }).strict();
const deleteSchema = z.object({ ...templateUrlFields }).strict();
const writeSchema = z
  .object({ ...templateUrlFields, body: updateParametersSchema.describe("Email template update parameters") })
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
      description: "List every email template of an API Management service (GET /templates).",
      method: "GET",
      path: TEMPLATES_PATH,
      operationId: "EmailTemplate_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<EmailTemplateCollection> =>
            client.listByService({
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
      description: "Read the current ETag of one email template (HEAD /templates/{templateName}).",
      method: "HEAD",
      path: TEMPLATE_PATH,
      operationId: "EmailTemplate_GetEntityTag",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed) => {
          const response = await client.getEntityTag(parsed);
          return { status: response.status, etag: response.etag };
        }),
    },
    {
      name: "email_template_get",
      description: "Get the details of one email template (GET /templates/{templateName}).",
      method: "GET",
      path: TEMPLATE_PATH,
      operationId: "EmailTemplate_Get",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<EmailTemplateContract> => client.get(parsed)),
    },
    {
      name: "email_template_create_or_update",
      description: "Create or replace an email template (PUT /templates/{templateName}).",
      method: "PUT",
      path: TEMPLATE_PATH,
      operationId: "EmailTemplate_CreateOrUpdate",
      inputSchema: writeSchema,
      handler: (input) =>
        run(writeSchema, input, async (parsed): Promise<EmailTemplateContract> =>
          client.createOrUpdate(parsed, parsed.body, { ifMatch: parsed.ifMatch })
        ),
    },
    {
      name: "email_template_update",
      description: "Partially update an email template (PATCH /templates/{templateName}).",
      method: "PATCH",
      path: TEMPLATE_PATH,
      operationId: "EmailTemplate_Update",
      inputSchema: writeSchema,
      handler: (input) =>
        run(writeSchema, input, async (parsed): Promise<EmailTemplateContract> =>
          client.update(parsed, parsed.body, { ifMatch: parsed.ifMatch })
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
        run(deleteSchema, input, async (parsed) => {
          const response = await client.delete(parsed, { ifMatch: parsed.ifMatch });
          return { status: response.status, etag: response.etag };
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
