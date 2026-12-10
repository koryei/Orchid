import { z } from "zod";
import {
  ApiError,
  DscNodeConfigurationClient,
  type DscNodeConfiguration,
  type DscNodeConfigurationCreateOrUpdateParameters,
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

/** Semantic MCP server exposing every operation of the DSC node configuration API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-dscnodeconfiguration-2015-10-31-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Gets subscription credentials which uniquely identify Microsoft Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._]+$/, "resourceGroupName must match ^[-\\w\\._]+$")
  .describe("Name of an Azure Resource group.");
const automationAccountNameSchema = z.string().min(1).describe("The name of the automation account.");
const nodeConfigurationNameSchema = z.string().min(1).describe("The Dsc node configuration name.");
const filterSchema = z.string().optional().describe("The filter to apply on the operation.");

const contentHashSchema = z
  .object({
    algorithm: z.string().optional().describe("The content hash algorithm used to hash the content."),
    value: z.string().optional().describe("Expected hash value of the content."),
  })
  .strict();

const contentSourceSchema = z
  .object({
    hash: contentHashSchema.optional().describe("The content hash."),
    type: z
      .enum(["embeddedContent", "uri"])
      .optional()
      .describe("The content source type: embeddedContent or uri."),
    value: z.string().optional().describe("The value of the content, based on the content source type."),
    version: z.string().optional().describe("The version of the content."),
  })
  .strict();

const configurationAssociationSchema = z
  .object({
    name: z.string().optional().describe("The name of the Dsc configuration."),
  })
  .strict();

const createOrUpdateParametersSchema: z.ZodType<DscNodeConfigurationCreateOrUpdateParameters> = z
  .object({
    configuration: configurationAssociationSchema.describe("The Dsc configuration to associate."),
    incrementNodeConfigurationBuild: z
      .boolean()
      .optional()
      .describe("If a new build version of NodeConfiguration is required."),
    name: z.string().min(1).describe("Name of the node configuration."),
    source: contentSourceSchema.describe("The source of the node configuration content."),
  })
  .strict();

const accountScopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  automationAccountName: automationAccountNameSchema,
};

const listSchema = z.object({ ...accountScopeShape, filter: filterSchema }).strict();

const nodeConfigurationKeySchema = z
  .object({ ...accountScopeShape, nodeConfigurationName: nodeConfigurationNameSchema })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...accountScopeShape,
    nodeConfigurationName: nodeConfigurationNameSchema,
    body: createOrUpdateParametersSchema.describe("The create or update parameters for configuration."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
export function createMcpTools(client: DscNodeConfigurationClient): readonly McpTool[] {
  return [
    {
      name: "dsc_node_configuration_list_by_automation_account",
      description: "Retrieve a list of dsc node configurations for an automation account.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/nodeConfigurations",
      operationId: "DscNodeConfiguration_ListByAutomationAccount",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<DscNodeConfigurationListResult> =>
            client.listByAutomationAccount(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.automationAccountName,
              { filter: parsed.filter }
            )
        ),
    },
    {
      name: "dsc_node_configuration_delete",
      description: "Delete the Dsc node configuration by node configuration name.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/nodeConfigurations/{nodeConfigurationName}",
      operationId: "DscNodeConfiguration_Delete",
      inputSchema: nodeConfigurationKeySchema,
      handler: (input) =>
        run(nodeConfigurationKeySchema, input, async (parsed): Promise<null> => {
          await client.delete(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.automationAccountName,
            parsed.nodeConfigurationName
          );
          return null;
        }),
    },
    {
      name: "dsc_node_configuration_get",
      description: "Retrieve the Dsc node configuration by node configuration name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/nodeConfigurations/{nodeConfigurationName}",
      operationId: "DscNodeConfiguration_Get",
      inputSchema: nodeConfigurationKeySchema,
      handler: (input) =>
        run(
          nodeConfigurationKeySchema,
          input,
          async (parsed): Promise<DscNodeConfiguration> =>
            client.get(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.automationAccountName,
              parsed.nodeConfigurationName
            )
        ),
    },
    {
      name: "dsc_node_configuration_create_or_update",
      description: "Create the node configuration identified by node configuration name.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/nodeConfigurations/{nodeConfigurationName}",
      operationId: "DscNodeConfiguration_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<DscNodeConfiguration> =>
            client.createOrUpdate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.automationAccountName,
              parsed.nodeConfigurationName,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DscNodeConfigurationClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DscNodeConfigurationClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DscNodeConfigurationClient());
