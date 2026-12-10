import { z } from "zod";
import {
  CostManagementClient,
  type ClientOptions,
  type ReportConfig,
  type ReportConfigDefinition,
  type ReportConfigFilter,
} from "./client.js";

const subscriptionId = z.string().min(1).describe("Azure Subscription ID.");
const billingAccountId = z.string().min(1).describe("BillingAccount ID.");
const resourceGroupName = z.string().min(1).describe("Azure Resource Group Name.");
const reportConfigName = z.string().min(1).describe("Report Config Name.");

const filterParam = z
  .string()
  .min(1)
  .optional()
  .describe(
    "May be used to filter dimensions by properties/category, properties/usageStart, properties/usageEnd. Supported operators are 'eq', 'lt', 'gt', 'le', 'ge'."
  );
const expandParam = z
  .string()
  .min(1)
  .optional()
  .describe(
    "May be used to expand the properties/data within a dimension category. By default, data is not included when listing dimensions."
  );
const skipTokenParam = z
  .string()
  .min(1)
  .optional()
  .describe(
    "Skiptoken is only used if a previous operation returned a partial result. If a previous response contains a nextLink element, the value of the nextLink element will include a skiptoken parameter that specifies a starting point to use for subsequent calls."
  );
const topParam = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("May be used to limit the number of results to the most recent N dimension data.");

const columnTypeSchema = z.enum(["Tag", "Dimension"]).describe("The type of the column in the report.");

const comparisonExpressionSchema = z
  .object({
    name: z.string().describe("The name of the column to use in comparison."),
    operator: z.enum(["In"]).describe("The operator to use for comparison."),
    values: z.array(z.string()).min(1).describe("Array of values to use for comparison."),
  })
  .strict();

const aggregationSchema = z
  .object({
    function: z.enum(["Sum"]).describe("The name of the aggregation function to use."),
    name: z.string().describe("The name of the column to aggregate."),
  })
  .strict();

const datasetConfigurationSchema = z
  .object({
    columns: z.array(z.string()).optional().describe("Array of column names to be included in the report."),
  })
  .strict();

const groupingSchema = z
  .object({
    columnType: columnTypeSchema,
    name: z.string().describe("The name of the column to group."),
  })
  .strict();

const filterSchema: z.ZodType<ReportConfigFilter> = z.lazy(() =>
  z
    .object({
      and: z.array(filterSchema).min(2).optional().describe('The logical "AND" expression. Must have at least 2 items.'),
      dimension: comparisonExpressionSchema.optional(),
      not: filterSchema.optional(),
      or: z.array(filterSchema).min(2).optional().describe('The logical "OR" expression. Must have at least 2 items.'),
      tag: comparisonExpressionSchema.optional(),
    })
    .strict()
);

const datasetSchema = z
  .object({
    aggregation: z
      .record(aggregationSchema)
      .optional()
      .describe("Dictionary of aggregation expression to use in the report, keyed by column alias."),
    configuration: datasetConfigurationSchema.optional(),
    filter: filterSchema.optional(),
    granularity: z.enum(["Daily"]).optional().describe("The granularity of rows in the report."),
    grouping: z.array(groupingSchema).max(2).optional().describe("Array of group by expressions for the report."),
  })
  .strict();

const timePeriodSchema = z
  .object({
    from: z.string().describe("The start date to pull data from."),
    to: z.string().describe("The end date to pull data to."),
  })
  .strict();

const definitionSchema: z.ZodType<ReportConfigDefinition> = z
  .object({
    dataset: datasetSchema.optional(),
    timePeriod: timePeriodSchema.optional(),
    timeframe: z
      .enum(["WeekToDate", "MonthToDate", "YearToDate", "Custom"])
      .describe("The time frame for pulling data for the report."),
    type: z.enum(["Usage"]).describe("The type of the report."),
  })
  .strict();

const deliveryDestinationSchema = z
  .object({
    container: z.string().describe("The name of the container where reports will be uploaded."),
    resourceId: z.string().describe("The resource id of the storage account where reports will be delivered."),
    rootFolderPath: z.string().optional().describe("The name of the directory where reports will be uploaded."),
  })
  .strict();

const deliveryInfoSchema = z.object({ destination: deliveryDestinationSchema }).strict();

const recurrencePeriodSchema = z
  .object({
    from: z.string().describe("The start date of recurrence."),
    to: z.string().optional().describe("The end date of recurrence."),
  })
  .strict();

const scheduleSchema = z
  .object({
    recurrence: z.enum(["Daily", "Weekly", "Monthly", "Annually"]).describe("The schedule recurrence."),
    recurrencePeriod: recurrencePeriodSchema,
    status: z.enum(["Active", "Inactive"]).optional().describe("The status of the schedule."),
  })
  .strict();

const reportConfigPropertiesSchema = z
  .object({
    definition: definitionSchema,
    deliveryInfo: deliveryInfoSchema,
    format: z.enum(["Csv"]).optional().describe("The format of the report being delivered."),
    schedule: scheduleSchema.optional(),
  })
  .strict();

const reportConfigSchema: z.ZodType<ReportConfig> = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    properties: reportConfigPropertiesSchema.optional(),
  })
  .strict();

export const OperationsListInput = z.object({}).strict();
export const QueryBillingAccountInput = z.object({ billingAccountId, body: definitionSchema }).strict();
export const BillingAccountDimensionsListInput = z
  .object({
    billingAccountId,
    filter: filterParam,
    expand: expandParam,
    skipToken: skipTokenParam,
    top: topParam,
  })
  .strict();
export const QuerySubscriptionInput = z.object({ subscriptionId, body: definitionSchema }).strict();
export const SubscriptionDimensionsListInput = z
  .object({
    subscriptionId,
    filter: filterParam,
    expand: expandParam,
    skipToken: skipTokenParam,
    top: topParam,
  })
  .strict();
export const ReportConfigListInput = z.object({ subscriptionId }).strict();
export const ReportConfigGetInput = z.object({ subscriptionId, reportConfigName }).strict();
export const ReportConfigDeleteInput = z.object({ subscriptionId, reportConfigName }).strict();
export const ReportConfigCreateOrUpdateInput = z
  .object({ subscriptionId, reportConfigName, body: reportConfigSchema })
  .strict();
export const ResourceGroupDimensionsListInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    filter: filterParam,
    expand: expandParam,
    skipToken: skipTokenParam,
    top: topParam,
  })
  .strict();
export const ReportConfigListByResourceGroupNameInput = z.object({ subscriptionId, resourceGroupName }).strict();
export const ReportConfigGetByResourceGroupNameInput = z
  .object({ subscriptionId, resourceGroupName, reportConfigName })
  .strict();
export const ReportConfigDeleteByResourceGroupNameInput = z
  .object({ subscriptionId, resourceGroupName, reportConfigName })
  .strict();
export const ReportConfigCreateOrUpdateByResourceGroupNameInput = z
  .object({ subscriptionId, resourceGroupName, reportConfigName, body: reportConfigSchema })
  .strict();
export const QueryResourceGroupInput = z.object({ subscriptionId, resourceGroupName, body: definitionSchema }).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new CostManagementClient(options);
  return [
    {
      name: "costmanagement_query_billing_account",
      description: "Lists the usage data for billing account.",
      method: "POST",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/Query",
      operationId: "QueryBillingAccount",
      inputSchema: QueryBillingAccountInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = QueryBillingAccountInput.parse(input);
        return client.queryBillingAccount(parsed);
      },
    },
    {
      name: "costmanagement_billing_account_dimensions_list",
      description: "Lists the dimensions by billingAccount Id.",
      method: "GET",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.CostManagement/dimensions",
      operationId: "BillingAccountDimensions_List",
      inputSchema: BillingAccountDimensionsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = BillingAccountDimensionsListInput.parse(input);
        return client.listBillingAccountDimensions(parsed);
      },
    },
    {
      name: "costmanagement_operations_list",
      description: "Lists all of the available cost management REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.CostManagement/operations",
      operationId: "Operations_List",
      inputSchema: OperationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        OperationsListInput.parse(input);
        return client.listOperations();
      },
    },
    {
      name: "costmanagement_query_subscription",
      description: "Lists the usage data for subscriptionId.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/Query",
      operationId: "QuerySubscription",
      inputSchema: QuerySubscriptionInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = QuerySubscriptionInput.parse(input);
        return client.querySubscription(parsed);
      },
    },
    {
      name: "costmanagement_subscription_dimensions_list",
      description: "Lists the dimensions by subscription Id.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/dimensions",
      operationId: "SubscriptionDimensions_List",
      inputSchema: SubscriptionDimensionsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SubscriptionDimensionsListInput.parse(input);
        return client.listSubscriptionDimensions(parsed);
      },
    },
    {
      name: "costmanagement_report_config_list",
      description: "Lists all report configs for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/reportconfigs",
      operationId: "ReportConfig_List",
      inputSchema: ReportConfigListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ReportConfigListInput.parse(input);
        return client.listReportConfigs(parsed);
      },
    },
    {
      name: "costmanagement_report_config_delete",
      description: "The operation to delete a report config.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}",
      operationId: "ReportConfig_Delete",
      inputSchema: ReportConfigDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ReportConfigDeleteInput.parse(input);
        await client.deleteReportConfig(parsed);
        return { deleted: true };
      },
    },
    {
      name: "costmanagement_report_config_get",
      description: "Gets the report config for a subscription by report config name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}",
      operationId: "ReportConfig_Get",
      inputSchema: ReportConfigGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ReportConfigGetInput.parse(input);
        return client.getReportConfig(parsed);
      },
    },
    {
      name: "costmanagement_report_config_create_or_update",
      description:
        "The operation to create or update a report config. Update operation requires latest eTag to be set in the request.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}",
      operationId: "ReportConfig_CreateOrUpdate",
      inputSchema: ReportConfigCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ReportConfigCreateOrUpdateInput.parse(input);
        return client.createOrUpdateReportConfig(parsed);
      },
    },
    {
      name: "costmanagement_resource_group_dimensions_list",
      description: "Lists the dimensions by resource group Id.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/dimensions",
      operationId: "ResourceGroupDimensions_List",
      inputSchema: ResourceGroupDimensionsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ResourceGroupDimensionsListInput.parse(input);
        return client.listResourceGroupDimensions(parsed);
      },
    },
    {
      name: "costmanagement_report_config_list_by_resource_group",
      description: "Lists all report configs for a resource group under a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/reportconfigs",
      operationId: "ReportConfig_ListByResourceGroupName",
      inputSchema: ReportConfigListByResourceGroupNameInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ReportConfigListByResourceGroupNameInput.parse(input);
        return client.listReportConfigsByResourceGroup(parsed);
      },
    },
    {
      name: "costmanagement_report_config_delete_by_resource_group",
      description: "The operation to delete a report config in a resource group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}",
      operationId: "ReportConfig_DeleteByResourceGroupName",
      inputSchema: ReportConfigDeleteByResourceGroupNameInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ReportConfigDeleteByResourceGroupNameInput.parse(input);
        await client.deleteReportConfigByResourceGroup(parsed);
        return { deleted: true };
      },
    },
    {
      name: "costmanagement_report_config_get_by_resource_group",
      description: "Gets the report config for a resource group under a subscription by report config name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}",
      operationId: "ReportConfig_GetByResourceGroupName",
      inputSchema: ReportConfigGetByResourceGroupNameInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ReportConfigGetByResourceGroupNameInput.parse(input);
        return client.getReportConfigByResourceGroup(parsed);
      },
    },
    {
      name: "costmanagement_report_config_create_or_update_by_resource_group",
      description: "The operation to create or update a report config for a resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CostManagement/reportconfigs/{reportConfigName}",
      operationId: "ReportConfig_CreateOrUpdateByResourceGroupName",
      inputSchema: ReportConfigCreateOrUpdateByResourceGroupNameInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ReportConfigCreateOrUpdateByResourceGroupNameInput.parse(input);
        return client.createOrUpdateReportConfigByResourceGroup(parsed);
      },
    },
    {
      name: "costmanagement_query_resource_group",
      description: "Lists the usage data for subscriptionId and resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.CostManagement/Query",
      operationId: "QueryResourceGroup",
      inputSchema: QueryResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = QueryResourceGroupInput.parse(input);
        return client.queryResourceGroup(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
