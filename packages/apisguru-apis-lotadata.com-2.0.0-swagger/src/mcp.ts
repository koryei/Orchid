import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EventOccurrenceDetail,
  type EventsSearchResponse,
  type PlaceDetail,
  type PlacesSearchResponse,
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

/** Semantic MCP server exposing every operation of the LotaData API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-lotadata.com-2.0.0-swagger";
const SERVER_VERSION = "0.0.1";

const eventFieldset = z
  .enum(["summary", "detail", "context", "minicontext"])
  .describe("Response detail level; defaults to context for searches and summary for lookups");

const placeFieldset = z
  .enum(["summary", "detail", "context"])
  .describe("Response detail level; defaults to context for searches and summary for lookups");

const latLng = z
  .string()
  .regex(/^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/, "Expected `latitude,longitude`")
  .describe("A single `latitude,longitude` pair");

const eventsSearchSchema = z
  .object({
    category: z.array(z.string().min(1)).optional().describe("Required EventCategory ids (Tier 1)"),
    activity: z.string().min(1).optional().describe("Required activity type ids"),
    ambience: z.string().min(1).optional().describe("Required ambience ids"),
    genre: z.string().min(1).optional().describe("Required genre ids"),
    name: z.string().min(1).optional().describe("Matches event and place names"),
    q: z.string().min(1).optional().describe("Text query over titles, description, tags, category"),
    from_day: z.string().min(1).optional().describe("Start on or after this date (2015-10-16)"),
    to_day: z.string().min(1).optional().describe("Start on or before this date (2015-10-16)"),
    capacity_min: z.number().int().optional().describe("Minimum capacity at the location"),
    capacity_max: z.number().int().optional().describe("Maximum capacity at the location"),
    center: latLng.optional(),
    radius: z.number().int().nonnegative().optional().describe("Distance from center in meters"),
    bbox: z.array(latLng).length(2).optional().describe("Two bounding-box corners"),
    polygon: z.array(latLng).min(3).optional().describe("Closed polygon of ordered corners"),
    within: z.string().min(1).optional().describe("Geopolitical place id to search within"),
    offset: z.number().int().nonnegative().optional().describe("Result offset"),
    limit: z.number().int().positive().optional().describe("Maximum results to return"),
    fieldset: eventFieldset.optional(),
  })
  .strict();

const eventDetailSchema = z
  .object({
    id: z.string().min(1).describe("Event @id"),
    fieldset: eventFieldset.optional(),
  })
  .strict();

const placesSearchSchema = z
  .object({
    category: z.array(z.string().min(1)).optional().describe("Required PlaceCategory ids (Tier 1)"),
    function: z.array(z.string().min(1)).optional().describe("Required PlaceFunction ids (Tier 2)"),
    ambience: z.array(z.string().min(1)).optional().describe("Required ambience ids"),
    tag: z.array(z.string().min(1)).optional().describe("Required tag ids"),
    type: z.string().min(1).optional().describe("Specific PlaceType to return"),
    name: z.string().min(1).optional().describe("Matches place names"),
    exact: z.boolean().optional().describe("Require an exact name match"),
    capacity_min: z.number().int().optional().describe("Minimum capacity at the location"),
    capacity_max: z.number().int().optional().describe("Maximum capacity at the location"),
    street: z.string().min(1).optional().describe("Address of the place or street component"),
    locality: z.string().min(1).optional().describe("City, town or neighborhood"),
    region: z.string().min(1).optional().describe("Region or state"),
    postal_code: z.string().min(1).optional().describe("Postal or zip code"),
    country: z.string().min(1).optional().describe("Country component of the address"),
    center: latLng.optional(),
    radius: z.number().int().nonnegative().optional().describe("Distance from center in meters"),
    bbox: z.array(latLng).length(2).optional().describe("Two bounding-box corners"),
    polygon: z.array(latLng).min(3).optional().describe("Closed polygon of ordered corners"),
    within: z.string().min(1).optional().describe("Geopolitical place id to search within"),
    offset: z.number().int().nonnegative().optional().describe("Result offset"),
    limit: z.number().int().positive().optional().describe("Maximum results to return"),
    fieldset: placeFieldset.optional(),
  })
  .strict();

const placeDetailSchema = z
  .object({
    id: z.string().min(1).describe("Place @id"),
    fieldset: eventFieldset.optional(),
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
      name: "search_events",
      description:
        "Find event occurrences in an area at a specific place and time via GET /events; event groups are expanded per occurrence and filtered by category, activity, ambience, genre, capacity, radius, bounding box, polygon or geopolitical place.",
      method: "GET",
      path: "/events",
      operationId: "searchEvents",
      inputSchema: eventsSearchSchema,
      handler: (input) =>
        run(
          eventsSearchSchema,
          input,
          async (parsed): Promise<EventsSearchResponse> =>
            client.searchEvents({
              category: parsed.category,
              activity: parsed.activity,
              ambience: parsed.ambience,
              genre: parsed.genre,
              name: parsed.name,
              q: parsed.q,
              from_day: parsed.from_day,
              to_day: parsed.to_day,
              capacity_min: parsed.capacity_min,
              capacity_max: parsed.capacity_max,
              center: parsed.center,
              radius: parsed.radius,
              bbox: parsed.bbox,
              polygon: parsed.polygon,
              within: parsed.within,
              offset: parsed.offset,
              limit: parsed.limit,
              fieldset: parsed.fieldset,
            })
        ),
    },
    {
      name: "get_event",
      description:
        "Get the details of a specific event occurrence by its @id via GET /events/{id}, limited to the requested fieldset.",
      method: "GET",
      path: "/events/{id}",
      operationId: "getEvent",
      inputSchema: eventDetailSchema,
      handler: (input) =>
        run(eventDetailSchema, input, async (parsed): Promise<EventOccurrenceDetail> =>
          client.getEvent(parsed.id, { fieldset: parsed.fieldset })
        ),
    },
    {
      name: "search_places",
      description:
        "Search venues, landmarks and regions via GET /places by category, function, ambience, tag, type, name, address components, capacity, radius, bounding box, polygon or geopolitical place.",
      method: "GET",
      path: "/places",
      operationId: "searchPlaces",
      inputSchema: placesSearchSchema,
      handler: (input) =>
        run(
          placesSearchSchema,
          input,
          async (parsed): Promise<PlacesSearchResponse> =>
            client.searchPlaces({
              category: parsed.category,
              function: parsed.function,
              ambience: parsed.ambience,
              tag: parsed.tag,
              type: parsed.type,
              name: parsed.name,
              exact: parsed.exact,
              capacity_min: parsed.capacity_min,
              capacity_max: parsed.capacity_max,
              street: parsed.street,
              locality: parsed.locality,
              region: parsed.region,
              postal_code: parsed.postal_code,
              country: parsed.country,
              center: parsed.center,
              radius: parsed.radius,
              bbox: parsed.bbox,
              polygon: parsed.polygon,
              within: parsed.within,
              offset: parsed.offset,
              limit: parsed.limit,
              fieldset: parsed.fieldset,
            })
        ),
    },
    {
      name: "get_place",
      description:
        "Get the details of a specific place by its @id via GET /places/{id}, including taxonomy, contact details, opening hours and photos when requested.",
      method: "GET",
      path: "/places/{id}",
      operationId: "getPlace",
      inputSchema: placeDetailSchema,
      handler: (input) =>
        run(placeDetailSchema, input, async (parsed): Promise<PlaceDetail> =>
          client.getPlace(parsed.id, { fieldset: parsed.fieldset })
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
