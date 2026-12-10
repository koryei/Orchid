import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Artist,
  type ArtistsResult,
  type CitiesResult,
  type City,
  type ClientOptions,
  type CountriesResult,
  type Setlist,
  type SetlistsResult,
  type User,
  type Venue,
  type VenuesResult,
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

/** Semantic MCP server exposing every operation of the setlist.fm API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-setlist.fm-1.0-swagger";
const SERVER_VERSION = "1.0.0";

const mbidSchema = z.string().min(1).describe("Musicbrainz Identifier of the artist");
const userIdSchema = z.string().min(1).describe("the user's userId");
const venueIdSchema = z.string().min(1).describe("the venue's id");
const setlistIdSchema = z.string().min(1).describe("the setlist id");
const versionIdSchema = z.string().min(1).describe("the setlist version id");
const geoIdSchema = z.string().min(1).describe("the city's geoId");
const pageSchema = z.number().int().min(1).optional().describe("the number of the result page");

const artistSchema = z.object({ mbid: mbidSchema }).strict();
const artistSetlistsSchema = z.object({ mbid: mbidSchema, p: pageSchema }).strict();
const citySchema = z.object({ geoId: geoIdSchema }).strict();
const searchArtistsSchema = z
  .object({
    artistMbid: z.string().min(1).optional().describe("the artist's Musicbrainz Identifier"),
    artistName: z.string().min(1).optional().describe("the artist's name"),
    artistTmid: z.number().int().optional().describe("the artist's Ticketmaster Identifier"),
    p: pageSchema,
    sort: z.string().min(1).optional().describe("result sort, either sortName (default) or relevance"),
  })
  .strict();
const searchCitiesSchema = z
  .object({
    country: z.string().min(1).optional().describe("the city's country"),
    name: z.string().min(1).optional().describe("name of the city"),
    p: pageSchema,
    state: z.string().min(1).optional().describe("state the city lies in"),
    stateCode: z.string().min(1).optional().describe("state code the city lies in"),
  })
  .strict();
const searchCountriesSchema = z.object({}).strict();
const searchSetlistsSchema = z
  .object({
    artistMbid: z.string().min(1).optional().describe("the artist's Musicbrainz Identifier"),
    artistName: z.string().min(1).optional().describe("the artist's name"),
    artistTmid: z.number().int().optional().describe("the artist's Ticketmaster Identifier"),
    cityId: z.string().min(1).optional().describe("the city's geoId"),
    cityName: z.string().min(1).optional().describe("the name of the city"),
    countryCode: z.string().min(1).optional().describe("the country code"),
    date: z.string().min(1).optional().describe("the date of the event (format dd-MM-yyyy)"),
    lastFm: z.number().int().optional().describe("the event's Last.fm Event ID (deprecated)"),
    lastUpdated: z
      .string()
      .min(1)
      .optional()
      .describe("last update timestamp (format yyyyMMddHHmmss); returns setlists updated on or after it"),
    p: pageSchema,
    state: z.string().min(1).optional().describe("the state"),
    stateCode: z.string().min(1).optional().describe("the state code"),
    tourName: z.string().min(1).optional().describe("the tour name"),
    venueId: z.string().min(1).optional().describe("the venue id"),
    venueName: z.string().min(1).optional().describe("the name of the venue"),
    year: z.string().min(1).optional().describe("the year of the event"),
  })
  .strict();
const searchVenuesSchema = z
  .object({
    cityId: z.string().min(1).optional().describe("the city's geoId"),
    cityName: z.string().min(1).optional().describe("name of the city where the venue is located"),
    country: z.string().min(1).optional().describe("the city's country"),
    name: z.string().min(1).optional().describe("name of the venue"),
    p: pageSchema,
    state: z.string().min(1).optional().describe("the city's state"),
    stateCode: z.string().min(1).optional().describe("the city's state code"),
  })
  .strict();
const setlistVersionSchema = z.object({ versionId: versionIdSchema }).strict();
const setlistSchema = z.object({ setlistId: setlistIdSchema }).strict();
const userSchema = z.object({ userId: userIdSchema }).strict();
const userAttendedSchema = z.object({ userId: userIdSchema, p: pageSchema }).strict();
const userEditedSchema = z.object({ userId: userIdSchema, p: pageSchema }).strict();
const venueSchema = z.object({ venueId: venueIdSchema }).strict();
const venueSetlistsSchema = z.object({ venueId: venueIdSchema, p: pageSchema }).strict();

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
      name: "get_artist",
      description: "Return an artist for a given Musicbrainz MBID from GET /1.0/artist/{mbid}.",
      method: "GET",
      path: "/1.0/artist/{mbid}",
      operationId: "resource__1.0_artist__mbid__getArtist_GET",
      inputSchema: artistSchema,
      handler: (input) =>
        run(
          artistSchema,
          input,
          async (parsed): Promise<Artist> => client.getArtist(parsed.mbid)
        ),
    },
    {
      name: "get_artist_setlists",
      description: "List an artist's setlists, page by page, from GET /1.0/artist/{mbid}/setlists.",
      method: "GET",
      path: "/1.0/artist/{mbid}/setlists",
      operationId: "resource__1.0_artist__mbid__setlists_getArtistSetlists_GET",
      inputSchema: artistSetlistsSchema,
      handler: (input) =>
        run(
          artistSetlistsSchema,
          input,
          async (parsed): Promise<SetlistsResult> => client.getArtistSetlists(parsed.mbid, { p: parsed.p })
        ),
    },
    {
      name: "get_city",
      description: "Get a city by its unique geoId from GET /1.0/city/{geoId}.",
      method: "GET",
      path: "/1.0/city/{geoId}",
      operationId: "resource__1.0_city__geoId__getCity_GET",
      inputSchema: citySchema,
      handler: (input) =>
        run(
          citySchema,
          input,
          async (parsed): Promise<City> => client.getCity(parsed.geoId)
        ),
    },
    {
      name: "search_artists",
      description: "Search for artists by name, MBID or Ticketmaster id from GET /1.0/search/artists.",
      method: "GET",
      path: "/1.0/search/artists",
      operationId: "resource__1.0_search_artists_getArtists_GET",
      inputSchema: searchArtistsSchema,
      handler: (input) =>
        run(
          searchArtistsSchema,
          input,
          async (parsed): Promise<ArtistsResult> =>
            client.searchArtists({
              artistMbid: parsed.artistMbid,
              artistName: parsed.artistName,
              artistTmid: parsed.artistTmid,
              p: parsed.p,
              sort: parsed.sort,
            })
        ),
    },
    {
      name: "search_cities",
      description: "Search for a city by name, country or state from GET /1.0/search/cities.",
      method: "GET",
      path: "/1.0/search/cities",
      operationId: "resource__1.0_search_cities_getCities_GET",
      inputSchema: searchCitiesSchema,
      handler: (input) =>
        run(
          searchCitiesSchema,
          input,
          async (parsed): Promise<CitiesResult> =>
            client.searchCities({
              country: parsed.country,
              name: parsed.name,
              p: parsed.p,
              state: parsed.state,
              stateCode: parsed.stateCode,
            })
        ),
    },
    {
      name: "search_countries",
      description: "Get a complete list of all supported countries from GET /1.0/search/countries.",
      method: "GET",
      path: "/1.0/search/countries",
      operationId: "resource__1.0_search_countries_getCountries_GET",
      inputSchema: searchCountriesSchema,
      handler: (input) =>
        run(
          searchCountriesSchema,
          input,
          async (): Promise<CountriesResult> => client.searchCountries()
        ),
    },
    {
      name: "search_setlists",
      description: "Search for setlists by artist, city, venue, date or year from GET /1.0/search/setlists.",
      method: "GET",
      path: "/1.0/search/setlists",
      operationId: "resource__1.0_search_setlists_getSetlists_GET",
      inputSchema: searchSetlistsSchema,
      handler: (input) =>
        run(
          searchSetlistsSchema,
          input,
          async (parsed): Promise<SetlistsResult> =>
            client.searchSetlists({
              artistMbid: parsed.artistMbid,
              artistName: parsed.artistName,
              artistTmid: parsed.artistTmid,
              cityId: parsed.cityId,
              cityName: parsed.cityName,
              countryCode: parsed.countryCode,
              date: parsed.date,
              lastFm: parsed.lastFm,
              lastUpdated: parsed.lastUpdated,
              p: parsed.p,
              state: parsed.state,
              stateCode: parsed.stateCode,
              tourName: parsed.tourName,
              venueId: parsed.venueId,
              venueName: parsed.venueName,
              year: parsed.year,
            })
        ),
    },
    {
      name: "search_venues",
      description: "Search for venues by city, country or name from GET /1.0/search/venues.",
      method: "GET",
      path: "/1.0/search/venues",
      operationId: "resource__1.0_search_venues_getVenues_GET",
      inputSchema: searchVenuesSchema,
      handler: (input) =>
        run(
          searchVenuesSchema,
          input,
          async (parsed): Promise<VenuesResult> =>
            client.searchVenues({
              cityId: parsed.cityId,
              cityName: parsed.cityName,
              country: parsed.country,
              name: parsed.name,
              p: parsed.p,
              state: parsed.state,
              stateCode: parsed.stateCode,
            })
        ),
    },
    {
      name: "get_setlist_version",
      description: "Return a specific setlist version by versionId from GET /1.0/setlist/version/{versionId}.",
      method: "GET",
      path: "/1.0/setlist/version/{versionId}",
      operationId: "resource__1.0_setlist_version__versionId__getSetlistVersion_GET",
      inputSchema: setlistVersionSchema,
      handler: (input) =>
        run(
          setlistVersionSchema,
          input,
          async (parsed): Promise<Setlist> => client.getSetlistVersion(parsed.versionId)
        ),
    },
    {
      name: "get_setlist",
      description: "Return the current version of a setlist from GET /1.0/setlist/{setlistId}.",
      method: "GET",
      path: "/1.0/setlist/{setlistId}",
      operationId: "resource__1.0_setlist__setlistId__getSetlist_GET",
      inputSchema: setlistSchema,
      handler: (input) =>
        run(
          setlistSchema,
          input,
          async (parsed): Promise<Setlist> => client.getSetlist(parsed.setlistId)
        ),
    },
    {
      name: "get_user",
      description: "Get a user by userId from GET /1.0/user/{userId} (deprecated upstream).",
      method: "GET",
      path: "/1.0/user/{userId}",
      operationId: "resource__1.0_user__userId__getUser_GET",
      inputSchema: userSchema,
      handler: (input) =>
        run(
          userSchema,
          input,
          async (parsed): Promise<User> => client.getUser(parsed.userId)
        ),
    },
    {
      name: "get_user_attended",
      description: "List setlists of concerts attended by a user from GET /1.0/user/{userId}/attended.",
      method: "GET",
      path: "/1.0/user/{userId}/attended",
      operationId: "resource__1.0_user__userId__attended_getUserAttendedSetlists_GET",
      inputSchema: userAttendedSchema,
      handler: (input) =>
        run(
          userAttendedSchema,
          input,
          async (parsed): Promise<SetlistsResult> => client.getUserAttended(parsed.userId, { p: parsed.p })
        ),
    },
    {
      name: "get_user_edited",
      description: "List setlists of concerts edited by a user from GET /1.0/user/{userId}/edited.",
      method: "GET",
      path: "/1.0/user/{userId}/edited",
      operationId: "resource__1.0_user__userId__edited_getUserEditedSetlists_GET",
      inputSchema: userEditedSchema,
      handler: (input) =>
        run(
          userEditedSchema,
          input,
          async (parsed): Promise<SetlistsResult> => client.getUserEdited(parsed.userId, { p: parsed.p })
        ),
    },
    {
      name: "get_venue",
      description: "Get a venue by its unique id from GET /1.0/venue/{venueId}.",
      method: "GET",
      path: "/1.0/venue/{venueId}",
      operationId: "resource__1.0_venue__venueId__getVenue_GET",
      inputSchema: venueSchema,
      handler: (input) =>
        run(
          venueSchema,
          input,
          async (parsed): Promise<Venue> => client.getVenue(parsed.venueId)
        ),
    },
    {
      name: "get_venue_setlists",
      description: "Get setlists for a specific venue from GET /1.0/venue/{venueId}/setlists.",
      method: "GET",
      path: "/1.0/venue/{venueId}/setlists",
      operationId: "resource__1.0_venue__venueId__setlists_getVenueSetlists_GET",
      inputSchema: venueSetlistsSchema,
      handler: (input) =>
        run(
          venueSetlistsSchema,
          input,
          async (parsed): Promise<SetlistsResult> => client.getVenueSetlists(parsed.venueId, { p: parsed.p })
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
