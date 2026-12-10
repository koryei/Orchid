import { z } from "zod";
import {
  API_PATHS as P,
  ApiError,
  OrchidClient,
  type ClientOptions,
  type JsonObject,
  type RequestOptions,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export type McpTextContent = { readonly type: "text"; readonly text: string };

/** Result envelope returned by an MCP tool handler. */
export type McpToolResult = { readonly content: readonly McpTextContent[]; readonly isError?: boolean };

/** A semantic MCP tool bound to one OpenAPI operation. */
export type McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> = {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
};

/** Semantic MCP server exposing every operation of the Compute API. */
export type McpServer = {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
};

const SERVER_NAME = "apisguru-apis-azure.com-compute-2015-06-15-swagger";
const SERVER_VERSION = "2015-06-15";

const subscriptionId = z.string().min(1).describe("Azure subscription id (defaults to the client subscription)");
const resourceGroupName = z.string().min(1).describe("Name of the resource group");
const location = z.string().min(1).describe("Supported Azure region, e.g. westus");
const publisherName = z.string().min(1).describe("Image publisher name");
const vmName = z.string().min(1).describe("Name of the virtual machine");
const vmScaleSetName = z.string().min(1).describe("Name of the VM scale set");
const instanceId = z.string().min(1).describe("Instance id of the virtual machine inside the scale set");
const vmExtensionName = z.string().min(1).describe("Name of the virtual machine extension");
const availabilitySetName = z.string().min(1).describe("Name of the availability set");
const filter = z.string().min(1).optional().describe("OData filter expression ($filter)");
const top = z.number().int().optional().describe("Maximum number of results ($top)");
const orderby = z.string().min(1).optional().describe("OData ordering expression ($orderby)");
const select = z.string().min(1).optional().describe("OData selection expression ($select)");
const expand = z.string().min(1).optional().describe("OData expansion expression ($expand)");
const body = (description: string): z.ZodTypeAny =>
  z.record(z.unknown()).optional().describe(`${description} (sent as an application/json request body)`);

/** Declarative description of one MCP tool. */
type ToolSpec = {
  name: string;
  description: string;
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  operationId: string;
  shape: Record<string, z.ZodTypeAny>;
  bodyParam?: string;
};

const SPECS: readonly ToolSpec[] = [
  {
    name: "virtual_machine_images_list_publishers",
    description: "Gets a list of virtual machine image publishers for the specified Azure location.",
    method: "GET",
    path: P.publishers,
    operationId: "VirtualMachineImages_ListPublishers",
    shape: { location, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machine_extension_images_list_types",
    description: "Gets a list of virtual machine extension image types.",
    method: "GET",
    path: P.extensionTypes,
    operationId: "VirtualMachineExtensionImages_ListTypes",
    shape: { location, publisherName, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machine_extension_images_list_versions",
    description: "Gets a list of virtual machine extension image versions.",
    method: "GET",
    path: P.extensionVersions,
    operationId: "VirtualMachineExtensionImages_ListVersions",
    shape: {
      location,
      publisherName,
      type: z.string().min(1).describe("Type of the extension image"),
      filter,
      top,
      orderby,
      subscriptionId: subscriptionId.optional(),
    },
  },
  {
    name: "virtual_machine_extension_images_get",
    description: "Gets a virtual machine extension image.",
    method: "GET",
    path: P.extensionVersion,
    operationId: "VirtualMachineExtensionImages_Get",
    shape: {
      location,
      publisherName,
      type: z.string().min(1).describe("Type of the extension image"),
      version: z.string().min(1).describe("Version of the extension image"),
      subscriptionId: subscriptionId.optional(),
    },
  },
  {
    name: "virtual_machine_images_list_offers",
    description: "Gets a list of virtual machine image offers for the specified location and publisher.",
    method: "GET",
    path: P.offers,
    operationId: "VirtualMachineImages_ListOffers",
    shape: { location, publisherName, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machine_images_list_skus",
    description: "Gets a list of virtual machine image SKUs for the specified location, publisher and offer.",
    method: "GET",
    path: P.skus,
    operationId: "VirtualMachineImages_ListSkus",
    shape: {
      location,
      publisherName,
      offer: z.string().min(1).describe("Image offer name"),
      subscriptionId: subscriptionId.optional(),
    },
  },
  {
    name: "virtual_machine_images_list",
    description: "Gets a list of all virtual machine image versions for the specified location, publisher, offer and SKU.",
    method: "GET",
    path: P.imageVersions,
    operationId: "VirtualMachineImages_List",
    shape: {
      location,
      publisherName,
      offer: z.string().min(1).describe("Image offer name"),
      skus: z.string().min(1).describe("Image SKU"),
      filter,
      top,
      orderby,
      subscriptionId: subscriptionId.optional(),
    },
  },
  {
    name: "virtual_machine_images_get",
    description: "Gets a virtual machine image.",
    method: "GET",
    path: P.imageVersion,
    operationId: "VirtualMachineImages_Get",
    shape: {
      location,
      publisherName,
      offer: z.string().min(1).describe("Image offer name"),
      skus: z.string().min(1).describe("Image SKU"),
      version: z.string().min(1).describe("Image SKU version"),
      subscriptionId: subscriptionId.optional(),
    },
  },
  {
    name: "usage_list",
    description: "Gets the current compute resource usage information and limits for a location.",
    method: "GET",
    path: P.usages,
    operationId: "Usage_List",
    shape: { location, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machine_sizes_list",
    description: "Lists all available virtual machine sizes for a subscription in a location.",
    method: "GET",
    path: P.vmSizes,
    operationId: "VirtualMachineSizes_List",
    shape: { location, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machine_scale_sets_list_all",
    description: "Gets a list of all VM scale sets in the subscription, regardless of the associated resource group.",
    method: "GET",
    path: P.subscriptionScaleSets,
    operationId: "VirtualMachineScaleSets_ListAll",
    shape: { subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machines_list_all",
    description: "Lists all of the virtual machines in the specified subscription.",
    method: "GET",
    path: P.subscriptionVms,
    operationId: "VirtualMachines_ListAll",
    shape: { subscriptionId: subscriptionId.optional() },
  },
  {
    name: "availability_sets_list",
    description: "Lists all availability sets in a resource group.",
    method: "GET",
    path: P.availabilitySets,
    operationId: "AvailabilitySets_List",
    shape: { resourceGroupName, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "availability_sets_delete",
    description: "Delete an availability set.",
    method: "DELETE",
    path: P.availabilitySet,
    operationId: "AvailabilitySets_Delete",
    shape: { resourceGroupName, availabilitySetName, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "availability_sets_get",
    description: "Retrieves information about an availability set.",
    method: "GET",
    path: P.availabilitySet,
    operationId: "AvailabilitySets_Get",
    shape: { resourceGroupName, availabilitySetName, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "availability_sets_create_or_update",
    description: "Create or update an availability set.",
    method: "PUT",
    path: P.availabilitySet,
    operationId: "AvailabilitySets_CreateOrUpdate",
    shape: {
      resourceGroupName,
      availabilitySetName,
      subscriptionId: subscriptionId.optional(),
      body: body("Availability set resource"),
    },
    bodyParam: "body",
  },
  {
    name: "availability_sets_list_available_sizes",
    description: "Lists all available virtual machine sizes for a new virtual machine in an existing availability set.",
    method: "GET",
    path: P.availabilitySetSizes,
    operationId: "AvailabilitySets_ListAvailableSizes",
    shape: { resourceGroupName, availabilitySetName, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machine_scale_sets_list",
    description: "Gets a list of all VM scale sets under a resource group.",
    method: "GET",
    path: P.scaleSets,
    operationId: "VirtualMachineScaleSets_List",
    shape: { resourceGroupName, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machine_scale_set_vms_list",
    description: "Gets a list of all virtual machines in a VM scale set.",
    method: "GET",
    path: P.scaleSetVms,
    operationId: "VirtualMachineScaleSetVMs_List",
    shape: {
      resourceGroupName,
      virtualMachineScaleSetName: vmScaleSetName,
      filter,
      select,
      expand,
      subscriptionId: subscriptionId.optional(),
    },
  },
  {
    name: "virtual_machine_scale_sets_delete",
    description: "Deletes a VM scale set.",
    method: "DELETE",
    path: P.scaleSet,
    operationId: "VirtualMachineScaleSets_Delete",
    shape: { resourceGroupName, vmScaleSetName, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machine_scale_sets_get",
    description: "Display information about a virtual machine scale set.",
    method: "GET",
    path: P.scaleSet,
    operationId: "VirtualMachineScaleSets_Get",
    shape: { resourceGroupName, vmScaleSetName, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machine_scale_sets_create_or_update",
    description: "Create or update a VM scale set.",
    method: "PUT",
    path: P.scaleSet,
    operationId: "VirtualMachineScaleSets_CreateOrUpdate",
    shape: {
      resourceGroupName,
      vmScaleSetName,
      subscriptionId: subscriptionId.optional(),
      body: body("Scale set resource"),
    },
    bodyParam: "body",
  },
  {
    name: "virtual_machine_scale_sets_deallocate",
    description: "Deallocates specific virtual machines in a VM scale set, releasing compute resources.",
    method: "POST",
    path: `${P.scaleSet}/deallocate`,
    operationId: "VirtualMachineScaleSets_Deallocate",
    shape: {
      resourceGroupName,
      vmScaleSetName,
      subscriptionId: subscriptionId.optional(),
      body: body("Instance ids to deallocate"),
    },
    bodyParam: "body",
  },
  {
    name: "virtual_machine_scale_sets_delete_instances",
    description: "Deletes virtual machines in a VM scale set.",
    method: "POST",
    path: `${P.scaleSet}/delete`,
    operationId: "VirtualMachineScaleSets_DeleteInstances",
    shape: {
      resourceGroupName,
      vmScaleSetName,
      subscriptionId: subscriptionId.optional(),
      body: body("Instance ids to delete"),
    },
    bodyParam: "body",
  },
  {
    name: "virtual_machine_scale_sets_get_instance_view",
    description: "Gets the status of a VM scale set instance.",
    method: "GET",
    path: `${P.scaleSet}/instanceView`,
    operationId: "VirtualMachineScaleSets_GetInstanceView",
    shape: { resourceGroupName, vmScaleSetName, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machine_scale_sets_update_instances",
    description: "Upgrades one or more virtual machines to the latest SKU set in the VM scale set model.",
    method: "POST",
    path: `${P.scaleSet}/manualupgrade`,
    operationId: "VirtualMachineScaleSets_UpdateInstances",
    shape: {
      resourceGroupName,
      vmScaleSetName,
      subscriptionId: subscriptionId.optional(),
      body: body("Instance ids to upgrade"),
    },
    bodyParam: "body",
  },
  {
    name: "virtual_machine_scale_sets_power_off",
    description: "Power off (stop) one or more virtual machines in a VM scale set.",
    method: "POST",
    path: `${P.scaleSet}/poweroff`,
    operationId: "VirtualMachineScaleSets_PowerOff",
    shape: {
      resourceGroupName,
      vmScaleSetName,
      subscriptionId: subscriptionId.optional(),
      body: body("Instance ids to power off"),
    },
    bodyParam: "body",
  },
  {
    name: "virtual_machine_scale_sets_reimage",
    description: "Reimages (upgrade the operating system) one or more virtual machines in a VM scale set.",
    method: "POST",
    path: `${P.scaleSet}/reimage`,
    operationId: "VirtualMachineScaleSets_Reimage",
    shape: { resourceGroupName, vmScaleSetName, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machine_scale_sets_restart",
    description: "Restarts one or more virtual machines in a VM scale set.",
    method: "POST",
    path: `${P.scaleSet}/restart`,
    operationId: "VirtualMachineScaleSets_Restart",
    shape: {
      resourceGroupName,
      vmScaleSetName,
      subscriptionId: subscriptionId.optional(),
      body: body("Instance ids to restart"),
    },
    bodyParam: "body",
  },
  {
    name: "virtual_machine_scale_sets_list_skus",
    description: "Gets a list of SKUs available for a VM scale set, including min and max instance counts.",
    method: "GET",
    path: `${P.scaleSet}/skus`,
    operationId: "VirtualMachineScaleSets_ListSkus",
    shape: { resourceGroupName, vmScaleSetName, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machine_scale_sets_start",
    description: "Starts one or more virtual machines in a VM scale set.",
    method: "POST",
    path: `${P.scaleSet}/start`,
    operationId: "VirtualMachineScaleSets_Start",
    shape: {
      resourceGroupName,
      vmScaleSetName,
      subscriptionId: subscriptionId.optional(),
      body: body("Instance ids to start"),
    },
    bodyParam: "body",
  },
  {
    name: "virtual_machine_scale_set_vms_delete",
    description: "Deletes a virtual machine from a VM scale set.",
    method: "DELETE",
    path: P.scaleSetVm,
    operationId: "VirtualMachineScaleSetVMs_Delete",
    shape: { resourceGroupName, vmScaleSetName, instanceId, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machine_scale_set_vms_get",
    description: "Gets a virtual machine from a VM scale set.",
    method: "GET",
    path: P.scaleSetVm,
    operationId: "VirtualMachineScaleSetVMs_Get",
    shape: { resourceGroupName, vmScaleSetName, instanceId, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machine_scale_set_vms_deallocate",
    description: "Deallocates a specific virtual machine in a VM scale set, releasing its compute resources.",
    method: "POST",
    path: `${P.scaleSetVm}/deallocate`,
    operationId: "VirtualMachineScaleSetVMs_Deallocate",
    shape: { resourceGroupName, vmScaleSetName, instanceId, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machine_scale_set_vms_get_instance_view",
    description: "Gets the status of a virtual machine from a VM scale set.",
    method: "GET",
    path: `${P.scaleSetVm}/instanceView`,
    operationId: "VirtualMachineScaleSetVMs_GetInstanceView",
    shape: { resourceGroupName, vmScaleSetName, instanceId, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machine_scale_set_vms_power_off",
    description: "Power off (stop) a virtual machine in a VM scale set.",
    method: "POST",
    path: `${P.scaleSetVm}/poweroff`,
    operationId: "VirtualMachineScaleSetVMs_PowerOff",
    shape: { resourceGroupName, vmScaleSetName, instanceId, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machine_scale_set_vms_reimage",
    description: "Reimages (upgrade the operating system) a specific virtual machine in a VM scale set.",
    method: "POST",
    path: `${P.scaleSetVm}/reimage`,
    operationId: "VirtualMachineScaleSetVMs_Reimage",
    shape: { resourceGroupName, vmScaleSetName, instanceId, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machine_scale_set_vms_restart",
    description: "Restarts a virtual machine in a VM scale set.",
    method: "POST",
    path: `${P.scaleSetVm}/restart`,
    operationId: "VirtualMachineScaleSetVMs_Restart",
    shape: { resourceGroupName, vmScaleSetName, instanceId, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machine_scale_set_vms_start",
    description: "Starts a virtual machine in a VM scale set.",
    method: "POST",
    path: `${P.scaleSetVm}/start`,
    operationId: "VirtualMachineScaleSetVMs_Start",
    shape: { resourceGroupName, vmScaleSetName, instanceId, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machines_list",
    description: "Lists all of the virtual machines in the specified resource group.",
    method: "GET",
    path: P.vms,
    operationId: "VirtualMachines_List",
    shape: { resourceGroupName, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machines_delete",
    description: "The operation to delete a virtual machine.",
    method: "DELETE",
    path: P.vm,
    operationId: "VirtualMachines_Delete",
    shape: { resourceGroupName, vmName, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machines_get",
    description: "Retrieves information about the model view or the instance view of a virtual machine.",
    method: "GET",
    path: P.vm,
    operationId: "VirtualMachines_Get",
    shape: {
      resourceGroupName,
      vmName,
      expand: z.enum(["instanceView"]).optional().describe("Expand expression, only instanceView is supported"),
      subscriptionId: subscriptionId.optional(),
    },
  },
  {
    name: "virtual_machines_create_or_update",
    description: "The operation to create or update a virtual machine.",
    method: "PUT",
    path: P.vm,
    operationId: "VirtualMachines_CreateOrUpdate",
    shape: {
      resourceGroupName,
      vmName,
      subscriptionId: subscriptionId.optional(),
      body: body("Virtual machine resource"),
    },
    bodyParam: "body",
  },
  {
    name: "virtual_machines_capture",
    description: "Captures the VM by copying virtual hard disks and outputs a template for similar VMs.",
    method: "POST",
    path: `${P.vm}/capture`,
    operationId: "VirtualMachines_Capture",
    shape: {
      resourceGroupName,
      vmName,
      subscriptionId: subscriptionId.optional(),
      body: body("Capture parameters"),
    },
    bodyParam: "body",
  },
  {
    name: "virtual_machines_deallocate",
    description: "Shuts down the virtual machine and releases the compute resources.",
    method: "POST",
    path: `${P.vm}/deallocate`,
    operationId: "VirtualMachines_Deallocate",
    shape: { resourceGroupName, vmName, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machine_extensions_delete",
    description: "The operation to delete the extension.",
    method: "DELETE",
    path: P.vmExtensions,
    operationId: "VirtualMachineExtensions_Delete",
    shape: { resourceGroupName, vmName, vmExtensionName, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machine_extensions_get",
    description: "The operation to get the extension.",
    method: "GET",
    path: P.vmExtensions,
    operationId: "VirtualMachineExtensions_Get",
    shape: {
      resourceGroupName,
      vmName,
      vmExtensionName,
      expand: z.string().min(1).optional().describe("Expand expression"),
      subscriptionId: subscriptionId.optional(),
    },
  },
  {
    name: "virtual_machine_extensions_update",
    description: "The operation to update the extension.",
    method: "PATCH",
    path: P.vmExtensions,
    operationId: "VirtualMachineExtensions_Update",
    shape: {
      resourceGroupName,
      vmName,
      vmExtensionName,
      subscriptionId: subscriptionId.optional(),
      body: body("Extension update parameters"),
    },
    bodyParam: "body",
  },
  {
    name: "virtual_machine_extensions_create_or_update",
    description: "The operation to create or update the extension.",
    method: "PUT",
    path: P.vmExtensions,
    operationId: "VirtualMachineExtensions_CreateOrUpdate",
    shape: {
      resourceGroupName,
      vmName,
      vmExtensionName,
      subscriptionId: subscriptionId.optional(),
      body: body("Extension resource"),
    },
    bodyParam: "body",
  },
  {
    name: "virtual_machines_generalize",
    description: "Sets the state of the virtual machine to generalized.",
    method: "POST",
    path: `${P.vm}/generalize`,
    operationId: "VirtualMachines_Generalize",
    shape: { resourceGroupName, vmName, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machines_power_off",
    description: "The operation to power off (stop) a virtual machine.",
    method: "POST",
    path: `${P.vm}/powerOff`,
    operationId: "VirtualMachines_PowerOff",
    shape: { resourceGroupName, vmName, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machines_redeploy",
    description: "Shuts down the virtual machine, moves it to a new node, and powers it back on.",
    method: "POST",
    path: `${P.vm}/redeploy`,
    operationId: "VirtualMachines_Redeploy",
    shape: { resourceGroupName, vmName, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machines_restart",
    description: "The operation to restart a virtual machine.",
    method: "POST",
    path: `${P.vm}/restart`,
    operationId: "VirtualMachines_Restart",
    shape: { resourceGroupName, vmName, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machines_start",
    description: "The operation to start a virtual machine.",
    method: "POST",
    path: `${P.vm}/start`,
    operationId: "VirtualMachines_Start",
    shape: { resourceGroupName, vmName, subscriptionId: subscriptionId.optional() },
  },
  {
    name: "virtual_machines_list_available_sizes",
    description: "Lists all available virtual machine sizes to which the specified virtual machine can be resized.",
    method: "GET",
    path: P.vmSizesOfVm,
    operationId: "VirtualMachines_ListAvailableSizes",
    shape: { resourceGroupName, vmName, subscriptionId: subscriptionId.optional() },
  },
];

const QUERY_KEYS = new Set(["filter", "top", "orderby", "select", "expand"]);

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

function placeholders(template: string): string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter(Boolean);
}

/** Build a fully executable MCP tool from its declarative spec. */
function buildTool(spec: ToolSpec, client: OrchidClient): McpTool {
  const schema = z.object(spec.shape).strict();
  const required = new Set(placeholders(spec.path));

  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        const detail = parsed.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
        return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
      }
      const values: Record<string, unknown> = parsed.data;
      const pathParams: Record<string, string | number> = {};
      const query: Record<string, string | number | boolean> = {};
      for (const [key, value] of Object.entries(values)) {
        if (value === undefined || key === spec.bodyParam) {
          continue;
        }
        if (required.has(key)) {
          pathParams[key] = value as string | number;
        } else if (QUERY_KEYS.has(key) || key.startsWith("$")) {
          query[`$${key}`] = value as string | number | boolean;
        }
      }
      const options: RequestOptions = {};
      const bodyValue = spec.bodyParam ? values[spec.bodyParam] : undefined;
      try {
        const result = await client.send(spec.method, spec.path, {
          pathParams,
          query,
          body: bodyValue as JsonObject | undefined,
          signal: options.signal,
        });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SPECS.map((spec) => buildTool(spec, client));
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
