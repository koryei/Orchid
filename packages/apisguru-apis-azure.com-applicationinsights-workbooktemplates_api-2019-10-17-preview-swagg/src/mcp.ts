import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type WorkbookTemplate,
  type WorkbookTemplatesListResult,
  type WorkbookTemplateUpdateParameters,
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

/** Semantic MCP server exposing every operation of the workbook template API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-applicationinsights-workbooktemplates_api-2019-10-17-preview-swagg";
const SERVER_VERSION = "0.0.1";

const TEMPLATES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroup/{resourceGroupName}/providers/microsoft.insights/workbooktemplates";
const TEMPLATE_PATH = `${TEMPLATES_PATH}/{resourceName}`;

const subscriptionId = z.string().min(1).describe("The ID of the target subscription");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/)
  .describe("The name of the resource group (case insensitive)");
const resourceName = z
  .string()
  .min(1)
  .describe("The name of the Application Insights component resource");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Overrides the default api-version, 2019-10-17-preview");

const scopeSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();

const templateSchema = z.object({ subscriptionId, resourceGroupName, resourceName, apiVersion }).strict();

const gallerySchema = z
  .object({
    category: z.string().optional(),
    name: z.string().optional(),
    order: z.number().int().optional(),
    resourceType: z.string().optional(),
    type: z.string().optional(),
  })
  .strict();

const localizedGallerySchema = z
  .object({
    galleries: z.array(gallerySchema).optional(),
    templateData: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

const propertiesSchema = z
  .object({
    author: z.string().optional(),
    galleries: z.array(gallerySchema),
    localized: z.record(z.string(), z.array(localizedGallerySchema)).optional(),
    priority: z.number().int().optional(),
    templateData: z.record(z.string(), z.unknown()),
  })
  .strict();

const workbookTemplateSchema = z
  .object({
    location: z.string().min(1),
    tags: z.record(z.string(), z.string()).optional(),
    properties: propertiesSchema.optional(),
  })
  .strict();

const updateParametersSchema = z
  .object({
    properties: propertiesSchema.optional(),
    tags: z.record(z.string(), z.string()).optional(),
  })
  .strict();

const createSchema = templateSchema.extend({ body: workbookTemplateSchema }).strict();
const updateSchema = templateSchema.extend({ body: updateParametersSchema }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "No content" }] };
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "workbook_templates_list_by_resource_group",
      description: `Get all workbook templates defined within a specified resource group from GET ${TEMPLATES_PATH}.`,
      method: "GET",
      path: TEMPLATES_PATH,
      operationId: "WorkbookTemplates_ListByResourceGroup",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, async (parsed): Promise<WorkbookTemplatesListResult> =>
          client.listByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "workbook_templates_delete",
      description: `Delete a workbook template from DELETE ${TEMPLATE_PATH}.`,
      method: "DELETE",
      path: TEMPLATE_PATH,
      operationId: "WorkbookTemplates_Delete",
      inputSchema: templateSchema,
      handler: (input) =>
        run(templateSchema, input, async (parsed): Promise<void> =>
          client.delete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "workbook_templates_get",
      description: `Get a single workbook template by its resourceName from GET ${TEMPLATE_PATH}.`,
      method: "GET",
      path: TEMPLATE_PATH,
      operationId: "WorkbookTemplates_Get",
      inputSchema: templateSchema,
      handler: (input) =>
        run(templateSchema, input, async (parsed): Promise<WorkbookTemplate> =>
          client.get({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "workbook_templates_update",
      description: `Update a workbook template that has already been added using PATCH ${TEMPLATE_PATH}.`,
      method: "PATCH",
      path: TEMPLATE_PATH,
      operationId: "WorkbookTemplates_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<WorkbookTemplate> => {
          const body: WorkbookTemplateUpdateParameters = parsed.body;
          return client.update({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
            body,
          });
        }),
    },
    {
      name: "workbook_templates_create_or_update",
      description: `Create a new workbook template from PUT ${TEMPLATE_PATH}.`,
      method: "PUT",
      path: TEMPLATE_PATH,
      operationId: "WorkbookTemplates_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<WorkbookTemplate> => {
          const body: WorkbookTemplate = parsed.body;
          return client.createOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
            body,
          });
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
