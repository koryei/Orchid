import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Dashboard,
  type DashboardListResult,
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

/** Semantic MCP server exposing every operation of the Azure Portal Dashboards API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-portal-2018-10-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_LIST_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Portal/dashboards";
const RESOURCE_GROUP_LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Portal/dashboards";
const DASHBOARD_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Portal/dashboards/{dashboardName}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The Azure subscription ID, a GUID-formatted string");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-10-01-preview)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const dashboardNameSchema = z
  .string()
  .min(3)
  .max(64)
  .describe("The name of the dashboard");

const metadataSchema = z.record(z.unknown()).describe("Arbitrary dashboard metadata");

const positionSchema = z
  .object({
    colSpan: z.number().describe("The dashboard's part column span"),
    rowSpan: z.number().describe("The dashboard's part row span"),
    x: z.number().describe("The dashboard's part x coordinate"),
    y: z.number().describe("The dashboard's part y coordinate"),
    metadata: metadataSchema.optional(),
  })
  .strict();

const partSchema = z
  .object({
    position: positionSchema,
    metadata: metadataSchema.optional(),
  })
  .strict();

const lensSchema = z
  .object({
    order: z.number().int().describe("The lens order"),
    parts: z.record(partSchema).describe("The dashboard parts"),
    metadata: metadataSchema.optional(),
  })
  .strict();

const propertiesSchema = z
  .object({
    lenses: z.record(lensSchema).optional().describe("The dashboard lenses"),
    metadata: metadataSchema.optional(),
  })
  .strict();

const dashboardSchema = z
  .object({
    location: z.string().min(1).describe("Resource location"),
    properties: propertiesSchema.optional(),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    id: z.string().optional().describe("Resource Id (read-only)"),
    name: z.string().optional().describe("Resource name (read-only)"),
    type: z.string().optional().describe("Resource type (read-only)"),
  })
  .strict();

const patchableDashboardSchema = z
  .object({
    properties: propertiesSchema.optional(),
    tags: z.record(z.string()).optional().describe("Resource tags"),
  })
  .strict();

const operationsSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const dashboardRefSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dashboardName: dashboardNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dashboardName: dashboardNameSchema,
    dashboard: dashboardSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dashboardName: dashboardNameSchema,
    dashboard: patchableDashboardSchema,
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
      name: "operations_list",
      description: "List all operations available on Microsoft Portal resource provider.",
      method: "GET",
      path: "/providers/Microsoft.Portal/operations",
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (parsed): Promise<ResourceProviderOperationList> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "dashboards_list_by_subscription",
      description: "Gets all the dashboards within a subscription.",
      method: "GET",
      path: SUBSCRIPTION_LIST_PATH,
      operationId: "Dashboards_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<DashboardListResult> =>
          client.listBySubscription({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "dashboards_list_by_resource_group",
      description: "Gets all the dashboards within a resource group.",
      method: "GET",
      path: RESOURCE_GROUP_LIST_PATH,
      operationId: "Dashboards_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<DashboardListResult> =>
          client.listByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "dashboards_delete",
      description: "Deletes the dashboard.",
      method: "DELETE",
      path: DASHBOARD_PATH,
      operationId: "Dashboards_Delete",
      inputSchema: dashboardRefSchema,
      handler: (input) =>
        run(dashboardRefSchema, input, async (parsed): Promise<null> => {
          await client.deleteDashboard(
            { resourceGroupName: parsed.resourceGroupName, dashboardName: parsed.dashboardName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "dashboards_get",
      description: "Gets the dashboard.",
      method: "GET",
      path: DASHBOARD_PATH,
      operationId: "Dashboards_Get",
      inputSchema: dashboardRefSchema,
      handler: (input) =>
        run(dashboardRefSchema, input, async (parsed): Promise<Dashboard> =>
          client.get(
            { resourceGroupName: parsed.resourceGroupName, dashboardName: parsed.dashboardName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "dashboards_update",
      description: "Updates an existing dashboard.",
      method: "PATCH",
      path: DASHBOARD_PATH,
      operationId: "Dashboards_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<Dashboard> => {
          const body: PatchableDashboard = parsed.dashboard;
          return client.update(
            { resourceGroupName: parsed.resourceGroupName, dashboardName: parsed.dashboardName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "dashboards_create_or_update",
      description: "Creates or updates a dashboard.",
      method: "PUT",
      path: DASHBOARD_PATH,
      operationId: "Dashboards_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<Dashboard> => {
          const body: Dashboard = parsed.dashboard;
          return client.createOrUpdate(
            { resourceGroupName: parsed.resourceGroupName, dashboardName: parsed.dashboardName },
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
