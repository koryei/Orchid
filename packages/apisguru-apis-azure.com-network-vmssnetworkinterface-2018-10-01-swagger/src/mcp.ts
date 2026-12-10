import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type NetworkInterface,
  type NetworkInterfaceIPConfiguration,
  type NetworkInterfaceIPConfigurationListResult,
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

/** Semantic MCP server exposing every operation of the Azure Network VMSS NIC API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-vmssnetworkinterface-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const VMSS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}";
const VMSS_NICS_PATH = `${VMSS_BASE}/networkInterfaces`;
const VM_NICS_PATH = `${VMSS_BASE}/virtualMachines/{virtualmachineIndex}/networkInterfaces`;
const NIC_PATH = `${VM_NICS_PATH}/{networkInterfaceName}`;
const IP_CONFIGS_PATH = `${NIC_PATH}/ipConfigurations`;
const IP_CONFIG_PATH = `${IP_CONFIGS_PATH}/{ipConfigurationName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, default 2018-10-01");

const expandSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Expands referenced resources, e.g. ipConfigurations");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const virtualMachineScaleSetNameSchema = z
  .string()
  .min(1)
  .describe("The name of the virtual machine scale set");

const virtualmachineIndexSchema = z.string().min(1).describe("The virtual machine index");

const networkInterfaceNameSchema = z.string().min(1).describe("The name of the network interface");

const ipConfigurationNameSchema = z.string().min(1).describe("The name of the ip configuration");

const vmssPathSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualMachineScaleSetName: virtualMachineScaleSetNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const vmPathSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualMachineScaleSetName: virtualMachineScaleSetNameSchema,
    virtualmachineIndex: virtualmachineIndexSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const nicPathSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualMachineScaleSetName: virtualMachineScaleSetNameSchema,
    virtualmachineIndex: virtualmachineIndexSchema,
    networkInterfaceName: networkInterfaceNameSchema,
    apiVersion: apiVersionSchema,
    expand: expandSchema,
  })
  .strict();

const ipConfigPathSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualMachineScaleSetName: virtualMachineScaleSetNameSchema,
    virtualmachineIndex: virtualmachineIndexSchema,
    networkInterfaceName: networkInterfaceNameSchema,
    ipConfigurationName: ipConfigurationNameSchema,
    apiVersion: apiVersionSchema,
    expand: expandSchema,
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_virtual_machine_scale_set_network_interfaces",
      description: `Gets all network interfaces in a virtual machine scale set from GET ${VMSS_NICS_PATH}.`,
      method: "GET",
      path: VMSS_NICS_PATH,
      operationId: "NetworkInterfaces_ListVirtualMachineScaleSetNetworkInterfaces",
      inputSchema: vmssPathSchema,
      handler: (input) =>
        run(vmssPathSchema, input, async (parsed): Promise<NetworkInterfaceListResult> =>
          client.listVirtualMachineScaleSetNetworkInterfaces(parsed)
        ),
    },
    {
      name: "list_virtual_machine_scale_set_vm_network_interfaces",
      description:
        "Gets information about all network interfaces in a virtual machine in a virtual machine scale set " +
        `from GET ${VM_NICS_PATH}.`,
      method: "GET",
      path: VM_NICS_PATH,
      operationId: "NetworkInterfaces_ListVirtualMachineScaleSetVMNetworkInterfaces",
      inputSchema: vmPathSchema,
      handler: (input) =>
        run(vmPathSchema, input, async (parsed): Promise<NetworkInterfaceListResult> =>
          client.listVirtualMachineScaleSetVMNetworkInterfaces(parsed)
        ),
    },
    {
      name: "get_virtual_machine_scale_set_network_interface",
      description: `Get the specified network interface in a virtual machine scale set from GET ${NIC_PATH}.`,
      method: "GET",
      path: NIC_PATH,
      operationId: "NetworkInterfaces_GetVirtualMachineScaleSetNetworkInterface",
      inputSchema: nicPathSchema,
      handler: (input) =>
        run(nicPathSchema, input, async (parsed): Promise<NetworkInterface> =>
          client.getVirtualMachineScaleSetNetworkInterface(parsed)
        ),
    },
    {
      name: "list_virtual_machine_scale_set_ip_configurations",
      description:
        "Get the specified network interface ip configuration in a virtual machine scale set " +
        `from GET ${IP_CONFIGS_PATH}.`,
      method: "GET",
      path: IP_CONFIGS_PATH,
      operationId: "NetworkInterfaces_ListVirtualMachineScaleSetIpConfigurations",
      inputSchema: nicPathSchema,
      handler: (input) =>
        run(
          nicPathSchema,
          input,
          async (parsed): Promise<NetworkInterfaceIPConfigurationListResult> =>
            client.listVirtualMachineScaleSetIpConfigurations(parsed)
        ),
    },
    {
      name: "get_virtual_machine_scale_set_ip_configuration",
      description:
        "Get the specified network interface ip configuration in a virtual machine scale set " +
        `from GET ${IP_CONFIG_PATH}.`,
      method: "GET",
      path: IP_CONFIG_PATH,
      operationId: "NetworkInterfaces_GetVirtualMachineScaleSetIpConfiguration",
      inputSchema: ipConfigPathSchema,
      handler: (input) =>
        run(ipConfigPathSchema, input, async (parsed): Promise<NetworkInterfaceIPConfiguration> =>
          client.getVirtualMachineScaleSetIpConfiguration(parsed)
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

export type { ClientOptions };
