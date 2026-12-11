/**
 * Semantic MCP server for the AWS Budgets API (2016-10-20).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * The tool surface is generated from one operation table, so a new operation
 * is one row and the schemas stay real without being typed out by hand.
 */
import { z } from "zod";
import { OPERATION_IDS, BudgetsClient, type JsonObject, type OperationId } from "./client";

const TARGET_PREFIX = "/#X-Amz-Target=AWSBudgetServiceGateway.";

const accountIdSchema = z
  .string()
  .regex(/^\d{12}$/)
  .describe("12 digit AWS account ID that owns the budget.");

const budgetNameSchema = z
  .string()
  .min(1)
  .max(100)
  .refine((value) => !value.includes(":") && !value.includes("\\") && !value.includes("/action/"), {
    message: 'Budget names cannot contain ":" or "\\" or the "/action/" substring.',
  })
  .describe("Budget name, unique within the account.");

const actionIdSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}$/)
  .describe("System generated UUID of the budget action.");

const nextTokenSchema = z
  .string()
  .max(2147483647)
  .describe("Opaque pagination token from a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of entries in a paginated response, between 1 and 100.");

const timePeriodSchema = z
  .object({
    Start: z.string().datetime().optional().describe("Start of the period (ISO-8601)."),
    End: z.string().datetime().optional().describe("End of the period (ISO-8601)."),
  })
  .describe("Period of time covered by a budget.");

const notificationTypeSchema = z
  .enum(["ACTUAL", "FORECASTED"])
  .describe("Whether the notification tracks actual or forecasted spend.");

const comparisonOperatorSchema = z
  .enum(["GREATER_THAN", "LESS_THAN", "EQUAL_TO"])
  .describe("Comparison operator applied to the threshold.");

const thresholdTypeSchema = z
  .enum(["PERCENTAGE", "ABSOLUTE_VALUE"])
  .describe("Whether the threshold is a percentage or an absolute value.");

const notificationStateSchema = z.enum(["OK", "ALARM"]).describe("Alarm state of a notification.");

const notificationSchema = z
  .object({
    NotificationType: notificationTypeSchema,
    ComparisonOperator: comparisonOperatorSchema,
    Threshold: z.number().min(0).max(15000000000000).describe("Notification threshold value."),
    ThresholdType: thresholdTypeSchema.optional(),
    NotificationState: notificationStateSchema.optional(),
  })
  .describe("Threshold notification attached to a budget.");

const subscriberSchema = z
  .object({
    SubscriptionType: z.enum(["SNS", "EMAIL"]).describe("Delivery channel of a subscriber."),
    Address: z
      .string()
      .min(1)
      .max(2147483647)
      .describe("SNS topic ARN or email address of the subscriber."),
  })
  .describe("Subscriber of a budget notification.");

const spendSchema = z
  .object({
    Amount: z.string().min(1).describe("Numeric amount as a string, for example 50."),
    Unit: z.string().min(1).describe("Unit of the amount, for example USD or GB."),
  })
  .describe("Cost or usage amount with its unit.");

const budgetSchema = z
  .object({
    BudgetName: budgetNameSchema,
    TimeUnit: z.enum(["DAILY", "MONTHLY", "QUARTERLY", "ANNUALLY"]).describe("Reset cadence."),
    BudgetType: z
      .enum([
        "USAGE",
        "COST",
        "RI_UTILIZATION",
        "RI_COVERAGE",
        "SAVINGS_PLANS_UTILIZATION",
        "SAVINGS_PLANS_COVERAGE",
      ])
      .describe("What the budget tracks."),
    BudgetLimit: spendSchema.optional(),
    TimePeriod: timePeriodSchema.optional(),
  })
  .describe("A budget tracked by AWS Budgets.");

const executionTypeSchema = z
  .enum([
    "APPROVE_BUDGET_ACTION",
    "RETRY_BUDGET_ACTION",
    "REVERSE_BUDGET_ACTION",
    "RESET_BUDGET_ACTION",
  ])
  .describe("How the action is executed.");

const FIELD_SCHEMAS: Record<string, z.ZodTypeAny> = {
  AccountId: accountIdSchema,
  BudgetName: budgetNameSchema,
  ActionId: actionIdSchema,
  MaxResults: maxResultsSchema,
  NextToken: nextTokenSchema,
  TimePeriod: timePeriodSchema,
  Notification: notificationSchema,
  Subscriber: subscriberSchema,
  Subscribers: z.array(subscriberSchema).min(1).max(11).describe("Subscribers to notify."),
  Budget: budgetSchema,
  NewBudget: budgetSchema,
  ExecutionType: executionTypeSchema,
  NotificationType: notificationTypeSchema,
  OldNotification: notificationSchema,
  NewNotification: notificationSchema,
  OldSubscriber: subscriberSchema,
  NewSubscriber: subscriberSchema,
};

/** Operations that do not take a `BudgetName` parameter. */
const WITHOUT_BUDGET_NAME: ReadonlySet<string> = new Set([
  "CreateBudget",
  "DescribeBudgets",
  "DescribeBudgetActionsForAccount",
  "DescribeBudgetNotificationsForAccount",
  "UpdateBudget",
]);

/** Operations that take an `ActionId` parameter. */
const WITH_ACTION_ID: ReadonlySet<string> = new Set([
  "DeleteBudgetAction",
  "DescribeBudgetAction",
  "DescribeBudgetActionHistories",
  "ExecuteBudgetAction",
  "UpdateBudgetAction",
]);

/** Operations that accept `MaxResults` / `NextToken` as query parameters. */
export const PAGINATED_OPERATIONS: ReadonlySet<string> = new Set([
  "DescribeBudgetActionHistories",
  "DescribeBudgetActionsForAccount",
  "DescribeBudgetActionsForBudget",
  "DescribeBudgetNotificationsForAccount",
  "DescribeBudgetPerformanceHistory",
  "DescribeBudgets",
  "DescribeNotificationsForBudget",
  "DescribeSubscribersForNotification",
]);

/** Extra body fields required by a given operation. */
const REQUIRED_EXTRA: Partial<Record<OperationId, readonly string[]>> = {
  CreateBudget: ["Budget"],
  UpdateBudget: ["NewBudget"],
  CreateNotification: ["Notification"],
  DeleteNotification: ["Notification"],
  CreateSubscriber: ["Notification", "Subscriber"],
  DeleteSubscriber: ["Notification", "Subscriber"],
  DescribeSubscribersForNotification: ["Notification"],
  ExecuteBudgetAction: ["ExecutionType"],
  UpdateNotification: ["OldNotification", "NewNotification"],
  UpdateSubscriber: ["Notification", "OldSubscriber", "NewSubscriber"],
};

/** Extra body fields accepted but not required by a given operation. */
const OPTIONAL_EXTRA: Partial<Record<OperationId, readonly string[]>> = {
  CreateBudgetAction: ["NotificationType"],
  UpdateBudgetAction: ["NotificationType"],
  DescribeBudgetActionHistories: ["TimePeriod"],
  DescribeBudgetPerformanceHistory: ["TimePeriod"],
};

function inputSchemaFor(operationId: OperationId): z.ZodTypeAny {
  const shape: z.ZodRawShape = { AccountId: accountIdSchema };
  if (!WITHOUT_BUDGET_NAME.has(operationId)) shape.BudgetName = budgetNameSchema;
  if (WITH_ACTION_ID.has(operationId)) shape.ActionId = actionIdSchema;
  if (PAGINATED_OPERATIONS.has(operationId)) {
    shape.MaxResults = maxResultsSchema.optional();
    shape.NextToken = nextTokenSchema.optional();
  }
  for (const field of OPTIONAL_EXTRA[operationId] ?? []) {
    const schema = FIELD_SCHEMAS[field];
    if (schema !== undefined) shape[field] = schema.optional();
  }
  for (const field of REQUIRED_EXTRA[operationId] ?? []) {
    const schema = FIELD_SCHEMAS[field];
    if (schema !== undefined) shape[field] = schema;
  }
  return z
    .object(shape)
    .strip()
    .describe(`Request body of the ${operationId} operation of the AWS Budgets API.`);
}

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Copies the caller body while dropping prototype-polluting keys. */
function cleanBody(input: unknown): JsonObject {
  const out: JsonObject = {};
  if (input === null || typeof input !== "object") return out;
  for (const [key, value] of Object.entries(input)) {
    if (!FORBIDDEN_KEYS.has(key)) out[key] = value;
  }
  return out;
}

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: BudgetsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: BudgetsClient) => Promise<unknown>;
}

let sharedClient: BudgetsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): BudgetsClient {
  if (sharedClient === null) {
    sharedClient = new BudgetsClient();
  }
  return sharedClient;
}

function defineTool(operationId: OperationId): McpTool {
  const method = "POST";
  const path = `${TARGET_PREFIX}${operationId}`;
  const inputSchema = inputSchemaFor(operationId);
  return {
    name: operationId,
    description: `Calls the ${operationId} operation of the AWS Budgets API (${method} ${path}).`,
    method,
    path,
    inputSchema,
    handler: (input: unknown, client?: BudgetsClient): Promise<unknown> => {
      inputSchema.parse(input);
      const active = client ?? getSharedClient();
      return active.send(operationId, cleanBody(input));
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATION_IDS.map((operationId) => defineTool(operationId));

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: BudgetsClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
