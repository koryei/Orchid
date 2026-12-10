import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  redactSecrets,
  type AddressResponse,
  type CallOptions,
  type ClientOptions,
  type CsmUsageQuotaCollection,
  type DiagnosticsParams,
  type EnvironmentParams,
  type HostingEnvironmentCollection,
  type HostingEnvironmentDiagnostics,
  type HostingEnvironmentResource,
  type InstanceParams,
  type MetricCollection,
  type MetricDefinition,
  type MetricsOptions,
  type Operation,
  type ResourceCollection,
  type ResourceMetricDefinitionCollection,
  type ArmResource,
  type SkuInfoCollection,
  type StampCapacityCollection,
  type UsageCollection,
  type WorkerPoolCollection,
  type WorkerPoolParams,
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

/** Semantic MCP server exposing every operation of the Azure App Service Environments API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-web-appserviceenvironments-2016-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_ENVIRONMENTS = "/subscriptions/{subscriptionId}/providers/Microsoft.Web/hostingEnvironments";
const RESOURCE_GROUP_ENVIRONMENTS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments";
const ENVIRONMENT = `${RESOURCE_GROUP_ENVIRONMENTS}/{name}`;
const MULTI_ROLE_POOL = `${ENVIRONMENT}/multiRolePools/default`;
const WORKER_POOL = `${ENVIRONMENT}/workerPools/{workerPoolName}`;

/** Hard resource limits that stop oversized / deeply nested tool payloads. */
const MAX_INPUT_DEPTH = 12;
const MAX_INPUT_NODES = 2_000;
const MAX_INPUT_STRING = 4_096;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Walk an untrusted MCP input and reject prototype-pollution keys, cycles,
 * oversized strings, and deeply nested structures before Zod sees them.
 */
export function guardToolInput(input: unknown): unknown {
  const seen = new Set<unknown>();
  let nodes = 0;
  const walk = (value: unknown, depth: number): unknown => {
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      throw new Error("Input exceeds the maximum allowed node count");
    }
    if (depth > MAX_INPUT_DEPTH) {
      throw new Error("Input nesting depth exceeded");
    }
    if (typeof value === "string") {
      if (value.length > MAX_INPUT_STRING) {
        throw new Error("Input string exceeds the maximum allowed length");
      }
      return value;
    }
    if (value === null || typeof value !== "object") {
      return value;
    }
    if (seen.has(value)) {
      throw new Error("Cyclic input rejected");
    }
    seen.add(value);
    if (Array.isArray(value)) {
      return value.map((entry) => walk(entry, depth + 1));
    }
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error("Prototype pollution attempt rejected");
      }
      out[key] = walk(source[key], depth + 1);
    }
    return out;
  };
  return walk(input, 0);
}

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .optional()
  .describe("Your Azure subscription ID (defaults to the client's subscription)");

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(?:-[a-z0-9]+)?$/)
  .optional()
  .describe("Client API version override (defaults to 2016-09-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("Name of the resource group to which the resource belongs");

const environmentNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Name of the App Service Environment");

const workerPoolNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Name of the worker pool");

const instanceSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Name of the instance in the worker pool");

const diagnosticsNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Name of the diagnostics item");

const detailsSchema = z
  .boolean()
  .optional()
  .describe("Specify true to include instance details (default false)");

const filterSchema = z
  .string()
  .min(1)
  .max(1_024)
  .optional()
  .describe("OData filter expression, e.g. $filter=(name.value eq 'Metric1')");

const startTimeSchema = z.string().min(1).max(64).optional().describe("Beginning time of the metrics query");
const endTimeSchema = z.string().min(1).max(64).optional().describe("End time of the metrics query");
const timeGrainSchema = z.string().min(1).max(64).optional().describe("Time granularity of the metrics query");

const forceDeleteSchema = z
  .boolean()
  .optional()
  .describe("Specify true to force deletion even if the environment contains resources");

const propertiesToIncludeSchema = z
  .string()
  .min(1)
  .max(1_024)
  .optional()
  .describe("Comma separated list of app properties to include");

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

const environmentScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: environmentNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const environmentMetricsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: environmentNameSchema,
    details: detailsSchema,
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const multiRoleMetricsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: environmentNameSchema,
    startTime: startTimeSchema,
    endTime: endTimeSchema,
    timeGrain: timeGrainSchema,
    details: detailsSchema,
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const workerPoolScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: environmentNameSchema,
    workerPoolName: workerPoolNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const workerPoolMetricsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: environmentNameSchema,
    workerPoolName: workerPoolNameSchema,
    details: detailsSchema,
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const workerPoolInstanceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: environmentNameSchema,
    workerPoolName: workerPoolNameSchema,
    instance: instanceSchema,
    details: detailsSchema,
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const multiRoleInstanceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: environmentNameSchema,
    instance: instanceSchema,
    details: detailsSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const diagnosticsItemSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: environmentNameSchema,
    diagnosticsName: diagnosticsNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const workerPoolPropertiesSchema = z
  .object({
    computeMode: z.enum(["Shared", "Dedicated", "Dynamic"]).optional().describe("Shared or dedicated app hosting"),
    workerCount: z.number().int().min(0).max(1_000).optional().describe("Number of instances in the worker pool"),
    workerSize: z.string().min(1).max(64).optional().describe("VM size of the worker pool instances"),
    workerSizeId: z.number().int().min(0).max(1_000).optional().describe("Worker size ID for referencing this worker pool"),
  })
  .strict();

const skuSchema = z
  .object({
    name: z.string().min(1).max(128).optional(),
    tier: z.string().min(1).max(128).optional(),
    size: z.string().min(1).max(128).optional(),
    family: z.string().min(1).max(128).optional(),
    capacity: z.number().int().min(0).max(1_000).optional(),
  })
  .strict();

const workerPoolResourceSchema = z
  .object({
    kind: z.string().max(256).optional().describe("Kind of resource"),
    sku: skuSchema.optional(),
    properties: workerPoolPropertiesSchema.optional(),
  })
  .strict();

const virtualNetworkSchema = z
  .object({
    id: z.string().min(1).max(1_024).optional().describe("Resource id of the Virtual Network"),
    subnet: z.string().min(1).max(1_024).optional().describe("Subnet within the Virtual Network"),
  })
  .strict();

const environmentPropertiesSchema = z
  .object({
    name: z.string().min(1).max(64).optional(),
    location: z.string().min(1).max(128).optional(),
    dnsSuffix: z.string().min(1).max(256).optional(),
    virtualNetwork: virtualNetworkSchema.optional(),
    workerPools: z.array(workerPoolPropertiesSchema).max(64).optional(),
    frontEndScaleFactor: z.number().int().min(0).max(1_000).optional(),
    multiSize: z.string().min(1).max(64).optional(),
    multiRoleCount: z.number().int().min(0).max(1_000).optional(),
    ipsslAddressCount: z.number().int().min(0).max(1_000).optional(),
    internalLoadBalancingMode: z.enum(["None", "Web", "Publishing"]).optional(),
    userWhitelistedIpRanges: z.array(z.string().max(128)).max(256).optional(),
    apiManagementAccountId: z.string().min(1).max(1_024).optional(),
    suspended: z.boolean().optional(),
    dynamicCacheEnabled: z.boolean().optional(),
    clusterSettings: z
      .array(z.object({ name: z.string().max(256).optional(), value: z.string().max(1_024).optional() }).strict())
      .max(256)
      .optional(),
    vnetName: z.string().min(1).max(256).optional(),
    vnetResourceGroupName: z.string().min(1).max(90).optional(),
    vnetSubnetName: z.string().min(1).max(256).optional(),
  })
  .strict();

const environmentResourceSchema = z
  .object({
    location: z.string().min(1).max(128).describe("Resource location"),
    tags: z.record(z.string().max(1_024)).optional(),
    kind: z.string().max(256).optional(),
    properties: environmentPropertiesSchema.optional(),
  })
  .strict();

const environmentPatchSchema = environmentResourceSchema.partial();

const createEnvironmentSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: environmentNameSchema,
    environment: environmentResourceSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateEnvironmentSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: environmentNameSchema,
    environment: environmentPatchSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const deleteEnvironmentSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: environmentNameSchema,
    forceDelete: forceDeleteSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const multiRolePoolSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: environmentNameSchema,
    workerPool: workerPoolResourceSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const workerPoolMutationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: environmentNameSchema,
    workerPoolName: workerPoolNameSchema,
    workerPool: workerPoolResourceSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const webAppsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: environmentNameSchema,
    propertiesToInclude: propertiesToIncludeSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function environmentParams(parsed: {
  subscriptionId?: string;
  resourceGroupName: string;
  name: string;
}): EnvironmentParams {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    name: parsed.name,
  };
}

function workerPoolParams(parsed: {
  subscriptionId?: string;
  resourceGroupName: string;
  name: string;
  workerPoolName: string;
}): WorkerPoolParams {
  return { ...environmentParams(parsed), workerPoolName: parsed.workerPoolName };
}

function instanceParams(parsed: {
  subscriptionId?: string;
  resourceGroupName: string;
  name: string;
  workerPoolName: string;
  instance: string;
}): InstanceParams {
  return { ...workerPoolParams(parsed), instance: parsed.instance };
}

function diagnosticsParams(parsed: {
  subscriptionId?: string;
  resourceGroupName: string;
  name: string;
  diagnosticsName: string;
}): DiagnosticsParams {
  return { ...environmentParams(parsed), diagnosticsName: parsed.diagnosticsName };
}

function callOptions(parsed: { apiVersion?: string }): CallOptions {
  return { apiVersion: parsed.apiVersion };
}

function metricsOptions(parsed: { apiVersion?: string; details?: boolean; filter?: string }): MetricsOptions {
  return { apiVersion: parsed.apiVersion, details: parsed.details, filter: parsed.filter };
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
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
    parsed = schema.parse(guardToolInput(input));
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
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly execute: (parsed: z.infer<Schema>) => Promise<Out>;
}

function defineTool<Schema extends z.ZodTypeAny, Out>(config: ToolConfig<Schema, Out>): McpTool<Schema> {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.schema,
    handler: (input) => run(config.schema, input, config.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "ase_list",
      description: "Get all App Service Environments for a subscription.",
      method: "GET",
      path: SUBSCRIPTION_ENVIRONMENTS,
      operationId: "AppServiceEnvironments_List",
      schema: subscriptionScopeSchema,
      execute: async (parsed): Promise<HostingEnvironmentCollection> => client.listEnvironments(callOptions(parsed)),
    }),
    defineTool({
      name: "ase_list_by_resource_group",
      description: "Get all App Service Environments in a resource group.",
      method: "GET",
      path: RESOURCE_GROUP_ENVIRONMENTS,
      operationId: "AppServiceEnvironments_ListByResourceGroup",
      schema: resourceGroupScopeSchema,
      execute: async (parsed): Promise<HostingEnvironmentCollection> =>
        client.listEnvironmentsByResourceGroup(parsed.resourceGroupName, callOptions(parsed)),
    }),
    defineTool({
      name: "ase_delete",
      description: "Delete an App Service Environment.",
      method: "DELETE",
      path: ENVIRONMENT,
      operationId: "AppServiceEnvironments_Delete",
      schema: deleteEnvironmentSchema,
      execute: async (parsed): Promise<null> => {
        await client.deleteEnvironment(environmentParams(parsed), {
          ...callOptions(parsed),
          forceDelete: parsed.forceDelete,
        });
        return null;
      },
    }),
    defineTool({
      name: "ase_get",
      description: "Get the properties of an App Service Environment.",
      method: "GET",
      path: ENVIRONMENT,
      operationId: "AppServiceEnvironments_Get",
      schema: environmentScopeSchema,
      execute: async (parsed): Promise<HostingEnvironmentResource> =>
        client.getEnvironment(environmentParams(parsed), callOptions(parsed)),
    }),
    defineTool({
      name: "ase_update",
      description: "Create or update an App Service Environment with a PATCH.",
      method: "PATCH",
      path: ENVIRONMENT,
      operationId: "AppServiceEnvironments_Update",
      schema: updateEnvironmentSchema,
      execute: async (parsed): Promise<HostingEnvironmentResource> =>
        client.updateEnvironment(environmentParams(parsed), parsed.environment, callOptions(parsed)),
    }),
    defineTool({
      name: "ase_create_or_update",
      description: "Create or update an App Service Environment.",
      method: "PUT",
      path: ENVIRONMENT,
      operationId: "AppServiceEnvironments_CreateOrUpdate",
      schema: createEnvironmentSchema,
      execute: async (parsed): Promise<HostingEnvironmentResource> =>
        client.createOrUpdateEnvironment(environmentParams(parsed), parsed.environment, callOptions(parsed)),
    }),
    defineTool({
      name: "ase_list_capacities",
      description: "Get the used, available, and total worker capacity of an App Service Environment.",
      method: "GET",
      path: `${ENVIRONMENT}/capacities/compute`,
      operationId: "AppServiceEnvironments_ListCapacities",
      schema: environmentScopeSchema,
      execute: async (parsed): Promise<StampCapacityCollection> =>
        client.listCapacities(environmentParams(parsed), callOptions(parsed)),
    }),
    defineTool({
      name: "ase_list_vips",
      description: "Get IP addresses assigned to an App Service Environment.",
      method: "GET",
      path: `${ENVIRONMENT}/capacities/virtualip`,
      operationId: "AppServiceEnvironments_ListVips",
      schema: environmentScopeSchema,
      execute: async (parsed): Promise<AddressResponse> => client.listVips(environmentParams(parsed), callOptions(parsed)),
    }),
    defineTool({
      name: "ase_list_diagnostics",
      description: "Get diagnostic information for an App Service Environment.",
      method: "GET",
      path: `${ENVIRONMENT}/diagnostics`,
      operationId: "AppServiceEnvironments_ListDiagnostics",
      schema: environmentScopeSchema,
      execute: async (parsed): Promise<readonly HostingEnvironmentDiagnostics[]> =>
        client.listDiagnostics(environmentParams(parsed), callOptions(parsed)),
    }),
    defineTool({
      name: "ase_get_diagnostics_item",
      description: "Get a diagnostics item for an App Service Environment.",
      method: "GET",
      path: `${ENVIRONMENT}/diagnostics/{diagnosticsName}`,
      operationId: "AppServiceEnvironments_GetDiagnosticsItem",
      schema: diagnosticsItemSchema,
      execute: async (parsed): Promise<HostingEnvironmentDiagnostics> =>
        client.getDiagnosticsItem(diagnosticsParams(parsed), callOptions(parsed)),
    }),
    defineTool({
      name: "ase_list_metric_definitions",
      description: "Get global metric definitions of an App Service Environment.",
      method: "GET",
      path: `${ENVIRONMENT}/metricdefinitions`,
      operationId: "AppServiceEnvironments_ListMetricDefinitions",
      schema: environmentScopeSchema,
      execute: async (parsed): Promise<MetricDefinition> =>
        client.listMetricDefinitions(environmentParams(parsed), callOptions(parsed)),
    }),
    defineTool({
      name: "ase_list_metrics",
      description: "Get global metrics of an App Service Environment.",
      method: "GET",
      path: `${ENVIRONMENT}/metrics`,
      operationId: "AppServiceEnvironments_ListMetrics",
      schema: environmentMetricsSchema,
      execute: async (parsed): Promise<MetricCollection> =>
        client.listMetrics(environmentParams(parsed), metricsOptions(parsed)),
    }),
    defineTool({
      name: "ase_list_multi_role_pools",
      description: "Get all multi-role pools.",
      method: "GET",
      path: `${ENVIRONMENT}/multiRolePools`,
      operationId: "AppServiceEnvironments_ListMultiRolePools",
      schema: environmentScopeSchema,
      execute: async (parsed): Promise<WorkerPoolCollection> =>
        client.listMultiRolePools(environmentParams(parsed), callOptions(parsed)),
    }),
    defineTool({
      name: "ase_get_multi_role_pool",
      description: "Get properties of a multi-role pool.",
      method: "GET",
      path: MULTI_ROLE_POOL,
      operationId: "AppServiceEnvironments_GetMultiRolePool",
      schema: environmentScopeSchema,
      execute: async (parsed): Promise<WorkerPoolResource> =>
        client.getMultiRolePool(environmentParams(parsed), callOptions(parsed)),
    }),
    defineTool({
      name: "ase_update_multi_role_pool",
      description: "Create or update a multi-role pool with a PATCH.",
      method: "PATCH",
      path: MULTI_ROLE_POOL,
      operationId: "AppServiceEnvironments_UpdateMultiRolePool",
      schema: multiRolePoolSchema,
      execute: async (parsed): Promise<WorkerPoolResource> =>
        client.updateMultiRolePool(environmentParams(parsed), parsed.workerPool, callOptions(parsed)),
    }),
    defineTool({
      name: "ase_create_or_update_multi_role_pool",
      description: "Create or update a multi-role pool.",
      method: "PUT",
      path: MULTI_ROLE_POOL,
      operationId: "AppServiceEnvironments_CreateOrUpdateMultiRolePool",
      schema: multiRolePoolSchema,
      execute: async (parsed): Promise<WorkerPoolResource> =>
        client.createOrUpdateMultiRolePool(environmentParams(parsed), parsed.workerPool, callOptions(parsed)),
    }),
    defineTool({
      name: "ase_list_multi_role_pool_instance_metric_definitions",
      description: "Get metric definitions for a specific instance of a multi-role pool.",
      method: "GET",
      path: `${MULTI_ROLE_POOL}/instances/{instance}/metricdefinitions`,
      operationId: "AppServiceEnvironments_ListMultiRolePoolInstanceMetricDefinitions",
      schema: multiRoleInstanceSchema,
      execute: async (parsed): Promise<ResourceMetricDefinitionCollection> =>
        client.listMultiRolePoolInstanceMetricDefinitions(
          instanceParams({ ...parsed, workerPoolName: "default" }),
          callOptions(parsed)
        ),
    }),
    defineTool({
      name: "ase_list_multi_role_pool_instance_metrics",
      description: "Get metrics for a specific instance of a multi-role pool.",
      method: "GET",
      path: `${MULTI_ROLE_POOL}/instances/{instance}/metrics`,
      operationId: "AppServiceEnvironments_ListMultiRolePoolInstanceMetrics",
      schema: multiRoleInstanceSchema,
      execute: async (parsed): Promise<MetricCollection> =>
        client.listMultiRolePoolInstanceMetrics(
          instanceParams({ ...parsed, workerPoolName: "default" }),
          metricsOptions(parsed)
        ),
    }),
    defineTool({
      name: "ase_list_multi_role_metric_definitions",
      description: "Get metric definitions for a multi-role pool.",
      method: "GET",
      path: `${MULTI_ROLE_POOL}/metricdefinitions`,
      operationId: "AppServiceEnvironments_ListMultiRoleMetricDefinitions",
      schema: environmentScopeSchema,
      execute: async (parsed): Promise<ResourceMetricDefinitionCollection> =>
        client.listMultiRoleMetricDefinitions(environmentParams(parsed), callOptions(parsed)),
    }),
    defineTool({
      name: "ase_list_multi_role_metrics",
      description: "Get metrics for a multi-role pool.",
      method: "GET",
      path: `${MULTI_ROLE_POOL}/metrics`,
      operationId: "AppServiceEnvironments_ListMultiRoleMetrics",
      schema: multiRoleMetricsSchema,
      execute: async (parsed): Promise<MetricCollection> =>
        client.listMultiRoleMetrics(environmentParams(parsed), {
          ...metricsOptions(parsed),
          startTime: parsed.startTime,
          endTime: parsed.endTime,
          timeGrain: parsed.timeGrain,
        }),
    }),
    defineTool({
      name: "ase_list_multi_role_pool_skus",
      description: "Get available SKUs for scaling a multi-role pool.",
      method: "GET",
      path: `${MULTI_ROLE_POOL}/skus`,
      operationId: "AppServiceEnvironments_ListMultiRolePoolSkus",
      schema: environmentScopeSchema,
      execute: async (parsed): Promise<SkuInfoCollection> =>
        client.listMultiRolePoolSkus(environmentParams(parsed), callOptions(parsed)),
    }),
    defineTool({
      name: "ase_list_multi_role_usages",
      description: "Get usage metrics for a multi-role pool.",
      method: "GET",
      path: `${MULTI_ROLE_POOL}/usages`,
      operationId: "AppServiceEnvironments_ListMultiRoleUsages",
      schema: environmentScopeSchema,
      execute: async (parsed): Promise<UsageCollection> =>
        client.listMultiRoleUsages(environmentParams(parsed), callOptions(parsed)),
    }),
    defineTool({
      name: "ase_list_operations",
      description: "List all currently running operations on the App Service Environment.",
      method: "GET",
      path: `${ENVIRONMENT}/operations`,
      operationId: "AppServiceEnvironments_ListOperations",
      schema: environmentScopeSchema,
      execute: async (parsed): Promise<readonly Operation[]> =>
        client.listOperations(environmentParams(parsed), callOptions(parsed)),
    }),
    defineTool({
      name: "ase_reboot",
      description: "Reboot all machines in an App Service Environment.",
      method: "POST",
      path: `${ENVIRONMENT}/reboot`,
      operationId: "AppServiceEnvironments_Reboot",
      schema: environmentScopeSchema,
      execute: async (parsed): Promise<null> => {
        await client.reboot(environmentParams(parsed), callOptions(parsed));
        return null;
      },
    }),
    defineTool({
      name: "ase_resume",
      description: "Resume an App Service Environment.",
      method: "POST",
      path: `${ENVIRONMENT}/resume`,
      operationId: "AppServiceEnvironments_Resume",
      schema: environmentScopeSchema,
      execute: async (parsed): Promise<ResourceCollection<ArmResource>> =>
        client.resume(environmentParams(parsed), callOptions(parsed)),
    }),
    defineTool({
      name: "ase_list_app_service_plans",
      description: "Get all App Service plans in an App Service Environment.",
      method: "GET",
      path: `${ENVIRONMENT}/serverfarms`,
      operationId: "AppServiceEnvironments_ListAppServicePlans",
      schema: environmentScopeSchema,
      execute: async (parsed): Promise<ResourceCollection<ArmResource>> =>
        client.listAppServicePlans(environmentParams(parsed), callOptions(parsed)),
    }),
    defineTool({
      name: "ase_list_web_apps",
      description: "Get all apps in an App Service Environment.",
      method: "GET",
      path: `${ENVIRONMENT}/sites`,
      operationId: "AppServiceEnvironments_ListWebApps",
      schema: webAppsSchema,
      execute: async (parsed): Promise<ResourceCollection<ArmResource>> =>
        client.listWebApps(environmentParams(parsed), {
          ...callOptions(parsed),
          propertiesToInclude: parsed.propertiesToInclude,
        }),
    }),
    defineTool({
      name: "ase_suspend",
      description: "Suspend an App Service Environment.",
      method: "POST",
      path: `${ENVIRONMENT}/suspend`,
      operationId: "AppServiceEnvironments_Suspend",
      schema: environmentScopeSchema,
      execute: async (parsed): Promise<ResourceCollection<ArmResource>> =>
        client.suspend(environmentParams(parsed), callOptions(parsed)),
    }),
    defineTool({
      name: "ase_list_usages",
      description: "Get global usage metrics of an App Service Environment.",
      method: "GET",
      path: `${ENVIRONMENT}/usages`,
      operationId: "AppServiceEnvironments_ListUsages",
      schema: environmentMetricsSchema,
      execute: async (parsed): Promise<CsmUsageQuotaCollection> =>
        client.listUsages(environmentParams(parsed), metricsOptions(parsed)),
    }),
    defineTool({
      name: "ase_list_worker_pools",
      description: "Get all worker pools of an App Service Environment.",
      method: "GET",
      path: `${ENVIRONMENT}/workerPools`,
      operationId: "AppServiceEnvironments_ListWorkerPools",
      schema: environmentScopeSchema,
      execute: async (parsed): Promise<WorkerPoolCollection> =>
        client.listWorkerPools(environmentParams(parsed), callOptions(parsed)),
    }),
    defineTool({
      name: "ase_get_worker_pool",
      description: "Get properties of a worker pool.",
      method: "GET",
      path: WORKER_POOL,
      operationId: "AppServiceEnvironments_GetWorkerPool",
      schema: workerPoolScopeSchema,
      execute: async (parsed): Promise<WorkerPoolResource> =>
        client.getWorkerPool(workerPoolParams(parsed), callOptions(parsed)),
    }),
    defineTool({
      name: "ase_update_worker_pool",
      description: "Create or update a worker pool with a PATCH.",
      method: "PATCH",
      path: WORKER_POOL,
      operationId: "AppServiceEnvironments_UpdateWorkerPool",
      schema: workerPoolMutationSchema,
      execute: async (parsed): Promise<WorkerPoolResource> =>
        client.updateWorkerPool(workerPoolParams(parsed), parsed.workerPool, callOptions(parsed)),
    }),
    defineTool({
      name: "ase_create_or_update_worker_pool",
      description: "Create or update a worker pool.",
      method: "PUT",
      path: WORKER_POOL,
      operationId: "AppServiceEnvironments_CreateOrUpdateWorkerPool",
      schema: workerPoolMutationSchema,
      execute: async (parsed): Promise<WorkerPoolResource> =>
        client.createOrUpdateWorkerPool(workerPoolParams(parsed), parsed.workerPool, callOptions(parsed)),
    }),
    defineTool({
      name: "ase_list_worker_pool_instance_metric_definitions",
      description: "Get metric definitions for a specific instance of a worker pool.",
      method: "GET",
      path: `${WORKER_POOL}/instances/{instance}/metricdefinitions`,
      operationId: "AppServiceEnvironments_ListWorkerPoolInstanceMetricDefinitions",
      schema: workerPoolInstanceSchema,
      execute: async (parsed): Promise<ResourceMetricDefinitionCollection> =>
        client.listWorkerPoolInstanceMetricDefinitions(instanceParams(parsed), callOptions(parsed)),
    }),
    defineTool({
      name: "ase_list_worker_pool_instance_metrics",
      description: "Get metrics for a specific instance of a worker pool.",
      method: "GET",
      path: `${WORKER_POOL}/instances/{instance}/metrics`,
      operationId: "AppServiceEnvironments_ListWorkerPoolInstanceMetrics",
      schema: workerPoolInstanceSchema,
      execute: async (parsed): Promise<MetricCollection> =>
        client.listWorkerPoolInstanceMetrics(instanceParams(parsed), metricsOptions(parsed)),
    }),
    defineTool({
      name: "ase_list_web_worker_metric_definitions",
      description: "Get metric definitions for a worker pool.",
      method: "GET",
      path: `${WORKER_POOL}/metricdefinitions`,
      operationId: "AppServiceEnvironments_ListWebWorkerMetricDefinitions",
      schema: workerPoolScopeSchema,
      execute: async (parsed): Promise<ResourceMetricDefinitionCollection> =>
        client.listWebWorkerMetricDefinitions(workerPoolParams(parsed), callOptions(parsed)),
    }),
    defineTool({
      name: "ase_list_web_worker_metrics",
      description: "Get metrics for a worker pool of an App Service Environment.",
      method: "GET",
      path: `${WORKER_POOL}/metrics`,
      operationId: "AppServiceEnvironments_ListWebWorkerMetrics",
      schema: workerPoolMetricsSchema,
      execute: async (parsed): Promise<MetricCollection> =>
        client.listWebWorkerMetrics(workerPoolParams(parsed), metricsOptions(parsed)),
    }),
    defineTool({
      name: "ase_list_worker_pool_skus",
      description: "Get available SKUs for scaling a worker pool.",
      method: "GET",
      path: `${WORKER_POOL}/skus`,
      operationId: "AppServiceEnvironments_ListWorkerPoolSkus",
      schema: workerPoolScopeSchema,
      execute: async (parsed): Promise<SkuInfoCollection> =>
        client.listWorkerPoolSkus(workerPoolParams(parsed), callOptions(parsed)),
    }),
    defineTool({
      name: "ase_list_web_worker_usages",
      description: "Get usage metrics for a worker pool of an App Service Environment.",
      method: "GET",
      path: `${WORKER_POOL}/usages`,
      operationId: "AppServiceEnvironments_ListWebWorkerUsages",
      schema: workerPoolScopeSchema,
      execute: async (parsed): Promise<UsageCollection> =>
        client.listWebWorkerUsages(workerPoolParams(parsed), callOptions(parsed)),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: "Unknown tool requested" }], isError: true };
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
