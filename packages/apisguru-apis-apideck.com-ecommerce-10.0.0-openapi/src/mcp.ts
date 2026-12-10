import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EcommerceCustomer,
  type EcommerceOrder,
  type EcommerceProduct,
  type EcommerceStore,
  type ItemResponse,
  type ListResponse,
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

/** Semantic MCP server exposing every operation of the Ecommerce API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apideck.com-ecommerce-10.0.0-openapi";
const SERVER_VERSION = "10.0.0";

const cursorSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Cursor to start from, taken from meta.cursors.next of a previous response");
const limitSchema = z
  .number()
  .int()
  .min(1)
  .max(200)
  .optional()
  .describe("Number of results to return, minimum 1, maximum 200, default 20");
const rawSchema = z.boolean().optional().describe("Include raw response, mostly for debugging");
const fieldsSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Comma separated field selection, e.g. id,updated_at,addresses.city");
const passThroughSchema = z
  .record(z.string())
  .optional()
  .describe("Unmapped key/values forwarded to the downstream connector as query parameters");
const serviceIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Connector service id override, e.g. shopify, sent as x-apideck-service-id");

const listShape = {
  cursor: cursorSchema,
  limit: limitSchema,
  raw: rawSchema,
  fields: fieldsSchema,
  passThrough: passThroughSchema,
  serviceId: serviceIdSchema,
};

const idSchema = z.string().min(1).describe("ID of the record you are acting upon");

const customersAllSchema = z
  .object({
    ...listShape,
    filterEmail: z.string().min(1).optional().describe("Customer email address to filter on"),
    filterPhoneNumber: z.string().min(1).optional().describe("Customer phone number to filter on"),
  })
  .strict();

const ordersAllSchema = z
  .object({
    ...listShape,
    filterEmail: z.string().min(1).optional().describe("Customer email address to filter on"),
  })
  .strict();

const productsAllSchema = z.object({ ...listShape }).strict();

const detailShape = {
  id: idSchema,
  raw: rawSchema,
  fields: fieldsSchema,
  serviceId: serviceIdSchema,
};

const customersOneSchema = z.object({ ...detailShape }).strict();
const ordersOneSchema = z.object({ ...detailShape }).strict();
const productsOneSchema = z.object({ ...detailShape }).strict();
const storesOneSchema = z
  .object({ raw: rawSchema, fields: fieldsSchema, serviceId: serviceIdSchema })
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

function callOptions(parsed: { serviceId?: string }): { headers: { serviceId?: string } } {
  return { headers: { serviceId: parsed.serviceId } };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "ecommerce_customers_all",
      description:
        "List customers from the connected ecommerce store, with cursor pagination, field selection and email/phone filters (GET /ecommerce/customers).",
      method: "GET",
      path: "/ecommerce/customers",
      operationId: "customersAll",
      inputSchema: customersAllSchema,
      handler: (input) =>
        run(
          customersAllSchema,
          input,
          async (parsed): Promise<ListResponse<EcommerceCustomer>> =>
            client.customersAll(
              {
                cursor: parsed.cursor,
                limit: parsed.limit,
                raw: parsed.raw,
                fields: parsed.fields,
                passThrough: parsed.passThrough,
                filter: { email: parsed.filterEmail, phone_number: parsed.filterPhoneNumber },
              },
              callOptions(parsed)
            )
        ),
    },
    {
      name: "ecommerce_customers_one",
      description: "Get a single customer by id from the connected ecommerce store (GET /ecommerce/customers/{id}).",
      method: "GET",
      path: "/ecommerce/customers/{id}",
      operationId: "customersOne",
      inputSchema: customersOneSchema,
      handler: (input) =>
        run(
          customersOneSchema,
          input,
          async (parsed): Promise<ItemResponse<EcommerceCustomer>> =>
            client.customersOne(
              parsed.id,
              { raw: parsed.raw, fields: parsed.fields },
              callOptions(parsed)
            )
        ),
    },
    {
      name: "ecommerce_orders_all",
      description:
        "List orders from the connected ecommerce store, with cursor pagination, field selection and an email filter (GET /ecommerce/orders).",
      method: "GET",
      path: "/ecommerce/orders",
      operationId: "ordersAll",
      inputSchema: ordersAllSchema,
      handler: (input) =>
        run(
          ordersAllSchema,
          input,
          async (parsed): Promise<ListResponse<EcommerceOrder>> =>
            client.ordersAll(
              {
                cursor: parsed.cursor,
                limit: parsed.limit,
                raw: parsed.raw,
                fields: parsed.fields,
                passThrough: parsed.passThrough,
                filter: { email: parsed.filterEmail },
              },
              callOptions(parsed)
            )
        ),
    },
    {
      name: "ecommerce_orders_one",
      description: "Get a single order by id, including line items and totals (GET /ecommerce/orders/{id}).",
      method: "GET",
      path: "/ecommerce/orders/{id}",
      operationId: "ordersOne",
      inputSchema: ordersOneSchema,
      handler: (input) =>
        run(
          ordersOneSchema,
          input,
          async (parsed): Promise<ItemResponse<EcommerceOrder>> =>
            client.ordersOne(parsed.id, { raw: parsed.raw, fields: parsed.fields }, callOptions(parsed))
        ),
    },
    {
      name: "ecommerce_products_all",
      description:
        "List products from the connected ecommerce store, with cursor pagination and field selection (GET /ecommerce/products).",
      method: "GET",
      path: "/ecommerce/products",
      operationId: "productsAll",
      inputSchema: productsAllSchema,
      handler: (input) =>
        run(
          productsAllSchema,
          input,
          async (parsed): Promise<ListResponse<EcommerceProduct>> =>
            client.productsAll(
              {
                cursor: parsed.cursor,
                limit: parsed.limit,
                raw: parsed.raw,
                fields: parsed.fields,
                passThrough: parsed.passThrough,
              },
              callOptions(parsed)
            )
        ),
    },
    {
      name: "ecommerce_products_one",
      description: "Get a single product by id, including variants and images (GET /ecommerce/products/{id}).",
      method: "GET",
      path: "/ecommerce/products/{id}",
      operationId: "productsOne",
      inputSchema: productsOneSchema,
      handler: (input) =>
        run(
          productsOneSchema,
          input,
          async (parsed): Promise<ItemResponse<EcommerceProduct>> =>
            client.productsOne(parsed.id, { raw: parsed.raw, fields: parsed.fields }, callOptions(parsed))
        ),
    },
    {
      name: "ecommerce_store_one",
      description: "Get the store metadata of the connected ecommerce store (GET /ecommerce/store).",
      method: "GET",
      path: "/ecommerce/store",
      operationId: "storesOne",
      inputSchema: storesOneSchema,
      handler: (input) =>
        run(
          storesOneSchema,
          input,
          async (parsed): Promise<ItemResponse<EcommerceStore>> =>
            client.storesOne({ raw: parsed.raw, fields: parsed.fields }, callOptions(parsed))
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
