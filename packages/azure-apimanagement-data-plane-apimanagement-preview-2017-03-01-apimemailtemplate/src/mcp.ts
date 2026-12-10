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

const SERVER_NAME = "azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimemailtemplate";
const SERVER_VERSION = "0.0.1";

const templateName = z
  .enum(TEMPLATE_NAMES)
  .describe("Email Template Name Identifier.");

const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request (default 2017-03-01).");

const ifMatch = z
  .string()
  .min(1)
  .describe(
    'The entity state (Etag) version of the Email Template. A value of "*" can be used to unconditionally apply the operation.'
  );

const parameterProperties = z
  .object({
    name: z.string().min(1).max(256).regex(/^[A-Za-z0-9-._]+$/).optional().describe("Template parameter name."),
    title: z.string().min(1).max(4096).optional().describe("Template parameter title."),
    description: z
      .string()
      .min(1)
      .max(256)
      .regex(/^[A-Za-z0-9-._]+$/)
      .optional()
      .describe("Template parameter description."),
  })
  .strict();

const updateParameters = z
  .object({
    subject: z.string().min(1).max(1000).optional().describe("Subject of the Template."),
    title: z.string().optional().describe("Title of the Template."),
    description: z.string().optional().describe("Description of the Email Template."),
    body: z.string().min(1).optional().describe("Email Template Body. This should be a valid XDocument."),
    parameters: z.array(parameterProperties).optional().describe("Email Template Parameter values."),
  })
  .strict()
  .describe("Email Template update parameters.");

const listSchema = z
  .object({
    filter: z
      .string()
      .optional()
      .describe("OData filter over id (ge, le, eq, ne, gt, lt) with substringof/contains/startswith/endswith."),
    top: z.number().int().min(1).optional().describe("Number of records to return."),
    skip: z.number().int().min(0).optional().describe("Number of records to skip."),
    apiVersion,
  })
  .strict();

const templateSchema = z.object({ templateName, apiVersion }).strict();

const deleteSchema = z.object({ templateName, ifMatch, apiVersion }).strict();

const updateSchema = z.object({ templateName, apiVersion, body: updateParameters }).strict();

const createOrUpdateSchema = z
  .object({ templateName, ifMatch: ifMatch.optional(), apiVersion, body: updateParameters })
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
  return {
    subject: parsed.subject,
    title: parsed.title,
    description: parsed.description,
    body: parsed.body,
    parameters: parsed.parameters,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "email_template_list",
      description:
        "Lists a collection of email template properties defined within an Azure API Management service instance.",
      ...endpoint("EmailTemplate_List"),
      operationId: "EmailTemplate_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.list(
            { filter: parsed.filter, top: parsed.top, skip: parsed.skip },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "email_template_get",
      description: "Gets the details of the email template specified by its identifier.",
      ...endpoint("EmailTemplate_Get"),
      operationId: "EmailTemplate_Get",
      inputSchema: templateSchema,
      handler: (input) =>
        run(templateSchema, input, async (parsed) =>
          client.get({ templateName: parsed.templateName }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "email_template_create_or_update",
      description: "Updates an Email Template, creating it when it does not exist.",
      ...endpoint("EmailTemplate_CreateOrUpdate"),
      operationId: "EmailTemplate_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed) =>
          client.createOrUpdate(
            { templateName: parsed.templateName, ifMatch: parsed.ifMatch, body: toUpdateBody(parsed.body) },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "email_template_update",
      description: "Updates the specific Email Template.",
      ...endpoint("EmailTemplate_Update"),
      operationId: "EmailTemplate_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          client.update(
            { templateName: parsed.templateName, body: toUpdateBody(parsed.body) },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "email_template_delete",
      description:
        "Resets the Email Template to the default template provided by the API Management service instance.",
      ...endpoint("EmailTemplate_Delete"),
      operationId: "EmailTemplate_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) =>
          client.delete(
            { templateName: parsed.templateName, ifMatch: parsed.ifMatch },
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
