import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type RunCommandDocument,
  type RunCommandListResult,
  type RunCommandResponse,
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

/** Semantic MCP server exposing every operation of the Run Commands API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-compute-runcommands-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Azure resource identifiers are non-empty, slash-free path segments. */
const resourceSegment = z
  .string()
  .min(1)
  .regex(/^[^/\\]+$/, "must not contain path separators")
  .describe("Azure resource identifier segment");

const subscriptionSchema = resourceSegment.describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const runCommandInputParameterSchema = z
  .object({
    name: z.string().min(1).describe("The run command parameter name"),
    value: z.string().describe("The run command parameter value"),
  })
  .strict();

const runCommandInputSchema = z
  .object({
    commandId: z.string().min(1).describe("The run command id, e.g. RunPowerShellScript"),
    parameters: z
      .array(runCommandInputParameterSchema)
      .optional()
      .describe("The run command parameters"),
    script: z
      .array(z.string())
      .optional()
      .describe("Optional script overriding the default script of the command"),
  })
  .strict();

const listRunCommandsSchema = z
  .object({
    subscriptionId: subscriptionSchema,
    location: z.string().min(1).describe("The location upon which run commands is queried"),
  })
  .strict();

const getRunCommandSchema = z
  .object({
    subscriptionId: subscriptionSchema,
    location: z.string().min(1).describe("The location upon which run commands is queried"),
    commandId: z.string().min(1).describe("The command id"),
  })
  .strict();

const scaleSetVmRunCommandSchema = z
  .object({
    subscriptionId: subscriptionSchema,
    resourceGroupName: resourceSegment.describe("The name of the resource group"),
    vmScaleSetName: resourceSegment.describe("The name of the VM scale set"),
    instanceId: resourceSegment.describe("The instance ID of the virtual machine"),
    body: runCommandInputSchema.describe("Parameters supplied to the Run command operation"),
  })
  .strict();

const vmRunCommandSchema = z
  .object({
    subscriptionId: subscriptionSchema,
    resourceGroupName: resourceSegment.describe("The name of the resource group"),
    vmName: resourceSegment.describe("The name of the virtual machine"),
    body: runCommandInputSchema.describe("Parameters supplied to the Run command operation"),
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
      name: "virtual_machine_run_commands_list",
      description:
        "Lists all available run commands for a subscription in a location (GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands",
      operationId: "VirtualMachineRunCommands_List",
      inputSchema: listRunCommandsSchema,
      handler: (input) =>
        run(listRunCommandsSchema, input, async (parsed): Promise<RunCommandListResult> =>
          client.listRunCommands({ subscriptionId: parsed.subscriptionId, location: parsed.location })
        ),
    },
    {
      name: "virtual_machine_run_commands_get",
      description:
        "Gets a specific run command for a subscription in a location (GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands/{commandId}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands/{commandId}",
      operationId: "VirtualMachineRunCommands_Get",
      inputSchema: getRunCommandSchema,
      handler: (input) =>
        run(getRunCommandSchema, input, async (parsed): Promise<RunCommandDocument> =>
          client.getRunCommand({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            commandId: parsed.commandId,
          })
        ),
    },
    {
      name: "virtual_machine_scale_set_vms_run_command",
      description:
        "Runs a command on a virtual machine in a VM scale set (POST .../virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/runCommand).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/runCommand",
      operationId: "VirtualMachineScaleSetVMs_RunCommand",
      inputSchema: scaleSetVmRunCommandSchema,
      handler: (input) =>
        run(scaleSetVmRunCommandSchema, input, async (parsed): Promise<RunCommandResponse> =>
          client.runCommandOnScaleSetVm({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            vmScaleSetName: parsed.vmScaleSetName,
            instanceId: parsed.instanceId,
            body: parsed.body,
          })
        ),
    },
    {
      name: "virtual_machines_run_command",
      description:
        "Runs a command on the VM (POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/runCommand).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/runCommand",
      operationId: "VirtualMachines_RunCommand",
      inputSchema: vmRunCommandSchema,
      handler: (input) =>
        run(vmRunCommandSchema, input, async (parsed): Promise<RunCommandResponse> =>
          client.runCommandOnVm({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            vmName: parsed.vmName,
            body: parsed.body,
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
