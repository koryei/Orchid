/**
 * Semantic MCP server for the VA Facilities API.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import type { FacilitiesClient } from "./client";
import { FacilitiesClient as FacilitiesClientImpl } from "./client";
import type { BulkDownloadFormat, FacilitiesResponse, GeoFacilitiesResponse, NearbyResponse } from "./types";

/** Facility type filter shared by the query endpoints. */
const facilityTypeFilter = z.enum(["health", "cemetery", "benefits", "vet_center"]);

/** Pagination controls shared by the paginated query endpoints. */
const paginationFields = {
  /** Page of results to return (1-based). */
  page: z.number().int().min(1).optional(),
  /** Number of results per page. */
  per_page: z.number().int().min(1).max(1000).optional(),
};

/** Input schema for `get_facilities_by_location`. */
export const facilitiesQuerySchema = z
  .object({
    /** Comma-separated facility IDs to retrieve in a single request. */
    ids: z.array(z.string().min(1)).optional(),
    /** Zip code to search (only the first five digits are used). */
    zip: z.string().min(5).max(10).optional(),
    /** Two character state code to search. */
    state: z.string().min(2).max(2).optional(),
    /** Latitude of the point to search from (WGS84). */
    lat: z.number().min(-90).max(90).optional(),
    /** Longitude of the point to search from (WGS84). */
    long: z.number().min(-180).max(180).optional(),
    /** Radial distance in miles from the given latitude/longitude. */
    radius: z.number().positive().optional(),
    /** Bounding box: longitude, latitude, longitude, latitude. */
    bbox: z.array(z.number()).length(4).optional(),
    /** VISN number to search. */
    visn: z.number().optional(),
    /** Facility type filter. */
    type: facilityTypeFilter.optional(),
    /** Facility service filters. */
    services: z.array(z.string().min(1)).optional(),
    /** Mobile facility filter. */
    mobile: z.boolean().optional(),
    ...paginationFields,
  })
  .strict();

/** Input schema for `get_all_facilities`. */
export const allFacilitiesSchema = z
  .object({
    /** Requested response media type; defaults to GeoJSON. */
    accept: z.enum(["application/geo+json", "application/vnd.geo+json", "text/csv"]).optional(),
  })
  .strict();

/** Input schema for `get_facility_by_id`. */
export const facilityIdSchema = z
  .object({
    /** Facility ID of the form `<prefix>_<station>`, e.g. `vha_688`. */
    id: z.string().regex(/^[a-z]{2,3}_[A-Za-z0-9]+$/, "Facility ID must look like vha_688"),
  })
  .strict();

/** Input schema for `get_facility_ids`. */
export const facilityIdsQuerySchema = z
  .object({
    /** Optional facility type filter. */
    type: facilityTypeFilter.optional(),
  })
  .strict();

/** Input schema for `get_nearby_facilities`. */
export const nearbyQuerySchema = z
  .object({
    /** Latitude of the origin location. */
    lat: z.number().min(-90).max(90).optional(),
    /** Longitude of the origin location. */
    lng: z.number().min(-180).max(180).optional(),
    /** Street address of the origin location. */
    street_address: z.string().min(1).optional(),
    /** City of the origin location. */
    city: z.string().min(1).optional(),
    /** Two character state code of the origin location. */
    state: z.string().min(1).optional(),
    /** Zip code of the origin location. */
    zip: z.string().min(5).max(10).optional(),
    /** Maximum drive time in minutes (default 90). */
    drive_time: z.union([
      z.literal(10),
      z.literal(20),
      z.literal(30),
      z.literal(40),
      z.literal(50),
      z.literal(60),
      z.literal(70),
      z.literal(80),
      z.literal(90),
    ]).optional(),
    /** Facility service filters. */
    services: z.array(z.string().min(1)).optional(),
  })
  .strict()
  .refine((value) => (value.lat !== undefined && value.lng !== undefined) || value.street_address !== undefined || value.city !== undefined || value.zip !== undefined, {
    message: "Provide lat and lng, or an address (street_address, city or zip)",
  });

/** A single MCP tool definition. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  /** Executes the tool against a configured SDK client. */
  readonly handler: (client: FacilitiesClient, args: unknown) => Promise<unknown>;
}

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = [
  {
    name: "get_facilities_by_location",
    description:
      "Query VA facilities by bounding box, latitude/longitude, state, VISN, zip code or IDs, with optional type, service and mobile filters. Results are paginated with links and meta.",
    method: "GET",
    path: "/facilities",
    operationId: "getFacilitiesByLocation",
    inputSchema: facilitiesQuerySchema,
    handler: async (client, args): Promise<FacilitiesResponse> =>
      client.getFacilitiesByLocation(facilitiesQuerySchema.parse(args)),
  },
  {
    name: "get_all_facilities",
    description:
      "Bulk download information for all VA facilities as a GeoJSON FeatureCollection (default) or as CSV. CSV omits services, satisfaction and wait times.",
    method: "GET",
    path: "/facilities/all",
    operationId: "getAllFacilities",
    inputSchema: allFacilitiesSchema,
    handler: async (client, args): Promise<GeoFacilitiesResponse | string> => {
      const parsed = allFacilitiesSchema.parse(args);
      const accept = parsed.accept as BulkDownloadFormat | undefined;
      return client.getAllFacilities(accept === undefined ? {} : { accept });
    },
  },
  {
    name: "get_facility_by_id",
    description: "Retrieve a specific VA facility by ID, where the ID has the form `<prefix>_<station>` (e.g. vha_688).",
    method: "GET",
    path: "/facilities/{id}",
    operationId: "getFacilityById",
    inputSchema: facilityIdSchema,
    handler: async (client, args) => client.getFacilityById(facilityIdSchema.parse(args).id),
  },
  {
    name: "get_facility_ids",
    description: "Bulk download of all available VA facility IDs, optionally filtered by facility type.",
    method: "GET",
    path: "/ids",
    operationId: "getFacilityIds",
    inputSchema: facilityIdsQuerySchema,
    handler: async (client, args) => client.getFacilityIds(facilityIdsQuerySchema.parse(args)),
  },
  {
    name: "get_nearby_facilities",
    description:
      "Retrieve all VA health facilities reachable by driving within a specified time from a location given by coordinates or address, with optional service filters.",
    method: "GET",
    path: "/nearby",
    operationId: "getNearbyFacilities",
    inputSchema: nearbyQuerySchema,
    handler: async (client, args): Promise<NearbyResponse> => client.getNearbyFacilities(nearbyQuerySchema.parse(args)),
  },
];

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Validate tool arguments and run the matching handler. */
export async function callTool(client: FacilitiesClient, name: string, args: unknown): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(client, args);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to the given client (or a default one). */
export function createMcpServer(client: FacilitiesClient = new FacilitiesClientImpl()): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
