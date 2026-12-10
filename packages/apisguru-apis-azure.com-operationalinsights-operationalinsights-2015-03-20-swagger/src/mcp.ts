import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type SavedSearch,
  type StorageInsight,
  type WorkspacePurgeBody,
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

/** Semantic MCP server exposing every operation of the Azure Log Analytics API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-operationalinsights-operationalinsights-2015-03-20-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("The Subscription ID.");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/)
  .describe("The Resource Group name.");
const workspaceName = z.string().min(1).describe("The Log Analytics Workspace name.");

const workspaceShape = { subscriptionId, resourceGroupName, workspaceName };

const operationsListSchema = z.object({}).strict();

const linkTargetsSchema = z.object({ subscriptionId }).strict();

const purgeStatusSchema = z
  .object({
    ...workspaceShape,
    purgeId: z.string().min(1).describe("The Id of the purge operation whose status is returned."),
  })
  .strict();

const purgeFilterSchema = z
  .object({
    column: z.string().optional().describe("The column of the table over which the query runs."),
    key: z.string().optional().describe("Custom dimension key when filtering over custom dimensions."),
    operator: z.string().optional().describe("KQL-like operator: ==, =~, in, in~, >, >=, <, <=, between."),
    value: z
      .union([z.string(), z.number(), z.boolean(), z.array(z.union([z.string(), z.number()]))])
      .optional()
      .describe("Value the operator runs over."),
  })
  .strict();

const purgeSchema = z
  .object({
    ...workspaceShape,
    table: z.string().min(1).describe("Table from which to purge data."),
    filters: z.array(purgeFilterSchema).min(1).describe("Columns and filters selecting the purged data."),
  })
  .strict();

const gatewaySchema = z
  .object({
    ...workspaceShape,
    gatewayId: z.string().min(1).describe("The Log Analytics gateway Id."),
  })
  .strict();

const workspaceOnlySchema = z.object(workspaceShape).strict();

const savedSearchId = z.string().min(1).describe("The id of the saved search.");

const savedSearchSchema = z
  .object({
    ...workspaceShape,
    savedSearchId,
  })
  .strict();

const tagSchema = z.object({ name: z.string().min(1), value: z.string().min(1) }).strict();

const savedSearchPropertiesSchema = z
  .object({
    category: z.string().min(1).describe("Category used to find the saved search."),
    displayName: z.string().min(1).describe("Saved search display name."),
    query: z.string().min(1).describe("The query expression of the saved search."),
    tags: z.array(tagSchema).optional().describe("Tags attached to the saved search."),
    version: z.number().int().min(1).max(2).optional().describe("Query language version (current is 2)."),
  })
  .strict();

const savedSearchCreateSchema = z
  .object({
    ...workspaceShape,
    savedSearchId,
    eTag: z.string().optional().describe("The ETag of the saved search."),
    properties: savedSearchPropertiesSchema,
  })
  .strict();

const storageInsightName = z.string().min(1).describe("Name of the storageInsightsConfigs resource.");

const storageInsightSchema = z
  .object({
    ...workspaceShape,
    storageInsightName,
  })
  .strict();

const storageInsightWriteSchema = z
  .object({
    ...workspaceShape,
    storageInsightName,
    eTag: z.string().optional().describe("The ETag of the storage insight."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    storageAccountId: z.string().min(1).describe("The Azure Resource Manager ID of the storage account."),
    storageAccountKey: z.string().min(1).describe("The storage account key."),
    containers: z.array(z.string()).optional().describe("Blob containers the workspace should read."),
    tables: z.array(z.string()).optional().describe("Azure tables the workspace should read."),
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
      name: "operations_list",
      description: "Lists all of the available OperationalInsights Rest API operations.",
      method: "GET",
      path: "/providers/Microsoft.OperationalInsights/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) => run(operationsListSchema, input, () => client.listOperations()),
    },
    {
      name: "workspaces_list_link_targets",
      description:
        "Get a list of workspaces which the current user has administrator privileges and are not associated with an Azure Subscription. The subscriptionId parameter in the Url is ignored.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.OperationalInsights/linkTargets",
      operationId: "Workspaces_ListLinkTargets",
      inputSchema: linkTargetsSchema,
      handler: (input) =>
        run(linkTargetsSchema, input, (parsed) => client.listLinkTargets(parsed.subscriptionId)),
    },
    {
      name: "workspaces_get_purge_status",
      description: "Gets status of an ongoing purge operation.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/operations/{purgeId}",
      operationId: "Workspaces_GetPurgeStatus",
      inputSchema: purgeStatusSchema,
      handler: (input) =>
        run(purgeStatusSchema, input, (parsed) =>
          client.getPurgeStatus({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            purgeId: parsed.purgeId,
          })
        ),
    },
    {
      name: "workspaces_purge",
      description:
        "Purges data in a Log Analytics workspace by a set of user-defined filters. Purge requests are throttled at 50 requests per hour.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/purge",
      operationId: "Workspaces_Purge",
      inputSchema: purgeSchema,
      handler: (input) =>
        run(purgeSchema, input, (parsed) => {
          const body: WorkspacePurgeBody = {
            table: parsed.table,
            filters: parsed.filters.map((filter) => ({
              column: filter.column,
              key: filter.key,
              operator: filter.operator,
              value: filter.value,
            })),
          };
          return client.purge(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
            },
            body
          );
        }),
    },
    {
      name: "workspaces_delete_gateways",
      description: "Delete a Log Analytics gateway.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/gateways/{gatewayId}",
      operationId: "Workspaces_DeleteGateways",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, (parsed) =>
          client.deleteGateway({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            gatewayId: parsed.gatewayId,
          })
        ),
    },
    {
      name: "workspaces_list_keys",
      description:
        "Gets the shared keys for a Log Analytics Workspace. These keys are used to connect Microsoft Operational Insights agents to the workspace.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/listKeys",
      operationId: "Workspaces_ListKeys",
      inputSchema: workspaceOnlySchema,
      handler: (input) =>
        run(workspaceOnlySchema, input, (parsed) =>
          client.listKeys({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
          })
        ),
    },
    {
      name: "workspaces_regenerate_shared_keys",
      description:
        "Regenerates the shared keys for a Log Analytics Workspace. These keys are used to connect Microsoft Operational Insights agents to the workspace.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/regenerateSharedKey",
      operationId: "Workspaces_RegenerateSharedKeys",
      inputSchema: workspaceOnlySchema,
      handler: (input) =>
        run(workspaceOnlySchema, input, (parsed) =>
          client.regenerateSharedKey({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
          })
        ),
    },
    {
      name: "saved_searches_list_by_workspace",
      description: "Gets the saved searches for a given Log Analytics Workspace.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/savedSearches",
      operationId: "SavedSearches_ListByWorkspace",
      inputSchema: workspaceOnlySchema,
      handler: (input) =>
        run(workspaceOnlySchema, input, (parsed) =>
          client.listSavedSearches({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
          })
        ),
    },
    {
      name: "saved_searches_delete",
      description: "Deletes the specified saved search in a given workspace.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/savedSearches/{savedSearchId}",
      operationId: "SavedSearches_Delete",
      inputSchema: savedSearchSchema,
      handler: (input) =>
        run(savedSearchSchema, input, (parsed) =>
          client.deleteSavedSearch({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            savedSearchId: parsed.savedSearchId,
          })
        ),
    },
    {
      name: "saved_searches_get",
      description: "Gets the specified saved search for a given workspace.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/savedSearches/{savedSearchId}",
      operationId: "SavedSearches_Get",
      inputSchema: savedSearchSchema,
      handler: (input) =>
        run(savedSearchSchema, input, (parsed) =>
          client.getSavedSearch({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            savedSearchId: parsed.savedSearchId,
          })
        ),
    },
    {
      name: "saved_searches_create_or_update",
      description: "Creates or updates a saved search for a given workspace.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/savedSearches/{savedSearchId}",
      operationId: "SavedSearches_CreateOrUpdate",
      inputSchema: savedSearchCreateSchema,
      handler: (input) =>
        run(savedSearchCreateSchema, input, (parsed) => {
          const body: SavedSearch = { eTag: parsed.eTag, properties: parsed.properties };
          return client.createOrUpdateSavedSearch(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              savedSearchId: parsed.savedSearchId,
            },
            body
          );
        }),
    },
    {
      name: "workspaces_get_schema",
      description: "Gets the schema for a given workspace.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/schema",
      operationId: "Workspaces_GetSchema",
      inputSchema: workspaceOnlySchema,
      handler: (input) =>
        run(workspaceOnlySchema, input, (parsed) =>
          client.getSchema({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
          })
        ),
    },
    {
      name: "storage_insights_list_by_workspace",
      description: "Lists the storage insight instances within a workspace.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/storageInsightConfigs",
      operationId: "StorageInsights_ListByWorkspace",
      inputSchema: workspaceOnlySchema,
      handler: (input) =>
        run(workspaceOnlySchema, input, (parsed) =>
          client.listStorageInsights({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
          })
        ),
    },
    {
      name: "storage_insights_delete",
      description: "Deletes a storageInsightsConfigs resource.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/storageInsightConfigs/{storageInsightName}",
      operationId: "StorageInsights_Delete",
      inputSchema: storageInsightSchema,
      handler: (input) =>
        run(storageInsightSchema, input, (parsed) =>
          client.deleteStorageInsight({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            storageInsightName: parsed.storageInsightName,
          })
        ),
    },
    {
      name: "storage_insights_get",
      description: "Gets a storage insight instance.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/storageInsightConfigs/{storageInsightName}",
      operationId: "StorageInsights_Get",
      inputSchema: storageInsightSchema,
      handler: (input) =>
        run(storageInsightSchema, input, (parsed) =>
          client.getStorageInsight({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            storageInsightName: parsed.storageInsightName,
          })
        ),
    },
    {
      name: "storage_insights_create_or_update",
      description: "Create or update a storage insight.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/storageInsightConfigs/{storageInsightName}",
      operationId: "StorageInsights_CreateOrUpdate",
      inputSchema: storageInsightWriteSchema,
      handler: (input) =>
        run(storageInsightWriteSchema, input, (parsed) => {
          const body: StorageInsight = {
            eTag: parsed.eTag,
            tags: parsed.tags,
            properties: {
              containers: parsed.containers,
              tables: parsed.tables,
              storageAccount: { id: parsed.storageAccountId, key: parsed.storageAccountKey },
            },
          };
          return client.createOrUpdateStorageInsight(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              storageInsightName: parsed.storageInsightName,
            },
            body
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
