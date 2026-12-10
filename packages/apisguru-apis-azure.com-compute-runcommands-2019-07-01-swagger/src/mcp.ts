import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  isRunCommandAccepted,
  type ClientOptions,
  type RunCommandDocument,
  type RunCommandInput,
  type RunCommandListResult,
  type RunCommandOutcome,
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

const SERVER_NAME = "apisguru-apis-azure.com-compute-runcommands-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const LIST_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands";
const GET_PATH = `${LIST_PATH}/{commandId}`;
const SCALE_SET_RUN_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute" +
  "/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/runCommand";
const VM_RUN_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute" +
  "/virtualMachines/{vmName}/runCommand";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-07-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const locationSchema = z
  .string()
  .regex(/^[-\w.]+$/, "Location must match ^[-\\w\\._]+$")
  .describe("The location upon which run commands is queried");

const commandIdSchema = z.string().min(1).describe("The run command id, e.g. RunPowerShellScript");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const runCommandInputSchema = z
  .object({
    commandId: z.string().min(1).describe("The run command id"),
    parameters: z
      .array(
        z
          .object({
            name: z.string().min(1).describe("The run command parameter name"),
            value: z.string().describe("The run command parameter value"),
          })
          .strict()
      )
      .optional()
      .describe("The run command parameters"),
    script: z
      .array(z.string())
      .optional()
      .describe(
        "Optional. The script to be executed. When this value is given, the given script will override the default script of the command."
      ),
  })
  .strict()
  .describe("Capture Virtual Machine parameters");

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const getSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    commandId: commandIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const scaleSetRunSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    vmScaleSetName: z.string().min(1).describe("The name of the VM scale set"),
    instanceId: z.string().min(1).describe("The instance ID of the virtual machine"),
    body: runCommandInputSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const vmRunSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    vmName: z.string().min(1).describe("The name of the virtual machine"),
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

function summarizeOutcome(outcome: RunCommandOutcome): RunCommandOutcome | Record<string, unknown> {
  if (isRunCommandAccepted(outcome)) {
    return {
      status: outcome.status,
      location: outcome.location ?? null,
      retryAfterSeconds: outcome.retryAfterSeconds ?? null,
    };
  }
  return outcome;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "virtual_machine_run_commands_list",
      description:
        "Lists all available run commands for a subscription in a location from GET " + `${LIST_PATH}.`,
      method: "GET",
      path: LIST_PATH,
      operationId: "VirtualMachineRunCommands_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<RunCommandListResult> =>
          client.runCommandsList({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_machine_run_commands_get",
      description: "Gets specific run command for a subscription in a location from GET " + `${GET_PATH}.`,
      method: "GET",
      path: GET_PATH,
      operationId: "VirtualMachineRunCommands_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<RunCommandDocument> =>
          client.runCommandsGet({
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
        "Run command on a virtual machine in a VM scale set from POST " + `${SCALE_SET_RUN_PATH}.`,
      method: "POST",
      path: SCALE_SET_RUN_PATH,
      operationId: "VirtualMachineScaleSetVMs_RunCommand",
      inputSchema: scaleSetRunSchema,
      handler: (input) =>
        run(scaleSetRunSchema, input, async (parsed) =>
          summarizeOutcome(
            await client.virtualMachineScaleSetVmsRunCommand({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vmScaleSetName: parsed.vmScaleSetName,
              instanceId: parsed.instanceId,
              body: parsed.body as RunCommandInput,
              apiVersion: parsed.apiVersion,
            })
          )
        ),
    },
    {
      name: "virtual_machines_run_command",
      description: "Run command on the VM from POST " + `${VM_RUN_PATH}.`,
      method: "POST",
      path: VM_RUN_PATH,
      operationId: "VirtualMachines_RunCommand",
      inputSchema: vmRunSchema,
      handler: (input) =>
        run(vmRunSchema, input, async (parsed) =>
          summarizeOutcome(
            await client.virtualMachinesRunCommand({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vmName: parsed.vmName,
              body: parsed.body as RunCommandInput,
              apiVersion: parsed.apiVersion,
            })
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
