import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DealItemSearchResponse,
  type Event,
  type EventItemSearchResponse,
  type EventSearchResponse,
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

/** Semantic MCP server exposing every operation of the eBay Buy Deal API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ebay.com-buy-deal-v1.3.0-openapi";
const SERVER_VERSION = "1.3.0";

const timeoutField = z
  .number()
  .int()
  .positive()
  .max(120_000)
  .optional()
  .describe("Per-call request timeout in milliseconds");

const paginationFields = {
  limit: z
    .string()
    .min(1)
    .optional()
    .describe("Maximum number of items returned on a single page (API maximum is 100)"),
  offset: z
    .string()
    .min(1)
    .optional()
    .describe("Number of items skipped in the result set, used with limit for pagination (default 0)"),
};

const getDealItemsSchema = z
  .object({
    category_ids: z
      .string()
      .min(1)
      .optional()
      .describe("Comma-separated eBay category identifiers used to filter the deal items"),
    commissionable: z
      .string()
      .min(1)
      .optional()
      .describe("Filter for commissionable deals; currently supported only on the US marketplace"),
    delivery_country: z
      .string()
      .min(1)
      .optional()
      .describe("Two-letter country code used to filter items that can be shipped there"),
    ...paginationFields,
    timeoutMs: timeoutField,
  })
  .strict();

const getEventsSchema = z
  .object({
    ...paginationFields,
    timeoutMs: timeoutField,
  })
  .strict();

const getEventSchema = z
  .object({
    event_id: z.string().min(1).describe("The unique identifier of the eBay event to retrieve"),
    timeoutMs: timeoutField,
  })
  .strict();

const getEventItemsSchema = z
  .object({
    event_ids: z
      .string()
      .min(1)
      .describe("The eBay event identifier whose items are returned; a maximum of one ID is supported"),
    category_ids: z
      .string()
      .min(1)
      .optional()
      .describe("eBay category identifier used to filter the event items; a maximum of one ID is supported"),
    delivery_country: z
      .string()
      .min(1)
      .optional()
      .describe("Two-letter country code used to filter items that can be shipped there"),
    ...paginationFields,
    timeoutMs: timeoutField,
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

function callOptions(timeoutMs: number | undefined): { timeoutMs?: number } {
  return timeoutMs === undefined ? {} : { timeoutMs };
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
  return [
    {
      name: "get_deal_items",
      description:
        "Search eBay deal items (GET /deal_item). Returns a paginated DealItemSearchResponse with deal prices, marketing discounts, images, shipping options and affiliate web URLs. Filter by category_ids, commissionable or delivery_country; the X-EBAY-C-MARKETPLACE-ID header is required by the API and supplied by the client.",
      method: "GET",
      path: "/deal_item",
      operationId: "getDealItems",
      inputSchema: getDealItemsSchema,
      handler: (input) =>
        run(getDealItemsSchema, input, async (parsed): Promise<DealItemSearchResponse> =>
          client.getDealItems(
            {
              category_ids: parsed.category_ids,
              commissionable: parsed.commissionable,
              delivery_country: parsed.delivery_country,
              limit: parsed.limit,
              offset: parsed.offset,
            },
            callOptions(parsed.timeoutMs)
          )
        ),
    },
    {
      name: "get_events",
      description:
        "List eBay sale events for the marketplace (GET /event). Returns a paginated EventSearchResponse with each event's title, description, start and end dates, images, coupons and terms. Use limit and offset to page through the result set.",
      method: "GET",
      path: "/event",
      operationId: "getEvents",
      inputSchema: getEventsSchema,
      handler: (input) =>
        run(getEventsSchema, input, async (parsed): Promise<EventSearchResponse> =>
          client.getEvents({ limit: parsed.limit, offset: parsed.offset }, callOptions(parsed.timeoutMs))
        ),
    },
    {
      name: "get_event",
      description:
        "Retrieve the details of one eBay event by its event_id (GET /event/{event_id}): applicable coupons, start and end dates, images and event terms.",
      method: "GET",
      path: "/event/{event_id}",
      operationId: "getEvent",
      inputSchema: getEventSchema,
      handler: (input) =>
        run(getEventSchema, input, async (parsed): Promise<Event> =>
          client.getEvent(parsed.event_id, callOptions(parsed.timeoutMs))
        ),
    },
    {
      name: "get_event_items",
      description:
        "Search the items belonging to an eBay event (GET /event_item). event_ids is required and accepts a single ID; returns a paginated EventItemSearchResponse with prices, marketing discounts, images and shipping options. Optional category_ids and delivery_country filters narrow the result set.",
      method: "GET",
      path: "/event_item",
      operationId: "getEventItems",
      inputSchema: getEventItemsSchema,
      handler: (input) =>
        run(getEventItemsSchema, input, async (parsed): Promise<EventItemSearchResponse> =>
          client.getEventItems(
            {
              event_ids: parsed.event_ids,
              category_ids: parsed.category_ids,
              delivery_country: parsed.delivery_country,
              limit: parsed.limit,
              offset: parsed.offset,
            },
            callOptions(parsed.timeoutMs)
          )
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
