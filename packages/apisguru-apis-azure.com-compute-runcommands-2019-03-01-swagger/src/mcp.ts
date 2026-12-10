import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  RUN_COMMANDS_PATH,
  RUN_COMMAND_PATH,
  VMSS_VM_RUN_COMMAND_PATH,
  VM_RUN_COMMAND_PATH,
  type ClientOptions,
  type RunCommandDocument,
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

/** Semantic MCP server exposing every operation of the run commands API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-compute-runcommands-2019-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe(
    "Subscription credentials which uniquely identify the Microsoft Azure subscription, " +
      "for example 24fb23e3-6ba3-41f0-9b6e-e41131d5d61e"
  );

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client Api Version, defaults to 2019-03-01");

const locationSchema = z
  .string()
  .min(1)
  .regex(/^[-\w._]+$/)
  .describe("The location upon which run commands is queried, for example SoutheastAsia");

const commandIdSchema = z
  .string()
  .min(1)
  .describe("The run command id, for example RunPowerShellScript");

const runCommandInputParameterSchema = z
  .object({
    name: z.string().min(1).describe("The run command parameter name."),
    value: z.string().describe("The run command parameter value."),
  })
  .strict()
  .describe("Describes the properties of a run command parameter.");

const runCommandInputSchema = z
  .object({
    commandId: commandIdSchema,
    parameters: z
      .array(runCommandInputParameterSchema)
      .optional()
      .describe("The run command parameters."),
    script: z
      .array(z.string())
      .optional()
      .describe("Optional script overriding the default script of the command."),
  })
  .strict()
  .describe("Capture Virtual Machine parameters.");

const runCommandsListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const runCommandGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    commandId: commandIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const vmssVmRunCommandSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: z.string().min(1).describe("The name of the resource group."),
    vmScaleSetName: z.string().min(1).describe("The name of the VM scale set."),
    instanceId: z.string().min(1).describe("The instance ID of the virtual machine."),
    body: runCommandInputSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const vmRunCommandSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: z.string().min(1).describe("The name of the resource group."),
    vmName: z.string().min(1).describe("The name of the virtual machine."),
    body: runCommandInputSchema,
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "virtual_machine_run_commands_list",
      description: `Lists all available run commands for a subscription in a location from GET ${RUN_COMMANDS_PATH}.`,
      method: "GET",
      path: RUN_COMMANDS_PATH,
      operationId: "VirtualMachineRunCommands_List",
      inputSchema: runCommandsListSchema,
      handler: (input) =>
        run(runCommandsListSchema, input, (parsed): Promise<RunCommandListResult> =>
          client.virtualMachineRunCommandsList({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_machine_run_commands_get",
      description: `Gets a specific run command for a subscription in a location from GET ${RUN_COMMAND_PATH}.`,
      method: "GET",
      path: RUN_COMMAND_PATH,
      operationId: "VirtualMachineRunCommands_Get",
      inputSchema: runCommandGetSchema,
      handler: (input) =>
        run(runCommandGetSchema, input, (parsed): Promise<RunCommandDocument> =>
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
      description: `Runs a command on a virtual machine in a VM scale set with POST ${VMSS_VM_RUN_COMMAND_PATH}.`,
      method: "POST",
      path: VMSS_VM_RUN_COMMAND_PATH,
      operationId: "VirtualMachineScaleSetVMs_RunCommand",
      inputSchema: vmssVmRunCommandSchema,
      handler: (input) =>
        run(vmssVmRunCommandSchema, input, (parsed): Promise<RunCommandResult> =>
          client.virtualMachineScaleSetVMsRunCommand({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            vmScaleSetName: parsed.vmScaleSetName,
            instanceId: parsed.instanceId,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_machines_run_command",
      description: `Runs a command on a virtual machine with POST ${VM_RUN_COMMAND_PATH}.`,
      method: "POST",
      path: VM_RUN_COMMAND_PATH,
      operationId: "VirtualMachines_RunCommand",
      inputSchema: vmRunCommandSchema,
      handler: (input) =>
        run(vmRunCommandSchema, input, (parsed): Promise<RunCommandResult> =>
          client.virtualMachinesRunCommand({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            vmName: parsed.vmName,
            body: parsed.body,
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
