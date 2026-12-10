import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Workbook,
  type WorkbookUpdateParameters,
  type WorkbooksListResult,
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

/** Semantic MCP server exposing every operation of the Azure Application Insights Workbooks API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-applicationinsights-workbooks_api-2018-06-17-preview-swagger";
const SERVER_VERSION = "0.0.1";

const WORKBOOKS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroup/{resourceGroupName}/providers/microsoft.insights/workbooks";
const WORKBOOK_PATH = `${WORKBOOKS_PATH}/{resourceName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The ID of the target subscription.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group. The name is case insensitive.");

const resourceNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the Application Insights component resource.");

const sourceIdSchema = z
  .string()
  .min(1)
  .describe("Azure Resource Id that will fetch all related workbooks.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for this operation (defaults to 2018-06-17-preview).");

const categorySchema = z.string().min(1).describe("Category of workbook to return.");

const tagsSchema = z.array(z.string()).describe("Tags present on each workbook returned.");

const workbookPropertiesSchema = z
  .object({
    category: z.string().min(1).describe("Workbook category, as defined by the user at creation time."),
    displayName: z.string().min(1).describe("The user-defined name (display name) of the workbook."),
    serializedData: z.string().describe("Configuration of this particular workbook as a JSON string."),
    tags: z.array(z.string()).optional().describe("A list of 0 or more tags associated with this workbook."),
    timeModified: z.string().optional().describe("Date and time in UTC of the last modification."),
    userId: z.string().min(1).describe("Unique user id of the specific user that owns this workbook."),
    version: z.string().optional().describe("Workbook version."),
  })
  .strict();

const workbookSchema = z
  .object({
    kind: z.enum(["user", "shared"]).optional().describe("The kind of workbook."),
    location: z.string().min(1).describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    properties: workbookPropertiesSchema.optional(),
  })
  .strict();

const updateParametersSchema = z
  .object({
    kind: z.enum(["user", "shared"]).optional(),
    tags: z.record(z.string()).optional(),
    properties: z
      .object({
        category: z.string().min(1).optional(),
        displayName: z.string().min(1).optional(),
        serializedData: z.string().optional(),
        tags: z.array(z.string()).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    category: categorySchema,
    tags: tagsSchema.optional(),
    sourceId: sourceIdSchema.optional(),
    canFetchContent: z
      .boolean()
      .optional()
      .describe("Flag indicating whether or not to return the full content for each applicable workbook."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const getSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    sourceId: sourceIdSchema.optional(),
    workbook: workbookSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    sourceId: sourceIdSchema.optional(),
    parameters: updateParametersSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const deleteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
      name: "workbooks_list_by_resource_group",
      description: "Get all Workbooks defined within a specified resource group and category.",
      method: "GET",
      path: WORKBOOKS_PATH,
      operationId: "Workbooks_ListByResourceGroup",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<WorkbooksListResult> =>
          client.listByResourceGroup(
            parsed.resourceGroupName,
            {
              category: parsed.category,
              tags: parsed.tags,
              sourceId: parsed.sourceId,
              canFetchContent: parsed.canFetchContent,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "workbooks_delete",
      description: "Delete a workbook.",
      method: "DELETE",
      path: WORKBOOK_PATH,
      operationId: "Workbooks_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<null> => {
          await client.deleteWorkbook(
            { resourceGroupName: parsed.resourceGroupName, resourceName: parsed.resourceName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "workbooks_get",
      description: "Get a single workbook by its resourceName.",
      method: "GET",
      path: WORKBOOK_PATH,
      operationId: "Workbooks_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<Workbook> =>
          client.get(
            { resourceGroupName: parsed.resourceGroupName, resourceName: parsed.resourceName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "workbooks_update",
      description: "Updates a workbook that has already been added.",
      method: "PATCH",
      path: WORKBOOK_PATH,
      operationId: "Workbooks_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<Workbook> => {
          const parameters: WorkbookUpdateParameters = parsed.parameters;
          return client.update(
            {
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              sourceId: parsed.sourceId,
            },
            parameters,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "workbooks_create_or_update",
      description: "Create a new workbook.",
      method: "PUT",
      path: WORKBOOK_PATH,
      operationId: "Workbooks_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<Workbook> => {
          const body: Workbook = parsed.workbook;
          return client.createOrUpdate(
            {
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              sourceId: parsed.sourceId,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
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
