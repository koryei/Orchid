/**
 * Semantic MCP (Model Context Protocol) server surface for the Billbee API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link BillbeeClient}.
 * Schemas bound string length, numeric range, payload size and nesting depth so
 * hostile input cannot exhaust memory, recurse without limit or pollute a
 * prototype.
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

// ---- tool specs ----------------------------------------------------------

/** Declarative specs for every tool, one per OpenAPI `(METHOD, path)` pair. */
const TOOL_SPECS: readonly ToolSpec[] = [
  // provisioning
  {
    name: "automatic_provisioning_create_account",
    description: "Creates a new Billbee user account with the data passed.",
    method: "POST",
    path: "/api/v1/automaticprovision/createaccount",
    inputSchema: z.object({ body: jsonBody }).strict(),
  },
  {
    name: "automatic_provisioning_terms_info",
    description: "Returns infos about Billbee terms and conditions.",
    method: "GET",
    path: "/api/v1/automaticprovision/termsinfo",
    inputSchema: noInput,
  },
  // cloud storage
  {
    name: "cloud_storage_api_get_list",
    description: "Gets a list of all connected cloud storage devices.",
    method: "GET",
    path: "/api/v1/cloudstorages",
    inputSchema: noInput,
  },
  // customer addresses
  {
    name: "customer_addresses_get_all",
    description: "Get a paged list of all customer addresses.",
    method: "GET",
    path: "/api/v1/customer-addresses",
    inputSchema: z.object({ ...pagingShape }).strict(),
  },
  {
    name: "customer_addresses_create",
    description: "Creates a new customer address.",
    method: "POST",
    path: "/api/v1/customer-addresses",
    inputSchema: z.object({ body: jsonBody }).strict(),
  },
  {
    name: "customer_addresses_get_one",
    description: "Queries a single customer address by id.",
    method: "GET",
    path: "/api/v1/customer-addresses/{id}",
    inputSchema: z.object({ id: intId }).strict(),
  },
  {
    name: "customer_addresses_update",
    description: "Updates a customer address by id.",
    method: "PUT",
    path: "/api/v1/customer-addresses/{id}",
    inputSchema: z.object({ id: intId, body: jsonBody }).strict(),
  },
  // customers
  {
    name: "customer_get_all",
    description: "Get a paged list of all customers.",
    method: "GET",
    path: "/api/v1/customers",
    inputSchema: z.object({ ...pagingShape }).strict(),
  },
  {
    name: "customer_create",
    description: "Creates a new customer.",
    method: "POST",
    path: "/api/v1/customers",
    inputSchema: z.object({ body: jsonBody }).strict(),
  },
  {
    name: "customer_get_customer_address",
    description: "Queries a single address from a customer.",
    method: "GET",
    path: "/api/v1/customers/addresses/{id}",
    inputSchema: z.object({ id: intId }).strict(),
  },
  {
    name: "customer_patch_address",
    description: "Updates one or more fields of an address. Id and CustomerId cannot be changed.",
    method: "PATCH",
    path: "/api/v1/customers/addresses/{id}",
    inputSchema: z.object({ id: intId, body: jsonBody }).strict(),
  },
  {
    name: "customer_update_address",
    description: "Updates all fields of an address. Fields not sent become empty.",
    method: "PUT",
    path: "/api/v1/customers/addresses/{id}",
    inputSchema: z.object({ id: intId, body: jsonBody }).strict(),
  },
  {
    name: "customer_get_one",
    description: "Queries a single customer by id.",
    method: "GET",
    path: "/api/v1/customers/{id}",
    inputSchema: z.object({ id: intId }).strict(),
  },
  {
    name: "customer_update",
    description: "Updates a customer by id.",
    method: "PUT",
    path: "/api/v1/customers/{id}",
    inputSchema: z.object({ id: intId, body: jsonBody }).strict(),
  },
  {
    name: "customer_get_customer_addresses",
    description: "Queries a paged list of addresses from a customer.",
    method: "GET",
    path: "/api/v1/customers/{id}/addresses",
    inputSchema: z.object({ id: intId, ...pagingShape }).strict(),
  },
  {
    name: "customer_add_customer_address",
    description: "Adds a new address to a customer. Id and CustomerId in the model are ignored.",
    method: "POST",
    path: "/api/v1/customers/{id}/addresses",
    inputSchema: z.object({ id: intId, body: jsonBody }).strict(),
  },
  {
    name: "customer_get_customer_orders",
    description: "Queries a paged list of orders from a customer.",
    method: "GET",
    path: "/api/v1/customers/{id}/orders",
    inputSchema: z.object({ id: intId, ...pagingShape }).strict(),
  },
  // enums
  {
    name: "enum_api_get_order_states",
    description: "Returns a list with all defined order states.",
    method: "GET",
    path: "/api/v1/enums/orderstates",
    inputSchema: noInput,
  },
  {
    name: "enum_api_get_payment_types",
    description: "Returns a list with all defined payment types.",
    method: "GET",
    path: "/api/v1/enums/paymenttypes",
    inputSchema: noInput,
  },
  {
    name: "enum_api_get_shipment_types",
    description: "Returns a list with all defined shipment types.",
    method: "GET",
    path: "/api/v1/enums/shipmenttypes",
    inputSchema: noInput,
  },
  {
    name: "enum_api_get_shipping_carriers",
    description: "Returns a list with all defined shipping carriers.",
    method: "GET",
    path: "/api/v1/enums/shippingcarriers",
    inputSchema: noInput,
  },
  // events and layouts
  {
    name: "event_api_get_list",
    description: "Get a list of all events optionally filtered by date. Extra throttled to 2 calls per page per hour.",
    method: "GET",
    path: "/api/v1/events",
    inputSchema: z
      .object({
        minDate: dateTime.describe("The oldest date to include in the response"),
        maxDate: dateTime.describe("The newest date to include in the response"),
        page,
        pageSize,
        typeId: z.array(z.number().int()).max(1_000).optional().describe("Filter for specific event types"),
        orderId: z.number().int().optional().describe("Filter for a specific order id"),
      })
      .strict(),
  },
  {
    name: "layout_api_get_list",
    description: "Gets a list of all layout templates.",
    method: "GET",
    path: "/api/v1/layouts",
    inputSchema: noInput,
  },
  // orders
  {
    name: "order_api_get_list",
    description: "Get a paged list of all orders optionally filtered by date, shop, state or tags.",
    method: "GET",
    path: "/api/v1/orders",
    inputSchema: z
      .object({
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
      })
      .strict(),
  },
  {
    name: "order_api_post_new_order",
    description: "Creates a new order in the Billbee account.",
    method: "POST",
    path: "/api/v1/orders",
    inputSchema: z.object({ body: jsonBody, shopId: z.number().int().optional() }).strict(),
  },
  {
    name: "order_api_create_delivery_note",
    description: "Create a delivery note for an existing order. Throttled to 1 per 5 minutes per order and api key.",
    method: "POST",
    path: "/api/v1/orders/CreateDeliveryNote/{id}",
    inputSchema: z
      .object({
        id: intId.describe("The internal Billbee id of the order"),
        includePdf: z.boolean().optional().describe("If true, the PDF is included as base64 encoded string"),
        sendToCloudId: z.number().int().optional().describe("Id of a cloud device to send the pdf to"),
      })
      .strict(),
  },
  {
    name: "order_api_create_invoice",
    description: "Create an invoice for an existing order. Throttled to 1 per 5 minutes per order and api key.",
    method: "POST",
    path: "/api/v1/orders/CreateInvoice/{id}",
    inputSchema: z
      .object({
        id: intId.describe("The internal Billbee id of the order"),
        includeInvoicePdf: z.boolean().optional().describe("If true, the PDF is included as base64 encoded string"),
        templateId: z.number().int().optional().describe("Invoice template id overriding the assigned template"),
        sendToCloudId: z.number().int().optional().describe("Id of a cloud printer or storage to send the invoice to"),
      })
      .strict(),
  },
  {
    name: "order_api_get_patchable_fields",
    description: "Returns a list of fields which can be updated with the orders/{id} patch call.",
    method: "GET",
    path: "/api/v1/orders/PatchableFields",
    inputSchema: noInput,
  },
  {
    name: "order_api_find",
    description: "Find a single order by its external id (order number). Deprecated by the Billbee API.",
    method: "GET",
    path: "/api/v1/orders/find/{id}/{partner}",
    inputSchema: z
      .object({
        id: strId.describe("The order id from the external system"),
        partner: strId.describe("The name of the shop or marketplace the order was imported from"),
      })
      .strict(),
  },
  {
    name: "order_api_get_by_ext_ref",
    description: "Get a single order by its external order number.",
    method: "GET",
    path: "/api/v1/orders/findbyextref/{extRef}",
    inputSchema: z.object({ extRef: strId.describe("The external order number") }).strict(),
  },
  {
    name: "order_api_get_invoice_list",
    description: "Get a paged list of all invoices optionally filtered by date. Throttled per page and start date.",
    method: "GET",
    path: "/api/v1/orders/invoices",
    inputSchema: z
      .object({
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
      })
      .strict(),
  },
  {
    name: "order_api_get",
    description: "Get a single order by its internal Billbee id. Throttled to 6 calls per order in one minute.",
    method: "GET",
    path: "/api/v1/orders/{id}",
    inputSchema: z.object({ id: intId, articleTitleSource }).strict(),
  },
  {
    name: "order_api_patch_order",
    description: "Updates one or more fields of an order.",
    method: "PATCH",
    path: "/api/v1/orders/{id}",
    inputSchema: z.object({ id: intId, body: jsonBody }).strict(),
  },
  {
    name: "order_api_update_state",
    description: "Changes the main state of a single order, 1 = ordered through 16 = fulfilling.",
    method: "PUT",
    path: "/api/v1/orders/{id}/orderstate",
    inputSchema: z
      .object({
        id: intId.describe("The internal id of the order"),
        body: z
          .object({ NewStateId: z.number().int().min(1).max(16).optional().describe("The new state to set") })
          .strict()
          .describe("The data used to change the state"),
      })
      .strict(),
  },
  {
    name: "order_api_parse_placeholders",
    description: "Parses a text and replaces all placeholders.",
    method: "POST",
    path: "/api/v1/orders/{id}/parse-placeholders",
    inputSchema: z
      .object({
        id: intId.describe("The id of the order"),
        body: z
          .object({
            TextToParse: z.string().max(65_536).optional().describe("The text to parse"),
            IsHtml: z.boolean().optional(),
            Trim: z.boolean().optional(),
            Language: z.string().min(2).max(5).optional().describe("ISO 639-1 target language"),
          })
          .strict(),
      })
      .strict(),
  },
  {
    name: "order_api_send_message",
    description: "Sends a message to the buyer of an order.",
    method: "POST",
    path: "/api/v1/orders/{id}/send-message",
    inputSchema: z
      .object({
        id: intId.describe("The id of the order"),
        body: z
          .object({
            Subject: z.array(z.record(z.string(), z.unknown())).max(100).optional(),
            Body: z.array(z.record(z.string(), z.unknown())).max(100).optional(),
            AlternativeMail: z.string().email().max(320).optional(),
            SendMode: z.number().int().min(0).max(4).optional(),
          })
          .strict(),
      })
      .strict(),
  },
  {
    name: "order_api_add_shipment",
    description: "Add a shipment to a given order.",
    method: "POST",
    path: "/api/v1/orders/{id}/shipment",
    inputSchema: z.object({ id: intId, body: jsonBody }).strict(),
  },
  {
    name: "order_api_tags_create",
    description: "Attach one or more tags to an order. Existing tags are kept, tags are case insensitive.",
    method: "POST",
    path: "/api/v1/orders/{id}/tags",
    inputSchema: z.object({ id: intId, body: jsonBody }).strict(),
  },
  {
    name: "order_api_tags_update",
    description: "Sets the tags attached to an order, replacing the existing tag list.",
    method: "PUT",
    path: "/api/v1/orders/{id}/tags",
    inputSchema: z.object({ id: intId, body: jsonBody }).strict(),
  },
  {
    name: "order_api_trigger_event",
    description: "Triggers a rule event for an order, optionally delayed in minutes.",
    method: "POST",
    path: "/api/v1/orders/{id}/trigger-event",
    inputSchema: z
      .object({
        id: intId.describe("The id of the order"),
        body: z
          .object({
            Name: z.string().min(1).max(256).optional().describe("Name of the event"),
            DelayInMinutes: z.number().int().min(0).optional().describe("Delay until the rule is executed"),
          })
          .strict(),
      })
      .strict(),
  },
  // products
  {
    name: "article_get_list",
    description: "Get a paged list of all products, optionally filtered by creation date or id range.",
    method: "GET",
    path: "/api/v1/products",
    inputSchema: z
      .object({
        page,
        pageSize,
        minCreatedAt: dateTime.describe("The oldest create date of the articles to be returned"),
        minimumBillBeeArticleId: z.number().int().optional(),
        maximumBillBeeArticleId: z.number().int().optional(),
      })
      .strict(),
  },
  {
    name: "article_create_article",
    description: "Creates a new product.",
    method: "POST",
    path: "/api/v1/products",
    inputSchema: z.object({ body: jsonBody }).strict(),
  },
  {
    name: "article_get_patchable_fields",
    description: "Returns a list of fields which can be updated with the patch call.",
    method: "GET",
    path: "/api/v1/products/PatchableFields",
    inputSchema: noInput,
  },
  {
    name: "article_get_category",
    description: "Gets a list of all defined categories.",
    method: "GET",
    path: "/api/v1/products/category",
    inputSchema: noInput,
  },
  {
    name: "article_get_custom_fields",
    description: "Queries a paged list of all custom fields.",
    method: "GET",
    path: "/api/v1/products/custom-fields",
    inputSchema: z.object({ ...pagingShape }).strict(),
  },
  {
    name: "article_get_custom_field",
    description: "Queries a single custom field.",
    method: "GET",
    path: "/api/v1/products/custom-fields/{id}",
    inputSchema: z.object({ id: intId }).strict(),
  },
  {
    name: "article_delete_images",
    description: "Delete multiple images by id.",
    method: "POST",
    path: "/api/v1/products/images/delete",
    inputSchema: z.object({ body: idList }).strict(),
  },
  {
    name: "article_delete_image",
    description: "Deletes a single image by id.",
    method: "DELETE",
    path: "/api/v1/products/images/{imageId}",
    inputSchema: z.object({ imageId: intId.describe("The image id") }).strict(),
  },
  {
    name: "article_get_image",
    description: "Returns a single image by id.",
    method: "GET",
    path: "/api/v1/products/images/{imageId}",
    inputSchema: z.object({ imageId: intId.describe("The id of the image") }).strict(),
  },
  {
    name: "article_get_reserved_amount",
    description: "Queries the reserved amount for a single article by id or by sku.",
    method: "GET",
    path: "/api/v1/products/reservedamount",
    inputSchema: z
      .object({
        id: z.string().min(1).max(256).describe("The id or the sku of the article to query"),
        lookupBy: z.string().min(1).max(16).optional().describe("Either the value id or sku to specify the meaning of id"),
        stockId: z.number().int().optional().describe("Optional stock id if multi stock is enabled"),
      })
      .strict(),
  },
  {
    name: "article_get_stocks",
    description: "Query all defined stock locations.",
    method: "GET",
    path: "/api/v1/products/stocks",
    inputSchema: noInput,
  },
  {
    name: "article_update_stock",
    description: "Update the stock qty of an article. The article is specified by sku, send the absolute value.",
    method: "POST",
    path: "/api/v1/products/updatestock",
    inputSchema: z.object({ body: jsonBody }).strict(),
  },
  {
    name: "article_update_stock_code",
    description: "Update the stock code of an article.",
    method: "POST",
    path: "/api/v1/products/updatestockcode",
    inputSchema: z.object({ body: jsonBody }).strict(),
  },
  {
    name: "article_update_stock_multiple",
    description: "Update the stock qty for multiple articles at once.",
    method: "POST",
    path: "/api/v1/products/updatestockmultiple",
    inputSchema: z.object({ body: z.array(jsonBody).min(1).max(1_000) }).strict(),
  },
  {
    name: "article_delete_article",
    description: "Deletes a product.",
    method: "DELETE",
    path: "/api/v1/products/{id}",
    inputSchema: z.object({ id: intId.describe("The id of the product") }).strict(),
  },
  {
    name: "article_get_article",
    description: "Queries a single article by id or by sku.",
    method: "GET",
    path: "/api/v1/products/{id}",
    inputSchema: z
      .object({
        id: strId.describe("The id or the sku of the article to query"),
        lookupBy: z.string().min(1).max(16).optional().describe("Either id, ean or sku to specify the meaning of id"),
      })
      .strict(),
  },
  {
    name: "article_patch_article",
    description: "Updates one or more fields of a product.",
    method: "PATCH",
    path: "/api/v1/products/{id}",
    inputSchema: z.object({ id: intId, body: jsonBody }).strict(),
  },
  {
    name: "article_get_images",
    description: "Returns a list of all images of the product.",
    method: "GET",
    path: "/api/v1/products/{productId}/images",
    inputSchema: z.object({ productId: intId.describe("The id of the product") }).strict(),
  },
  {
    name: "article_put_images",
    description: "Add multiple images to a product or replace the product images by the given images.",
    method: "PUT",
    path: "/api/v1/products/{productId}/images",
    inputSchema: z
      .object({
        productId: intId.describe("The id of the product"),
        replace: z.boolean().optional().describe("If true the passed images replace the existing ones"),
        body: imagesBody,
      })
      .strict(),
  },
  {
    name: "article_delete_image_from_product",
    description: "Deletes a single image from a product.",
    method: "DELETE",
    path: "/api/v1/products/{productId}/images/{imageId}",
    inputSchema: z
      .object({ productId: intId.describe("The product id"), imageId: intId.describe("The image id") })
      .strict(),
  },
  {
    name: "article_get_image_from_product",
    description: "Returns a single image of a product by id.",
    method: "GET",
    path: "/api/v1/products/{productId}/images/{imageId}",
    inputSchema: z
      .object({ productId: intId.describe("The product id"), imageId: intId.describe("The image id") })
      .strict(),
  },
  {
    name: "article_put_image",
    description: "Add or update an existing image of a product. Pass imageId 0 to add a new image.",
    method: "PUT",
    path: "/api/v1/products/{productId}/images/{imageId}",
    inputSchema: z
      .object({
        productId: intId.describe("The product id"),
        imageId: intId.describe("The image id, 0 adds a new image"),
        body: jsonBody,
      })
      .strict(),
  },
  // search
  {
    name: "search_search",
    description: 'Search for products, customers and orders. Type can be "order", "product" and/or "customer".',
    method: "POST",
    path: "/api/v1/search",
    inputSchema: z.object({ body: jsonBody }).strict(),
  },
  // shipments
  {
    name: "shipment_get_ping",
    description: "Ping endpoint of the shipment api.",
    method: "GET",
    path: "/api/v1/shipment/ping",
    inputSchema: noInput,
  },
  {
    name: "shipment_post_shipment",
    description: "Creates a new shipment with the selected shipping provider.",
    method: "POST",
    path: "/api/v1/shipment/shipment",
    inputSchema: z.object({ body: jsonBody }).strict(),
  },
  {
    name: "shipment_get_list",
    description: "Get a paged list of all shipments optionally filtered by date, order or provider.",
    method: "GET",
    path: "/api/v1/shipment/shipments",
    inputSchema: z
      .object({
        page,
        pageSize,
        createdAtMin: dateTime,
        createdAtMax: dateTime,
        orderId: z.number().int().optional().describe("Get shipments for this order only"),
        minimumShipmentId: z.number().int().optional().describe("Shipments with a shipment id greater or equal"),
        shippingProviderId: z.number().int().optional().describe("Only shipments of this shipping provider"),
      })
      .strict(),
  },
  {
    name: "shipment_get_shipping_carrier",
    description: "Queries the currently available shipping carriers.",
    method: "GET",
    path: "/api/v1/shipment/shippingcarriers",
    inputSchema: noInput,
  },
  {
    name: "shipment_get_shippingproviders",
    description: "Query all defined shipping providers.",
    method: "GET",
    path: "/api/v1/shipment/shippingproviders",
    inputSchema: noInput,
  },
  {
    name: "shipment_ship_with_label",
    description: "Creates a shipment for an order in Billbee and returns the label.",
    method: "POST",
    path: "/api/v1/shipment/shipwithlabel",
    inputSchema: z.object({ body: jsonBody }).strict(),
  },
  // webhooks
  {
    name: "web_hook_management_delete_all",
    description: "Deletes all existing WebHook registrations.",
    method: "DELETE",
    path: "/api/v1/webhooks",
    inputSchema: noInput,
  },
  {
    name: "web_hook_management_get",
    description: "Gets all registered WebHooks for a given user.",
    method: "GET",
    path: "/api/v1/webhooks",
    inputSchema: noInput,
  },
  {
    name: "web_hook_management_post",
    description: "Registers a new WebHook for a given user. Attach ?noecho to the uri to prevent the echo test.",
    method: "POST",
    path: "/api/v1/webhooks",
    inputSchema: z.object({ body: jsonBody }).strict(),
  },
  {
    name: "web_hook_management_get_filters",
    description: "Returns a list of all known filters you can use to register webhooks.",
    method: "GET",
    path: "/api/v1/webhooks/filters",
    inputSchema: noInput,
  },
  {
    name: "web_hook_management_delete",
    description: "Deletes an existing WebHook registration.",
    method: "DELETE",
    path: "/api/v1/webhooks/{id}",
    inputSchema: z.object({ id: strId.describe("The WebHook id") }).strict(),
  },
  {
    name: "web_hook_management_lookup",
    description: "Looks up a registered WebHook with the given id for a given user.",
    method: "GET",
    path: "/api/v1/webhooks/{id}",
    inputSchema: z.object({ id: strId.describe("The WebHook id") }).strict(),
  },
  {
    name: "web_hook_management_put",
    description: "Updates an existing WebHook registration.",
    method: "PUT",
    path: "/api/v1/webhooks/{id}",
    inputSchema: z.object({ id: strId.describe("The WebHook id"), body: jsonBody }).strict(),
  },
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
