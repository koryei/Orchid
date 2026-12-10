import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type RunCommandDocument,
  type RunCommandInput,
  type RunCommandListResult,
  type RunCommandResult,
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

/** Semantic MCP server exposing every operation of the Run Commands client. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-compute-runcommands-2018-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const RUN_COMMANDS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands";
const RUN_COMMAND_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands/{commandId}";
const SCALE_SET_VM_RUN_COMMAND_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/runCommand";
const VM_RUN_COMMAND_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/runCommand";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-04-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const locationSchema = z
  .string()
  .regex(/^[-\w._]+$/)
  .describe("The location upon which run commands is queried");

const commandIdSchema = z.string().min(1).describe("The command id, e.g. RunPowerShellScript");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const vmScaleSetNameSchema = z.string().min(1).describe("The name of the VM scale set");

const instanceIdSchema = z.string().min(1).describe("The instance ID of the virtual machine");

const vmNameSchema = z.string().min(1).describe("The name of the virtual machine");

const runCommandInputParameterSchema = z
  .object({
    name: z.string().min(1).describe("The run command parameter name"),
    value: z.string().describe("The run command parameter value"),
  })
  .strict();

const runCommandInputSchema = z
  .object({
    commandId: commandIdSchema,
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

const runCommandsListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const runCommandsGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    commandId: commandIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const scaleSetVmRunCommandSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    vmScaleSetName: vmScaleSetNameSchema,
    instanceId: instanceIdSchema,
    body: runCommandInputSchema.describe("Parameters supplied to the Run command operation"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const vmRunCommandSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    vmName: vmNameSchema,
    body: runCommandInputSchema.describe("Parameters supplied to the Run command operation"),
    apiVersion: apiVersionSchema,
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
      name: "virtual_machine_run_commands_list",
      description:
        "Lists all available run commands for a subscription in a location from GET " +
        `${RUN_COMMANDS_PATH}.`,
      method: "GET",
      path: RUN_COMMANDS_PATH,
      operationId: "VirtualMachineRunCommands_List",
      inputSchema: runCommandsListSchema,
      handler: (input) =>
        run(runCommandsListSchema, input, async (parsed): Promise<RunCommandListResult> =>
          client.virtualMachineRunCommandsList({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_machine_run_commands_get",
      description:
        "Gets a specific run command for a subscription in a location from GET " + `${RUN_COMMAND_PATH}.`,
      method: "GET",
      path: RUN_COMMAND_PATH,
      operationId: "VirtualMachineRunCommands_Get",
      inputSchema: runCommandsGetSchema,
      handler: (input) =>
        run(runCommandsGetSchema, input, async (parsed): Promise<RunCommandDocument> =>
          client.virtualMachineRunCommandsGet({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            commandId: parsed.commandId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_machine_scale_set_vms_run_command",
      description:
        "Runs a command on a virtual machine in a VM scale set from POST " +
        `${SCALE_SET_VM_RUN_COMMAND_PATH}.`,
      method: "POST",
      path: SCALE_SET_VM_RUN_COMMAND_PATH,
      operationId: "VirtualMachineScaleSetVMs_RunCommand",
      inputSchema: scaleSetVmRunCommandSchema,
      handler: (input) =>
        run(scaleSetVmRunCommandSchema, input, async (parsed): Promise<RunCommandResult | undefined> =>
          client.virtualMachineScaleSetVMsRunCommand({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            vmScaleSetName: parsed.vmScaleSetName,
            instanceId: parsed.instanceId,
            body: parsed.body as RunCommandInput,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_machines_run_command",
      description: "Runs a command on the VM from POST " + `${VM_RUN_COMMAND_PATH}.`,
      method: "POST",
      path: VM_RUN_COMMAND_PATH,
      operationId: "VirtualMachines_RunCommand",
      inputSchema: vmRunCommandSchema,
      handler: (input) =>
        run(vmRunCommandSchema, input, async (parsed): Promise<RunCommandResult | undefined> =>
          client.virtualMachinesRunCommand({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            vmName: parsed.vmName,
            body: parsed.body as RunCommandInput,
            apiVersion: parsed.apiVersion,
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
