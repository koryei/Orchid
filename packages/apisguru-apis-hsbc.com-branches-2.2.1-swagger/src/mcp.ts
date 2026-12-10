import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BranchDefinitionMeta,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the HSBC Branch Locator API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-hsbc.com-branches-2.2.1-swagger";
const SERVER_VERSION = "2.2.1";

const emptySchema = z.object({}).strict();

const countrySchema = z
  .object({
    country: z
      .string()
      .min(2)
      .max(2)
      .regex(/^[A-Za-z]{2}$/)
      .describe("ISO 3166-1 alpha-2 country code, e.g. GB"),
  })
  .strict();

const townSchema = z
  .object({
    country: z
      .string()
      .min(2)
      .max(2)
      .regex(/^[A-Za-z]{2}$/)
      .describe("ISO 3166-1 alpha-2 country code, e.g. GB"),
    town: z.string().min(1).describe("Town name, case insensitive"),
  })
  .strict();

const geoLocationSchema = z
  .object({
    latitude: z
      .union([z.string().regex(/^-?\d{1,3}(\.\d+)?$/), z.number().min(-90).max(90)])
      .describe("Latitude in decimal degrees, e.g. 51.50551621597067"),
    longitude: z
      .union([z.string().regex(/^-?\d{1,3}(\.\d+)?$/), z.number().min(-180).max(180)])
      .describe("Longitude in decimal degrees, e.g. -0.0180120225995"),
    radius: z
      .number()
      .int()
      .min(1)
      .max(10)
      .describe("Search radius in miles as an integer between 1 and 10"),
  })
  .strict();

const postcodeSchema = z
  .object({
    postcode: z
      .string()
      .min(5)
      .max(8)
      .regex(/^[A-Za-z0-9]+$/)
      .describe("UK postcode with no spaces or special characters, e.g. SW1A1AA"),
  })
  .strict();

const sortCodeSchema = z
  .object({
    sortcode: z
      .string()
      .regex(/^\d{6}$/)
      .describe("Six digit UK sort code with no spaces or dashes, e.g. 400003"),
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
      name: "get_all_branches",
      description:
        "Return branch details for every HSBC branch in the United Kingdom per the Open Banking v2.2 standard (GET /open-banking/v2.2/branches).",
      method: "GET",
      path: "/open-banking/v2.2/branches",
      operationId: "getAllBranches",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<BranchDefinitionMeta> => client.getAllBranches()),
    },
    {
      name: "get_branches_by_country",
      description:
        "Return branch details for every HSBC branch in the given country (GET /x-open-banking/v2.2/branches/country/{country}).",
      method: "GET",
      path: "/x-open-banking/v2.2/branches/country/{country}",
      operationId: "getBranchesByCountry",
      inputSchema: countrySchema,
      handler: (input) =>
        run(countrySchema, input, async (parsed): Promise<BranchDefinitionMeta> =>
          client.getBranchesByCountry(parsed.country)
        ),
    },
    {
      name: "get_branches_by_country_and_town",
      description:
        "Return branch details for every HSBC branch in a town of a country (GET /x-open-banking/v2.2/branches/country/{country}/town/{town}).",
      method: "GET",
      path: "/x-open-banking/v2.2/branches/country/{country}/town/{town}",
      operationId: "getBranchesByCountryAndTown",
      inputSchema: townSchema,
      handler: (input) =>
        run(townSchema, input, async (parsed): Promise<BranchDefinitionMeta> =>
          client.getBranchesByCountryAndTown(parsed.country, parsed.town)
        ),
    },
    {
      name: "get_branches_by_geo_location",
      description:
        "Return branch details for every HSBC branch within a radius of 1 to 10 miles of a latitude/longitude pair (GET /x-open-banking/v2.2/branches/geo-location/lat/{latitude}/long/{longitude}).",
      method: "GET",
      path: "/x-open-banking/v2.2/branches/geo-location/lat/{latitude}/long/{longitude}",
      operationId: "getBranchesByGeoLocation",
      inputSchema: geoLocationSchema,
      handler: (input) =>
        run(geoLocationSchema, input, async (parsed): Promise<BranchDefinitionMeta> =>
          client.getBranchesByGeoLocation(parsed.latitude, parsed.longitude, parsed.radius)
        ),
    },
    {
      name: "get_branches_by_postcode",
      description:
        "Return branch details for every HSBC branch within a 5 mile radius of a postcode (GET /x-open-banking/v2.2/branches/postcode/{postcode}).",
      method: "GET",
      path: "/x-open-banking/v2.2/branches/postcode/{postcode}",
      operationId: "getBranchesByPostcode",
      inputSchema: postcodeSchema,
      handler: (input) =>
        run(postcodeSchema, input, async (parsed): Promise<BranchDefinitionMeta> =>
          client.getBranchesByPostcode(parsed.postcode)
        ),
    },
    {
      name: "get_branches_by_sort_code",
      description:
        "Return branch details for the HSBC branch identified by its six digit sort code (GET /x-open-banking/v2.2/branches/sortcode/{sortcode}).",
      method: "GET",
      path: "/x-open-banking/v2.2/branches/sortcode/{sortcode}",
      operationId: "getBranchesBySortCode",
      inputSchema: sortCodeSchema,
      handler: (input) =>
        run(sortCodeSchema, input, async (parsed): Promise<BranchDefinitionMeta> =>
          client.getBranchesBySortCode(parsed.sortcode)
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
