import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ConnectionType,
  type ConnectionTypeCreateOrUpdateParameters,
  type ConnectionTypeListResult,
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

/** Semantic MCP server exposing every operation of the Connection Type RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-connectiontype-2015-10-31-swagger";
const SERVER_VERSION = "0.0.1";

const ACCOUNT_SCOPE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.Automation/automationAccounts/{automationAccountName}";

const COLLECTION_PATH = `${ACCOUNT_SCOPE}/connectionTypes`;
const ITEM_PATH = `${COLLECTION_PATH}/{connectionTypeName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2015-10-31");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of an Azure Resource group");

const automationAccountNameSchema = z
  .string()
  .min(1)
  .describe("The name of the automation account");

const connectionTypeNameSchema = z.string().min(1).describe("The name of connection type");

const fieldDefinitionSchema = z
  .object({
    isEncrypted: z.boolean().optional().describe("Whether the field value is encrypted"),
    isOptional: z.boolean().optional().describe("Whether the field is optional"),
    type: z.string().min(1).describe("The type of the connection field definition"),
  })
  .strict();

const createOrUpdateBodySchema = z
  .object({
    name: z.string().min(1).describe("The name of the connection type"),
    properties: z
      .object({
        fieldDefinitions: z
          .record(fieldDefinitionSchema)
          .describe("The field definitions of the connection type"),
        isGlobal: z
          .boolean()
          .optional()
          .describe("Whether the connection type is global"),
      })
      .strict()
      .describe("The properties of the create connection type"),
  })
  .strict()
  .describe("The parameters supplied to the create or update connection type operation");

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    automationAccountName: automationAccountNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const itemSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    automationAccountName: automationAccountNameSchema,
    connectionTypeName: connectionTypeNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    automationAccountName: automationAccountNameSchema,
    connectionTypeName: connectionTypeNameSchema,
    body: createOrUpdateBodySchema,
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
      name: "connection_type_list_by_automation_account",
      description:
        "Retrieve a list of connection types from GET " + `${COLLECTION_PATH}.`,
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "ConnectionType_ListByAutomationAccount",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ConnectionTypeListResult> =>
          client.connectionTypeListByAutomationAccount({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "connection_type_get",
      description:
        "Retrieve the connection type identified by connection type name from GET " + `${ITEM_PATH}.`,
      method: "GET",
      path: ITEM_PATH,
      operationId: "ConnectionType_Get",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<ConnectionType> =>
          client.connectionTypeGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            connectionTypeName: parsed.connectionTypeName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "connection_type_create_or_update",
      description: "Create a connection type via PUT " + `${ITEM_PATH}.`,
      method: "PUT",
      path: ITEM_PATH,
      operationId: "ConnectionType_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<ConnectionType> =>
          client.connectionTypeCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            connectionTypeName: parsed.connectionTypeName,
            body: parsed.body as ConnectionTypeCreateOrUpdateParameters,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "connection_type_delete",
      description: "Delete the connection type via DELETE " + `${ITEM_PATH}.`,
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "ConnectionType_Delete",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<undefined> =>
          client.connectionTypeDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            connectionTypeName: parsed.connectionTypeName,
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
