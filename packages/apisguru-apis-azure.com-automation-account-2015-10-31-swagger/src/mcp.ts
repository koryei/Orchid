import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AutomationAccount,
  type AutomationAccountCreateOrUpdateParameters,
  type AutomationAccountListResult,
  type AutomationAccountUpdateParameters,
  type ClientOptions,
  type KeyListResult,
  type OperationListResult,
  type StatisticsListResult,
  type UsageListResult,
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

/** Semantic MCP server exposing every operation of the Automation Account API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-account-2015-10-31-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client subscription when omitted");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of an Azure Resource group");
const automationAccountName = z.string().min(1).describe("The name of the automation account");

const operationsSchema = z.object({}).strict();

const listAccountsSchema = z.object({ subscriptionId }).strict();

const listAccountsByResourceGroupSchema = z.object({ resourceGroupName, subscriptionId }).strict();

const accountPathSchema = z.object({ resourceGroupName, automationAccountName, subscriptionId }).strict();

const skuSchema = z
  .object({
    name: z.enum(["Free", "Basic"]).describe("Gets or sets the SKU name of the account"),
    capacity: z.number().int().optional().describe("Gets or sets the SKU capacity"),
    family: z.string().optional().describe("Gets or sets the SKU family"),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    resourceGroupName,
    automationAccountName,
    subscriptionId,
    location: z.string().optional().describe("Gets or sets the location of the resource"),
    name: z.string().optional().describe("Gets or sets name of the resource"),
    tags: z.record(z.string()).optional().describe("Gets or sets the tags attached to the resource"),
    properties: z.object({ sku: skuSchema.optional() }).strict().optional(),
  })
  .strict();

const updateSchema = z
  .object({
    resourceGroupName,
    automationAccountName,
    subscriptionId,
    location: z.string().optional().describe("Gets or sets the location of the resource"),
    name: z.string().optional().describe("Gets or sets the name of the resource"),
    tags: z.record(z.string()).optional().describe("Gets or sets the tags attached to the resource"),
    properties: z.object({ sku: skuSchema.optional() }).strict().optional(),
  })
  .strict();

const statisticsSchema = z
  .object({
    resourceGroupName,
    automationAccountName,
    subscriptionId,
    filter: z.string().optional().describe("The OData filter to apply on the operation"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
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
      name: "operations_list",
      description: "Lists all of the available Automation REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.Automation/operations",
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "automation_account_list",
      description: "Retrieve a list of automation accounts within a given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Automation/automationAccounts",
      operationId: "AutomationAccount_List",
      inputSchema: listAccountsSchema,
      handler: (input) =>
        run(listAccountsSchema, input, async (parsed): Promise<AutomationAccountListResult> =>
          client.listAutomationAccounts(parsed.subscriptionId)
        ),
    },
    {
      name: "automation_account_list_by_resource_group",
      description: "Retrieve a list of automation accounts within a given resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts",
      operationId: "AutomationAccount_ListByResourceGroup",
      inputSchema: listAccountsByResourceGroupSchema,
      handler: (input) =>
        run(listAccountsByResourceGroupSchema, input, async (parsed): Promise<AutomationAccountListResult> =>
          client.listAutomationAccountsByResourceGroup(parsed.resourceGroupName, parsed.subscriptionId)
        ),
    },
    {
      name: "automation_account_delete",
      description: "Delete an automation account.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}",
      operationId: "AutomationAccount_Delete",
      inputSchema: accountPathSchema,
      handler: (input) =>
        run(accountPathSchema, input, async (parsed): Promise<{ deleted: true }> => {
          await client.deleteAutomationAccount(
            parsed.resourceGroupName,
            parsed.automationAccountName,
            parsed.subscriptionId
          );
          return { deleted: true };
        }),
    },
    {
      name: "automation_account_get",
      description: "Get information about an Automation Account.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}",
      operationId: "AutomationAccount_Get",
      inputSchema: accountPathSchema,
      handler: (input) =>
        run(accountPathSchema, input, async (parsed): Promise<AutomationAccount> =>
          client.getAutomationAccount(parsed.resourceGroupName, parsed.automationAccountName, parsed.subscriptionId)
        ),
    },
    {
      name: "automation_account_update",
      description: "Update an automation account.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}",
      operationId: "AutomationAccount_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<AutomationAccount> => {
          const body: AutomationAccountUpdateParameters = {
            location: parsed.location,
            name: parsed.name,
            tags: parsed.tags,
            properties: parsed.properties,
          };
          return client.updateAutomationAccount(
            parsed.resourceGroupName,
            parsed.automationAccountName,
            body,
            parsed.subscriptionId
          );
        }),
    },
    {
      name: "automation_account_create_or_update",
      description: "Create or update automation account.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}",
      operationId: "AutomationAccount_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<AutomationAccount> => {
          const body: AutomationAccountCreateOrUpdateParameters = {
            location: parsed.location,
            name: parsed.name,
            tags: parsed.tags,
            properties: parsed.properties,
          };
          return client.createOrUpdateAutomationAccount(
            parsed.resourceGroupName,
            parsed.automationAccountName,
            body,
            parsed.subscriptionId
          );
        }),
    },
    {
      name: "keys_list_by_automation_account",
      description: "Retrieve the automation keys for an account.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/listKeys",
      operationId: "Keys_ListByAutomationAccount",
      inputSchema: accountPathSchema,
      handler: (input) =>
        run(accountPathSchema, input, async (parsed): Promise<KeyListResult> =>
          client.listKeysByAutomationAccount(
            parsed.resourceGroupName,
            parsed.automationAccountName,
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "statistics_list_by_automation_account",
      description: "Retrieve the statistics for the account.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/statistics",
      operationId: "Statistics_ListByAutomationAccount",
      inputSchema: statisticsSchema,
      handler: (input) =>
        run(statisticsSchema, input, async (parsed): Promise<StatisticsListResult> =>
          client.listStatisticsByAutomationAccount(
            parsed.resourceGroupName,
            parsed.automationAccountName,
            { filter: parsed.filter, subscriptionId: parsed.subscriptionId }
          )
        ),
    },
    {
      name: "usages_list_by_automation_account",
      description: "Retrieve the usage for the account id.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/usages",
      operationId: "Usages_ListByAutomationAccount",
      inputSchema: accountPathSchema,
      handler: (input) =>
        run(accountPathSchema, input, async (parsed): Promise<UsageListResult> =>
          client.listUsagesByAutomationAccount(
            parsed.resourceGroupName,
            parsed.automationAccountName,
            parsed.subscriptionId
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
