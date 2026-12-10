import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Gisgraphy webservices. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-gisgraphy.com-4.0.0-swagger";
const SERVER_VERSION = "0.0.1";

const formatEnum = z
  .enum(["XML", "JSON", "PHP", "RUBY", "PYTHON", "YAML", "ATOM", "GEORSS"])
  .describe("The output format");

const pagination = {
  format: formatEnum.optional(),
  from: z.number().int().min(1).optional().describe("The first pagination index, numbered from 1"),
  to: z.number().int().min(1).optional().describe("The last pagination index"),
  callback: z
    .string()
    .min(1)
    .optional()
    .describe("Javascript callback method name for script output formats"),
  indent: z.boolean().optional().describe("Whether the results should be indented"),
};

const addressParseSchema = z
  .object({
    address: z.string().min(1).describe("A postal address to split into parts"),
    country: z.string().min(1).optional().describe("ISO 3166 Alpha 2 code of the country"),
    ...pagination,
    standardize: z.boolean().optional().describe("Whether the address should be standardized after parsing"),
    geocode: z.boolean().optional().describe("Whether the address should be geocoded after parsing"),
  })
  .strict();

const fulltextSearchSchema = z
  .object({
    q: z.string().min(1).describe("The searched text: a zip code, a string or several strings"),
    allwordsrequired: z.boolean().describe("Whether all words specified are required"),
    spellchecking: z.string().min(1).optional().describe("Provide suggestions when no results are found"),
    lat: z.number().min(-90).max(90).optional().describe("Latitude of the location point to search around"),
    lng: z.number().min(-180).max(180).optional().describe("Longitude of the location point to search around"),
    radius: z.number().positive().optional().describe("Distance from the location point in meters"),
    suggest: z.boolean().optional().describe("Search within parts of the names for auto completion"),
    style: z
      .enum(["SHORT", "MEDIUM", "LONG", "FULL"])
      .optional()
      .describe("The output style verbosity"),
    country: z.string().min(1).optional().describe("ISO 3166 country code to limit the search to"),
    lang: z.string().min(1).optional().describe("ISO 639 language code limiting localized properties"),
    ...pagination,
  })
  .strict();

const geocodeSchema = z
  .object({
    address: z.string().min(1).describe("A postal address, street, city, postal code, country or combination"),
    country: z.string().min(1).optional().describe("ISO 3166 Alpha 2 code of the country"),
    postal: z
      .string()
      .min(1)
      .optional()
      .describe("Whether the given address is a postal address, enabling address parsing first"),
    ...pagination,
  })
  .strict();

const geolocSchema = z
  .object({
    lat: z.number().min(-90).max(90).describe("Latitude of the location point to search around"),
    lng: z.number().min(-180).max(180).describe("Longitude of the location point to search around"),
    radius: z.number().positive().optional().describe("Distance from the location point in meters"),
    distance: z.boolean().optional().describe("Whether the distance field should be output"),
    placetype: z.string().min(1).optional().describe("Filter the search for a given placetype"),
    ...pagination,
  })
  .strict();

const reverseGeocodeSchema = z
  .object({
    lat: z.number().min(-90).max(90).describe("Latitude of the location point to reverse geocode"),
    lng: z.number().min(-180).max(180).describe("Longitude of the location point to reverse geocode"),
    ...pagination,
  })
  .strict();

const streetSearchSchema = z
  .object({
    lat: z.number().min(-90).max(90).describe("Latitude of the location point to search around"),
    lng: z.number().min(-180).max(180).describe("Longitude of the location point to search around"),
    radius: z.number().positive().optional().describe("Distance from the location point in meters"),
    oneway: z.boolean().optional().describe("Limit the search to one way streets"),
    distance: z.boolean().optional().describe("Whether the distance field should be output"),
    streettype: z.string().min(1).optional().describe("Filter the search with a street type"),
    ...pagination,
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
      name: "address_parse",
      description:
        "Split a raw postal address into its individual components (and optionally standardize or geocode it) via GET /addressparser/parse.",
      method: "GET",
      path: "/addressparser/parse",
      operationId: "addressparsing",
      inputSchema: addressParseSchema,
      handler: (input) =>
        run(addressParseSchema, input, (parsed) =>
          client.addressParsing({
            address: parsed.address,
            country: parsed.country,
            format: parsed.format,
            callback: parsed.callback,
            indent: parsed.indent,
            standardize: parsed.standardize,
            geocode: parsed.geocode,
          })
        ),
    },
    {
      name: "fulltext_search",
      description:
        "Full text search over places, streets and features with optional GPS restriction and auto-completion via GET /fulltext/search.",
      method: "GET",
      path: "/fulltext/search",
      operationId: "fulltxtsearch",
      inputSchema: fulltextSearchSchema,
      handler: (input) =>
        run(fulltextSearchSchema, input, (parsed) =>
          client.fulltextSearch({
            q: parsed.q,
            allwordsrequired: parsed.allwordsrequired,
            spellchecking: parsed.spellchecking,
            lat: parsed.lat,
            lng: parsed.lng,
            radius: parsed.radius,
            suggest: parsed.suggest,
            style: parsed.style,
            country: parsed.country,
            lang: parsed.lang,
            format: parsed.format,
            from: parsed.from,
            to: parsed.to,
            callback: parsed.callback,
            indent: parsed.indent,
          })
        ),
    },
    {
      name: "geocode",
      description:
        "Transform a postal address or other location description into a (latitude, longitude) coordinate via GET /geocoding/geocode.",
      method: "GET",
      path: "/geocoding/geocode",
      operationId: "geocode",
      inputSchema: geocodeSchema,
      handler: (input) =>
        run(geocodeSchema, input, (parsed) =>
          client.geocode({
            address: parsed.address,
            country: parsed.country,
            postal: parsed.postal,
            format: parsed.format,
            from: parsed.from,
            to: parsed.to,
            callback: parsed.callback,
            indent: parsed.indent,
          })
        ),
    },
    {
      name: "geoloc_search",
      description:
        "Search features (places, monuments, streets) around a GPS position, optionally limited by place type and radius, via GET /geoloc/search.",
      method: "GET",
      path: "/geoloc/search",
      operationId: "geoloc",
      inputSchema: geolocSchema,
      handler: (input) =>
        run(geolocSchema, input, (parsed) =>
          client.geoloc({
            lat: parsed.lat,
            lng: parsed.lng,
            radius: parsed.radius,
            distance: parsed.distance,
            placetype: parsed.placetype,
            format: parsed.format,
            from: parsed.from,
            to: parsed.to,
            callback: parsed.callback,
            indent: parsed.indent,
          })
        ),
    },
    {
      name: "reverse_geocode",
      description: "Find the address for a given GPS position via GET /reversegeocoding/reversegeocode.",
      method: "GET",
      path: "/reversegeocoding/reversegeocode",
      operationId: "reversegeocode",
      inputSchema: reverseGeocodeSchema,
      handler: (input) =>
        run(reverseGeocodeSchema, input, (parsed) =>
          client.reverseGeocode({
            lat: parsed.lat,
            lng: parsed.lng,
            format: parsed.format,
            from: parsed.from,
            to: parsed.to,
            callback: parsed.callback,
            indent: parsed.indent,
          })
        ),
    },
    {
      name: "street_search",
      description:
        "Search streets by GPS position, optionally filtered by street type, radius and one-way status via GET /street/find.",
      method: "GET",
      path: "/street/find",
      operationId: "streetsearch",
      inputSchema: streetSearchSchema,
      handler: (input) =>
        run(streetSearchSchema, input, (parsed) =>
          client.streetSearch({
            lat: parsed.lat,
            lng: parsed.lng,
            radius: parsed.radius,
            oneway: parsed.oneway,
            distance: parsed.distance,
            streettype: parsed.streettype,
            format: parsed.format,
            from: parsed.from,
            to: parsed.to,
            callback: parsed.callback,
            indent: parsed.indent,
          })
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
