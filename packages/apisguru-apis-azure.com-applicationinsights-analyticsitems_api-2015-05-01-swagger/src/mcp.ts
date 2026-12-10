import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AnalyticsItem,
  type ClientOptions,
  type ItemIdParams,
  type ListItemsParams,
  type PutItemParams,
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

/** Semantic MCP server exposing every operation of the Analytics Items API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-applicationinsights-analyticsitems_api-2015-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const scopePathSchema = z.enum(["analyticsItems", "myanalyticsItems"]);
const scopeSchema = z.enum(["shared", "user"]);
const typeSchema = z.enum(["none", "query", "function", "folder", "recent"]);

const componentPathFields = {
  subscriptionId: z.string().min(1).describe("The ID of the target subscription"),
  resourceGroupName: z
    .string()
    .min(1)
    .max(90)
    .regex(/^[-\w._()]+$/)
    .describe("The name of the resource group"),
  resourceName: z.string().min(1).describe("The name of the Application Insights component resource"),
  scopePath: scopePathSchema.describe("Shared (analyticsItems) or caller-owned (myanalyticsItems) collection"),
};

const itemSchema = z
  .object({
    Content: z.string().optional(),
    Id: z.string().optional(),
    Name: z.string().optional(),
    Properties: z.object({ functionAlias: z.string().optional() }).strict().optional(),
    Scope: scopeSchema.optional(),
    TimeCreated: z.string().optional(),
    TimeModified: z.string().optional(),
    Type: z.enum(["query", "function", "folder", "recent"]).optional(),
    Version: z.string().optional(),
  })
  .strict();

const listSchema = z
  .object({
    ...componentPathFields,
    scope: scopeSchema.optional(),
    type: typeSchema.optional(),
    includeContent: z.boolean().optional(),
  })
  .strict();

const itemIdSchema = z
  .object({
    ...componentPathFields,
    id: z.string().optional(),
    name: z.string().optional(),
  })
  .strict();

const putSchema = z
  .object({
    ...componentPathFields,
    item: itemSchema,
    overrideItem: z.boolean().optional(),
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
      name: "analytics_items_list",
      description:
        "List the Analytics Items defined within an Application Insights component (GET on the item collection).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/components/{resourceName}/{scopePath}",
      operationId: "AnalyticsItems_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<AnalyticsItem[]> => client.listItems(parsed as ListItemsParams)),
    },
    {
      name: "analytics_items_get",
      description: "Get a specific Analytics Item defined within an Application Insights component.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/components/{resourceName}/{scopePath}/item",
      operationId: "AnalyticsItems_Get",
      inputSchema: itemIdSchema,
      handler: (input) => run(itemIdSchema, input, async (parsed): Promise<AnalyticsItem> => client.getItem(parsed as ItemIdParams)),
    },
    {
      name: "analytics_items_delete",
      description: "Delete a specific Analytics Item defined within an Application Insights component.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/components/{resourceName}/{scopePath}/item",
      operationId: "AnalyticsItems_Delete",
      inputSchema: itemIdSchema,
      handler: (input) =>
        run(itemIdSchema, input, async (parsed): Promise<string> => {
          await client.deleteItem(parsed as ItemIdParams);
          return "deleted";
        }),
    },
    {
      name: "analytics_items_put",
      description: "Add or update a specific Analytics Item within an Application Insights component.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/components/{resourceName}/{scopePath}/item",
      operationId: "AnalyticsItems_Put",
      inputSchema: putSchema,
      handler: (input) => run(putSchema, input, async (parsed): Promise<AnalyticsItem> => client.putItem(parsed as PutItemParams)),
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
