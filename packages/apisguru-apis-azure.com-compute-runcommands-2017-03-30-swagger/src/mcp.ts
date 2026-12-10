import { z } from "zod";
import { RunCommandsClient, type ClientOptions, type RunCommandInput } from "./client.js";

const subscriptionId = z.string().min(1).describe("The Azure subscription ID.");
const location = z
  .string()
  .min(1)
  .regex(/^[-\w._]+$/, "location must match ^[-\\w\\._]+$")
  .describe("The Azure region name, for example SoutheastAsia.");

const runCommandInputParameterSchema = z
  .object({
    name: z.string().min(1).describe("The run command parameter name."),
    value: z.string().describe("The run command parameter value."),
  })
  .strict();

const runCommandInputSchema = z
  .object({
    commandId: z.string().min(1).describe("The run command id."),
    parameters: z
      .array(runCommandInputParameterSchema)
      .optional()
      .describe("The run command parameters."),
    script: z
      .array(z.string())
      .optional()
      .describe("Optional script overriding the default script of the command."),
  })
  .strict();

export const RunCommandsListInput = z.object({ subscriptionId, location }).strict();

export const RunCommandsGetInput = z
  .object({
    subscriptionId,
    location,
    commandId: z.string().min(1).describe("The run command id."),
  })
  .strict();

export const VirtualMachinesRunCommandInput = z
  .object({
    subscriptionId,
    resourceGroupName: z.string().min(1).describe("The name of the resource group."),
    vmName: z.string().min(1).describe("The name of the virtual machine."),
    body: runCommandInputSchema.describe("Parameters supplied to the Run command operation."),
  })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new RunCommandsClient(options);
  return [
    {
      name: "runcommands_list",
      description:
        "Lists all available run commands for a subscription in a location, returning the command metadata documents.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands",
      operationId: "VirtualMachineRunCommands_List",
      inputSchema: RunCommandsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RunCommandsListInput.parse(input);
        return client.listRunCommands(parsed);
      },
    },
    {
      name: "runcommands_get",
      description:
        "Gets a specific run command document for a subscription in a location, including its script and parameters.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands/{commandId}",
      operationId: "VirtualMachineRunCommands_Get",
      inputSchema: RunCommandsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = RunCommandsGetInput.parse(input);
        return client.getRunCommand(parsed);
      },
    },
    {
      name: "virtualmachines_run_command",
      description:
        "Runs a command on a virtual machine and returns the operation status together with the script output.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/runCommand",
      operationId: "VirtualMachines_RunCommand",
      inputSchema: VirtualMachinesRunCommandInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualMachinesRunCommandInput.parse(input);
        const body: RunCommandInput = parsed.body;
        return client.runCommandOnVm({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          vmName: parsed.vmName,
          body,
        });
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
