import { z } from "zod";
import {
  ApiError,
  CloudBillingClient,
  type ClientOptions,
  type EstimateCostScenarioResponse,
  type JsonObject,
  type ListBillingAccountServicesResponse,
  type ListBillingAccountSkuGroupsResponse,
  type ListPricesResponse,
  type ListSkuGroupsResponse,
  type ListSkuGroupSkusResponse,
  type Price,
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

/** Semantic MCP server exposing every operation of the Cloud Billing API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudbilling-v1beta-openapi";
const SERVER_VERSION = "v1beta";

/** Resource name such as `billingAccounts/012345-567890-ABCDEF`. */
const resourceName = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(255)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:/-]*$/, `${label} must be a resource name`)
    .describe(`${label} (example: ${example})`);

const pageSize = z
  .number()
  .int()
  .min(1)
  .max(5000)
  .optional()
  .describe("Maximum number of results to return (default 50, maximum 5000).");

const pageToken = z
  .string()
  .min(1)
  .optional()
  .describe("Page token from a previous call to retrieve the next page of results.");

const currencyCode = z
  .string()
  .min(3)
  .max(3)
  .regex(/^[A-Z]{3}$/, "currencyCode must be an ISO-4217 code")
  .optional()
  .describe("ISO-4217 currency code for the price. Defaults to USD.");

const commonQuery = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().min(1).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z.string().min(1).optional().describe("Selector for a partial response."),
  key: z.string().min(1).optional().describe("API key identifying your project."),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation."),
  quotaUser: z
    .string()
    .max(40)
    .optional()
    .describe("Opaque quota bucket for server-side applications (max 40 characters)."),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media."),
};

const costScenario = z
  .record(z.unknown())
  .describe("CostScenario payload: workloads, commitments and scenarioConfig to estimate.");

const listSkuGroupsSchema = z.object({ pageSize, pageToken, ...commonQuery }).strict();

const estimateForBillingAccountSchema = z
  .object({
    billingAccount: resourceName("billingAccount", "billingAccounts/012345-567890-ABCDEF"),
    costScenario,
    ...commonQuery,
  })
  .strict();

const getSkuPriceSchema = z
  .object({
    name: resourceName("name", "skus/AA95-CD31-42FE/price"),
    currencyCode,
    ...commonQuery,
  })
  .strict();

const listPricesSchema = z
  .object({
    parent: resourceName("parent", "skus/-"),
    currencyCode,
    pageSize,
    pageToken,
    ...commonQuery,
  })
  .strict();

const listServicesSchema = z
  .object({
    parent: resourceName("parent", "billingAccounts/012345-567890-ABCDEF"),
    pageSize,
    pageToken,
    ...commonQuery,
  })
  .strict();

const listBillingSkuGroupsSchema = z
  .object({
    parent: resourceName("parent", "billingAccounts/012345-567890-ABCDEF"),
    pageSize,
    pageToken,
    ...commonQuery,
  })
  .strict();

const listSkuGroupSkusSchema = z
  .object({
    parent: resourceName("parent", "skuGroups/0e6403d1-4694-44d2-a696-7a78b1a69301"),
    pageSize,
    pageToken,
    ...commonQuery,
  })
  .strict();

const estimateCostScenarioSchema = z.object({ costScenario, ...commonQuery }).strict();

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
export function createMcpTools(client: CloudBillingClient): readonly McpTool[] {
  return [
    {
      name: "list_sku_groups",
      description:
        "List all publicly listed SKU groups via GET /v1beta/skuGroups, with optional pageSize and pageToken pagination.",
      method: "GET",
      path: "/v1beta/skuGroups",
      operationId: "cloudbilling.skuGroups.list",
      inputSchema: listSkuGroupsSchema,
      handler: (input) =>
        run(listSkuGroupsSchema, input, async (parsed): Promise<ListSkuGroupsResponse> =>
          client.listSkuGroups(parsed)
        ),
    },
    {
      name: "estimate_cost_scenario_for_billing_account",
      description:
        "Use custom pricing in the estimate, using a CostScenario with a defined billingAccount, via POST /v1beta/{billingAccount}:estimateCostScenario.",
      method: "POST",
      path: "/v1beta/{billingAccount}:estimateCostScenario",
      operationId: "cloudbilling.billingAccounts.estimateCostScenario",
      inputSchema: estimateForBillingAccountSchema,
      handler: (input) =>
        run(estimateForBillingAccountSchema, input, async (parsed): Promise<EstimateCostScenarioResponse> => {
          const { billingAccount: account, costScenario: scenario, ...rest } = parsed;
          return client.estimateCostScenarioForBillingAccount(
            account,
            { costScenario: scenario },
            rest
          );
        }),
    },
    {
      name: "get_sku_price",
      description:
        "Get the latest price for a given SKU via GET /v1beta/{name}, where name has the form skus/{sku}/price.",
      method: "GET",
      path: "/v1beta/{name}",
      operationId: "cloudbilling.skus.price.get",
      inputSchema: getSkuPriceSchema,
      handler: (input) =>
        run(getSkuPriceSchema, input, async (parsed): Promise<Price> => {
          const { name: skuName, ...rest } = parsed;
          return client.getSkuPrice(skuName, rest);
        }),
    },
    {
      name: "list_prices",
      description:
        "List the latest prices for all SKUs via GET /v1beta/{parent}/prices. Use `-` as the SKU ID in parent to list every SKU.",
      method: "GET",
      path: "/v1beta/{parent}/prices",
      operationId: "cloudbilling.skus.prices.list",
      inputSchema: listPricesSchema,
      handler: (input) =>
        run(listPricesSchema, input, async (parsed): Promise<ListPricesResponse> => {
          const { parent: skuParent, ...rest } = parsed;
          return client.listPrices(skuParent, rest);
        }),
    },
    {
      name: "list_billing_account_services",
      description:
        "List services visible to a billing account via GET /v1beta/{parent}/services with parent billingAccounts/{billing_account}.",
      method: "GET",
      path: "/v1beta/{parent}/services",
      operationId: "cloudbilling.billingAccounts.services.list",
      inputSchema: listServicesSchema,
      handler: (input) =>
        run(listServicesSchema, input, async (parsed): Promise<ListBillingAccountServicesResponse> => {
          const { parent: account, ...rest } = parsed;
          return client.listBillingAccountServices(account, rest);
        }),
    },
    {
      name: "list_billing_account_sku_groups",
      description:
        "List SKU groups visible to a billing account via GET /v1beta/{parent}/skuGroups with parent billingAccounts/{billing_account}.",
      method: "GET",
      path: "/v1beta/{parent}/skuGroups",
      operationId: "cloudbilling.billingAccounts.skuGroups.list",
      inputSchema: listBillingSkuGroupsSchema,
      handler: (input) =>
        run(
          listBillingSkuGroupsSchema,
          input,
          async (parsed): Promise<ListBillingAccountSkuGroupsResponse> => {
            const { parent: account, ...rest } = parsed;
            return client.listBillingAccountSkuGroups(account, rest);
          }
        ),
    },
    {
      name: "list_sku_group_skus",
      description:
        "List all publicly listed SKUs contained by a SKU group via GET /v1beta/{parent}/skus with parent skuGroups/{sku_group}.",
      method: "GET",
      path: "/v1beta/{parent}/skus",
      operationId: "cloudbilling.skuGroups.skus.list",
      inputSchema: listSkuGroupSkusSchema,
      handler: (input) =>
        run(listSkuGroupSkusSchema, input, async (parsed): Promise<ListSkuGroupSkusResponse> => {
          const { parent: group, ...rest } = parsed;
          return client.listSkuGroupSkus(group, rest);
        }),
    },
    {
      name: "estimate_cost_scenario",
      description:
        "Estimate list prices using a CostScenario without a defined billingAccount via POST /v1beta:estimateCostScenario.",
      method: "POST",
      path: "/v1beta:estimateCostScenario",
      operationId: "cloudbilling.estimateCostScenario",
      inputSchema: estimateCostScenarioSchema,
      handler: (input) =>
        run(estimateCostScenarioSchema, input, async (parsed): Promise<EstimateCostScenarioResponse> => {
          const { costScenario: scenario, ...rest } = parsed;
          return client.estimateCostScenario({ costScenario: scenario } as JsonObject, rest);
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CloudBillingClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CloudBillingClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CloudBillingClient());

export type { ClientOptions };
