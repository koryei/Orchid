/**
 * Semantic MCP server for the BikeWise API v2.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  BikeWiseClient,
  INCIDENT_TYPES,
  type ClientOptions,
  type Incident,
  type IncidentsResponse,
  type LocationsResponse,
} from "./client.js";

const incidentTypeSchema = z
  .enum(INCIDENT_TYPES)
  .describe("Only incidents of a specific type: crash, hazard, theft, unconfirmed, infrastructure_issue or chop_shop.");

const occurredBeforeSchema = z
  .number()
  .int()
  .describe("End of period as a unix timestamp; only incidents that occurred before it are returned.");

const occurredAfterSchema = z
  .number()
  .int()
  .describe("Start of period as a unix timestamp; only incidents that occurred after it are returned.");

const proximitySchema = z
  .string()
  .min(1)
  .describe(
    "Center of the proximity search: an ip address, an address, a zipcode, a city or latitude,longitude, e.g. 45.521728,-122.67326."
  );

const proximitySquareSchema = z
  .number()
  .int()
  .positive()
  .describe("Length of the sides of the square used for the proximity search, centered on proximity. Defaults to 100.");

const querySchema = z.string().min(1).describe("Full text search over incident titles, descriptions and addresses.");

const pageSchema = z.number().int().positive().describe("Page of results to fetch, defaults to 1.");

const perPageSchema = z.number().int().positive().describe("Number of results to return per page.");

const limitSchema = z
  .number()
  .int()
  .positive()
  .describe("Max number of results to return for the unpaginated locations endpoints. Defaults to 100.");

const allSchema = z
  .boolean()
  .describe("Return all matches, ignoring limit. The payload can grow beyond 4mb, so use sparingly.");

const idSchema = z.number().int().positive().describe("Incident ID.");

/** Query input for GET /v2/incidents. */
export const incidentsQueryInput = z
  .object({
    page: pageSchema.optional(),
    per_page: perPageSchema.optional(),
    occurred_before: occurredBeforeSchema.optional(),
    occurred_after: occurredAfterSchema.optional(),
    incident_type: incidentTypeSchema.optional(),
    proximity: proximitySchema.optional(),
    proximity_square: proximitySquareSchema.optional(),
    query: querySchema.optional(),
  })
  .strict();

/** Path input for GET /v2/incidents/{id}. */
export const incidentByIdInput = z.object({ id: idSchema }).strict();

/** Query input for GET /v2/locations. */
export const locationsQueryInput = z
  .object({
    occurred_before: occurredBeforeSchema.optional(),
    occurred_after: occurredAfterSchema.optional(),
    incident_type: incidentTypeSchema.optional(),
    proximity: proximitySchema.optional(),
    proximity_square: proximitySquareSchema.optional(),
    query: querySchema.optional(),
    limit: limitSchema.optional(),
    all: allSchema.optional(),
  })
  .strict();

/** Query input for GET /v2/locations/markers. */
export const locationMarkersQueryInput = locationsQueryInput;

export type IncidentsQueryInput = z.infer<typeof incidentsQueryInput>;
export type IncidentByIdInput = z.infer<typeof incidentByIdInput>;
export type LocationsQueryInput = z.infer<typeof locationsQueryInput>;

/** A single MCP tool definition. */
export interface McpTool<TInput = unknown, TOutput = unknown> {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  /** Validates the arguments and executes the operation against the SDK client. */
  readonly handler: (input: unknown) => Promise<TOutput>;
}

/** Build the MCP tool manifest bound to one SDK client. */
export function createTools(client: BikeWiseClient): readonly McpTool[] {
  return [
    {
      name: "bikewise_incidents_list",
      description:
        "List bike incidents (crashes, hazards, thefts and more) matching filters such as page, incident type, date range, proximity and full-text query.",
      method: "GET",
      path: "/v2/incidents",
      operationId: "GET--version-incidents---format-",
      inputSchema: incidentsQueryInput,
      handler: async (input: unknown): Promise<IncidentsResponse> =>
        client.listIncidents(incidentsQueryInput.parse(input)),
    },
    {
      name: "bikewise_incident_get",
      description: "Fetch the full detail of a single bike incident by its numeric id.",
      method: "GET",
      path: "/v2/incidents/{id}",
      operationId: "GET--version-incidents--id---format-",
      inputSchema: incidentByIdInput,
      handler: async (input: unknown): Promise<Incident> =>
        client.getIncident(incidentByIdInput.parse(input)),
    },
    {
      name: "bikewise_locations_list",
      description:
        "Return matching incidents as a GeoJSON FeatureCollection for mapping, honoring the same filters as the incidents endpoint plus limit and all.",
      method: "GET",
      path: "/v2/locations",
      operationId: "GET--version-locations---format-",
      inputSchema: locationsQueryInput,
      handler: async (input: unknown): Promise<LocationsResponse> =>
        client.listLocations(locationsQueryInput.parse(input)),
    },
    {
      name: "bikewise_locations_markers",
      description:
        "Return matching incidents as a GeoJSON FeatureCollection of simplestyled mapbox markers, honoring the same filters as the locations endpoint.",
      method: "GET",
      path: "/v2/locations/markers",
      operationId: "GET--version-locations-markers---format-",
      inputSchema: locationMarkersQueryInput,
      handler: async (input: unknown): Promise<LocationsResponse> =>
        client.listLocationMarkers(locationMarkersQueryInput.parse(input)),
    },
  ];
}

/** Default tool manifest using a client configured from the environment. */
export const MCP_TOOLS: readonly McpTool[] = createTools(new BikeWiseClient());

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to a client built from the given options. */
export function createMcpServer(options: ClientOptions = {}): McpServer {
  const tools = createTools(new BikeWiseClient(options));
  return {
    tools,
    callTool: async (name: string, args: unknown): Promise<unknown> => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`Unknown MCP tool: ${name}`);
      }
      return tool.handler(args);
    },
  };
}
