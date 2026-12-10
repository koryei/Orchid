import { z } from "zod";
import {
  ApiError,
  ChangeClient,
  type CarbonCalculation,
  type CarbonStats,
  type ClientOptions,
  type Donation,
  type DonationPage,
  type Nonprofit,
  type NonprofitPage,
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

/** Semantic MCP server exposing every operation of the CHANGE API v1. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-change.local-v1-openapi";
const SERVER_VERSION = "v1";

const emptySchema = z.object({}).strict();

const carbonCalculateSchema = z
  .object({
    origin_address: z.number().optional().describe("Origin zip code (US only) of the shipment."),
    destination_address: z
      .number()
      .optional()
      .describe("Destination zip code (US only) of the shipment."),
    distance_mi: z
      .number()
      .optional()
      .describe("Total distance in miles; replaces origin and destination addresses."),
    weight_lb: z.number().describe("Total weight of the shipment in pounds."),
    transportation_method: z
      .enum(["air", "truck", "rail", "sea"])
      .optional()
      .describe("Primary transportation method of the shipment."),
  })
  .strict();

const carbonStatsSchema = z
  .object({
    id: z
      .number()
      .optional()
      .describe("Donation id; when omitted, aggregate CarbonFund stats are returned."),
  })
  .strict();

const createDonationSchema = z
  .object({
    amount: z.string().min(1).describe("Donation amount in cents, e.g. \"500\" for $5.00."),
    nonprofit_id: z.string().min(1).describe("Id of a nonprofit in the CHANGE network."),
    funding_source: z
      .enum(["merchant", "customer"])
      .describe("Source of the donation funds; use customer when collecting from a customer."),
    zip_code: z.string().optional().describe("Customer zip code to unlock geographic insights."),
  })
  .strict();

const cryptoCalculateSchema = z
  .object({
    count: z.number().optional().describe("Number of transactions to offset."),
    currency: z.enum(["eth", "btc"]).describe("Currency of the transaction."),
  })
  .strict();

const donationIndexSchema = z
  .object({
    page: z.number().optional().describe("Page to return; 30 donations per page."),
  })
  .strict();

const donationShowSchema = z
  .object({
    id: z.string().min(1).describe("Id of the donation to retrieve."),
  })
  .strict();

const nonprofitListSchema = z
  .object({
    name: z.string().optional().describe("Name fragment to search for."),
    page: z.number().optional().describe("Page to return; up to 30 nonprofits per page."),
  })
  .strict();

const nonprofitShowSchema = z
  .object({
    id: z.string().min(1).describe("Id of the nonprofit to retrieve."),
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
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ChangeClient): readonly McpTool[] {
  return [
    {
      name: "calculate_shipping_carbon_offset",
      description:
        "Calculate the donation amount to CarbonFund needed to offset a physical shipment by weight, transport method and distance (GET /api/v1/donations/carbon_calculate).",
      method: "GET",
      path: "/api/v1/donations/carbon_calculate",
      operationId: "calculateShippingCarbonOffset",
      inputSchema: carbonCalculateSchema,
      handler: (input) =>
        run(carbonCalculateSchema, input, async (parsed): Promise<CarbonCalculation> =>
          client.calculateCarbonOffset(parsed)
        ),
    },
    {
      name: "get_carbon_offset_stats",
      description:
        "Measure carbon offset impact in relatable terms for one CarbonFund donation or for all of them (GET /api/v1/donations/carbon_stats).",
      method: "GET",
      path: "/api/v1/donations/carbon_stats",
      operationId: "getCarbonOffsetStats",
      inputSchema: carbonStatsSchema,
      handler: (input) =>
        run(carbonStatsSchema, input, async (parsed): Promise<CarbonStats> =>
          client.getCarbonStats(parsed)
        ),
    },
    {
      name: "create_donation",
      description:
        "Create a donation to any nonprofit in the CHANGE network; CHANGE bills you monthly and pays out the nonprofit (POST /api/v1/donations/create).",
      method: "POST",
      path: "/api/v1/donations/create",
      operationId: "createDonation",
      inputSchema: createDonationSchema,
      handler: (input) =>
        run(createDonationSchema, input, async (parsed): Promise<Donation> =>
          client.createDonation(parsed)
        ),
    },
    {
      name: "calculate_crypto_carbon_offset",
      description:
        "Calculate the donation amount to CarbonFund needed to offset cryptocurrency transactions (GET /api/v1/donations/crypto_calculate).",
      method: "GET",
      path: "/api/v1/donations/crypto_calculate",
      operationId: "calculateCryptoCarbonOffset",
      inputSchema: cryptoCalculateSchema,
      handler: (input) =>
        run(cryptoCalculateSchema, input, async (parsed): Promise<CarbonCalculation> =>
          client.calculateCryptoOffset(parsed)
        ),
    },
    {
      name: "list_donations",
      description:
        "List donations you previously made, most recent first, 30 per page (GET /api/v1/donations/index).",
      method: "GET",
      path: "/api/v1/donations/index",
      operationId: "listDonations",
      inputSchema: donationIndexSchema,
      handler: (input) =>
        run(donationIndexSchema, input, async (parsed): Promise<DonationPage> =>
          client.listDonations(parsed)
        ),
    },
    {
      name: "get_donation",
      description: "Retrieve the details of one donation you made (GET /api/v1/donations/show).",
      method: "GET",
      path: "/api/v1/donations/show",
      operationId: "getDonation",
      inputSchema: donationShowSchema,
      handler: (input) =>
        run(donationShowSchema, input, async (parsed): Promise<Donation> =>
          client.getDonation(parsed)
        ),
    },
    {
      name: "search_nonprofits",
      description:
        "Search nonprofits by name, paginated at 30 per page (GET /api/v1/nonprofits/list).",
      method: "GET",
      path: "/api/v1/nonprofits/list",
      operationId: "searchNonprofits",
      inputSchema: nonprofitListSchema,
      handler: (input) =>
        run(nonprofitListSchema, input, async (parsed): Promise<NonprofitPage> =>
          client.searchNonprofits(parsed)
        ),
    },
    {
      name: "get_nonprofit",
      description: "Retrieve information for one nonprofit (GET /api/v1/nonprofits/show).",
      method: "GET",
      path: "/api/v1/nonprofits/show",
      operationId: "getNonprofit",
      inputSchema: nonprofitShowSchema,
      handler: (input) =>
        run(nonprofitShowSchema, input, async (parsed): Promise<Nonprofit> =>
          client.getNonprofit(parsed)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ChangeClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ChangeClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ChangeClient());

export type { ClientOptions };
