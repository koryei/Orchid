import { z } from "zod";
import {
  ApiError,
  SearchManagementClient,
  type AdminKeyResult,
  type ListQueryKeysResult,
  type SearchServiceCreateOrUpdateParameters,
  type SearchServiceListResult,
  type SearchServiceResource,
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

/** Semantic MCP server exposing every operation of the Azure Search API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-search-2015-02-28-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The ID of the target subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group within the subscription.");
const serviceNameSchema = z.string().min(1).describe("The name of the Azure Search service.");

const skuSchema = z
  .object({
    name: z.enum(["free", "standard", "standard2"]).optional().describe("The SKU of the Search service."),
  })
  .strict();

const searchServicePropertiesSchema = z
  .object({
    partitionCount: z
      .number()
      .int()
      .optional()
      .describe("The number of partitions; if specified, it can be 1, 2, 3, 4, 6, or 12."),
    replicaCount: z
      .number()
      .int()
      .optional()
      .describe("The number of replicas; if specified, it must be between 1 and 6 inclusive."),
    sku: skuSchema.optional().describe("The SKU of the Search service."),
  })
  .strict();

const tagsSchema = z.record(z.string()).describe("Tags to help categorize the Search service in the Azure Portal.");

const createOrUpdateBodySchema: z.ZodType<SearchServiceCreateOrUpdateParameters> = z
  .object({
    location: z.string().optional().describe("The geographic location of the Search service."),
    properties: searchServicePropertiesSchema.optional().describe("Properties of the Search service."),
    tags: tagsSchema.optional(),
  })
  .strict();

const listServicesSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const serviceKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    body: createOrUpdateBodySchema.describe("The properties to set or update on the Search service."),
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
export function createMcpTools(client: SearchManagementClient): readonly McpTool[] {
  return [
    {
      name: "services_list",
      description: "Returns a list of all Search services in the given resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices",
      operationId: "Services_List",
      inputSchema: listServicesSchema,
      handler: (input) =>
        run(
          listServicesSchema,
          input,
          async (parsed): Promise<SearchServiceListResult> =>
            client.listServices(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "services_delete",
      description: "Deletes a Search service in the given resource group, along with its associated resources.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{serviceName}",
      operationId: "Services_Delete",
      inputSchema: serviceKeySchema,
      handler: (input) =>
        run(serviceKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteService(parsed.subscriptionId, parsed.resourceGroupName, parsed.serviceName);
          return null;
        }),
    },
    {
      name: "services_create_or_update",
      description:
        "Creates or updates a Search service in the given resource group. If the service already exists, all properties will be updated with the given values.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{serviceName}",
      operationId: "Services_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<SearchServiceResource> =>
            client.createOrUpdateService(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serviceName,
              parsed.body
            )
        ),
    },
    {
      name: "admin_keys_list",
      description: "Returns the primary and secondary API keys for the given Azure Search service.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{serviceName}/listAdminKeys",
      operationId: "AdminKeys_List",
      inputSchema: serviceKeySchema,
      handler: (input) =>
        run(
          serviceKeySchema,
          input,
          async (parsed): Promise<AdminKeyResult> =>
            client.listAdminKeys(parsed.subscriptionId, parsed.resourceGroupName, parsed.serviceName)
        ),
    },
    {
      name: "query_keys_list",
      description: "Returns the list of query API keys for the given Azure Search service.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{serviceName}/listQueryKeys",
      operationId: "QueryKeys_List",
      inputSchema: serviceKeySchema,
      handler: (input) =>
        run(
          serviceKeySchema,
          input,
          async (parsed): Promise<ListQueryKeysResult> =>
            client.listQueryKeys(parsed.subscriptionId, parsed.resourceGroupName, parsed.serviceName)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SearchManagementClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SearchManagementClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SearchManagementClient());
