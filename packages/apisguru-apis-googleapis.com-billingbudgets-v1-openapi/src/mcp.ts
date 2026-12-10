import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AltFormat,
  type Budget,
  type CommonParams,
  type XgafvFormat,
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

/** Semantic MCP server exposing every operation of the Cloud Billing Budget API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-billingbudgets-v1-openapi";
const SERVER_VERSION = "0.0.1";

const dateSchema = z
  .object({
    day: z.number().int().optional().describe("Day of a month, 1-31, or 0 when not significant"),
    month: z.number().int().optional().describe("Month of a year, 1-12, or 0 when not significant"),
    year: z.number().int().optional().describe("Year of the date, 1-9999, or 0 when not significant"),
  })
  .strict();

const moneySchema = z
  .object({
    currencyCode: z.string().optional().describe("Three-letter ISO 4217 currency code"),
    nanos: z.number().int().optional().describe("Nano units of the amount, between -999999999 and 999999999"),
    units: z.string().optional().describe("Whole units of the amount as an int64 string"),
  })
  .strict();

const budgetAmountSchema = z
  .object({
    lastPeriodAmount: z
      .object({})
      .passthrough()
      .optional()
      .describe("Use the last calendar period's actual spend as the budget"),
    specifiedAmount: moneySchema.optional().describe("Explicit amount to use as the budget"),
  })
  .strict();

const customPeriodSchema = z
  .object({
    endDate: dateSchema.optional().describe("Optional end date of the period"),
    startDate: dateSchema.optional().describe("Required start date, after January 1, 2017"),
  })
  .strict();

const filterSchema = z
  .object({
    calendarPeriod: z
      .enum(["CALENDAR_PERIOD_UNSPECIFIED", "MONTH", "QUARTER", "YEAR"])
      .optional()
      .describe("Recurring calendar period to track"),
    creditTypes: z.array(z.string()).optional().describe("Credit types subtracted from gross cost"),
    creditTypesTreatment: z
      .enum([
        "CREDIT_TYPES_TREATMENT_UNSPECIFIED",
        "INCLUDE_ALL_CREDITS",
        "EXCLUDE_ALL_CREDITS",
        "INCLUDE_SPECIFIED_CREDITS",
      ])
      .optional()
      .describe("How credits are treated, defaults to INCLUDE_ALL_CREDITS"),
    customPeriod: customPeriodSchema.optional().describe("Static custom time period"),
    labels: z
      .record(z.array(z.string()))
      .optional()
      .describe("Single label and value pair limiting usage to labelled resources"),
    projects: z.array(z.string()).optional().describe("Projects of the form projects/{project}"),
    resourceAncestors: z
      .array(z.string())
      .optional()
      .describe("Folders or organizations of the form folders/{id} or organizations/{id}"),
    services: z.array(z.string()).optional().describe("Services of the form services/{service_id}"),
    subaccounts: z
      .array(z.string())
      .optional()
      .describe("Subaccounts of the form billingAccounts/{account_id}"),
  })
  .strict();

const notificationsRuleSchema = z
  .object({
    disableDefaultIamRecipients: z.boolean().optional().describe("Disable default IAM recipient notifications"),
    enableProjectLevelRecipients: z.boolean().optional().describe("Notify project-level recipients"),
    monitoringNotificationChannels: z
      .array(z.string())
      .optional()
      .describe("Cloud Monitoring email notification channel resource names"),
    pubsubTopic: z.string().optional().describe("Pub/Sub topic receiving budget messages"),
    schemaVersion: z.string().optional().describe("Schema version of the Pub/Sub notification, e.g. 1.0"),
  })
  .strict();

const thresholdRuleSchema = z
  .object({
    spendBasis: z
      .enum(["BASIS_UNSPECIFIED", "CURRENT_SPEND", "FORECASTED_SPEND"])
      .optional()
      .describe("Basis used to decide whether spend passed the threshold"),
    thresholdPercent: z
      .number()
      .min(0)
      .optional()
      .describe("1.0-based percentage that triggers the alert, 0.5 means 50%"),
  })
  .strict();

const budgetSchema = z
  .object({
    amount: budgetAmountSchema.optional().describe("Required budgeted amount"),
    budgetFilter: filterSchema.optional().describe("Filters limiting which resources count"),
    displayName: z.string().optional().describe("User-facing display name, at most 60 characters"),
    etag: z.string().optional().describe("Etag for read-modify-write validation"),
    name: z.string().optional().describe("Output only resource name of the budget"),
    notificationsRule: notificationsRuleSchema.optional().describe("Notification rules for the budget"),
    ownershipScope: z
      .enum(["OWNERSHIP_SCOPE_UNSPECIFIED", "ALL_USERS", "BILLING_ACCOUNT"])
      .optional()
      .describe("Ownership scope of the budget"),
    thresholdRules: z.array(thresholdRuleSchema).optional().describe("Alert threshold rules"),
  })
  .passthrough();

const commonShape = {
  dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback"),
  fields: z.string().min(1).optional().describe("Selector of fields to include in a partial response"),
  key: z.string().min(1).optional().describe("API key identifying the calling project"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentations and line breaks"),
  quotaUser: z.string().max(40).optional().describe("Arbitrary string used for quota purposes"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media requests"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media requests"),
};

interface CommonInput {
  dollarXgafv?: XgafvFormat;
  accessToken?: string;
  alt?: AltFormat;
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

function toCommon(input: CommonInput): CommonParams {
  const params: CommonParams = {};
  if (input.dollarXgafv !== undefined) params.dollarXgafv = input.dollarXgafv;
  if (input.accessToken !== undefined) params.accessToken = input.accessToken;
  if (input.alt !== undefined) params.alt = input.alt;
  if (input.callback !== undefined) params.callback = input.callback;
  if (input.fields !== undefined) params.fields = input.fields;
  if (input.key !== undefined) params.key = input.key;
  if (input.oauthToken !== undefined) params.oauthToken = input.oauthToken;
  if (input.prettyPrint !== undefined) params.prettyPrint = input.prettyPrint;
  if (input.quotaUser !== undefined) params.quotaUser = input.quotaUser;
  if (input.uploadProtocol !== undefined) params.uploadProtocol = input.uploadProtocol;
  if (input.uploadType !== undefined) params.uploadType = input.uploadType;
  return params;
}

const nameSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe(
        "Required budget name of the form billingAccounts/{billingAccountId}/budgets/{budgetId}"
      ),
    ...commonShape,
  })
  .strict();

const parentSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe("Required billing account name of the form billingAccounts/{billingAccountId}"),
    ...commonShape,
  })
  .strict();

const createSchema = parentSchema.extend({
  budget: budgetSchema.describe("Budget to create"),
});

const updateSchema = nameSchema.extend({
  budget: budgetSchema.describe("Budget fields to write"),
  updateMask: z
    .string()
    .min(1)
    .optional()
    .describe("Comma-separated fields to update; defaults to non-default fields of the request"),
});

const listSchema = parentSchema.extend({
  pageSize: z.number().int().optional().describe("Maximum budgets per page, default and maximum 100"),
  pageToken: z.string().optional().describe("Continuation token from a previous list call"),
  scope: z
    .string()
    .optional()
    .describe("Budget scope resource name, only project scope such as projects/project-id is supported"),
});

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
      name: "delete_budget",
      description:
        "Deletes a budget from billingAccounts/{billingAccountId}/budgets/{budgetId}. Returns successfully if the budget was already deleted (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "billingbudgets.billingAccounts.budgets.delete",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => client.deleteBudget(parsed.name, toCommon(parsed))),
    },
    {
      name: "get_budget",
      description:
        "Returns a single budget by resource name. Some Cloud Console fields are not exposed by the API and are absent from the response (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "billingbudgets.billingAccounts.budgets.get",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => client.getBudget(parsed.name, toCommon(parsed))),
    },
    {
      name: "update_budget",
      description:
        "Updates a budget and returns the updated budget. Fields not exposed by the API are left unchanged (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "billingbudgets.billingAccounts.budgets.patch",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          client.updateBudget(
            parsed.name,
            parsed.budget as Budget,
            { ...toCommon(parsed), updateMask: parsed.updateMask }
          )
        ),
    },
    {
      name: "list_budgets",
      description:
        "Returns a paginated list of budgets for a billing account, optionally scoped to a project (GET /v1/{parent}/budgets).",
      method: "GET",
      path: "/v1/{parent}/budgets",
      operationId: "billingbudgets.billingAccounts.budgets.list",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.listBudgets(parsed.parent, {
            ...toCommon(parsed),
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            scope: parsed.scope,
          })
        ),
    },
    {
      name: "create_budget",
      description:
        "Creates a new budget under a billing account, subject to the documented budget quotas (POST /v1/{parent}/budgets).",
      method: "POST",
      path: "/v1/{parent}/budgets",
      operationId: "billingbudgets.billingAccounts.budgets.create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed) =>
          client.createBudget(parsed.parent, parsed.budget as Budget, toCommon(parsed))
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
