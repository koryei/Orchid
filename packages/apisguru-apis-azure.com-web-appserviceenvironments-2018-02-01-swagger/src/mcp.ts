import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AddressResponse,
  type AppServiceEnvironmentCollection,
  type AppServiceEnvironmentResource,
  type ClientOptions,
  type HostingEnvironmentDiagnostics,
  type InboundEnvironmentEndpointCollection,
  type MetricDefinition,
  type Operation,
  type OutboundEnvironmentEndpointCollection,
  type Resource,
  type ResourceCollection,
  type ResourceMetricCollection,
  type SkuInfoCollection,
  type StampCapacityCollection,
  type Usage,
  type UsageCollection,
  type WorkerPoolCollection,
  type WorkerPoolResource,
} from "./client";
import { inspectToolInput, sanitizeErrorMessage } from "./security";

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

const SERVER_NAME = "apisguru-apis-azure.com-web-appserviceenvironments-2018-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const ENV_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}";
const MULTI_ROLE_BASE = `${ENV_BASE}/multiRolePools/default`;
const WORKER_POOL_BASE = `${ENV_BASE}/workerPools/{workerPoolName}`;

const NAME_MAX = 90;
const TEXT_MAX = 1_024;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Your Azure subscription ID (GUID-formatted string)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(NAME_MAX)
  .regex(/^[-\w.()]+$/)
  .describe("Name of the resource group to which the resource belongs");

const environmentNameSchema = z.string().min(1).max(NAME_MAX).describe("Name of the App Service Environment");

const workerPoolNameSchema = z.string().min(1).max(NAME_MAX).describe("Name of the worker pool");

const instanceNameSchema = z.string().min(1).max(NAME_MAX).describe("Name of the instance in the worker pool");

const diagnosticsNameSchema = z.string().min(1).max(NAME_MAX).describe("Name of the diagnostics item");

const apiVersionSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(-preview)?$/)
  .optional()
  .describe("API version override (defaults to 2018-02-01)");

const detailsSchema = z.boolean().optional().describe("Specify true to include instance details");

const filterSchema = z
  .string()
  .min(1)
  .max(TEXT_MAX)
  .optional()
  .describe("OData filter, e.g. (name.value eq 'Metric1') and startTime eq 2014-01-01T00:00:00Z");

const propertiesToIncludeSchema = z
  .string()
  .min(1)
  .max(TEXT_MAX)
  .optional()
  .describe("Comma separated list of app properties to include");

const timestampSchema = z.string().min(1).max(64).optional().describe("Metrics query timestamp");

const timeGrainSchema = z.string().min(1).max(64).optional().describe("Time granularity of the metrics query");

const shortTextSchema = z.string().max(TEXT_MAX);

const subscriptionScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const environmentSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: environmentNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const environmentDetailsSchema = environmentSchema
  .extend({ details: detailsSchema, filter: filterSchema })
  .strict();

const deleteEnvironmentSchema = environmentSchema
  .extend({
    forceDelete: z.boolean().optional().describe("Force the deletion even if resources remain"),
  })
  .strict();

const nameValuePairSchema = z.object({ name: shortTextSchema.optional(), value: shortTextSchema.optional() }).strict();

const virtualNetworkSchema = z
  .object({
    id: shortTextSchema.optional().describe("Resource id of the Virtual Network"),
    name: shortTextSchema.optional(),
    subnet: shortTextSchema.optional(),
    type: shortTextSchema.optional(),
  })
  .strict();

const workerPoolSchema = z
  .object({
    computeMode: z.enum(["Shared", "Dedicated", "Dynamic"]).optional(),
    instanceNames: z.array(z.string().max(NAME_MAX)).max(1_000).optional(),
    workerCount: z.number().int().optional().describe("Number of instances in the worker pool"),
    workerSize: shortTextSchema.optional().describe("VM size of the worker pool instances"),
    workerSizeId: z.number().int().optional(),
  })
  .strict();

const skuSchema = z
  .object({
    capacity: z.number().int().optional(),
    family: shortTextSchema.optional(),
    locations: z.array(z.string().max(NAME_MAX)).max(1_000).optional(),
    name: shortTextSchema.optional(),
    size: shortTextSchema.optional(),
    tier: shortTextSchema.optional(),
  })
  .strict();

const workerPoolResourceSchema = z
  .object({
    id: shortTextSchema.optional(),
    kind: shortTextSchema.optional(),
    name: shortTextSchema.optional(),
    type: shortTextSchema.optional(),
    properties: workerPoolSchema.optional(),
    sku: skuSchema.optional(),
  })
  .strict();

const environmentPropertiesSchema = z
  .object({
    apiManagementAccountId: shortTextSchema.optional(),
    clusterSettings: z.array(nameValuePairSchema).max(1_000).optional(),
    dnsSuffix: shortTextSchema.optional(),
    dynamicCacheEnabled: z.boolean().optional(),
    frontEndScaleFactor: z.number().int().optional(),
    hasLinuxWorkers: z.boolean().optional(),
    internalLoadBalancingMode: z.enum(["None", "Web", "Publishing"]).optional(),
    ipsslAddressCount: z.number().int().optional(),
    multiRoleCount: z.number().int().optional(),
    multiSize: shortTextSchema.optional(),
    name: shortTextSchema.optional(),
    sslCertKeyVaultId: shortTextSchema.optional(),
    sslCertKeyVaultSecretName: shortTextSchema.optional(),
    suspended: z.boolean().optional(),
    userWhitelistedIpRanges: z.array(z.string().max(NAME_MAX)).max(1_000).optional(),
    virtualNetwork: virtualNetworkSchema.optional(),
    vnetName: shortTextSchema.optional(),
    vnetResourceGroupName: shortTextSchema.optional(),
    vnetSubnetName: shortTextSchema.optional(),
    workerPools: z.array(workerPoolSchema).max(100).optional(),
  })
  .strict();

const environmentResourceSchema = z
  .object({
    id: shortTextSchema.optional(),
    kind: shortTextSchema.optional(),
    location: z.string().min(1).max(NAME_MAX).describe("Resource Location"),
    name: shortTextSchema.optional(),
    tags: z.record(z.string().max(TEXT_MAX)).optional(),
    type: shortTextSchema.optional(),
    properties: environmentPropertiesSchema.optional(),
  })
  .strict();

const environmentPatchSchema = z
  .object({
    id: shortTextSchema.optional(),
    kind: shortTextSchema.optional(),
    name: shortTextSchema.optional(),
    type: shortTextSchema.optional(),
    properties: environmentPropertiesSchema.optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = sanitizeErrorMessage(error);
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

/**
 * Validate hostile tool input before Zod ever sees it.
 *
 * Rejects prototype-polluting keys, pathological nesting depth and oversized
 * payloads so a single call cannot exhaust the process, then applies the strict
 * Zod schema and finally runs the handler.
 */
async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  try {
    inspectToolInput(input);
  } catch (error) {
    return errorResult(error);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data as z.infer<Schema>));
  } catch (error) {
    return errorResult(error);
  }
}

const workerPoolScopeSchema = environmentSchema.extend({ workerPoolName: workerPoolNameSchema }).strict();

const updateEnvironmentSchema = environmentSchema.extend({ parameters: environmentPatchSchema }).strict();
const createEnvironmentSchema = environmentSchema.extend({ parameters: environmentResourceSchema }).strict();
const changeVnetSchema = environmentSchema.extend({ parameters: virtualNetworkSchema }).strict();
const diagnosticsItemSchema = environmentSchema.extend({ diagnosticsName: diagnosticsNameSchema }).strict();
const updateMultiRolePoolSchema = environmentSchema.extend({ parameters: workerPoolResourceSchema }).strict();
const multiRoleInstanceSchema = environmentSchema.extend({ instance: instanceNameSchema }).strict();
const multiRoleInstanceMetricsSchema = multiRoleInstanceSchema.extend({ details: detailsSchema }).strict();
const multiRoleMetricsSchema = environmentDetailsSchema
  .extend({ startTime: timestampSchema, endTime: timestampSchema, timeGrain: timeGrainSchema })
  .strict();
const webAppsSchema = environmentSchema.extend({ propertiesToInclude: propertiesToIncludeSchema }).strict();
const usagesSchema = environmentSchema.extend({ filter: filterSchema }).strict();
const updateWorkerPoolSchema = workerPoolScopeSchema.extend({ parameters: workerPoolResourceSchema }).strict();
const workerPoolInstanceSchema = workerPoolScopeSchema.extend({ instance: instanceNameSchema }).strict();
const workerPoolInstanceMetricsSchema = workerPoolInstanceSchema
  .extend({ details: detailsSchema, filter: filterSchema })
  .strict();
const workerPoolMetricsSchema = workerPoolScopeSchema.extend({ details: detailsSchema, filter: filterSchema }).strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "app_service_environments_list",
      description: "Get all App Service Environments for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/hostingEnvironments",
      operationId: "AppServiceEnvironments_List",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(
          subscriptionScopeSchema,
          input,
          async (parsed): Promise<AppServiceEnvironmentCollection> =>
            client.listEnvironments({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "app_service_environments_list_by_resource_group",
      description: "Get all App Service Environments in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments",
      operationId: "AppServiceEnvironments_ListByResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(
          resourceGroupScopeSchema,
          input,
          async (parsed): Promise<AppServiceEnvironmentCollection> =>
            client.listByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "app_service_environments_delete",
      description: "Delete an App Service Environment.",
      method: "DELETE",
      path: ENV_BASE,
      operationId: "AppServiceEnvironments_Delete",
      inputSchema: deleteEnvironmentSchema,
      handler: (input) =>
        run(deleteEnvironmentSchema, input, async (parsed): Promise<null> => {
          await client.deleteEnvironment(
            { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
            parsed.forceDelete,
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "app_service_environments_get",
      description: "Get the properties of an App Service Environment.",
      method: "GET",
      path: ENV_BASE,
      operationId: "AppServiceEnvironments_Get",
      inputSchema: environmentSchema,
      handler: (input) =>
        run(
          environmentSchema,
          input,
          async (parsed): Promise<AppServiceEnvironmentResource> =>
            client.getEnvironment(
              { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_update",
      description: "Create or update an App Service Environment.",
      method: "PATCH",
      path: ENV_BASE,
      operationId: "AppServiceEnvironments_Update",
      inputSchema: updateEnvironmentSchema,
      handler: (input) =>
        run(
          updateEnvironmentSchema,
          input,
          async (parsed): Promise<AppServiceEnvironmentResource> =>
            client.updateEnvironment(
              { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
              parsed.parameters,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_create_or_update",
      description: "Create or update an App Service Environment.",
      method: "PUT",
      path: ENV_BASE,
      operationId: "AppServiceEnvironments_CreateOrUpdate",
      inputSchema: createEnvironmentSchema,
      handler: (input) =>
        run(
          createEnvironmentSchema,
          input,
          async (parsed): Promise<AppServiceEnvironmentResource> =>
            client.createOrUpdateEnvironment(
              { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
              parsed.parameters,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_list_capacities",
      description: "Get the used, available, and total worker capacity an App Service Environment.",
      method: "GET",
      path: `${ENV_BASE}/capacities/compute`,
      operationId: "AppServiceEnvironments_ListCapacities",
      inputSchema: environmentSchema,
      handler: (input) =>
        run(
          environmentSchema,
          input,
          async (parsed): Promise<StampCapacityCollection> =>
            client.listCapacities(
              { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_list_vips",
      description: "Get IP addresses assigned to an App Service Environment.",
      method: "GET",
      path: `${ENV_BASE}/capacities/virtualip`,
      operationId: "AppServiceEnvironments_ListVips",
      inputSchema: environmentSchema,
      handler: (input) =>
        run(
          environmentSchema,
          input,
          async (parsed): Promise<AddressResponse> =>
            client.listVips(
              { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_change_vnet",
      description: "Move an App Service Environment to a different VNET.",
      method: "POST",
      path: `${ENV_BASE}/changeVirtualNetwork`,
      operationId: "AppServiceEnvironments_ChangeVnet",
      inputSchema: changeVnetSchema,
      handler: (input) =>
        run(
          changeVnetSchema,
          input,
          async (parsed): Promise<ResourceCollection<Resource>> =>
            client.changeVnet(
              { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
              parsed.parameters,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_list_diagnostics",
      description: "Get diagnostic information for an App Service Environment.",
      method: "GET",
      path: `${ENV_BASE}/diagnostics`,
      operationId: "AppServiceEnvironments_ListDiagnostics",
      inputSchema: environmentSchema,
      handler: (input) =>
        run(
          environmentSchema,
          input,
          async (parsed): Promise<readonly HostingEnvironmentDiagnostics[]> =>
            client.listDiagnostics(
              { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_get_diagnostics_item",
      description: "Get a diagnostics item for an App Service Environment.",
      method: "GET",
      path: `${ENV_BASE}/diagnostics/{diagnosticsName}`,
      operationId: "AppServiceEnvironments_GetDiagnosticsItem",
      inputSchema: diagnosticsItemSchema,
      handler: (input) =>
        run(
          diagnosticsItemSchema,
          input,
          async (parsed): Promise<HostingEnvironmentDiagnostics> =>
            client.getDiagnosticsItem(
              {
                resourceGroupName: parsed.resourceGroupName,
                name: parsed.name,
                diagnosticsName: parsed.diagnosticsName,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_get_inbound_network_dependencies_endpoints",
      description: "Get the network endpoints of all inbound dependencies of an App Service Environment.",
      method: "GET",
      path: `${ENV_BASE}/inboundNetworkDependenciesEndpoints`,
      operationId: "AppServiceEnvironments_GetInboundNetworkDependenciesEndpoints",
      inputSchema: environmentSchema,
      handler: (input) =>
        run(
          environmentSchema,
          input,
          async (parsed): Promise<InboundEnvironmentEndpointCollection> =>
            client.getInboundNetworkDependenciesEndpoints(
              { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_list_metric_definitions",
      description: "Get global metric definitions of an App Service Environment.",
      method: "GET",
      path: `${ENV_BASE}/metricdefinitions`,
      operationId: "AppServiceEnvironments_ListMetricDefinitions",
      inputSchema: environmentSchema,
      handler: (input) =>
        run(
          environmentSchema,
          input,
          async (parsed): Promise<MetricDefinition> =>
            client.listMetricDefinitions(
              { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_list_metrics",
      description: "Get global metrics of an App Service Environment.",
      method: "GET",
      path: `${ENV_BASE}/metrics`,
      operationId: "AppServiceEnvironments_ListMetrics",
      inputSchema: environmentDetailsSchema,
      handler: (input) =>
        run(
          environmentDetailsSchema,
          input,
          async (parsed): Promise<ResourceMetricCollection> =>
            client.listMetrics(
              { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
              { details: parsed.details, filter: parsed.filter },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_list_multi_role_pools",
      description: "Get all multi-role pools.",
      method: "GET",
      path: `${ENV_BASE}/multiRolePools`,
      operationId: "AppServiceEnvironments_ListMultiRolePools",
      inputSchema: environmentSchema,
      handler: (input) =>
        run(
          environmentSchema,
          input,
          async (parsed): Promise<WorkerPoolCollection> =>
            client.listMultiRolePools(
              { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_get_multi_role_pool",
      description: "Get properties of a multi-role pool.",
      method: "GET",
      path: MULTI_ROLE_BASE,
      operationId: "AppServiceEnvironments_GetMultiRolePool",
      inputSchema: environmentSchema,
      handler: (input) =>
        run(
          environmentSchema,
          input,
          async (parsed): Promise<WorkerPoolResource> =>
            client.getMultiRolePool(
              { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_update_multi_role_pool",
      description: "Create or update a multi-role pool.",
      method: "PATCH",
      path: MULTI_ROLE_BASE,
      operationId: "AppServiceEnvironments_UpdateMultiRolePool",
      inputSchema: updateMultiRolePoolSchema,
      handler: (input) =>
        run(
          updateMultiRolePoolSchema,
          input,
          async (parsed): Promise<WorkerPoolResource> =>
            client.updateMultiRolePool(
              { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
              parsed.parameters,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_create_or_update_multi_role_pool",
      description: "Create or update a multi-role pool.",
      method: "PUT",
      path: MULTI_ROLE_BASE,
      operationId: "AppServiceEnvironments_CreateOrUpdateMultiRolePool",
      inputSchema: updateMultiRolePoolSchema,
      handler: (input) =>
        run(
          updateMultiRolePoolSchema,
          input,
          async (parsed): Promise<WorkerPoolResource> =>
            client.createOrUpdateMultiRolePool(
              { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
              parsed.parameters,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_list_multi_role_pool_instance_metric_definitions",
      description:
        "Get metric definitions for a specific instance of a multi-role pool of an App Service Environment.",
      method: "GET",
      path: `${MULTI_ROLE_BASE}/instances/{instance}/metricdefinitions`,
      operationId: "AppServiceEnvironments_ListMultiRolePoolInstanceMetricDefinitions",
      inputSchema: multiRoleInstanceSchema,
      handler: (input) =>
        run(
          multiRoleInstanceSchema,
          input,
          async (parsed): Promise<ResourceMetricCollection> =>
            client.listMultiRolePoolInstanceMetricDefinitions(
              {
                resourceGroupName: parsed.resourceGroupName,
                name: parsed.name,
                instance: parsed.instance,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_list_multi_role_pool_instance_metrics",
      description: "Get metrics for a specific instance of a multi-role pool of an App Service Environment.",
      method: "GET",
      path: `${MULTI_ROLE_BASE}/instances/{instance}/metrics`,
      operationId: "AppServiceEnvironments_ListMultiRolePoolInstanceMetrics",
      inputSchema: multiRoleInstanceMetricsSchema,
      handler: (input) =>
        run(
          multiRoleInstanceMetricsSchema,
          input,
          async (parsed): Promise<ResourceMetricCollection> =>
            client.listMultiRolePoolInstanceMetrics(
              {
                resourceGroupName: parsed.resourceGroupName,
                name: parsed.name,
                instance: parsed.instance,
              },
              { details: parsed.details },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_list_multi_role_metric_definitions",
      description: "Get metric definitions for a multi-role pool of an App Service Environment.",
      method: "GET",
      path: `${MULTI_ROLE_BASE}/metricdefinitions`,
      operationId: "AppServiceEnvironments_ListMultiRoleMetricDefinitions",
      inputSchema: environmentSchema,
      handler: (input) =>
        run(
          environmentSchema,
          input,
          async (parsed): Promise<ResourceMetricCollection> =>
            client.listMultiRoleMetricDefinitions(
              { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_list_multi_role_metrics",
      description: "Get metrics for a multi-role pool of an App Service Environment.",
      method: "GET",
      path: `${MULTI_ROLE_BASE}/metrics`,
      operationId: "AppServiceEnvironments_ListMultiRoleMetrics",
      inputSchema: multiRoleMetricsSchema,
      handler: (input) =>
        run(
          multiRoleMetricsSchema,
          input,
          async (parsed): Promise<ResourceMetricCollection> =>
            client.listMultiRoleMetrics(
              { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
              {
                startTime: parsed.startTime,
                endTime: parsed.endTime,
                timeGrain: parsed.timeGrain,
                details: parsed.details,
                filter: parsed.filter,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_list_multi_role_pool_skus",
      description: "Get available SKUs for scaling a multi-role pool.",
      method: "GET",
      path: `${MULTI_ROLE_BASE}/skus`,
      operationId: "AppServiceEnvironments_ListMultiRolePoolSkus",
      inputSchema: environmentSchema,
      handler: (input) =>
        run(
          environmentSchema,
          input,
          async (parsed): Promise<SkuInfoCollection> =>
            client.listMultiRolePoolSkus(
              { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_list_multi_role_usages",
      description: "Get usage metrics for a multi-role pool of an App Service Environment.",
      method: "GET",
      path: `${MULTI_ROLE_BASE}/usages`,
      operationId: "AppServiceEnvironments_ListMultiRoleUsages",
      inputSchema: environmentSchema,
      handler: (input) =>
        run(
          environmentSchema,
          input,
          async (parsed): Promise<UsageCollection> =>
            client.listMultiRoleUsages(
              { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_list_operations",
      description: "List all currently running operations on the App Service Environment.",
      method: "GET",
      path: `${ENV_BASE}/operations`,
      operationId: "AppServiceEnvironments_ListOperations",
      inputSchema: environmentSchema,
      handler: (input) =>
        run(
          environmentSchema,
          input,
          async (parsed): Promise<readonly Operation[]> =>
            client.listOperations(
              { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_get_outbound_network_dependencies_endpoints",
      description: "Get the network endpoints of all outbound dependencies of an App Service Environment.",
      method: "GET",
      path: `${ENV_BASE}/outboundNetworkDependenciesEndpoints`,
      operationId: "AppServiceEnvironments_GetOutboundNetworkDependenciesEndpoints",
      inputSchema: environmentSchema,
      handler: (input) =>
        run(
          environmentSchema,
          input,
          async (parsed): Promise<OutboundEnvironmentEndpointCollection> =>
            client.getOutboundNetworkDependenciesEndpoints(
              { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_reboot",
      description: "Reboot all machines in an App Service Environment.",
      method: "POST",
      path: `${ENV_BASE}/reboot`,
      operationId: "AppServiceEnvironments_Reboot",
      inputSchema: environmentSchema,
      handler: (input) =>
        run(environmentSchema, input, async (parsed): Promise<null> => {
          await client.reboot(
            { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "app_service_environments_resume",
      description: "Resume an App Service Environment.",
      method: "POST",
      path: `${ENV_BASE}/resume`,
      operationId: "AppServiceEnvironments_Resume",
      inputSchema: environmentSchema,
      handler: (input) =>
        run(
          environmentSchema,
          input,
          async (parsed): Promise<ResourceCollection<Resource>> =>
            client.resume(
              { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_list_app_service_plans",
      description: "Get all App Service plans in an App Service Environment.",
      method: "GET",
      path: `${ENV_BASE}/serverfarms`,
      operationId: "AppServiceEnvironments_ListAppServicePlans",
      inputSchema: environmentSchema,
      handler: (input) =>
        run(
          environmentSchema,
          input,
          async (parsed): Promise<ResourceCollection<Resource>> =>
            client.listAppServicePlans(
              { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_list_web_apps",
      description: "Get all apps in an App Service Environment.",
      method: "GET",
      path: `${ENV_BASE}/sites`,
      operationId: "AppServiceEnvironments_ListWebApps",
      inputSchema: webAppsSchema,
      handler: (input) =>
        run(
          webAppsSchema,
          input,
          async (parsed): Promise<ResourceCollection<Resource>> =>
            client.listWebApps(
              { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
              parsed.propertiesToInclude,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_suspend",
      description: "Suspend an App Service Environment.",
      method: "POST",
      path: `${ENV_BASE}/suspend`,
      operationId: "AppServiceEnvironments_Suspend",
      inputSchema: environmentSchema,
      handler: (input) =>
        run(
          environmentSchema,
          input,
          async (parsed): Promise<ResourceCollection<Resource>> =>
            client.suspend(
              { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_list_usages",
      description: "Get global usage metrics of an App Service Environment.",
      method: "GET",
      path: `${ENV_BASE}/usages`,
      operationId: "AppServiceEnvironments_ListUsages",
      inputSchema: usagesSchema,
      handler: (input) =>
        run(
          usagesSchema,
          input,
          async (parsed): Promise<ResourceCollection<Usage>> =>
            client.listUsages(
              { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
              parsed.filter,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_list_worker_pools",
      description: "Get all worker pools of an App Service Environment.",
      method: "GET",
      path: `${ENV_BASE}/workerPools`,
      operationId: "AppServiceEnvironments_ListWorkerPools",
      inputSchema: environmentSchema,
      handler: (input) =>
        run(
          environmentSchema,
          input,
          async (parsed): Promise<WorkerPoolCollection> =>
            client.listWorkerPools(
              { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_get_worker_pool",
      description: "Get properties of a worker pool.",
      method: "GET",
      path: WORKER_POOL_BASE,
      operationId: "AppServiceEnvironments_GetWorkerPool",
      inputSchema: workerPoolScopeSchema,
      handler: (input) =>
        run(workerPoolScopeSchema, input, async (parsed): Promise<WorkerPoolResource> =>
          client.getWorkerPool(
            {
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              workerPoolName: parsed.workerPoolName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "app_service_environments_update_worker_pool",
      description: "Create or update a worker pool.",
      method: "PATCH",
      path: WORKER_POOL_BASE,
      operationId: "AppServiceEnvironments_UpdateWorkerPool",
      inputSchema: updateWorkerPoolSchema,
      handler: (input) =>
        run(
          updateWorkerPoolSchema,
          input,
          async (parsed): Promise<WorkerPoolResource> =>
            client.updateWorkerPool(
              {
                resourceGroupName: parsed.resourceGroupName,
                name: parsed.name,
                workerPoolName: parsed.workerPoolName,
              },
              parsed.parameters,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_create_or_update_worker_pool",
      description: "Create or update a worker pool.",
      method: "PUT",
      path: WORKER_POOL_BASE,
      operationId: "AppServiceEnvironments_CreateOrUpdateWorkerPool",
      inputSchema: updateWorkerPoolSchema,
      handler: (input) =>
        run(
          updateWorkerPoolSchema,
          input,
          async (parsed): Promise<WorkerPoolResource> =>
            client.createOrUpdateWorkerPool(
              {
                resourceGroupName: parsed.resourceGroupName,
                name: parsed.name,
                workerPoolName: parsed.workerPoolName,
              },
              parsed.parameters,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_list_worker_pool_instance_metric_definitions",
      description: "Get metric definitions for a specific instance of a worker pool of an App Service Environment.",
      method: "GET",
      path: `${WORKER_POOL_BASE}/instances/{instance}/metricdefinitions`,
      operationId: "AppServiceEnvironments_ListWorkerPoolInstanceMetricDefinitions",
      inputSchema: workerPoolInstanceSchema,
      handler: (input) =>
        run(
          workerPoolInstanceSchema,
          input,
          async (parsed): Promise<ResourceMetricCollection> =>
            client.listWorkerPoolInstanceMetricDefinitions(
              {
                resourceGroupName: parsed.resourceGroupName,
                name: parsed.name,
                workerPoolName: parsed.workerPoolName,
                instance: parsed.instance,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_list_worker_pool_instance_metrics",
      description: "Get metrics for a specific instance of a worker pool of an App Service Environment.",
      method: "GET",
      path: `${WORKER_POOL_BASE}/instances/{instance}/metrics`,
      operationId: "AppServiceEnvironments_ListWorkerPoolInstanceMetrics",
      inputSchema: workerPoolInstanceMetricsSchema,
      handler: (input) =>
        run(
          workerPoolInstanceMetricsSchema,
          input,
          async (parsed): Promise<ResourceMetricCollection> =>
            client.listWorkerPoolInstanceMetrics(
              {
                resourceGroupName: parsed.resourceGroupName,
                name: parsed.name,
                workerPoolName: parsed.workerPoolName,
                instance: parsed.instance,
              },
              { details: parsed.details, filter: parsed.filter },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_list_web_worker_metric_definitions",
      description: "Get metric definitions for a worker pool of an App Service Environment.",
      method: "GET",
      path: `${WORKER_POOL_BASE}/metricdefinitions`,
      operationId: "AppServiceEnvironments_ListWebWorkerMetricDefinitions",
      inputSchema: workerPoolScopeSchema,
      handler: (input) =>
        run(workerPoolScopeSchema, input, async (parsed): Promise<ResourceMetricCollection> =>
          client.listWebWorkerMetricDefinitions(
            {
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              workerPoolName: parsed.workerPoolName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "app_service_environments_list_web_worker_metrics",
      description: "Get metrics for a worker pool of an App Service Environment.",
      method: "GET",
      path: `${WORKER_POOL_BASE}/metrics`,
      operationId: "AppServiceEnvironments_ListWebWorkerMetrics",
      inputSchema: workerPoolMetricsSchema,
      handler: (input) =>
        run(
          workerPoolMetricsSchema,
          input,
          async (parsed): Promise<ResourceMetricCollection> =>
            client.listWebWorkerMetrics(
              {
                resourceGroupName: parsed.resourceGroupName,
                name: parsed.name,
                workerPoolName: parsed.workerPoolName,
              },
              { details: parsed.details, filter: parsed.filter },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "app_service_environments_list_worker_pool_skus",
      description: "Get available SKUs for scaling a worker pool.",
      method: "GET",
      path: `${WORKER_POOL_BASE}/skus`,
      operationId: "AppServiceEnvironments_ListWorkerPoolSkus",
      inputSchema: workerPoolScopeSchema,
      handler: (input) =>
        run(workerPoolScopeSchema, input, async (parsed): Promise<SkuInfoCollection> =>
          client.listWorkerPoolSkus(
            {
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              workerPoolName: parsed.workerPoolName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "app_service_environments_list_web_worker_usages",
      description: "Get usage metrics for a worker pool of an App Service Environment.",
      method: "GET",
      path: `${WORKER_POOL_BASE}/usages`,
      operationId: "AppServiceEnvironments_ListWebWorkerUsages",
      inputSchema: workerPoolScopeSchema,
      handler: (input) =>
        run(workerPoolScopeSchema, input, async (parsed): Promise<UsageCollection> =>
          client.listWebWorkerUsages(
            {
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              workerPoolName: parsed.workerPoolName,
            },
            { apiVersion: parsed.apiVersion }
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
