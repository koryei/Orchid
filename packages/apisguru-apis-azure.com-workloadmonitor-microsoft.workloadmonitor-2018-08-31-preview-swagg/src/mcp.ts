import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Component,
  type ComponentsCollection,
  type ErrorResponse,
  type Monitor,
  type MonitorInstance,
  type MonitorInstancesCollection,
  type MonitorsCollection,
  type NotificationSetting,
  type NotificationSettingsCollection,
  type OperationListResult,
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

/** Semantic MCP server exposing every operation of the Workload Monitor API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-workloadmonitor-microsoft.workloadmonitor-2018-08-31-preview-swagg";
const SERVER_VERSION = "2018-08-31-preview";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The ID of the target subscription, e.g. a7f23fdb-e626-4f95-89aa-3a360a90861e");

const resourceGroupSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group. The name is case insensitive.");

const resourceNamespaceSchema = z.string().min(1).describe("The Namespace of the resource, e.g. Microsoft.Compute");

const resourceTypeSchema = z.string().min(1).describe("The type of the resource, e.g. virtualMachines");

const resourceNameSchema = z.string().min(1).describe("Name of the resource, e.g. Canary-WLI-2");

const scopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupSchema,
  resourceNamespace: resourceNamespaceSchema,
  resourceType: resourceTypeSchema,
  resourceName: resourceNameSchema,
};

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("api-version query parameter; defaults to 2018-08-31-preview");

const listQueryShape = {
  apiVersion: apiVersionSchema,
  select: z.string().optional().describe("$select OData query parameter"),
  filter: z.string().optional().describe("$filter OData query parameter"),
  apply: z.string().optional().describe("$apply OData query parameter"),
  orderby: z.string().optional().describe("$orderby OData query parameter"),
  expand: z.string().optional().describe("$expand OData query parameter"),
  top: z.number().int().positive().optional().describe("$top OData query parameter"),
  skiptoken: z.string().optional().describe("$skiptoken continuation token for paged results"),
};

const getQueryShape = {
  apiVersion: apiVersionSchema,
  select: z.string().optional().describe("$select OData query parameter"),
  expand: z.string().optional().describe("$expand OData query parameter"),
};

const operationsInputSchema = z
  .object({ apiVersion: apiVersionSchema, skiptoken: z.string().optional().describe("Continuation token") })
  .strict();

const summaryInputSchema = z.object({ subscriptionId: subscriptionIdSchema, ...listQueryShape }).strict();

const listByResourceInputSchema = z.object({ ...scopeShape, ...listQueryShape }).strict();

const componentGetInputSchema = z
  .object({
    ...scopeShape,
    componentId: z.string().min(1).describe("The component identifier"),
    ...getQueryShape,
  })
  .strict();

const monitorInstanceGetInputSchema = z
  .object({
    ...scopeShape,
    monitorInstanceId: z.string().min(1).describe("The monitor instance identifier"),
    ...getQueryShape,
  })
  .strict();

const monitorGetInputSchema = z
  .object({
    ...scopeShape,
    monitorId: z.string().min(1).describe("Monitor Id"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const monitorUpdateInputSchema = z
  .object({
    ...scopeShape,
    monitorId: z.string().min(1).describe("Monitor Id"),
    apiVersion: apiVersionSchema,
    body: z
      .record(z.unknown())
      .describe("Body of the Monitor PATCH object, e.g. { properties: { monitorState: 'Enabled' } }"),
  })
  .strict();

const notificationSettingGetInputSchema = z
  .object({
    ...scopeShape,
    notificationSettingName: z.string().min(1).describe("Name of the notification setting"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const notificationSettingPutInputSchema = z
  .object({
    ...scopeShape,
    notificationSettingName: z.string().min(1).describe("Name of the notification setting"),
    apiVersion: apiVersionSchema,
    body: z
      .record(z.unknown())
      .describe("Body of the NotificationSetting PUT object, e.g. { properties: { enabled: true } }"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const body = error instanceof ApiError ? (error.body as ErrorResponse | undefined) : undefined;
  const detail = body?.error?.message ? ` ${body.error.message}` : "";
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}${detail}` : message }],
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
      name: "workload_monitor_list_operations",
      description:
        "Gets the details of all operations possible on the resource provider (GET /providers/Microsoft.WorkloadMonitor/operations).",
      method: "GET",
      path: "/providers/Microsoft.WorkloadMonitor/operations",
      operationId: "Operations_List",
      inputSchema: operationsInputSchema,
      handler: (input) =>
        run(operationsInputSchema, input, async (parsed): Promise<OperationListResult> =>
          client.listOperations({ apiVersion: parsed.apiVersion, skiptoken: parsed.skiptoken })
        ),
    },
    {
      name: "workload_monitor_list_components_summary",
      description:
        "Get subscription wide details of components (GET /subscriptions/{subscriptionId}/providers/Microsoft.WorkloadMonitor/componentsSummary).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.WorkloadMonitor/componentsSummary",
      operationId: "ComponentsSummary_List",
      inputSchema: summaryInputSchema,
      handler: (input) =>
        run(summaryInputSchema, input, async (parsed): Promise<ComponentsCollection> =>
          client.listComponentsSummary(parsed)
        ),
    },
    {
      name: "workload_monitor_list_monitor_instances_summary",
      description:
        "Get subscription wide health instances (GET /subscriptions/{subscriptionId}/providers/Microsoft.WorkloadMonitor/monitorInstancesSummary).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.WorkloadMonitor/monitorInstancesSummary",
      operationId: "MonitorInstancesSummary_List",
      inputSchema: summaryInputSchema,
      handler: (input) =>
        run(summaryInputSchema, input, async (parsed): Promise<MonitorInstancesCollection> =>
          client.listMonitorInstancesSummary(parsed)
        ),
    },
    {
      name: "workload_monitor_list_components_by_resource",
      description:
        "Get list of components for a resource (GET .../providers/Microsoft.WorkloadMonitor/components).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/components",
      operationId: "Components_ListByResource",
      inputSchema: listByResourceInputSchema,
      handler: (input) =>
        run(listByResourceInputSchema, input, async (parsed): Promise<ComponentsCollection> =>
          client.listComponentsByResource(parsed)
        ),
    },
    {
      name: "workload_monitor_get_component",
      description:
        "Get details of a component (GET .../providers/Microsoft.WorkloadMonitor/components/{componentId}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/components/{componentId}",
      operationId: "Components_Get",
      inputSchema: componentGetInputSchema,
      handler: (input) =>
        run(componentGetInputSchema, input, async (parsed): Promise<Component> => client.getComponent(parsed)),
    },
    {
      name: "workload_monitor_list_monitor_instances_by_resource",
      description:
        "Get list of monitor instances for a resource (GET .../providers/Microsoft.WorkloadMonitor/monitorInstances).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/monitorInstances",
      operationId: "MonitorInstances_ListByResource",
      inputSchema: listByResourceInputSchema,
      handler: (input) =>
        run(listByResourceInputSchema, input, async (parsed): Promise<MonitorInstancesCollection> =>
          client.listMonitorInstancesByResource(parsed)
        ),
    },
    {
      name: "workload_monitor_get_monitor_instance",
      description:
        "Get details of a monitorInstance (GET .../providers/Microsoft.WorkloadMonitor/monitorInstances/{monitorInstanceId}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/monitorInstances/{monitorInstanceId}",
      operationId: "MonitorInstances_Get",
      inputSchema: monitorInstanceGetInputSchema,
      handler: (input) =>
        run(monitorInstanceGetInputSchema, input, async (parsed): Promise<MonitorInstance> =>
          client.getMonitorInstance(parsed)
        ),
    },
    {
      name: "workload_monitor_list_monitors_by_resource",
      description: "Get list of a monitors of a resource (GET .../providers/Microsoft.WorkloadMonitor/monitors).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/monitors",
      operationId: "Monitors_ListByResource",
      inputSchema: listByResourceInputSchema,
      handler: (input) =>
        run(listByResourceInputSchema, input, async (parsed): Promise<MonitorsCollection> =>
          client.listMonitorsByResource(parsed)
        ),
    },
    {
      name: "workload_monitor_get_monitor",
      description: "Get details of a single monitor (GET .../providers/Microsoft.WorkloadMonitor/monitors/{monitorId}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/monitors/{monitorId}",
      operationId: "Monitors_Get",
      inputSchema: monitorGetInputSchema,
      handler: (input) => run(monitorGetInputSchema, input, async (parsed): Promise<Monitor> => client.getMonitor(parsed)),
    },
    {
      name: "workload_monitor_update_monitor",
      description:
        "Update a Monitor's configuration (PATCH .../providers/Microsoft.WorkloadMonitor/monitors/{monitorId}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/monitors/{monitorId}",
      operationId: "Monitors_Update",
      inputSchema: monitorUpdateInputSchema,
      handler: (input) =>
        run(monitorUpdateInputSchema, input, async (parsed): Promise<Monitor> =>
          client.updateMonitor({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceNamespace: parsed.resourceNamespace,
            resourceType: parsed.resourceType,
            resourceName: parsed.resourceName,
            monitorId: parsed.monitorId,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "workload_monitor_list_notification_settings",
      description:
        "Get list of notification settings for a resource (GET .../providers/Microsoft.WorkloadMonitor/notificationSettings).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/notificationSettings",
      operationId: "NotificationSettings_ListByResource",
      inputSchema: listByResourceInputSchema,
      handler: (input) =>
        run(listByResourceInputSchema, input, async (parsed): Promise<NotificationSettingsCollection> =>
          client.listNotificationSettings(parsed)
        ),
    },
    {
      name: "workload_monitor_get_notification_setting",
      description:
        "Get a notification setting for a resource (GET .../providers/Microsoft.WorkloadMonitor/notificationSettings/{notificationSettingName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/notificationSettings/{notificationSettingName}",
      operationId: "NotificationSettings_Get",
      inputSchema: notificationSettingGetInputSchema,
      handler: (input) =>
        run(notificationSettingGetInputSchema, input, async (parsed): Promise<NotificationSetting> =>
          client.getNotificationSetting(parsed)
        ),
    },
    {
      name: "workload_monitor_put_notification_setting",
      description:
        "Update notification settings for a resource (PUT .../providers/Microsoft.WorkloadMonitor/notificationSettings/{notificationSettingName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.WorkloadMonitor/notificationSettings/{notificationSettingName}",
      operationId: "NotificationSettings_Update",
      inputSchema: notificationSettingPutInputSchema,
      handler: (input) =>
        run(notificationSettingPutInputSchema, input, async (parsed): Promise<NotificationSetting> =>
          client.putNotificationSetting({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceNamespace: parsed.resourceNamespace,
            resourceType: parsed.resourceType,
            resourceName: parsed.resourceName,
            notificationSettingName: parsed.notificationSettingName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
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

export type { Component, Monitor, MonitorInstance, NotificationSetting };
