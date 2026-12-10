import { z } from "zod";
import {
  ApiError,
  NetworkInterfacesClient,
  type NetworkInterface,
  type NetworkInterfaceListResult,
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

/** Semantic MCP server exposing every operation of the VMSS network interface API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-vmssnetworkinterface-2016-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group.");
const virtualMachineScaleSetNameSchema = z
  .string()
  .min(1)
  .describe("The name of the virtual machine scale set.");
const virtualmachineIndexSchema = z
  .string()
  .min(1)
  .describe("The virtual machine index.");
const networkInterfaceNameSchema = z
  .string()
  .min(1)
  .describe("The name of the network interface.");
const subscriptionIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Overrides the subscription id configured on the client.");

const listVmssNetworkInterfacesSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    virtualMachineScaleSetName: virtualMachineScaleSetNameSchema,
    subscriptionId: subscriptionIdSchema,
  })
  .strict();

const listVmssVmNetworkInterfacesSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    virtualMachineScaleSetName: virtualMachineScaleSetNameSchema,
    virtualmachineIndex: virtualmachineIndexSchema,
    subscriptionId: subscriptionIdSchema,
  })
  .strict();

const getVmssNetworkInterfaceSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    virtualMachineScaleSetName: virtualMachineScaleSetNameSchema,
    virtualmachineIndex: virtualmachineIndexSchema,
    networkInterfaceName: networkInterfaceNameSchema,
    expand: z.string().optional().describe("Expands referenced resources."),
    subscriptionId: subscriptionIdSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: NetworkInterfacesClient): readonly McpTool[] {
  return [
    {
      name: "network_interfaces_list_virtual_machine_scale_set_network_interfaces",
      description: "Gets all network interfaces in a virtual machine scale set.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/networkInterfaces",
      operationId: "NetworkInterfaces_ListVirtualMachineScaleSetNetworkInterfaces",
      inputSchema: listVmssNetworkInterfacesSchema,
      handler: (input) =>
        run(
          listVmssNetworkInterfacesSchema,
          input,
          async (parsed): Promise<NetworkInterfaceListResult> =>
            client.listVirtualMachineScaleSetNetworkInterfaces(
              parsed.resourceGroupName,
              parsed.virtualMachineScaleSetName,
              parsed.subscriptionId === undefined ? {} : { subscriptionId: parsed.subscriptionId }
            )
        ),
    },
    {
      name: "network_interfaces_list_virtual_machine_scale_set_vm_network_interfaces",
      description:
        "Gets information about all network interfaces in a virtual machine in a virtual machine scale set.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines/{virtualmachineIndex}/networkInterfaces",
      operationId: "NetworkInterfaces_ListVirtualMachineScaleSetVMNetworkInterfaces",
      inputSchema: listVmssVmNetworkInterfacesSchema,
      handler: (input) =>
        run(
          listVmssVmNetworkInterfacesSchema,
          input,
          async (parsed): Promise<NetworkInterfaceListResult> =>
            client.listVirtualMachineScaleSetVMNetworkInterfaces(
              parsed.resourceGroupName,
              parsed.virtualMachineScaleSetName,
              parsed.virtualmachineIndex,
              parsed.subscriptionId === undefined ? {} : { subscriptionId: parsed.subscriptionId }
            )
        ),
    },
    {
      name: "network_interfaces_get_virtual_machine_scale_set_network_interface",
      description: "Get the specified network interface in a virtual machine scale set.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}/virtualMachines/{virtualmachineIndex}/networkInterfaces/{networkInterfaceName}",
      operationId: "NetworkInterfaces_GetVirtualMachineScaleSetNetworkInterface",
      inputSchema: getVmssNetworkInterfaceSchema,
      handler: (input) =>
        run(
          getVmssNetworkInterfaceSchema,
          input,
          async (parsed): Promise<NetworkInterface> =>
            client.getVirtualMachineScaleSetNetworkInterface(
              parsed.resourceGroupName,
              parsed.virtualMachineScaleSetName,
              parsed.virtualmachineIndex,
              parsed.networkInterfaceName,
              parsed.expand === undefined ? {} : { expand: parsed.expand },
              parsed.subscriptionId === undefined ? {} : { subscriptionId: parsed.subscriptionId }
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NetworkInterfacesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NetworkInterfacesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NetworkInterfacesClient());
