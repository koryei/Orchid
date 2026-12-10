import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type LogAnalyticsQueryPack,
  type LogAnalyticsQueryPackListResult,
  type TagsResource,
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

/** Semantic MCP server exposing every operation of the Log Analytics Query Packs API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-applicationinsights-querypacks_api-2019-09-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const PACKS_BY_SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/microsoft.insights/queryPacks";
const PACKS_BY_RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/queryPacks";
const PACK_ITEM_PATH = `${PACKS_BY_RESOURCE_GROUP_PATH}/{queryPackName}`;

const subscriptionSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The ID of the target subscription."),
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The ID of the target subscription."),
    resourceGroupName: z
      .string()
      .min(1)
      .max(90)
      .regex(/^[-\w.()]+$/)
      .describe("The name of the resource group. The name is case insensitive."),
  })
  .strict();

const queryPackScopeSchema = resourceGroupSchema
  .extend({
    queryPackName: z.string().min(1).describe("The name of the Log Analytics QueryPack resource."),
  })
  .strict();

const tagsResourceSchema = z
  .object({
    tags: z
      .record(z.string())
      .optional()
      .describe("Resource tags to set on the QueryPack instance."),
  })
  .strict()
  .describe("A container holding only the Tags for a resource.");

const queryPackPropertiesSchema = z
  .object({
    provisioningState: z.string().optional().describe("Current state of this QueryPack."),
    queryPackId: z.string().optional().describe("The unique ID of your application."),
    timeCreated: z.string().optional().describe("Creation date in ISO 8601 format."),
    timeModified: z.string().optional().describe("Last modified date in ISO 8601 format."),
  })
  .strict();

const queryPackSchema = z
  .object({
    id: z.string().optional().describe("Azure resource Id."),
    location: z.string().min(1).describe("Resource location."),
    name: z.string().optional().describe("Azure resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Azure resource type."),
    properties: queryPackPropertiesSchema.describe("Properties that define a QueryPack resource."),
  })
  .strict()
  .describe("An Log Analytics QueryPack definition.");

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
      name: "query_packs_list",
      description: "Gets a list of all Log Analytics QueryPacks within a subscription (GET .../queryPacks).",
      method: "GET",
      path: PACKS_BY_SUBSCRIPTION_PATH,
      operationId: "QueryPacks_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<LogAnalyticsQueryPackListResult> => client.listQueryPacks(parsed)
        ),
    },
    {
      name: "query_packs_list_by_resource_group",
      description: "Gets a list of Log Analytics QueryPacks within a resource group (GET .../resourceGroups/{resourceGroupName}/providers/microsoft.insights/queryPacks).",
      method: "GET",
      path: PACKS_BY_RESOURCE_GROUP_PATH,
      operationId: "QueryPacks_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<LogAnalyticsQueryPackListResult> => client.listQueryPacksByResourceGroup(parsed)
        ),
    },
    {
      name: "query_packs_delete",
      description: "Deletes a Log Analytics QueryPack (DELETE .../queryPacks/{queryPackName}).",
      method: "DELETE",
      path: PACK_ITEM_PATH,
      operationId: "QueryPacks_Delete",
      inputSchema: queryPackScopeSchema,
      handler: (input) =>
        run(queryPackScopeSchema, input, async (parsed): Promise<void> => client.deleteQueryPack(parsed)),
    },
    {
      name: "query_packs_get",
      description: "Returns a Log Analytics QueryPack (GET .../queryPacks/{queryPackName}).",
      method: "GET",
      path: PACK_ITEM_PATH,
      operationId: "QueryPacks_Get",
      inputSchema: queryPackScopeSchema,
      handler: (input) =>
        run(
          queryPackScopeSchema,
          input,
          async (parsed): Promise<LogAnalyticsQueryPack> => client.getQueryPack(parsed)
        ),
    },
    {
      name: "query_packs_update_tags",
      description: "Updates an existing QueryPack's tags (PATCH .../queryPacks/{queryPackName}).",
      method: "PATCH",
      path: PACK_ITEM_PATH,
      operationId: "QueryPacks_UpdateTags",
      inputSchema: queryPackScopeSchema.extend({ body: tagsResourceSchema }).strict(),
      handler: (input) =>
        run(
          queryPackScopeSchema.extend({ body: tagsResourceSchema }).strict(),
          input,
          async (parsed): Promise<LogAnalyticsQueryPack> => {
            const body: TagsResource = parsed.body;
            return client.updateQueryPackTags(parsed, body);
          }
        ),
    },
    {
      name: "query_packs_create_or_update",
      description: "Creates (or updates) a Log Analytics QueryPack (PUT .../queryPacks/{queryPackName}).",
      method: "PUT",
      path: PACK_ITEM_PATH,
      operationId: "QueryPacks_CreateOrUpdate",
      inputSchema: queryPackScopeSchema.extend({ body: queryPackSchema }).strict(),
      handler: (input) =>
        run(
          queryPackScopeSchema.extend({ body: queryPackSchema }).strict(),
          input,
          async (parsed): Promise<LogAnalyticsQueryPack> => {
            const body: LogAnalyticsQueryPack = parsed.body;
            return client.createOrUpdateQueryPack(parsed, body);
          }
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
