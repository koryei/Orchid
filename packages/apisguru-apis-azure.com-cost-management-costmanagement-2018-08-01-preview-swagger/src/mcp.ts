import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Cost Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cost-management-costmanagement-2018-08-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

/** Convert an OpenAPI `operationId` such as `Alerts_ListByDepartment` to a tool name. */
function toToolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

// ------------------------------------------------------------ Zod schemas

const listFields = {
  filter: z
    .string()
    .optional()
    .describe("OData filter, e.g. properties/category eq 'instanceId'"),
  skiptoken: z.string().optional().describe("Continuation token taken from a previous nextLink"),
  top: z.number().int().min(1).max(1000).optional().describe("Maximum number of items to return"),
};

const dimensionFields = {
  ...listFields,
  expand: z.string().optional().describe("Expansion of nested properties, e.g. properties/data"),
};

const subscriptionFields = { subscriptionId: z.string().min(1).describe("Azure Subscription ID") };
const resourceGroupFields = {
  ...subscriptionFields,
  resourceGroupName: z.string().min(1).describe("Azure Resource Group Name"),
};
const billingAccountFields = { billingAccountId: z.string().min(1).describe("BillingAccount ID") };
const departmentFields = { departmentId: z.string().min(1).describe("Department ID") };
const enrollmentFields = {
  ...billingAccountFields,
  enrollmentAccountId: z.string().min(1).describe("Enrollment Account Id"),
};
const managementGroupFields = {
  managementGroupId: z.string().min(1).describe("Management Group ID"),
};
const alertFields = { alertId: z.string().min(1).describe("Alert ID") };
const reportFields = { reportName: z.string().min(1).describe("Report Name") };
const connectorFields = { connectorName: z.string().min(1).describe("Connector Name") };

const reportDefinitionSchema = z
  .object({
    type: z.enum(["Usage"]).optional(),
    timeframe: z.enum(["WeekToDate", "MonthToDate", "Custom"]).optional(),
    timePeriod: z.object({ from: z.string(), to: z.string() }).strict().optional(),
    dataset: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

const reportSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    tags: z.record(z.string(), z.string()).optional(),
    properties: z
      .object({
        definition: reportDefinitionSchema.optional(),
        deliveryInfo: z
          .object({
            destination: z
              .object({
                resourceId: z.string(),
                container: z.string(),
                rootFolderPath: z.string().optional(),
              })
              .strict(),
          })
          .strict()
          .optional(),
        format: z.enum(["Csv"]).optional(),
        schedule: z
          .object({
            recurrence: z.enum(["Daily", "Weekly", "Monthly", "Annually"]),
            recurrencePeriod: z
              .object({ from: z.string(), to: z.string().optional() })
              .strict()
              .optional(),
            status: z.enum(["Active", "Inactive"]).optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const alertSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        status: z.enum(["Active", "Overridden", "Resolved", "Dismissed"]).optional(),
        closeTime: z.string().optional(),
        modificationTime: z.string().optional(),
        modificationUsername: z.string().optional(),
        statusModificationTime: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const connectorSchema = z
  .object({
    kind: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string(), z.string()).optional(),
    properties: z
      .object({
        credentialsKey: z.string().optional(),
        credentialsSecret: z.string().optional(),
        displayName: z.string().optional(),
        reportId: z.string().optional(),
        status: z.enum(["active", "error", "suspended"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const noInputSchema = z.object({}).strict();

// --------------------------------------------------------------- Plumbing

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "OK" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const issues = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input - ${issues.join("; ")}` }], isError: true };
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly operationId: string;
  readonly description: string;
  readonly schema: Schema;
  readonly invoke: (client: OrchidClient, input: z.infer<Schema>) => Promise<unknown>;
}

const ENDPOINT_BY_OPERATION = new Map(SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint]));

function bindTool<Schema extends z.ZodTypeAny>(client: OrchidClient, spec: ToolSpec<Schema>): McpTool {
  const endpoint = ENDPOINT_BY_OPERATION.get(spec.operationId);
  if (!endpoint) {
    throw new Error(`Unknown operationId in MCP tool catalogue: ${spec.operationId}`);
  }
  return {
    name: toToolName(spec.operationId),
    description: spec.description,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: spec.schema,
    handler: (input) => run(spec.schema, input, (parsed) => spec.invoke(client, parsed)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const specs: ToolSpec<z.ZodTypeAny>[] = [
    {
      operationId: "Alerts_ListByDepartment",
      description: "List all alerts for a department.",
      schema: z.object({ ...billingAccountFields, ...departmentFields, ...listFields }).strict(),
      invoke: (c, i) =>
        c.alertsListByDepartment(
          { billingAccountId: i.billingAccountId, departmentId: i.departmentId },
          { filter: i.filter, skiptoken: i.skiptoken, top: i.top }
        ),
    },
    {
      operationId: "Alerts_GetByDepartment",
      description: "Get the alert for a department by alert ID.",
      schema: z.object({ ...billingAccountFields, ...departmentFields, ...alertFields }).strict(),
      invoke: (c, i) =>
        c.alertsGetByDepartment({
          billingAccountId: i.billingAccountId,
          departmentId: i.departmentId,
          alertId: i.alertId,
        }),
    },
    {
      operationId: "Alerts_UpdateDepartmentsAlertStatus",
      description: "Update the status of a department alert.",
      schema: z
        .object({ ...billingAccountFields, ...departmentFields, ...alertFields, body: alertSchema })
        .strict(),
      invoke: (c, i) =>
        c.alertsUpdateDepartmentsAlertStatus(
          { billingAccountId: i.billingAccountId, departmentId: i.departmentId, alertId: i.alertId },
          i.body
        ),
    },
    {
      operationId: "Alerts_ListByAccount",
      description: "List all alerts for an enrollment account.",
      schema: z.object({ ...enrollmentFields, ...listFields }).strict(),
      invoke: (c, i) =>
        c.alertsListByAccount(
          { billingAccountId: i.billingAccountId, enrollmentAccountId: i.enrollmentAccountId },
          { filter: i.filter, skiptoken: i.skiptoken, top: i.top }
        ),
    },
    {
      operationId: "Alerts_GetByAccount",
      description: "Get the alert for an enrollment account by alert ID.",
      schema: z.object({ ...enrollmentFields, ...alertFields }).strict(),
      invoke: (c, i) =>
        c.alertsGetByAccount({
          billingAccountId: i.billingAccountId,
          enrollmentAccountId: i.enrollmentAccountId,
          alertId: i.alertId,
        }),
    },
    {
      operationId: "Alerts_UpdateEnrollmentAccountAlertStatus",
      description: "Update the status of an enrollment account alert.",
      schema: z.object({ ...enrollmentFields, ...alertFields, body: alertSchema }).strict(),
      invoke: (c, i) =>
        c.alertsUpdateEnrollmentAccountAlertStatus(
          {
            billingAccountId: i.billingAccountId,
            enrollmentAccountId: i.enrollmentAccountId,
            alertId: i.alertId,
          },
          i.body
        ),
    },
    {
      operationId: "QueryBillingAccount",
      description: "List the usage data for a billing account.",
      schema: z.object({ ...billingAccountFields, body: reportDefinitionSchema }).strict(),
      invoke: (c, i) => c.queryBillingAccount({ billingAccountId: i.billingAccountId }, i.body),
    },
    {
      operationId: "Alerts_ListByEnrollment",
      description: "List all alerts for an enrollment.",
      schema: z.object({ ...billingAccountFields, ...listFields }).strict(),
      invoke: (c, i) =>
        c.alertsListByEnrollment(
          { billingAccountId: i.billingAccountId },
          { filter: i.filter, skiptoken: i.skiptoken, top: i.top }
        ),
    },
    {
      operationId: "Alerts_GetByEnrollment",
      description: "Get the alert for an enrollment by alert ID.",
      schema: z.object({ ...billingAccountFields, ...alertFields }).strict(),
      invoke: (c, i) =>
        c.alertsGetByEnrollment({ billingAccountId: i.billingAccountId, alertId: i.alertId }),
    },
    {
      operationId: "Alerts_UpdateBillingAccountAlertStatus",
      description: "Update the status of a billing account alert.",
      schema: z.object({ ...billingAccountFields, ...alertFields, body: alertSchema }).strict(),
      invoke: (c, i) =>
        c.alertsUpdateBillingAccountAlertStatus(
          { billingAccountId: i.billingAccountId, alertId: i.alertId },
          i.body
        ),
    },
    {
      operationId: "BillingAccountDimensions_List",
      description: "List the dimensions of a billing account.",
      schema: z.object({ ...billingAccountFields, ...dimensionFields }).strict(),
      invoke: (c, i) =>
        c.billingAccountDimensionsList(
          { billingAccountId: i.billingAccountId },
          { filter: i.filter, skiptoken: i.skiptoken, top: i.top, expand: i.expand }
        ),
    },
    {
      operationId: "Reports_ListByBillingAccount",
      description: "List all reports of a billing account.",
      schema: z.object(billingAccountFields).strict(),
      invoke: (c, i) => c.reportsListByBillingAccount({ billingAccountId: i.billingAccountId }),
    },
    {
      operationId: "Reports_DeleteByBillingAccount",
      description: "Delete a report of a billing account.",
      schema: z.object({ ...billingAccountFields, ...reportFields }).strict(),
      invoke: (c, i) =>
        c.reportsDeleteByBillingAccount({
          billingAccountId: i.billingAccountId,
          reportName: i.reportName,
        }),
    },
    {
      operationId: "Reports_GetByBillingAccount",
      description: "Get a report of a billing account by report name.",
      schema: z.object({ ...billingAccountFields, ...reportFields }).strict(),
      invoke: (c, i) =>
        c.reportsGetByBillingAccount({
          billingAccountId: i.billingAccountId,
          reportName: i.reportName,
        }),
    },
    {
      operationId: "Reports_CreateOrUpdateByBillingAccount",
      description: "Create or update a report of a billing account.",
      schema: z.object({ ...billingAccountFields, ...reportFields, body: reportSchema }).strict(),
      invoke: (c, i) =>
        c.reportsCreateOrUpdateByBillingAccount(
          { billingAccountId: i.billingAccountId, reportName: i.reportName },
          i.body
        ),
    },
    {
      operationId: "Reports_ExecuteByBillingAccount",
      description: "Execute a report of a billing account.",
      schema: z.object({ ...billingAccountFields, ...reportFields }).strict(),
      invoke: (c, i) =>
        c.reportsExecuteByBillingAccount({
          billingAccountId: i.billingAccountId,
          reportName: i.reportName,
        }),
    },
    {
      operationId: "Reports_GetExecutionHistoryByBillingAccount",
      description: "Get the execution history of a billing account report.",
      schema: z.object({ ...billingAccountFields, ...reportFields }).strict(),
      invoke: (c, i) =>
        c.reportsGetExecutionHistoryByBillingAccount({
          billingAccountId: i.billingAccountId,
          reportName: i.reportName,
        }),
    },
    {
      operationId: "Reports_ListByDepartment",
      description: "List all reports of a department.",
      schema: z.object(departmentFields).strict(),
      invoke: (c, i) => c.reportsListByDepartment({ departmentId: i.departmentId }),
    },
    {
      operationId: "Reports_DeleteByDepartment",
      description: "Delete a report of a department.",
      schema: z.object({ ...departmentFields, ...reportFields }).strict(),
      invoke: (c, i) =>
        c.reportsDeleteByDepartment({ departmentId: i.departmentId, reportName: i.reportName }),
    },
    {
      operationId: "Reports_GetByDepartment",
      description: "Get a report of a department by report name.",
      schema: z.object({ ...departmentFields, ...reportFields }).strict(),
      invoke: (c, i) =>
        c.reportsGetByDepartment({ departmentId: i.departmentId, reportName: i.reportName }),
    },
    {
      operationId: "Reports_CreateOrUpdateByDepartment",
      description: "Create or update a report of a department.",
      schema: z.object({ ...departmentFields, ...reportFields, body: reportSchema }).strict(),
      invoke: (c, i) =>
        c.reportsCreateOrUpdateByDepartment(
          { departmentId: i.departmentId, reportName: i.reportName },
          i.body
        ),
    },
    {
      operationId: "Reports_ExecuteByDepartment",
      description: "Execute a report of a department.",
      schema: z.object({ ...departmentFields, ...reportFields }).strict(),
      invoke: (c, i) =>
        c.reportsExecuteByDepartment({ departmentId: i.departmentId, reportName: i.reportName }),
    },
    {
      operationId: "Reports_GetExecutionHistoryByDepartment",
      description: "Get the execution history of a department report.",
      schema: z.object({ ...departmentFields, ...reportFields }).strict(),
      invoke: (c, i) =>
        c.reportsGetExecutionHistoryByDepartment({
          departmentId: i.departmentId,
          reportName: i.reportName,
        }),
    },
    {
      operationId: "Operations_List",
      description: "List all available Cost Management REST API operations.",
      schema: noInputSchema,
      invoke: (c) => c.operationsList(),
    },
    {
      operationId: "Alerts_ListByManagementGroups",
      description: "List all alerts for a management group.",
      schema: z.object({ ...managementGroupFields, ...listFields }).strict(),
      invoke: (c, i) =>
        c.alertsListByManagementGroups(
          { managementGroupId: i.managementGroupId },
          { filter: i.filter, skiptoken: i.skiptoken, top: i.top }
        ),
    },
    {
      operationId: "Alerts_GetAlertByManagementGroups",
      description: "Get a management group alert by alert ID.",
      schema: z.object({ ...managementGroupFields, ...alertFields }).strict(),
      invoke: (c, i) =>
        c.alertsGetAlertByManagementGroups({
          managementGroupId: i.managementGroupId,
          alertId: i.alertId,
        }),
    },
    {
      operationId: "Alerts_UpdateManagementGroupAlertStatus",
      description: "Update the status of a management group alert.",
      schema: z.object({ ...managementGroupFields, ...alertFields, body: alertSchema }).strict(),
      invoke: (c, i) =>
        c.alertsUpdateManagementGroupAlertStatus(
          { managementGroupId: i.managementGroupId, alertId: i.alertId },
          i.body
        ),
    },
    {
      operationId: "QuerySubscription",
      description: "List the usage data for a subscription.",
      schema: z.object({ ...subscriptionFields, body: reportDefinitionSchema }).strict(),
      invoke: (c, i) => c.querySubscription({ subscriptionId: i.subscriptionId }, i.body),
    },
    {
      operationId: "Alerts_List",
      description: "List all alerts for a subscription.",
      schema: z.object({ ...subscriptionFields, ...listFields }).strict(),
      invoke: (c, i) =>
        c.alertsList(
          { subscriptionId: i.subscriptionId },
          { filter: i.filter, skiptoken: i.skiptoken, top: i.top }
        ),
    },
    {
      operationId: "Alerts_GetBySubscription",
      description: "Get a subscription alert by alert ID.",
      schema: z.object({ ...subscriptionFields, ...alertFields }).strict(),
      invoke: (c, i) =>
        c.alertsGetBySubscription({ subscriptionId: i.subscriptionId, alertId: i.alertId }),
    },
    {
      operationId: "Alerts_UpdateSubscriptionAlertStatus",
      description: "Update the status of a subscription alert.",
      schema: z.object({ ...subscriptionFields, ...alertFields, body: alertSchema }).strict(),
      invoke: (c, i) =>
        c.alertsUpdateSubscriptionAlertStatus(
          { subscriptionId: i.subscriptionId, alertId: i.alertId },
          i.body
        ),
    },
    {
      operationId: "Connector_List",
      description: "List all connector definitions for a subscription.",
      schema: z.object(subscriptionFields).strict(),
      invoke: (c, i) => c.connectorList({ subscriptionId: i.subscriptionId }),
    },
    {
      operationId: "SubscriptionDimensions_List",
      description: "List the dimensions of a subscription.",
      schema: z.object({ ...subscriptionFields, ...dimensionFields }).strict(),
      invoke: (c, i) =>
        c.subscriptionDimensionsList(
          { subscriptionId: i.subscriptionId },
          { filter: i.filter, skiptoken: i.skiptoken, top: i.top, expand: i.expand }
        ),
    },
    {
      operationId: "Reports_List",
      description: "List all reports of a subscription.",
      schema: z.object(subscriptionFields).strict(),
      invoke: (c, i) => c.reportsList({ subscriptionId: i.subscriptionId }),
    },
    {
      operationId: "Reports_Delete",
      description: "Delete a subscription report.",
      schema: z.object({ ...subscriptionFields, ...reportFields }).strict(),
      invoke: (c, i) =>
        c.reportsDelete({ subscriptionId: i.subscriptionId, reportName: i.reportName }),
    },
    {
      operationId: "Reports_Get",
      description: "Get a subscription report by report name.",
      schema: z.object({ ...subscriptionFields, ...reportFields }).strict(),
      invoke: (c, i) => c.reportsGet({ subscriptionId: i.subscriptionId, reportName: i.reportName }),
    },
    {
      operationId: "Reports_CreateOrUpdate",
      description: "Create or update a subscription report.",
      schema: z.object({ ...subscriptionFields, ...reportFields, body: reportSchema }).strict(),
      invoke: (c, i) =>
        c.reportsCreateOrUpdate(
          { subscriptionId: i.subscriptionId, reportName: i.reportName },
          i.body
        ),
    },
    {
      operationId: "Reports_Execute",
      description: "Execute a subscription report.",
      schema: z.object({ ...subscriptionFields, ...reportFields }).strict(),
      invoke: (c, i) =>
        c.reportsExecute({ subscriptionId: i.subscriptionId, reportName: i.reportName }),
    },
    {
      operationId: "Reports_GetExecutionHistory",
      description: "Get the execution history of a subscription report.",
      schema: z.object({ ...subscriptionFields, ...reportFields }).strict(),
      invoke: (c, i) =>
        c.reportsGetExecutionHistory({
          subscriptionId: i.subscriptionId,
          reportName: i.reportName,
        }),
    },
    {
      operationId: "Alerts_ListByResourceGroupName",
      description: "List all alerts for a resource group under a subscription.",
      schema: z.object({ ...resourceGroupFields, ...listFields }).strict(),
      invoke: (c, i) =>
        c.alertsListByResourceGroupName(
          { subscriptionId: i.subscriptionId, resourceGroupName: i.resourceGroupName },
          { filter: i.filter, skiptoken: i.skiptoken, top: i.top }
        ),
    },
    {
      operationId: "Alerts_GetByResourceGroupName",
      description: "Get a resource group alert by alert ID.",
      schema: z.object({ ...resourceGroupFields, ...alertFields }).strict(),
      invoke: (c, i) =>
        c.alertsGetByResourceGroupName({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          alertId: i.alertId,
        }),
    },
    {
      operationId: "Alerts_UpdateResourceGroupNameAlertStatus",
      description: "Update the status of a resource group alert.",
      schema: z.object({ ...resourceGroupFields, ...alertFields, body: alertSchema }).strict(),
      invoke: (c, i) =>
        c.alertsUpdateResourceGroupNameAlertStatus(
          {
            subscriptionId: i.subscriptionId,
            resourceGroupName: i.resourceGroupName,
            alertId: i.alertId,
          },
          i.body
        ),
    },
    {
      operationId: "ResourceGroupDimensions_List",
      description: "List the dimensions of a resource group.",
      schema: z.object({ ...resourceGroupFields, ...dimensionFields }).strict(),
      invoke: (c, i) =>
        c.resourceGroupDimensionsList(
          { subscriptionId: i.subscriptionId, resourceGroupName: i.resourceGroupName },
          { filter: i.filter, skiptoken: i.skiptoken, top: i.top, expand: i.expand }
        ),
    },
    {
      operationId: "Reports_ListByResourceGroupName",
      description: "List all reports of a resource group.",
      schema: z.object(resourceGroupFields).strict(),
      invoke: (c, i) =>
        c.reportsListByResourceGroupName({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
        }),
    },
    {
      operationId: "Reports_DeleteByResourceGroupName",
      description: "Delete a resource group report.",
      schema: z.object({ ...resourceGroupFields, ...reportFields }).strict(),
      invoke: (c, i) =>
        c.reportsDeleteByResourceGroupName({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          reportName: i.reportName,
        }),
    },
    {
      operationId: "Reports_GetByResourceGroupName",
      description: "Get a resource group report by report name.",
      schema: z.object({ ...resourceGroupFields, ...reportFields }).strict(),
      invoke: (c, i) =>
        c.reportsGetByResourceGroupName({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          reportName: i.reportName,
        }),
    },
    {
      operationId: "Reports_CreateOrUpdateByResourceGroupName",
      description: "Create or update a resource group report.",
      schema: z.object({ ...resourceGroupFields, ...reportFields, body: reportSchema }).strict(),
      invoke: (c, i) =>
        c.reportsCreateOrUpdateByResourceGroupName(
          {
            subscriptionId: i.subscriptionId,
            resourceGroupName: i.resourceGroupName,
            reportName: i.reportName,
          },
          i.body
        ),
    },
    {
      operationId: "Reports_ExecuteByResourceGroupName",
      description: "Execute a resource group report.",
      schema: z.object({ ...resourceGroupFields, ...reportFields }).strict(),
      invoke: (c, i) =>
        c.reportsExecuteByResourceGroupName({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          reportName: i.reportName,
        }),
    },
    {
      operationId: "Reports_GetExecutionHistoryByResourceGroupName",
      description: "Get the execution history of a resource group report.",
      schema: z.object({ ...resourceGroupFields, ...reportFields }).strict(),
      invoke: (c, i) =>
        c.reportsGetExecutionHistoryByResourceGroupName({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          reportName: i.reportName,
        }),
    },
    {
      operationId: "QueryResourceGroup",
      description: "List the usage data for a subscription and resource group.",
      schema: z.object({ ...resourceGroupFields, body: reportDefinitionSchema }).strict(),
      invoke: (c, i) =>
        c.queryResourceGroup(
          { subscriptionId: i.subscriptionId, resourceGroupName: i.resourceGroupName },
          i.body
        ),
    },
    {
      operationId: "Connector_ListByResourceGroupName",
      description: "List all connector definitions for a resource group under a subscription.",
      schema: z.object(resourceGroupFields).strict(),
      invoke: (c, i) =>
        c.connectorListByResourceGroupName({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
        }),
    },
    {
      operationId: "Connector_Delete",
      description: "Delete a connector definition.",
      schema: z.object({ ...resourceGroupFields, ...connectorFields }).strict(),
      invoke: (c, i) =>
        c.connectorDelete({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          connectorName: i.connectorName,
        }),
    },
    {
      operationId: "Connector_Get",
      description: "Get a connector definition.",
      schema: z.object({ ...resourceGroupFields, ...connectorFields }).strict(),
      invoke: (c, i) =>
        c.connectorGet({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          connectorName: i.connectorName,
        }),
    },
    {
      operationId: "Connector_Update",
      description: "Update a connector definition.",
      schema: z.object({ ...resourceGroupFields, ...connectorFields, body: connectorSchema }).strict(),
      invoke: (c, i) =>
        c.connectorUpdate(
          {
            subscriptionId: i.subscriptionId,
            resourceGroupName: i.resourceGroupName,
            connectorName: i.connectorName,
          },
          i.body
        ),
    },
    {
      operationId: "Connector_CreateOrUpdate",
      description: "Create or update a connector definition.",
      schema: z.object({ ...resourceGroupFields, ...connectorFields, body: connectorSchema }).strict(),
      invoke: (c, i) =>
        c.connectorCreateOrUpdate(
          {
            subscriptionId: i.subscriptionId,
            resourceGroupName: i.resourceGroupName,
            connectorName: i.connectorName,
          },
          i.body
        ),
    },
  ];

  return specs.map((spec) => bindTool(client, spec));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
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
      const tool = byName.get(name);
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
