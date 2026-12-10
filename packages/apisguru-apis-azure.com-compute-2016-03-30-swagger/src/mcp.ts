import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type ParamValue } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Compute API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-compute-2016-03-30-swagger";
const SERVER_VERSION = "0.0.1";

const pathParamSchema = z.record(z.string().min(1)).optional();
const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);
const querySchema = z.record(queryValueSchema).optional();
const bodySchema = z.union([z.record(z.unknown()), z.array(z.unknown())]).optional();
const headersSchema = z.record(z.string()).optional();

/** Strict, shared input schema for every generated operation tool. */
export const TOOL_INPUT_SCHEMA = z
  .object({
    pathParams: pathParamSchema.describe("Values for {placeholder} segments of the operation path"),
    query: querySchema.describe("Query-string parameters such as $filter, $expand or $top"),
    body: bodySchema.describe("JSON request body for PUT, POST and PATCH operations"),
    headers: headersSchema.describe("Extra HTTP headers for this call"),
  })
  .strict();

/** Parsed input shared by every tool handler. */
export type ToolInput = z.infer<typeof TOOL_INPUT_SCHEMA>;

interface OperationDefinition {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly description: string;
}

const OPERATIONS: readonly OperationDefinition[] = [
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/availabilitySets", operationId: "AvailabilitySets_ListBySubscription", description: "Lists all availability sets in a subscription." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers", operationId: "VirtualMachineImages_ListPublishers", description: "Gets a list of virtual machine image publishers for the specified Azure location." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmextension/types", operationId: "VirtualMachineExtensionImages_ListTypes", description: "Gets a list of virtual machine extension image types." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmextension/types/{type}/versions", operationId: "VirtualMachineExtensionImages_ListVersions", description: "Gets a list of virtual machine extension image versions." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmextension/types/{type}/versions/{version}", operationId: "VirtualMachineExtensionImages_Get", description: "Gets a virtual machine extension image." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers", operationId: "VirtualMachineImages_ListOffers", description: "Gets a list of virtual machine image offers for the specified location and publisher." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus", operationId: "VirtualMachineImages_ListSkus", description: "Gets a list of virtual machine image SKUs for the specified location, publisher, and offer." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus/{skus}/versions", operationId: "VirtualMachineImages_List", description: "Gets a list of all virtual machine image versions for the specified location, publisher, offer, and SKU." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/publishers/{publisherName}/artifacttypes/vmimage/offers/{offer}/skus/{skus}/versions/{version}", operationId: "VirtualMachineImages_Get", description: "Gets a virtual machine image." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/usages", operationId: "Usage_List", description: "Gets compute resource usage information and limits for a location." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/vmSizes", operationId: "VirtualMachineSizes_List", description: "Lists all available virtual machine sizes for a subscription in a location." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/virtualMachineScaleSets", operationId: "VirtualMachineScaleSets_ListAll", description: "Gets a list of all VM Scale Sets in the subscription." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/virtualMachines", operationId: "VirtualMachines_ListAll", description: "Lists all of the virtual machines in the specified subscription." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets", operationId: "AvailabilitySets_List", description: "Lists all availability sets in a resource group." },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}", operationId: "AvailabilitySets_Delete", description: "Delete an availability set." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}", operationId: "AvailabilitySets_Get", description: "Retrieves information about an availability set." },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}", operationId: "AvailabilitySets_CreateOrUpdate", description: "Create or update an availability set." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/availabilitySets/{availabilitySetName}/vmSizes", operationId: "AvailabilitySets_ListAvailableSizes", description: "Lists all available virtual machine sizes for an availability set." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets", operationId: "VirtualMachineScaleSets_List", description: "Gets a list of all VM scale sets under a resource group." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines", operationId: "VirtualMachineScaleSetVMs_List", description: "Gets a list of all virtual machines in a VM scale set." },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}", operationId: "VirtualMachineScaleSets_Delete", description: "Deletes a VM scale set." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}", operationId: "VirtualMachineScaleSets_Get", description: "Display information about a virtual machine scale set." },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}", operationId: "VirtualMachineScaleSets_CreateOrUpdate", description: "Create or update a VM scale set." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/deallocate", operationId: "VirtualMachineScaleSets_Deallocate", description: "Deallocates specific virtual machines in a VM scale set." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/delete", operationId: "VirtualMachineScaleSets_DeleteInstances", description: "Deletes virtual machines in a VM scale set." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/instanceView", operationId: "VirtualMachineScaleSets_GetInstanceView", description: "Gets the status of a VM scale set instance." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/manualupgrade", operationId: "VirtualMachineScaleSets_UpdateInstances", description: "Upgrades one or more virtual machines to the latest SKU set in the scale set model." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/poweroff", operationId: "VirtualMachineScaleSets_PowerOff", description: "Power off one or more virtual machines in a VM scale set." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/reimage", operationId: "VirtualMachineScaleSets_Reimage", description: "Reimages one or more virtual machines in a VM scale set." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/restart", operationId: "VirtualMachineScaleSets_Restart", description: "Restarts one or more virtual machines in a VM scale set." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/skus", operationId: "VirtualMachineScaleSets_ListSkus", description: "Gets a list of SKUs available for your VM scale set." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/start", operationId: "VirtualMachineScaleSets_Start", description: "Starts one or more virtual machines in a VM scale set." },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}", operationId: "VirtualMachineScaleSetVMs_Delete", description: "Deletes a virtual machine from a VM scale set." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}", operationId: "VirtualMachineScaleSetVMs_Get", description: "Gets a virtual machine from a VM scale set." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/deallocate", operationId: "VirtualMachineScaleSetVMs_Deallocate", description: "Deallocates a specific virtual machine in a VM scale set." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/instanceView", operationId: "VirtualMachineScaleSetVMs_GetInstanceView", description: "Gets the status of a virtual machine from a VM scale set." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/poweroff", operationId: "VirtualMachineScaleSetVMs_PowerOff", description: "Power off a virtual machine in a VM scale set." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/reimage", operationId: "VirtualMachineScaleSetVMs_Reimage", description: "Reimages a specific virtual machine in a VM scale set." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/restart", operationId: "VirtualMachineScaleSetVMs_Restart", description: "Restarts a virtual machine in a VM scale set." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/start", operationId: "VirtualMachineScaleSetVMs_Start", description: "Starts a virtual machine in a VM scale set." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines", operationId: "VirtualMachines_List", description: "Lists all of the virtual machines in the specified resource group." },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}", operationId: "VirtualMachines_Delete", description: "The operation to delete a virtual machine." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}", operationId: "VirtualMachines_Get", description: "Retrieves information about the model view or the instance view of a virtual machine." },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}", operationId: "VirtualMachines_CreateOrUpdate", description: "The operation to create or update a virtual machine." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/capture", operationId: "VirtualMachines_Capture", description: "Captures the VM by copying virtual hard disks and outputs a template." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/deallocate", operationId: "VirtualMachines_Deallocate", description: "Shuts down the virtual machine and releases the compute resources." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/extensions", operationId: "VirtualMachines_GetExtensions", description: "The operation to get all extensions of a Virtual Machine." },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/extensions/{vmExtensionName}", operationId: "VirtualMachineExtensions_Delete", description: "The operation to delete the extension." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/extensions/{vmExtensionName}", operationId: "VirtualMachineExtensions_Get", description: "The operation to get the extension." },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/extensions/{vmExtensionName}", operationId: "VirtualMachineExtensions_Update", description: "The operation to update the extension." },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/extensions/{vmExtensionName}", operationId: "VirtualMachineExtensions_CreateOrUpdate", description: "The operation to create or update the extension." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/generalize", operationId: "VirtualMachines_Generalize", description: "Sets the state of the virtual machine to generalized." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/powerOff", operationId: "VirtualMachines_PowerOff", description: "The operation to power off (stop) a virtual machine." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/redeploy", operationId: "VirtualMachines_Redeploy", description: "Shuts down the virtual machine, moves it to a new node, and powers it back on." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/restart", operationId: "VirtualMachines_Restart", description: "The operation to restart a virtual machine." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/start", operationId: "VirtualMachines_Start", description: "The operation to start a virtual machine." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/vmSizes", operationId: "VirtualMachines_ListAvailableSizes", description: "Lists all available virtual machine sizes to which the VM can be resized." },
];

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

function sanitizeName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function toPathParams(input: ToolInput): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  for (const [key, value] of Object.entries(input.pathParams ?? {})) {
    out[key] = value;
  }
  return out;
}

function toQuery(input: ToolInput): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  for (const [key, value] of Object.entries(input.query ?? {})) {
    out[key] = value;
  }
  return out;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((operation) => ({
    name: sanitizeName(operation.operationId),
    description: `${operation.description} (${operation.method} ${operation.path})`,
    method: operation.method,
    path: operation.path,
    operationId: operation.operationId,
    inputSchema: TOOL_INPUT_SCHEMA,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = TOOL_INPUT_SCHEMA.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        const data = await client.call(operation.method, operation.path, toPathParams(parsed.data), {
          query: toQuery(parsed.data),
          body: parsed.data.body,
          headers: parsed.data.headers,
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  }));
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
