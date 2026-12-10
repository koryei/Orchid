/**
 * Semantic MCP server for the AWS Budgets API (2016-10-20).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  BudgetsClient,
  type CreateBudgetActionRequest,
  type CreateBudgetRequest,
  type CreateNotificationRequest,
  type CreateSubscriberRequest,
  type DeleteBudgetActionRequest,
  type DeleteBudgetRequest,
  type DeleteNotificationRequest,
  type DeleteSubscriberRequest,
  type DescribeBudgetActionHistoriesRequest,
  type DescribeBudgetActionRequest,
  type DescribeBudgetActionsForAccountRequest,
  type DescribeBudgetActionsForBudgetRequest,
  type DescribeBudgetNotificationsForAccountRequest,
  type DescribeBudgetPerformanceHistoryRequest,
  type DescribeBudgetRequest,
  type DescribeBudgetsRequest,
  type DescribeNotificationsForBudgetRequest,
  type DescribeSubscribersForNotificationRequest,
  type ExecuteBudgetActionRequest,
  type JsonObject,
  type UpdateBudgetActionRequest,
  type UpdateBudgetRequest,
  type UpdateNotificationRequest,
  type UpdateSubscriberRequest,
} from "./client";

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

const notificationTypeSchema = z
  .enum(["ACTUAL", "FORECASTED"])
  .describe("Whether the notification tracks actual or forecasted spend.");

const comparisonOperatorSchema = z
  .enum(["GREATER_THAN", "LESS_THAN", "EQUAL_TO"])
  .describe("Comparison operator applied to the threshold.");

const thresholdTypeSchema = z
  .enum(["PERCENTAGE", "ABSOLUTE_VALUE"])
  .describe("Whether the threshold is a percentage or an absolute value.");

const thresholdSchema = z
  .number()
  .min(0)
  .max(15000000000000)
  .describe("Notification threshold value.");

const notificationStateSchema = z.enum(["OK", "ALARM"]).describe("Alarm state of a notification.");

const subscriptionTypeSchema = z
  .enum(["SNS", "EMAIL"])
  .describe("Delivery channel of a subscriber.");

const subscriberAddressSchema = z
  .string()
  .min(1)
  .max(2147483647)
  .describe("SNS topic ARN or email address of the subscriber.");

const notificationSchema = z
  .object({
    NotificationType: notificationTypeSchema,
    ComparisonOperator: comparisonOperatorSchema,
    Threshold: thresholdSchema,
    ThresholdType: thresholdTypeSchema.optional(),
    NotificationState: notificationStateSchema.optional(),
  })
  .describe("Threshold notification attached to a budget.");

const subscriberSchema = z
  .object({
    SubscriptionType: subscriptionTypeSchema,
    Address: subscriberAddressSchema,
  })
  .describe("Subscriber of a budget notification.");

const spendSchema = z
  .object({
    Amount: z.string().min(1).describe("Numeric amount as a string, for example 50."),
    Unit: z.string().min(1).describe("Unit of the amount, for example USD or GB."),
  })
  .describe("Cost or usage amount with its unit.");

const timePeriodSchema = z
  .object({
    Start: z.string().datetime().optional().describe("Start of the period (ISO-8601)."),
    End: z.string().datetime().optional().describe("End of the period (ISO-8601)."),
  })
  .describe("Period of time covered by a budget.");

const timeUnitSchema = z
  .enum(["DAILY", "MONTHLY", "QUARTERLY", "ANNUALLY"])
  .describe("Reset cadence of the budget.");

const budgetTypeSchema = z
  .enum([
    "USAGE",
    "COST",
    "RI_UTILIZATION",
    "RI_COVERAGE",
    "SAVINGS_PLANS_UTILIZATION",
    "SAVINGS_PLANS_COVERAGE",
  ])
  .describe("What the budget tracks.");

const costTypesSchema = z
  .object({
    IncludeTax: z.boolean().optional(),
    IncludeSubscription: z.boolean().optional(),
    UseBlended: z.boolean().optional(),
    IncludeRefund: z.boolean().optional(),
    IncludeCredit: z.boolean().optional(),
    IncludeUpfront: z.boolean().optional(),
    IncludeRecurring: z.boolean().optional(),
    IncludeOtherSubscription: z.boolean().optional(),
    IncludeSupport: z.boolean().optional(),
    IncludeDiscount: z.boolean().optional(),
    UseAmortized: z.boolean().optional(),
  })
  .describe("Cost types included in a COST budget.");

const costFiltersSchema = z
  .record(z.array(z.string()))
  .describe("Cost filters applied to the budget, keyed by dimension name.");

const calculatedSpendSchema = z
  .object({
    ActualSpend: spendSchema,
    ForecastedSpend: spendSchema.optional(),
  })
  .describe("Actual and forecasted spend of a budget.");

const autoAdjustDataSchema = z
  .object({
    AutoAdjustType: z.enum(["HISTORICAL", "FORECAST"]),
    HistoricalOptions: z
      .object({
        BudgetAdjustmentPeriod: z.number().int().min(1).max(60),
        LookBackAvailablePeriods: z.number().int().min(1).max(60).optional(),
      })
      .optional(),
    LastAutoAdjustTime: z.string().datetime().optional(),
  })
  .describe("Parameters of an auto-adjusting budget.");

const budgetSchema = z
  .object({
    BudgetName: budgetNameSchema,
    TimeUnit: timeUnitSchema,
    BudgetType: budgetTypeSchema,
    BudgetLimit: spendSchema.optional(),
    PlannedBudgetLimits: z.record(spendSchema).optional(),
    CostFilters: costFiltersSchema.optional(),
    CostTypes: costTypesSchema.optional(),
    TimePeriod: timePeriodSchema.optional(),
    CalculatedSpend: calculatedSpendSchema.optional(),
    LastUpdatedTime: z.string().datetime().optional(),
    AutoAdjustData: autoAdjustDataSchema.optional(),
  })
  .describe("A budget tracked by AWS Budgets.");

const actionThresholdSchema = z
  .object({
    ActionThresholdValue: thresholdSchema,
    ActionThresholdType: thresholdTypeSchema,
  })
  .describe("Trigger threshold of a budget action.");

const definitionSchema = z
  .object({
    IamActionDefinition: z
      .object({
        PolicyArn: z.string().min(25).max(684),
        Roles: z.array(z.string()).min(1).max(100).optional(),
        Groups: z.array(z.string()).min(1).max(100).optional(),
        Users: z.array(z.string()).min(1).max(100).optional(),
      })
      .optional(),
    ScpActionDefinition: z
      .object({
        PolicyId: z.string().min(10).max(130),
        TargetIds: z.array(z.string()).min(1).max(100),
      })
      .optional(),
    SsmActionDefinition: z
      .object({
        ActionSubType: z.enum(["STOP_EC2_INSTANCES", "STOP_RDS_INSTANCES"]),
        Region: z.string().min(9).max(20),
        InstanceIds: z.array(z.string()).min(1).max(100),
      })
      .optional(),
  })
  .describe("Type-specific parameters of a budget action.");

const actionTypeSchema = z
  .enum(["APPLY_IAM_POLICY", "APPLY_SCP_POLICY", "RUN_SSM_DOCUMENTS"])
  .describe("Type of task carried out by the action.");

const approvalModelSchema = z
  .enum(["AUTOMATIC", "MANUAL"])
  .describe("Whether the action runs automatically or needs approval.");

const executionRoleArnSchema = z
  .string()
  .min(32)
  .max(618)
  .describe("IAM role ARN used for action execution and reversion.");

const executionTypeSchema = z
  .enum([
    "APPROVE_BUDGET_ACTION",
    "RETRY_BUDGET_ACTION",
    "REVERSE_BUDGET_ACTION",
    "RESET_BUDGET_ACTION",
  ])
  .describe("How the action is executed.");

const subscribersSchema = z
  .array(subscriberSchema)
  .min(1)
  .max(11)
  .describe("Subscribers attached to the action or notification.");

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

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: BudgetsClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: BudgetsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): BudgetsClient {
  if (sharedClient === null) {
    sharedClient = new BudgetsClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: BudgetsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

const TARGET_PREFIX = "/#X-Amz-Target=AWSBudgetServiceGateway.";

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateBudget",
    description: "Creates a budget and, if included, its notifications and subscribers.",
    method: "POST",
    path: `${TARGET_PREFIX}CreateBudget`,
    inputSchema: z.object({
      AccountId: accountIdSchema,
      Budget: budgetSchema,
      NotificationsWithSubscribers: z
        .array(
          z.object({
            Notification: notificationSchema,
            Subscribers: subscribersSchema,
          })
        )
        .max(10)
        .optional()
        .describe("Notifications and subscribers to create with the budget."),
    }),
    handler: (input, client) => client.createBudget(input as CreateBudgetRequest),
  }),
  defineTool({
    name: "CreateBudgetAction",
    description: "Creates a budget action that reacts when a budget threshold is reached.",
    method: "POST",
    path: `${TARGET_PREFIX}CreateBudgetAction`,
    inputSchema: z.object({
      AccountId: accountIdSchema,
      BudgetName: budgetNameSchema,
      NotificationType: notificationTypeSchema,
      ActionType: actionTypeSchema,
      ActionThreshold: actionThresholdSchema,
      Definition: definitionSchema,
      ExecutionRoleArn: executionRoleArnSchema,
      ApprovalModel: approvalModelSchema,
      Subscribers: subscribersSchema,
    }),
    handler: (input, client) => client.createBudgetAction(input as CreateBudgetActionRequest),
  }),
  defineTool({
    name: "CreateNotification",
    description: "Creates a notification for an existing budget.",
    method: "POST",
    path: `${TARGET_PREFIX}CreateNotification`,
    inputSchema: z.object({
      AccountId: accountIdSchema,
      BudgetName: budgetNameSchema,
      Notification: notificationSchema,
      Subscribers: subscribersSchema,
    }),
    handler: (input, client) => client.createNotification(input as CreateNotificationRequest),
  }),
  defineTool({
    name: "CreateSubscriber",
    description: "Creates a subscriber for an existing budget notification.",
    method: "POST",
    path: `${TARGET_PREFIX}CreateSubscriber`,
    inputSchema: z.object({
      AccountId: accountIdSchema,
      BudgetName: budgetNameSchema,
      Notification: notificationSchema,
      Subscriber: subscriberSchema,
    }),
    handler: (input, client) => client.createSubscriber(input as CreateSubscriberRequest),
  }),
  defineTool({
    name: "DeleteBudget",
    description: "Deletes a budget together with its notifications and subscribers.",
    method: "POST",
    path: `${TARGET_PREFIX}DeleteBudget`,
    inputSchema: z.object({
      AccountId: accountIdSchema,
      BudgetName: budgetNameSchema,
    }),
    handler: (input, client) => client.deleteBudget(input as DeleteBudgetRequest),
  }),
  defineTool({
    name: "DeleteBudgetAction",
    description: "Deletes a budget action.",
    method: "POST",
    path: `${TARGET_PREFIX}DeleteBudgetAction`,
    inputSchema: z.object({
      AccountId: accountIdSchema,
      BudgetName: budgetNameSchema,
      ActionId: actionIdSchema,
    }),
    handler: (input, client) => client.deleteBudgetAction(input as DeleteBudgetActionRequest),
  }),
  defineTool({
    name: "DeleteNotification",
    description: "Deletes a notification and the subscribers attached to it.",
    method: "POST",
    path: `${TARGET_PREFIX}DeleteNotification`,
    inputSchema: z.object({
      AccountId: accountIdSchema,
      BudgetName: budgetNameSchema,
      Notification: notificationSchema,
    }),
    handler: (input, client) => client.deleteNotification(input as DeleteNotificationRequest),
  }),
  defineTool({
    name: "DeleteSubscriber",
    description: "Deletes a subscriber, and the notification when it was the last subscriber.",
    method: "POST",
    path: `${TARGET_PREFIX}DeleteSubscriber`,
    inputSchema: z.object({
      AccountId: accountIdSchema,
      BudgetName: budgetNameSchema,
      Notification: notificationSchema,
      Subscriber: subscriberSchema,
    }),
    handler: (input, client) => client.deleteSubscriber(input as DeleteSubscriberRequest),
  }),
  defineTool({
    name: "DescribeBudget",
    description: "Describes a single budget.",
    method: "POST",
    path: `${TARGET_PREFIX}DescribeBudget`,
    inputSchema: z.object({
      AccountId: accountIdSchema,
      BudgetName: budgetNameSchema,
    }),
    handler: (input, client) => client.describeBudget(input as DescribeBudgetRequest),
  }),
  defineTool({
    name: "DescribeBudgetAction",
    description: "Describes one budget action in detail.",
    method: "POST",
    path: `${TARGET_PREFIX}DescribeBudgetAction`,
    inputSchema: z.object({
      AccountId: accountIdSchema,
      BudgetName: budgetNameSchema,
      ActionId: actionIdSchema,
    }),
    handler: (input, client) => client.describeBudgetAction(input as DescribeBudgetActionRequest),
  }),
  defineTool({
    name: "DescribeBudgetActionHistories",
    description: "Lists the historical records of a budget action.",
    method: "POST",
    path: `${TARGET_PREFIX}DescribeBudgetActionHistories`,
    inputSchema: z.object({
      AccountId: accountIdSchema,
      BudgetName: budgetNameSchema,
      ActionId: actionIdSchema,
      TimePeriod: timePeriodSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeBudgetActionHistories(input as DescribeBudgetActionHistoriesRequest),
  }),
  defineTool({
    name: "DescribeBudgetActionsForAccount",
    description: "Lists every budget action defined for an account.",
    method: "POST",
    path: `${TARGET_PREFIX}DescribeBudgetActionsForAccount`,
    inputSchema: z.object({
      AccountId: accountIdSchema,
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeBudgetActionsForAccount(input as DescribeBudgetActionsForAccountRequest),
  }),
  defineTool({
    name: "DescribeBudgetActionsForBudget",
    description: "Lists every budget action defined for one budget.",
    method: "POST",
    path: `${TARGET_PREFIX}DescribeBudgetActionsForBudget`,
    inputSchema: z.object({
      AccountId: accountIdSchema,
      BudgetName: budgetNameSchema,
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeBudgetActionsForBudget(input as DescribeBudgetActionsForBudgetRequest),
  }),
  defineTool({
    name: "DescribeBudgetNotificationsForAccount",
    description: "Lists budget names and their notifications for an account.",
    method: "POST",
    path: `${TARGET_PREFIX}DescribeBudgetNotificationsForAccount`,
    inputSchema: z.object({
      AccountId: accountIdSchema,
      MaxResults: z.number().int().min(1).max(50).optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeBudgetNotificationsForAccount(
        input as DescribeBudgetNotificationsForAccountRequest
      ),
  }),
  defineTool({
    name: "DescribeBudgetPerformanceHistory",
    description: "Describes the performance history of DAILY, MONTHLY and QUARTERLY budgets.",
    method: "POST",
    path: `${TARGET_PREFIX}DescribeBudgetPerformanceHistory`,
    inputSchema: z.object({
      AccountId: accountIdSchema,
      BudgetName: budgetNameSchema,
      TimePeriod: timePeriodSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeBudgetPerformanceHistory(
        input as DescribeBudgetPerformanceHistoryRequest
      ),
  }),
  defineTool({
    name: "DescribeBudgets",
    description: "Lists the budgets associated with an account.",
    method: "POST",
    path: `${TARGET_PREFIX}DescribeBudgets`,
    inputSchema: z.object({
      AccountId: accountIdSchema,
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.describeBudgets(input as DescribeBudgetsRequest),
  }),
  defineTool({
    name: "DescribeNotificationsForBudget",
    description: "Lists the notifications associated with a budget.",
    method: "POST",
    path: `${TARGET_PREFIX}DescribeNotificationsForBudget`,
    inputSchema: z.object({
      AccountId: accountIdSchema,
      BudgetName: budgetNameSchema,
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeNotificationsForBudget(input as DescribeNotificationsForBudgetRequest),
  }),
  defineTool({
    name: "DescribeSubscribersForNotification",
    description: "Lists the subscribers associated with a notification.",
    method: "POST",
    path: `${TARGET_PREFIX}DescribeSubscribersForNotification`,
    inputSchema: z.object({
      AccountId: accountIdSchema,
      BudgetName: budgetNameSchema,
      Notification: notificationSchema,
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeSubscribersForNotification(
        input as DescribeSubscribersForNotificationRequest
      ),
  }),
  defineTool({
    name: "ExecuteBudgetAction",
    description: "Executes a budget action.",
    method: "POST",
    path: `${TARGET_PREFIX}ExecuteBudgetAction`,
    inputSchema: z.object({
      AccountId: accountIdSchema,
      BudgetName: budgetNameSchema,
      ActionId: actionIdSchema,
      ExecutionType: executionTypeSchema,
    }),
    handler: (input, client) => client.executeBudgetAction(input as ExecuteBudgetActionRequest),
  }),
  defineTool({
    name: "UpdateBudget",
    description: "Updates a budget, replacing it with the supplied definition.",
    method: "POST",
    path: `${TARGET_PREFIX}UpdateBudget`,
    inputSchema: z.object({
      AccountId: accountIdSchema,
      NewBudget: budgetSchema,
    }),
    handler: (input, client) => client.updateBudget(input as UpdateBudgetRequest),
  }),
  defineTool({
    name: "UpdateBudgetAction",
    description: "Updates a budget action.",
    method: "POST",
    path: `${TARGET_PREFIX}UpdateBudgetAction`,
    inputSchema: z.object({
      AccountId: accountIdSchema,
      BudgetName: budgetNameSchema,
      ActionId: actionIdSchema,
      NotificationType: notificationTypeSchema.optional(),
      ActionThreshold: actionThresholdSchema.optional(),
      Definition: definitionSchema.optional(),
      ExecutionRoleArn: executionRoleArnSchema.optional(),
      ApprovalModel: approvalModelSchema.optional(),
      Subscribers: subscribersSchema.optional(),
    }),
    handler: (input, client) => client.updateBudgetAction(input as UpdateBudgetActionRequest),
  }),
  defineTool({
    name: "UpdateNotification",
    description: "Updates a budget notification.",
    method: "POST",
    path: `${TARGET_PREFIX}UpdateNotification`,
    inputSchema: z.object({
      AccountId: accountIdSchema,
      BudgetName: budgetNameSchema,
      OldNotification: notificationSchema,
      NewNotification: notificationSchema,
    }),
    handler: (input, client) => client.updateNotification(input as UpdateNotificationRequest),
  }),
  defineTool({
    name: "UpdateSubscriber",
    description: "Updates a subscriber of a budget notification.",
    method: "POST",
    path: `${TARGET_PREFIX}UpdateSubscriber`,
    inputSchema: z.object({
      AccountId: accountIdSchema,
      BudgetName: budgetNameSchema,
      Notification: notificationSchema,
      OldSubscriber: subscriberSchema,
      NewSubscriber: subscriberSchema,
    }),
    handler: (input, client) => client.updateSubscriber(input as UpdateSubscriberRequest),
  }),
];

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
