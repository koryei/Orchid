import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AddressResponse,
  type AppServiceEnvironmentPatchResource,
  type AppServiceEnvironmentResource,
  type ArmResource,
  type ClientOptions,
  type HostingEnvironmentDiagnostics,
  type InboundEnvironmentEndpointCollection,
  type Operation,
  type OutboundEnvironmentEndpointCollection,
  type ResourceCollection,
  type ResourceMetricDefinition,
  type SkuInfo,
  type StampCapacity,
  type Usage,
  type VirtualNetworkProfile,
  type WorkerPoolResource,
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

/** Semantic MCP server exposing every operation of the App Service Environments API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-web-appserviceenvironments-2019-08-01-swagger";
const SERVER_VERSION = "2019-08-01";

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = z.string().min(1).describe("Name of the resource group to which the resource belongs");
const environmentName = z.string().min(1).describe("Name of the App Service Environment");
const workerPoolName = z.string().min(1).describe("Name of the worker pool");
const instance = z.string().min(1).describe("Name of the instance in the pool");
const diagnosticsName = z.string().min(1).describe("Name of the diagnostics item");
const skipToken = z.string().optional().describe("Page continuation token");
const top = z.number().int().positive().optional().describe("Number of items per page");

const armResourceFields = {
  id: z.string().optional(),
  kind: z.string().optional(),
  name: z.string().optional(),
  type: z.string().optional(),
  location: z.string().optional(),
  tags: z.record(z.string(), z.string()).optional(),
};

const skuDescription = z
  .object({
    name: z.string().optional(),
    tier: z.string().optional(),
    size: z.string().optional(),
    family: z.string().optional(),
    capacity: z.number().int().optional(),
    locations: z.array(z.string()).optional(),
    capabilities: z
      .array(
        z.object({ name: z.string().optional(), reason: z.string().optional(), value: z.string().optional() }).strict()
      )
      .optional(),
    skuCapacity: z
      .object({
        minimum: z.number().int().optional(),
        maximum: z.number().int().optional(),
        default: z.number().int().optional(),
        scaleType: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const workerPoolProperties = z
  .object({
    computeMode: z.enum(["Shared", "Dedicated", "Dynamic"]).optional(),
    instanceNames: z.array(z.string()).optional(),
    workerCount: z.number().int().optional(),
    workerSize: z.string().optional(),
    workerSizeId: z.number().int().optional(),
  })
  .strict();

const workerPoolResource = z
  .object({
    ...armResourceFields,
    properties: workerPoolProperties.optional(),
    sku: skuDescription.optional(),
  })
  .strict();

const environmentProperties = z
  .object({
    name: z.string().optional(),
    location: z.string().optional(),
    dnsSuffix: z.string().optional(),
    frontEndScaleFactor: z.number().int().optional(),
    multiSize: z.string().optional(),
    multiRoleCount: z.number().int().optional(),
    ipsslAddressCount: z.number().int().optional(),
    virtualNetwork: z
      .object({
        id: z.string().optional(),
        name: z.string().optional(),
        subnet: z.string().optional(),
        type: z.string().optional(),
      })
      .strict()
      .optional(),
    vnetName: z.string().optional(),
    vnetResourceGroupName: z.string().optional(),
    vnetSubnetName: z.string().optional(),
    workerPools: z.array(workerPoolProperties).optional(),
    clusterSettings: z.array(z.object({ name: z.string().optional(), value: z.string().optional() }).strict()).optional(),
  })
  .strict();

const environmentResource = z.object({ ...armResourceFields, properties: environmentProperties.optional() }).strict();

const virtualNetworkBody = z
  .object({
    id: z.string().optional().describe("Resource id of the Virtual Network"),
    name: z.string().optional(),
    subnet: z.string().optional(),
    type: z.string().optional(),
  })
  .strict();

const pagingSchema = z.object({ subscriptionId, skipToken, top }).strict();
const scopedSchema = z.object({ subscriptionId, resourceGroupName, name: environmentName }).strict();
const pagedScopedSchema = z.object({ subscriptionId, resourceGroupName, name: environmentName, skipToken, top }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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
      name: "app_service_environments_list",
      description: "Get all App Service Environments for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/hostingEnvironments",
      operationId: "AppServiceEnvironments_List",
      inputSchema: pagingSchema,
      handler: (input) =>
        run(pagingSchema, input, async (parsed): Promise<ResourceCollection<AppServiceEnvironmentResource>> =>
          client.list({ subscriptionId: parsed.subscriptionId, skipToken: parsed.skipToken, top: parsed.top })
        ),
    },
    {
      name: "app_service_environments_list_by_resource_group",
      description: "Get all App Service Environments in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments",
      operationId: "AppServiceEnvironments_ListByResourceGroup",
      inputSchema: z.object({ subscriptionId, resourceGroupName, skipToken, top }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, skipToken, top }).strict(),
          input,
          async (parsed): Promise<ResourceCollection<AppServiceEnvironmentResource>> =>
            client.listByResourceGroup(parsed.resourceGroupName, {
              subscriptionId: parsed.subscriptionId,
              skipToken: parsed.skipToken,
              top: parsed.top,
            })
        ),
    },
    {
      name: "app_service_environments_delete",
      description: "Delete an App Service Environment, optionally forcing deletion of contained resources.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}",
      operationId: "AppServiceEnvironments_Delete",
      inputSchema: z
        .object({ subscriptionId, resourceGroupName, name: environmentName, forceDelete: z.boolean().optional() })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ subscriptionId, resourceGroupName, name: environmentName, forceDelete: z.boolean().optional() })
            .strict(),
          input,
          async (parsed): Promise<void> => {
            await client.delete(
              parsed.resourceGroupName,
              parsed.name,
              parsed.forceDelete,
              parsed.subscriptionId
            );
          }
        ),
    },
    {
      name: "app_service_environments_get",
      description: "Get the properties of an App Service Environment.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}",
      operationId: "AppServiceEnvironments_Get",
      inputSchema: scopedSchema,
      handler: (input) =>
        run(scopedSchema, input, async (parsed): Promise<AppServiceEnvironmentResource> =>
          client.get(parsed.resourceGroupName, parsed.name, parsed.subscriptionId)
        ),
    },
    {
      name: "app_service_environments_update",
      description: "Create or update an App Service Environment using a PATCH request.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}",
      operationId: "AppServiceEnvironments_Update",
      inputSchema: z.object({ subscriptionId, resourceGroupName, name: environmentName, body: environmentResource }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, name: environmentName, body: environmentResource }).strict(),
          input,
          async (parsed): Promise<AppServiceEnvironmentResource> =>
            client.update(
              parsed.resourceGroupName,
              parsed.name,
              parsed.body as AppServiceEnvironmentPatchResource,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "app_service_environments_create_or_update",
      description: "Create or update an App Service Environment using a PUT request.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}",
      operationId: "AppServiceEnvironments_CreateOrUpdate",
      inputSchema: z.object({ subscriptionId, resourceGroupName, name: environmentName, body: environmentResource }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, name: environmentName, body: environmentResource }).strict(),
          input,
          async (parsed): Promise<AppServiceEnvironmentResource> =>
            client.createOrUpdate(
              parsed.resourceGroupName,
              parsed.name,
              parsed.body as AppServiceEnvironmentResource,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "app_service_environments_list_capacities",
      description: "Get the used, available and total worker capacity of an App Service Environment.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/capacities/compute",
      operationId: "AppServiceEnvironments_ListCapacities",
      inputSchema: scopedSchema,
      handler: (input) =>
        run(scopedSchema, input, async (parsed): Promise<ResourceCollection<StampCapacity>> =>
          client.listCapacities(parsed.resourceGroupName, parsed.name, parsed.subscriptionId)
        ),
    },
    {
      name: "app_service_environments_get_vip_info",
      description: "Get IP addresses assigned to an App Service Environment.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/capacities/virtualip",
      operationId: "AppServiceEnvironments_GetVipInfo",
      inputSchema: scopedSchema,
      handler: (input) =>
        run(scopedSchema, input, async (parsed): Promise<AddressResponse> =>
          client.getVipInfo(parsed.resourceGroupName, parsed.name, parsed.subscriptionId)
        ),
    },
    {
      name: "app_service_environments_change_vnet",
      description: "Move an App Service Environment to a different virtual network.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/changeVirtualNetwork",
      operationId: "AppServiceEnvironments_ChangeVnet",
      inputSchema: z.object({ subscriptionId, resourceGroupName, name: environmentName, body: virtualNetworkBody }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, name: environmentName, body: virtualNetworkBody }).strict(),
          input,
          async (parsed): Promise<unknown> =>
            client.changeVnet(
              parsed.resourceGroupName,
              parsed.name,
              parsed.body as VirtualNetworkProfile,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "app_service_environments_list_diagnostics",
      description: "Get diagnostic information for an App Service Environment.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/diagnostics",
      operationId: "AppServiceEnvironments_ListDiagnostics",
      inputSchema: scopedSchema,
      handler: (input) =>
        run(scopedSchema, input, async (parsed): Promise<HostingEnvironmentDiagnostics[]> =>
          client.listDiagnostics(parsed.resourceGroupName, parsed.name, parsed.subscriptionId)
        ),
    },
    {
      name: "app_service_environments_get_diagnostics_item",
      description: "Get a single diagnostics item for an App Service Environment.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/diagnostics/{diagnosticsName}",
      operationId: "AppServiceEnvironments_GetDiagnosticsItem",
      inputSchema: z.object({ subscriptionId, resourceGroupName, name: environmentName, diagnosticsName }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, name: environmentName, diagnosticsName }).strict(),
          input,
          async (parsed): Promise<HostingEnvironmentDiagnostics> =>
            client.getDiagnosticsItem(
              parsed.resourceGroupName,
              parsed.name,
              parsed.diagnosticsName,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "app_service_environments_get_inbound_network_dependencies_endpoints",
      description: "Get the network endpoints of all inbound dependencies of an App Service Environment.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/inboundNetworkDependenciesEndpoints",
      operationId: "AppServiceEnvironments_GetInboundNetworkDependenciesEndpoints",
      inputSchema: scopedSchema,
      handler: (input) =>
        run(scopedSchema, input, async (parsed): Promise<InboundEnvironmentEndpointCollection> =>
          client.getInboundNetworkDependenciesEndpoints(parsed.resourceGroupName, parsed.name, parsed.subscriptionId)
        ),
    },
    {
      name: "app_service_environments_list_multi_role_pools",
      description: "Get all multi-role pools of an App Service Environment.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools",
      operationId: "AppServiceEnvironments_ListMultiRolePools",
      inputSchema: scopedSchema,
      handler: (input) =>
        run(scopedSchema, input, async (parsed): Promise<ResourceCollection<WorkerPoolResource>> =>
          client.listMultiRolePools(parsed.resourceGroupName, parsed.name, parsed.subscriptionId)
        ),
    },
    {
      name: "app_service_environments_get_multi_role_pool",
      description: "Get properties of the multi-role pool.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools/default",
      operationId: "AppServiceEnvironments_GetMultiRolePool",
      inputSchema: scopedSchema,
      handler: (input) =>
        run(scopedSchema, input, async (parsed): Promise<WorkerPoolResource> =>
          client.getMultiRolePool(parsed.resourceGroupName, parsed.name, parsed.subscriptionId)
        ),
    },
    {
      name: "app_service_environments_update_multi_role_pool",
      description: "Create or update the multi-role pool using a PATCH request.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools/default",
      operationId: "AppServiceEnvironments_UpdateMultiRolePool",
      inputSchema: z.object({ subscriptionId, resourceGroupName, name: environmentName, body: workerPoolResource }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, name: environmentName, body: workerPoolResource }).strict(),
          input,
          async (parsed): Promise<WorkerPoolResource> =>
            client.updateMultiRolePool(
              parsed.resourceGroupName,
              parsed.name,
              parsed.body as WorkerPoolResource,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "app_service_environments_create_or_update_multi_role_pool",
      description: "Create or update the multi-role pool using a PUT request.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools/default",
      operationId: "AppServiceEnvironments_CreateOrUpdateMultiRolePool",
      inputSchema: z.object({ subscriptionId, resourceGroupName, name: environmentName, body: workerPoolResource }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, name: environmentName, body: workerPoolResource }).strict(),
          input,
          async (parsed): Promise<WorkerPoolResource> =>
            client.createOrUpdateMultiRolePool(
              parsed.resourceGroupName,
              parsed.name,
              parsed.body as WorkerPoolResource,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "app_service_environments_list_multi_role_pool_instance_metric_definitions",
      description: "Get metric definitions for a specific instance of the multi-role pool.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools/default/instances/{instance}/metricdefinitions",
      operationId: "AppServiceEnvironments_ListMultiRolePoolInstanceMetricDefinitions",
      inputSchema: z.object({ subscriptionId, resourceGroupName, name: environmentName, instance }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, name: environmentName, instance }).strict(),
          input,
          async (parsed): Promise<ResourceCollection<ResourceMetricDefinition>> =>
            client.listMultiRolePoolInstanceMetricDefinitions(
              parsed.resourceGroupName,
              parsed.name,
              parsed.instance,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "app_service_environments_list_multi_role_metric_definitions",
      description: "Get metric definitions for the multi-role pool.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools/default/metricdefinitions",
      operationId: "AppServiceEnvironments_ListMultiRoleMetricDefinitions",
      inputSchema: scopedSchema,
      handler: (input) =>
        run(scopedSchema, input, async (parsed): Promise<ResourceCollection<ResourceMetricDefinition>> =>
          client.listMultiRoleMetricDefinitions(parsed.resourceGroupName, parsed.name, parsed.subscriptionId)
        ),
    },
    {
      name: "app_service_environments_list_multi_role_pool_skus",
      description: "Get available SKUs for scaling the multi-role pool.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools/default/skus",
      operationId: "AppServiceEnvironments_ListMultiRolePoolSkus",
      inputSchema: scopedSchema,
      handler: (input) =>
        run(scopedSchema, input, async (parsed): Promise<ResourceCollection<SkuInfo>> =>
          client.listMultiRolePoolSkus(parsed.resourceGroupName, parsed.name, parsed.subscriptionId)
        ),
    },
    {
      name: "app_service_environments_list_multi_role_usages",
      description: "Get usage metrics for the multi-role pool.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/multiRolePools/default/usages",
      operationId: "AppServiceEnvironments_ListMultiRoleUsages",
      inputSchema: scopedSchema,
      handler: (input) =>
        run(scopedSchema, input, async (parsed): Promise<ResourceCollection<Usage>> =>
          client.listMultiRoleUsages(parsed.resourceGroupName, parsed.name, parsed.subscriptionId)
        ),
    },
    {
      name: "app_service_environments_list_operations",
      description: "List all currently running operations on the App Service Environment.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/operations",
      operationId: "AppServiceEnvironments_ListOperations",
      inputSchema: scopedSchema,
      handler: (input) =>
        run(scopedSchema, input, async (parsed): Promise<Operation[]> =>
          client.listOperations(parsed.resourceGroupName, parsed.name, parsed.subscriptionId)
        ),
    },
    {
      name: "app_service_environments_get_outbound_network_dependencies_endpoints",
      description: "Get the network endpoints of all outbound dependencies of an App Service Environment.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/outboundNetworkDependenciesEndpoints",
      operationId: "AppServiceEnvironments_GetOutboundNetworkDependenciesEndpoints",
      inputSchema: scopedSchema,
      handler: (input) =>
        run(scopedSchema, input, async (parsed): Promise<OutboundEnvironmentEndpointCollection> =>
          client.getOutboundNetworkDependenciesEndpoints(parsed.resourceGroupName, parsed.name, parsed.subscriptionId)
        ),
    },
    {
      name: "app_service_environments_reboot",
      description: "Reboot all machines in an App Service Environment.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/reboot",
      operationId: "AppServiceEnvironments_Reboot",
      inputSchema: scopedSchema,
      handler: (input) =>
        run(scopedSchema, input, async (parsed): Promise<void> => {
          await client.reboot(parsed.resourceGroupName, parsed.name, parsed.subscriptionId);
        }),
    },
    {
      name: "app_service_environments_resume",
      description: "Resume an App Service Environment.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/resume",
      operationId: "AppServiceEnvironments_Resume",
      inputSchema: scopedSchema,
      handler: (input) =>
        run(scopedSchema, input, async (parsed): Promise<unknown> =>
          client.resume(parsed.resourceGroupName, parsed.name, parsed.subscriptionId)
        ),
    },
    {
      name: "app_service_environments_list_app_service_plans",
      description: "Get all App Service plans in an App Service Environment.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/serverfarms",
      operationId: "AppServiceEnvironments_ListAppServicePlans",
      inputSchema: scopedSchema,
      handler: (input) =>
        run(scopedSchema, input, async (parsed): Promise<ResourceCollection<ArmResource>> =>
          client.listAppServicePlans(parsed.resourceGroupName, parsed.name, parsed.subscriptionId)
        ),
    },
    {
      name: "app_service_environments_list_web_apps",
      description: "Get all apps in an App Service Environment.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/sites",
      operationId: "AppServiceEnvironments_ListWebApps",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          name: environmentName,
          propertiesToInclude: z.string().optional().describe("Comma separated list of app properties to include"),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              name: environmentName,
              propertiesToInclude: z.string().optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<ResourceCollection<ArmResource>> =>
            client.listWebApps(parsed.resourceGroupName, parsed.name, {
              subscriptionId: parsed.subscriptionId,
              propertiesToInclude: parsed.propertiesToInclude,
            })
        ),
    },
    {
      name: "app_service_environments_suspend",
      description: "Suspend an App Service Environment.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/suspend",
      operationId: "AppServiceEnvironments_Suspend",
      inputSchema: scopedSchema,
      handler: (input) =>
        run(scopedSchema, input, async (parsed): Promise<unknown> =>
          client.suspend(parsed.resourceGroupName, parsed.name, parsed.subscriptionId)
        ),
    },
    {
      name: "app_service_environments_list_usages",
      description: "Get global usage metrics of an App Service Environment.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/usages",
      operationId: "AppServiceEnvironments_ListUsages",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          name: environmentName,
          filter: z.string().optional().describe("OData filter for the usages query"),
          skipToken,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ subscriptionId, resourceGroupName, name: environmentName, filter: z.string().optional(), skipToken })
            .strict(),
          input,
          async (parsed): Promise<ResourceCollection<ArmResource>> =>
            client.listUsages(parsed.resourceGroupName, parsed.name, {
              subscriptionId: parsed.subscriptionId,
              filter: parsed.filter,
              skipToken: parsed.skipToken,
            })
        ),
    },
    {
      name: "app_service_environments_list_worker_pools",
      description: "Get all worker pools of an App Service Environment.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/workerPools",
      operationId: "AppServiceEnvironments_ListWorkerPools",
      inputSchema: scopedSchema,
      handler: (input) =>
        run(scopedSchema, input, async (parsed): Promise<ResourceCollection<WorkerPoolResource>> =>
          client.listWorkerPools(parsed.resourceGroupName, parsed.name, parsed.subscriptionId)
        ),
    },
    {
      name: "app_service_environments_get_worker_pool",
      description: "Get properties of a worker pool.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/workerPools/{workerPoolName}",
      operationId: "AppServiceEnvironments_GetWorkerPool",
      inputSchema: z.object({ subscriptionId, resourceGroupName, name: environmentName, workerPoolName }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, name: environmentName, workerPoolName }).strict(),
          input,
          async (parsed): Promise<WorkerPoolResource> =>
            client.getWorkerPool(parsed.resourceGroupName, parsed.name, parsed.workerPoolName, parsed.subscriptionId)
        ),
    },
    {
      name: "app_service_environments_update_worker_pool",
      description: "Create or update a worker pool using a PATCH request.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/workerPools/{workerPoolName}",
      operationId: "AppServiceEnvironments_UpdateWorkerPool",
      inputSchema: z
        .object({ subscriptionId, resourceGroupName, name: environmentName, workerPoolName, body: workerPoolResource })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ subscriptionId, resourceGroupName, name: environmentName, workerPoolName, body: workerPoolResource })
            .strict(),
          input,
          async (parsed): Promise<WorkerPoolResource> =>
            client.updateWorkerPool(
              parsed.resourceGroupName,
              parsed.name,
              parsed.workerPoolName,
              parsed.body as WorkerPoolResource,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "app_service_environments_create_or_update_worker_pool",
      description: "Create or update a worker pool using a PUT request.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/workerPools/{workerPoolName}",
      operationId: "AppServiceEnvironments_CreateOrUpdateWorkerPool",
      inputSchema: z
        .object({ subscriptionId, resourceGroupName, name: environmentName, workerPoolName, body: workerPoolResource })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ subscriptionId, resourceGroupName, name: environmentName, workerPoolName, body: workerPoolResource })
            .strict(),
          input,
          async (parsed): Promise<WorkerPoolResource> =>
            client.createOrUpdateWorkerPool(
              parsed.resourceGroupName,
              parsed.name,
              parsed.workerPoolName,
              parsed.body as WorkerPoolResource,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "app_service_environments_list_worker_pool_instance_metric_definitions",
      description: "Get metric definitions for a specific instance of a worker pool.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/workerPools/{workerPoolName}/instances/{instance}/metricdefinitions",
      operationId: "AppServiceEnvironments_ListWorkerPoolInstanceMetricDefinitions",
      inputSchema: z
        .object({ subscriptionId, resourceGroupName, name: environmentName, workerPoolName, instance })
        .strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, name: environmentName, workerPoolName, instance }).strict(),
          input,
          async (parsed): Promise<ResourceCollection<ResourceMetricDefinition>> =>
            client.listWorkerPoolInstanceMetricDefinitions(
              parsed.resourceGroupName,
              parsed.name,
              parsed.workerPoolName,
              parsed.instance,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "app_service_environments_list_web_worker_metric_definitions",
      description: "Get metric definitions for a worker pool.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/workerPools/{workerPoolName}/metricdefinitions",
      operationId: "AppServiceEnvironments_ListWebWorkerMetricDefinitions",
      inputSchema: z.object({ subscriptionId, resourceGroupName, name: environmentName, workerPoolName }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, name: environmentName, workerPoolName }).strict(),
          input,
          async (parsed): Promise<ResourceCollection<ResourceMetricDefinition>> =>
            client.listWebWorkerMetricDefinitions(
              parsed.resourceGroupName,
              parsed.name,
              parsed.workerPoolName,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "app_service_environments_list_worker_pool_skus",
      description: "Get available SKUs for scaling a worker pool.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/workerPools/{workerPoolName}/skus",
      operationId: "AppServiceEnvironments_ListWorkerPoolSkus",
      inputSchema: z.object({ subscriptionId, resourceGroupName, name: environmentName, workerPoolName }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, name: environmentName, workerPoolName }).strict(),
          input,
          async (parsed): Promise<ResourceCollection<SkuInfo>> =>
            client.listWorkerPoolSkus(
              parsed.resourceGroupName,
              parsed.name,
              parsed.workerPoolName,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "app_service_environments_list_web_worker_usages",
      description: "Get usage metrics for a worker pool.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/workerPools/{workerPoolName}/usages",
      operationId: "AppServiceEnvironments_ListWebWorkerUsages",
      inputSchema: z.object({ subscriptionId, resourceGroupName, name: environmentName, workerPoolName }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, name: environmentName, workerPoolName }).strict(),
          input,
          async (parsed): Promise<ResourceCollection<Usage>> =>
            client.listWebWorkerUsages(
              parsed.resourceGroupName,
              parsed.name,
              parsed.workerPoolName,
              parsed.subscriptionId
            )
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
