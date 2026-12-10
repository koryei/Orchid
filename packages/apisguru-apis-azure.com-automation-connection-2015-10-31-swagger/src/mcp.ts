import { z } from "zod";
import {
  ApiError,
  AutomationConnectionClient,
  type Connection,
  type ConnectionCreateOrUpdateParameters,
  type ConnectionListResult,
  type ConnectionUpdateParameters,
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

/** Semantic MCP server exposing every operation of the Azure Automation Connection API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-connection-2015-10-31-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Gets subscription credentials which uniquely identify Microsoft Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._]+$/)
  .describe("Name of an Azure Resource group.");
const automationAccountNameSchema = z.string().min(1).describe("The name of the automation account.");
const connectionNameSchema = z.string().min(1).describe("The name of connection.");

const connectionTypeAssociationPropertySchema = z
  .object({
    name: z.string().optional().describe("Gets or sets the name of the connection type."),
  })
  .strict();

const fieldDefinitionValuesSchema = z
  .record(z.string())
  .describe("Gets or sets the field definition values of the connection.");

const connectionCreateOrUpdateParametersSchema: z.ZodType<ConnectionCreateOrUpdateParameters> = z
  .object({
    name: z.string().describe("Gets or sets the name of the connection."),
    properties: z
      .object({
        connectionType: connectionTypeAssociationPropertySchema,
        description: z.string().optional().describe("Gets or sets the description of the connection."),
        fieldDefinitionValues: fieldDefinitionValuesSchema.optional(),
      })
      .strict()
      .describe("The properties of the create connection properties"),
  })
  .strict();

const connectionUpdateParametersSchema: z.ZodType<ConnectionUpdateParameters> = z
  .object({
    name: z.string().optional().describe("Gets or sets the name of the connection."),
    properties: z
      .object({
        description: z.string().optional().describe("Gets or sets the description of the connection."),
        fieldDefinitionValues: fieldDefinitionValuesSchema.optional(),
      })
      .strict()
      .optional()
      .describe("The properties of the update connection operation."),
  })
  .strict();

const scopeSchema = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  automationAccountName: automationAccountNameSchema,
};

const listConnectionsSchema = z.object(scopeSchema).strict();

const connectionScopedSchema = z
  .object({ ...scopeSchema, connectionName: connectionNameSchema })
  .strict();

const createOrUpdateConnectionSchema = z
  .object({
    ...scopeSchema,
    connectionName: connectionNameSchema,
    body: connectionCreateOrUpdateParametersSchema.describe(
      "The parameters supplied to the create or update connection operation."
    ),
  })
  .strict();

const updateConnectionSchema = z
  .object({
    ...scopeSchema,
    connectionName: connectionNameSchema,
    body: connectionUpdateParametersSchema.describe(
      "The parameters supplied to the update a connection operation."
    ),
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

const LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/connections";
const ITEM_PATH = `${LIST_PATH}/{connectionName}`;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AutomationConnectionClient): readonly McpTool[] {
  return [
    {
      name: "connection_list_by_automation_account",
      description: "Retrieve a list of connections.",
      method: "GET",
      path: LIST_PATH,
      operationId: "Connection_ListByAutomationAccount",
      inputSchema: listConnectionsSchema,
      handler: (input) =>
        run(
          listConnectionsSchema,
          input,
          async (parsed): Promise<ConnectionListResult> =>
            client.listConnections(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.automationAccountName
            )
        ),
    },
    {
      name: "connection_delete",
      description: "Delete the connection.",
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "Connection_Delete",
      inputSchema: connectionScopedSchema,
      handler: (input) =>
        run(
          connectionScopedSchema,
          input,
          async (parsed): Promise<Connection | undefined> =>
            client.deleteConnection(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.automationAccountName,
              parsed.connectionName
            )
        ),
    },
    {
      name: "connection_get",
      description: "Retrieve the connection identified by connection name.",
      method: "GET",
      path: ITEM_PATH,
      operationId: "Connection_Get",
      inputSchema: connectionScopedSchema,
      handler: (input) =>
        run(
          connectionScopedSchema,
          input,
          async (parsed): Promise<Connection> =>
            client.getConnection(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.automationAccountName,
              parsed.connectionName
            )
        ),
    },
    {
      name: "connection_update",
      description: "Update a connection.",
      method: "PATCH",
      path: ITEM_PATH,
      operationId: "Connection_Update",
      inputSchema: updateConnectionSchema,
      handler: (input) =>
        run(
          updateConnectionSchema,
          input,
          async (parsed): Promise<Connection> =>
            client.updateConnection(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.automationAccountName,
              parsed.connectionName,
              parsed.body
            )
        ),
    },
    {
      name: "connection_create_or_update",
      description: "Create or update a connection.",
      method: "PUT",
      path: ITEM_PATH,
      operationId: "Connection_CreateOrUpdate",
      inputSchema: createOrUpdateConnectionSchema,
      handler: (input) =>
        run(
          createOrUpdateConnectionSchema,
          input,
          async (parsed): Promise<Connection> =>
            client.createOrUpdateConnection(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.automationAccountName,
              parsed.connectionName,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AutomationConnectionClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AutomationConnectionClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AutomationConnectionClient());
