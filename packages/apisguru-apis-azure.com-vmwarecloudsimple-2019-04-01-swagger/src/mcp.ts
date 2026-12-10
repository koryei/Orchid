import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CustomizationPolicy,
  type DedicatedCloudNode,
  type DedicatedCloudService,
  type OperationResource,
  type PrivateCloud,
  type ResourcePool,
  type VirtualMachine,
  type VirtualMachineTemplate,
  type VirtualNetwork,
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

/** Semantic MCP server exposing every operation of the VMwareCloudSimple RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-vmwarecloudsimple-2019-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const PROVIDER = "/providers/Microsoft.VMwareCloudSimple";
const SUB_BASE = "/subscriptions/{subscriptionId}";
const RG_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";
const LOC_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.VMwareCloudSimple/locations/{regionId}";

const OPERATIONS_PATH = `${PROVIDER}/operations`;
const NODES_SUB_PATH = `${SUB_BASE}${PROVIDER}/dedicatedCloudNodes`;
const SERVICES_SUB_PATH = `${SUB_BASE}${PROVIDER}/dedicatedCloudServices`;
const AVAILABILITIES_PATH = `${LOC_BASE}/availabilities`;
const OPERATION_RESULT_PATH = `${LOC_BASE}/operationResults/{operationId}`;
const PRIVATE_CLOUDS_PATH = `${LOC_BASE}/privateClouds`;
const PRIVATE_CLOUD_PATH = `${PRIVATE_CLOUDS_PATH}/{pcName}`;
const CUSTOMIZATION_POLICIES_PATH = `${PRIVATE_CLOUD_PATH}/customizationPolicies`;
const CUSTOMIZATION_POLICY_PATH = `${CUSTOMIZATION_POLICIES_PATH}/{customizationPolicyName}`;
const RESOURCE_POOLS_PATH = `${PRIVATE_CLOUD_PATH}/resourcePools`;
const RESOURCE_POOL_PATH = `${RESOURCE_POOLS_PATH}/{resourcePoolName}`;
const VM_TEMPLATES_PATH = `${PRIVATE_CLOUD_PATH}/virtualMachineTemplates`;
const VM_TEMPLATE_PATH = `${VM_TEMPLATES_PATH}/{virtualMachineTemplateName}`;
const VIRTUAL_NETWORKS_PATH = `${PRIVATE_CLOUD_PATH}/virtualNetworks`;
const VIRTUAL_NETWORK_PATH = `${VIRTUAL_NETWORKS_PATH}/{virtualNetworkName}`;
const USAGES_PATH = `${LOC_BASE}/usages`;
const VMS_SUB_PATH = `${SUB_BASE}${PROVIDER}/virtualMachines`;
const NODES_RG_PATH = `${RG_BASE}${PROVIDER}/dedicatedCloudNodes`;
const NODE_RG_PATH = `${NODES_RG_PATH}/{dedicatedCloudNodeName}`;
const SERVICES_RG_PATH = `${RG_BASE}${PROVIDER}/dedicatedCloudServices`;
const SERVICE_RG_PATH = `${SERVICES_RG_PATH}/{dedicatedCloudServiceName}`;
const VMS_RG_PATH = `${RG_BASE}${PROVIDER}/virtualMachines`;
const VM_RG_PATH = `${VMS_RG_PATH}/{virtualMachineName}`;
const VM_START_PATH = `${VM_RG_PATH}/start`;
const VM_STOP_PATH = `${VM_RG_PATH}/stop`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-04-01");
const subscriptionIdSchema = z.string().min(1).describe("The subscription ID.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");
const regionIdSchema = z.string().min(1).describe("The region Id (westus, eastus)");
const pcNameSchema = z.string().min(1).describe("The private cloud name");
const refererSchema = z.string().min(1).optional().describe("referer url");
const filterSchema = z.string().min(1).optional().describe("The filter to apply on the list operation");
const topSchema = z.number().int().optional().describe("The maximum number of record sets to return");
const skipTokenSchema = z.string().min(1).optional().describe("to be used by nextLink implementation");
const tagsSchema = z.record(z.string()).optional().describe("Azure resource tags");

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const subscriptionListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    filter: filterSchema,
    top: topSchema,
    skipToken: skipTokenSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const availabilityListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    regionId: regionIdSchema,
    skuId: z.string().min(1).optional().describe("sku id, if no sku is passed availability for all skus is returned"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const operationGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    regionId: regionIdSchema,
    operationId: z.string().min(1).describe("operation id"),
    referer: refererSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const privateCloudSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    regionId: regionIdSchema,
    pcName: pcNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const customizationPoliciesListSchema = privateCloudSchema
  .extend({ filter: filterSchema.describe("only type is allowed here as a filter e.g. $filter=type eq 'xxxx'") })
  .strict();

const customizationPolicyGetSchema = privateCloudSchema
  .extend({
    customizationPolicyName: z.string().min(1).describe("customization policy name"),
  })
  .strict();

const resourcePoolGetSchema = privateCloudSchema
  .extend({ resourcePoolName: z.string().min(1).describe("resource pool id (vsphereId)") })
  .strict();

const vmTemplatesListSchema = privateCloudSchema
  .extend({
    resourcePoolName: z
      .string()
      .min(1)
      .describe("Resource pool used to derive vSphere cluster which contains VM templates"),
  })
  .strict();

const vmTemplateGetSchema = privateCloudSchema
  .extend({ virtualMachineTemplateName: z.string().min(1).describe("virtual machine template id (vsphereId)") })
  .strict();

const virtualNetworksListSchema = privateCloudSchema
  .extend({
    resourcePoolName: z
      .string()
      .min(1)
      .describe("Resource pool used to derive vSphere cluster which contains virtual networks"),
  })
  .strict();

const virtualNetworkGetSchema = privateCloudSchema
  .extend({ virtualNetworkName: z.string().min(1).describe("virtual network id (vsphereId)") })
  .strict();

const usagesListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    regionId: regionIdSchema,
    filter: filterSchema.describe("only name.value is allowed here as a filter e.g. $filter=name.value eq 'xxxx'"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    filter: filterSchema,
    top: topSchema,
    skipToken: skipTokenSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const nodeNameSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dedicatedCloudNodeName: z.string().min(1).describe("dedicated cloud node name"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const nodePatchSchema = nodeNameSchema
  .extend({ body: z.object({ tags: tagsSchema }).strict().describe("Patch Dedicated Cloud Node request") })
  .strict();

const nodePutSchema = nodeNameSchema
  .extend({
    referer: refererSchema,
    body: z
      .record(z.unknown())
      .describe("Create Dedicated Cloud Node request body (DedicatedCloudNode resource payload)"),
  })
  .strict();

const serviceNameSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dedicatedCloudServiceName: z.string().min(1).describe("dedicated cloud service name"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const servicePatchSchema = serviceNameSchema
  .extend({ body: z.object({ tags: tagsSchema }).strict().describe("Patch Dedicated Cloud Service request") })
  .strict();

const servicePutSchema = serviceNameSchema
  .extend({
    body: z
      .record(z.unknown())
      .describe("Create Dedicated Cloud Service request body (DedicatedCloudService resource payload)"),
  })
  .strict();

const vmNameSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualMachineName: z.string().min(1).describe("virtual machine name"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const vmDeleteSchema = vmNameSchema.extend({ referer: refererSchema }).strict();

const vmPatchSchema = vmNameSchema
  .extend({ body: z.object({ tags: tagsSchema }).strict().describe("Patch virtual machine request") })
  .strict();

const vmPutSchema = vmNameSchema
  .extend({
    referer: refererSchema,
    body: z.record(z.unknown()).describe("Create or Update Virtual Machine request body (VirtualMachine payload)"),
  })
  .strict();

const vmStartSchema = vmNameSchema.extend({ referer: refererSchema }).strict();

const vmStopSchema = vmNameSchema
  .extend({
    referer: refererSchema,
    mode: z
      .enum(["reboot", "suspend", "shutdown", "poweroff"])
      .optional()
      .describe("query stop mode parameter (reboot, shutdown, etc...)"),
    body: z
      .object({ mode: z.enum(["reboot", "suspend", "shutdown", "poweroff"]).optional() })
      .strict()
      .optional()
      .describe("body stop mode parameter (reboot, shutdown, etc...)"),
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

interface ToolDef<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (input: z.infer<Schema>) => Promise<unknown>;
}

function makeTool<Schema extends z.ZodTypeAny>(def: ToolDef<Schema>): McpTool<Schema> {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: (input) => run(def.inputSchema, input, def.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool({
      name: "operations_list",
      description: `Return list of operations from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      execute: async (input) => client.operationsList(input),
    }),
    makeTool({
      name: "dedicated_cloud_nodes_list_by_subscription",
      description: `Returns list of dedicated cloud nodes within subscription from GET ${NODES_SUB_PATH}.`,
      method: "GET",
      path: NODES_SUB_PATH,
      operationId: "DedicatedCloudNodes_ListBySubscription",
      inputSchema: subscriptionListSchema,
      execute: async (input) => client.dedicatedCloudNodesListBySubscription(input),
    }),
    makeTool({
      name: "dedicated_cloud_services_list_by_subscription",
      description: `Returns list of dedicated cloud services within a subscription from GET ${SERVICES_SUB_PATH}.`,
      method: "GET",
      path: SERVICES_SUB_PATH,
      operationId: "DedicatedCloudServices_ListBySubscription",
      inputSchema: subscriptionListSchema,
      execute: async (input) => client.dedicatedCloudServicesListBySubscription(input),
    }),
    makeTool({
      name: "skus_availability_list",
      description: `Returns list of available resources in region from GET ${AVAILABILITIES_PATH}.`,
      method: "GET",
      path: AVAILABILITIES_PATH,
      operationId: "SkusAvailability_List",
      inputSchema: availabilityListSchema,
      execute: async (input) => client.skusAvailabilityList(input),
    }),
    makeTool({
      name: "operations_get",
      description: `Return an async operation from GET ${OPERATION_RESULT_PATH}.`,
      method: "GET",
      path: OPERATION_RESULT_PATH,
      operationId: "Operations_Get",
      inputSchema: operationGetSchema,
      execute: async (input): Promise<OperationResource | undefined> => client.operationsGet(input),
    }),
    makeTool({
      name: "private_clouds_list",
      description: `Returns list of private clouds in particular region from GET ${PRIVATE_CLOUDS_PATH}.`,
      method: "GET",
      path: PRIVATE_CLOUDS_PATH,
      operationId: "PrivateClouds_List",
      inputSchema: privateCloudSchema,
      execute: async (input) => client.privateCloudsList(input),
    }),
    makeTool({
      name: "private_clouds_get",
      description: `Returns private cloud by its name from GET ${PRIVATE_CLOUD_PATH}.`,
      method: "GET",
      path: PRIVATE_CLOUD_PATH,
      operationId: "PrivateClouds_Get",
      inputSchema: privateCloudSchema,
      execute: async (input): Promise<PrivateCloud> => client.privateCloudsGet(input),
    }),
    makeTool({
      name: "customization_policies_list",
      description: `Returns list of customization policies in region for private cloud from GET ${CUSTOMIZATION_POLICIES_PATH}.`,
      method: "GET",
      path: CUSTOMIZATION_POLICIES_PATH,
      operationId: "customizationPolicies_List",
      inputSchema: customizationPoliciesListSchema,
      execute: async (input) => client.customizationPoliciesList(input),
    }),
    makeTool({
      name: "customization_policies_get",
      description: `Returns customization policy by its name from GET ${CUSTOMIZATION_POLICY_PATH}.`,
      method: "GET",
      path: CUSTOMIZATION_POLICY_PATH,
      operationId: "customizationPolicies_Get",
      inputSchema: customizationPolicyGetSchema,
      execute: async (input): Promise<CustomizationPolicy> => client.customizationPoliciesGet(input),
    }),
    makeTool({
      name: "resource_pools_list",
      description: `Returns list of resource pools in region for private cloud from GET ${RESOURCE_POOLS_PATH}.`,
      method: "GET",
      path: RESOURCE_POOLS_PATH,
      operationId: "ResourcePools_List",
      inputSchema: privateCloudSchema,
      execute: async (input) => client.resourcePoolsList(input),
    }),
    makeTool({
      name: "resource_pools_get",
      description: `Returns resource pool templates by its name from GET ${RESOURCE_POOL_PATH}.`,
      method: "GET",
      path: RESOURCE_POOL_PATH,
      operationId: "ResourcePools_Get",
      inputSchema: resourcePoolGetSchema,
      execute: async (input): Promise<ResourcePool> => client.resourcePoolsGet(input),
    }),
    makeTool({
      name: "virtual_machine_templates_list",
      description: `Returns list of virtual machine templates in region for private cloud from GET ${VM_TEMPLATES_PATH}.`,
      method: "GET",
      path: VM_TEMPLATES_PATH,
      operationId: "VirtualMachineTemplates_List",
      inputSchema: vmTemplatesListSchema,
      execute: async (input) => client.virtualMachineTemplatesList(input),
    }),
    makeTool({
      name: "virtual_machine_templates_get",
      description: `Returns virtual machine templates by its name from GET ${VM_TEMPLATE_PATH}.`,
      method: "GET",
      path: VM_TEMPLATE_PATH,
      operationId: "VirtualMachineTemplates_Get",
      inputSchema: vmTemplateGetSchema,
      execute: async (input): Promise<VirtualMachineTemplate> => client.virtualMachineTemplatesGet(input),
    }),
    makeTool({
      name: "virtual_networks_list",
      description: `Return list of virtual networks in location for private cloud from GET ${VIRTUAL_NETWORKS_PATH}.`,
      method: "GET",
      path: VIRTUAL_NETWORKS_PATH,
      operationId: "VirtualNetworks_List",
      inputSchema: virtualNetworksListSchema,
      execute: async (input) => client.virtualNetworksList(input),
    }),
    makeTool({
      name: "virtual_networks_get",
      description: `Return virtual network by its name from GET ${VIRTUAL_NETWORK_PATH}.`,
      method: "GET",
      path: VIRTUAL_NETWORK_PATH,
      operationId: "VirtualNetworks_Get",
      inputSchema: virtualNetworkGetSchema,
      execute: async (input): Promise<VirtualNetwork> => client.virtualNetworksGet(input),
    }),
    makeTool({
      name: "usages_list",
      description: `Returns list of usage in region from GET ${USAGES_PATH}.`,
      method: "GET",
      path: USAGES_PATH,
      operationId: "Usages_List",
      inputSchema: usagesListSchema,
      execute: async (input) => client.usagesList(input),
    }),
    makeTool({
      name: "virtual_machines_list_by_subscription",
      description: `Returns list virtual machine within subscription from GET ${VMS_SUB_PATH}.`,
      method: "GET",
      path: VMS_SUB_PATH,
      operationId: "VirtualMachines_ListBySubscription",
      inputSchema: subscriptionListSchema,
      execute: async (input) => client.virtualMachinesListBySubscription(input),
    }),
    makeTool({
      name: "dedicated_cloud_nodes_list_by_resource_group",
      description: `Returns list of dedicated cloud nodes within resource group from GET ${NODES_RG_PATH}.`,
      method: "GET",
      path: NODES_RG_PATH,
      operationId: "DedicatedCloudNodes_ListByResourceGroup",
      inputSchema: resourceGroupListSchema,
      execute: async (input) => client.dedicatedCloudNodesListByResourceGroup(input),
    }),
    makeTool({
      name: "dedicated_cloud_nodes_delete",
      description: `Delete dedicated cloud node from DELETE ${NODE_RG_PATH}.`,
      method: "DELETE",
      path: NODE_RG_PATH,
      operationId: "DedicatedCloudNodes_Delete",
      inputSchema: nodeNameSchema,
      execute: async (input) => client.dedicatedCloudNodesDelete(input),
    }),
    makeTool({
      name: "dedicated_cloud_nodes_get",
      description: `Returns dedicated cloud node from GET ${NODE_RG_PATH}.`,
      method: "GET",
      path: NODE_RG_PATH,
      operationId: "DedicatedCloudNodes_Get",
      inputSchema: nodeNameSchema,
      execute: async (input): Promise<DedicatedCloudNode> => client.dedicatedCloudNodesGet(input),
    }),
    makeTool({
      name: "dedicated_cloud_nodes_update",
      description: `Patches dedicated node properties from PATCH ${NODE_RG_PATH}.`,
      method: "PATCH",
      path: NODE_RG_PATH,
      operationId: "DedicatedCloudNodes_Update",
      inputSchema: nodePatchSchema,
      execute: async (input): Promise<DedicatedCloudNode> => client.dedicatedCloudNodesUpdate(input),
    }),
    makeTool({
      name: "dedicated_cloud_nodes_create_or_update",
      description: `Returns dedicated cloud node by its name from PUT ${NODE_RG_PATH}.`,
      method: "PUT",
      path: NODE_RG_PATH,
      operationId: "DedicatedCloudNodes_CreateOrUpdate",
      inputSchema: nodePutSchema,
      execute: async (input): Promise<DedicatedCloudNode> =>
        client.dedicatedCloudNodesCreateOrUpdate({
          ...input,
          body: input.body as unknown as DedicatedCloudNode,
        }),
    }),
    makeTool({
      name: "dedicated_cloud_services_list_by_resource_group",
      description: `Returns list of dedicated cloud services within a resource group from GET ${SERVICES_RG_PATH}.`,
      method: "GET",
      path: SERVICES_RG_PATH,
      operationId: "DedicatedCloudServices_ListByResourceGroup",
      inputSchema: resourceGroupListSchema,
      execute: async (input) => client.dedicatedCloudServicesListByResourceGroup(input),
    }),
    makeTool({
      name: "dedicated_cloud_services_delete",
      description: `Delete dedicate cloud service from DELETE ${SERVICE_RG_PATH}.`,
      method: "DELETE",
      path: SERVICE_RG_PATH,
      operationId: "DedicatedCloudServices_Delete",
      inputSchema: serviceNameSchema,
      execute: async (input) => client.dedicatedCloudServicesDelete(input),
    }),
    makeTool({
      name: "dedicated_cloud_services_get",
      description: `Returns Dedicate Cloud Service from GET ${SERVICE_RG_PATH}.`,
      method: "GET",
      path: SERVICE_RG_PATH,
      operationId: "DedicatedCloudServices_Get",
      inputSchema: serviceNameSchema,
      execute: async (input): Promise<DedicatedCloudService> => client.dedicatedCloudServicesGet(input),
    }),
    makeTool({
      name: "dedicated_cloud_services_update",
      description: `Patch dedicated cloud service's properties from PATCH ${SERVICE_RG_PATH}.`,
      method: "PATCH",
      path: SERVICE_RG_PATH,
      operationId: "DedicatedCloudServices_Update",
      inputSchema: servicePatchSchema,
      execute: async (input): Promise<DedicatedCloudService> => client.dedicatedCloudServicesUpdate(input),
    }),
    makeTool({
      name: "dedicated_cloud_services_create_or_update",
      description: `Create dedicate cloud service from PUT ${SERVICE_RG_PATH}.`,
      method: "PUT",
      path: SERVICE_RG_PATH,
      operationId: "DedicatedCloudServices_CreateOrUpdate",
      inputSchema: servicePutSchema,
      execute: async (input): Promise<DedicatedCloudService> =>
        client.dedicatedCloudServicesCreateOrUpdate({
          ...input,
          body: input.body as unknown as DedicatedCloudService,
        }),
    }),
    makeTool({
      name: "virtual_machines_list_by_resource_group",
      description: `Returns list of virtual machine within resource group from GET ${VMS_RG_PATH}.`,
      method: "GET",
      path: VMS_RG_PATH,
      operationId: "VirtualMachines_ListByResourceGroup",
      inputSchema: resourceGroupListSchema,
      execute: async (input) => client.virtualMachinesListByResourceGroup(input),
    }),
    makeTool({
      name: "virtual_machines_delete",
      description: `Delete virtual machine from DELETE ${VM_RG_PATH}.`,
      method: "DELETE",
      path: VM_RG_PATH,
      operationId: "VirtualMachines_Delete",
      inputSchema: vmDeleteSchema,
      execute: async (input) => client.virtualMachinesDelete(input),
    }),
    makeTool({
      name: "virtual_machines_get",
      description: `Get virtual machine from GET ${VM_RG_PATH}.`,
      method: "GET",
      path: VM_RG_PATH,
      operationId: "VirtualMachines_Get",
      inputSchema: vmNameSchema,
      execute: async (input): Promise<VirtualMachine> => client.virtualMachinesGet(input),
    }),
    makeTool({
      name: "virtual_machines_update",
      description: `Patch virtual machine properties from PATCH ${VM_RG_PATH}.`,
      method: "PATCH",
      path: VM_RG_PATH,
      operationId: "VirtualMachines_Update",
      inputSchema: vmPatchSchema,
      execute: async (input): Promise<VirtualMachine> => client.virtualMachinesUpdate(input),
    }),
    makeTool({
      name: "virtual_machines_create_or_update",
      description: `Create Or Update Virtual Machine from PUT ${VM_RG_PATH}.`,
      method: "PUT",
      path: VM_RG_PATH,
      operationId: "VirtualMachines_CreateOrUpdate",
      inputSchema: vmPutSchema,
      execute: async (input): Promise<VirtualMachine> =>
        client.virtualMachinesCreateOrUpdate({
          ...input,
          body: input.body as unknown as VirtualMachine,
        }),
    }),
    makeTool({
      name: "virtual_machines_start",
      description: `Power on virtual machine from POST ${VM_START_PATH}.`,
      method: "POST",
      path: VM_START_PATH,
      operationId: "VirtualMachines_Start",
      inputSchema: vmStartSchema,
      execute: async (input) => client.virtualMachinesStart(input),
    }),
    makeTool({
      name: "virtual_machines_stop",
      description: `Power off virtual machine, options: shutdown, poweroff, and suspend from POST ${VM_STOP_PATH}.`,
      method: "POST",
      path: VM_STOP_PATH,
      operationId: "VirtualMachines_Stop",
      inputSchema: vmStopSchema,
      execute: async (input) => client.virtualMachinesStop(input),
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
