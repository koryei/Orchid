import { z } from "zod";
import {
  DiscoveryClient,
  type Attraction,
  type Classification,
  type ClientOptions,
  type Event,
  type EventImages,
  type Level,
  type Venue,
} from "./client.js";

export interface McpTool<TInput, TOutput = unknown> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: never) => Promise<unknown>;
}

const localeField = z
  .string()
  .min(1)
  .optional()
  .describe("Locale in ISO code format. Comma separated values are allowed, for example en-us,en,fr.");
const licensedField = z
  .enum(["yes", "no"])
  .optional()
  .describe("Yes to display licensed content in the response.");
const spellcheckField = z
  .enum(["yes", "no"])
  .optional()
  .describe("Yes to include spell check suggestions in the response.");
const pageField = z.string().regex(/^\d+$/).optional().describe("Page number of the result set, starting at 0.");
const sizeField = z.string().regex(/^\d+$/).optional().describe("Page size of the response.");
const sourceField = z
  .enum(["ticketmaster", "universe", "frontgate", "tmr"])
  .optional()
  .describe("Filter entities by source name.");
const includeTestField = z
  .enum(["yes", "no", "only"])
  .optional()
  .describe("Yes to include test entities, only to return test entities exclusively.");
const keywordField = z.string().min(1).optional().describe("Keyword to search on.");
const idFilterField = z.string().min(1).optional().describe("Filter entities by identifier.");
const radiusField = z
  .string()
  .regex(/^\d{1,5}$/)
  .optional()
  .describe("Radius of the area used for the search.");
const unitField = z.enum(["miles", "km"]).optional().describe("Unit of the radius.");
const latlongField = z
  .string()
  .regex(/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/)
  .optional()
  .describe("Latitude and longitude pair, for example 33.80003,-117.883043.");
const geoPointField = z
  .string()
  .min(1)
  .optional()
  .describe("Geo hash or latitude/longitude pair used to filter by location.");

export const EntityIdInput = z
  .object({
    id: z.string().min(1).describe("Unique identifier of the entity in the Discovery API."),
    locale: localeField,
    includeLicensedContent: licensedField,
  })
  .strict();
export type EntityIdInput = z.infer<typeof EntityIdInput>;

export const FindAttractionsInput = z
  .object({
    sort: z
      .enum(["name,asc", "name,desc", "relevance,asc", "relevance,desc"])
      .optional()
      .describe("Sorting order of the search result."),
    classificationName: z.array(z.string()).optional().describe("Filter by classification name."),
    classificationId: z.array(z.string()).optional().describe("Filter by classification identifier."),
    keyword: keywordField,
    id: idFilterField,
    source: sourceField,
    includeTest: includeTestField,
    page: pageField,
    size: sizeField,
    locale: localeField,
    includeLicensedContent: licensedField,
    includeSpellcheck: spellcheckField,
  })
  .strict();
export type FindAttractionsInput = z.infer<typeof FindAttractionsInput>;

export const FindClassificationsInput = z
  .object({
    sort: z.enum(["name,asc", "name,desc"]).optional().describe("Sorting order of the search result."),
    keyword: keywordField,
    id: idFilterField,
    source: sourceField,
    includeTest: includeTestField,
    page: pageField,
    size: sizeField,
    locale: localeField,
    includeLicensedContent: licensedField,
    includeSpellcheck: spellcheckField,
  })
  .strict();
export type FindClassificationsInput = z.infer<typeof FindClassificationsInput>;

export const FindEventsInput = z
  .object({
    sort: z.string().min(1).optional().describe("Sorting order, for example relevance,desc or date,asc."),
    startDateTime: z.string().min(1).optional().describe("Filter events starting after this date."),
    endDateTime: z.string().min(1).optional().describe("Filter events starting before this date."),
    onsaleStartDateTime: z.string().min(1).optional().describe("Filter events with an onsale start after this date."),
    onsaleOnStartDate: z.string().min(1).optional().describe("Filter events with an onsale start on this date."),
    onsaleOnAfterStartDate: z
      .string()
      .min(1)
      .optional()
      .describe("Filter events with an onsale range within this date."),
    onsaleEndDateTime: z.string().min(1).optional().describe("Filter events with an onsale end before this date."),
    city: z.string().min(1).optional().describe("Filter events by city."),
    countryCode: z.string().min(1).optional().describe("Filter events by country code."),
    stateCode: z.string().min(1).optional().describe("Filter events by state code."),
    postalCode: z.string().min(1).optional().describe("Filter events by postal code."),
    venueId: z.string().min(1).optional().describe("Filter events by venue identifier."),
    attractionId: z.string().min(1).optional().describe("Filter events by attraction identifier."),
    segmentId: z.string().min(1).optional().describe("Filter events by segment identifier."),
    segmentName: z.string().min(1).optional().describe("Filter events by segment name."),
    classificationName: z.array(z.string()).optional().describe("Filter by classification name."),
    classificationId: z.array(z.string()).optional().describe("Filter by classification identifier."),
    marketId: z.string().min(1).optional().describe("Filter events by market identifier."),
    promoterId: z.string().min(1).optional().describe("Filter events by promoter identifier."),
    dmaId: z.string().min(1).optional().describe("Filter events by designated market area identifier."),
    includeTBA: z.enum(["yes", "no", "only"]).optional().describe("Include events whose date is to be announced."),
    includeTBD: z.enum(["yes", "no", "only"]).optional().describe("Include events whose date is to be defined."),
    clientVisibility: z.string().min(1).optional().describe("Filter events by client name."),
    latlong: latlongField,
    radius: radiusField,
    unit: unitField,
    geoPoint: geoPointField,
    keyword: keywordField,
    id: idFilterField,
    source: sourceField,
    includeTest: includeTestField,
    page: pageField,
    size: sizeField,
    locale: localeField,
    includeLicensedContent: licensedField,
    includeSpellcheck: spellcheckField,
  })
  .strict();
export type FindEventsInput = z.infer<typeof FindEventsInput>;

export const FindSuggestInput = z
  .object({
    keyword: keywordField,
    source: sourceField,
    latlong: latlongField,
    radius: radiusField,
    unit: unitField,
    size: z.string().regex(/^[1-5]$/).optional().describe("Size of every entity returned in the response."),
    includeFuzzy: z.enum(["yes", "no"]).optional().describe("Yes to include fuzzy matches in the search."),
    clientVisibility: z.string().min(1).optional().describe("Filter suggestions by client name."),
    countryCode: z.string().min(1).optional().describe("Filter suggestions by country code."),
    includeTBA: z.enum(["yes", "no", "only"]).optional().describe("Include events whose date is to be announced."),
    includeTBD: z.enum(["yes", "no", "only"]).optional().describe("Include events whose date is to be defined."),
    segmentId: z.string().min(1).optional().describe("Filter suggestions by segment identifier."),
    geoPoint: geoPointField,
    locale: localeField,
    includeLicensedContent: licensedField,
    includeSpellcheck: spellcheckField,
  })
  .strict();
export type FindSuggestInput = z.infer<typeof FindSuggestInput>;

export const FindVenuesInput = z
  .object({
    sort: z
      .enum(["name,asc", "name,desc", "relevance,asc", "relevance,desc", "distance,asc", "distance,desc"])
      .optional()
      .describe("Sorting order of the search result."),
    stateCode: z.string().min(1).optional().describe("Filter venues by state or province code."),
    countryCode: z.string().min(1).optional().describe("Filter venues by country code."),
    latlong: latlongField,
    radius: radiusField,
    unit: unitField,
    geoPoint: geoPointField,
    keyword: keywordField,
    id: idFilterField,
    source: sourceField,
    includeTest: includeTestField,
    page: pageField,
    size: sizeField,
    locale: localeField,
    includeLicensedContent: licensedField,
    includeSpellcheck: spellcheckField,
  })
  .strict();
export type FindVenuesInput = z.infer<typeof FindVenuesInput>;

interface ToolConfig<TInput, TOutput> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  schema: z.ZodType<TInput>;
  run: (client: DiscoveryClient, input: TInput) => Promise<TOutput>;
}

function makeTool<TInput, TOutput>(
  config: ToolConfig<TInput, TOutput>,
  options: ClientOptions,
): McpTool<TInput, TOutput> {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.schema,
    handler: async (input: TInput): Promise<TOutput> => {
      const parsed = config.schema.parse(input);
      return config.run(new DiscoveryClient(options), parsed);
    },
  };
}

export function createFindAttractionsTool(
  options: ClientOptions = {},
): McpTool<FindAttractionsInput, Attraction[]> {
  return makeTool(
    {
      name: "ticketmaster_find_attractions",
      description: "Find attractions such as artists, sports teams and plays, filtered by name or classification.",
      method: "GET",
      path: "/discovery/v2/attractions",
      operationId: "find",
      schema: FindAttractionsInput,
      run: (client, input) => client.findAttractions(input),
    },
    options,
  );
}

export function createGetAttractionTool(options: ClientOptions = {}): McpTool<EntityIdInput, Attraction> {
  return makeTool(
    {
      name: "ticketmaster_get_attraction",
      description: "Get the details of a single attraction by its unique identifier.",
      method: "GET",
      path: "/discovery/v2/attractions/{id}",
      operationId: "get",
      schema: EntityIdInput,
      run: (client, input) => client.getAttraction(input.id, input),
    },
    options,
  );
}

export function createFindClassificationsTool(
  options: ClientOptions = {},
): McpTool<FindClassificationsInput, Classification[]> {
  return makeTool(
    {
      name: "ticketmaster_find_classifications",
      description: "Find classifications that describe the nature of attractions and events.",
      method: "GET",
      path: "/discovery/v2/classifications",
      operationId: "findClassifications",
      schema: FindClassificationsInput,
      run: (client, input) => client.findClassifications(input),
    },
    options,
  );
}

export function createGetGenreTool(options: ClientOptions = {}): McpTool<EntityIdInput, Level> {
  return makeTool(
    {
      name: "ticketmaster_get_genre",
      description: "Get the details of a genre classification by its unique identifier.",
      method: "GET",
      path: "/discovery/v2/classifications/genres/{id}",
      operationId: "getGenre",
      schema: EntityIdInput,
      run: (client, input) => client.getGenre(input.id, input),
    },
    options,
  );
}

export function createGetSegmentTool(options: ClientOptions = {}): McpTool<EntityIdInput, Level> {
  return makeTool(
    {
      name: "ticketmaster_get_segment",
      description: "Get the details of a segment classification by its unique identifier.",
      method: "GET",
      path: "/discovery/v2/classifications/segments/{id}",
      operationId: "getSegment",
      schema: EntityIdInput,
      run: (client, input) => client.getSegment(input.id, input),
    },
    options,
  );
}

export function createGetSubgenreTool(options: ClientOptions = {}): McpTool<EntityIdInput, Level> {
  return makeTool(
    {
      name: "ticketmaster_get_subgenre",
      description: "Get the details of a sub-genre classification by its unique identifier.",
      method: "GET",
      path: "/discovery/v2/classifications/subgenres/{id}",
      operationId: "getSubgenre",
      schema: EntityIdInput,
      run: (client, input) => client.getSubgenre(input.id, input),
    },
    options,
  );
}

export function createGetClassificationTool(
  options: ClientOptions = {},
): McpTool<EntityIdInput, Classification> {
  return makeTool(
    {
      name: "ticketmaster_get_classification",
      description: "Get the details of a segment, genre or sub-genre classification by its unique identifier.",
      method: "GET",
      path: "/discovery/v2/classifications/{id}",
      operationId: "getClassification",
      schema: EntityIdInput,
      run: (client, input) => client.getClassification(input.id, input),
    },
    options,
  );
}

export function createFindEventsTool(options: ClientOptions = {}): McpTool<FindEventsInput, Event[]> {
  return makeTool(
    {
      name: "ticketmaster_find_events",
      description: "Find events filtered by location, date, availability, venue, attraction or classification.",
      method: "GET",
      path: "/discovery/v2/events",
      operationId: "findEvents",
      schema: FindEventsInput,
      run: (client, input) => client.findEvents(input),
    },
    options,
  );
}

export function createGetEventTool(options: ClientOptions = {}): McpTool<EntityIdInput, Event> {
  return makeTool(
    {
      name: "ticketmaster_get_event",
      description: "Get the details of a single event, including venue, attractions and purchase URL.",
      method: "GET",
      path: "/discovery/v2/events/{id}",
      operationId: "getEvent",
      schema: EntityIdInput,
      run: (client, input) => client.getEvent(input.id, input),
    },
    options,
  );
}

export function createGetEventImagesTool(options: ClientOptions = {}): McpTool<EntityIdInput, EventImages> {
  return makeTool(
    {
      name: "ticketmaster_get_event_images",
      description: "Get the images associated with a single event.",
      method: "GET",
      path: "/discovery/v2/events/{id}/images",
      operationId: "getImages",
      schema: EntityIdInput,
      run: (client, input) => client.getEventImages(input.id, input),
    },
    options,
  );
}

export function createFindSuggestTool(options: ClientOptions = {}): McpTool<FindSuggestInput, string> {
  return makeTool(
    {
      name: "ticketmaster_find_suggest",
      description: "Find search suggestions filtered by location, source and segment.",
      method: "GET",
      path: "/discovery/v2/suggest",
      operationId: "findSuggest",
      schema: FindSuggestInput,
      run: (client, input) => client.findSuggest(input),
    },
    options,
  );
}

export function createFindVenuesTool(options: ClientOptions = {}): McpTool<FindVenuesInput, Venue[]> {
  return makeTool(
    {
      name: "ticketmaster_find_venues",
      description: "Find venues filtered by name, state, country or distance from a geo point.",
      method: "GET",
      path: "/discovery/v2/venues",
      operationId: "findVenues",
      schema: FindVenuesInput,
      run: (client, input) => client.findVenues(input),
    },
    options,
  );
}

export function createGetVenueTool(options: ClientOptions = {}): McpTool<EntityIdInput, Venue> {
  return makeTool(
    {
      name: "ticketmaster_get_venue",
      description: "Get the details of a single venue by its unique identifier.",
      method: "GET",
      path: "/discovery/v2/venues/{id}",
      operationId: "getVenue",
      schema: EntityIdInput,
      run: (client, input) => client.getVenue(input.id, input),
    },
    options,
  );
}

export const MCP_TOOLS: readonly McpToolDescriptor[] = [
  createFindAttractionsTool(),
  createGetAttractionTool(),
  createFindClassificationsTool(),
  createGetGenreTool(),
  createGetSegmentTool(),
  createGetSubgenreTool(),
  createGetClassificationTool(),
  createFindEventsTool(),
  createGetEventTool(),
  createGetEventImagesTool(),
  createFindSuggestTool(),
  createFindVenuesTool(),
  createGetVenueTool(),
];

export function findTool(name: string): McpToolDescriptor | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
