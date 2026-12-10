import { z } from "zod";
import {
  ApiError,
  SecurityAlertsClient,
  type Alert,
  type AlertList,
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

/** Semantic MCP server exposing every operation of the Azure Security Alerts API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-security-alerts-2015-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .regex(
    /^[0-9A-Fa-f]{8}-([0-9A-Fa-f]{4}-){3}[0-9A-Fa-f]{12}$/,
    "subscriptionId must be a GUID"
  )
  .describe("Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()_]+$/, "resourceGroupName must match ^[-\\w\\._\\(\\)]+$")
  .describe("The name of the resource group within the user's subscription.");
const ascLocationSchema = z
  .string()
  .min(1)
  .describe("The location where ASC stores the data of the subscription.");
const alertNameSchema = z.string().min(1).describe("Name of the alert object.");

const odataSchema = {
  filter: z.string().optional().describe("OData filter. Optional."),
  select: z.string().optional().describe("OData select. Optional."),
  expand: z.string().optional().describe("OData expand. Optional."),
};

const subscriptionListSchema = z
  .object({ subscriptionId: subscriptionIdSchema, ...odataSchema })
  .strict();

const subscriptionAlertSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    ascLocation: ascLocationSchema,
    alertName: alertNameSchema,
  })
  .strict();

const resourceGroupListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ...odataSchema,
  })
  .strict();

const resourceGroupRegionListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ascLocation: ascLocationSchema,
    ...odataSchema,
  })
  .strict();

const resourceGroupAlertSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ascLocation: ascLocationSchema,
    alertName: alertNameSchema,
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
export function createMcpTools(client: SecurityAlertsClient): readonly McpTool[] {
  return [
    {
      name: "alerts_list",
      description: "List all the alerts that are associated with the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/alerts",
      operationId: "Alerts_List",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(
          subscriptionListSchema,
          input,
          async (parsed): Promise<AlertList> =>
            client.listAlerts(parsed.subscriptionId, {
              filter: parsed.filter,
              select: parsed.select,
              expand: parsed.expand,
            })
        ),
    },
    {
      name: "alerts_list_subscription_level_by_region",
      description:
        "List all the alerts that are associated with the subscription that are stored in a specific location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts",
      operationId: "Alerts_ListSubscriptionLevelAlertsByRegion",
      inputSchema: z.object({ subscriptionId: subscriptionIdSchema, ascLocation: ascLocationSchema, ...odataSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId: subscriptionIdSchema, ascLocation: ascLocationSchema, ...odataSchema }).strict(),
          input,
          async (parsed): Promise<AlertList> =>
            client.listSubscriptionLevelAlertsByRegion(parsed.subscriptionId, parsed.ascLocation, {
              filter: parsed.filter,
              select: parsed.select,
              expand: parsed.expand,
            })
        ),
    },
    {
      name: "alerts_get_subscription_level_alert",
      description: "Get an alert that is associated with a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}",
      operationId: "Alerts_GetSubscriptionLevelAlert",
      inputSchema: subscriptionAlertSchema,
      handler: (input) =>
        run(
          subscriptionAlertSchema,
          input,
          async (parsed): Promise<Alert> =>
            client.getSubscriptionLevelAlert(parsed.subscriptionId, parsed.ascLocation, parsed.alertName)
        ),
    },
    {
      name: "alerts_dismiss_subscription_level_alert",
      description: "Update the alert's state to dismissed at subscription level.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/dismiss",
      operationId: "Alerts_UpdateSubscriptionLevelAlertStateToDismiss",
      inputSchema: subscriptionAlertSchema,
      handler: (input) =>
        run(subscriptionAlertSchema, input, async (parsed): Promise<null> => {
          await client.dismissSubscriptionLevelAlert(parsed.subscriptionId, parsed.ascLocation, parsed.alertName);
          return null;
        }),
    },
    {
      name: "alerts_reactivate_subscription_level_alert",
      description: "Update the alert's state to reactivated at subscription level.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/reactivate",
      operationId: "Alerts_UpdateSubscriptionLevelAlertStateToReactivate",
      inputSchema: subscriptionAlertSchema,
      handler: (input) =>
        run(subscriptionAlertSchema, input, async (parsed): Promise<null> => {
          await client.reactivateSubscriptionLevelAlert(parsed.subscriptionId, parsed.ascLocation, parsed.alertName);
          return null;
        }),
    },
    {
      name: "alerts_list_by_resource_group",
      description: "List all the alerts that are associated with the resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/alerts",
      operationId: "Alerts_ListByResourceGroup",
      inputSchema: resourceGroupListSchema,
      handler: (input) =>
        run(
          resourceGroupListSchema,
          input,
          async (parsed): Promise<AlertList> =>
            client.listAlertsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, {
              filter: parsed.filter,
              select: parsed.select,
              expand: parsed.expand,
            })
        ),
    },
    {
      name: "alerts_list_resource_group_level_by_region",
      description:
        "List all the alerts that are associated with the resource group that are stored in a specific location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts",
      operationId: "Alerts_ListResourceGroupLevelAlertsByRegion",
      inputSchema: resourceGroupRegionListSchema,
      handler: (input) =>
        run(
          resourceGroupRegionListSchema,
          input,
          async (parsed): Promise<AlertList> =>
            client.listResourceGroupLevelAlertsByRegion(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.ascLocation,
              { filter: parsed.filter, select: parsed.select, expand: parsed.expand }
            )
        ),
    },
    {
      name: "alerts_get_resource_group_level_alert",
      description: "Get an alert that is associated with a resource group or a resource in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}",
      operationId: "Alerts_GetResourceGroupLevelAlerts",
      inputSchema: resourceGroupAlertSchema,
      handler: (input) =>
        run(
          resourceGroupAlertSchema,
          input,
          async (parsed): Promise<Alert> =>
            client.getResourceGroupLevelAlert(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.ascLocation,
              parsed.alertName
            )
        ),
    },
    {
      name: "alerts_dismiss_resource_group_level_alert",
      description: "Update the alert's state to dismissed at resource group level.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/dismiss",
      operationId: "Alerts_UpdateResourceGroupLevelAlertStateToDismiss",
      inputSchema: resourceGroupAlertSchema,
      handler: (input) =>
        run(resourceGroupAlertSchema, input, async (parsed): Promise<null> => {
          await client.dismissResourceGroupLevelAlert(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.ascLocation,
            parsed.alertName
          );
          return null;
        }),
    },
    {
      name: "alerts_reactivate_resource_group_level_alert",
      description: "Update the alert's state to reactivated at resource group level.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/reactivate",
      operationId: "Alerts_UpdateResourceGroupLevelAlertStateToReactivate",
      inputSchema: resourceGroupAlertSchema,
      handler: (input) =>
        run(resourceGroupAlertSchema, input, async (parsed): Promise<null> => {
          await client.reactivateResourceGroupLevelAlert(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.ascLocation,
            parsed.alertName
          );
          return null;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SecurityAlertsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SecurityAlertsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SecurityAlertsClient());
