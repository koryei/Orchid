import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AddCartItemInput,
  type CompatibilityPayload,
  type RemoveCartItemInput,
  type SearchByImageRequest,
  type UpdateCartItemInput,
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

/** Semantic MCP server exposing every operation of the eBay Browse API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ebay.com-buy-browse-v1.1.0-swagger";
const SERVER_VERSION = "1.1.0";

const timeout = z
  .number()
  .int()
  .positive()
  .max(120_000)
  .optional()
  .describe("Per-call request timeout in milliseconds");

const signal = z
  .custom<AbortSignal>((value) => typeof AbortSignal !== "undefined" && value instanceof AbortSignal)
  .optional()
  .describe("AbortSignal used to cancel the request");

const commonFields = { timeoutMs: timeout, signal };

const getItemsSchema = z
  .object({
    item_ids: z
      .string()
      .min(1)
      .optional()
      .describe("Comma-separated RESTful item IDs (maximum 20). Mutually exclusive with item_group_ids."),
    item_group_ids: z
      .string()
      .min(1)
      .optional()
      .describe("Comma-separated item group IDs (maximum 10). Mutually exclusive with item_ids."),
    ...commonFields,
  })
  .strict();

const getItemByLegacyIdSchema = z
  .object({
    legacy_item_id: z
      .string()
      .min(1)
      .describe("Legacy item ID, or the legacy ID of the parent of an item group (required)."),
    fieldgroups: z
      .string()
      .min(1)
      .optional()
      .describe("Controls the response detail; the only supported value is PRODUCT."),
    legacy_variation_id: z
      .string()
      .min(1)
      .optional()
      .describe("Legacy ID of a specific variation inside an item group."),
    legacy_variation_sku: z
      .string()
      .min(1)
      .optional()
      .describe("Legacy SKU of the item; cannot be combined with legacy_variation_id."),
    ...commonFields,
  })
  .strict();

const getItemsByItemGroupSchema = z
  .object({
    item_group_id: z.string().min(1).describe("Identifier of the item group to return (required)."),
    ...commonFields,
  })
  .strict();

const getItemSchema = z
  .object({
    item_id: z
      .string()
      .min(1)
      .describe("RESTful item ID in the form v1|#|# (required path parameter)."),
    fieldgroups: z
      .string()
      .min(1)
      .optional()
      .describe("Response detail selector: COMPACT or PRODUCT."),
    ...commonFields,
  })
  .strict();

const checkCompatibilitySchema = z
  .object({
    item_id: z.string().min(1).describe("RESTful item ID of the part to check (required path parameter)."),
    marketplace_id: z
      .string()
      .min(1)
      .describe("eBay marketplace ID, sent as the X-EBAY-C-MARKETPLACE-ID header (required), e.g. EBAY_US."),
    compatibility_properties: z
      .array(
        z
          .object({
            name: z.string().min(1).describe("Attribute name, such as Make, Model or Year."),
            value: z.string().min(1).describe("Attribute value, such as Honda or 2019."),
          })
          .strict()
      )
      .describe("Attribute name/value pairs that define the product."),
    ...commonFields,
  })
  .strict();

const searchSchema = z
  .object({
    q: z.string().min(1).optional().describe("Keyword query. Comma means AND, space means OR."),
    category_ids: z.string().min(1).optional().describe("Comma-separated eBay category IDs."),
    charity_ids: z.string().min(1).optional().describe("Comma-separated charity IDs (maximum 20)."),
    epid: z.string().min(1).optional().describe("eBay product identifier (ePID), maximum 1."),
    gtin: z.string().min(1).optional().describe("Global Trade Item Number (UPC only), maximum 1."),
    aspect_filter: z
      .string()
      .min(1)
      .optional()
      .describe("Aspect filter such as categoryId:15724,Color:{Red}; the category ID is required in it."),
    compatibility_filter: z
      .string()
      .min(1)
      .optional()
      .describe("Product attributes used for fitment, e.g. Year:2018;Make:Honda."),
    auto_correct: z.string().min(1).optional().describe("Auto-correction mode; the only value is KEYWORD."),
    fieldgroups: z
      .string()
      .min(1)
      .optional()
      .describe("Comma-separated response groups, e.g. MATCHING_ITEMS, ASPECT_REFINEMENTS or FULL."),
    filter: z.string().min(1).optional().describe("Comma-separated field filters, e.g. price:[10..50]."),
    limit: z.string().min(1).optional().describe("Page size (default 50, maximum 200)."),
    offset: z.string().min(1).optional().describe("Number of items to skip (0-10000, default 0)."),
    sort: z
      .string()
      .min(1)
      .optional()
      .describe("Sort order: price, -price, distance or newlyListed (default Best Match)."),
    ...commonFields,
  })
  .strict();

const searchByImageSchema = z
  .object({
    image: z.string().min(1).describe("Base64-encoded image used for the search (request body)."),
    category_ids: z.string().min(1).optional().describe("Comma-separated eBay category IDs."),
    charity_ids: z.string().min(1).optional().describe("Comma-separated charity IDs (maximum 20)."),
    aspect_filter: z
      .string()
      .min(1)
      .optional()
      .describe("Aspect filter such as categoryId:15724,Color:{Red}; the category ID is required in it."),
    fieldgroups: z.string().min(1).optional().describe("Comma-separated response groups."),
    filter: z.string().min(1).optional().describe("Comma-separated field filters, e.g. price:[10..50]."),
    limit: z.string().min(1).optional().describe("Page size (default 50, maximum 200)."),
    offset: z.string().min(1).optional().describe("Number of items to skip (0-10000, default 0)."),
    sort: z.string().min(1).optional().describe("Sort order: price, -price, distance or newlyListed."),
    ...commonFields,
  })
  .strict();

const getShoppingCartSchema = z.object({ ...commonFields }).strict();

const addItemSchema = z
  .object({
    item_id: z.string().min(1).describe("RESTful item ID to add to the cart (required)."),
    quantity: z.number().int().positive().optional().describe("Number of items to add; defaults to 1."),
    ...commonFields,
  })
  .strict();

const removeItemSchema = z
  .object({
    cart_item_id: z
      .string()
      .min(1)
      .describe("Identifier of the item in the cart to remove (not the item ID)."),
    ...commonFields,
  })
  .strict();

const updateQuantitySchema = z
  .object({
    cart_item_id: z.string().min(1).describe("Identifier of the item in the cart to update."),
    quantity: z.number().int().positive().describe("New quantity for the cart item."),
    ...commonFields,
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

function callOptions(parsed: { timeoutMs?: number; signal?: AbortSignal }): {
  timeoutMs?: number;
  signal?: AbortSignal;
} {
  const options: { timeoutMs?: number; signal?: AbortSignal } = {};
  if (parsed.timeoutMs !== undefined) {
    options.timeoutMs = parsed.timeoutMs;
  }
  if (parsed.signal !== undefined) {
    options.signal = parsed.signal;
  }
  return options;
}

function defined<T extends object>(params: T): T {
  return params;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_items",
      description:
        "Retrieve the details of specific eBay items (up to 20 item IDs) or item groups (up to 10 group IDs) from GET /item/. Pass either item_ids or item_group_ids, never both.",
      method: "GET",
      path: "/item/",
      operationId: "getItems",
      inputSchema: getItemsSchema,
      handler: (input) =>
        run(getItemsSchema, input, (parsed) =>
          client.getItems(
            defined({ item_ids: parsed.item_ids, item_group_ids: parsed.item_group_ids }),
            callOptions(parsed)
          )
        ),
    },
    {
      name: "get_item_by_legacy_id",
      description:
        "Bridge legacy eBay item IDs (Finding/Shopping) to the RESTful Buy API and return the item details from GET /item/get_item_by_legacy_id. Set fieldgroups to PRODUCT for extra product fields.",
      method: "GET",
      path: "/item/get_item_by_legacy_id",
      operationId: "getItemByLegacyId",
      inputSchema: getItemByLegacyIdSchema,
      handler: (input) =>
        run(getItemByLegacyIdSchema, input, (parsed) =>
          client.getItemByLegacyId(
            defined({
              legacy_item_id: parsed.legacy_item_id,
              fieldgroups: parsed.fieldgroups,
              legacy_variation_id: parsed.legacy_variation_id,
              legacy_variation_sku: parsed.legacy_variation_sku,
            }),
            callOptions(parsed)
          )
        ),
    },
    {
      name: "get_items_by_item_group",
      description:
        "Retrieve every variation of an item group (colour, size, capacity, ...) as items plus shared common descriptions from GET /item/get_items_by_item_group.",
      method: "GET",
      path: "/item/get_items_by_item_group",
      operationId: "getItemsByItemGroup",
      inputSchema: getItemsByItemGroupSchema,
      handler: (input) =>
        run(getItemsByItemGroupSchema, input, (parsed) =>
          client.getItemsByItemGroup({ item_group_id: parsed.item_group_id }, callOptions(parsed))
        ),
    },
    {
      name: "get_item",
      description:
        "Retrieve the full details of one item (description, price, aspects, seller, shipping, returns) from GET /item/{item_id}. Use fieldgroups COMPACT to check whether a stored item changed, or PRODUCT for product data.",
      method: "GET",
      path: "/item/{item_id}",
      operationId: "getItem",
      inputSchema: getItemSchema,
      handler: (input) =>
        run(getItemSchema, input, (parsed) =>
          client.getItem(
            parsed.item_id,
            defined({ fieldgroups: parsed.fieldgroups }),
            callOptions(parsed)
          )
        ),
    },
    {
      name: "check_compatibility",
      description:
        "Check whether a listed part is compatible with a vehicle by posting attribute name/value pairs to POST /item/{item_id}/check_compatibility. Returns COMPATIBLE, NOT_COMPATIBLE or UNDETERMINED. The X-EBAY-C-MARKETPLACE-ID header is required.",
      method: "POST",
      path: "/item/{item_id}/check_compatibility",
      operationId: "checkCompatibility",
      inputSchema: checkCompatibilitySchema,
      handler: (input) =>
        run(checkCompatibilitySchema, input, (parsed) => {
          const payload: CompatibilityPayload = {
            compatibilityProperties: parsed.compatibility_properties,
          };
          return client.checkCompatibility(
            parsed.item_id,
            payload,
            parsed.marketplace_id,
            callOptions(parsed)
          );
        }),
    },
    {
      name: "search",
      description:
        "Search eBay item summaries by keyword, category, ePID, GTIN or charity from GET /item_summary/search, with pagination, sorting, field filters, aspect filters and refinement histograms.",
      method: "GET",
      path: "/item_summary/search",
      operationId: "search",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, (parsed) =>
          client.search(
            defined({
              q: parsed.q,
              category_ids: parsed.category_ids,
              charity_ids: parsed.charity_ids,
              epid: parsed.epid,
              gtin: parsed.gtin,
              aspect_filter: parsed.aspect_filter,
              compatibility_filter: parsed.compatibility_filter,
              auto_correct: parsed.auto_correct,
              fieldgroups: parsed.fieldgroups,
              filter: parsed.filter,
              limit: parsed.limit,
              offset: parsed.offset,
              sort: parsed.sort,
            }),
            callOptions(parsed)
          )
        ),
    },
    {
      name: "search_by_image",
      description:
        "Search eBay item summaries using a Base64-encoded image posted to POST /item_summary/search_by_image, optionally narrowed by category, ePID-style filters, pagination and sort order.",
      method: "POST",
      path: "/item_summary/search_by_image",
      operationId: "searchByImage",
      inputSchema: searchByImageSchema,
      handler: (input) =>
        run(searchByImageSchema, input, (parsed) => {
          const payload: SearchByImageRequest = { image: parsed.image };
          return client.searchByImage(
            payload,
            defined({
              category_ids: parsed.category_ids,
              charity_ids: parsed.charity_ids,
              aspect_filter: parsed.aspect_filter,
              fieldgroups: parsed.fieldgroups,
              filter: parsed.filter,
              limit: parsed.limit,
              offset: parsed.offset,
              sort: parsed.sort,
            }),
            callOptions(parsed)
          );
        }),
    },
    {
      name: "get_shopping_cart",
      description:
        "Retrieve the signed-in member's eBay cart contents from GET /shopping_cart/. Returns HTTP 204 (no body) when the cart is empty. Requires a user access token.",
      method: "GET",
      path: "/shopping_cart/",
      operationId: "getShoppingCart",
      inputSchema: getShoppingCartSchema,
      handler: (input) =>
        run(getShoppingCartSchema, input, (parsed) => client.getShoppingCart(callOptions(parsed))),
    },
    {
      name: "add_item",
      description:
        "Add an item (RESTful item ID plus quantity) to the member's eBay cart with POST /shopping_cart/add_item and return the updated cart.",
      method: "POST",
      path: "/shopping_cart/add_item",
      operationId: "addItem",
      inputSchema: addItemSchema,
      handler: (input) =>
        run(addItemSchema, input, (parsed) => {
          const payload: AddCartItemInput = { itemId: parsed.item_id, quantity: parsed.quantity };
          return client.addItem(payload, callOptions(parsed));
        }),
    },
    {
      name: "remove_item",
      description:
        "Remove one item from the member's eBay cart by its cart item ID with POST /shopping_cart/remove_item and return the updated cart.",
      method: "POST",
      path: "/shopping_cart/remove_item",
      operationId: "removeItem",
      inputSchema: removeItemSchema,
      handler: (input) =>
        run(removeItemSchema, input, (parsed) => {
          const payload: RemoveCartItemInput = { cartItemId: parsed.cart_item_id };
          return client.removeItem(payload, callOptions(parsed));
        }),
    },
    {
      name: "update_quantity",
      description:
        "Change the quantity of an item already in the member's eBay cart with POST /shopping_cart/update_quantity and return the updated cart.",
      method: "POST",
      path: "/shopping_cart/update_quantity",
      operationId: "updateQuantity",
      inputSchema: updateQuantitySchema,
      handler: (input) =>
        run(updateQuantitySchema, input, (parsed) => {
          const payload: UpdateCartItemInput = {
            cartItemId: parsed.cart_item_id,
            quantity: parsed.quantity,
          };
          return client.updateQuantity(payload, callOptions(parsed));
        }),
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
