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

/** Semantic MCP server exposing every operation of the Run Commands API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-compute-runcommands-2017-12-01-swagger";
const SERVER_VERSION = "2017-12-01";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const location = z
  .string()
  .min(1)
  .regex(/^[-\w._]+$/, "Location must match ^[-\\w\\._]+$")
  .describe("Azure location, e.g. SoutheastAsia");
const commandId = z.string().min(1).describe("The run command id, e.g. RunPowerShellScript");
const resourceGroupName = z.string().min(1).describe("The Azure resource group name");
const vmName = z.string().min(1).describe("The virtual machine name");

const runCommandInputParameter = z
  .object({
    name: z.string().describe("The run command parameter name"),
    value: z.string().describe("The run command parameter value"),
  })
  .strict();

const runCommandInput = z
  .object({
    commandId: z.string().min(1).describe("The run command id"),
    script: z
      .array(z.string())
      .optional()
      .describe("Optional script overriding the default script of the command"),
    parameters: z.array(runCommandInputParameter).optional().describe("The run command parameters"),
  })
  .strict();

const runCommandsListSchema = z.object({ subscriptionId, location }).strict();
const runCommandGetSchema = z.object({ subscriptionId, location, commandId }).strict();
const runCommandInvokeSchema = z
  .object({ subscriptionId, resourceGroupName, vmName, body: runCommandInput })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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
        "List all available run commands for a subscription in a location. Use the returned nextLink to page through results.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands",
      operationId: "VirtualMachineRunCommands_List",
      inputSchema: runCommandsListSchema,
      handler: (input) =>
        run(
          runCommandsListSchema,
          input,
          async (parsed): Promise<RunCommandListResult> =>
            client.listRunCommands({ location: parsed.location, subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "virtual_machine_run_commands_get",
      description:
        "Get a specific run command document for a subscription in a location, including its script and parameter definitions.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands/{commandId}",
      operationId: "VirtualMachineRunCommands_Get",
      inputSchema: runCommandGetSchema,
      handler: (input) =>
        run(
          runCommandGetSchema,
          input,
          async (parsed): Promise<RunCommandDocument> =>
            client.getRunCommand({
              location: parsed.location,
              commandId: parsed.commandId,
              subscriptionId: parsed.subscriptionId,
            })
        ),
    },
    {
      name: "virtual_machines_run_command",
      description:
        "Run a command on a virtual machine and return the operation status with stdout/stderr output. Long running: 202 means the operation was accepted.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/runCommand",
      operationId: "VirtualMachines_RunCommand",
      inputSchema: runCommandInvokeSchema,
      handler: (input) =>
        run(
          runCommandInvokeSchema,
          input,
          async (parsed): Promise<RunCommandResult | undefined> =>
            client.runCommandOnVirtualMachine({
              resourceGroupName: parsed.resourceGroupName,
              vmName: parsed.vmName,
              body: parsed.body as RunCommandInput,
              subscriptionId: parsed.subscriptionId,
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
