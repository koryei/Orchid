import { z } from "zod";
import {
  ApiError,
  PortalClient,
  type Dashboard,
  type DashboardListResult,
  type DashboardProperties,
  type PatchableDashboard,
  type ResourceProviderOperationList,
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

/** Semantic MCP server exposing every operation of the Azure Portal API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-portal-2019-01-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const dashboardNameSchema = z.string().min(3).max(64).describe("The name of the dashboard.");

const metadataMapSchema = z.record(z.record(z.unknown())).describe("Free-form metadata keyed by name.");

const partPositionSchema = z
  .object({
    colSpan: z.number().optional().describe("The dashboard's part column span."),
    metadata: metadataMapSchema.optional(),
    rowSpan: z.number().optional().describe("The dashboard's part row span."),
    x: z.number().optional().describe("The dashboard's part x coordinate."),
    y: z.number().optional().describe("The dashboard's part y coordinate."),
  })
  .strict();

const partSchema = z
  .object({
    metadata: metadataMapSchema.optional(),
    position: partPositionSchema.optional().describe("The dashboard's part position."),
  })
  .strict();

const lensSchema = z
  .object({
    metadata: metadataMapSchema.optional(),
    order: z.number().int().optional().describe("The lens order."),
    parts: z.record(partSchema).optional().describe("The dashboard parts."),
  })
  .strict();

const dashboardPropertiesSchema: z.ZodType<DashboardProperties> = z
  .object({
    lenses: z.record(lensSchema).optional().describe("The dashboard lenses."),
    metadata: metadataMapSchema.optional(),
  })
  .strict();

const dashboardSchema: z.ZodType<Dashboard> = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    location: z.string().min(1).describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    properties: dashboardPropertiesSchema.optional(),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
  })
  .strict();

const patchableDashboardSchema: z.ZodType<PatchableDashboard> = z
  .object({
    properties: dashboardPropertiesSchema.optional(),
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const listOperationsSchema = z.object({}).strict();

const subscriptionScopeSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
  })
  .strict();

const dashboardKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dashboardName: dashboardNameSchema,
  })
  .strict();

const createDashboardSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dashboardName: dashboardNameSchema,
    body: dashboardSchema.describe("The parameters required to create or update a dashboard."),
  })
  .strict();

const updateDashboardSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dashboardName: dashboardNameSchema,
    body: patchableDashboardSchema.describe("The updatable fields of a dashboard."),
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
export function createMcpTools(client: PortalClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all the available Microsoft Portal REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.Portal/operations",
      operationId: "Operations_List",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(
          listOperationsSchema,
          input,
          async (): Promise<ResourceProviderOperationList> => client.listOperations()
        ),
    },
    {
      name: "dashboards_list_by_subscription",
      description: "Gets all the dashboards within a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Portal/dashboards",
      operationId: "Dashboards_ListBySubscription",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(
          subscriptionScopeSchema,
          input,
          async (parsed): Promise<DashboardListResult> =>
            client.listDashboardsBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "dashboards_list_by_resource_group",
      description: "Gets all the dashboards within a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Portal/dashboards",
      operationId: "Dashboards_ListByResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(
          resourceGroupScopeSchema,
          input,
          async (parsed): Promise<DashboardListResult> =>
            client.listDashboardsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "dashboards_delete",
      description: "Deletes the dashboard.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Portal/dashboards/{dashboardName}",
      operationId: "Dashboards_Delete",
      inputSchema: dashboardKeySchema,
      handler: (input) =>
        run(dashboardKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteDashboard(parsed.subscriptionId, parsed.resourceGroupName, parsed.dashboardName);
          return null;
        }),
    },
    {
      name: "dashboards_get",
      description: "Gets the dashboard.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Portal/dashboards/{dashboardName}",
      operationId: "Dashboards_Get",
      inputSchema: dashboardKeySchema,
      handler: (input) =>
        run(
          dashboardKeySchema,
          input,
          async (parsed): Promise<Dashboard> =>
            client.getDashboard(parsed.subscriptionId, parsed.resourceGroupName, parsed.dashboardName)
        ),
    },
    {
      name: "dashboards_update",
      description: "Updates an existing dashboard with the supplied patchable fields.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Portal/dashboards/{dashboardName}",
      operationId: "Dashboards_Update",
      inputSchema: updateDashboardSchema,
      handler: (input) =>
        run(
          updateDashboardSchema,
          input,
          async (parsed): Promise<Dashboard> =>
            client.updateDashboard(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.dashboardName,
              parsed.body
            )
        ),
    },
    {
      name: "dashboards_create_or_update",
      description: "Creates or updates a dashboard.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Portal/dashboards/{dashboardName}",
      operationId: "Dashboards_CreateOrUpdate",
      inputSchema: createDashboardSchema,
      handler: (input) =>
        run(
          createDashboardSchema,
          input,
          async (parsed): Promise<Dashboard> =>
            client.createOrUpdateDashboard(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.dashboardName,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PortalClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PortalClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PortalClient());
