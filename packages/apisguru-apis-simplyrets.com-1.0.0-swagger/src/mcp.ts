import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Listing,
  type OpenHouse,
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

/** Semantic MCP server exposing every operation of the SimplyRETS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-simplyrets.com-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const propertyType = z.enum(["residential", "rental", "multifamily", "condominium", "commercial", "land", "farm"]);
const listingStatus = z.enum([
  "Active",
  "Pending",
  "Closed",
  "ActiveUnderContract",
  "Hold",
  "Withdrawn",
  "Expired",
  "Delete",
  "Incomplete",
  "ComingSoon",
]);
const sortOrder = z.enum(["listprice", "-listprice", "listdate", "-listdate", "beds", "-beds", "baths", "-baths"]);
const includeField = z.enum([
  "association",
  "agreement",
  "garageSpaces",
  "maintenanceExpense",
  "parking",
  "pool",
  "rooms",
  "taxYear",
  "taxAnnualAmount",
]);

const pagination = {
  lastId: z.number().int().optional().describe("Cursor for pagination"),
  limit: z.number().int().min(1).max(500).optional().describe("Number of records to return (max 500)"),
  offset: z.number().int().min(0).optional().describe("Offset into the result set"),
  sort: sortOrder.optional().describe("Sort field, prefixed with - for descending"),
};

const openHousesSchema = z
  .object({
    ...pagination,
    agent: z.string().min(1).optional().describe("Filter by agent ID provided by the MLS"),
    brokers: z.array(z.string().min(1)).optional().describe("Filter by broker IDs"),
    cities: z.array(z.string().min(1)).optional().describe("Case-insensitive city filter"),
    include: z.array(z.string().min(1)).optional().describe("Extra fields to include in the response"),
    listingId: z.string().min(1).optional().describe("Open houses for a specific listingId"),
    minprice: z.number().int().optional().describe("Minimum list price"),
    startdate: z.string().min(1).optional().describe("Scheduled open house start date-time"),
    type: propertyType.optional().describe("Property type filter"),
  })
  .strict();

const openHouseSchema = z
  .object({
    openHouseKey: z.number().int().describe("Unique SimplyRETS open house key"),
    include: z.array(z.string().min(1)).optional().describe("Extra fields to include in the response"),
  })
  .strict();

const propertiesSchema = z
  .object({
    ...pagination,
    agent: z.string().min(1).optional().describe("Filter by agent ID provided by the MLS"),
    brokers: z.array(z.string().min(1)).optional().describe("Filter by broker IDs"),
    cities: z.array(z.string().min(1)).optional().describe("Case-insensitive city filter"),
    counties: z.array(z.string().min(1)).optional().describe("Case-insensitive county filter"),
    count: z.number().int().optional().describe("Set to 0 to skip the X-Total-Count header"),
    features: z.array(z.string().min(1)).optional().describe("Interior feature filters"),
    include: z.array(includeField).optional().describe("Extra fields to include in the response"),
    maxarea: z.number().int().optional().describe("Maximum area in square feet"),
    maxbaths: z.number().int().optional().describe("Maximum number of bathrooms"),
    maxbeds: z.number().int().optional().describe("Maximum number of bedrooms"),
    maxdom: z.number().int().optional().describe("Maximum days on market"),
    maxprice: z.number().int().optional().describe("Maximum list price"),
    minarea: z.number().int().optional().describe("Minimum area in square feet"),
    minbaths: z.number().int().optional().describe("Minimum number of bathrooms"),
    minbeds: z.number().int().optional().describe("Minimum number of bedrooms"),
    minprice: z.number().int().optional().describe("Minimum list price"),
    minyear: z.number().int().optional().describe("Minimum year built"),
    neighborhoods: z.array(z.string().min(1)).optional().describe("Case-insensitive neighborhood filter"),
    points: z.array(z.string().min(1)).optional().describe("Polygon points as lat,lng pairs"),
    postalCodes: z.array(z.string().min(1)).optional().describe("Postal code filters"),
    q: z.string().min(1).optional().describe("Textual keyword search"),
    status: z.array(listingStatus).optional().describe("Listing status filters"),
    subtype: z.array(z.string().min(1)).optional().describe("Property sub-type filters"),
    type: z.array(propertyType).optional().describe("Property type filters"),
    vendor: z.string().min(1).optional().describe("MLS vendor to search (required on multi-MLS apps)"),
    water: z.string().min(1).optional().describe("Water/waterfront filter"),
  })
  .strict();

const propertySchema = z
  .object({
    mlsId: z.number().int().describe("Unique SimplyRETS listing identifier"),
    include: z.array(includeField).optional().describe("Extra fields to include in the response"),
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
      name: "list_open_houses",
      description:
        "Search open house events by city, broker, agent, price, date or property type from GET /openhouses.",
      method: "GET",
      path: "/openhouses",
      operationId: "listOpenHouses",
      inputSchema: openHousesSchema,
      handler: (input) =>
        run(openHousesSchema, input, async (parsed): Promise<OpenHouse[]> => client.listOpenHouses(parsed)),
    },
    {
      name: "get_open_house",
      description: "Fetch a single open house by its SimplyRETS open house key from GET /openhouses/{openHouseKey}.",
      method: "GET",
      path: "/openhouses/{openHouseKey}",
      operationId: "getOpenHouse",
      inputSchema: openHouseSchema,
      handler: (input) =>
        run(openHouseSchema, input, async (parsed): Promise<OpenHouse> =>
          client.getOpenHouse(parsed.openHouseKey, { include: parsed.include })
        ),
    },
    {
      name: "list_properties",
      description:
        "Search property listings with the full SimplyRETS filter set (price, beds, baths, area, status, type, geo) from GET /properties.",
      method: "GET",
      path: "/properties",
      operationId: "listProperties",
      inputSchema: propertiesSchema,
      handler: (input) =>
        run(propertiesSchema, input, async (parsed): Promise<Listing[]> => client.listProperties(parsed)),
    },
    {
      name: "get_property",
      description: "Fetch a single listing by its SimplyRETS mlsId from GET /properties/{mlsId}.",
      method: "GET",
      path: "/properties/{mlsId}",
      operationId: "getProperty",
      inputSchema: propertySchema,
      handler: (input) =>
        run(propertySchema, input, async (parsed): Promise<Listing> =>
          client.getProperty(parsed.mlsId, { include: parsed.include })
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
