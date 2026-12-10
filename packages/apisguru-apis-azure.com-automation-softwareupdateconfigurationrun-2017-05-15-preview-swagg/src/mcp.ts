import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type SoftwareUpdateConfigurationRun,
  type SoftwareUpdateConfigurationRunListResult,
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

/** Semantic MCP server exposing every operation of the Update Management run API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-softwareupdateconfigurationrun-2017-05-15-preview-swagg";
const SERVER_VERSION = "0.0.1";

const RUNS_COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/softwareUpdateConfigurationRuns";

const RUN_ITEM_PATH = `${RUNS_COLLECTION_PATH}/{softwareUpdateConfigurationRunId}`;

const scopeShape = {
  subscriptionId: z
    .string()
    .min(1)
    .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription"),
  resourceGroupName: z
    .string()
    .min(1)
    .max(90)
    .regex(/^[-\w._]+$/)
    .describe("Name of an Azure resource group"),
  automationAccountName: z.string().min(1).describe("The name of the automation account"),
  apiVersion: z
    .string()
    .min(1)
    .optional()
    .describe("Client API version, defaults to 2017-05-15-preview"),
  clientRequestId: z.string().min(1).optional().describe("Identifies this specific client request"),
};

const listRunsSchema = z
  .object({
    ...scopeShape,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe(
        "OData filter, e.g. \"properties/status eq 'Failed'\". Supported fields: properties/osType, properties/status, properties/startTime, properties/softwareUpdateConfiguration/name"
      ),
    skip: z.string().min(1).optional().describe("Number of entries to skip before returning results"),
    top: z.string().min(1).optional().describe("Maximum number of entries returned in the results collection"),
  })
  .strict();

const getRunByIdSchema = z
  .object({
    ...scopeShape,
    softwareUpdateConfigurationRunId: z
      .string()
      .uuid()
      .describe("The id of the software update configuration run"),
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
      name: "software_update_configuration_runs_list",
      description:
        "Return the list of software update configuration runs for an automation account (GET softwareUpdateConfigurationRuns), optionally filtered by osType, status, startTime or configuration name.",
      method: "GET",
      path: RUNS_COLLECTION_PATH,
      operationId: "SoftwareUpdateConfigurationRuns_List",
      inputSchema: listRunsSchema,
      handler: (input) =>
        run(
          listRunsSchema,
          input,
          async (parsed): Promise<SoftwareUpdateConfigurationRunListResult> =>
            client.listRuns({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              automationAccountName: parsed.automationAccountName,
              filter: parsed.filter,
              skip: parsed.skip,
              top: parsed.top,
              apiVersion: parsed.apiVersion,
              clientRequestId: parsed.clientRequestId,
            })
        ),
    },
    {
      name: "software_update_configuration_runs_get_by_id",
      description:
        "Get a single software update configuration run by id from an automation account (GET softwareUpdateConfigurationRuns/{softwareUpdateConfigurationRunId}).",
      method: "GET",
      path: RUN_ITEM_PATH,
      operationId: "SoftwareUpdateConfigurationRuns_GetById",
      inputSchema: getRunByIdSchema,
      handler: (input) =>
        run(
          getRunByIdSchema,
          input,
          async (parsed): Promise<SoftwareUpdateConfigurationRun> =>
            client.getRunById({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              automationAccountName: parsed.automationAccountName,
              softwareUpdateConfigurationRunId: parsed.softwareUpdateConfigurationRunId,
              apiVersion: parsed.apiVersion,
              clientRequestId: parsed.clientRequestId,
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
