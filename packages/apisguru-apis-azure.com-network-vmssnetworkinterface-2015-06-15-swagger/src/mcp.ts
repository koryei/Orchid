import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type NetworkInterface,
  type NetworkInterfaceList,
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

/** Semantic MCP server exposing every operation of the VMSS network interfaces API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-vmssnetworkinterface-2015-06-15-swagger";
const SERVER_VERSION = "0.0.1";

const VMSS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/microsoft.Compute/virtualMachineScaleSets/{virtualMachineScaleSetName}";

const LIST_VMSS_PATH = `${VMSS_BASE}/networkInterfaces`;
const LIST_VM_PATH = `${VMSS_BASE}/virtualMachines/{virtualmachineIndex}/networkInterfaces`;
const GET_PATH = `${LIST_VM_PATH}/{networkInterfaceName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const scaleSetNameSchema = z.string().min(1).describe("The name of the virtual machine scale set.");
const vmIndexSchema = z.string().min(1).describe("The virtual machine index.");
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2015-06-15");

const listVmssSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualMachineScaleSetName: scaleSetNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listVmSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualMachineScaleSetName: scaleSetNameSchema,
    virtualmachineIndex: vmIndexSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const getSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualMachineScaleSetName: scaleSetNameSchema,
    virtualmachineIndex: vmIndexSchema,
    networkInterfaceName: z.string().min(1).describe("The name of the network interface."),
    apiVersion: apiVersionSchema,
    expand: z.string().optional().describe("Expands referenced resources, sent as $expand."),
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
      name: "list_vmss_network_interfaces",
      description: `Gets all network interfaces in a virtual machine scale set from GET ${LIST_VMSS_PATH}.`,
      method: "GET",
      path: LIST_VMSS_PATH,
      operationId: "NetworkInterfaces_ListVirtualMachineScaleSetNetworkInterfaces",
      inputSchema: listVmssSchema,
      handler: (input) =>
        run(listVmssSchema, input, async (parsed): Promise<NetworkInterfaceList> =>
          client.listVirtualMachineScaleSetNetworkInterfaces({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualMachineScaleSetName: parsed.virtualMachineScaleSetName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "list_vmss_vm_network_interfaces",
      description: `Gets information about all network interfaces in a virtual machine of a scale set from GET ${LIST_VM_PATH}.`,
      method: "GET",
      path: LIST_VM_PATH,
      operationId: "NetworkInterfaces_ListVirtualMachineScaleSetVMNetworkInterfaces",
      inputSchema: listVmSchema,
      handler: (input) =>
        run(listVmSchema, input, async (parsed): Promise<NetworkInterfaceList> =>
          client.listVirtualMachineScaleSetVMNetworkInterfaces({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualMachineScaleSetName: parsed.virtualMachineScaleSetName,
            virtualmachineIndex: parsed.virtualmachineIndex,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "get_vmss_network_interface",
      description: `Gets the specified network interface in a virtual machine scale set from GET ${GET_PATH}.`,
      method: "GET",
      path: GET_PATH,
      operationId: "NetworkInterfaces_GetVirtualMachineScaleSetNetworkInterface",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<NetworkInterface> =>
          client.getVirtualMachineScaleSetNetworkInterface({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualMachineScaleSetName: parsed.virtualMachineScaleSetName,
            virtualmachineIndex: parsed.virtualmachineIndex,
            networkInterfaceName: parsed.networkInterfaceName,
            apiVersion: parsed.apiVersion,
            expand: parsed.expand,
          })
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
