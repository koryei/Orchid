import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AddSalesOrderLinesCommand,
  type ClientOptions,
  type Customer,
  type CustomerLocation,
  type InventoryItemAvailability,
  type NewSalesOrderCommand,
  type PatchSalesOrderCommand,
  type PatchSalesOrderLinesCommand,
  type SalesOrder,
  type SalesOrderCommission,
  type SalesOrderDiscount,
  type SalesOrderLine,
  type SalesOrderList,
  type SalesOrderRotRut,
  type SalesOrderShipment,
  type SalesOrderTax,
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

/** Semantic MCP server exposing every operation of the Visma.net Sales Orders API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-visma.net-1.0.14.784-openapi";
const SERVER_VERSION = "1.0.14";

const ifMatchSchema = z
  .string()
  .min(1)
  .optional()
  .describe("If-Match header carrying the current order version (ETag) for modification calls");

const typeSchema = z.string().min(1).describe("Sales order type code, e.g. SO");
const orderIdSchema = z.string().min(1).describe("Sales order number, e.g. 000101");

const paginationShape = {
  pageSize: z.number().int().positive().optional().describe("Number of records retrieved per page"),
  pageIndex: z.number().int().nonnegative().optional().describe("Zero based page index to retrieve"),
} as const;

const customersSchema = z
  .object({
    filter: z.string().min(1).optional().describe("Text to find customers matching id, name, gln or tax registration id"),
    ...paginationShape,
  })
  .strict();

const customerLocationsSchema = z
  .object({
    customerId: z.string().min(1).describe("The customer id (CustomerCd) to retrieve locations for"),
  })
  .strict();

const inventorySchema = z
  .object({
    inventoryId: z.array(z.string().min(1)).optional().describe("Inventory items to get a summary for"),
    warehouseId: z.array(z.string().min(1)).optional().describe("Warehouses to get a summary for"),
    locationId: z.array(z.string().min(1)).optional().describe("Locations to get a summary for"),
    expand: z
      .array(z.enum(["None", "Location", "Attribute", "All"]))
      .optional()
      .describe("Include location or attribute details in the response"),
    modifiedSince: z.string().datetime({ offset: true }).optional().describe("ISO-8601 date/time filter"),
    attributeFilter: z
      .array(z.string().min(1))
      .optional()
      .describe("Attribute filters in attribute-id:attribute-value form"),
    ...paginationShape,
  })
  .strict();

const salesOrderListSchema = z
  .object({
    customerId: z.string().min(1).optional().describe("Customer to retrieve orders for"),
    status: z.string().min(1).optional().describe("Order status to include in the result"),
    modifiedSince: z.string().datetime({ offset: true }).optional().describe("ISO-8601 date/time filter"),
    orderBy: z.string().min(1).optional().describe("Field to order the list by (created, lastModified, orderId)"),
    filter: z.string().min(1).optional().describe("Filter applied to the orderId"),
    ...paginationShape,
  })
  .strict();

const salesOrderListByTypeSchema = z
  .object({
    type: typeSchema,
    customerId: z.string().min(1).optional().describe("Customer to retrieve orders for"),
    status: z.string().min(1).optional().describe("Order status to include in the result"),
    modifiedSince: z.string().datetime({ offset: true }).optional().describe("ISO-8601 date/time filter"),
    orderBy: z.string().min(1).optional().describe("Field to order the list by (created, lastModified, orderId)"),
    filter: z.string().min(1).optional().describe("Filter applied to the orderId"),
    ...paginationShape,
  })
  .strict();

const newLineSchema = z
  .object({
    inventoryId: z.string().min(1).describe("Inventory id of the item to add"),
    quantity: z.number().describe("Quantity of items on the line"),
    unitPrice: z.number().optional().describe("Unit price for the item"),
    unitCost: z.number().optional().describe("Unit cost of the item"),
    description: z.string().max(256).optional().describe("Line description"),
    warehouseId: z.string().min(1).optional().describe("Warehouse the item ships from"),
    discountPercent: z.number().min(-100).max(100).optional().describe("Manual percentage discount"),
    discountAmount: z.number().optional().describe("Manual currency discount amount"),
    taxCategoryId: z.string().min(1).optional().describe("Tax category override"),
    note: z.string().max(2048).optional().describe("Note applied to the line"),
  })
  .strict();

const createSalesOrderSchema = z
  .object({
    type: z.string().min(1).describe("Active sales order type to create"),
    customer: z
      .object({
        id: z.string().min(1).optional().describe("Unique customer id"),
        gln: z.string().min(1).optional().describe("Global location number of the customer"),
        locationId: z.string().min(1).optional().describe("Customer location for the order"),
        contactId: z.number().int().optional().describe("Contact id for the customer"),
        order: z.string().max(40).optional().describe("Customer order text"),
        refNo: z.string().max(40).optional().describe("Customer reference number"),
        termsId: z.string().min(1).optional().describe("Terms to use for the order"),
      })
      .strict()
      .describe("Customer of the order"),
    orderId: z.string().max(15).optional().describe("Manual order number when the type uses manual numbering"),
    status: z.enum(["Open", "Hold"]).optional().describe("Initial status code for the order"),
    description: z.string().max(255).optional().describe("Order description"),
    note: z.string().max(2048).optional().describe("Order header note"),
    date: z.string().datetime({ offset: true }).optional().describe("Order date"),
    requestOn: z.string().datetime({ offset: true }).optional().describe("Requested on date"),
    cancelBy: z.string().datetime({ offset: true }).optional().describe("Cancel by date"),
    currencyId: z.string().max(5).optional().describe("Currency override"),
    salesPersonId: z.string().max(15).optional().describe("Default sales person"),
    projectId: z.string().max(30).optional().describe("Project associated with the order"),
    branchId: z.string().max(30).optional().describe("Branch of the order"),
    taxZoneId: z.string().min(1).optional().describe("Tax zone override"),
    orderLines: z.array(newLineSchema).optional().describe("Lines added on creation"),
  })
  .strict();

const getSalesOrderSchema = z
  .object({
    type: typeSchema,
    orderId: orderIdSchema,
    expand: z
      .array(
        z.enum([
          "None",
          "Billing",
          "Payment",
          "FinancialInformation",
          "Shipping",
          "Customer",
          "Owner",
          "Origin",
          "Note",
          "Freight",
          "Attachments",
          "All",
        ])
      )
      .optional()
      .describe("Details to include about the sales order"),
  })
  .strict();

const orderRefSchema = z.object({ type: typeSchema, orderId: orderIdSchema }).strict();

const orderRefWithIfMatchSchema = z
  .object({ type: typeSchema, orderId: orderIdSchema, ifMatch: ifMatchSchema })
  .strict();

const patchSalesOrderSchema = z
  .object({
    type: typeSchema,
    orderId: orderIdSchema,
    ifMatch: ifMatchSchema,
    status: z.enum(["Open", "Hold", "BackOrder"]).optional().describe("Status code for the order"),
    description: z.string().max(255).optional().describe("Order description"),
    note: z.string().max(2048).optional().describe("Order header note"),
    date: z.string().datetime({ offset: true }).optional().describe("Order date"),
    requestOn: z.string().datetime({ offset: true }).optional().describe("Requested on date"),
    cancelBy: z.string().datetime({ offset: true }).optional().describe("Cancel by date"),
    currencyId: z.string().max(5).optional().describe("Currency override"),
    salesPersonId: z.string().max(15).optional().describe("Default sales person"),
    projectId: z.string().max(30).optional().describe("Project associated with the order"),
    branchId: z.string().max(30).optional().describe("Branch of the order"),
    taxZoneId: z.string().min(1).optional().describe("Tax zone override"),
    customerId: z.string().min(1).optional().describe("Customer id for the order"),
    customerLocationId: z.string().min(1).optional().describe("Customer location for the order"),
  })
  .strict();

const deleteLinesSchema = z
  .object({
    type: typeSchema,
    orderId: orderIdSchema,
    ifMatch: ifMatchSchema,
    ids: z.array(z.number().int()).max(1000).optional().describe("Line ids to delete"),
  })
  .strict();

const linesPageSchema = z
  .object({ type: typeSchema, orderId: orderIdSchema, ...paginationShape })
  .strict();

const patchLineSchema = z
  .object({
    lineId: z.number().int().describe("Line id to patch"),
    quantity: z.number().optional().describe("Quantity of items on the line"),
    unitPrice: z.number().optional().describe("Unit price for the item"),
    unitCost: z.number().optional().describe("Unit cost of the item"),
    description: z.string().max(256).optional().describe("Line description"),
    warehouseId: z.string().min(1).optional().describe("Warehouse the item ships from"),
    discountPercent: z.number().min(-100).max(100).optional().describe("Manual percentage discount"),
    discountAmount: z.number().optional().describe("Manual currency discount amount"),
    note: z.string().max(2048).optional().describe("Note applied to the line"),
  })
  .strict();

const patchLinesSchema = z
  .object({
    type: typeSchema,
    orderId: orderIdSchema,
    ifMatch: ifMatchSchema,
    lines: z.array(patchLineSchema).min(1).describe("Sales order lines to patch"),
  })
  .strict();

const addLinesSchema = z
  .object({
    type: typeSchema,
    orderId: orderIdSchema,
    ifMatch: ifMatchSchema,
    lines: z.array(newLineSchema).min(1).describe("Lines to add to the order"),
  })
  .strict();

const lineRefSchema = z
  .object({
    type: typeSchema,
    orderId: orderIdSchema,
    lineId: z.number().int().describe("Id of the line to get"),
  })
  .strict();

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_customers",
      description: "Get a paged list of customers from GET /api/v3/Customers, optionally filtered by text.",
      method: "GET",
      path: "/api/v3/Customers",
      operationId: "Customers_GetList_",
      inputSchema: customersSchema,
      handler: (input) =>
        run(customersSchema, input, async (parsed): Promise<PagedCustomer> =>
          client.getCustomers({ filter: parsed.filter, pageSize: parsed.pageSize, pageIndex: parsed.pageIndex })
        ),
    },
    {
      name: "get_customer_locations",
      description: "Get the list of locations for a specified customer from GET /api/v3/Customers/{customerId}/locations.",
      method: "GET",
      path: "/api/v3/Customers/{customerId}/locations",
      operationId: "Customers_GetCustomerLocationList_customerIdlocations",
      inputSchema: customerLocationsSchema,
      handler: (input) =>
        run(customerLocationsSchema, input, async (parsed): Promise<readonly CustomerLocation[]> =>
          client.getCustomerLocations(parsed.customerId)
        ),
    },
    {
      name: "get_inventory",
      description:
        "Get an inventory summary for inventory items from GET /api/v3/Inventory, filtered by item, warehouse, location, modification date or attributes.",
      method: "GET",
      path: "/api/v3/Inventory",
      operationId: "Inventory_GetList_",
      inputSchema: inventorySchema,
      handler: (input) =>
        run(inventorySchema, input, async (parsed): Promise<PagedInventory> =>
          client.getInventory({
            inventoryId: parsed.inventoryId,
            warehouseId: parsed.warehouseId,
            locationId: parsed.locationId,
            expand: parsed.expand,
            modifiedSince: parsed.modifiedSince,
            attributeFilter: parsed.attributeFilter,
            pageSize: parsed.pageSize,
            pageIndex: parsed.pageIndex,
          })
        ),
    },
    {
      name: "list_sales_orders",
      description: "Get a paged list of sales orders of any type from GET /api/v3/SalesOrders.",
      method: "GET",
      path: "/api/v3/SalesOrders",
      operationId: "SalesOrders_GetList_",
      inputSchema: salesOrderListSchema,
      handler: (input) =>
        run(salesOrderListSchema, input, async (parsed): Promise<PagedSalesOrderList> =>
          client.listSalesOrders({
            customerId: parsed.customerId,
            status: parsed.status,
            modifiedSince: parsed.modifiedSince,
            orderBy: parsed.orderBy,
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageIndex: parsed.pageIndex,
          })
        ),
    },
    {
      name: "create_sales_order",
      description: "Add a new sales order to the system via POST /api/v3/SalesOrders.",
      method: "POST",
      path: "/api/v3/SalesOrders",
      operationId: "SalesOrders_CreateNewItem_",
      inputSchema: createSalesOrderSchema,
      handler: (input) =>
        run(createSalesOrderSchema, input, async (parsed): Promise<string> => {
          const body: NewSalesOrderCommand = {
            type: parsed.type,
            customer: {
              id: parsed.customer.id,
              gln: parsed.customer.gln,
              locationId: parsed.customer.locationId,
              contactId: parsed.customer.contactId,
              order: parsed.customer.order,
              refNo: parsed.customer.refNo,
              termsId: parsed.customer.termsId,
            },
            orderId: parsed.orderId,
            status: parsed.status,
            description: parsed.description,
            note: parsed.note,
            date: parsed.date,
            requestOn: parsed.requestOn,
            cancelBy: parsed.cancelBy,
            currencyId: parsed.currencyId,
            salesPersonId: parsed.salesPersonId,
            projectId: parsed.projectId,
            branchId: parsed.branchId,
            taxZoneId: parsed.taxZoneId,
            orderLines: parsed.orderLines,
          };
          await client.createSalesOrder(body);
          return "Sales order created";
        }),
    },
    {
      name: "list_sales_orders_by_type",
      description: "Get a paged list of sales orders of a specific type from GET /api/v3/SalesOrders/{type}.",
      method: "GET",
      path: "/api/v3/SalesOrders/{type}",
      operationId: "SalesOrders_GetList_type",
      inputSchema: salesOrderListByTypeSchema,
      handler: (input) =>
        run(salesOrderListByTypeSchema, input, async (parsed): Promise<PagedSalesOrderList> =>
          client.listSalesOrdersByType(
            parsed.type,
            {
              customerId: parsed.customerId,
              status: parsed.status,
              modifiedSince: parsed.modifiedSince,
              orderBy: parsed.orderBy,
              filter: parsed.filter,
              pageSize: parsed.pageSize,
              pageIndex: parsed.pageIndex,
            }
          )
        ),
    },
    {
      name: "delete_sales_order",
      description: "Delete an existing sales order via DELETE /api/v3/SalesOrders/{type}/{orderId}.",
      method: "DELETE",
      path: "/api/v3/SalesOrders/{type}/{orderId}",
      operationId: "SalesOrders_Delete_typeorderId",
      inputSchema: orderRefWithIfMatchSchema,
      handler: (input) =>
        run(orderRefWithIfMatchSchema, input, async (parsed): Promise<string> => {
          await client.deleteSalesOrder(parsed.type, parsed.orderId, { ifMatch: parsed.ifMatch });
          return "Sales order deleted";
        }),
    },
    {
      name: "get_sales_order",
      description: "Get information about a single sales order from GET /api/v3/SalesOrders/{type}/{orderId}.",
      method: "GET",
      path: "/api/v3/SalesOrders/{type}/{orderId}",
      operationId: "SalesOrders_GetItemAsync_typeorderId",
      inputSchema: getSalesOrderSchema,
      handler: (input) =>
        run(getSalesOrderSchema, input, async (parsed): Promise<SalesOrder> =>
          client.getSalesOrder(parsed.type, parsed.orderId, { expand: parsed.expand })
        ),
    },
    {
      name: "patch_sales_order",
      description: "Make modifications to an existing sales order via PATCH /api/v3/SalesOrders/{type}/{orderId}.",
      method: "PATCH",
      path: "/api/v3/SalesOrders/{type}/{orderId}",
      operationId: "SalesOrders_Patch_typeorderId",
      inputSchema: patchSalesOrderSchema,
      handler: (input) =>
        run(patchSalesOrderSchema, input, async (parsed): Promise<string> => {
          const body: PatchSalesOrderCommand = {
            status: parsed.status,
            description: parsed.description,
            note: parsed.note,
            date: parsed.date,
            requestOn: parsed.requestOn,
            cancelBy: parsed.cancelBy,
            currencyId: parsed.currencyId,
            salesPersonId: parsed.salesPersonId,
            projectId: parsed.projectId,
            branchId: parsed.branchId,
            taxZoneId: parsed.taxZoneId,
            customer:
              parsed.customerId === undefined && parsed.customerLocationId === undefined
                ? undefined
                : { id: parsed.customerId, locationId: parsed.customerLocationId },
          };
          await client.patchSalesOrder(parsed.type, parsed.orderId, body, { ifMatch: parsed.ifMatch });
          return "Sales order patched";
        }),
    },
    {
      name: "get_sales_order_commissions",
      description:
        "Get commission information for a single sales order from GET /api/v3/SalesOrders/{type}/{orderId}/commissions.",
      method: "GET",
      path: "/api/v3/SalesOrders/{type}/{orderId}/commissions",
      operationId: "SalesOrders_GetItemCommissions_typeorderIdcommissions",
      inputSchema: orderRefSchema,
      handler: (input) =>
        run(orderRefSchema, input, async (parsed): Promise<readonly SalesOrderCommission[]> =>
          client.getSalesOrderCommissions(parsed.type, parsed.orderId)
        ),
    },
    {
      name: "get_sales_order_discounts",
      description:
        "Get discount details for a single sales order from GET /api/v3/SalesOrders/{type}/{orderId}/discounts.",
      method: "GET",
      path: "/api/v3/SalesOrders/{type}/{orderId}/discounts",
      operationId: "SalesOrders_GetItemDiscounts_typeorderIddiscounts",
      inputSchema: orderRefSchema,
      handler: (input) =>
        run(orderRefSchema, input, async (parsed): Promise<readonly SalesOrderDiscount[]> =>
          client.getSalesOrderDiscounts(parsed.type, parsed.orderId)
        ),
    },
    {
      name: "delete_sales_order_lines",
      description: "Delete lines from an existing sales order via DELETE /api/v3/SalesOrders/{type}/{orderId}/lines.",
      method: "DELETE",
      path: "/api/v3/SalesOrders/{type}/{orderId}/lines",
      operationId: "SalesOrders_DeleteLines_typeorderIdlines",
      inputSchema: deleteLinesSchema,
      handler: (input) =>
        run(deleteLinesSchema, input, async (parsed): Promise<string> => {
          await client.deleteSalesOrderLines(parsed.type, parsed.orderId, { ids: parsed.ids }, { ifMatch: parsed.ifMatch });
          return "Sales order lines deleted";
        }),
    },
    {
      name: "get_sales_order_lines",
      description: "Get paged sales order lines for a single order from GET /api/v3/SalesOrders/{type}/{orderId}/lines.",
      method: "GET",
      path: "/api/v3/SalesOrders/{type}/{orderId}/lines",
      operationId: "SalesOrders_GetItemLines_typeorderIdlines",
      inputSchema: linesPageSchema,
      handler: (input) =>
        run(linesPageSchema, input, async (parsed): Promise<PagedSalesOrderLine> =>
          client.getSalesOrderLines(parsed.type, parsed.orderId, {
            pageSize: parsed.pageSize,
            pageIndex: parsed.pageIndex,
          })
        ),
    },
    {
      name: "patch_sales_order_lines",
      description:
        "Make modifications to existing sales order lines via PATCH /api/v3/SalesOrders/{type}/{orderId}/lines.",
      method: "PATCH",
      path: "/api/v3/SalesOrders/{type}/{orderId}/lines",
      operationId: "SalesOrders_PatchLines_typeorderIdlines",
      inputSchema: patchLinesSchema,
      handler: (input) =>
        run(patchLinesSchema, input, async (parsed): Promise<string> => {
          const body: PatchSalesOrderLinesCommand = { lines: parsed.lines };
          await client.patchSalesOrderLines(parsed.type, parsed.orderId, body, { ifMatch: parsed.ifMatch });
          return "Sales order lines patched";
        }),
    },
    {
      name: "add_sales_order_lines",
      description: "Add new lines to an existing sales order via POST /api/v3/SalesOrders/{type}/{orderId}/lines.",
      method: "POST",
      path: "/api/v3/SalesOrders/{type}/{orderId}/lines",
      operationId: "SalesOrders_AddLines_typeorderIdlines",
      inputSchema: addLinesSchema,
      handler: (input) =>
        run(addLinesSchema, input, async (parsed): Promise<string> => {
          const body: AddSalesOrderLinesCommand = { lines: parsed.lines };
          await client.addSalesOrderLines(parsed.type, parsed.orderId, body, { ifMatch: parsed.ifMatch });
          return "Sales order lines added";
        }),
    },
    {
      name: "get_sales_order_line",
      description:
        "Get a specific sales order line from GET /api/v3/SalesOrders/{type}/{orderId}/lines/{lineId}.",
      method: "GET",
      path: "/api/v3/SalesOrders/{type}/{orderId}/lines/{lineId}",
      operationId: "SalesOrders_GetItemLine_typeorderIdlineslineId",
      inputSchema: lineRefSchema,
      handler: (input) =>
        run(lineRefSchema, input, async (parsed): Promise<SalesOrderLine> =>
          client.getSalesOrderLine(parsed.type, parsed.orderId, parsed.lineId)
        ),
    },
    {
      name: "get_sales_order_rotrut",
      description:
        "Get ROT/RUT information for a single sales order from GET /api/v3/SalesOrders/{type}/{orderId}/rotrut.",
      method: "GET",
      path: "/api/v3/SalesOrders/{type}/{orderId}/rotrut",
      operationId: "SalesOrders_GetItemRotRut_typeorderIdrotrut",
      inputSchema: orderRefSchema,
      handler: (input) =>
        run(orderRefSchema, input, async (parsed): Promise<SalesOrderRotRut> =>
          client.getSalesOrderRotRut(parsed.type, parsed.orderId)
        ),
    },
    {
      name: "get_sales_order_shipment",
      description:
        "Get shipment information for a single sales order from GET /api/v3/SalesOrders/{type}/{orderId}/shipment.",
      method: "GET",
      path: "/api/v3/SalesOrders/{type}/{orderId}/shipment",
      operationId: "SalesOrders_GetSalesOrderShipment_typeorderIdshipment",
      inputSchema: orderRefSchema,
      handler: (input) =>
        run(orderRefSchema, input, async (parsed): Promise<readonly SalesOrderShipment[]> =>
          client.getSalesOrderShipment(parsed.type, parsed.orderId)
        ),
    },
    {
      name: "get_sales_order_tax",
      description: "Get tax information for a single sales order from GET /api/v3/SalesOrders/{type}/{orderId}/tax.",
      method: "GET",
      path: "/api/v3/SalesOrders/{type}/{orderId}/tax",
      operationId: "SalesOrders_GetItemTax_typeorderIdtax",
      inputSchema: orderRefSchema,
      handler: (input) =>
        run(orderRefSchema, input, async (parsed): Promise<readonly SalesOrderTax[]> =>
          client.getSalesOrderTax(parsed.type, parsed.orderId)
        ),
    },
  ];
}

type PagedCustomer = { readonly value?: readonly Customer[] | null };
type PagedInventory = { readonly value?: readonly InventoryItemAvailability[] | null };
type PagedSalesOrderList = { readonly value?: readonly SalesOrderList[] | null };
type PagedSalesOrderLine = { readonly value?: readonly SalesOrderLine[] | null };

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
