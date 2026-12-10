import { z } from "zod";
import {
  ApiError,
  DisasterRecoveryConfigurationsClient,
  type DisasterRecoveryConfiguration,
  type DisasterRecoveryConfigurationListResult,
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

/** Semantic MCP server exposing every operation of the API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-disasterrecoveryconfigurations-2014-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const CONFIGURATION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/disasterRecoveryConfiguration";
const CONFIGURATION_ITEM_PATH = `${CONFIGURATION_PATH}/{disasterRecoveryConfigurationName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription ID that identifies an Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const serverNameSchema = z.string().min(1).describe("The name of the server.");
const disasterRecoveryConfigurationNameSchema = z
  .string()
  .min(1)
  .describe("The name of the disaster recovery configuration.");

const scopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
  })
  .strict();

const configurationRefSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    disasterRecoveryConfigurationName: disasterRecoveryConfigurationNameSchema,
  })
  .strict();

const disasterRecoveryConfigurationPropertiesSchema = z
  .object({
    autoFailover: z
      .enum(["Off", "On"])
      .describe("Whether or not failover can be done automatically."),
    failoverPolicy: z
      .enum(["Manual", "Automatic"])
      .describe("How aggressive the automatic failover should be."),
    partnerServerId: z.string().min(1).describe("Id of the partner server."),
    logicalServerName: z.string().optional().describe("Logical name of the server."),
    partnerLogicalServerName: z.string().optional().describe("Logical name of the partner server."),
    role: z
      .enum(["None", "Primary", "Secondary"])
      .optional()
      .describe("The role of the current server in the disaster recovery configuration."),
    status: z
      .enum(["Creating", "Ready", "FailingOver", "Dropping"])
      .optional()
      .describe("The status of the disaster recovery configuration."),
  })
  .strict();

const disasterRecoveryConfigurationSchema: z.ZodType<DisasterRecoveryConfiguration> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    location: z.string().optional().describe("Location of the server that contains this configuration."),
    properties: disasterRecoveryConfigurationPropertiesSchema.describe(
      "Represents the properties of a disaster recovery configuration."
    ),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    disasterRecoveryConfigurationName: disasterRecoveryConfigurationNameSchema,
    body: disasterRecoveryConfigurationSchema.describe("The disaster recovery configuration to create or update."),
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
export function createMcpTools(client: DisasterRecoveryConfigurationsClient): readonly McpTool[] {
  return [
    {
      name: "disaster_recovery_configurations_list",
      description: "Lists a server's disaster recovery configuration.",
      method: "GET",
      path: CONFIGURATION_PATH,
      operationId: "DisasterRecoveryConfigurations_List",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(
          scopeSchema,
          input,
          async (parsed): Promise<DisasterRecoveryConfigurationListResult> => client.list(parsed)
        ),
    },
    {
      name: "disaster_recovery_configurations_delete",
      description: "Deletes a disaster recovery configuration.",
      method: "DELETE",
      path: CONFIGURATION_ITEM_PATH,
      operationId: "DisasterRecoveryConfigurations_Delete",
      inputSchema: configurationRefSchema,
      handler: (input) =>
        run(configurationRefSchema, input, async (parsed): Promise<null> => {
          await client.delete(parsed);
          return null;
        }),
    },
    {
      name: "disaster_recovery_configurations_get",
      description: "Gets a disaster recovery configuration.",
      method: "GET",
      path: CONFIGURATION_ITEM_PATH,
      operationId: "DisasterRecoveryConfigurations_Get",
      inputSchema: configurationRefSchema,
      handler: (input) =>
        run(
          configurationRefSchema,
          input,
          async (parsed): Promise<DisasterRecoveryConfiguration> => client.get(parsed)
        ),
    },
    {
      name: "disaster_recovery_configurations_create_or_update",
      description: "Creates or updates a disaster recovery configuration.",
      method: "PUT",
      path: CONFIGURATION_ITEM_PATH,
      operationId: "DisasterRecoveryConfigurations_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<DisasterRecoveryConfiguration> =>
            client.createOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serverName: parsed.serverName,
                disasterRecoveryConfigurationName: parsed.disasterRecoveryConfigurationName,
              },
              parsed.body
            )
        ),
    },
    {
      name: "disaster_recovery_configurations_failover",
      description: "Fails over from the current primary server to this server.",
      method: "POST",
      path: `${CONFIGURATION_ITEM_PATH}/failover`,
      operationId: "DisasterRecoveryConfigurations_Failover",
      inputSchema: configurationRefSchema,
      handler: (input) =>
        run(configurationRefSchema, input, async (parsed): Promise<null> => {
          await client.failover(parsed);
          return null;
        }),
    },
    {
      name: "disaster_recovery_configurations_failover_allow_data_loss",
      description: "Fails over from the current primary server to this server. This operation might result in data loss.",
      method: "POST",
      path: `${CONFIGURATION_ITEM_PATH}/forceFailoverAllowDataLoss`,
      operationId: "DisasterRecoveryConfigurations_FailoverAllowDataLoss",
      inputSchema: configurationRefSchema,
      handler: (input) =>
        run(configurationRefSchema, input, async (parsed): Promise<null> => {
          await client.failoverAllowDataLoss(parsed);
          return null;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DisasterRecoveryConfigurationsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DisasterRecoveryConfigurationsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DisasterRecoveryConfigurationsClient());
