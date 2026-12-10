import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type Query,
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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Azure Consumption API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-consumption-2018-10-01-swagger";
const SERVER_VERSION = "2018-10-01";

const PARAM_DESCRIPTIONS: Readonly<Record<string, string>> = {
  billingAccountId: "Billing account ID.",
  billingProfileId: "Billing profile ID.",
  departmentId: "Department ID.",
  enrollmentAccountId: "Enrollment account ID.",
  billingPeriodName: "Billing period name, e.g. 201804.",
  managementGroupId: "Azure management group ID.",
  subscriptionId: "Azure subscription ID.",
  resourceGroupName: "Azure resource group name.",
  budgetName: "Budget name.",
  reservationOrderId: "Reservation order ID.",
  reservationId: "Reservation ID.",
};

const QUERY_DESCRIPTIONS: Readonly<Record<string, string>> = {
  $filter: "OData filter expression supported by the operation.",
  $top: "Limits results to the most recent N records (1-1000).",
  $skiptoken: "Continuation token taken from a previous nextLink.",
  $expand: "Expands properties/additionalProperties or properties/meterDetails.",
  $apply: "OData apply expression aggregating usageDetails by tags or tag and usage start.",
  grain: "Grain of the reservation data: daily or monthly.",
};

function endpoint(operationId: string): EndpointSpec {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found;
}

function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
}

interface ToolOptions {
  readonly pathParams?: readonly string[];
  readonly query?: readonly string[];
  readonly requiredQuery?: readonly string[];
  readonly body?: boolean;
}

interface ToolDef extends ToolOptions {
  readonly operationId: string;
  readonly description: string;
}

function buildSchema(def: ToolDef): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of def.pathParams ?? []) {
    shape[name] = z.string().min(1).describe(PARAM_DESCRIPTIONS[name] ?? `Path parameter ${name}.`);
  }
  const required = new Set(def.requiredQuery ?? []);
  for (const name of def.query ?? []) {
    const description = QUERY_DESCRIPTIONS[name] ?? `Query parameter ${name}.`;
    if (name === "grain") {
      shape[name] = z.enum(["daily", "monthly"]).describe(description);
    } else if (name === "$top") {
      shape[name] = z.number().int().min(1).max(1000).describe(description);
    } else {
      shape[name] = z.string().min(1).describe(description);
    }
    if (!required.has(name)) {
      shape[name] = (shape[name] as z.ZodTypeAny).optional();
    }
  }
  if (def.body) {
    shape.body = z
      .record(z.unknown())
      .describe("Request body payload, e.g. a Budget resource with amount, category, timeGrain and timePeriod.");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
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

function makeTool(def: ToolDef, client: OrchidClient): McpTool {
  const spec = endpoint(def.operationId);
  const schema = buildSchema(def);
  return {
    name: toolName(def.operationId),
    description: def.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: schema,
    handler: async (input) => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        const detail = parsed.error.issues
          .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
          .join("; ");
        return { content: [{ type: "text", text: `Invalid input: ${detail}` }], isError: true };
      }
      const data: Record<string, unknown> = parsed.data;
      const pathParams: Record<string, string> = {};
      for (const name of def.pathParams ?? []) {
        pathParams[name] = String(data[name]);
      }
      const query: Query = {};
      for (const name of def.query ?? []) {
        const value = data[name];
        if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
          query[name] = value;
        }
      }
      try {
        const result = await client.request(spec.method, spec.path, {
          pathParams,
          query,
          body: def.body ? data.body : undefined,
        });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

const TOOL_DEFS: readonly ToolDef[] = [
  {
    operationId: "Tenants_Get",
    description: "Gets tenant properties for a billing profile of a billing account.",
    pathParams: ["billingAccountId", "billingProfileId"],
  },
  {
    operationId: "Charges_ListForBillingPeriodByDepartment",
    description: "Lists the charges of a department for one billing period as a charge summary.",
    pathParams: ["billingAccountId", "departmentId", "billingPeriodName"],
    query: ["$filter"],
  },
  {
    operationId: "Charges_ListByDepartment",
    description: "Lists the charges of a department for the current billing period.",
    pathParams: ["billingAccountId", "departmentId"],
    query: ["$filter"],
  },
  {
    operationId: "Charges_ListForBillingPeriodByEnrollmentAccount",
    description: "Lists the charges of an enrollment account for one billing period.",
    pathParams: ["billingAccountId", "enrollmentAccountId", "billingPeriodName"],
    query: ["$filter"],
  },
  {
    operationId: "Charges_ListByEnrollmentAccount",
    description: "Lists the charges of an enrollment account for the current billing period.",
    pathParams: ["billingAccountId", "enrollmentAccountId"],
    query: ["$filter"],
  },
  {
    operationId: "Balances_GetForBillingPeriodByBillingAccount",
    description: "Gets the balance of a billing account for a given billing period.",
    pathParams: ["billingAccountId", "billingPeriodName"],
  },
  {
    operationId: "Marketplaces_ListForBillingPeriodByBillingAccount",
    description: "Lists marketplace records of a billing account for a billing period.",
    pathParams: ["billingAccountId", "billingPeriodName"],
    query: ["$filter", "$top", "$skiptoken"],
  },
  {
    operationId: "UsageDetails_ListForBillingPeriodByBillingAccount",
    description: "Lists usage details of a billing account for a billing period.",
    pathParams: ["billingAccountId", "billingPeriodName"],
    query: ["$expand", "$filter", "$apply", "$skiptoken", "$top"],
  },
  {
    operationId: "Balances_GetByBillingAccount",
    description: "Gets the balance of a billing account for the current billing period.",
    pathParams: ["billingAccountId"],
  },
  {
    operationId: "Marketplaces_ListByBillingAccount",
    description: "Lists marketplace records of a billing account for the current billing period.",
    pathParams: ["billingAccountId"],
    query: ["$filter", "$top", "$skiptoken"],
  },
  {
    operationId: "UsageDetails_ListByBillingAccount",
    description: "Lists usage details of a billing account for the current billing period.",
    pathParams: ["billingAccountId"],
    query: ["$expand", "$filter", "$skiptoken", "$top", "$apply"],
  },
  {
    operationId: "Marketplaces_ListForBillingPeriodByDepartment",
    description: "Lists marketplace records of a department for a billing period.",
    pathParams: ["departmentId", "billingPeriodName"],
    query: ["$filter", "$top", "$skiptoken"],
  },
  {
    operationId: "UsageDetails_ListForBillingPeriodByDepartment",
    description: "Lists usage details of a department for a billing period.",
    pathParams: ["departmentId", "billingPeriodName"],
    query: ["$expand", "$filter", "$apply", "$skiptoken", "$top"],
  },
  {
    operationId: "Marketplaces_ListByDepartment",
    description: "Lists marketplace records of a department for the current billing period.",
    pathParams: ["departmentId"],
    query: ["$filter", "$top", "$skiptoken"],
  },
  {
    operationId: "UsageDetails_ListByDepartment",
    description: "Lists usage details of a department for the current billing period.",
    pathParams: ["departmentId"],
    query: ["$expand", "$filter", "$skiptoken", "$top", "$apply"],
  },
  {
    operationId: "Marketplaces_ListForBillingPeriodByEnrollmentAccount",
    description: "Lists marketplace records of an enrollment account for a billing period.",
    pathParams: ["enrollmentAccountId", "billingPeriodName"],
    query: ["$filter", "$top", "$skiptoken"],
  },
  {
    operationId: "UsageDetails_ListForBillingPeriodByEnrollmentAccount",
    description: "Lists usage details of an enrollment account for a billing period.",
    pathParams: ["enrollmentAccountId", "billingPeriodName"],
    query: ["$expand", "$filter", "$apply", "$skiptoken", "$top"],
  },
  {
    operationId: "Marketplaces_ListByEnrollmentAccount",
    description: "Lists marketplace records of an enrollment account for the current billing period.",
    pathParams: ["enrollmentAccountId"],
    query: ["$filter", "$top", "$skiptoken"],
  },
  {
    operationId: "UsageDetails_ListByEnrollmentAccount",
    description: "Lists usage details of an enrollment account for the current billing period.",
    pathParams: ["enrollmentAccountId"],
    query: ["$expand", "$filter", "$skiptoken", "$top", "$apply"],
  },
  {
    operationId: "ReservationsDetails_ListByReservationOrder",
    description: "Lists reservation details of a reservation order filtered by usage date range.",
    pathParams: ["reservationOrderId"],
    query: ["$filter"],
    requiredQuery: ["$filter"],
  },
  {
    operationId: "ReservationsSummaries_ListByReservationOrder",
    description: "Lists reservation summaries of a reservation order at daily or monthly grain.",
    pathParams: ["reservationOrderId"],
    query: ["grain", "$filter"],
    requiredQuery: ["grain"],
  },
  {
    operationId: "ReservationsDetails_ListByReservationOrderAndReservation",
    description: "Lists reservation details of one reservation filtered by usage date range.",
    pathParams: ["reservationOrderId", "reservationId"],
    query: ["$filter"],
    requiredQuery: ["$filter"],
  },
  {
    operationId: "ReservationsSummaries_ListByReservationOrderAndReservation",
    description: "Lists reservation summaries of one reservation at daily or monthly grain.",
    pathParams: ["reservationOrderId", "reservationId"],
    query: ["grain", "$filter"],
    requiredQuery: ["grain"],
  },
  {
    operationId: "Operations_List",
    description: "Lists all available Microsoft Consumption REST API operations.",
  },
  {
    operationId: "Tags_Get",
    description: "Gets all available tag keys for a billing account.",
    pathParams: ["billingAccountId"],
  },
  {
    operationId: "AggregatedCost_GetForBillingPeriodByManagementGroup",
    description: "Provides the aggregate cost of a management group and its children for a billing period.",
    pathParams: ["managementGroupId", "billingPeriodName"],
  },
  {
    operationId: "Marketplaces_ListForBillingPeriodByManagementGroup",
    description: "Lists marketplace records of a management group for a billing period.",
    pathParams: ["managementGroupId", "billingPeriodName"],
    query: ["$filter", "$top", "$skiptoken"],
  },
  {
    operationId: "UsageDetails_ListForBillingPeriodByManagementGroup",
    description: "Lists usage details of a management group for a billing period.",
    pathParams: ["managementGroupId", "billingPeriodName"],
    query: ["$expand", "$filter", "$apply", "$skiptoken", "$top"],
  },
  {
    operationId: "AggregatedCost_GetByManagementGroup",
    description: "Provides the aggregate cost of a management group and its children for the current billing period.",
    pathParams: ["managementGroupId"],
    query: ["$filter"],
  },
  {
    operationId: "Marketplaces_ListByManagementGroup",
    description: "Lists marketplace records of a management group for the current billing period.",
    pathParams: ["managementGroupId"],
    query: ["$filter", "$top", "$skiptoken"],
  },
  {
    operationId: "UsageDetails_ListByManagementGroup",
    description: "Lists usage details of a management group for the current billing period.",
    pathParams: ["managementGroupId"],
    query: ["$expand", "$filter", "$skiptoken", "$top", "$apply"],
  },
  {
    operationId: "Marketplaces_ListByBillingPeriod",
    description: "Lists marketplace records of a subscription for a billing period.",
    pathParams: ["subscriptionId", "billingPeriodName"],
    query: ["$filter", "$top", "$skiptoken"],
  },
  {
    operationId: "PriceSheet_GetByBillingPeriod",
    description: "Gets the price sheet of a subscription for a billing period.",
    pathParams: ["subscriptionId", "billingPeriodName"],
    query: ["$expand", "$skiptoken", "$top"],
  },
  {
    operationId: "UsageDetails_ListByBillingPeriod",
    description: "Lists usage details of a subscription for a billing period.",
    pathParams: ["subscriptionId", "billingPeriodName"],
    query: ["$expand", "$filter", "$apply", "$skiptoken", "$top"],
  },
  {
    operationId: "Budgets_List",
    description: "Lists all budgets of a subscription.",
    pathParams: ["subscriptionId"],
  },
  {
    operationId: "Budgets_Delete",
    description: "Deletes a subscription budget by name.",
    pathParams: ["subscriptionId", "budgetName"],
  },
  {
    operationId: "Budgets_Get",
    description: "Gets a subscription budget by name.",
    pathParams: ["subscriptionId", "budgetName"],
  },
  {
    operationId: "Budgets_CreateOrUpdate",
    description: "Creates or updates a subscription budget. Updates require the latest eTag.",
    pathParams: ["subscriptionId", "budgetName"],
    body: true,
  },
  {
    operationId: "Forecasts_List",
    description: "Lists forecast charges of a subscription, optionally filtered by date, charge type or grain.",
    pathParams: ["subscriptionId"],
    query: ["$filter"],
  },
  {
    operationId: "Marketplaces_List",
    description: "Lists marketplace records of a subscription for the current billing period.",
    pathParams: ["subscriptionId"],
    query: ["$filter", "$top", "$skiptoken"],
  },
  {
    operationId: "PriceSheet_Get",
    description: "Gets the price sheet of a subscription.",
    pathParams: ["subscriptionId"],
    query: ["$expand", "$skiptoken", "$top"],
  },
  {
    operationId: "ReservationRecommendations_List",
    description: "Lists reserved instance purchase recommendations for a subscription.",
    pathParams: ["subscriptionId"],
    query: ["$filter"],
  },
  {
    operationId: "UsageDetails_List",
    description: "Lists usage details of a subscription for the current billing period.",
    pathParams: ["subscriptionId"],
    query: ["$expand", "$filter", "$skiptoken", "$top", "$apply"],
  },
  {
    operationId: "Budgets_ListByResourceGroupName",
    description: "Lists all budgets of a resource group under a subscription.",
    pathParams: ["subscriptionId", "resourceGroupName"],
  },
  {
    operationId: "Budgets_DeleteByResourceGroupName",
    description: "Deletes a resource group budget by name.",
    pathParams: ["subscriptionId", "resourceGroupName", "budgetName"],
  },
  {
    operationId: "Budgets_GetByResourceGroupName",
    description: "Gets a resource group budget by name.",
    pathParams: ["subscriptionId", "resourceGroupName", "budgetName"],
  },
  {
    operationId: "Budgets_CreateOrUpdateByResourceGroupName",
    description: "Creates or updates a resource group budget. Updates require the latest eTag.",
    pathParams: ["subscriptionId", "resourceGroupName", "budgetName"],
    body: true,
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_DEFS.map((def) => makeTool(def, client));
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
