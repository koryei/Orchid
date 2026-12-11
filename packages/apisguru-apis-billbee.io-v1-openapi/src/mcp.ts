/**
 * Semantic MCP (Model Context Protocol) server surface for the Billbee API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link BillbeeClient}.
 * Schemas bound string length, numeric range, payload size and nesting depth so
 * hostile input cannot exhaust memory, recurse without limit or pollute a
 * prototype. One row of {@link TOOL_SPECS} per operation keeps the surface
 * table-driven.
 */
import { z } from "zod";
import { BillbeeClient, isSafeKey } from "./client";
import type { PathParams, QueryParams, QueryValue } from "./types";

/** A single MCP tool exposing one Billbee API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: BillbeeClient) => Promise<unknown>;
}

interface ToolSpec {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: z.ZodTypeAny;
}

/** Maximum serialized size of an MCP tool argument object. */
const MAX_INPUT_BYTES = 262_144;
/** Maximum container nesting depth of an MCP tool argument object. */
const MAX_INPUT_DEPTH = 24;
/** JavaScript safe integer bound used by every numeric id schema. */
const SAFE_INT = 9_007_199_254_740_991;

/** Control characters rejected in identifier strings (CRLF / NUL injection). */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Returns the container nesting depth of a JSON-like value, capped early. */
function jsonDepth(value: unknown, depth = 0): number {
  if (depth > MAX_INPUT_DEPTH) return depth;
  if (Array.isArray(value)) {
    let deepest = depth;
    for (const item of value) {
      deepest = Math.max(deepest, jsonDepth(item, depth + 1));
      if (deepest > MAX_INPUT_DEPTH) return deepest;
    }
    return deepest;
  }
  if (value !== null && typeof value === "object") {
    let deepest = depth;
    for (const [key, item] of Object.entries(value)) {
      if (!isSafeKey(key)) continue;
      deepest = Math.max(deepest, jsonDepth(item, depth + 1));
      if (deepest > MAX_INPUT_DEPTH) return deepest;
    }
    return deepest;
  }
  return depth;
}

/**
 * Rejects oversized or deeply nested arguments before any schema work runs,
 * so a hostile payload cannot trigger unbounded recursion or allocation.
 */
function isBoundedPayload(value: unknown): boolean {
  if (jsonDepth(value) > MAX_INPUT_DEPTH) return false;
  try {
    const encoded = JSON.stringify(value);
    return encoded === undefined || encoded.length <= MAX_INPUT_BYTES;
  } catch {
    return false;
  }
}

// ---- shared schema fragments ---------------------------------------------

const intId = z
  .number()
  .int()
  .min(-SAFE_INT)
  .max(SAFE_INT)
  .describe("Billbee internal numeric id");
/** Numeric id, or a short identifier string where the API accepts a sku or a webhook id. */
const anyId = z.union([intId, z.string().min(1).max(256)]);
const strId = z
  .string()
  .min(1)
  .max(256)
  .refine((value) => !CONTROL_CHARS.test(value), { message: "must not contain control characters" })
  .describe("Billbee identifier");
const page = z.number().int().min(1).max(1_000_000).optional().describe("The current page to request starting with 1");
const pageSize = z.number().int().min(1).max(250).optional().describe("The page size for the result list, 1 to 250");
const dateTime = z.string().datetime().max(64).optional();
const articleTitleSource = z
  .number()
  .int()
  .min(0)
  .max(3)
  .optional()
  .describe("The source field for the article title: 0 = Order Position, 1 = Article Title, 2 = Article Invoice Text");
const jsonBody = z
  .record(z.string(), z.unknown())
  .refine(isBoundedPayload, { message: "payload is too large or too deeply nested" })
  .describe("JSON request body as documented by the Billbee API");
const idList = z.array(z.number().int()).max(1_000).describe("List of Billbee ids");
const imagesBody = z.array(z.record(z.string(), z.unknown())).max(1_000).describe("List of article image relation models");
const pagingShape = { page, pageSize };
const noInput = z.object({}).strict();

// ---- generic tool construction -------------------------------------------

/**
 * Builds a strongly typed {@link McpTool} from a declarative spec.
 *
 * The handler validates untrusted input against the strict Zod schema, maps
 * `{placeholder}` keys of the path template to path parameters, forwards every
 * remaining key as a query parameter and sends `body` as the JSON payload.
 * Validation failures never echo the rejected values, so secrets in a payload
 * cannot leak into an error message.
 */
function toTool(spec: ToolSpec): McpTool {
  const paramNames = [...spec.path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: async (args: unknown, client: BillbeeClient): Promise<unknown> => {
      if (!isBoundedPayload(args)) {
        throw new Error(`Arguments for MCP tool ${spec.name} are too large or too deeply nested`);
      }
      const parsed = spec.inputSchema.safeParse(args);
      if (!parsed.success) {
        const fields = parsed.error.issues
          .map((issue) => issue.path.join("."))
          .filter((field) => field.length > 0)
          .join(", ");
        throw new Error(`Invalid arguments for MCP tool ${spec.name}${fields.length > 0 ? `: ${fields}` : ""}`);
      }
      const input: Record<string, unknown> = parsed.data;
      const pathParams: PathParams = {};
      for (const param of paramNames) {
        const value = input[param];
        if (value === undefined || value === null) {
          throw new Error(`Missing required path parameter: ${param}`);
        }
        pathParams[param] = value as string | number | boolean;
      }
      const query: QueryParams = {};
      for (const [key, value] of Object.entries(input)) {
        if (key === "body" || paramNames.includes(key) || value === undefined || !isSafeKey(key)) continue;
        query[key] = value as QueryValue;
      }
      return client.request(spec.method, spec.path, { pathParams, query, body: input["body"] });
    },
  };
}

/** Shorthand for a spec row with a strict object schema. */
function tool(
  name: string,
  description: string,
  method: string,
  path: string,
  shape: z.ZodRawShape = {}
): ToolSpec {
  return { name, description, method, path, inputSchema: z.object(shape).strict() };
}

const paging = { ...pagingShape };

// ---- tool specs ----------------------------------------------------------

/** Declarative specs for every tool, one per OpenAPI `(METHOD, path)` pair. */
const TOOL_SPECS: readonly ToolSpec[] = [
  tool("automatic_provisioning_create_account", "Creates a new Billbee user account with the data passed.", "POST", "/api/v1/automaticprovision/createaccount", { body: jsonBody }),
  tool("automatic_provisioning_terms_info", "Returns infos about Billbee terms and conditions.", "GET", "/api/v1/automaticprovision/termsinfo"),
  tool("cloud_storage_api_get_list", "Gets a list of all connected cloud storage devices.", "GET", "/api/v1/cloudstorages"),
  tool("customer_addresses_get_all", "Get a paged list of all customer addresses.", "GET", "/api/v1/customer-addresses", paging),
  tool("customer_addresses_create", "Creates a new customer address.", "POST", "/api/v1/customer-addresses", { body: jsonBody }),
  tool("customer_addresses_get_one", "Queries a single customer address by id.", "GET", "/api/v1/customer-addresses/{id}", { id: anyId }),
  tool("customer_addresses_update", "Updates a customer address by id.", "PUT", "/api/v1/customer-addresses/{id}", { id: anyId, body: jsonBody }),
  tool("customer_get_all", "Get a paged list of all customers.", "GET", "/api/v1/customers", paging),
  tool("customer_create", "Creates a new customer.", "POST", "/api/v1/customers", { body: jsonBody }),
  tool("customer_get_customer_address", "Queries a single address from a customer.", "GET", "/api/v1/customers/addresses/{id}", { id: anyId }),
  tool("customer_patch_address", "Updates one or more fields of an address. Id and CustomerId cannot be changed.", "PATCH", "/api/v1/customers/addresses/{id}", { id: anyId, body: jsonBody }),
  tool("customer_update_address", "Updates all fields of an address. Fields not sent become empty.", "PUT", "/api/v1/customers/addresses/{id}", { id: anyId, body: jsonBody }),
  tool("customer_get_one", "Queries a single customer by id.", "GET", "/api/v1/customers/{id}", { id: anyId }),
  tool("customer_update", "Updates a customer by id.", "PUT", "/api/v1/customers/{id}", { id: anyId, body: jsonBody }),
  tool("customer_get_customer_addresses", "Queries a paged list of addresses from a customer.", "GET", "/api/v1/customers/{id}/addresses", { id: anyId, ...paging }),
  tool("customer_add_customer_address", "Adds a new address to a customer. Id and CustomerId in the model are ignored.", "POST", "/api/v1/customers/{id}/addresses", { id: anyId, body: jsonBody }),
  tool("customer_get_customer_orders", "Queries a paged list of orders from a customer.", "GET", "/api/v1/customers/{id}/orders", { id: anyId, ...paging }),
  tool("enum_api_get_order_states", "Returns a list with all defined order states.", "GET", "/api/v1/enums/orderstates"),
  tool("enum_api_get_payment_types", "Returns a list with all defined payment types.", "GET", "/api/v1/enums/paymenttypes"),
  tool("enum_api_get_shipment_types", "Returns a list with all defined shipment types.", "GET", "/api/v1/enums/shipmenttypes"),
  tool("enum_api_get_shipping_carriers", "Returns a list with all defined shipping carriers.", "GET", "/api/v1/enums/shippingcarriers"),
  tool("event_api_get_list", "Get a list of all events optionally filtered by date. Extra throttled to 2 calls per page per hour.", "GET", "/api/v1/events", {
    minDate: dateTime.describe("The oldest date to include in the response"),
    maxDate: dateTime.describe("The newest date to include in the response"),
    page,
    pageSize,
    typeId: z.array(z.number().int()).max(1_000).optional().describe("Filter for specific event types"),
    orderId: z.number().int().optional().describe("Filter for a specific order id"),
  }),
  tool("layout_api_get_list", "Gets a list of all layout templates.", "GET", "/api/v1/layouts"),
  tool("order_api_get_list", "Get a paged list of all orders optionally filtered by date, shop, state or tags.", "GET", "/api/v1/orders", {
    minOrderDate: dateTime,
    maxOrderDate: dateTime,
    page,
    pageSize,
    shopId: z.array(z.number().int()).max(1_000).optional().describe("Shop ids for which invoices should be included"),
    orderStateId: z.array(z.number().int()).max(1_000).optional().describe("State ids to include in the response"),
    tag: z.array(z.string().max(256)).max(1_000).optional().describe("Tags the order must have attached"),
    minimumBillBeeOrderId: z.number().int().optional().describe("Lower bound for the Billbee order id"),
    modifiedAtMin: dateTime,
    modifiedAtMax: dateTime,
    articleTitleSource,
    excludeTags: z.boolean().optional().describe("If true the given tags are excluded instead of required"),
  }),
  tool("order_api_post_new_order", "Creates a new order in the Billbee account.", "POST", "/api/v1/orders", {
    body: jsonBody,
    shopId: z.number().int().optional(),
  }),
  tool("order_api_create_delivery_note", "Create a delivery note for an existing order. Throttled to 1 per 5 minutes per order and api key.", "POST", "/api/v1/orders/CreateDeliveryNote/{id}", {
    id: intId.describe("The internal Billbee id of the order"),
    includePdf: z.boolean().optional().describe("If true, the PDF is included as base64 encoded string"),
    sendToCloudId: z.number().int().optional().describe("Id of a cloud device to send the pdf to"),
  }),
  tool("order_api_create_invoice", "Create an invoice for an existing order. Throttled to 1 per 5 minutes per order and api key.", "POST", "/api/v1/orders/CreateInvoice/{id}", {
    id: intId.describe("The internal Billbee id of the order"),
    includeInvoicePdf: z.boolean().optional().describe("If true, the PDF is included as base64 encoded string"),
    templateId: z.number().int().optional().describe("Invoice template id overriding the assigned template"),
    sendToCloudId: z.number().int().optional().describe("Id of a cloud printer or storage to send the invoice to"),
  }),
  tool("order_api_get_patchable_fields", "Returns a list of fields which can be updated with the orders/{id} patch call.", "GET", "/api/v1/orders/PatchableFields"),
  tool("order_api_find", "Find a single order by its external id (order number). Deprecated by the Billbee API.", "GET", "/api/v1/orders/find/{id}/{partner}", {
    id: strId.describe("The order id from the external system"),
    partner: strId.describe("The name of the shop or marketplace the order was imported from"),
  }),
  tool("order_api_get_by_ext_ref", "Get a single order by its external order number.", "GET", "/api/v1/orders/findbyextref/{extRef}", {
    extRef: strId.describe("The external order number"),
  }),
  tool("order_api_get_invoice_list", "Get a paged list of all invoices optionally filtered by date. Throttled per page and start date.", "GET", "/api/v1/orders/invoices", {
    minInvoiceDate: dateTime,
    maxInvoiceDate: dateTime,
    page,
    pageSize,
    shopId: z.array(z.number().int()).max(1_000).optional(),
    orderStateId: z.array(z.number().int()).max(1_000).optional(),
    tag: z.array(z.string().max(256)).max(1_000).optional(),
    minPayDate: dateTime,
    maxPayDate: dateTime,
    includePositions: z.boolean().optional(),
    excludeTags: z.boolean().optional(),
  }),
  tool("order_api_get", "Get a single order by its internal Billbee id. Throttled to 6 calls per order in one minute.", "GET", "/api/v1/orders/{id}", {
    id: anyId,
    articleTitleSource,
  }),
  tool("order_api_patch_order", "Updates one or more fields of an order.", "PATCH", "/api/v1/orders/{id}", { id: anyId, body: jsonBody }),
  tool("order_api_update_state", "Changes the main state of a single order, 1 = ordered through 16 = fulfilling.", "PUT", "/api/v1/orders/{id}/orderstate", {
    id: anyId.describe("The internal id of the order"),
    body: z
      .object({ NewStateId: z.number().int().min(1).max(16).optional().describe("The new state to set") })
      .strict()
      .describe("The data used to change the state"),
  }),
  tool("order_api_parse_placeholders", "Parses a text and replaces all placeholders.", "POST", "/api/v1/orders/{id}/parse-placeholders", {
    id: anyId.describe("The id of the order"),
    body: z
      .object({
        TextToParse: z.string().max(65_536).optional().describe("The text to parse"),
        IsHtml: z.boolean().optional(),
        Trim: z.boolean().optional(),
        Language: z.string().min(2).max(5).optional().describe("ISO 639-1 target language"),
      })
      .strict(),
  }),
  tool("order_api_send_message", "Sends a message to the buyer of an order.", "POST", "/api/v1/orders/{id}/send-message", {
    id: anyId.describe("The id of the order"),
    body: z
      .object({
        Subject: z.array(z.record(z.string(), z.unknown())).max(100).optional(),
        Body: z.array(z.record(z.string(), z.unknown())).max(100).optional(),
        AlternativeMail: z.string().email().max(320).optional(),
        SendMode: z.number().int().min(0).max(4).optional(),
      })
      .strict(),
  }),
  tool("order_api_add_shipment", "Add a shipment to a given order.", "POST", "/api/v1/orders/{id}/shipment", { id: anyId, body: jsonBody }),
  tool("order_api_tags_create", "Attach one or more tags to an order. Existing tags are kept, tags are case insensitive.", "POST", "/api/v1/orders/{id}/tags", { id: anyId, body: jsonBody }),
  tool("order_api_tags_update", "Sets the tags attached to an order, replacing the existing tag list.", "PUT", "/api/v1/orders/{id}/tags", { id: anyId, body: jsonBody }),
  tool("order_api_trigger_event", "Triggers a rule event for an order, optionally delayed in minutes.", "POST", "/api/v1/orders/{id}/trigger-event", {
    id: anyId.describe("The id of the order"),
    body: z
      .object({
        Name: z.string().min(1).max(256).optional().describe("Name of the event"),
        DelayInMinutes: z.number().int().min(0).optional().describe("Delay until the rule is executed"),
      })
      .strict(),
  }),
  tool("article_get_list", "Get a paged list of all products, optionally filtered by creation date or id range.", "GET", "/api/v1/products", {
    page,
    pageSize,
    minCreatedAt: dateTime.describe("The oldest create date of the articles to be returned"),
    minimumBillBeeArticleId: z.number().int().optional(),
    maximumBillBeeArticleId: z.number().int().optional(),
  }),
  tool("article_create_article", "Creates a new product.", "POST", "/api/v1/products", { body: jsonBody }),
  tool("article_get_patchable_fields", "Returns a list of fields which can be updated with the patch call.", "GET", "/api/v1/products/PatchableFields"),
  tool("article_get_category", "Gets a list of all defined categories.", "GET", "/api/v1/products/category"),
  tool("article_get_custom_fields", "Queries a paged list of all custom fields.", "GET", "/api/v1/products/custom-fields", paging),
  tool("article_get_custom_field", "Queries a single custom field.", "GET", "/api/v1/products/custom-fields/{id}", { id: anyId }),
  tool("article_delete_images", "Delete multiple images by id.", "POST", "/api/v1/products/images/delete", { body: idList }),
  tool("article_delete_image", "Deletes a single image by id.", "DELETE", "/api/v1/products/images/{imageId}", {
    imageId: anyId.describe("The image id"),
  }),
  tool("article_get_image", "Returns a single image by id.", "GET", "/api/v1/products/images/{imageId}", {
    imageId: anyId.describe("The id of the image"),
  }),
  tool("article_get_reserved_amount", "Queries the reserved amount for a single article by id or by sku.", "GET", "/api/v1/products/reservedamount", {
    id: z.string().min(1).max(256).describe("The id or the sku of the article to query"),
    lookupBy: z.string().min(1).max(16).optional().describe("Either the value id or sku to specify the meaning of id"),
    stockId: z.number().int().optional().describe("Optional stock id if multi stock is enabled"),
  }),
  tool("article_get_stocks", "Query all defined stock locations.", "GET", "/api/v1/products/stocks"),
  tool("article_update_stock", "Update the stock qty of an article. The article is specified by sku, send the absolute value.", "POST", "/api/v1/products/updatestock", { body: jsonBody }),
  tool("article_update_stock_code", "Update the stock code of an article.", "POST", "/api/v1/products/updatestockcode", { body: jsonBody }),
  tool("article_update_stock_multiple", "Update the stock qty for multiple articles at once.", "POST", "/api/v1/products/updatestockmultiple", {
    body: z.array(jsonBody).min(1).max(1_000),
  }),
  tool("article_delete_article", "Deletes a product.", "DELETE", "/api/v1/products/{id}", { id: anyId.describe("The id of the product") }),
  tool("article_get_article", "Queries a single article by id or by sku.", "GET", "/api/v1/products/{id}", {
    id: strId.describe("The id or the sku of the article to query"),
    lookupBy: z.string().min(1).max(16).optional().describe("Either id, ean or sku to specify the meaning of id"),
  }),
  tool("article_patch_article", "Updates one or more fields of a product.", "PATCH", "/api/v1/products/{id}", { id: anyId, body: jsonBody }),
  tool("article_get_images", "Returns a list of all images of the product.", "GET", "/api/v1/products/{productId}/images", {
    productId: anyId.describe("The id of the product"),
  }),
  tool("article_put_images", "Add multiple images to a product or replace the product images by the given images.", "PUT", "/api/v1/products/{productId}/images", {
    productId: anyId.describe("The id of the product"),
    replace: z.boolean().optional().describe("If true the passed images replace the existing ones"),
    body: imagesBody,
  }),
  tool("article_delete_image_from_product", "Deletes a single image from a product.", "DELETE", "/api/v1/products/{productId}/images/{imageId}", {
    productId: anyId.describe("The product id"),
    imageId: anyId.describe("The image id"),
  }),
  tool("article_get_image_from_product", "Returns a single image of a product by id.", "GET", "/api/v1/products/{productId}/images/{imageId}", {
    productId: anyId.describe("The product id"),
    imageId: anyId.describe("The image id"),
  }),
  tool("article_put_image", "Add or update an existing image of a product. Pass imageId 0 to add a new image.", "PUT", "/api/v1/products/{productId}/images/{imageId}", {
    productId: anyId.describe("The product id"),
    imageId: anyId.describe("The image id, 0 adds a new image"),
    body: jsonBody,
  }),
  tool("search_search", 'Search for products, customers and orders. Type can be "order", "product" and/or "customer".', "POST", "/api/v1/search", { body: jsonBody }),
  tool("shipment_get_ping", "Ping endpoint of the shipment api.", "GET", "/api/v1/shipment/ping"),
  tool("shipment_post_shipment", "Creates a new shipment with the selected shipping provider.", "POST", "/api/v1/shipment/shipment", { body: jsonBody }),
  tool("shipment_get_list", "Get a paged list of all shipments optionally filtered by date, order or provider.", "GET", "/api/v1/shipment/shipments", {
    page,
    pageSize,
    createdAtMin: dateTime,
    createdAtMax: dateTime,
    orderId: z.number().int().optional().describe("Get shipments for this order only"),
    minimumShipmentId: z.number().int().optional().describe("Shipments with a shipment id greater or equal"),
    shippingProviderId: z.number().int().optional().describe("Only shipments of this shipping provider"),
  }),
  tool("shipment_get_shipping_carrier", "Queries the currently available shipping carriers.", "GET", "/api/v1/shipment/shippingcarriers"),
  tool("shipment_get_shippingproviders", "Query all defined shipping providers.", "GET", "/api/v1/shipment/shippingproviders"),
  tool("shipment_ship_with_label", "Creates a shipment for an order in Billbee and returns the label.", "POST", "/api/v1/shipment/shipwithlabel", { body: jsonBody }),
  tool("web_hook_management_delete_all", "Deletes all existing WebHook registrations.", "DELETE", "/api/v1/webhooks"),
  tool("web_hook_management_get", "Gets all registered WebHooks for a given user.", "GET", "/api/v1/webhooks"),
  tool("web_hook_management_post", "Registers a new WebHook for a given user. Attach ?noecho to the uri to prevent the echo test.", "POST", "/api/v1/webhooks", { body: jsonBody }),
  tool("web_hook_management_get_filters", "Returns a list of all known filters you can use to register webhooks.", "GET", "/api/v1/webhooks/filters"),
  tool("web_hook_management_delete", "Deletes an existing WebHook registration.", "DELETE", "/api/v1/webhooks/{id}", {
    id: strId.describe("The WebHook id"),
  }),
  tool("web_hook_management_lookup", "Looks up a registered WebHook with the given id for a given user.", "GET", "/api/v1/webhooks/{id}", {
    id: strId.describe("The WebHook id"),
  }),
  tool("web_hook_management_put", "Updates an existing WebHook registration.", "PUT", "/api/v1/webhooks/{id}", { id: strId.describe("The WebHook id"), body: jsonBody }),
];

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = TOOL_SPECS.map(toTool);

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: BillbeeClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
