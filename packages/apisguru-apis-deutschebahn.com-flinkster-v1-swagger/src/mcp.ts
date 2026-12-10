import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AreaJO,
  type BookingProposalJO,
  type CategoryJO,
  type JsonCollection,
  type RentalObjectJO,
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

/** Semantic MCP server exposing every operation of the Flinkster API NG. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-deutschebahn.com-flinkster-v1-swagger";
const SERVER_VERSION = "1.0.0";

const expandSchema = z
  .string()
  .min(1)
  .max(250)
  .optional()
  .describe("Comma separated list of related resources to inline, e.g. provider");

const latSchema = z.number().min(-90).max(90).optional().describe("Latitude of the search centre");
const lonSchema = z.number().min(-180).max(180).optional().describe("Longitude of the search centre");
const radiusSchema = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe("Search radius in metres around lat/lon");
const offsetSchema = z.number().int().min(0).optional().describe("Paging offset (zero based)");
const limitSchema = z.number().int().min(1).optional().describe("Maximum number of items to return");
const uidSchema = z.string().min(1).max(200).describe("Resource UID");

const areasInputSchema = z
  .object({
    lat: latSchema,
    lon: lonSchema,
    radius: radiusSchema,
    offset: offsetSchema,
    limit: limitSchema,
    expand: expandSchema,
    type: z
      .enum(["STATION", "OPERATIONAREA", "PARKINGAREA", "GASSTATION", "UNKNOWN"])
      .optional()
      .describe("Restrict the result to one area type"),
    provider: z.string().min(1).optional().describe("Provider UID filter"),
    providernetwork: z.string().min(1).optional().describe("Provider network UID filter"),
  })
  .strict();

const areaInputSchema = z
  .object({
    areaUID: uidSchema.describe("UID of the area"),
    expand: expandSchema,
  })
  .strict();

const bookingProposalsInputSchema = z
  .object({
    lat: latSchema,
    lon: lonSchema,
    radius: radiusSchema,
    offset: offsetSchema,
    limit: limitSchema,
    providernetwork: z.string().min(1).optional().describe("Provider network UID filter"),
    begin: z.string().min(1).optional().describe("Start of the requested usage window (ISO-8601)"),
    end: z.string().min(1).optional().describe("End of the requested usage window (ISO-8601)"),
    expand: expandSchema,
    view: z.string().min(1).optional().describe("Named view controlling the response projection"),
  })
  .strict();

const indexInputSchema = z.object({}).strict();

const categoriesInputSchema = z
  .object({
    providernetworkUID: uidSchema.describe("UID of the provider network"),
    expand: expandSchema,
  })
  .strict();

const categoryInputSchema = z
  .object({
    providernetworkUID: uidSchema.describe("UID of the provider network"),
    categoryUID: uidSchema.describe("UID of the category"),
    expand: expandSchema,
  })
  .strict();

const pricesInputSchema = z
  .object({
    providernetworkUID: uidSchema.describe("UID of the provider network"),
    rentalObjectUID: z
      .string()
      .min(1)
      .max(200)
      .optional()
      .describe("Optional rental object UID the price is requested for"),
    begin: z.string().min(1).optional().describe("Start of the requested usage window (ISO-8601)"),
    end: z.string().min(1).optional().describe("End of the requested usage window (ISO-8601)"),
  })
  .strict();

const rentalObjectInputSchema = z
  .object({
    providernetworkUID: uidSchema.describe("UID of the provider network"),
    rentalObjectUID: uidSchema.describe("UID of the rental object"),
    expand: expandSchema,
  })
  .strict();

const providerNetworkInputSchema = z
  .object({
    uid: uidSchema.describe("UID of the provider network"),
  })
  .strict();

const providerInputSchema = z
  .object({
    uid: uidSchema.describe("UID of the provider"),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_areas",
      description:
        "Search rental areas (stations, operation areas, parking areas, gas stations) by proximity and provider criteria (GET /areas).",
      method: "GET",
      path: "/areas",
      operationId: "listAreas",
      inputSchema: areasInputSchema,
      handler: (input) =>
        run(areasInputSchema, input, async (parsed): Promise<AreaJO> =>
          client.listAreas({
            lat: parsed.lat,
            lon: parsed.lon,
            radius: parsed.radius,
            offset: parsed.offset,
            limit: parsed.limit,
            expand: parsed.expand,
            type: parsed.type,
            provider: parsed.provider,
            providernetwork: parsed.providernetwork,
          })
        ),
    },
    {
      name: "get_area",
      description: "Fetch a single rental area by its UID, optionally expanding the provider (GET /areas/{areaUID}).",
      method: "GET",
      path: "/areas/{areaUID}",
      operationId: "getArea",
      inputSchema: areaInputSchema,
      handler: (input) =>
        run(areaInputSchema, input, async (parsed): Promise<AreaJO> =>
          client.getArea(parsed.areaUID, { expand: parsed.expand })
        ),
    },
    {
      name: "list_booking_proposals",
      description:
        "Query bookable rental objects for a time window and location, returning rental object, area and price (GET /bookingproposals).",
      method: "GET",
      path: "/bookingproposals",
      operationId: "listBookingProposals",
      inputSchema: bookingProposalsInputSchema,
      handler: (input) =>
        run(bookingProposalsInputSchema, input, async (parsed): Promise<BookingProposalJO> =>
          client.listBookingProposals({
            lat: parsed.lat,
            lon: parsed.lon,
            radius: parsed.radius,
            offset: parsed.offset,
            limit: parsed.limit,
            providernetwork: parsed.providernetwork,
            begin: parsed.begin,
            end: parsed.end,
            expand: parsed.expand,
            view: parsed.view,
          })
        ),
    },
    {
      name: "get_index",
      description: "Show the service index describing the hypermedia entry points of the API (GET /index).",
      method: "GET",
      path: "/index",
      operationId: "getIndex",
      inputSchema: indexInputSchema,
      handler: (input) =>
        run(indexInputSchema, input, async (): Promise<JsonCollection> => client.getIndex()),
    },
    {
      name: "list_categories",
      description: "List all categories of a provider network (GET /providernetworks/{providernetworkUID}/categories).",
      method: "GET",
      path: "/providernetworks/{providernetworkUID}/categories",
      operationId: "listCategories",
      inputSchema: categoriesInputSchema,
      handler: (input) =>
        run(categoriesInputSchema, input, async (parsed): Promise<CategoryJO> =>
          client.listCategories(parsed.providernetworkUID, { expand: parsed.expand })
        ),
    },
    {
      name: "get_category",
      description:
        "Fetch one category of a provider network by UID (GET /providernetworks/{providernetworkUID}/categories/{categoryUID}).",
      method: "GET",
      path: "/providernetworks/{providernetworkUID}/categories/{categoryUID}",
      operationId: "getCategory",
      inputSchema: categoryInputSchema,
      handler: (input) =>
        run(categoryInputSchema, input, async (parsed): Promise<CategoryJO> =>
          client.getCategory(parsed.providernetworkUID, parsed.categoryUID, { expand: parsed.expand })
        ),
    },
    {
      name: "get_prices",
      description:
        "Get price information of a rental object for a provider network, optionally for a usage window (GET /providernetworks/{providernetworkUID}/prices).",
      method: "GET",
      path: "/providernetworks/{providernetworkUID}/prices",
      operationId: "getPrices",
      inputSchema: pricesInputSchema,
      handler: (input) =>
        run(pricesInputSchema, input, async (parsed): Promise<RentalObjectJO> =>
          client.getPrices(parsed.providernetworkUID, {
            rentalObjectUID: parsed.rentalObjectUID,
            begin: parsed.begin,
            end: parsed.end,
          })
        ),
    },
    {
      name: "get_rental_object",
      description:
        "Get information about a rental object of a provider network (GET /providernetworks/{providernetworkUID}/rentalobjects/{rentalObjectUID}).",
      method: "GET",
      path: "/providernetworks/{providernetworkUID}/rentalobjects/{rentalObjectUID}",
      operationId: "getRentalObject",
      inputSchema: rentalObjectInputSchema,
      handler: (input) =>
        run(rentalObjectInputSchema, input, async (parsed): Promise<RentalObjectJO> =>
          client.getRentalObject(parsed.providernetworkUID, parsed.rentalObjectUID, {
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "get_provider_network",
      description: "Get the provider network resources by UID (GET /providernetworks/{uid}).",
      method: "GET",
      path: "/providernetworks/{uid}",
      operationId: "getProviderNetwork",
      inputSchema: providerNetworkInputSchema,
      handler: (input) =>
        run(providerNetworkInputSchema, input, async (parsed): Promise<RentalObjectJO> =>
          client.getProviderNetwork(parsed.uid)
        ),
    },
    {
      name: "get_provider",
      description: "Get the provider resources by UID (GET /providers/{uid}).",
      method: "GET",
      path: "/providers/{uid}",
      operationId: "getProvider",
      inputSchema: providerInputSchema,
      handler: (input) =>
        run(providerInputSchema, input, async (parsed): Promise<RentalObjectJO> =>
          client.getProvider(parsed.uid)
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

export type { AreaJO, BookingProposalJO, CategoryJO, JsonCollection, RentalObjectJO };
