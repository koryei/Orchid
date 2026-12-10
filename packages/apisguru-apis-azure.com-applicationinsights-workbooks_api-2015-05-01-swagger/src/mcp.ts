import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type Workbook } from "./client";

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

/** Semantic MCP server exposing every operation of the Application Insights Workbooks API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-applicationinsights-workbooks_api-2015-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const WORKBOOKS_COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroup/{resourceGroupName}/providers/microsoft.insights/workbooks";
const WORKBOOK_ITEM_PATH = `${WORKBOOKS_COLLECTION_PATH}/{resourceName}`;

const subscriptionIdSchema = z.string().min(1).describe("The ID of the target subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/)
  .describe("The name of the resource group. The name is case insensitive.");

const scopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
  })
  .strict();

const itemScopeSchema = scopeSchema
  .extend({
    resourceName: z
      .string()
      .min(1)
      .describe("The name of the Application Insights component resource."),
  })
  .strict();

const listQuerySchema = scopeSchema
  .extend({
    category: z
      .enum(["workbook", "TSG", "performance", "retention"])
      .describe("Category of workbook to return."),
    tags: z.array(z.string()).optional().describe("Tags presents on each workbook returned."),
    canFetchContent: z
      .boolean()
      .optional()
      .describe(
        "Flag indicating whether or not to return the full content for each applicable workbook. If false, only return summary content for workbooks."
      ),
  })
  .strict();

const workbookResourceSchema = z
  .object({
    id: z.string().optional().describe("Azure resource Id"),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional().describe("Azure resource name"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    type: z.string().optional().describe("Azure resource type"),
  })
  .strict();

const workbookPropertiesSchema = z
  .object({
    category: z.string().describe("Workbook category, as defined by the user at creation time."),
    kind: z
      .enum(["shared", "user"])
      .describe("Enum indicating if this workbook definition is owned by a specific user or is shared."),
    name: z.string().describe("The user-defined name of the workbook."),
    serializedData: z
      .string()
      .describe("Configuration of this particular workbook. Configuration data is a string containing valid JSON"),
    userId: z.string().describe("Unique user id of the specific user that owns this workbook."),
    workbookId: z.string().describe("Internally assigned unique id of the workbook definition."),
    sourceResourceId: z.string().optional().describe("Optional resourceId for a source resource."),
    tags: z.array(z.string()).optional().describe("A list of 0 or more tags associated with this workbook."),
    timeModified: z.string().optional().describe("Date and time in UTC of the last modification."),
    version: z.string().optional().describe("This instance's version of the data model."),
  })
  .strict();

const workbookSchema = workbookResourceSchema
  .extend({
    kind: z.enum(["user", "shared"]).optional().describe("The kind of workbook. Choices are user and shared."),
    properties: workbookPropertiesSchema.optional(),
  })
  .strict();

const workbookBodySchema = itemScopeSchema
  .extend({
    body: workbookSchema.describe("Properties that need to be specified to create a new workbook."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "workbooks_list_by_resource_group",
      description:
        "Get all Workbooks defined within a specified resource group and category (GET .../workbooks).",
      method: "GET",
      path: WORKBOOKS_COLLECTION_PATH,
      operationId: "Workbooks_ListByResourceGroup",
      inputSchema: listQuerySchema,
      handler: (input) =>
        run(listQuerySchema, input, async (parsed) =>
          client.listWorkbooksByResourceGroup(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { category: parsed.category, tags: parsed.tags, canFetchContent: parsed.canFetchContent }
          )
        ),
    },
    {
      name: "workbooks_delete",
      description: "Delete a workbook (DELETE .../workbooks/{resourceName}).",
      method: "DELETE",
      path: WORKBOOK_ITEM_PATH,
      operationId: "Workbooks_Delete",
      inputSchema: itemScopeSchema,
      handler: (input) =>
        run(itemScopeSchema, input, async (parsed) => {
          await client.deleteWorkbook(parsed);
          return { deleted: true, resourceName: parsed.resourceName };
        }),
    },
    {
      name: "workbooks_get",
      description: "Get a single workbook by its resourceName (GET .../workbooks/{resourceName}).",
      method: "GET",
      path: WORKBOOK_ITEM_PATH,
      operationId: "Workbooks_Get",
      inputSchema: itemScopeSchema,
      handler: (input) => run(itemScopeSchema, input, async (parsed) => client.getWorkbook(parsed)),
    },
    {
      name: "workbooks_update",
      description: "Updates a workbook that has already been added (PATCH .../workbooks/{resourceName}).",
      method: "PATCH",
      path: WORKBOOK_ITEM_PATH,
      operationId: "Workbooks_Update",
      inputSchema: workbookBodySchema,
      handler: (input) =>
        run(workbookBodySchema, input, async (parsed) => {
          const body: Workbook = parsed.body;
          return client.updateWorkbook(parsed, body);
        }),
    },
    {
      name: "workbooks_create_or_update",
      description: "Create a new workbook (PUT .../workbooks/{resourceName}).",
      method: "PUT",
      path: WORKBOOK_ITEM_PATH,
      operationId: "Workbooks_CreateOrUpdate",
      inputSchema: workbookBodySchema,
      handler: (input) =>
        run(workbookBodySchema, input, async (parsed) => {
          const body: Workbook = parsed.body;
          return client.createOrUpdateWorkbook(parsed, body);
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
