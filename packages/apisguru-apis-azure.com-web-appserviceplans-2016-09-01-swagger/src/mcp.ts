import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AppServicePlan,
  type AppServicePlanCollection,
  type AppServicePlanPatchResource,
  type CapabilityList,
  type ClientOptions,
  type CsmUsageQuotaCollection,
  type HybridConnection,
  type HybridConnectionCollection,
  type HybridConnectionKey,
  type HybridConnectionLimits,
  type ResourceCollection,
  type ResourceMetricCollection,
  type ResourceMetricDefinitionCollection,
  type VnetGateway,
  type VnetInfo,
  type VnetRoute,
  type WebAppCollection,
} from "./client";
import { assertSafeJson, redactSecrets, redactText } from "./guard";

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

const SERVER_NAME = "apisguru-apis-azure.com-web-appserviceplans-2016-09-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Maximum length accepted for any identifier-like MCP string field. */
const MAX_IDENTIFIER_LENGTH = 256;
/** Maximum length accepted for any free-form MCP string field. */
const MAX_TEXT_LENGTH = 4_096;

const FARMS = "/subscriptions/{subscriptionId}/providers/Microsoft.Web/serverfarms";
const RG_FARMS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/serverfarms";
const FARM = `${RG_FARMS}/{name}`;
const HYBRID = `${FARM}/hybridConnectionNamespaces/{namespaceName}/relays/{relayName}`;
const VNET = `${FARM}/virtualNetworkConnections/{vnetName}`;
const ROUTE = `${VNET}/routes/{routeName}`;

const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;

function hasControlCharacters(value: string): boolean {
  return CONTROL_CHARACTERS.test(value);
}

/**
 * Bounded identifier schema.
 *
 * Rejects control characters (CRLF/header injection), path separators and
 * traversal segments, and caps length so oversized payloads are refused
 * before any downstream work happens (ReDoS/DoS hardening).
 */
function identifierSchema(label: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(MAX_IDENTIFIER_LENGTH)
    .refine((value) => !hasControlCharacters(value), {
      message: `${label} must not contain control characters`,
    })
    .refine((value) => !value.includes("/") && !value.includes("\\"), {
      message: `${label} must not contain path separators`,
    })
    .refine((value) => !value.includes(".."), {
      message: `${label} must not contain path traversal segments`,
    });
}

/** Bounded free-form text schema. */
function textSchema(label: string): z.ZodType<string> {
  return z
    .string()
    .max(MAX_TEXT_LENGTH)
    .refine((value) => !hasControlCharacters(value), {
      message: `${label} must not contain control characters`,
    });
}

const apiVersionSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(-[a-z0-9]+)?$/, { message: "apiVersion must look like 2016-09-01" })
  .optional()
  .describe("Client API version query parameter, e.g. 2016-09-01");

const subscriptionIdSchema = identifierSchema("subscriptionId").describe(
  "Your Azure subscription ID. This is a GUID-formatted string"
);

const resourceGroupNameSchema = z
  .intersection(identifierSchema("resourceGroupName"), z.string().max(90))
  .describe("Name of the resource group to which the resource belongs");

const farmNameSchema = identifierSchema("name").describe("Name of the App Service plan");

const filterSchema = textSchema("filter")
  .optional()
  .describe("OData filter expression, e.g. $filter=(name.value eq 'Metric1')");

const scopeSchema = z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict();

const groupSchema = scopeSchema.extend({ resourceGroupName: resourceGroupNameSchema }).strict();

const farmSchema = groupSchema.extend({ name: farmNameSchema }).strict();

const hybridSchema = farmSchema
  .extend({
    namespaceName: identifierSchema("namespaceName").describe("Name of the Service Bus namespace"),
    relayName: identifierSchema("relayName").describe("Name of the Service Bus relay"),
  })
  .strict();

const vnetSchema = farmSchema
  .extend({ vnetName: identifierSchema("vnetName").describe("Name of the Virtual Network") })
  .strict();

const gatewaySchema = vnetSchema
  .extend({
    gatewayName: identifierSchema("gatewayName").describe("Name of the gateway. Only 'primary' is supported"),
  })
  .strict();

const routeSchema = vnetSchema
  .extend({ routeName: identifierSchema("routeName").describe("Name of the Virtual Network route") })
  .strict();

const workerSchema = farmSchema
  .extend({
    workerName: identifierSchema("workerName").describe("Name of worker machine, typically starting with RD"),
  })
  .strict();

const listSchema = scopeSchema
  .extend({ detailed: z.boolean().optional().describe("Return all App Service plan properties") })
  .strict();

const metricsSchema = farmSchema
  .extend({
    details: z.boolean().optional().describe("Include instance details"),
    filter: filterSchema,
  })
  .strict();

const restartSchema = farmSchema
  .extend({ softRestart: z.boolean().optional().describe("Apply configuration settings and restart if necessary") })
  .strict();

const webAppsSchema = farmSchema
  .extend({
    skipToken: textSchema("skipToken").optional().describe("Skip to a web app in the list of web apps"),
    filter: filterSchema,
    top: z
      .string()
      .max(16)
      .regex(/^[0-9]+$/, { message: "top must be a positive integer" })
      .optional()
      .describe("List page size. If specified, results are paged"),
  })
  .strict();

const usagesSchema = farmSchema.extend({ filter: filterSchema }).strict();

const hostingEnvironmentProfileSchema = z
  .object({
    id: textSchema("id").optional(),
    name: textSchema("name").optional(),
    type: textSchema("type").optional(),
  })
  .strict();

const planPropertiesSchema = z
  .object({
    adminSiteName: textSchema("adminSiteName").optional(),
    hostingEnvironmentProfile: hostingEnvironmentProfileSchema.optional(),
    isSpot: z.boolean().optional(),
    name: textSchema("name").optional(),
    perSiteScaling: z.boolean().optional(),
    reserved: z.boolean().optional(),
    spotExpirationTime: textSchema("spotExpirationTime").optional(),
    targetWorkerCount: z.number().int().optional(),
    targetWorkerSizeId: z.number().int().optional(),
    workerTierName: textSchema("workerTierName").optional(),
  })
  .strict();

const skuSchema = z
  .object({
    capacity: z.number().int().optional(),
    family: textSchema("family").optional(),
    name: textSchema("skuName").optional(),
    size: textSchema("size").optional(),
    tier: textSchema("tier").optional(),
  })
  .strict();

const tagsSchema = z.record(textSchema("tag value")).optional();

const planBaseSchema = z
  .object({
    id: textSchema("id").optional(),
    kind: textSchema("kind").optional(),
    location: textSchema("location"),
    name: textSchema("name").optional(),
    tags: tagsSchema,
    type: textSchema("type").optional(),
    properties: planPropertiesSchema.optional(),
    sku: skuSchema.optional(),
  })
  .strict();

const planPatchSchema = z
  .object({
    id: textSchema("id").optional(),
    kind: textSchema("kind").optional(),
    location: textSchema("location").optional(),
    name: textSchema("name").optional(),
    tags: tagsSchema,
    type: textSchema("type").optional(),
    properties: planPropertiesSchema.optional(),
    sku: skuSchema.optional(),
  })
  .strict();

const vnetRoutePropertiesSchema = z
  .object({
    endAddress: textSchema("endAddress").optional(),
    name: textSchema("name").optional(),
    routeType: z.enum(["DEFAULT", "INHERITED", "STATIC"]).optional(),
    startAddress: textSchema("startAddress").optional(),
  })
  .strict();

const vnetRouteSchema = z
  .object({
    id: textSchema("id").optional(),
    kind: textSchema("kind").optional(),
    name: textSchema("name").optional(),
    type: textSchema("type").optional(),
    properties: vnetRoutePropertiesSchema.optional(),
  })
  .strict();

const vnetGatewaySchema = z
  .object({
    id: textSchema("id").optional(),
    kind: textSchema("kind").optional(),
    name: textSchema("name").optional(),
    type: textSchema("type").optional(),
    properties: z
      .object({ vnetName: textSchema("vnetName").optional(), vpnPackageUri: textSchema("vpnPackageUri") })
      .strict(),
  })
  .strict();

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
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactText(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    assertSafeJson(input, "tool input");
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

function makeTool<Schema extends z.ZodTypeAny>(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  inputSchema: Schema,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return {
    name,
    description,
    method,
    path,
    operationId,
    inputSchema,
    handler: (input: unknown) => run(inputSchema, input, execute),
  };
}

/** Redacted serialisation of a tool payload for logs and error messages. */
export function safeToolLog(name: string, input: unknown): string {
  return `${name} ${JSON.stringify(redactSecrets(input))}`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool(
      "app_service_plans_list",
      `Get all App Service plans for a subscription from GET ${FARMS}.`,
      "GET",
      FARMS,
      "AppServicePlans_List",
      listSchema,
      async (input): Promise<AppServicePlanCollection> =>
        client.list({ subscriptionId: input.subscriptionId, detailed: input.detailed, apiVersion: input.apiVersion })
    ),
    makeTool(
      "app_service_plans_list_by_resource_group",
      `Get all App Service plans in a resource group from GET ${RG_FARMS}.`,
      "GET",
      RG_FARMS,
      "AppServicePlans_ListByResourceGroup",
      groupSchema,
      (input): Promise<AppServicePlanCollection> =>
        client.listByResourceGroup({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          apiVersion: input.apiVersion,
        })
    ),
    makeTool(
      "app_service_plans_delete",
      `Delete an App Service plan from DELETE ${FARM}.`,
      "DELETE",
      FARM,
      "AppServicePlans_Delete",
      farmSchema,
      async (input): Promise<null> => {
        await client.delete(input);
        return null;
      }
    ),
    makeTool(
      "app_service_plans_get",
      `Get an App Service plan from GET ${FARM}.`,
      "GET",
      FARM,
      "AppServicePlans_Get",
      farmSchema,
      (input): Promise<AppServicePlan> => client.get(input)
    ),
    makeTool(
      "app_service_plans_update",
      `Creates or updates an App Service Plan from PATCH ${FARM}.`,
      "PATCH",
      FARM,
      "AppServicePlans_Update",
      farmSchema.extend({ body: planPatchSchema }).strict(),
      (input): Promise<AppServicePlan> =>
        client.update({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          name: input.name,
          apiVersion: input.apiVersion,
          body: input.body as AppServicePlanPatchResource,
        })
    ),
    makeTool(
      "app_service_plans_create_or_update",
      `Creates or updates an App Service Plan from PUT ${FARM}.`,
      "PUT",
      FARM,
      "AppServicePlans_CreateOrUpdate",
      farmSchema.extend({ body: planBaseSchema }).strict(),
      (input): Promise<AppServicePlan> =>
        client.createOrUpdate({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          name: input.name,
          apiVersion: input.apiVersion,
          body: input.body as AppServicePlan,
        })
    ),
    makeTool(
      "app_service_plans_list_capabilities",
      `List all capabilities of an App Service plan from GET ${FARM}/capabilities.`,
      "GET",
      `${FARM}/capabilities`,
      "AppServicePlans_ListCapabilities",
      farmSchema,
      (input): Promise<CapabilityList> => client.listCapabilities(input)
    ),
    makeTool(
      "app_service_plans_delete_hybrid_connection",
      `Delete a Hybrid Connection in use in an App Service plan from DELETE ${HYBRID}.`,
      "DELETE",
      HYBRID,
      "AppServicePlans_DeleteHybridConnection",
      hybridSchema,
      async (input): Promise<null> => {
        await client.deleteHybridConnection(input);
        return null;
      }
    ),
    makeTool(
      "app_service_plans_get_hybrid_connection",
      `Retrieve a Hybrid Connection in use in an App Service plan from GET ${HYBRID}.`,
      "GET",
      HYBRID,
      "AppServicePlans_GetHybridConnection",
      hybridSchema,
      (input): Promise<HybridConnection> => client.getHybridConnection(input)
    ),
    makeTool(
      "app_service_plans_list_hybrid_connection_keys",
      `Get the send key name and value of a Hybrid Connection from POST ${HYBRID}/listKeys.`,
      "POST",
      `${HYBRID}/listKeys`,
      "AppServicePlans_ListHybridConnectionKeys",
      hybridSchema,
      (input): Promise<HybridConnectionKey> => client.listHybridConnectionKeys(input)
    ),
    makeTool(
      "app_service_plans_list_web_apps_by_hybrid_connection",
      `Get all apps that use a Hybrid Connection in an App Service Plan from GET ${HYBRID}/sites.`,
      "GET",
      `${HYBRID}/sites`,
      "AppServicePlans_ListWebAppsByHybridConnection",
      hybridSchema,
      (input): Promise<ResourceCollection> => client.listWebAppsByHybridConnection(input)
    ),
    makeTool(
      "app_service_plans_get_hybrid_connection_plan_limit",
      `Get the maximum number of Hybrid Connections allowed in an App Service plan from GET ${FARM}/hybridConnectionPlanLimits/limit.`,
      "GET",
      `${FARM}/hybridConnectionPlanLimits/limit`,
      "AppServicePlans_GetHybridConnectionPlanLimit",
      farmSchema,
      (input): Promise<HybridConnectionLimits> => client.getHybridConnectionPlanLimit(input)
    ),
    makeTool(
      "app_service_plans_list_hybrid_connections",
      `Retrieve all Hybrid Connections in use in an App Service plan from GET ${FARM}/hybridConnectionRelays.`,
      "GET",
      `${FARM}/hybridConnectionRelays`,
      "AppServicePlans_ListHybridConnections",
      farmSchema,
      (input): Promise<HybridConnectionCollection> => client.listHybridConnections(input)
    ),
    makeTool(
      "app_service_plans_list_metric_definitions",
      `Get metrics that can be queried for an App Service plan, and their definitions, from GET ${FARM}/metricdefinitions.`,
      "GET",
      `${FARM}/metricdefinitions`,
      "AppServicePlans_ListMetricDefintions",
      farmSchema,
      (input): Promise<ResourceMetricDefinitionCollection> => client.listMetricDefinitions(input)
    ),
    makeTool(
      "app_service_plans_list_metrics",
      `Get metrics for an App Service plan from GET ${FARM}/metrics.`,
      "GET",
      `${FARM}/metrics`,
      "AppServicePlans_ListMetrics",
      metricsSchema,
      (input): Promise<ResourceMetricCollection> =>
        client.listMetrics({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          name: input.name,
          apiVersion: input.apiVersion,
          details: input.details,
          filter: input.filter,
        })
    ),
    makeTool(
      "app_service_plans_restart_web_apps",
      `Restart all apps in an App Service plan from POST ${FARM}/restartSites.`,
      "POST",
      `${FARM}/restartSites`,
      "AppServicePlans_RestartWebApps",
      restartSchema,
      async (input): Promise<null> => {
        await client.restartWebApps({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          name: input.name,
          apiVersion: input.apiVersion,
          softRestart: input.softRestart,
        });
        return null;
      }
    ),
    makeTool(
      "app_service_plans_list_web_apps",
      `Get all apps associated with an App Service plan from GET ${FARM}/sites.`,
      "GET",
      `${FARM}/sites`,
      "AppServicePlans_ListWebApps",
      webAppsSchema,
      (input): Promise<WebAppCollection> =>
        client.listWebApps({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          name: input.name,
          apiVersion: input.apiVersion,
          skipToken: input.skipToken,
          filter: input.filter,
          top: input.top,
        })
    ),
    makeTool(
      "app_service_plans_get_server_farm_skus",
      `Gets all selectable SKUs for a given App Service Plan from GET ${FARM}/skus.`,
      "GET",
      `${FARM}/skus`,
      "AppServicePlans_GetServerFarmSkus",
      farmSchema,
      (input): Promise<Record<string, unknown>> => client.getServerFarmSkus(input)
    ),
    makeTool(
      "app_service_plans_list_usages",
      `Gets server farm usage information from GET ${FARM}/usages.`,
      "GET",
      `${FARM}/usages`,
      "AppServicePlans_ListUsages",
      usagesSchema,
      (input): Promise<CsmUsageQuotaCollection> =>
        client.listUsages({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          name: input.name,
          apiVersion: input.apiVersion,
          filter: input.filter,
        })
    ),
    makeTool(
      "app_service_plans_list_vnets",
      `Get all Virtual Networks associated with an App Service plan from GET ${FARM}/virtualNetworkConnections.`,
      "GET",
      `${FARM}/virtualNetworkConnections`,
      "AppServicePlans_ListVnets",
      farmSchema,
      (input): Promise<readonly VnetInfo[]> => client.listVnets(input)
    ),
    makeTool(
      "app_service_plans_get_vnet_from_server_farm",
      `Get a Virtual Network associated with an App Service plan from GET ${VNET}.`,
      "GET",
      VNET,
      "AppServicePlans_GetVnetFromServerFarm",
      vnetSchema,
      (input): Promise<VnetInfo> => client.getVnetFromServerFarm(input)
    ),
    makeTool(
      "app_service_plans_get_vnet_gateway",
      `Get a Virtual Network gateway from GET ${VNET}/gateways/{gatewayName}.`,
      "GET",
      `${VNET}/gateways/{gatewayName}`,
      "AppServicePlans_GetVnetGateway",
      gatewaySchema,
      (input): Promise<VnetGateway> => client.getVnetGateway(input)
    ),
    makeTool(
      "app_service_plans_update_vnet_gateway",
      `Update a Virtual Network gateway from PUT ${VNET}/gateways/{gatewayName}.`,
      "PUT",
      `${VNET}/gateways/{gatewayName}`,
      "AppServicePlans_UpdateVnetGateway",
      gatewaySchema.extend({ body: vnetGatewaySchema }).strict(),
      (input): Promise<VnetGateway> =>
        client.updateVnetGateway({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          name: input.name,
          vnetName: input.vnetName,
          gatewayName: input.gatewayName,
          apiVersion: input.apiVersion,
          body: input.body as VnetGateway,
        })
    ),
    makeTool(
      "app_service_plans_list_routes_for_vnet",
      `Get all routes that are associated with a Virtual Network in an App Service plan from GET ${VNET}/routes.`,
      "GET",
      `${VNET}/routes`,
      "AppServicePlans_ListRoutesForVnet",
      vnetSchema,
      (input): Promise<readonly VnetRoute[]> => client.listRoutesForVnet(input)
    ),
    makeTool(
      "app_service_plans_delete_vnet_route",
      `Delete a Virtual Network route in an App Service plan from DELETE ${ROUTE}.`,
      "DELETE",
      ROUTE,
      "AppServicePlans_DeleteVnetRoute",
      routeSchema,
      async (input): Promise<null> => {
        await client.deleteVnetRoute(input);
        return null;
      }
    ),
    makeTool(
      "app_service_plans_get_route_for_vnet",
      `Get a Virtual Network route in an App Service plan from GET ${ROUTE}.`,
      "GET",
      ROUTE,
      "AppServicePlans_GetRouteForVnet",
      routeSchema,
      (input): Promise<readonly VnetRoute[]> => client.getRouteForVnet(input)
    ),
    makeTool(
      "app_service_plans_update_vnet_route",
      `Create or update a Virtual Network route in an App Service plan from PATCH ${ROUTE}.`,
      "PATCH",
      ROUTE,
      "AppServicePlans_UpdateVnetRoute",
      routeSchema.extend({ body: vnetRouteSchema }).strict(),
      (input): Promise<VnetRoute> =>
        client.updateVnetRoute({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          name: input.name,
          vnetName: input.vnetName,
          routeName: input.routeName,
          apiVersion: input.apiVersion,
          body: input.body as VnetRoute,
        })
    ),
    makeTool(
      "app_service_plans_create_or_update_vnet_route",
      `Create or update a Virtual Network route in an App Service plan from PUT ${ROUTE}.`,
      "PUT",
      ROUTE,
      "AppServicePlans_CreateOrUpdateVnetRoute",
      routeSchema.extend({ body: vnetRouteSchema }).strict(),
      (input): Promise<VnetRoute> =>
        client.createOrUpdateVnetRoute({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          name: input.name,
          vnetName: input.vnetName,
          routeName: input.routeName,
          apiVersion: input.apiVersion,
          body: input.body as VnetRoute,
        })
    ),
    makeTool(
      "app_service_plans_reboot_worker",
      `Reboot a worker machine in an App Service plan from POST ${FARM}/workers/{workerName}/reboot.`,
      "POST",
      `${FARM}/workers/{workerName}/reboot`,
      "AppServicePlans_RebootWorker",
      workerSchema,
      async (input): Promise<null> => {
        await client.rebootWorker(input);
        return null;
      }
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
