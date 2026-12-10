import { z } from "zod";
import { ApiError, BrainbiClient, type ClientOptions, type JsonRecord } from "./client";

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

/** Semantic MCP server exposing every operation of the brainbi API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-brainbi.net-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const emailSchema = z
  .string()
  .min(3)
  .max(320)
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "email must look like user@example.com")
  .describe("Account email used on the brainbi.net platform");

const passwordSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Account password");

const urlSchema = z
  .string()
  .min(3)
  .max(2048)
  .regex(/^https?:\/\/[^\s]+$/i, "must be an http(s) URL")
  .describe("Absolute http(s) URL");

const listFilterSchema = z
  .object({
    filter: z
      .string()
      .max(512)
      .optional()
      .describe("Optional free-form filter forwarded as the query string of the resource"),
  })
  .strict();

const emptySchema = z.object({}).strict();

const scrapeSchema = z.object({ url: urlSchema }).strict();

const loginSchema = z.object({ email: emailSchema, password: passwordSchema }).strict();

const logoutSchema = z.object({ email: emailSchema }).strict();

const registerSchema = z
  .object({
    first_name: z.string().min(1).max(100).describe("First name of the account owner"),
    last_name: z.string().min(1).max(100).describe("Last name of the account owner"),
    company_name: z.string().min(1).max(200).describe("Company name"),
    shop_url: urlSchema.describe("URL of the shop"),
    email: emailSchema,
    store_name: z.string().min(1).max(200).describe("Name of the store"),
    store_url: urlSchema.describe("URL of the store"),
    password: passwordSchema,
    fromuser: z
      .string()
      .max(20)
      .optional()
      .describe("Source of the registration, always 1 for API registrations"),
  })
  .strict();

const wooCommerceSchema = registerSchema
  .extend({
    api_url: urlSchema.describe("Base URL of the WooCommerce installation"),
    consumer_key: z.string().min(1).max(256).describe("WooCommerce consumer key"),
    consumer_secret: z.string().min(1).max(256).describe("WooCommerce consumer secret"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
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

function filterQuery(parsed: { filter?: string }): Record<string, string> {
  return parsed.filter === undefined || parsed.filter.length === 0 ? {} : { filter: parsed.filter };
}

function deletedResult(resource: string): JsonRecord {
  return { deleted: resource };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: BrainbiClient): readonly McpTool[] {
  return [
    {
      name: "scrape_product_copy",
      description:
        "[BETA] Scrape the product copy of a shop page and return the analyzed pricing data (GET /api/analyze/pricing).",
      method: "GET",
      path: "/api/analyze/pricing",
      operationId: "[beta]ScrapeProductCopy",
      inputSchema: scrapeSchema,
      handler: (input) =>
        run(scrapeSchema, input, async (parsed) => client.scrapeProductCopy(parsed.url)),
    },
    {
      name: "customers",
      description: "List every customer currently saved in the account (GET /api/customers).",
      method: "GET",
      path: "/api/customers",
      operationId: "customers",
      inputSchema: listFilterSchema,
      handler: (input) =>
        run(listFilterSchema, input, async (parsed) => client.listCustomers(filterQuery(parsed))),
    },
    {
      name: "login_and_get_bearer_token",
      description:
        "Exchange the brainbi.net email and password for a bearer token; the token is stored on the client for later calls (POST /api/login).",
      method: "POST",
      path: "/api/login",
      operationId: "loginAndGetBearerToken",
      inputSchema: loginSchema,
      handler: (input) =>
        run(loginSchema, input, async (parsed) =>
          client.login({ email: parsed.email, password: parsed.password })
        ),
    },
    {
      name: "logout",
      description:
        "Invalidate the bearer token of the account and drop it from the client (POST /api/logout).",
      method: "POST",
      path: "/api/logout",
      operationId: "logout",
      inputSchema: logoutSchema,
      handler: (input) =>
        run(logoutSchema, input, async (parsed) => client.logout(parsed.email)),
    },
    {
      name: "orders",
      description: "List every order currently saved in the account (GET /api/orders).",
      method: "GET",
      path: "/api/orders",
      operationId: "orders",
      inputSchema: listFilterSchema,
      handler: (input) =>
        run(listFilterSchema, input, async (parsed) => client.listOrders(filterQuery(parsed))),
    },
    {
      name: "orders1",
      description: "Delete the order resource 1137 of the account (DELETE /api/orders/1137).",
      method: "DELETE",
      path: "/api/orders/1137",
      operationId: "orders1",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async () => {
          await client.deleteOrder();
          return deletedResult("order/1137");
        }),
    },
    {
      name: "products",
      description: "List every product currently saved in the account (GET /api/products).",
      method: "GET",
      path: "/api/products",
      operationId: "products",
      inputSchema: listFilterSchema,
      handler: (input) =>
        run(listFilterSchema, input, async (parsed) => client.listProducts(filterQuery(parsed))),
    },
    {
      name: "products1",
      description: "Delete the product resource 1137 of the account (DELETE /api/products/1137).",
      method: "DELETE",
      path: "/api/products/1137",
      operationId: "products1",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async () => {
          await client.deleteProduct();
          return deletedResult("product/1137");
        }),
    },
    {
      name: "register",
      description:
        "Create a brainbi account from the owner, company and store details and get a bearer token (POST /api/register).",
      method: "POST",
      path: "/api/register",
      operationId: "register",
      inputSchema: registerSchema,
      handler: (input) => run(registerSchema, input, async (parsed) => client.register(parsed)),
    },
    {
      name: "register_and_create_store_connection_for_woo_commerce",
      description:
        "Register an account and immediately connect a WooCommerce store with its consumer key and secret (POST /api/register_woocommerce).",
      method: "POST",
      path: "/api/register_woocommerce",
      operationId: "registerAndCreateStoreConnectionForWooCommerce",
      inputSchema: wooCommerceSchema,
      handler: (input) =>
        run(wooCommerceSchema, input, async (parsed) => client.registerWooCommerce(parsed)),
    },
    {
      name: "rules",
      description: "List every pricing rule currently saved in the account (GET /api/rule).",
      method: "GET",
      path: "/api/rule",
      operationId: "rules",
      inputSchema: listFilterSchema,
      handler: (input) =>
        run(listFilterSchema, input, async (parsed) => client.listRules(filterQuery(parsed))),
    },
    {
      name: "rule_data",
      description:
        "List every stored data point of pricing rule 1 (GET /api/rule/ruleData/1).",
      method: "GET",
      path: "/api/rule/ruleData/1",
      operationId: "ruleData",
      inputSchema: listFilterSchema,
      handler: (input) =>
        run(listFilterSchema, input, async (parsed) => client.ruleData(filterQuery(parsed))),
    },
    {
      name: "rule_data_latest",
      description:
        "Read only the latest stored data point of pricing rule 1 (GET /api/rule/ruleData/1/latest).",
      method: "GET",
      path: "/api/rule/ruleData/1/latest",
      operationId: "ruleDataLatest",
      inputSchema: listFilterSchema,
      handler: (input) =>
        run(listFilterSchema, input, async (parsed) => client.ruleDataLatest(filterQuery(parsed))),
    },
    {
      name: "seo_latest_rankings",
      description: "List the latest SEO rankings stored for the account (GET /api/seo/ranking/latest).",
      method: "GET",
      path: "/api/seo/ranking/latest",
      operationId: "seoLatestRankings",
      inputSchema: listFilterSchema,
      handler: (input) =>
        run(listFilterSchema, input, async (parsed) => client.seoLatestRankings(filterQuery(parsed))),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: BrainbiClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new BrainbiClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new BrainbiClient());

export type { ClientOptions };
