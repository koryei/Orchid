import { z } from "zod";
import {
  ApiError,
  PricingHubClient,
  type ClientOptions,
  type ConfigExternalPriceSourceResponse,
  type GetPricesResponse,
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

/** Semantic MCP server exposing every operation of the Pricing Hub API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vtex.local-pricing-hub-1.0-openapi";
const SERVER_VERSION = "1.0";

const itemSchema = z
  .object({
    index: z.number().int().describe("Index of the item at Checkout's cart, unique in the array"),
    skuId: z.string().min(1).describe("SKU ID of the item that will be priced"),
    quantity: z.number().int().min(1).describe("Amount of items that will be priced"),
    brandId: z.string().min(1).describe("Brand ID for the item"),
    sellerId: z.string().min(1).describe("Seller ID for the item"),
    priceTableIds: z.array(z.string()).describe("Price table IDs used to compute the price"),
    categoriesIds: z.array(z.string()).describe("Category IDs used to compute the price"),
  })
  .strict();

const pricesSchema = z
  .object({
    accountName: z.string().min(1).describe("Name of the VTEX account, used as part of the URL"),
    body: z
      .object({
        items: z.array(itemSchema).min(1).describe("Items that are to be priced by Pricing Hub"),
        salesChannel: z.string().min(1).describe("Represents Checkout's sales channel"),
        email: z.string().describe("Customer's email address; empty string when absent"),
        UtmCampaign: z.string().optional().describe("Campaign name (utm_campaign)"),
        UtmInternalCampaign: z.string().optional().describe("Internal campaign name (utmi_cp)"),
        UtmMedium: z.string().optional().describe("Traffic medium (utm_medium)"),
        UtmSource: z.string().optional().describe("Traffic source (utm_source)"),
      })
      .strict()
      .describe("GetPricesRequestObject payload"),
    appKey: z.string().min(1).optional().describe("App key overriding the client credential"),
    appToken: z.string().min(1).optional().describe("App token overriding the client credential"),
  })
  .strict();

const configSchema = z
  .object({
    an: z.string().min(1).optional().describe("Name of the VTEX account"),
    body: z
      .object({
        appName: z.string().min(1).describe("Name of the app that talks to the external pricing source"),
        active: z
          .boolean()
          .optional()
          .describe("Whether the external price source is active; defaults to false"),
      })
      .strict()
      .describe("ConfigExternalPriceSourceRequest payload"),
    appKey: z.string().min(1).optional().describe("App key overriding the client credential"),
    appToken: z.string().min(1).optional().describe("App token overriding the client credential"),
  })
  .strict();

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: PricingHubClient): readonly McpTool[] {
  return [
    {
      name: "get_prices",
      description:
        "Retrieve and apply prices for the items passed in the request body (POST /api/pricing-hub/prices). Pricing Hub picks the pricing method per item and fetches each price.",
      method: "POST",
      path: "/api/pricing-hub/prices",
      operationId: "getPrices",
      inputSchema: pricesSchema,
      handler: (input) =>
        run(pricesSchema, input, async (parsed): Promise<GetPricesResponse> =>
          client.getPrices(parsed.body, {
            accountName: parsed.accountName,
            appKey: parsed.appKey,
            appToken: parsed.appToken,
          })
        ),
    },
    {
      name: "config_external_price_source",
      description:
        "Set up an external price source in Pricing Hub and activate or deactivate it for an account (PUT /config).",
      method: "PUT",
      path: "/config",
      operationId: "ConfigExternalPriceSource",
      inputSchema: configSchema,
      handler: (input) =>
        run(configSchema, input, async (parsed): Promise<ConfigExternalPriceSourceResponse> =>
          client.configExternalPriceSource(
            parsed.body,
            { account: parsed.an, appKey: parsed.appKey, appToken: parsed.appToken }
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PricingHubClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PricingHubClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PricingHubClient());

export type { ClientOptions };
