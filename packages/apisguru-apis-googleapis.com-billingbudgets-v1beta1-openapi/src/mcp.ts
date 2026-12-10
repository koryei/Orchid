import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type CommonQueryParams } from "./client";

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

const SERVER_NAME = "apisguru-apis-googleapis.com-billingbudgets-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const moneySchema = z
  .object({
    currencyCode: z.string().min(1).optional().describe("Three-letter ISO 4217 currency code"),
    nanos: z
      .number()
      .int()
      .min(-999_999_999)
      .max(999_999_999)
      .optional()
      .describe("Nano units of the amount (10^-9)"),
    units: z.string().optional().describe("Whole units of the amount, as a 64-bit integer string"),
  })
  .strict();

const budgetAmountSchema = z
  .object({
    lastPeriodAmount: z
      .object({})
      .strict()
      .optional()
      .describe("Use the last period's actual spend as the budget for this period"),
    specifiedAmount: moneySchema.optional().describe("Explicit budgeted amount"),
  })
  .strict();

const dateSchema = z
  .object({
    day: z.number().int().min(0).max(31).optional(),
    month: z.number().int().min(0).max(12).optional(),
    year: z.number().int().min(0).max(9999).optional(),
  })
  .strict();

const customPeriodSchema = z
  .object({
    endDate: dateSchema.optional(),
    startDate: dateSchema.optional(),
  })
  .strict();

const filterSchema = z
  .object({
    calendarPeriod: z
      .enum(["CALENDAR_PERIOD_UNSPECIFIED", "MONTH", "QUARTER", "YEAR"])
      .optional(),
    creditTypes: z.array(z.string()).optional(),
    creditTypesTreatment: z
      .enum([
        "CREDIT_TYPES_TREATMENT_UNSPECIFIED",
        "INCLUDE_ALL_CREDITS",
        "EXCLUDE_ALL_CREDITS",
        "INCLUDE_SPECIFIED_CREDITS",
      ])
      .optional(),
    customPeriod: customPeriodSchema.optional(),
    labels: z.record(z.string(), z.array(z.string())).optional(),
    projects: z.array(z.string()).optional(),
    resourceAncestors: z.array(z.string()).optional(),
    services: z.array(z.string()).optional(),
    subaccounts: z.array(z.string()).optional(),
  })
  .strict();

const allUpdatesRuleSchema = z
  .object({
    disableDefaultIamRecipients: z.boolean().optional(),
    enableProjectLevelRecipients: z.boolean().optional(),
    monitoringNotificationChannels: z.array(z.string()).max(5).optional(),
    pubsubTopic: z.string().optional(),
    schemaVersion: z.string().optional(),
  })
  .strict();

const thresholdRuleSchema = z
  .object({
    spendBasis: z.enum(["BASIS_UNSPECIFIED", "CURRENT_SPEND", "FORECASTED_SPEND"]).optional(),
    thresholdPercent: z.number().min(0).optional(),
  })
  .strict();

const budgetSchema = z
  .object({
    allUpdatesRule: allUpdatesRuleSchema.optional(),
    amount: budgetAmountSchema.optional(),
    budgetFilter: filterSchema.optional(),
    displayName: z.string().max(60).optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    ownershipScope: z
      .enum(["OWNERSHIP_SCOPE_UNSPECIFIED", "ALL_USERS", "BILLING_ACCOUNT"])
      .optional(),
    thresholdRules: z.array(thresholdRuleSchema).optional(),
  })
  .strict();

const commonQueryShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().optional().describe("JSONP callback"),
  fields: z.string().optional().describe("Partial response field selector"),
  key: z.string().optional().describe("API key"),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Pretty-print the response"),
  quotaUser: z.string().max(40).optional().describe("Quota user identifier"),
  uploadProtocol: z.string().optional().describe("Upload protocol"),
  uploadType: z.string().optional().describe("Legacy upload protocol"),
};

const nameSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("Budget resource name: billingAccounts/{billingAccountId}/budgets/{budgetId}"),
    ...commonQueryShape,
  })
  .strict();

const parentSchema = z
  .object({
    parent: z.string().min(1).describe("Billing account: billingAccounts/{billingAccountId}"),
    ...commonQueryShape,
  })
  .strict();

const listSchema = parentSchema.extend({
  pageSize: z.number().int().min(1).max(100).optional().describe("Maximum budgets per page"),
  pageToken: z.string().optional().describe("Continuation token from a prior list call"),
  scope: z.string().optional().describe("Project scope, e.g. projects/my-project"),
});

const createSchema = parentSchema.extend({
  budget: budgetSchema.describe("Budget to create"),
});

const patchSchema = nameSchema.extend({
  budget: budgetSchema.describe("Updated budget object"),
  updateMask: z.string().optional().describe("Field mask of the fields to update"),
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

/** Project the validated Google system query parameters onto the SDK options. */
function queryOf(parsed: Partial<CommonQueryParams>): CommonQueryParams {
  return {
    xgafv: parsed.xgafv,
    accessToken: parsed.accessToken,
    alt: parsed.alt,
    callback: parsed.callback,
    fields: parsed.fields,
    key: parsed.key,
    oauthToken: parsed.oauthToken,
    prettyPrint: parsed.prettyPrint,
    quotaUser: parsed.quotaUser,
    uploadProtocol: parsed.uploadProtocol,
    uploadType: parsed.uploadType,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_budget",
      description: "Returns one Cloud Billing budget by resource name from GET /v1beta1/{name}.",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "billingbudgets.billingAccounts.budgets.get",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => client.getBudget(parsed.name, queryOf(parsed))),
    },
    {
      name: "delete_budget",
      description: "Deletes a Cloud Billing budget by resource name from DELETE /v1beta1/{name}.",
      method: "DELETE",
      path: "/v1beta1/{name}",
      operationId: "billingbudgets.billingAccounts.budgets.delete",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => client.deleteBudget(parsed.name, queryOf(parsed))),
    },
    {
      name: "patch_budget",
      description:
        "Updates a Cloud Billing budget and returns the updated budget from PATCH /v1beta1/{name}.",
      method: "PATCH",
      path: "/v1beta1/{name}",
      operationId: "billingbudgets.billingAccounts.budgets.patch",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, async (parsed) =>
          client.patchBudget(
            parsed.name,
            { budget: parsed.budget, updateMask: parsed.updateMask },
            queryOf(parsed)
          )
        ),
    },
    {
      name: "list_budgets",
      description:
        "Lists the budgets of a billing account with paging from GET /v1beta1/{parent}/budgets.",
      method: "GET",
      path: "/v1beta1/{parent}/budgets",
      operationId: "billingbudgets.billingAccounts.budgets.list",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.listBudgets(parsed.parent, {
            ...queryOf(parsed),
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            scope: parsed.scope,
          })
        ),
    },
    {
      name: "create_budget",
      description: "Creates a new Cloud Billing budget from POST /v1beta1/{parent}/budgets.",
      method: "POST",
      path: "/v1beta1/{parent}/budgets",
      operationId: "billingbudgets.billingAccounts.budgets.create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed) =>
          client.createBudget(parsed.parent, { budget: parsed.budget }, queryOf(parsed))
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
