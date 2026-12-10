import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PublicIPAddress,
  type PublicIPAddressListResult,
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

/** Semantic MCP server exposing every operation of the Azure VMSS Public IP Addresses API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-vmsspublicipaddress-2017-03-30-swagger";
const SERVER_VERSION = "0.0.1";

const SCALE_SET_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}";
const VM_IP_CONFIG_BASE = `${SCALE_SET_BASE}/virtualMachines/{virtualmachineIndex}/networkInterfaces/{networkInterfaceName}/ipconfigurations/{ipConfigurationName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2017-03-30)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const scaleSetNameSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("The name of the virtual machine scale set");

const virtualMachineIndexSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("The virtual machine index");

const networkInterfaceNameSchema = z
  .string()
  .min(1)
  .max(80)
  .describe("The network interface name");

const ipConfigurationNameSchema = z
  .string()
  .min(1)
  .max(80)
  .describe("The IP configuration name");

const publicIpAddressNameSchema = z
  .string()
  .min(1)
  .max(80)
  .describe("The name of the public IP address");

const scaleSetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualMachineScaleSetName: scaleSetNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const vmIpConfigurationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualMachineScaleSetName: scaleSetNameSchema,
    virtualmachineIndex: virtualMachineIndexSchema,
    networkInterfaceName: networkInterfaceNameSchema,
    ipConfigurationName: ipConfigurationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const publicIpAddressSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualMachineScaleSetName: scaleSetNameSchema,
    virtualmachineIndex: virtualMachineIndexSchema,
    networkInterfaceName: networkInterfaceNameSchema,
    ipConfigurationName: ipConfigurationNameSchema,
    publicIpAddressName: publicIpAddressNameSchema,
    expand: z.string().min(1).optional().describe("Expands referenced resources"),
    apiVersion: apiVersionSchema,
  })
  .strict();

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
      name: "public_ip_addresses_list_virtual_machine_scale_set_public_ip_addresses",
      description: "Gets information about all public IP addresses on a virtual machine scale set level.",
      method: "GET",
      path: `${SCALE_SET_BASE}/publicipaddresses`,
      operationId: "PublicIPAddresses_ListVirtualMachineScaleSetPublicIPAddresses",
      inputSchema: scaleSetSchema,
      handler: (input) =>
        run(scaleSetSchema, input, async (parsed): Promise<PublicIPAddressListResult> =>
          client.listVirtualMachineScaleSetPublicIPAddresses(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualMachineScaleSetName: parsed.virtualMachineScaleSetName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "public_ip_addresses_list_virtual_machine_scale_set_vm_public_ip_addresses",
      description:
        "Gets information about all public IP addresses in a virtual machine IP configuration in a virtual machine scale set.",
      method: "GET",
      path: `${VM_IP_CONFIG_BASE}/publicipaddresses`,
      operationId: "PublicIPAddresses_ListVirtualMachineScaleSetVMPublicIPAddresses",
      inputSchema: vmIpConfigurationSchema,
      handler: (input) =>
        run(vmIpConfigurationSchema, input, async (parsed): Promise<PublicIPAddressListResult> =>
          client.listVirtualMachineScaleSetVMPublicIPAddresses(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualMachineScaleSetName: parsed.virtualMachineScaleSetName,
              virtualmachineIndex: parsed.virtualmachineIndex,
              networkInterfaceName: parsed.networkInterfaceName,
              ipConfigurationName: parsed.ipConfigurationName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "public_ip_addresses_get_virtual_machine_scale_set_public_ip_address",
      description: "Get the specified public IP address in a virtual machine scale set.",
      method: "GET",
      path: `${VM_IP_CONFIG_BASE}/publicipaddresses/{publicIpAddressName}`,
      operationId: "PublicIPAddresses_GetVirtualMachineScaleSetPublicIPAddress",
      inputSchema: publicIpAddressSchema,
      handler: (input) =>
        run(publicIpAddressSchema, input, async (parsed): Promise<PublicIPAddress> =>
          client.getVirtualMachineScaleSetPublicIPAddress(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualMachineScaleSetName: parsed.virtualMachineScaleSetName,
              virtualmachineIndex: parsed.virtualmachineIndex,
              networkInterfaceName: parsed.networkInterfaceName,
              ipConfigurationName: parsed.ipConfigurationName,
              publicIpAddressName: parsed.publicIpAddressName,
            },
            { apiVersion: parsed.apiVersion, expand: parsed.expand }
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
