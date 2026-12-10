import { z } from "zod";
import {
  ApiError,
  SoftwareUpdateConfigurationMachineRunsClient,
  type SoftwareUpdateConfigurationMachineRun,
  type SoftwareUpdateConfigurationMachineRunListResult,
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

/** Semantic MCP server exposing every operation of the machine runs API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-softwareupdateconfigurationmachinerun-2017-05-15-previe";
const SERVER_VERSION = "0.0.1";

const MACHINE_RUNS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/softwareUpdateConfigurationMachineRuns";
const MACHINE_RUN_BY_ID_PATH = `${MACHINE_RUNS_PATH}/{softwareUpdateConfigurationMachineRunId}`;

const errorSchema = z
  .object({
    code: z.string().optional().describe("Error code."),
    message: z.string().optional().describe("Error message indicating why the operation failed."),
  })
  .describe("Error response of an operation failure.");

const machineRunPropertiesSchema = z
  .object({
    configuredDuration: z.string().optional().describe("Configured duration for the run."),
    correlationId: z.string().optional().describe("Correlation id of the machine run."),
    createdBy: z.string().optional().describe("Created-by property of the machine run."),
    creationTime: z.string().optional().describe("Creation time of the machine run."),
    endTime: z.string().nullable().optional().describe("End time of the machine run."),
    error: errorSchema.optional(),
    job: z.object({ id: z.string().optional() }).optional().describe("Navigation to the associated job."),
    lastModifiedBy: z.string().optional().describe("Last modified by property."),
    lastModifiedTime: z.string().optional().describe("Last modification time."),
    osType: z.string().optional().describe("Operating system target of the run."),
    softwareUpdateConfiguration: z
      .object({ name: z.string().optional() })
      .optional()
      .describe("Navigation to the triggering software update configuration."),
    sourceComputerId: z.string().optional().describe("Source computer id of the machine run."),
    startTime: z.string().optional().describe("Start time of the machine run."),
    status: z.string().optional().describe("Status of the machine run."),
    targetComputer: z.string().optional().describe("Name of the updated computer."),
    targetComputerType: z.string().optional().describe("Type of the updated computer."),
  })
  .describe("Software update configuration machine run properties.");

const machineRunSchema = z
  .object({
    id: z.string().optional().describe("Resource Id of the machine run."),
    name: z.string().optional().describe("Name of the machine run."),
    properties: machineRunPropertiesSchema.optional(),
  })
  .describe("Software update configuration machine run model.");

const machineRunListSchema = z
  .object({
    nextLink: z.string().optional().describe("Link to next page of results."),
    value: z.array(machineRunSchema).optional().describe("List of machine runs."),
  })
  .describe("Result of listing all software update configuration machine runs.");

const accountScopeSchema = {
  subscriptionId: z
    .string()
    .min(1)
    .describe(
      "Gets subscription credentials which uniquely identify Microsoft Azure subscription. The subscription ID forms part of the URI for every service call."
    ),
  resourceGroupName: z
    .string()
    .min(1)
    .max(90)
    .regex(/^[-\w._]+$/)
    .describe("Name of an Azure Resource group."),
  automationAccountName: z.string().min(1).describe("The name of the automation account."),
};

const listMachineRunsSchema = z
  .object({
    ...accountScopeSchema,
    filter: z
      .string()
      .optional()
      .describe(
        "The filter to apply on the operation. Supported filters: 'properties/osType', 'properties/status', 'properties/startTime', 'properties/softwareUpdateConfiguration/name'."
      ),
    skip: z.string().optional().describe("Number of entries to skip before returning results."),
    top: z.string().optional().describe("Maximum number of entries returned in the results collection."),
    clientRequestId: z.string().optional().describe("Identifies this specific client request."),
  })
  .strict();

const getMachineRunByIdSchema = z
  .object({
    ...accountScopeSchema,
    softwareUpdateConfigurationMachineRunId: z
      .string()
      .uuid()
      .describe("The Id of the software update configuration machine run."),
    clientRequestId: z.string().optional().describe("Identifies this specific client request."),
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SoftwareUpdateConfigurationMachineRunsClient): readonly McpTool[] {
  return [
    {
      name: "software_update_configuration_machine_runs_list",
      description:
        "Return the list of software update configuration machine runs for an Azure Automation account, optionally filtered by OS type, status, start time or software update configuration name.",
      method: "GET",
      path: MACHINE_RUNS_PATH,
      operationId: "SoftwareUpdateConfigurationMachineRuns_List",
      inputSchema: listMachineRunsSchema,
      handler: (input) =>
        run(
          listMachineRunsSchema,
          input,
          async (parsed): Promise<SoftwareUpdateConfigurationMachineRunListResult> =>
            client.listMachineRuns({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              automationAccountName: parsed.automationAccountName,
              filter: parsed.filter,
              skip: parsed.skip,
              top: parsed.top,
              clientRequestId: parsed.clientRequestId,
            })
        ),
    },
    {
      name: "software_update_configuration_machine_runs_get_by_id",
      description: "Get a single software update configuration machine run by its Id.",
      method: "GET",
      path: MACHINE_RUN_BY_ID_PATH,
      operationId: "SoftwareUpdateConfigurationMachineRuns_GetById",
      inputSchema: getMachineRunByIdSchema,
      handler: (input) =>
        run(
          getMachineRunByIdSchema,
          input,
          async (parsed): Promise<SoftwareUpdateConfigurationMachineRun> =>
            client.getMachineRunById({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              automationAccountName: parsed.automationAccountName,
              softwareUpdateConfigurationMachineRunId: parsed.softwareUpdateConfigurationMachineRunId,
              clientRequestId: parsed.clientRequestId,
            })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SoftwareUpdateConfigurationMachineRunsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SoftwareUpdateConfigurationMachineRunsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SoftwareUpdateConfigurationMachineRunsClient());

/** Response schemas exported for consumers that validate MCP payloads. */
export const MACHINE_RUN_RESPONSE_SCHEMA = machineRunSchema;
export const MACHINE_RUN_LIST_RESPONSE_SCHEMA = machineRunListSchema;
