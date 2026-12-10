import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AppServicePlan,
  type AppServicePlanCollection,
  type AppServicePlanPatchResource,
  type Capability,
  type ClientOptions,
  type CsmUsageQuotaCollection,
  type HybridConnection,
  type HybridConnectionCollection,
  type HybridConnectionKey,
  type HybridConnectionLimits,
  type JsonObject,
  type ResourceCollection,
  type ResourceMetricCollection,
  type ResourceMetricDefinitionCollection,
  type SiteCollection,
  type VnetGateway,
  type VnetInfo,
  type VnetRoute,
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

/** Semantic MCP server exposing every operation of the App Service Plans API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-web-appserviceplans-2018-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const SF_SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.Web/serverfarms";
const SF_RG =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms";
const SF_PLAN = `${SF_RG}/{name}`;
const SF_RELAY = `${SF_PLAN}/hybridConnectionNamespaces/{namespaceName}/relays/{relayName}`;
const SF_VNET = `${SF_PLAN}/virtualNetworkConnections/{vnetName}`;
const SF_ROUTE = `${SF_VNET}/routes/{routeName}`;
const SF_GATEWAY = `${SF_VNET}/gateways/{gatewayName}`;

const subscriptionId = z
  .string()
  .min(1)
  .describe("Your Azure subscription ID. This is a GUID-formatted string.");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of the resource group to which the resource belongs.");
const planName = z.string().min(1).describe("Name of the App Service plan.");
const namespaceName = z.string().min(1).describe("Name of the Service Bus namespace.");
const relayName = z.string().min(1).describe("Name of the Service Bus relay.");
const vnetName = z.string().min(1).describe("Name of the Virtual Network.");
const routeName = z.string().min(1).describe("Name of the Virtual Network route.");
const gatewayName = z
  .string()
  .min(1)
  .describe("Name of the gateway. Only the 'primary' gateway is supported.");
const workerName = z
  .string()
  .min(1)
  .describe("Name of worker machine, which typically starts with RD.");

const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("API version to use for the request. Defaults to 2018-02-01.");

const armEnvelopeShape = {
  id: z.string().optional().describe("Resource Id."),
  kind: z.string().optional().describe("Kind of resource."),
  name: z.string().optional().describe("Resource Name."),
  type: z.string().optional().describe("Resource type."),
  location: z.string().optional().describe("Resource Location."),
  tags: z.record(z.string()).optional().describe("Resource tags."),
};

const planProperties = z
  .record(z.unknown())
  .optional()
  .describe("AppServicePlan resource specific properties.");

const skuDescription = z
  .object({
    name: z.string().optional().describe("Name of the resource SKU."),
    tier: z.string().optional().describe("Service tier of the resource SKU."),
    size: z.string().optional().describe("Size specifier of the resource SKU."),
    family: z.string().optional().describe("Family code of the resource SKU."),
    capacity: z.number().int().optional().describe("Current number of instances."),
    locations: z.array(z.string()).optional().describe("Locations of the SKU."),
    capabilities: z
      .array(
        z.object({
          name: z.string().optional(),
          reason: z.string().optional(),
          value: z.string().optional(),
        })
      )
      .optional()
      .describe("Capabilities of the SKU."),
    skuCapacity: z.record(z.unknown()).optional().describe("Scale options of the SKU."),
  })
  .strict();

const appServicePlanBody = z
  .object({
    ...armEnvelopeShape,
    properties: planProperties,
    sku: skuDescription.optional(),
  })
  .strict()
  .describe("Details of the App Service plan.");

const appServicePlanPatchBody = z
  .object({
    ...armEnvelopeShape,
    properties: planProperties,
    sku: skuDescription.optional(),
  })
  .strict()
  .describe("Details of the App Service plan patch.");

const routeBody = z
  .object({
    ...armEnvelopeShape,
    properties: z
      .record(z.unknown())
      .optional()
      .describe("VnetRoute resource specific properties."),
  })
  .strict()
  .describe("Definition of the Virtual Network route.");

const gatewayBody = z
  .object({
    ...armEnvelopeShape,
    properties: z
      .record(z.unknown())
      .optional()
      .describe("VnetGateway resource specific properties."),
  })
  .strict()
  .describe("Definition of the gateway.");

const subscriptionScopedSchema = z.object({ subscriptionId, apiVersion }).strict();

const resourceGroupScopedSchema = z
  .object({ subscriptionId, resourceGroupName, apiVersion })
  .strict();

const planScopedSchema = z
  .object({ subscriptionId, resourceGroupName, name: planName, apiVersion })
  .strict();

const relayScopedSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    name: planName,
    namespaceName,
    relayName,
    apiVersion,
  })
  .strict();

const vnetScopedSchema = z
  .object({ subscriptionId, resourceGroupName, name: planName, vnetName, apiVersion })
  .strict();

const routeScopedSchema = z
  .object({ subscriptionId, resourceGroupName, name: planName, vnetName, routeName, apiVersion })
  .strict();

type PlanInput = z.infer<typeof planScopedSchema>;
type RelayInput = z.infer<typeof relayScopedSchema>;
type VnetInput = z.infer<typeof vnetScopedSchema>;
type RouteInput = z.infer<typeof routeScopedSchema>;
type SubscriptionInput = z.infer<typeof subscriptionScopedSchema>;
type ResourceGroupInput = z.infer<typeof resourceGroupScopedSchema>;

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
    const detail = error.issues.map(
      (issue) => `${issue.path.join(".") || "input"}: ${issue.message}`
    );
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
  }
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
      name: "list_app_service_plans",
      description: "Get all App Service plans for a subscription.",
      method: "GET",
      path: SF_SUB,
      operationId: "AppServicePlans_List",
      inputSchema: z
        .object({
          subscriptionId,
          detailed: z
            .boolean()
            .optional()
            .describe("Specify true to return all App Service plan properties."),
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              detailed: z.boolean().optional(),
              apiVersion,
            })
            .strict(),
          input,
          async (parsed): Promise<AppServicePlanCollection> =>
            client.listAppServicePlans({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
              detailed: parsed.detailed,
            })
        ),
    },
    {
      name: "list_app_service_plans_by_resource_group",
      description: "Get all App Service plans in a resource group.",
      method: "GET",
      path: SF_RG,
      operationId: "AppServicePlans_ListByResourceGroup",
      inputSchema: resourceGroupScopedSchema,
      handler: (input) =>
        run(
          resourceGroupScopedSchema,
          input,
          async (parsed: ResourceGroupInput): Promise<AppServicePlanCollection> =>
            client.listAppServicePlansByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "delete_app_service_plan",
      description: "Delete an App Service plan.",
      method: "DELETE",
      path: SF_PLAN,
      operationId: "AppServicePlans_Delete",
      inputSchema: planScopedSchema,
      handler: (input) =>
        run(planScopedSchema, input, async (parsed: PlanInput): Promise<void> =>
          client.deleteAppServicePlan({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "get_app_service_plan",
      description: "Get an App Service plan.",
      method: "GET",
      path: SF_PLAN,
      operationId: "AppServicePlans_Get",
      inputSchema: planScopedSchema,
      handler: (input) =>
        run(planScopedSchema, input, async (parsed: PlanInput): Promise<AppServicePlan> =>
          client.getAppServicePlan({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "update_app_service_plan",
      description: "Creates or updates an App Service Plan (PATCH).",
      method: "PATCH",
      path: SF_PLAN,
      operationId: "AppServicePlans_Update",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          name: planName,
          body: appServicePlanPatchBody,
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              name: planName,
              body: appServicePlanPatchBody,
              apiVersion,
            })
            .strict(),
          input,
          async (parsed): Promise<AppServicePlan> =>
            client.updateAppServicePlan({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              apiVersion: parsed.apiVersion,
              body: parsed.body as AppServicePlanPatchResource,
            })
        ),
    },
    {
      name: "create_or_update_app_service_plan",
      description: "Creates or updates an App Service Plan (PUT).",
      method: "PUT",
      path: SF_PLAN,
      operationId: "AppServicePlans_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          name: planName,
          body: appServicePlanBody,
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              name: planName,
              body: appServicePlanBody,
              apiVersion,
            })
            .strict(),
          input,
          async (parsed): Promise<AppServicePlan> =>
            client.createOrUpdateAppServicePlan({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              apiVersion: parsed.apiVersion,
              body: parsed.body as AppServicePlan,
            })
        ),
    },
    {
      name: "list_capabilities",
      description: "List all capabilities of an App Service plan.",
      method: "GET",
      path: `${SF_PLAN}/capabilities`,
      operationId: "AppServicePlans_ListCapabilities",
      inputSchema: planScopedSchema,
      handler: (input) =>
        run(
          planScopedSchema,
          input,
          async (parsed: PlanInput): Promise<readonly Capability[]> =>
            client.listCapabilities({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "delete_hybrid_connection",
      description: "Delete a Hybrid Connection in use in an App Service plan.",
      method: "DELETE",
      path: SF_RELAY,
      operationId: "AppServicePlans_DeleteHybridConnection",
      inputSchema: relayScopedSchema,
      handler: (input) =>
        run(relayScopedSchema, input, async (parsed: RelayInput): Promise<void> =>
          client.deleteHybridConnection({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            namespaceName: parsed.namespaceName,
            relayName: parsed.relayName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "get_hybrid_connection",
      description: "Retrieve a Hybrid Connection in use in an App Service plan.",
      method: "GET",
      path: SF_RELAY,
      operationId: "AppServicePlans_GetHybridConnection",
      inputSchema: relayScopedSchema,
      handler: (input) =>
        run(
          relayScopedSchema,
          input,
          async (parsed: RelayInput): Promise<HybridConnection> =>
            client.getHybridConnection({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              namespaceName: parsed.namespaceName,
              relayName: parsed.relayName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "list_hybrid_connection_keys",
      description: "Get the send key name and value of a Hybrid Connection.",
      method: "POST",
      path: `${SF_RELAY}/listKeys`,
      operationId: "AppServicePlans_ListHybridConnectionKeys",
      inputSchema: relayScopedSchema,
      handler: (input) =>
        run(
          relayScopedSchema,
          input,
          async (parsed: RelayInput): Promise<HybridConnectionKey> =>
            client.listHybridConnectionKeys({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              namespaceName: parsed.namespaceName,
              relayName: parsed.relayName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "list_web_apps_by_hybrid_connection",
      description: "Get all apps that use a Hybrid Connection in an App Service Plan.",
      method: "GET",
      path: `${SF_RELAY}/sites`,
      operationId: "AppServicePlans_ListWebAppsByHybridConnection",
      inputSchema: relayScopedSchema,
      handler: (input) =>
        run(
          relayScopedSchema,
          input,
          async (parsed: RelayInput): Promise<ResourceCollection> =>
            client.listWebAppsByHybridConnection({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              namespaceName: parsed.namespaceName,
              relayName: parsed.relayName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "get_hybrid_connection_plan_limit",
      description: "Get the maximum number of Hybrid Connections allowed in an App Service plan.",
      method: "GET",
      path: `${SF_PLAN}/hybridConnectionPlanLimits/limit`,
      operationId: "AppServicePlans_GetHybridConnectionPlanLimit",
      inputSchema: planScopedSchema,
      handler: (input) =>
        run(
          planScopedSchema,
          input,
          async (parsed: PlanInput): Promise<HybridConnectionLimits> =>
            client.getHybridConnectionPlanLimit({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "list_hybrid_connections",
      description: "Retrieve all Hybrid Connections in use in an App Service plan.",
      method: "GET",
      path: `${SF_PLAN}/hybridConnectionRelays`,
      operationId: "AppServicePlans_ListHybridConnections",
      inputSchema: planScopedSchema,
      handler: (input) =>
        run(
          planScopedSchema,
          input,
          async (parsed: PlanInput): Promise<HybridConnectionCollection> =>
            client.listHybridConnections({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "list_metric_definitions",
      description: "Get metrics that can be queried for an App Service plan, and their definitions.",
      method: "GET",
      path: `${SF_PLAN}/metricdefinitions`,
      operationId: "AppServicePlans_ListMetricDefintions",
      inputSchema: planScopedSchema,
      handler: (input) =>
        run(
          planScopedSchema,
          input,
          async (parsed: PlanInput): Promise<ResourceMetricDefinitionCollection> =>
            client.listMetricDefinitions({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "list_metrics",
      description: "Get metrics for an App Service plan.",
      method: "GET",
      path: `${SF_PLAN}/metrics`,
      operationId: "AppServicePlans_ListMetrics",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          name: planName,
          details: z
            .boolean()
            .optional()
            .describe("Specify true to include instance details."),
          filter: z
            .string()
            .optional()
            .describe("OData filter, e.g. $filter=(name.value eq 'Metric1')."),
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              name: planName,
              details: z.boolean().optional(),
              filter: z.string().optional(),
              apiVersion,
            })
            .strict(),
          input,
          async (parsed): Promise<ResourceMetricCollection> =>
            client.listMetrics({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              apiVersion: parsed.apiVersion,
              details: parsed.details,
              filter: parsed.filter,
            })
        ),
    },
    {
      name: "restart_web_apps",
      description: "Restart all apps in an App Service plan.",
      method: "POST",
      path: `${SF_PLAN}/restartSites`,
      operationId: "AppServicePlans_RestartWebApps",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          name: planName,
          softRestart: z
            .boolean()
            .optional()
            .describe("Specify true to perform a soft restart."),
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              name: planName,
              softRestart: z.boolean().optional(),
              apiVersion,
            })
            .strict(),
          input,
          async (parsed): Promise<void> =>
            client.restartWebApps({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              apiVersion: parsed.apiVersion,
              softRestart: parsed.softRestart,
            })
        ),
    },
    {
      name: "list_web_apps",
      description: "Get all apps associated with an App Service plan.",
      method: "GET",
      path: `${SF_PLAN}/sites`,
      operationId: "AppServicePlans_ListWebApps",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          name: planName,
          skipToken: z.string().optional().describe("Skip token for paging."),
          filter: z.string().optional().describe("Supported filter: $filter=state eq running."),
          top: z.string().optional().describe("List page size."),
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              name: planName,
              skipToken: z.string().optional(),
              filter: z.string().optional(),
              top: z.string().optional(),
              apiVersion,
            })
            .strict(),
          input,
          async (parsed): Promise<SiteCollection> =>
            client.listWebApps({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              apiVersion: parsed.apiVersion,
              skipToken: parsed.skipToken,
              filter: parsed.filter,
              top: parsed.top,
            })
        ),
    },
    {
      name: "get_server_farm_skus",
      description: "Gets all selectable SKUs for a given App Service Plan.",
      method: "GET",
      path: `${SF_PLAN}/skus`,
      operationId: "AppServicePlans_GetServerFarmSkus",
      inputSchema: planScopedSchema,
      handler: (input) =>
        run(planScopedSchema, input, async (parsed: PlanInput): Promise<JsonObject> =>
          client.getServerFarmSkus({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "list_usages",
      description: "Gets server farm usage information.",
      method: "GET",
      path: `${SF_PLAN}/usages`,
      operationId: "AppServicePlans_ListUsages",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          name: planName,
          filter: z.string().optional().describe("OData filter for usages/metrics."),
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              name: planName,
              filter: z.string().optional(),
              apiVersion,
            })
            .strict(),
          input,
          async (parsed): Promise<CsmUsageQuotaCollection> =>
            client.listUsages({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              apiVersion: parsed.apiVersion,
              filter: parsed.filter,
            })
        ),
    },
    {
      name: "list_vnets",
      description: "Get all Virtual Networks associated with an App Service plan.",
      method: "GET",
      path: `${SF_PLAN}/virtualNetworkConnections`,
      operationId: "AppServicePlans_ListVnets",
      inputSchema: planScopedSchema,
      handler: (input) =>
        run(
          planScopedSchema,
          input,
          async (parsed: PlanInput): Promise<readonly VnetInfo[]> =>
            client.listVnets({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "get_vnet_from_server_farm",
      description: "Get a Virtual Network associated with an App Service plan.",
      method: "GET",
      path: SF_VNET,
      operationId: "AppServicePlans_GetVnetFromServerFarm",
      inputSchema: vnetScopedSchema,
      handler: (input) =>
        run(vnetScopedSchema, input, async (parsed: VnetInput): Promise<VnetInfo> =>
          client.getVnetFromServerFarm({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            vnetName: parsed.vnetName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "get_vnet_gateway",
      description: "Get a Virtual Network gateway.",
      method: "GET",
      path: SF_GATEWAY,
      operationId: "AppServicePlans_GetVnetGateway",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          name: planName,
          vnetName,
          gatewayName,
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              name: planName,
              vnetName,
              gatewayName,
              apiVersion,
            })
            .strict(),
          input,
          async (parsed): Promise<VnetGateway> =>
            client.getVnetGateway({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              vnetName: parsed.vnetName,
              gatewayName: parsed.gatewayName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "update_vnet_gateway",
      description: "Update a Virtual Network gateway.",
      method: "PUT",
      path: SF_GATEWAY,
      operationId: "AppServicePlans_UpdateVnetGateway",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          name: planName,
          vnetName,
          gatewayName,
          body: gatewayBody,
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              name: planName,
              vnetName,
              gatewayName,
              body: gatewayBody,
              apiVersion,
            })
            .strict(),
          input,
          async (parsed): Promise<VnetGateway> =>
            client.updateVnetGateway({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              vnetName: parsed.vnetName,
              gatewayName: parsed.gatewayName,
              apiVersion: parsed.apiVersion,
              body: parsed.body as VnetGateway,
            })
        ),
    },
    {
      name: "list_routes_for_vnet",
      description: "Get all routes that are associated with a Virtual Network in a plan.",
      method: "GET",
      path: `${SF_VNET}/routes`,
      operationId: "AppServicePlans_ListRoutesForVnet",
      inputSchema: vnetScopedSchema,
      handler: (input) =>
        run(
          vnetScopedSchema,
          input,
          async (parsed: VnetInput): Promise<readonly VnetRoute[]> =>
            client.listRoutesForVnet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              vnetName: parsed.vnetName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "delete_vnet_route",
      description: "Delete a Virtual Network route in an App Service plan.",
      method: "DELETE",
      path: SF_ROUTE,
      operationId: "AppServicePlans_DeleteVnetRoute",
      inputSchema: routeScopedSchema,
      handler: (input) =>
        run(routeScopedSchema, input, async (parsed: RouteInput): Promise<void> =>
          client.deleteVnetRoute({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            vnetName: parsed.vnetName,
            routeName: parsed.routeName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "get_route_for_vnet",
      description: "Get a Virtual Network route in an App Service plan.",
      method: "GET",
      path: SF_ROUTE,
      operationId: "AppServicePlans_GetRouteForVnet",
      inputSchema: routeScopedSchema,
      handler: (input) =>
        run(
          routeScopedSchema,
          input,
          async (parsed: RouteInput): Promise<readonly VnetRoute[]> =>
            client.getRouteForVnet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              vnetName: parsed.vnetName,
              routeName: parsed.routeName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "update_vnet_route",
      description: "Create or update a Virtual Network route in an App Service plan (PATCH).",
      method: "PATCH",
      path: SF_ROUTE,
      operationId: "AppServicePlans_UpdateVnetRoute",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          name: planName,
          vnetName,
          routeName,
          body: routeBody,
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              name: planName,
              vnetName,
              routeName,
              body: routeBody,
              apiVersion,
            })
            .strict(),
          input,
          async (parsed): Promise<VnetRoute> =>
            client.updateVnetRoute({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              vnetName: parsed.vnetName,
              routeName: parsed.routeName,
              apiVersion: parsed.apiVersion,
              body: parsed.body as VnetRoute,
            })
        ),
    },
    {
      name: "create_or_update_vnet_route",
      description: "Create or update a Virtual Network route in an App Service plan (PUT).",
      method: "PUT",
      path: SF_ROUTE,
      operationId: "AppServicePlans_CreateOrUpdateVnetRoute",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          name: planName,
          vnetName,
          routeName,
          body: routeBody,
          apiVersion,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              name: planName,
              vnetName,
              routeName,
              body: routeBody,
              apiVersion,
            })
            .strict(),
          input,
          async (parsed): Promise<VnetRoute> =>
            client.createOrUpdateVnetRoute({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              vnetName: parsed.vnetName,
              routeName: parsed.routeName,
              apiVersion: parsed.apiVersion,
              body: parsed.body as VnetRoute,
            })
        ),
    },
    {
      name: "reboot_worker",
      description: "Reboot a worker machine in an App Service plan.",
      method: "POST",
      path: `${SF_PLAN}/workers/{workerName}/reboot`,
      operationId: "AppServicePlans_RebootWorker",
      inputSchema: z
        .object({ subscriptionId, resourceGroupName, name: planName, workerName, apiVersion })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ subscriptionId, resourceGroupName, name: planName, workerName, apiVersion })
            .strict(),
          input,
          async (parsed): Promise<void> =>
            client.rebootWorker({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              workerName: parsed.workerName,
              apiVersion: parsed.apiVersion,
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

export type { ClientOptions, SubscriptionInput };
