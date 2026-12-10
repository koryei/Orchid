import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Jirafe Events API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-jirafe.com-2.0.0-swagger";
const SERVER_VERSION = "2.0.0";

const dateTime = z.string().min(1).describe("ISO-8601 date-time string");
const siteId = z.string().min(1).describe("ID of the site the event is sent to");

const attributeSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    value: z.string().min(1),
  })
  .strict();

const categorySchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
  })
  .strict();

const customerSchema = z
  .object({
    id: z.string().min(1),
    create_date: dateTime,
    change_date: dateTime,
    active_flag: z.boolean().optional(),
    company: z.string().optional(),
    cookies: z.object({}).passthrough().optional(),
    department: z.string().optional(),
    email: z.string().optional(),
    first_name: z.string().optional(),
    last_name: z.string().optional(),
    marketing_opt_in: z.boolean().optional(),
    name: z.string().optional(),
    phone: z.string().optional(),
    position: z.string().optional(),
  })
  .strict();

const employeeSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
  })
  .passthrough();

const productSchema = z
  .object({
    id: z.string().min(1),
    is_order: z.boolean(),
    is_sku: z.boolean(),
    code: z.string().min(1),
    create_date: dateTime,
    change_date: dateTime,
    ancestors: z.array(z.string()).optional(),
    attributes: z.array(attributeSchema).optional(),
    base_product: z
      .object({ code: z.string().optional(), id: z.string().optional(), name: z.string().optional() })
      .strict()
      .optional(),
    brand: z.string().optional(),
    catalog: z
      .object({ id: z.string().min(1), name: z.string().optional(), version_id: z.string().optional() })
      .strict()
      .optional(),
    categories: z.array(categorySchema).optional(),
    images: z.array(z.object({}).passthrough()).optional(),
    name: z.string().optional(),
    rating: z.number().optional(),
    urls: z
      .object({ admin: z.string().optional(), store: z.string().optional() })
      .strict()
      .optional(),
    vendors: z.array(z.object({ id: z.string().optional(), name: z.string().optional() }).strict()).optional(),
  })
  .strict();

const cartItemSchema = z
  .object({
    id: z.string().min(1),
    create_date: dateTime,
    change_date: dateTime,
    cart_item_number: z.string().min(1),
    quantity: z.number().int(),
    price: z.number().min(0),
    discount_price: z.number().min(0),
    product: productSchema,
  })
  .strict();

const visitSchema = z
  .object({
    visit_id: z.string().min(1),
    visitor_id: z.string().min(1),
    pageview_id: z.string().min(1),
    last_pageview_id: z.string().min(1),
  })
  .strict();

const cartSchema = z
  .object({
    id: z.string().min(1),
    create_date: dateTime,
    change_date: dateTime,
    subtotal: z.number(),
    total: z.number().min(0),
    total_tax: z.number().min(0),
    total_shipping: z.number().min(0),
    total_payment_cost: z.number().min(0),
    total_discounts: z.number().min(0),
    currency: z.string().min(1),
    customer: customerSchema,
    items: z.array(cartItemSchema),
    cart_id: z.string().optional(),
    cookies: z.object({}).passthrough().optional(),
    previous_items: z.array(cartItemSchema).optional(),
    visit: visitSchema.optional(),
  })
  .strict();

const orderItemSchema = z
  .object({
    id: z.string().min(1),
    create_date: dateTime,
    change_date: dateTime,
    order_item_number: z.string().min(1),
    quantity: z.number().int(),
    status: z.enum(["accepted", "cancelled"]),
    price: z.number().min(0),
    discount_price: z.number().min(0),
    product: productSchema,
  })
  .strict();

const orderSchema = z
  .object({
    order_number: z.string().min(1),
    customer: customerSchema,
    order_date: dateTime,
    create_date: dateTime,
    change_date: dateTime,
    status: z.literal("accepted"),
    subtotal: z.number(),
    total: z.number(),
    total_tax: z.number(),
    total_shipping: z.number(),
    total_payment_cost: z.number(),
    total_discounts: z.number(),
    currency: z.string().min(1),
    items: z.array(orderItemSchema).min(1),
    cart_id: z.string().optional(),
    previous_items: z.array(orderItemSchema).optional(),
  })
  .strict();

const orderCancelledSchema = z
  .object({
    order_number: z.string().min(1),
    cancel_date: dateTime,
    status: z.literal("cancelled"),
  })
  .strict();

const batchSchema = z
  .object({
    cart: z.array(cartSchema).optional(),
    category: z.array(categorySchema).optional(),
    customer: z.array(customerSchema).optional(),
    employee: z.array(employeeSchema).optional(),
    order: z.array(orderSchema).optional(),
    product: z.array(productSchema).optional(),
  })
  .strict();

function eventSchema<Body extends z.ZodTypeAny>(body: Body): z.ZodObject<{ siteId: z.ZodString; body: Body }> {
  return z.object({ siteId, body }).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
  const batchInput = eventSchema(batchSchema);
  const cartInput = eventSchema(cartSchema);
  const categoryInput = eventSchema(categorySchema);
  const customerInput = eventSchema(customerSchema);
  const orderInput = eventSchema(orderCancelledSchema);
  const productInput = eventSchema(productSchema);

  return [
    {
      name: "post_batch",
      description:
        "Send a batch of cart, category, customer, employee, order and product events for a site (POST /{siteId}/batch).",
      method: "POST",
      path: "/{siteId}/batch",
      operationId: "postBatch",
      inputSchema: batchInput,
      handler: (input) =>
        run(batchInput, input, async (parsed) => client.postBatch(parsed.siteId, parsed.body)),
    },
    {
      name: "post_cart",
      description: "Send a cart event, including its line items and customer, for a site (POST /{siteId}/cart).",
      method: "POST",
      path: "/{siteId}/cart",
      operationId: "postCart",
      inputSchema: cartInput,
      handler: (input) => run(cartInput, input, async (parsed) => client.postCart(parsed.siteId, parsed.body)),
    },
    {
      name: "post_category",
      description: "Send a category event for a site (POST /{siteId}/category).",
      method: "POST",
      path: "/{siteId}/category",
      operationId: "postCategory",
      inputSchema: categoryInput,
      handler: (input) =>
        run(categoryInput, input, async (parsed) => client.postCategory(parsed.siteId, parsed.body)),
    },
    {
      name: "post_customer",
      description: "Send a customer event for a site (POST /{siteId}/customer).",
      method: "POST",
      path: "/{siteId}/customer",
      operationId: "postCustomer",
      inputSchema: customerInput,
      handler: (input) =>
        run(customerInput, input, async (parsed) => client.postCustomer(parsed.siteId, parsed.body)),
    },
    {
      name: "post_order_cancelled",
      description: "Send an order cancellation event for a site (POST /{siteId}/order).",
      method: "POST",
      path: "/{siteId}/order",
      operationId: "postOrderCancelled",
      inputSchema: orderInput,
      handler: (input) =>
        run(orderInput, input, async (parsed) => client.postOrderCancelled(parsed.siteId, parsed.body)),
    },
    {
      name: "post_product",
      description: "Send a product event for a site (POST /{siteId}/product).",
      method: "POST",
      path: "/{siteId}/product",
      operationId: "postProduct",
      inputSchema: productInput,
      handler: (input) =>
        run(productInput, input, async (parsed) => client.postProduct(parsed.siteId, parsed.body)),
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
