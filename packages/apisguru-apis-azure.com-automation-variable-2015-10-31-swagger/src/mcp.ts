import { z } from "zod";
import {
  ApiError,
  AutomationVariableClient,
  type Variable,
  type VariableListResult,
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

/** Semantic MCP server exposing every operation of the Automation Variables API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-variable-2015-10-31-swagger";
const SERVER_VERSION = "0.0.1";

const VARIABLES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/variables";
const VARIABLE_PATH = `${VARIABLES_PATH}/{variableName}`;

const accountFields = {
  resourceGroupName: z
    .string()
    .min(1)
    .max(90)
    .regex(/^[-\w._]+$/)
    .describe("Name of an Azure Resource group."),
  automationAccountName: z.string().min(1).describe("The name of the automation account."),
  subscriptionId: z
    .string()
    .min(1)
    .describe(
      "Gets subscription credentials which uniquely identify Microsoft Azure subscription. The subscription ID forms part of the URI for every service call."
    ),
};

const variableNameField = z
  .string()
  .min(1)
  .describe("The name of the variable within the automation account.");

const accountSchema = z.object(accountFields).strict();
const variableSchema = z.object({ ...accountFields, variableName: variableNameField }).strict();

const propertiesSchema = z
  .object({
    creationTime: z.string().optional().describe("Gets or sets the creation time."),
    description: z.string().optional().describe("Gets or sets the description."),
    isEncrypted: z.boolean().nullable().optional().describe("Gets or sets the encrypted flag."),
    lastModifiedTime: z.string().optional().describe("Gets or sets the last modified time."),
    value: z.string().optional().describe("Gets or sets the value of the variable."),
  })
  .strict();

const variableResourceSchema = z
  .object({
    id: z.string().optional().describe("Fully qualified resource Id for the resource."),
    name: z.string().optional().describe("The name of the resource."),
    type: z.string().optional().describe("The type of the resource."),
    properties: propertiesSchema.optional().describe("The properties of the variable."),
  })
  .strict();

const variableListSchema = z
  .object({
    nextLink: z.string().optional().describe("Gets or sets the next link."),
    value: z.array(variableResourceSchema).optional().describe("Gets or sets a list of variables."),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...accountFields,
    variableName: variableNameField,
    body: z
      .object({
        name: z.string().min(1).describe("Gets or sets the name of the variable."),
        properties: z
          .object({
            description: z.string().optional().describe("Gets or sets the description of the variable."),
            isEncrypted: z.boolean().optional().describe("Gets or sets the encrypted flag of the variable."),
            value: z.string().optional().describe("Gets or sets the value of the variable."),
          })
          .strict()
          .describe("The properties of the create or update variable operation."),
      })
      .strict()
      .describe("The parameters supplied to the create or update variable operation."),
  })
  .strict();

const updateSchema = z
  .object({
    ...accountFields,
    variableName: variableNameField,
    body: z
      .object({
        name: z.string().optional().describe("Gets or sets the name of the variable."),
        properties: z
          .object({
            description: z.string().optional().describe("Gets or sets the description of the variable."),
            value: z.string().optional().describe("Gets or sets the value of the variable."),
          })
          .strict()
          .optional()
          .describe("The properties of the update variable operation."),
      })
      .strict()
      .describe("The parameters supplied to the update variable operation."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "" : typeof data === "string" ? data : JSON.stringify(data);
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
export function createMcpTools(client: AutomationVariableClient): readonly McpTool[] {
  return [
    {
      name: "variable_list_by_automation_account",
      description:
        "Retrieve a list of variables for an Azure Automation account. The response is pageable through nextLink.",
      method: "GET",
      path: VARIABLES_PATH,
      operationId: "Variable_ListByAutomationAccount",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<VariableListResult> =>
          client.listVariables({
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "variable_delete",
      description: "Delete the variable identified by name from an Azure Automation account.",
      method: "DELETE",
      path: VARIABLE_PATH,
      operationId: "Variable_Delete",
      inputSchema: variableSchema,
      handler: (input) =>
        run(variableSchema, input, async (parsed) => {
          await client.deleteVariable({
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            subscriptionId: parsed.subscriptionId,
            variableName: parsed.variableName,
          });
          return { deleted: parsed.variableName };
        }),
    },
    {
      name: "variable_get",
      description: "Retrieve the variable identified by variable name.",
      method: "GET",
      path: VARIABLE_PATH,
      operationId: "Variable_Get",
      inputSchema: variableSchema,
      handler: (input) =>
        run(variableSchema, input, async (parsed): Promise<Variable> =>
          client.getVariable({
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            subscriptionId: parsed.subscriptionId,
            variableName: parsed.variableName,
          })
        ),
    },
    {
      name: "variable_update",
      description: "Update the description or value of an existing variable.",
      method: "PATCH",
      path: VARIABLE_PATH,
      operationId: "Variable_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<Variable> =>
          client.updateVariable({
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            subscriptionId: parsed.subscriptionId,
            variableName: parsed.variableName,
            body: parsed.body,
          })
        ),
    },
    {
      name: "variable_create_or_update",
      description: "Create a variable, or replace it when a variable with the same name already exists.",
      method: "PUT",
      path: VARIABLE_PATH,
      operationId: "Variable_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<Variable> =>
          client.createOrUpdateVariable({
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            subscriptionId: parsed.subscriptionId,
            variableName: parsed.variableName,
            body: parsed.body,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AutomationVariableClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AutomationVariableClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AutomationVariableClient());

/** Response schema exported for consumers that validate MCP payloads. */
export const VARIABLE_RESPONSE_SCHEMA = variableResourceSchema;

/** List-response schema exported for consumers that validate MCP payloads. */
export const VARIABLE_LIST_RESPONSE_SCHEMA = variableListSchema;
