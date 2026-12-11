import { z } from "zod";
import {
  ApiError,
  SecurityCenterClient,
  redactSecrets,
  type Alert,
  type AlertList,
  type AllowedConnectionsList,
  type AllowedConnectionsResource,
  type AscLocation,
  type AscLocationList,
  type DiscoveredSecuritySolution,
  type DiscoveredSecuritySolutionList,
  type ExternalSecuritySolution,
  type ExternalSecuritySolutionList,
  type JitNetworkAccessPoliciesList,
  type JitNetworkAccessPolicy,
  type JitNetworkAccessPolicyInitiateRequest,
  type JitNetworkAccessRequest,
  type OperationList,
  type SecurityTask,
  type SecurityTaskList,
  type TopologyList,
  type TopologyResource,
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

/** Semantic MCP server exposing every operation of the Security Center API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-security-2015-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

/** Longest accepted free-form string input (bounds ReDoS and payload size). */
const MAX_INPUT_LENGTH = 2_048;
/** Longest accepted OData expression. */
const MAX_ODATA_LENGTH = 512;
/** Longest error text echoed back to a caller. */
const MAX_ERROR_TEXT = 512;

/** Reject path traversal, encoded separators and control characters. */
const SAFE_SEGMENT = /^(?!.*(?:\.\.|%2e|%2f|%5c|[\\/]|[\u0000-\u001f\u007f]))[^]{1,512}$/;

/**
 * A single-value path parameter: bounded length, no traversal shapes.
 *
 * The regex is linear (anchored lookahead over a fixed alternation), so a
 * multi-megabyte hostile string cannot trigger catastrophic backtracking.
 */
function segmentSchema(description: string): z.ZodString {
  return z
    .string()
    .min(1)
    .max(MAX_INPUT_LENGTH)
    .regex(SAFE_SEGMENT, "Unsafe path parameter value rejected.")
    .describe(description);
}

const subscriptionIdSchema = segmentSchema("Azure subscription ID.");
const ascLocationSchema = segmentSchema("The location where ASC stores the data of the subscription (home region).");
const resourceGroupNameSchema = segmentSchema("The name of the resource group within the user's subscription (case insensitive).");
const alertNameSchema = segmentSchema("Name of the alert object.");
const alertUpdateActionTypeSchema = z.enum(["Dismiss", "Reactivate"]).describe("Type of the action to do on the alert.");
const taskNameSchema = segmentSchema("Name of the task object (a GUID).");
const taskUpdateActionTypeSchema = z
  .enum(["Activate", "Dismiss", "Start", "Resolve", "Close"])
  .describe("Type of the action to do on the task.");
const jitPolicyNameSchema = segmentSchema("Name of a Just-in-Time access configuration policy.");
const jitInitiateTypeSchema = z.enum(["initiate"]).describe("Type of the action to do on the JIT access policy.");
const connectionTypeSchema = z.enum(["Internal", "External"]).describe("The type of allowed connections.");
const discoveredSolutionNameSchema = segmentSchema("Name of a discovered security solution.");
const externalSolutionNameSchema = segmentSchema("Name of an external security solution.");
const topologyResourceNameSchema = segmentSchema("Name of a topology resources collection.");
const filterSchema = z.string().max(MAX_ODATA_LENGTH).optional().describe("OData filter. Optional.");
const selectSchema = z.string().max(MAX_ODATA_LENGTH).optional().describe("OData select. Optional.");
const expandSchema = z.string().max(MAX_ODATA_LENGTH).optional().describe("OData expand. Optional.");

const odataShape = { filter: filterSchema, select: selectSchema, expand: expandSchema };

const emptySchema = z.object({}).strict();
const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();
const subscriptionODataSchema = z.object({ subscriptionId: subscriptionIdSchema, ...odataShape }).strict();
const subscriptionLocationSchema = z
  .object({ subscriptionId: subscriptionIdSchema, ascLocation: ascLocationSchema })
  .strict();
const subscriptionLocationODataSchema = z
  .object({ subscriptionId: subscriptionIdSchema, ascLocation: ascLocationSchema, ...odataShape })
  .strict();
const subscriptionResourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();
const subscriptionResourceGroupODataSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ...odataShape,
  })
  .strict();
const subscriptionResourceGroupLocationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ascLocation: ascLocationSchema,
  })
  .strict();
const subscriptionResourceGroupLocationODataSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ascLocation: ascLocationSchema,
    ...odataShape,
  })
  .strict();

const alertKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    ascLocation: ascLocationSchema,
    alertName: alertNameSchema,
  })
  .strict();

const alertUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    ascLocation: ascLocationSchema,
    alertName: alertNameSchema,
    alertUpdateActionType: alertUpdateActionTypeSchema,
  })
  .strict();

const taskKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    ascLocation: ascLocationSchema,
    taskName: taskNameSchema,
  })
  .strict();

const taskUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    ascLocation: ascLocationSchema,
    taskName: taskNameSchema,
    taskUpdateActionType: taskUpdateActionTypeSchema,
  })
  .strict();

const jitPolicyKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ascLocation: ascLocationSchema,
    jitNetworkAccessPolicyName: jitPolicyNameSchema,
  })
  .strict();

const portNumberSchema = z.number().int().min(0).max(65535).describe("Port number.");

const jitPolicyInitiateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ascLocation: ascLocationSchema,
    jitNetworkAccessPolicyName: jitPolicyNameSchema,
    jitNetworkAccessPolicyInitiateType: jitInitiateTypeSchema,
    body: z
      .object({
        virtualMachines: z
          .array(
            z
              .object({
                id: segmentSchema("Resource ID of the virtual machine that is linked to this policy."),
                ports: z
                  .array(
                    z
                      .object({
                        allowedSourceAddressPrefix: z.string().max(MAX_ODATA_LENGTH).optional().describe("Source of the allowed traffic."),
                        endTimeUtc: z.string().max(64).describe("The time to close the request in UTC."),
                        number: portNumberSchema,
                      })
                      .strict()
                  )
                  .max(64)
                  .describe("The ports to open for the resource with the id."),
              })
              .strict()
          )
          .max(64)
          .describe("A list of virtual machines and ports to open access for."),
      })
      .strict()
      .describe("The request body to initiate JIT access."),
  })
  .strict();

const jitPolicyBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ascLocation: ascLocationSchema,
    jitNetworkAccessPolicyName: jitPolicyNameSchema,
    body: z
      .object({
        id: z.string().max(MAX_INPUT_LENGTH).optional(),
        name: z.string().max(MAX_INPUT_LENGTH).optional(),
        type: z.string().max(MAX_INPUT_LENGTH).optional(),
        kind: z.string().max(MAX_INPUT_LENGTH).optional(),
        location: z.string().max(MAX_INPUT_LENGTH).optional(),
        properties: z
          .object({
            virtualMachines: z
              .array(
                z
                  .object({
                    id: segmentSchema("Resource ID of the virtual machine that is linked to this policy."),
                    ports: z
                      .array(
                        z
                          .object({
                            allowedSourceAddressPrefix: z.string().max(MAX_ODATA_LENGTH).optional(),
                            allowedSourceAddressPrefixes: z.array(z.string().max(MAX_ODATA_LENGTH)).max(32).optional(),
                            maxRequestAccessDuration: z.string().max(64).describe("Maximum duration requests can be made for (ISO 8601)."),
                            number: portNumberSchema,
                            protocol: z.enum(["TCP", "UDP", "*"]),
                          })
                          .strict()
                      )
                      .max(64)
                      .describe("Port configurations for the virtual machine."),
                  })
                  .strict()
              )
              .max(64)
              .describe("Configurations for Microsoft.Compute/virtualMachines resource type."),
          })
          .strict()
          .describe("JIT network access policy properties."),
      })
      .strict()
      .describe("The Just-in-Time access control policy to create."),
  })
  .strict();

const externalSolutionGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ascLocation: ascLocationSchema,
    externalSecuritySolutionsName: externalSolutionNameSchema,
  })
  .strict();

const discoveredSolutionGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ascLocation: ascLocationSchema,
    discoveredSecuritySolutionName: discoveredSolutionNameSchema,
  })
  .strict();

const allowedConnectionsGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ascLocation: ascLocationSchema,
    connectionType: connectionTypeSchema,
  })
  .strict();

const resourceGroupAlertKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ascLocation: ascLocationSchema,
    alertName: alertNameSchema,
  })
  .strict();

const resourceGroupAlertUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ascLocation: ascLocationSchema,
    alertName: alertNameSchema,
    alertUpdateActionType: alertUpdateActionTypeSchema,
  })
  .strict();

const resourceGroupTaskKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ascLocation: ascLocationSchema,
    taskName: taskNameSchema,
  })
  .strict();

const resourceGroupTaskUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ascLocation: ascLocationSchema,
    taskName: taskNameSchema,
    taskUpdateActionType: taskUpdateActionTypeSchema,
  })
  .strict();

const topologyGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ascLocation: ascLocationSchema,
    topologyResourceName: topologyResourceNameSchema,
  })
  .strict();

function truncate(text: string): string {
  return text.length > MAX_ERROR_TEXT ? `${text.slice(0, MAX_ERROR_TEXT)}...` : text;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

/**
 * Convert any thrown value into a bounded, secret-free error result.
 *
 * Only the message is echoed, never the request headers or token, and it is
 * capped so a hostile upstream body cannot flood the caller.
 */
function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = truncate(redactSecrets(raw, TOOL_SECRETS));
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Values that must never be echoed; populated by {@link createMcpTools}. */
const TOOL_SECRETS: (string | undefined)[] = [];

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const message = parsed.error.issues
      .slice(0, 8)
      .map((issue) => truncate(issue.message))
      .join("; ");
    return errorResult(new Error(message));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SecurityCenterClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Exposes all available operations for discovery purposes.",
      method: "GET",
      path: "/providers/Microsoft.Security/operations",
      operationId: "Operations_List",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<OperationList> => client.operationsList()),
    },
    {
      name: "alerts_list",
      description: "List all the alerts that are associated with the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/alerts",
      operationId: "Alerts_List",
      inputSchema: subscriptionODataSchema,
      handler: (input) =>
        run(
          subscriptionODataSchema,
          input,
          async (parsed): Promise<AlertList> =>
            client.alertsList(parsed.subscriptionId, {
              filter: parsed.filter,
              select: parsed.select,
              expand: parsed.expand,
            })
        ),
    },
    {
      name: "allowed_connections_list",
      description: "Gets the list of all possible traffic between resources for the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/allowedConnections",
      operationId: "AllowedConnections_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<AllowedConnectionsList> => client.allowedConnectionsList(parsed.subscriptionId)
        ),
    },
    {
      name: "discovered_security_solutions_list",
      description: "Gets a list of discovered Security Solutions for the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/discoveredSecuritySolutions",
      operationId: "DiscoveredSecuritySolutions_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<DiscoveredSecuritySolutionList> =>
            client.discoveredSecuritySolutionsList(parsed.subscriptionId)
        ),
    },
    {
      name: "external_security_solutions_list",
      description: "Gets a list of external security solutions for the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/externalSecuritySolutions",
      operationId: "ExternalSecuritySolutions_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<ExternalSecuritySolutionList> =>
            client.externalSecuritySolutionsList(parsed.subscriptionId)
        ),
    },
    {
      name: "jit_network_access_policies_list",
      description: "Policies for protecting resources using Just-in-Time access control.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/jitNetworkAccessPolicies",
      operationId: "JitNetworkAccessPolicies_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<JitNetworkAccessPoliciesList> =>
            client.jitNetworkAccessPoliciesList(parsed.subscriptionId)
        ),
    },
    {
      name: "locations_list",
      description: "The location of the responsible ASC of the specific subscription (home region).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations",
      operationId: "Locations_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<AscLocationList> => client.locationsList(parsed.subscriptionId)
        ),
    },
    {
      name: "locations_get",
      description: "Details of a specific location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}",
      operationId: "Locations_Get",
      inputSchema: subscriptionLocationSchema,
      handler: (input) =>
        run(
          subscriptionLocationSchema,
          input,
          async (parsed): Promise<AscLocation> => client.locationsGet(parsed.subscriptionId, parsed.ascLocation)
        ),
    },
    {
      name: "external_security_solutions_list_by_home_region",
      description: "Gets a list of external Security Solutions for the subscription and location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/ExternalSecuritySolutions",
      operationId: "ExternalSecuritySolutions_ListByHomeRegion",
      inputSchema: subscriptionLocationSchema,
      handler: (input) =>
        run(
          subscriptionLocationSchema,
          input,
          async (parsed): Promise<ExternalSecuritySolutionList> =>
            client.externalSecuritySolutionsListByHomeRegion(parsed.subscriptionId, parsed.ascLocation)
        ),
    },
    {
      name: "alerts_list_subscription_level_alerts_by_region",
      description: "List all the alerts that are associated with the subscription that are stored in a specific location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts",
      operationId: "Alerts_ListSubscriptionLevelAlertsByRegion",
      inputSchema: subscriptionLocationODataSchema,
      handler: (input) =>
        run(
          subscriptionLocationODataSchema,
          input,
          async (parsed): Promise<AlertList> =>
            client.alertsListSubscriptionLevelAlertsByRegion(parsed.subscriptionId, parsed.ascLocation, {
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
      inputSchema: alertKeySchema,
      handler: (input) =>
        run(
          alertKeySchema,
          input,
          async (parsed): Promise<Alert> =>
            client.alertsGetSubscriptionLevelAlert(parsed.subscriptionId, parsed.ascLocation, parsed.alertName)
        ),
    },
    {
      name: "alerts_update_subscription_level_alert_state",
      description: "Update the alert's state.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/{alertUpdateActionType}",
      operationId: "Alerts_UpdateSubscriptionLevelAlertState",
      inputSchema: alertUpdateSchema,
      handler: (input) =>
        run(alertUpdateSchema, input, async (parsed): Promise<null> => {
          await client.alertsUpdateSubscriptionLevelAlertState(
            parsed.subscriptionId,
            parsed.ascLocation,
            parsed.alertName,
            parsed.alertUpdateActionType
          );
          return null;
        }),
    },
    {
      name: "allowed_connections_list_by_home_region",
      description: "Gets the list of all possible traffic between resources for the subscription and location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/allowedConnections",
      operationId: "AllowedConnections_ListByHomeRegion",
      inputSchema: subscriptionLocationSchema,
      handler: (input) =>
        run(
          subscriptionLocationSchema,
          input,
          async (parsed): Promise<AllowedConnectionsList> =>
            client.allowedConnectionsListByHomeRegion(parsed.subscriptionId, parsed.ascLocation)
        ),
    },
    {
      name: "discovered_security_solutions_list_by_home_region",
      description: "Gets a list of discovered Security Solutions for the subscription and location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/discoveredSecuritySolutions",
      operationId: "DiscoveredSecuritySolutions_ListByHomeRegion",
      inputSchema: subscriptionLocationSchema,
      handler: (input) =>
        run(
          subscriptionLocationSchema,
          input,
          async (parsed): Promise<DiscoveredSecuritySolutionList> =>
            client.discoveredSecuritySolutionsListByHomeRegion(parsed.subscriptionId, parsed.ascLocation)
        ),
    },
    {
      name: "jit_network_access_policies_list_by_region",
      description: "Policies for protecting resources using Just-in-Time access control for the subscription, location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies",
      operationId: "JitNetworkAccessPolicies_ListByRegion",
      inputSchema: subscriptionLocationSchema,
      handler: (input) =>
        run(
          subscriptionLocationSchema,
          input,
          async (parsed): Promise<JitNetworkAccessPoliciesList> =>
            client.jitNetworkAccessPoliciesListByRegion(parsed.subscriptionId, parsed.ascLocation)
        ),
    },
    {
      name: "tasks_list_by_home_region",
      description: "Recommended tasks that will help improve the security of the subscription proactively.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks",
      operationId: "Tasks_ListByHomeRegion",
      inputSchema: subscriptionLocationODataSchema,
      handler: (input) =>
        run(
          subscriptionLocationODataSchema,
          input,
          async (parsed): Promise<SecurityTaskList> =>
            client.tasksListByHomeRegion(parsed.subscriptionId, parsed.ascLocation, { filter: parsed.filter })
        ),
    },
    {
      name: "tasks_get_subscription_level_task",
      description: "Recommended tasks that will help improve the security of the subscription proactively.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}",
      operationId: "Tasks_GetSubscriptionLevelTask",
      inputSchema: taskKeySchema,
      handler: (input) =>
        run(
          taskKeySchema,
          input,
          async (parsed): Promise<SecurityTask> =>
            client.tasksGetSubscriptionLevelTask(parsed.subscriptionId, parsed.ascLocation, parsed.taskName)
        ),
    },
    {
      name: "tasks_update_subscription_level_task_state",
      description: "Recommended tasks that will help improve the security of the subscription proactively.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}/{taskUpdateActionType}",
      operationId: "Tasks_UpdateSubscriptionLevelTaskState",
      inputSchema: taskUpdateSchema,
      handler: (input) =>
        run(taskUpdateSchema, input, async (parsed): Promise<null> => {
          await client.tasksUpdateSubscriptionLevelTaskState(
            parsed.subscriptionId,
            parsed.ascLocation,
            parsed.taskName,
            parsed.taskUpdateActionType
          );
          return null;
        }),
    },
    {
      name: "topology_list_by_home_region",
      description: "Gets a list that allows to build a topology view of a subscription and location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/topologies",
      operationId: "Topology_ListByHomeRegion",
      inputSchema: subscriptionLocationSchema,
      handler: (input) =>
        run(
          subscriptionLocationSchema,
          input,
          async (parsed): Promise<TopologyList> => client.topologyListByHomeRegion(parsed.subscriptionId, parsed.ascLocation)
        ),
    },
    {
      name: "tasks_list",
      description: "Recommended tasks that will help improve the security of the subscription proactively.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/tasks",
      operationId: "Tasks_List",
      inputSchema: subscriptionODataSchema,
      handler: (input) =>
        run(
          subscriptionODataSchema,
          input,
          async (parsed): Promise<SecurityTaskList> =>
            client.tasksList(parsed.subscriptionId, { filter: parsed.filter })
        ),
    },
    {
      name: "topology_list",
      description: "Gets a list that allows to build a topology view of a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/topologies",
      operationId: "Topology_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<TopologyList> => client.topologyList(parsed.subscriptionId)
        ),
    },
    {
      name: "alerts_list_by_resource_group",
      description: "List all the alerts that are associated with the resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/alerts",
      operationId: "Alerts_ListByResourceGroup",
      inputSchema: subscriptionResourceGroupODataSchema,
      handler: (input) =>
        run(
          subscriptionResourceGroupODataSchema,
          input,
          async (parsed): Promise<AlertList> =>
            client.alertsListByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, {
              filter: parsed.filter,
              select: parsed.select,
              expand: parsed.expand,
            })
        ),
    },
    {
      name: "jit_network_access_policies_list_by_resource_group",
      description: "Policies for protecting resources using Just-in-Time access control for the subscription, location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/jitNetworkAccessPolicies",
      operationId: "JitNetworkAccessPolicies_ListByResourceGroup",
      inputSchema: subscriptionResourceGroupSchema,
      handler: (input) =>
        run(
          subscriptionResourceGroupSchema,
          input,
          async (parsed): Promise<JitNetworkAccessPoliciesList> =>
            client.jitNetworkAccessPoliciesListByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "external_security_solutions_get",
      description: "Gets a specific external Security Solution.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/ExternalSecuritySolutions/{externalSecuritySolutionsName}",
      operationId: "ExternalSecuritySolutions_Get",
      inputSchema: externalSolutionGetSchema,
      handler: (input) =>
        run(
          externalSolutionGetSchema,
          input,
          async (parsed): Promise<ExternalSecuritySolution> =>
            client.externalSecuritySolutionsGet(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.ascLocation,
              parsed.externalSecuritySolutionsName
            )
        ),
    },
    {
      name: "alerts_list_resource_group_level_alerts_by_region",
      description: "List all the alerts that are associated with the resource group that are stored in a specific location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts",
      operationId: "Alerts_ListResourceGroupLevelAlertsByRegion",
      inputSchema: subscriptionResourceGroupLocationODataSchema,
      handler: (input) =>
        run(
          subscriptionResourceGroupLocationODataSchema,
          input,
          async (parsed): Promise<AlertList> =>
            client.alertsListResourceGroupLevelAlertsByRegion(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.ascLocation,
              { filter: parsed.filter, select: parsed.select, expand: parsed.expand }
            )
        ),
    },
    {
      name: "alerts_get_resource_group_level_alerts",
      description: "Get an alert that is associated a resource group or a resource in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}",
      operationId: "Alerts_GetResourceGroupLevelAlerts",
      inputSchema: resourceGroupAlertKeySchema,
      handler: (input) =>
        run(
          resourceGroupAlertKeySchema,
          input,
          async (parsed): Promise<Alert> =>
            client.alertsGetResourceGroupLevelAlerts(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.ascLocation,
              parsed.alertName
            )
        ),
    },
    {
      name: "alerts_update_resource_group_level_alert_state",
      description: "Update the alert's state.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/{alertUpdateActionType}",
      operationId: "Alerts_UpdateResourceGroupLevelAlertState",
      inputSchema: resourceGroupAlertUpdateSchema,
      handler: (input) =>
        run(resourceGroupAlertUpdateSchema, input, async (parsed): Promise<null> => {
          await client.alertsUpdateResourceGroupLevelAlertState(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.ascLocation,
            parsed.alertName,
            parsed.alertUpdateActionType
          );
          return null;
        }),
    },
    {
      name: "allowed_connections_get",
      description: "Gets the list of all possible traffic between resources for the subscription and location, based on connection type.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/allowedConnections/{connectionType}",
      operationId: "AllowedConnections_Get",
      inputSchema: allowedConnectionsGetSchema,
      handler: (input) =>
        run(
          allowedConnectionsGetSchema,
          input,
          async (parsed): Promise<AllowedConnectionsResource> =>
            client.allowedConnectionsGet(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.ascLocation,
              parsed.connectionType
            )
        ),
    },
    {
      name: "discovered_security_solutions_get",
      description: "Gets a specific discovered Security Solution.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/discoveredSecuritySolutions/{discoveredSecuritySolutionName}",
      operationId: "DiscoveredSecuritySolutions_Get",
      inputSchema: discoveredSolutionGetSchema,
      handler: (input) =>
        run(
          discoveredSolutionGetSchema,
          input,
          async (parsed): Promise<DiscoveredSecuritySolution> =>
            client.discoveredSecuritySolutionsGet(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.ascLocation,
              parsed.discoveredSecuritySolutionName
            )
        ),
    },
    {
      name: "jit_network_access_policies_list_by_resource_group_and_region",
      description: "Policies for protecting resources using Just-in-Time access control for the subscription, location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies",
      operationId: "JitNetworkAccessPolicies_ListByResourceGroupAndRegion",
      inputSchema: subscriptionResourceGroupLocationSchema,
      handler: (input) =>
        run(
          subscriptionResourceGroupLocationSchema,
          input,
          async (parsed): Promise<JitNetworkAccessPoliciesList> =>
            client.jitNetworkAccessPoliciesListByResourceGroupAndRegion(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.ascLocation
            )
        ),
    },
    {
      name: "jit_network_access_policies_delete",
      description: "Delete a Just-in-Time access control policy.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}",
      operationId: "JitNetworkAccessPolicies_Delete",
      inputSchema: jitPolicyKeySchema,
      handler: (input) =>
        run(jitPolicyKeySchema, input, async (parsed): Promise<null> => {
          await client.jitNetworkAccessPoliciesDelete(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.ascLocation,
            parsed.jitNetworkAccessPolicyName
          );
          return null;
        }),
    },
    {
      name: "jit_network_access_policies_get",
      description: "Policies for protecting resources using Just-in-Time access control for the subscription, location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}",
      operationId: "JitNetworkAccessPolicies_Get",
      inputSchema: jitPolicyKeySchema,
      handler: (input) =>
        run(
          jitPolicyKeySchema,
          input,
          async (parsed): Promise<JitNetworkAccessPolicy> =>
            client.jitNetworkAccessPoliciesGet(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.ascLocation,
              parsed.jitNetworkAccessPolicyName
            )
        ),
    },
    {
      name: "jit_network_access_policies_create_or_update",
      description: "Create a policy for protecting resources using Just-in-Time access control.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}",
      operationId: "JitNetworkAccessPolicies_CreateOrUpdate",
      inputSchema: jitPolicyBodySchema,
      handler: (input) =>
        run(
          jitPolicyBodySchema,
          input,
          async (parsed): Promise<JitNetworkAccessPolicy> =>
            client.jitNetworkAccessPoliciesCreateOrUpdate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.ascLocation,
              parsed.jitNetworkAccessPolicyName,
              parsed.body
            )
        ),
    },
    {
      name: "jit_network_access_policies_initiate",
      description: "Initiate a JIT access from a specific Just-in-Time policy configuration.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}/{jitNetworkAccessPolicyInitiateType}",
      operationId: "JitNetworkAccessPolicies_Initiate",
      inputSchema: jitPolicyInitiateSchema,
      handler: (input) =>
        run(jitPolicyInitiateSchema, input, async (parsed): Promise<JitNetworkAccessRequest> => {
          const body: JitNetworkAccessPolicyInitiateRequest = parsed.body;
          return client.jitNetworkAccessPoliciesInitiate(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.ascLocation,
            parsed.jitNetworkAccessPolicyName,
            parsed.jitNetworkAccessPolicyInitiateType,
            body
          );
        }),
    },
    {
      name: "tasks_list_by_resource_group",
      description: "Recommended tasks that will help improve the security of the subscription proactively.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/tasks",
      operationId: "Tasks_ListByResourceGroup",
      inputSchema: subscriptionResourceGroupLocationODataSchema,
      handler: (input) =>
        run(
          subscriptionResourceGroupLocationODataSchema,
          input,
          async (parsed): Promise<SecurityTaskList> =>
            client.tasksListByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, parsed.ascLocation, {
              filter: parsed.filter,
            })
        ),
    },
    {
      name: "tasks_get_resource_group_level_task",
      description: "Recommended tasks that will help improve the security of the subscription proactively.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}",
      operationId: "Tasks_GetResourceGroupLevelTask",
      inputSchema: resourceGroupTaskKeySchema,
      handler: (input) =>
        run(
          resourceGroupTaskKeySchema,
          input,
          async (parsed): Promise<SecurityTask> =>
            client.tasksGetResourceGroupLevelTask(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.ascLocation,
              parsed.taskName
            )
        ),
    },
    {
      name: "tasks_update_resource_group_level_task_state",
      description: "Recommended tasks that will help improve the security of the subscription proactively.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}/{taskUpdateActionType}",
      operationId: "Tasks_UpdateResourceGroupLevelTaskState",
      inputSchema: resourceGroupTaskUpdateSchema,
      handler: (input) =>
        run(resourceGroupTaskUpdateSchema, input, async (parsed): Promise<null> => {
          await client.tasksUpdateResourceGroupLevelTaskState(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.ascLocation,
            parsed.taskName,
            parsed.taskUpdateActionType
          );
          return null;
        }),
    },
    {
      name: "topology_get",
      description: "Gets a specific topology component.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/topologies/{topologyResourceName}",
      operationId: "Topology_Get",
      inputSchema: topologyGetSchema,
      handler: (input) =>
        run(
          topologyGetSchema,
          input,
          async (parsed): Promise<TopologyResource> =>
            client.topologyGet(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.ascLocation,
              parsed.topologyResourceName
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SecurityCenterClient): McpServer {
  const tools = createMcpTools(client);
  const byName: ReadonlyMap<string, McpTool> = new Map(tools.map((tool) => [tool.name, tool]));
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
      const tool = byName.get(name);
      if (tool === undefined) {
        return { content: [{ type: "text", text: `Unknown tool: ${truncate(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SecurityCenterClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SecurityCenterClient());
