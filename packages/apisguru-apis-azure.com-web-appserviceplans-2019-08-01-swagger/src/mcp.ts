import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AppServicePlan,
  type AppServicePlanCollection,
  type AppServicePlanPatchResource,
  type Capability,
  type ClientOptions,
  type HybridConnection,
  type HybridConnectionCollection,
  type HybridConnectionKey,
  type HybridConnectionLimits,
  type JsonValue,
  type ResourceCollection,
  type UsageCollection,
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

/** Semantic MCP server exposing every operation of the App Service Plans RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-web-appserviceplans-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const FARMS_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms";
const FARM_PATH = `${FARMS_PATH}/{name}`;
const RELAY_PATH = `${FARM_PATH}/hybridConnectionNamespaces/{namespaceName}/relays/{relayName}`;
const VNET_PATH = `${FARM_PATH}/virtualNetworkConnections/{vnetName}`;
const GATEWAY_PATH = `${VNET_PATH}/gateways/{gatewayName}`;
const ROUTE_PATH = `${VNET_PATH}/routes/{routeName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("API version query parameter, e.g. 2019-08-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Your Azure subscription ID. This is a GUID-formatted string.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+[^.]$/)
  .describe("Name of the resource group to which the resource belongs.");

const planNameSchema = z.string().min(1).describe("Name of the App Service plan.");

const namespaceNameSchema = z.string().min(1).describe("Name of the Service Bus namespace.");

const relayNameSchema = z.string().min(1).describe("Name of the Service Bus relay.");

const vnetNameSchema = z.string().min(1).describe("Name of the Virtual Network.");

const gatewayNameSchema = z
  .string()
  .min(1)
  .describe("Name of the gateway. Only the 'primary' gateway is supported.");

const routeNameSchema = z.string().min(1).describe("Name of the Virtual Network route.");

const workerNameSchema = z
  .string()
  .min(1)
  .describe("Name of worker machine, which typically starts with RD.");

const apiVersionOnlySchema = z.object({ apiVersion: apiVersionSchema }).strict();

const subscriptionOnlySchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const farmSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: planNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const relaySchema = farmSchema
  .extend({ namespaceName: namespaceNameSchema, relayName: relayNameSchema })
  .strict();

const vnetSchema = farmSchema.extend({ vnetName: vnetNameSchema }).strict();

const gatewaySchema = vnetSchema.extend({ gatewayName: gatewayNameSchema }).strict();

const routeSchema = vnetSchema.extend({ routeName: routeNameSchema }).strict();

const planBodySchema = z
  .record(z.unknown())
  .describe("Details of the App Service plan (ARM resource envelope).");

const vnetGatewayBodySchema = z
  .record(z.unknown())
  .describe("Definition of the Virtual Network gateway.");

const vnetRouteBodySchema = z
  .record(z.unknown())
  .describe("Definition of the Virtual Network route.");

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

interface ToolConfig<Schema extends z.ZodTypeAny, Out> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  execute: (parsed: z.infer<Schema>) => Promise<Out>;
}

function defineTool<Schema extends z.ZodTypeAny, Out>(config: ToolConfig<Schema, Out>): McpTool<Schema> {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: (input: unknown) => run(config.inputSchema, input, config.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "app_service_plans_list",
      description: "Get all App Service plans for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/serverfarms",
      operationId: "AppServicePlans_List",
      inputSchema: subscriptionOnlySchema.extend({ detailed: z.boolean().optional() }).strict(),
      execute: (parsed): Promise<AppServicePlanCollection> =>
        client.list({ subscriptionId: parsed.subscriptionId, detailed: parsed.detailed, apiVersion: parsed.apiVersion }),
    }),
    defineTool({
      name: "app_service_plans_list_by_resource_group",
      description: "Get all App Service plans in a resource group.",
      method: "GET",
      path: FARMS_PATH,
      operationId: "AppServicePlans_ListByResourceGroup",
      inputSchema: farmSchema,
      execute: (parsed): Promise<AppServicePlanCollection> => client.listByResourceGroup(parsed),
    }),
    defineTool({
      name: "app_service_plans_delete",
      description: "Delete an App Service plan.",
      method: "DELETE",
      path: FARM_PATH,
      operationId: "AppServicePlans_Delete",
      inputSchema: farmSchema,
      execute: (parsed): Promise<void> => client.delete(parsed),
    }),
    defineTool({
      name: "app_service_plans_get",
      description: "Get an App Service plan.",
      method: "GET",
      path: FARM_PATH,
      operationId: "AppServicePlans_Get",
      inputSchema: farmSchema,
      execute: (parsed): Promise<AppServicePlan> => client.get(parsed),
    }),
    defineTool({
      name: "app_service_plans_update",
      description: "Creates or updates an App Service Plan (PATCH).",
      method: "PATCH",
      path: FARM_PATH,
      operationId: "AppServicePlans_Update",
      inputSchema: farmSchema.extend({ body: planBodySchema }).strict(),
      execute: (parsed): Promise<AppServicePlan> =>
        client.update({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          name: parsed.name,
          apiVersion: parsed.apiVersion,
          body: parsed.body as unknown as AppServicePlanPatchResource,
        }),
    }),
    defineTool({
      name: "app_service_plans_create_or_update",
      description: "Creates or updates an App Service Plan (PUT).",
      method: "PUT",
      path: FARM_PATH,
      operationId: "AppServicePlans_CreateOrUpdate",
      inputSchema: farmSchema.extend({ body: planBodySchema }).strict(),
      execute: (parsed): Promise<AppServicePlan> =>
        client.createOrUpdate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          name: parsed.name,
          apiVersion: parsed.apiVersion,
          body: parsed.body as unknown as AppServicePlan,
        }),
    }),
    defineTool({
      name: "app_service_plans_list_capabilities",
      description: "List all capabilities of an App Service plan.",
      method: "GET",
      path: `${FARM_PATH}/capabilities`,
      operationId: "AppServicePlans_ListCapabilities",
      inputSchema: farmSchema,
      execute: (parsed): Promise<readonly Capability[]> => client.listCapabilities(parsed),
    }),
    defineTool({
      name: "app_service_plans_delete_hybrid_connection",
      description: "Delete a Hybrid Connection in use in an App Service plan.",
      method: "DELETE",
      path: RELAY_PATH,
      operationId: "AppServicePlans_DeleteHybridConnection",
      inputSchema: relaySchema,
      execute: (parsed): Promise<void> => client.deleteHybridConnection(parsed),
    }),
    defineTool({
      name: "app_service_plans_get_hybrid_connection",
      description: "Retrieve a Hybrid Connection in use in an App Service plan.",
      method: "GET",
      path: RELAY_PATH,
      operationId: "AppServicePlans_GetHybridConnection",
      inputSchema: relaySchema,
      execute: (parsed): Promise<HybridConnection> => client.getHybridConnection(parsed),
    }),
    defineTool({
      name: "app_service_plans_list_hybrid_connection_keys",
      description: "Get the send key name and value of a Hybrid Connection.",
      method: "POST",
      path: `${RELAY_PATH}/listKeys`,
      operationId: "AppServicePlans_ListHybridConnectionKeys",
      inputSchema: relaySchema,
      execute: (parsed): Promise<HybridConnectionKey> => client.listHybridConnectionKeys(parsed),
    }),
    defineTool({
      name: "app_service_plans_list_web_apps_by_hybrid_connection",
      description: "Get all apps that use a Hybrid Connection in an App Service Plan.",
      method: "GET",
      path: `${RELAY_PATH}/sites`,
      operationId: "AppServicePlans_ListWebAppsByHybridConnection",
      inputSchema: relaySchema,
      execute: (parsed): Promise<ResourceCollection> => client.listWebAppsByHybridConnection(parsed),
    }),
    defineTool({
      name: "app_service_plans_get_hybrid_connection_plan_limit",
      description: "Get the maximum number of Hybrid Connections allowed in an App Service plan.",
      method: "GET",
      path: `${FARM_PATH}/hybridConnectionPlanLimits/limit`,
      operationId: "AppServicePlans_GetHybridConnectionPlanLimit",
      inputSchema: farmSchema,
      execute: (parsed): Promise<HybridConnectionLimits> => client.getHybridConnectionPlanLimit(parsed),
    }),
    defineTool({
      name: "app_service_plans_list_hybrid_connections",
      description: "Retrieve all Hybrid Connections in use in an App Service plan.",
      method: "GET",
      path: `${FARM_PATH}/hybridConnectionRelays`,
      operationId: "AppServicePlans_ListHybridConnections",
      inputSchema: farmSchema,
      execute: (parsed): Promise<HybridConnectionCollection> => client.listHybridConnections(parsed),
    }),
    defineTool({
      name: "app_service_plans_restart_web_apps",
      description: "Restart all apps in an App Service plan.",
      method: "POST",
      path: `${FARM_PATH}/restartSites`,
      operationId: "AppServicePlans_RestartWebApps",
      inputSchema: farmSchema.extend({ softRestart: z.boolean().optional() }).strict(),
      execute: (parsed): Promise<void> =>
        client.restartWebApps({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          name: parsed.name,
          apiVersion: parsed.apiVersion,
          softRestart: parsed.softRestart,
        }),
    }),
    defineTool({
      name: "app_service_plans_list_web_apps",
      description: "Get all apps associated with an App Service plan.",
      method: "GET",
      path: `${FARM_PATH}/sites`,
      operationId: "AppServicePlans_ListWebApps",
      inputSchema: farmSchema
        .extend({
          skipToken: z.string().optional(),
          filter: z.string().optional(),
          top: z.string().optional(),
        })
        .strict(),
      execute: (parsed): Promise<JsonValue> =>
        client.listWebApps({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          name: parsed.name,
          apiVersion: parsed.apiVersion,
          skipToken: parsed.skipToken,
          filter: parsed.filter,
          top: parsed.top,
        }),
    }),
    defineTool({
      name: "app_service_plans_get_server_farm_skus",
      description: "Gets all selectable SKUs for a given App Service Plan.",
      method: "GET",
      path: `${FARM_PATH}/skus`,
      operationId: "AppServicePlans_GetServerFarmSkus",
      inputSchema: farmSchema,
      execute: (parsed): Promise<JsonValue> => client.getServerFarmSkus(parsed),
    }),
    defineTool({
      name: "app_service_plans_list_usages",
      description: "Gets server farm usage information.",
      method: "GET",
      path: `${FARM_PATH}/usages`,
      operationId: "AppServicePlans_ListUsages",
      inputSchema: farmSchema.extend({ filter: z.string().optional() }).strict(),
      execute: (parsed): Promise<UsageCollection> =>
        client.listUsages({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          name: parsed.name,
          apiVersion: parsed.apiVersion,
          filter: parsed.filter,
        }),
    }),
    defineTool({
      name: "app_service_plans_list_vnets",
      description: "Get all Virtual Networks associated with an App Service plan.",
      method: "GET",
      path: `${FARM_PATH}/virtualNetworkConnections`,
      operationId: "AppServicePlans_ListVnets",
      inputSchema: farmSchema,
      execute: (parsed): Promise<readonly VnetInfo[]> => client.listVnets(parsed),
    }),
    defineTool({
      name: "app_service_plans_get_vnet_from_server_farm",
      description: "Get a Virtual Network associated with an App Service plan.",
      method: "GET",
      path: VNET_PATH,
      operationId: "AppServicePlans_GetVnetFromServerFarm",
      inputSchema: vnetSchema,
      execute: (parsed): Promise<VnetInfo> => client.getVnetFromServerFarm(parsed),
    }),
    defineTool({
      name: "app_service_plans_get_vnet_gateway",
      description: "Get a Virtual Network gateway.",
      method: "GET",
      path: GATEWAY_PATH,
      operationId: "AppServicePlans_GetVnetGateway",
      inputSchema: gatewaySchema,
      execute: (parsed): Promise<VnetGateway> => client.getVnetGateway(parsed),
    }),
    defineTool({
      name: "app_service_plans_update_vnet_gateway",
      description: "Update a Virtual Network gateway.",
      method: "PUT",
      path: GATEWAY_PATH,
      operationId: "AppServicePlans_UpdateVnetGateway",
      inputSchema: gatewaySchema.extend({ body: vnetGatewayBodySchema }).strict(),
      execute: (parsed): Promise<VnetGateway> =>
        client.updateVnetGateway({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          name: parsed.name,
          apiVersion: parsed.apiVersion,
          vnetName: parsed.vnetName,
          gatewayName: parsed.gatewayName,
          body: parsed.body as unknown as VnetGateway,
        }),
    }),
    defineTool({
      name: "app_service_plans_list_routes_for_vnet",
      description: "Get all routes that are associated with a Virtual Network in an App Service plan.",
      method: "GET",
      path: `${VNET_PATH}/routes`,
      operationId: "AppServicePlans_ListRoutesForVnet",
      inputSchema: vnetSchema,
      execute: (parsed): Promise<readonly VnetRoute[]> => client.listRoutesForVnet(parsed),
    }),
    defineTool({
      name: "app_service_plans_delete_vnet_route",
      description: "Delete a Virtual Network route in an App Service plan.",
      method: "DELETE",
      path: ROUTE_PATH,
      operationId: "AppServicePlans_DeleteVnetRoute",
      inputSchema: routeSchema,
      execute: (parsed): Promise<void> => client.deleteVnetRoute(parsed),
    }),
    defineTool({
      name: "app_service_plans_get_route_for_vnet",
      description: "Get a Virtual Network route in an App Service plan.",
      method: "GET",
      path: ROUTE_PATH,
      operationId: "AppServicePlans_GetRouteForVnet",
      inputSchema: routeSchema,
      execute: (parsed): Promise<readonly VnetRoute[]> => client.getRouteForVnet(parsed),
    }),
    defineTool({
      name: "app_service_plans_update_vnet_route",
      description: "Create or update a Virtual Network route in an App Service plan (PATCH).",
      method: "PATCH",
      path: ROUTE_PATH,
      operationId: "AppServicePlans_UpdateVnetRoute",
      inputSchema: routeSchema.extend({ body: vnetRouteBodySchema }).strict(),
      execute: (parsed): Promise<VnetRoute> =>
        client.updateVnetRoute({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          name: parsed.name,
          apiVersion: parsed.apiVersion,
          vnetName: parsed.vnetName,
          routeName: parsed.routeName,
          body: parsed.body as unknown as VnetRoute,
        }),
    }),
    defineTool({
      name: "app_service_plans_create_or_update_vnet_route",
      description: "Create or update a Virtual Network route in an App Service plan (PUT).",
      method: "PUT",
      path: ROUTE_PATH,
      operationId: "AppServicePlans_CreateOrUpdateVnetRoute",
      inputSchema: routeSchema.extend({ body: vnetRouteBodySchema }).strict(),
      execute: (parsed): Promise<VnetRoute> =>
        client.createOrUpdateVnetRoute({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          name: parsed.name,
          apiVersion: parsed.apiVersion,
          vnetName: parsed.vnetName,
          routeName: parsed.routeName,
          body: parsed.body as unknown as VnetRoute,
        }),
    }),
    defineTool({
      name: "app_service_plans_reboot_worker",
      description: "Reboot a worker machine in an App Service plan.",
      method: "POST",
      path: `${FARM_PATH}/workers/{workerName}/reboot`,
      operationId: "AppServicePlans_RebootWorker",
      inputSchema: farmSchema.extend({ workerName: workerNameSchema }).strict(),
      execute: (parsed): Promise<void> => client.rebootWorker(parsed),
    }),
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

export type { ClientOptions };
