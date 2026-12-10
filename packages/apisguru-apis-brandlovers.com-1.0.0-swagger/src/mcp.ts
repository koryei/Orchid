import { z } from "zod";
import {
  ApiError,
  BrandLoversClient,
  type ClientOptions,
  type GetOrders,
  type GetProductsResponse,
  type GetProductsStatusSelling,
  type GetOrdersShipments,
  type GetSellerProductsStatus,
  type GetTicketMessages,
  type GetTickets,
  type GetProduct,
  type Order,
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

/** Semantic MCP server exposing every operation of the BrandLovers Marketplace API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-brandlovers.com-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

// --------------------------------------------------------------------------
// Reusable Zod field groups
// --------------------------------------------------------------------------

const authField = {
  authorization: z
    .string()
    .min(1)
    .optional()
    .describe("Authorization token overriding the token configured on the client"),
};

const pageFields = {
  offset: z.number().int().min(0).optional().describe("Number of items to skip, the list starts at zero"),
  limit: z.number().int().min(1).optional().describe("Number of items to return"),
};

const orderIdField = z.string().min(1).describe("Unique order Id");
const skuSellerIdField = z.string().min(1).describe("Unique Product Id (SKU) in the seller system");
const ticketIdField = z.string().min(1).describe("Trouble ticket unique Id");

// --------------------------------------------------------------------------
// Reusable Zod request-body schemas
// --------------------------------------------------------------------------

const orderItemReferenceSchema = z
  .object({
    skuSellerId: z.string().min(1).describe("Seller product SKU that will be updated"),
    quantity: z.number().int().min(1).describe("Quantity of items"),
  })
  .strict();

const courierSchema = z
  .object({
    name: z.string().min(1).describe("Courier name"),
    taxID: z.string().optional().describe("Courier tax Id, for example CNPJ"),
  })
  .strict();

const invoiceSchema = z
  .object({
    number: z.string().describe("Invoice number"),
    serie: z.string().describe("Invoice serie"),
    accessKey: z.string().describe("44 digit invoice access key"),
    cnpj: z.string().optional(),
    issuedAt: z.string().optional().describe("ISO-8601 issue date-time"),
    linkDanfe: z.string().optional(),
    linkXml: z.string().optional(),
  })
  .strict();

const trackingRefundSchema = z
  .object({
    items: z.array(orderItemReferenceSchema).min(1).describe("Items affected by this shipment event"),
    info: z.string().describe("Additional information about this shipment"),
    courier: courierSchema.optional(),
    cte: z.string().optional().describe("Electronic transport knowledge document"),
    number: z.string().optional().describe("Tracking Id in the courier"),
    occurredAt: z.string().optional().describe("ISO-8601 date-time of the occurrence"),
    sellerShipmentId: z.string().min(1).optional().describe("Unique seller shipment Id"),
    tranckingUrl: z.string().optional().describe("Courier tracking URL"),
  })
  .strict();

const shipmentStatusSchema = z
  .object({
    items: z.array(z.string().min(1)).min(1).describe("Order item Ids updated by this shipment"),
    occurredAt: z.string().describe("ISO-8601 date-time of the occurrence"),
    sellerShipmentId: z.string().min(1).describe("Unique seller shipment Id"),
    courier: courierSchema,
    invoice: invoiceSchema,
    cte: z.string().optional(),
    number: z.string().optional().describe("Shipment Id in the courier system"),
    trackingUrl: z.string().optional(),
  })
  .strict();

const orderShipmentSchema = z
  .object({
    courier: courierSchema.optional(),
    cte: z.string().optional(),
    invoice: invoiceSchema.optional(),
    items: z.array(orderItemReferenceSchema).optional(),
    number: z.string().optional(),
    occurredAt: z.string().optional(),
    order: z.string().optional().describe("Order unique Id"),
    sellerShipmentId: z.string().optional(),
    status: z.string().optional(),
    trackingUrl: z.string().optional(),
  })
  .strict();

const ordersShipmentsSchema = z
  .object({
    shipments: z.array(orderShipmentSchema).optional().describe("List of shipments to be updated"),
  })
  .strict();

const productAttributeSchema = z.object({ name: z.string().min(1), value: z.string() }).strict();

const priceSchema = z
  .object({
    default: z.number().int().min(0).describe("MSRP price in cents"),
    offer: z.number().int().min(0).describe("Offer price in cents"),
  })
  .strict();

const dimensionsSchema = z
  .object({
    weight: z.number().int().min(0).describe("Weight in grams"),
    length: z.number().int().min(0).describe("Length in millimeters"),
    width: z.number().int().min(0).describe("Width in millimeters"),
    height: z.number().int().min(0).describe("Height in millimeters"),
  })
  .strict();

const giftWrapSchema = z
  .object({
    available: z.boolean(),
    value: z.number().int().min(0).describe("Gift wrap price in cents"),
    messageSupport: z.boolean().optional(),
  })
  .strict();

const productSchema = z
  .object({
    skuSellerId: skuSellerIdField,
    title: z.string().min(1),
    description: z.string(),
    brand: z.string().min(1),
    price: priceSchema,
    categories: z.array(z.string()),
    stock: z.number().int().min(0),
    images: z.array(z.string()),
    attributes: z.array(productAttributeSchema),
    dimensions: dimensionsSchema.optional(),
    giftWrap: giftWrapSchema.optional(),
    gtin: z.array(z.string()).optional(),
    productGroupId: z.string().optional(),
    productId: z.string().optional(),
    videos: z.array(z.string()).optional(),
  })
  .strict();

const productUpdateSchema = z
  .object({
    skuSellerId: skuSellerIdField,
    attributes: z.array(productAttributeSchema).optional(),
    brand: z.string().optional(),
    categories: z.array(z.string()).optional(),
    description: z.string().optional(),
    dimensions: dimensionsSchema.optional(),
    giftWrap: giftWrapSchema.optional(),
    gtin: z.array(z.string()).optional(),
    images: z.array(z.string()).optional(),
    price: priceSchema.optional(),
    productGroupId: z.string().optional(),
    productId: z.string().optional(),
    stock: z.number().int().min(0).optional(),
    title: z.string().optional(),
    videos: z.array(z.string()).optional(),
  })
  .strict();

const stockSchema = z
  .object({
    quantity: z.number().int().min(0).describe("Stock available"),
    crossDockingTime: z.number().int().min(0).optional().describe("Preparation time in seconds"),
  })
  .strict();

const sellerItemStatusSchema = z
  .object({ active: z.boolean().describe("True enables the product for sale, false disables it") })
  .strict();

const sellerItemPricesSchema = z.object({ skuSellerId: skuSellerIdField, price: priceSchema }).strict();

const productStatusUpdateSchema = z.object({ skuSellerId: skuSellerIdField, active: z.boolean() }).strict();

const productStockSchema = z
  .object({ skuSellerId: skuSellerIdField, stocks: z.array(stockSchema).min(1) })
  .strict();

const customerReferenceSchema = z
  .object({ name: z.string().optional(), phoneNumber: z.string().optional() })
  .strict();

const newTicketMessageSchema = z
  .object({
    visibility: z.string().min(1).describe("CUSTOMER or INTERNAL"),
    body: z.string().min(1).describe("Message text"),
  })
  .strict();

const newTicketSchema = z
  .object({
    orderId: z.string().min(1).describe("Order Id this ticket belongs to"),
    from: z.string().min(1).describe("Friendly name of the sender"),
    body: z.string().min(1).describe("Message to the customer"),
    type: z.string().min(1).describe("Trouble ticket type"),
    customer: customerReferenceSchema.optional(),
    description: z.string().optional(),
    message: newTicketMessageSchema.optional(),
  })
  .strict();

const ticketStatusSchema = z
  .object({ ticketStatus: z.string().min(1).describe("REOPENED or CLOSED") })
  .strict();

// --------------------------------------------------------------------------
// Input schemas: path + query + optional auth override
// --------------------------------------------------------------------------

const readOrderSchema = z.object({ orderId: orderIdField, ...authField }).strict();
const trackingRefundInput = z.object({ orderId: orderIdField, body: trackingRefundSchema, ...authField }).strict();
const shipmentStatusInput = z.object({ orderId: orderIdField, body: shipmentStatusSchema, ...authField }).strict();
const listQuerySchema = z.object({ ...pageFields, ...authField }).strict();
const shipmentQuerySchema = z
  .object({ status: z.string().optional().describe("Filter by shipment status"), ...pageFields, ...authField })
  .strict();
const shippedQuerySchema = z
  .object({
    status: z.enum(["NEW", "APPROVED", "DECLINED", "PENDING"]).optional().describe("Filter by product status"),
    ...pageFields,
    ...authField,
  })
  .strict();
const bulkShipmentsInput = z.object({ body: ordersShipmentsSchema, ...authField }).strict();
const readProductSchema = z.object({ skuSellerId: skuSellerIdField, ...authField }).strict();

const productBodyInput = z.object({ body: productSchema, ...authField }).strict();
const productUpdateInput = z
  .object({ skuSellerId: skuSellerIdField, body: productUpdateSchema, ...authField })
  .strict();
const priceBodyInput = z.object({ skuSellerId: skuSellerIdField, body: priceSchema, ...authField }).strict();
const statusBodyInput = z
  .object({ skuSellerId: skuSellerIdField, body: sellerItemStatusSchema, ...authField })
  .strict();
const stockBodyInput = z.object({ skuSellerId: skuSellerIdField, body: stockSchema, ...authField }).strict();
const productsBodyInput = z.object({ body: z.array(productSchema).min(1), ...authField }).strict();
const pricesBodyInput = z.object({ body: z.array(sellerItemPricesSchema).min(1), ...authField }).strict();
const statusesBodyInput = z.object({ body: z.array(productStatusUpdateSchema).min(1), ...authField }).strict();
const stocksBodyInput = z.object({ body: z.array(productStockSchema).min(1), ...authField }).strict();
const ticketBodyInput = z.object({ body: newTicketSchema, ...authField }).strict();
const ticketMessageInput = z
  .object({ ticketId: ticketIdField, body: newTicketMessageSchema, ...authField })
  .strict();
const ticketMessagesQuery = z.object({ ticketId: ticketIdField, ...pageFields, ...authField }).strict();
const ticketStatusInput = z.object({ ticketId: ticketIdField, body: ticketStatusSchema, ...authField }).strict();
const ticketsQuery = z
  .object({
    status: z.enum(["OPEN", "REOPENED", "CLOSED"]).optional().describe("Filter by ticket status"),
    ...pageFields,
    ...authField,
  })
  .strict();

// --------------------------------------------------------------------------
// Result helpers
// --------------------------------------------------------------------------

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "OK" : typeof data === "string" ? data : JSON.stringify(data);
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

// --------------------------------------------------------------------------
// Tool catalogue
// --------------------------------------------------------------------------

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: BrandLoversClient): readonly McpTool[] {
  const tools: McpTool[] = [
    {
      name: "get_order",
      description: "Returns all details of a single order, including last status and shipped items.",
      method: "GET",
      path: "/order/{orderId}",
      operationId: "getOrder",
      inputSchema: readOrderSchema,
      handler: (input) =>
        run(readOrderSchema, input, async (p): Promise<Order> => client.getOrder(p.orderId, p)),
    },
    {
      name: "cancel_shipment",
      description: "Confirm shipment cancellation requested by the customer or report a delivery failure.",
      method: "POST",
      path: "/order/{orderId}/shipment/cancel",
      operationId: "cancelShipment",
      inputSchema: trackingRefundInput,
      handler: (input) =>
        run(trackingRefundInput, input, async (p) => client.cancelShipment(p.orderId, p.body, p)),
    },
    {
      name: "confirm_shipment_delivered",
      description: "Confirms that a shipment was delivered, informing the quantity of delivered items.",
      method: "POST",
      path: "/order/{orderId}/shipment/delivered",
      operationId: "confirmShipmentDelivered",
      inputSchema: shipmentStatusInput,
      handler: (input) =>
        run(shipmentStatusInput, input, async (p) => client.confirmShipmentDelivered(p.orderId, p.body, p)),
    },
    {
      name: "confirm_shipment_exchange",
      description: "Confirms an item exchange after a delivery failure or a customer request.",
      method: "POST",
      path: "/order/{orderId}/shipment/exchange",
      operationId: "confirmShipmentExchange",
      inputSchema: trackingRefundInput,
      handler: (input) =>
        run(trackingRefundInput, input, async (p) => client.confirmShipmentExchange(p.orderId, p.body, p)),
    },
    {
      name: "confirm_shipment_return",
      description: "Returns and refunds items of an order, listing every item and applicable quantity.",
      method: "POST",
      path: "/order/{orderId}/shipment/return",
      operationId: "confirmShipmentReturn",
      inputSchema: trackingRefundInput,
      handler: (input) =>
        run(trackingRefundInput, input, async (p) => client.confirmShipmentReturn(p.orderId, p.body, p)),
    },
    {
      name: "mark_shipment_sent",
      description: "Updates an order with shipment information for a single or multiple shipments.",
      method: "POST",
      path: "/order/{orderId}/shipment/sent",
      operationId: "markShipmentSent",
      inputSchema: shipmentStatusInput,
      handler: (input) =>
        run(shipmentStatusInput, input, async (p) => client.markShipmentSent(p.orderId, p.body, p)),
    },
    {
      name: "list_orders",
      description: "Returns a paginated list of orders for this seller, ordered by dateCreated.",
      method: "GET",
      path: "/orders",
      operationId: "listOrders",
      inputSchema: listQuerySchema,
      handler: (input) => run(listQuerySchema, input, async (p): Promise<GetOrders> => client.listOrders(p, p)),
    },
    {
      name: "list_delivered_shipments",
      description: "Returns a paginated list of shipments, newest first, optionally filtered by status.",
      method: "GET",
      path: "/orders/shipments/delivered",
      operationId: "listDeliveredShipments",
      inputSchema: shipmentQuerySchema,
      handler: (input) =>
        run(shipmentQuerySchema, input, async (p): Promise<GetOrdersShipments> =>
          client.listDeliveredShipments(p, p)
        ),
    },
    {
      name: "bulk_update_delivered_shipments",
      description: "Bulk update of order shipment status to delivered.",
      method: "POST",
      path: "/orders/shipments/delivered",
      operationId: "bulkUpdateDeliveredShipments",
      inputSchema: bulkShipmentsInput,
      handler: (input) =>
        run(bulkShipmentsInput, input, async (p) => client.bulkUpdateDeliveredShipments(p.body, p)),
    },
    {
      name: "list_shipped_shipments",
      description: "Returns a paginated list of shipped shipments, optionally filtered by product status.",
      method: "GET",
      path: "/orders/shipments/shipped",
      operationId: "listShippedShipments",
      inputSchema: shippedQuerySchema,
      handler: (input) =>
        run(shippedQuerySchema, input, async (p): Promise<GetOrdersShipments> => client.listShippedShipments(p, p)),
    },
    {
      name: "bulk_update_shipped_shipments",
      description: "Bulk update of order shipment status to shipped.",
      method: "POST",
      path: "/orders/shipments/shipped",
      operationId: "bulkUpdateShippedShipments",
      inputSchema: bulkShipmentsInput,
      handler: (input) =>
        run(bulkShipmentsInput, input, async (p) => client.bulkUpdateShippedShipments(p.body, p)),
    },
    {
      name: "list_approved_orders",
      description: "Returns approved orders, which must be fulfilled immediately.",
      method: "GET",
      path: "/orders/status/approved",
      operationId: "listApprovedOrders",
      inputSchema: listQuerySchema,
      handler: (input) =>
        run(listQuerySchema, input, async (p): Promise<GetOrders> => client.listApprovedOrders(p, p)),
    },
    {
      name: "list_canceled_orders",
      description: "Returns canceled orders, which must not be fulfilled.",
      method: "GET",
      path: "/orders/status/canceled",
      operationId: "listCanceledOrders",
      inputSchema: listQuerySchema,
      handler: (input) =>
        run(listQuerySchema, input, async (p): Promise<GetOrders> => client.listCanceledOrders(p, p)),
    },
    {
      name: "list_delivered_orders",
      description: "Returns orders successfully delivered for this seller.",
      method: "GET",
      path: "/orders/status/delivered",
      operationId: "listDeliveredOrders",
      inputSchema: listQuerySchema,
      handler: (input) =>
        run(listQuerySchema, input, async (p): Promise<GetOrders> => client.listDeliveredOrders(p, p)),
    },
    {
      name: "list_new_orders",
      description: "Returns new orders, which must not be fulfilled before they are approved.",
      method: "GET",
      path: "/orders/status/new",
      operationId: "listNewOrders",
      inputSchema: listQuerySchema,
      handler: (input) => run(listQuerySchema, input, async (p): Promise<GetOrders> => client.listNewOrders(p, p)),
    },
    {
      name: "list_partially_delivered_orders",
      description: "Returns partially delivered orders: items shipped but not all acknowledged as delivered.",
      method: "GET",
      path: "/orders/status/partiallyDelivered",
      operationId: "listPartiallyDeliveredOrders",
      inputSchema: listQuerySchema,
      handler: (input) =>
        run(listQuerySchema, input, async (p): Promise<GetOrders> => client.listPartiallyDeliveredOrders(p, p)),
    },
    {
      name: "list_partially_sent_orders",
      description: "Returns orders with at least one item pending shipment, useful to track fulfilment.",
      method: "GET",
      path: "/orders/status/partiallySent",
      operationId: "listPartiallySentOrders",
      inputSchema: listQuerySchema,
      handler: (input) =>
        run(listQuerySchema, input, async (p): Promise<GetOrders> => client.listPartiallySentOrders(p, p)),
    },
    {
      name: "list_sent_orders",
      description: "Returns orders completely fulfilled, meaning every item was sent.",
      method: "GET",
      path: "/orders/status/sent",
      operationId: "listSentOrders",
      inputSchema: listQuerySchema,
      handler: (input) => run(listQuerySchema, input, async (p): Promise<GetOrders> => client.listSentOrders(p, p)),
    },
    {
      name: "create_product",
      description: "Creates a single new product in the marketplace, keyed by skuSellerId.",
      method: "POST",
      path: "/product",
      operationId: "createProduct",
      inputSchema: productBodyInput,
      handler: (input) => run(productBodyInput, input, async (p) => client.createProduct(p.body, p)),
    },
    {
      name: "get_product",
      description: "Returns details of a single product by the seller skuSellerId.",
      method: "GET",
      path: "/product/{skuSellerId}",
      operationId: "getProduct",
      inputSchema: readProductSchema,
      handler: (input) =>
        run(readProductSchema, input, async (p): Promise<GetProduct> => client.getProduct(p.skuSellerId, p)),
    },
    {
      name: "update_product",
      description: "Merges new information into a single product identified by skuSellerId.",
      method: "PUT",
      path: "/product/{skuSellerId}",
      operationId: "updateProduct",
      inputSchema: productUpdateInput,
      handler: (input) =>
        run(productUpdateInput, input, async (p) => client.updateProduct(p.skuSellerId, p.body, p)),
    },
    {
      name: "update_product_prices",
      description: "Sets the MSRP and/or offer price, in cents, of a single SKU.",
      method: "PUT",
      path: "/product/{skuSellerId}/prices",
      operationId: "updateProductPrices",
      inputSchema: priceBodyInput,
      handler: (input) =>
        run(priceBodyInput, input, async (p) => client.updateProductPrices(p.skuSellerId, p.body, p)),
    },
    {
      name: "update_product_status",
      description: "Enables (true) or disables (false) a single product for sale in the marketplace.",
      method: "PUT",
      path: "/product/{skuSellerId}/status",
      operationId: "updateProductStatus",
      inputSchema: statusBodyInput,
      handler: (input) =>
        run(statusBodyInput, input, async (p) => client.updateProductStatus(p.skuSellerId, p.body, p)),
    },
    {
      name: "update_product_stock",
      description: "Updates the inventory of a single product. Zero stock products are not eligible for sale.",
      method: "PUT",
      path: "/product/{skuSellerId}/stock",
      operationId: "updateProductStock",
      inputSchema: stockBodyInput,
      handler: (input) =>
        run(stockBodyInput, input, async (p) => client.updateProductStock(p.skuSellerId, p.body, p)),
    },
    {
      name: "list_products",
      description: "Returns products loaded into the marketplace for this seller.",
      method: "GET",
      path: "/products",
      operationId: "listProducts",
      inputSchema: listQuerySchema,
      handler: (input) =>
        run(listQuerySchema, input, async (p): Promise<GetProductsResponse> => client.listProducts(p, p)),
    },
    {
      name: "create_products",
      description: "Bulk creates products in the marketplace using skuSellerId as the primary key.",
      method: "POST",
      path: "/products",
      operationId: "createProducts",
      inputSchema: productsBodyInput,
      handler: (input) => run(productsBodyInput, input, async (p) => client.createProducts(p.body, p)),
    },
    {
      name: "bulk_update_product_prices",
      description: "Bulk updates product prices; each item is acknowledged individually even on partial failure.",
      method: "PUT",
      path: "/products/prices",
      operationId: "bulkUpdateProductPrices",
      inputSchema: pricesBodyInput,
      handler: (input) => run(pricesBodyInput, input, async (p) => client.bulkUpdateProductPrices(p.body, p)),
    },
    {
      name: "list_product_statuses",
      description: "Returns skuSellerId and status for seller products, 250 products per call by default.",
      method: "GET",
      path: "/products/status",
      operationId: "listProductStatuses",
      inputSchema: listQuerySchema,
      handler: (input) =>
        run(listQuerySchema, input, async (p): Promise<GetSellerProductsStatus> => client.listProductStatuses(p, p)),
    },
    {
      name: "bulk_update_product_status",
      description: "Bulk enables or disables products in the marketplace.",
      method: "PUT",
      path: "/products/status",
      operationId: "bulkUpdateProductStatus",
      inputSchema: statusesBodyInput,
      handler: (input) => run(statusesBodyInput, input, async (p) => client.bulkUpdateProductStatus(p.body, p)),
    },
    {
      name: "list_selling_products",
      description: "Returns products that are successfully listed for sale.",
      method: "GET",
      path: "/products/status/selling",
      operationId: "listSellingProducts",
      inputSchema: listQuerySchema,
      handler: (input) =>
        run(listQuerySchema, input, async (p): Promise<GetProductsStatusSelling> =>
          client.listSellingProducts(p, p)
        ),
    },
    {
      name: "bulk_update_product_stocks",
      description: "Bulk product stock update for an array of skuSellerId with new inventory data.",
      method: "PUT",
      path: "/products/stocks",
      operationId: "bulkUpdateProductStocks",
      inputSchema: stocksBodyInput,
      handler: (input) => run(stocksBodyInput, input, async (p) => client.bulkUpdateProductStocks(p.body, p)),
    },
    {
      name: "create_ticket",
      description: "Creates a trouble ticket attached to an order or customer, optionally with a message.",
      method: "POST",
      path: "/ticket",
      operationId: "createTicket",
      inputSchema: ticketBodyInput,
      handler: (input) => run(ticketBodyInput, input, async (p) => client.createTicket(p.body, p)),
    },
    {
      name: "add_ticket_message",
      description: "Appends a CUSTOMER or INTERNAL message to a trouble ticket.",
      method: "POST",
      path: "/ticket/{ticketId}/message",
      operationId: "addTicketMessage",
      inputSchema: ticketMessageInput,
      handler: (input) =>
        run(ticketMessageInput, input, async (p) => client.addTicketMessage(p.ticketId, p.body, p)),
    },
    {
      name: "list_ticket_messages",
      description: "Returns the message history of a trouble ticket belonging to this seller.",
      method: "GET",
      path: "/ticket/{ticketId}/messages",
      operationId: "listTicketMessages",
      inputSchema: ticketMessagesQuery,
      handler: (input) =>
        run(ticketMessagesQuery, input, async (p): Promise<GetTicketMessages> =>
          client.listTicketMessages(p.ticketId, p, p)
        ),
    },
    {
      name: "update_ticket_status",
      description: "Updates the status of a trouble ticket, for example to REOPENED or CLOSED.",
      method: "PUT",
      path: "/ticket/{ticketId}/status",
      operationId: "updateTicketStatus",
      inputSchema: ticketStatusInput,
      handler: (input) =>
        run(ticketStatusInput, input, async (p) => client.updateTicketStatus(p.ticketId, p.body, p)),
    },
    {
      name: "list_tickets",
      description: "Returns customer trouble tickets, optionally filtered by ticket status.",
      method: "GET",
      path: "/tickets",
      operationId: "listTickets",
      inputSchema: ticketsQuery,
      handler: (input) => run(ticketsQuery, input, async (p): Promise<GetTickets> => client.listTickets(p, p)),
    },
  ];
  return tools;
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: BrandLoversClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new BrandLoversClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new BrandLoversClient());

export type { ClientOptions };
