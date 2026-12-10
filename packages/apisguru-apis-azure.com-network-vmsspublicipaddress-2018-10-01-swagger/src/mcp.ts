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

/** Semantic MCP server exposing every operation of the VMSS Public IP API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-vmsspublicipaddress-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const VMSS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}";
const VM_IPCONFIG_BASE =
  `${VMSS_BASE}/virtualMachines/{virtualmachineIndex}` +
  "/networkInterfaces/{networkInterfaceName}/ipconfigurations/{ipConfigurationName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-10-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const virtualMachineScaleSetNameSchema = z
  .string()
  .min(1)
  .describe("The name of the virtual machine scale set");

const scaleSetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualMachineScaleSetName: virtualMachineScaleSetNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const vmIpConfigurationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualMachineScaleSetName: virtualMachineScaleSetNameSchema,
    virtualmachineIndex: z.string().min(1).describe("The virtual machine index"),
    networkInterfaceName: z.string().min(1).describe("The network interface name"),
    ipConfigurationName: z.string().min(1).describe("The IP configuration name"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const getPublicIPAddressSchema = vmIpConfigurationSchema
  .extend({
    publicIpAddressName: z.string().min(1).describe("The name of the public IP address"),
    expand: z.string().min(1).optional().describe("Expands referenced resources"),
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
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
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
      name: "public_ip_addresses_list_virtual_machine_scale_set_public_ip_addresses",
      description:
        "Gets information about all public IP addresses on a virtual machine scale set level from GET " +
        `${VMSS_BASE}/publicipaddresses.`,
      method: "GET",
      path: `${VMSS_BASE}/publicipaddresses`,
      operationId: "PublicIPAddresses_ListVirtualMachineScaleSetPublicIPAddresses",
      inputSchema: scaleSetSchema,
      handler: (input) =>
        run(scaleSetSchema, input, async (parsed): Promise<PublicIPAddressListResult> =>
          client.listVirtualMachineScaleSetPublicIPAddresses(parsed)
        ),
    },
    {
      name: "public_ip_addresses_list_virtual_machine_scale_set_vm_public_ip_addresses",
      description:
        "Gets information about all public IP addresses in a virtual machine IP configuration in a virtual " +
        `machine scale set from GET ${VM_IPCONFIG_BASE}/publicipaddresses.`,
      method: "GET",
      path: `${VM_IPCONFIG_BASE}/publicipaddresses`,
      operationId: "PublicIPAddresses_ListVirtualMachineScaleSetVMPublicIPAddresses",
      inputSchema: vmIpConfigurationSchema,
      handler: (input) =>
        run(
          vmIpConfigurationSchema,
          input,
          async (parsed): Promise<PublicIPAddressListResult> =>
            client.listVirtualMachineScaleSetVMPublicIPAddresses(parsed)
        ),
    },
    {
      name: "public_ip_addresses_get_virtual_machine_scale_set_public_ip_address",
      description:
        "Get the specified public IP address in a virtual machine scale set from GET " +
        `${VM_IPCONFIG_BASE}/publicipaddresses/{publicIpAddressName}.`,
      method: "GET",
      path: `${VM_IPCONFIG_BASE}/publicipaddresses/{publicIpAddressName}`,
      operationId: "PublicIPAddresses_GetVirtualMachineScaleSetPublicIPAddress",
      inputSchema: getPublicIPAddressSchema,
      handler: (input) =>
        run(
          getPublicIPAddressSchema,
          input,
          async (parsed): Promise<PublicIPAddress> =>
            client.getVirtualMachineScaleSetPublicIPAddress(parsed)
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
