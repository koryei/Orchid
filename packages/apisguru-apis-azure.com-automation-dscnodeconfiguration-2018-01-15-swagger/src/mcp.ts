import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DscNodeConfiguration,
  type DscNodeConfigurationListResult,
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

/** Semantic MCP server exposing every operation of the DSC node configuration RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-dscnodeconfiguration-2018-01-15-swagger";
const SERVER_VERSION = "0.0.1";

const NODE_CONFIGURATIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/nodeConfigurations";
const NODE_CONFIGURATION_PATH = `${NODE_CONFIGURATIONS_PATH}/{nodeConfigurationName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-01-15");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._]+$/)
  .describe("Name of an Azure Resource group");

const automationAccountNameSchema = z
  .string()
  .min(1)
  .describe("The name of the automation account");

const nodeConfigurationNameSchema = z
  .string()
  .min(1)
  .describe("The Dsc node configuration name");

const accountPathSchema = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  automationAccountName: automationAccountNameSchema,
} as const;

const listByAutomationAccountSchema = z
  .object({
    ...accountPathSchema,
    apiVersion: apiVersionSchema,
    filter: z.string().optional().describe("The filter to apply on the operation"),
    skip: z.number().int().min(0).optional().describe("The number of rows to skip"),
    top: z.number().int().min(0).optional().describe("The number of rows to take"),
    inlineCount: z
      .string()
      .optional()
      .describe("Return total rows, e.g. allpages"),
  })
  .strict();

const nodeConfigurationSchema = z
  .object({
    ...accountPathSchema,
    nodeConfigurationName: nodeConfigurationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const contentHashSchema = z
  .object({
    algorithm: z.string().describe("The hash algorithm used to hash the content"),
    value: z.string().describe("Expected hash value of the content"),
  })
  .strict();

const contentSourceSchema = z
  .object({
    hash: contentHashSchema.optional().describe("Hash of the content"),
    type: z
      .enum(["embeddedContent", "uri"])
      .optional()
      .describe("The content source type"),
    value: z.string().optional().describe("The value of the content"),
    version: z.string().optional().describe("The version of the content"),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...accountPathSchema,
    nodeConfigurationName: nodeConfigurationNameSchema,
    apiVersion: apiVersionSchema,
    body: z
      .object({
        name: z.string().optional().describe("Name of the node configuration"),
        tags: z.record(z.string()).optional().describe("Tags attached to the resource"),
        properties: z
          .object({
            configuration: z
              .object({ name: z.string().optional().describe("Name of the Dsc configuration") })
              .strict()
              .describe("The Dsc configuration associated with the node configuration"),
            incrementNodeConfigurationBuild: z
              .boolean()
              .optional()
              .describe("If a new build version of NodeConfiguration is required"),
            source: contentSourceSchema.describe("Source of the node configuration content"),
          })
          .strict(),
      })
      .strict()
      .describe("The create or update parameters for the node configuration"),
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
      name: "dsc_node_configuration_list_by_automation_account",
      description:
        "Retrieves a list of dsc node configurations for an automation account from GET " +
        `${NODE_CONFIGURATIONS_PATH}, supporting $filter, $skip, $top and $inlinecount.`,
      method: "GET",
      path: NODE_CONFIGURATIONS_PATH,
      operationId: "DscNodeConfiguration_ListByAutomationAccount",
      inputSchema: listByAutomationAccountSchema,
      handler: (input) =>
        run(
          listByAutomationAccountSchema,
          input,
          async (parsed): Promise<DscNodeConfigurationListResult> =>
            client.listByAutomationAccount({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              automationAccountName: parsed.automationAccountName,
              apiVersion: parsed.apiVersion,
              filter: parsed.filter,
              skip: parsed.skip,
              top: parsed.top,
              inlineCount: parsed.inlineCount,
            })
        ),
    },
    {
      name: "dsc_node_configuration_get",
      description:
        "Retrieves the dsc node configuration identified by its name from GET " +
        `${NODE_CONFIGURATION_PATH}.`,
      method: "GET",
      path: NODE_CONFIGURATION_PATH,
      operationId: "DscNodeConfiguration_Get",
      inputSchema: nodeConfigurationSchema,
      handler: (input) =>
        run(
          nodeConfigurationSchema,
          input,
          async (parsed): Promise<DscNodeConfiguration> =>
            client.get({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              automationAccountName: parsed.automationAccountName,
              nodeConfigurationName: parsed.nodeConfigurationName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "dsc_node_configuration_create_or_update",
      description:
        "Creates the node configuration identified by its name from PUT " +
        `${NODE_CONFIGURATION_PATH}.`,
      method: "PUT",
      path: NODE_CONFIGURATION_PATH,
      operationId: "DscNodeConfiguration_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<DscNodeConfiguration | undefined> =>
            client.createOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              automationAccountName: parsed.automationAccountName,
              nodeConfigurationName: parsed.nodeConfigurationName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "dsc_node_configuration_delete",
      description:
        "Deletes the dsc node configuration identified by its name from DELETE " +
        `${NODE_CONFIGURATION_PATH}.`,
      method: "DELETE",
      path: NODE_CONFIGURATION_PATH,
      operationId: "DscNodeConfiguration_Delete",
      inputSchema: nodeConfigurationSchema,
      handler: (input) =>
        run(nodeConfigurationSchema, input, async (parsed): Promise<void> => {
          await client.delete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            nodeConfigurationName: parsed.nodeConfigurationName,
            apiVersion: parsed.apiVersion,
          });
        }),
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
