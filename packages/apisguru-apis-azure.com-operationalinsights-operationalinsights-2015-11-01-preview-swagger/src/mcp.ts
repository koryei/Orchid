import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DataSource,
  type DataSourceListResult,
  type IntelligencePack,
  type LinkedService,
  type LinkedServiceListResult,
  type OperationListResult,
  type SharedKeys,
  type Workspace,
  type WorkspaceListManagementGroupsResult,
  type WorkspaceListResult,
  type WorkspaceListUsagesResult,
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

/** Semantic MCP server exposing every operation of Azure Log Analytics. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-operationalinsights-operationalinsights-2015-11-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const WS_BASE =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client Api Version, defaults to 2015-11-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Gets subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group to get. The name is case insensitive");

const workspaceNameSchema = z
  .string()
  .min(4)
  .max(63)
  .regex(/^[A-Za-z0-9][A-Za-z0-9-]+[A-Za-z0-9]$/)
  .describe("Name of the Log Analytics Workspace");

const commonShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  workspaceName: workspaceNameSchema,
  apiVersion: apiVersionSchema,
};

const skuSchema = z
  .object({
    name: z
      .enum(["Free", "Standard", "Premium", "PerNode", "PerGB2018", "Standalone"])
      .describe("The name of the SKU"),
  })
  .strict();

const workspacePropertiesSchema = z
  .object({
    customerId: z.string().optional().describe("Read-only ID associated with the workspace"),
    portalUrl: z.string().optional().describe("Legacy read-only portal URL"),
    provisioningState: z
      .enum(["Creating", "Succeeded", "Failed", "Canceled", "Deleting", "ProvisioningAccount"])
      .optional()
      .describe("The provisioning state of the workspace"),
    retentionInDays: z
      .number()
      .int()
      .min(-1)
      .max(730)
      .optional()
      .describe("The workspace data retention in days; -1 means unlimited"),
    sku: skuSchema.optional(),
    source: z.string().optional().describe("Legacy read-only source property"),
  })
  .strict();

const workspaceSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional().describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    eTag: z.string().optional().describe("The ETag of the workspace"),
    properties: workspacePropertiesSchema.optional(),
  })
  .strict();

const dataSourceKindSchema = z.enum([
  "AzureActivityLog",
  "ChangeTrackingPath",
  "ChangeTrackingDefaultPath",
  "ChangeTrackingDefaultRegistry",
  "ChangeTrackingCustomRegistry",
  "CustomLog",
  "CustomLogCollection",
  "GenericDataSource",
  "IISLogs",
  "LinuxPerformanceObject",
  "LinuxPerformanceCollection",
  "LinuxSyslog",
  "LinuxSyslogCollection",
  "WindowsEvent",
  "WindowsPerformanceCounter",
]);

const dataSourceSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    tags: z.record(z.string()).optional(),
    eTag: z.string().optional().describe("The ETag of the data source"),
    kind: dataSourceKindSchema.describe("The kind of the DataSource"),
    properties: z.record(z.unknown()).describe("JSON object of datasource properties"),
  })
  .strict();

const linkedServiceSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: z
      .object({
        resourceId: z.string().min(1).describe("The resource id that will be linked to the workspace"),
      })
      .strict(),
  })
  .strict();

const dataSourceNameSchema = z.string().min(1).describe("Name of the datasource");
const linkedServiceNameSchema = z.string().min(1).describe("Name of the linked service");
const intelligencePackNameSchema = z.string().min(1).describe("The name of the intelligence pack");

const opsSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const subscriptionOnlySchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const workspaceInputSchema = z.object(commonShape).strict();

const workspaceBodyInput = z.object({ ...commonShape, body: workspaceSchema }).strict();

const dataSourceListInput = z
  .object({
    ...commonShape,
    filter: z.string().describe("The filter to apply on the operation, e.g. kind='WindowsEvent'"),
    skiptoken: z
      .string()
      .optional()
      .describe("Starting point of the collection of data source instances"),
  })
  .strict();

const dataSourceItemInput = z
  .object({ ...commonShape, dataSourceName: dataSourceNameSchema })
  .strict();

const dataSourceBodyInput = z
  .object({ ...commonShape, dataSourceName: dataSourceNameSchema, body: dataSourceSchema })
  .strict();

const intelligencePackInput = z
  .object({ ...commonShape, intelligencePackName: intelligencePackNameSchema })
  .strict();

const linkedServiceItemInput = z
  .object({ ...commonShape, linkedServiceName: linkedServiceNameSchema })
  .strict();

const linkedServiceBodyInput = z
  .object({ ...commonShape, linkedServiceName: linkedServiceNameSchema, body: linkedServiceSchema })
  .strict();

type OpsInput = z.infer<typeof opsSchema>;
type SubscriptionInput = z.infer<typeof subscriptionOnlySchema>;
type ResourceGroupInput = z.infer<typeof resourceGroupOnlySchema>;
type WorkspaceInput = z.infer<typeof workspaceInputSchema>;
type WorkspaceBodyInput = z.infer<typeof workspaceBodyInput>;
type DataSourceListInput = z.infer<typeof dataSourceListInput>;
type DataSourceItemInput = z.infer<typeof dataSourceItemInput>;
type DataSourceBodyInput = z.infer<typeof dataSourceBodyInput>;
type IntelligencePackInput = z.infer<typeof intelligencePackInput>;
type LinkedServiceItemInput = z.infer<typeof linkedServiceItemInput>;
type LinkedServiceBodyInput = z.infer<typeof linkedServiceBodyInput>;

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function makeTool<Schema extends z.ZodTypeAny, Out>(
  client: OrchidClient,
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  inputSchema: Schema,
  execute: (c: OrchidClient, parsed: z.infer<Schema>) => Promise<Out>
): McpTool<Schema> {
  return {
    name,
    description,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let parsed: z.infer<Schema>;
      try {
        parsed = inputSchema.parse(input);
      } catch (error) {
        return errorResult(error);
      }
      try {
        return textResult(await execute(client, parsed));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool(
      client,
      "operations_list",
      "Lists all of the available OperationalInsights Rest API operations.",
      "GET",
      "/providers/Microsoft.OperationalInsights/operations",
      "Operations_List",
      opsSchema,
      (c: OrchidClient, p: OpsInput): Promise<OperationListResult> => c.listOperations(p)
    ),
    makeTool(
      client,
      "workspaces_list",
      "Gets the workspaces in a subscription.",
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.OperationalInsights/workspaces",
      "Workspaces_List",
      subscriptionOnlySchema,
      (c: OrchidClient, p: SubscriptionInput): Promise<WorkspaceListResult> => c.listWorkspaces(p)
    ),
    makeTool(
      client,
      "workspaces_list_by_resource_group",
      "Gets workspaces in a resource group.",
      "GET",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces",
      "Workspaces_ListByResourceGroup",
      resourceGroupOnlySchema,
      (c: OrchidClient, p: ResourceGroupInput): Promise<WorkspaceListResult> =>
        c.listWorkspacesByResourceGroup(p)
    ),
    makeTool(
      client,
      "workspaces_get",
      "Gets a workspace instance.",
      "GET",
      WS_BASE,
      "Workspaces_Get",
      workspaceInputSchema,
      (c: OrchidClient, p: WorkspaceInput): Promise<Workspace> => c.getWorkspace(p)
    ),
    makeTool(
      client,
      "workspaces_delete",
      "Deletes a workspace instance.",
      "DELETE",
      WS_BASE,
      "Workspaces_Delete",
      workspaceInputSchema,
      (c: OrchidClient, p: WorkspaceInput): Promise<void> => c.deleteWorkspace(p)
    ),
    makeTool(
      client,
      "workspaces_update",
      "Updates a workspace.",
      "PATCH",
      WS_BASE,
      "Workspaces_Update",
      workspaceBodyInput,
      (c: OrchidClient, p: WorkspaceBodyInput): Promise<Workspace> => c.updateWorkspace(p)
    ),
    makeTool(
      client,
      "workspaces_create_or_update",
      "Create or update a workspace.",
      "PUT",
      WS_BASE,
      "Workspaces_CreateOrUpdate",
      workspaceBodyInput,
      (c: OrchidClient, p: WorkspaceBodyInput): Promise<Workspace> =>
        c.createOrUpdateWorkspace(p)
    ),
    makeTool(
      client,
      "data_sources_list_by_workspace",
      "Gets the first page of data source instances in a workspace with the link to the next page.",
      "GET",
      `${WS_BASE}/dataSources`,
      "DataSources_ListByWorkspace",
      dataSourceListInput,
      (c: OrchidClient, p: DataSourceListInput): Promise<DataSourceListResult> =>
        c.listDataSources(p)
    ),
    makeTool(
      client,
      "data_sources_get",
      "Gets a datasource instance.",
      "GET",
      `${WS_BASE}/dataSources/{dataSourceName}`,
      "DataSources_Get",
      dataSourceItemInput,
      (c: OrchidClient, p: DataSourceItemInput): Promise<DataSource> => c.getDataSource(p)
    ),
    makeTool(
      client,
      "data_sources_delete",
      "Deletes a data source instance.",
      "DELETE",
      `${WS_BASE}/dataSources/{dataSourceName}`,
      "DataSources_Delete",
      dataSourceItemInput,
      (c: OrchidClient, p: DataSourceItemInput): Promise<void> => c.deleteDataSource(p)
    ),
    makeTool(
      client,
      "data_sources_create_or_update",
      "Create or update a data source.",
      "PUT",
      `${WS_BASE}/dataSources/{dataSourceName}`,
      "DataSources_CreateOrUpdate",
      dataSourceBodyInput,
      (c: OrchidClient, p: DataSourceBodyInput): Promise<DataSource> =>
        c.createOrUpdateDataSource(p)
    ),
    makeTool(
      client,
      "workspaces_list_intelligence_packs",
      "Lists all the intelligence packs possible and whether they are enabled or disabled for a workspace.",
      "GET",
      `${WS_BASE}/intelligencePacks`,
      "Workspaces_ListIntelligencePacks",
      workspaceInputSchema,
      (c: OrchidClient, p: WorkspaceInput): Promise<IntelligencePack[]> =>
        c.listIntelligencePacks(p)
    ),
    makeTool(
      client,
      "workspaces_disable_intelligence_pack",
      "Disables an intelligence pack for a given workspace.",
      "POST",
      `${WS_BASE}/intelligencePacks/{intelligencePackName}/Disable`,
      "Workspaces_DisableIntelligencePack",
      intelligencePackInput,
      (c: OrchidClient, p: IntelligencePackInput): Promise<void> => c.disableIntelligencePack(p)
    ),
    makeTool(
      client,
      "workspaces_enable_intelligence_pack",
      "Enables an intelligence pack for a given workspace.",
      "POST",
      `${WS_BASE}/intelligencePacks/{intelligencePackName}/Enable`,
      "Workspaces_EnableIntelligencePack",
      intelligencePackInput,
      (c: OrchidClient, p: IntelligencePackInput): Promise<void> => c.enableIntelligencePack(p)
    ),
    makeTool(
      client,
      "linked_services_list_by_workspace",
      "Gets the linked services instances in a workspace.",
      "GET",
      `${WS_BASE}/linkedServices`,
      "LinkedServices_ListByWorkspace",
      workspaceInputSchema,
      (c: OrchidClient, p: WorkspaceInput): Promise<LinkedServiceListResult> =>
        c.listLinkedServices(p)
    ),
    makeTool(
      client,
      "linked_services_get",
      "Gets a linked service instance.",
      "GET",
      `${WS_BASE}/linkedServices/{linkedServiceName}`,
      "LinkedServices_Get",
      linkedServiceItemInput,
      (c: OrchidClient, p: LinkedServiceItemInput): Promise<LinkedService> =>
        c.getLinkedService(p)
    ),
    makeTool(
      client,
      "linked_services_delete",
      "Deletes a linked service instance.",
      "DELETE",
      `${WS_BASE}/linkedServices/{linkedServiceName}`,
      "LinkedServices_Delete",
      linkedServiceItemInput,
      (c: OrchidClient, p: LinkedServiceItemInput): Promise<void> => c.deleteLinkedService(p)
    ),
    makeTool(
      client,
      "linked_services_create_or_update",
      "Create or update a linked service.",
      "PUT",
      `${WS_BASE}/linkedServices/{linkedServiceName}`,
      "LinkedServices_CreateOrUpdate",
      linkedServiceBodyInput,
      (c: OrchidClient, p: LinkedServiceBodyInput): Promise<LinkedService> =>
        c.createOrUpdateLinkedService(p)
    ),
    makeTool(
      client,
      "workspaces_list_management_groups",
      "Gets a list of management groups connected to a workspace.",
      "GET",
      `${WS_BASE}/managementGroups`,
      "Workspaces_ListManagementGroups",
      workspaceInputSchema,
      (c: OrchidClient, p: WorkspaceInput): Promise<WorkspaceListManagementGroupsResult> =>
        c.listManagementGroups(p)
    ),
    makeTool(
      client,
      "workspaces_get_shared_keys",
      "Gets the shared keys for a workspace.",
      "POST",
      `${WS_BASE}/sharedKeys`,
      "Workspaces_GetSharedKeys",
      workspaceInputSchema,
      (c: OrchidClient, p: WorkspaceInput): Promise<SharedKeys> => c.getSharedKeys(p)
    ),
    makeTool(
      client,
      "workspaces_list_usages",
      "Gets a list of usage metrics for a workspace.",
      "GET",
      `${WS_BASE}/usages`,
      "Workspaces_ListUsages",
      workspaceInputSchema,
      (c: OrchidClient, p: WorkspaceInput): Promise<WorkspaceListUsagesResult> =>
        c.listUsages(p)
    ),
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
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
