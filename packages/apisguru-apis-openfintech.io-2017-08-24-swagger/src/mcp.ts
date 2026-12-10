import { z } from "zod";
import { ApiError, OrchidClient, type JsonApiResource } from "./client";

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

/** Semantic MCP server exposing every operation of the OpenFinTech.io API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-openfintech.io-2017-08-24-swagger";
const SERVER_VERSION = "2017-08-24";

const pageNumber = z.number().int().min(1).optional().describe("page[number] - current page number");
const pageSize = z.number().int().min(1).max(100).optional().describe("page[size] - page size");

const sortList = z
  .array(z.string().min(1))
  .optional()
  .describe("Sort fields; prefix with '-' for descending order");

const idParam = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[A-Za-z0-9._~:-]+$/, "IDs may only contain unreserved URL characters")
  .describe("Unique resource ID");

const filterString = (label: string) => z.string().min(1).optional().describe(label);

const pageShape = { pageNumber, pageSize };

const bankStatus = z.enum(["active", "liquidated", "problem", "deleted"]);
const currencyType = z.enum([
  "national",
  "digital",
  "virtual",
  "metal",
  "energy",
  "crypto",
  "code",
  "technical",
]);
const paymentCategory = z.enum([
  "card",
  "alternative",
  "wallet",
  "credit_cards",
  "debit_cards",
  "prepaid_cards",
  "check",
  "invoice",
  "bank_transaction",
  "direct_debits",
  "mobile_carrier_billing",
  "cash_on_delivery",
]);

const listParams = (extra: z.ZodRawShape) => z.object({ ...pageShape, ...extra }).strict();

const paymentInstrumentShape = {
  search: filterString("Full text search over id, name, code and category"),
  name: filterString("Filtering by name"),
  code: filterString("Filtering by code"),
  processorName: filterString("Filtering by processor name"),
  category: z.array(paymentCategory).optional().describe("Filtering by category"),
  sort: sortList,
};

const listSchemas = {
  banks: listParams({
    sortCode: filterString("Filtering by bank sort code"),
    code: filterString("Filtering by code"),
    status: z.union([bankStatus, z.array(bankStatus)]).optional().describe("Filtration by status"),
    sort: sortList,
  }),
  countries: listParams({
    region: z
      .array(z.enum(["africa", "americas", "asia", "europe", "oceania", "polar"]))
      .optional()
      .describe("Filtration by region"),
    subRegion: z.array(z.string().min(1)).optional().describe("Filtration by sub region"),
    sort: sortList,
  }),
  currencies: listParams({
    search: filterString("Full text search over name, code, type and categories"),
    codeIsoAlpha3: filterString("Filtering by ISO alpha3 code"),
    codeIsoNumeric3: z.number().int().optional().describe("Filtering by ISO numeric3 code"),
    codeEstandardsAlpha: filterString("Filtering by estandards code"),
    currencyType: z.array(currencyType).optional().describe("Filtration by currency type"),
    category: z.array(z.string().min(1)).optional().describe("Filtration by category"),
    sort: sortList,
  }),
  depositMethods: listParams(paymentInstrumentShape),
  exchangers: listParams({
    name: filterString("Filtering by name"),
    status: z
      .union([z.enum(["active", "blocked", "deleted"]), z.array(z.enum(["active", "blocked", "deleted"]))])
      .optional()
      .describe("Filtration by status"),
    sort: sortList,
  }),
  merchantIndustries: listParams({ name: filterString("Filtering by name") }),
  organizations: listParams({
    search: filterString("Full text search over id, name and code"),
    name: filterString("Filtering by name"),
    code: filterString("Filtering by code"),
    status: z
      .union([z.enum(["active", "blocked", "deleted"]), z.array(z.enum(["active", "blocked", "deleted"]))])
      .optional()
      .describe("Filtration by status"),
    industries: filterString("Filtering by industries"),
    sort: sortList,
  }),
  paymentMethods: listParams(paymentInstrumentShape),
  paymentProviders: listParams({
    search: filterString("Full text search over id, code and name"),
    name: filterString("Filtering by name"),
    code: filterString("Filtering by code"),
    types: z
      .array(z.enum(["distributor", "aggregator", "collector", "acquirer"]))
      .optional()
      .describe("Filtering by provider types"),
    salesChannels: z.array(z.string().min(1)).optional().describe("Filtering by sales channels"),
    features: z.array(z.string().min(1)).optional().describe("Filtering by supported features"),
    sort: sortList,
  }),
};

const idSchema = z.object({ id: idParam }).strict();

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

function collectionTool<Schema extends z.ZodTypeAny>(
  meta: { name: string; description: string; path: string; operationId: string },
  schema: Schema,
  call: (client: OrchidClient, parsed: z.infer<Schema>) => Promise<unknown>
): (client: OrchidClient) => McpTool {
  return (client) => ({
    name: meta.name,
    description: meta.description,
    method: "GET",
    path: meta.path,
    operationId: meta.operationId,
    inputSchema: schema,
    handler: (input) => run(schema, input, (parsed) => call(client, parsed)),
  });
}

function idTool(
  meta: { name: string; description: string; path: string; operationId: string },
  call: (client: OrchidClient, id: string) => Promise<JsonApiResource | unknown>
): (client: OrchidClient) => McpTool {
  return (client) => ({
    name: meta.name,
    description: meta.description,
    method: "GET",
    path: meta.path,
    operationId: meta.operationId,
    inputSchema: idSchema,
    handler: (input) => run(idSchema, input, (parsed) => call(client, parsed.id)),
  });
}

const TOOL_FACTORIES: readonly ((client: OrchidClient) => McpTool)[] = [
  collectionTool(
    {
      name: "list_banks",
      description: "List banks with optional status, code and sort_code filters.",
      path: "/banks",
      operationId: "listBanks",
    },
    listSchemas.banks,
    (client, p) => client.listBanks(p)
  ),
  idTool(
    {
      name: "get_bank",
      description: "Fetch a single bank by its unique ID.",
      path: "/banks/{id}",
      operationId: "getBank",
    },
    (client, id) => client.getBank(id)
  ),
  collectionTool(
    {
      name: "list_countries",
      description: "List all available countries with region and sub-region filters.",
      path: "/countries",
      operationId: "listCountries",
    },
    listSchemas.countries,
    (client, p) => client.listCountries(p)
  ),
  idTool(
    {
      name: "get_country",
      description: "Fetch a single country by its unique ID (ISO code).",
      path: "/countries/{id}",
      operationId: "getCountry",
    },
    (client, id) => client.getCountry(id)
  ),
  collectionTool(
    {
      name: "list_currencies",
      description: "List currencies filtered by type, category, ISO codes or full text search.",
      path: "/currencies",
      operationId: "listCurrencies",
    },
    listSchemas.currencies,
    (client, p) => client.listCurrencies(p)
  ),
  idTool(
    {
      name: "get_currency",
      description: "Fetch a single currency by its unique ID.",
      path: "/currencies/{id}",
      operationId: "getCurrency",
    },
    (client, id) => client.getCurrency(id)
  ),
  collectionTool(
    {
      name: "list_deposit_methods",
      description: "List deposit methods with category, code and processor filters.",
      path: "/deposit-methods",
      operationId: "listDepositMethods",
    },
    listSchemas.depositMethods,
    (client, p) => client.listDepositMethods(p)
  ),
  idTool(
    {
      name: "get_deposit_method",
      description: "Fetch a single deposit method by its unique ID.",
      path: "/deposit-methods/{id}",
      operationId: "getDepositMethod",
    },
    (client, id) => client.getDepositMethod(id)
  ),
  collectionTool(
    {
      name: "list_exchangers",
      description: "List exchange markets with name and status filters.",
      path: "/exchangers",
      operationId: "listExchangers",
    },
    listSchemas.exchangers,
    (client, p) => client.listExchangers(p)
  ),
  idTool(
    {
      name: "get_exchanger",
      description: "Fetch a single exchanger by its unique ID.",
      path: "/exchangers/{id}",
      operationId: "getExchanger",
    },
    (client, id) => client.getExchanger(id)
  ),
  collectionTool(
    {
      name: "list_merchant_industries",
      description: "List merchant industries (fields of activity) with an optional name filter.",
      path: "/merchant-industries",
      operationId: "listMerchantIndustries",
    },
    listSchemas.merchantIndustries,
    (client, p) => client.listMerchantIndustries(p)
  ),
  idTool(
    {
      name: "get_merchant_industry",
      description: "Fetch a single merchant industry by its unique ID.",
      path: "/merchant-industries/{id}",
      operationId: "getMerchantIndustry",
    },
    (client, id) => client.getMerchantIndustry(id)
  ),
  collectionTool(
    {
      name: "list_organizations",
      description: "List organizations with status, industry, code and search filters.",
      path: "/organizations",
      operationId: "listOrganizations",
    },
    listSchemas.organizations,
    (client, p) => client.listOrganizations(p)
  ),
  idTool(
    {
      name: "get_organization",
      description: "Fetch a single organization by its unique ID.",
      path: "/organizations/{id}",
      operationId: "getOrganization",
    },
    (client, id) => client.getOrganization(id)
  ),
  collectionTool(
    {
      name: "list_payment_methods",
      description: "List payment methods with category, code and processor filters.",
      path: "/payment-methods",
      operationId: "listPaymentMethods",
    },
    listSchemas.paymentMethods,
    (client, p) => client.listPaymentMethods(p)
  ),
  idTool(
    {
      name: "get_payment_method",
      description: "Fetch a single payment method by its unique ID.",
      path: "/payment-methods/{id}",
      operationId: "getPaymentMethod",
    },
    (client, id) => client.getPaymentMethod(id)
  ),
  collectionTool(
    {
      name: "list_payment_providers",
      description: "List payment service providers with type, channel and feature filters.",
      path: "/payment-providers",
      operationId: "listPaymentProviders",
    },
    listSchemas.paymentProviders,
    (client, p) => client.listPaymentProviders(p)
  ),
  idTool(
    {
      name: "get_payment_provider",
      description: "Fetch a single payment provider by its unique ID.",
      path: "/payment-providers/{id}",
      operationId: "getPaymentProvider",
    },
    (client, id) => client.getPaymentProvider(id)
  ),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_FACTORIES.map((factory) => factory(client));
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
