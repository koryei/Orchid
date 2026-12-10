import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Budget,
  type BudgetsListResult,
  type ClientOptions,
  type OperationListResult,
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

/** Semantic MCP server exposing every operation of the Consumption API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-consumption-2017-12-30-preview-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.Consumption/operations";
const BUDGETS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets";
const BUDGET_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{name}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request, e.g. 2017-12-30-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Azure Subscription ID that scopes the Consumption resource");

const budgetNameSchema = z.string().min(1).describe("Budget name");

const notificationSchema = z
  .object({
    enabled: z.boolean().describe("The notification is enabled or not"),
    operator: z
      .enum(["EqualTo", "GreaterThan", "GreaterThanOrEqualTo"])
      .describe("The comparison operator"),
    threshold: z
      .number()
      .describe("Threshold value associated with a notification, as a percentage between 0 and 1000"),
    contactEmails: z.array(z.string()).min(1).max(50).describe("Email addresses to notify"),
    contactRoles: z.array(z.string()).optional().describe("Contact roles to notify"),
  })
  .strict();

const budgetTimePeriodSchema = z
  .object({
    startDate: z.string().describe("The start date for the budget"),
    endDate: z.string().optional().describe("The end date for the budget"),
  })
  .strict();

const budgetPropertiesSchema = z
  .object({
    category: z.enum(["Cost"]).describe("The category of the budget"),
    amount: z.number().describe("The total amount of cost to track with the budget"),
    timeGrain: z.enum(["Monthly", "Quarterly", "Annually"]).describe("The time covered by a budget"),
    timePeriod: budgetTimePeriodSchema,
    currentSpend: z
      .object({
        amount: z.number().optional().describe("The tracked cost amount"),
        unit: z.string().optional().describe("The unit of measure for the budget amount"),
      })
      .strict()
      .optional(),
    notifications: z
      .record(notificationSchema)
      .optional()
      .describe("Dictionary of notifications associated with the budget (max 5)"),
  })
  .strict();

const budgetSchema = z
  .object({
    id: z.string().optional().describe("Resource Id"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    eTag: z.string().optional().describe("eTag of the resource for concurrent update handling"),
    properties: budgetPropertiesSchema.optional(),
  })
  .strict();

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const budgetsListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const budgetSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    name: budgetNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const budgetCreateOrUpdateInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    name: budgetNameSchema,
    apiVersion: apiVersionSchema,
    body: budgetSchema.describe("Parameters supplied to the Create Budget operation"),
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
      name: "operations_list",
      description: `Lists all of the available consumption REST API operations from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "budgets_list",
      description: `Lists all budgets for a subscription from GET ${BUDGETS_PATH}.`,
      method: "GET",
      path: BUDGETS_PATH,
      operationId: "Budgets_List",
      inputSchema: budgetsListSchema,
      handler: (input) =>
        run(budgetsListSchema, input, async (parsed): Promise<BudgetsListResult> =>
          client.budgetsList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "budgets_get",
      description: `Gets the budget for a subscription by budget name from GET ${BUDGET_PATH}.`,
      method: "GET",
      path: BUDGET_PATH,
      operationId: "Budgets_Get",
      inputSchema: budgetSchemaInput,
      handler: (input) =>
        run(budgetSchemaInput, input, async (parsed): Promise<Budget> =>
          client.budgetsGet({
            subscriptionId: parsed.subscriptionId,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "budgets_create_or_update",
      description:
        `Creates or updates a budget from PUT ${BUDGET_PATH}. Update requires the latest eTag ` +
        "in the request; create does not.",
      method: "PUT",
      path: BUDGET_PATH,
      operationId: "Budgets_CreateOrUpdate",
      inputSchema: budgetCreateOrUpdateInput,
      handler: (input) =>
        run(budgetCreateOrUpdateInput, input, async (parsed): Promise<Budget> =>
          client.budgetsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "budgets_delete",
      description: `Deletes a budget from DELETE ${BUDGET_PATH}.`,
      method: "DELETE",
      path: BUDGET_PATH,
      operationId: "Budgets_Delete",
      inputSchema: budgetSchemaInput,
      handler: (input) =>
        run(budgetSchemaInput, input, async (parsed): Promise<void> =>
          client.budgetsDelete({
            subscriptionId: parsed.subscriptionId,
            name: parsed.name,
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

export type { ClientOptions };
