import { z } from "zod";
import {
  ApiError,
  DepartureBoardClient,
  type ServiceDetails,
  type StationBoard,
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

/** Semantic MCP server exposing every operation of the departureboard.io API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-departureboard.io-2.0-openapi";
const SERVER_VERSION = "2.0.0";

const crsSchema = z
  .string()
  .length(3)
  .regex(/^[A-Za-z0-9]{3}$/)
  .describe("CRS station code, e.g. KGX for London Kings Cross");

const apiKeySchema = z
  .string()
  .min(1)
  .describe("National Rail OpenLDBWS API key whitelisted with departureboard.io");

const numServicesSchema = z
  .number()
  .int()
  .min(1)
  .max(10_000)
  .optional()
  .describe("Maximum number of services to return (server default 10)");

const timeOffsetSchema = z
  .number()
  .int()
  .min(-239)
  .max(119)
  .optional()
  .describe("Minutes to offset the query window by (server default 0)");

const timeWindowSchema = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("Size of the query window in minutes (server default 120)");

const serviceDetailsSchema = z
  .boolean()
  .optional()
  .describe("Include calling points for each service (server default true)");

const filterStationSchema = z
  .string()
  .length(3)
  .regex(/^[A-Za-z0-9]{3}$/)
  .optional()
  .describe("CRS code used to filter services");

const boardFields = {
  apiKey: apiKeySchema,
  numServices: numServicesSchema,
  timeOffset: timeOffsetSchema,
  timeWindow: timeWindowSchema,
  serviceDetails: serviceDetailsSchema,
  filterStation: filterStationSchema,
};

const arrivalsAndDeparturesInputSchema = z
  .object({
    crs: crsSchema,
    ...boardFields,
    filterType: z
      .enum(["from", "to"])
      .optional()
      .describe("Apply filterStation to services arriving to (to) or leaving from (from) the station"),
  })
  .strict();

const arrivalsInputSchema = z.object({ crs: crsSchema, ...boardFields }).strict();

const departuresInputSchema = z.object({ crs: crsSchema, ...boardFields }).strict();

const filterListSchema = z
  .string()
  .min(3)
  .describe("Comma separated destination CRS codes, up to 20 entries, e.g. HAY,EAL,PAD");

const filteredDeparturesInputSchema = z
  .object({
    crs: crsSchema,
    apiKey: apiKeySchema,
    filterList: filterListSchema,
    timeOffset: timeOffsetSchema,
    timeWindow: timeWindowSchema,
    serviceDetails: serviceDetailsSchema,
  })
  .strict();

const serviceDetailsInputSchema = z
  .object({
    serviceID: z
      .string()
      .min(1)
      .describe('URL-safe Service ID, e.g. "qsec4O8LW7k8ITcOt_ir4Q--"'),
    apiKey: apiKeySchema,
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
export function createMcpTools(client: DepartureBoardClient): readonly McpTool[] {
  return [
    {
      name: "get_arrivals_and_departures_by_crs",
      description:
        "List services arriving to and departing from a UK station by CRS code, with optional station filter (GET /getArrivalsAndDeparturesByCRS/{CRS}).",
      method: "GET",
      path: "/getArrivalsAndDeparturesByCRS/{CRS}",
      operationId: "getArrivalsAndDeparturesByCRS",
      inputSchema: arrivalsAndDeparturesInputSchema,
      handler: (input) =>
        run(arrivalsAndDeparturesInputSchema, input, async (parsed): Promise<StationBoard> =>
          client.getArrivalsAndDeparturesByCRS(parsed.crs, {
            apiKey: parsed.apiKey,
            numServices: parsed.numServices,
            timeOffset: parsed.timeOffset,
            timeWindow: parsed.timeWindow,
            serviceDetails: parsed.serviceDetails,
            filterStation: parsed.filterStation,
            filterType: parsed.filterType,
          })
        ),
    },
    {
      name: "get_arrivals_by_crs",
      description:
        "List services arriving at a UK station by CRS code (GET /getArrivalsByCRS/{CRS}).",
      method: "GET",
      path: "/getArrivalsByCRS/{CRS}",
      operationId: "getArrivalsByCRS",
      inputSchema: arrivalsInputSchema,
      handler: (input) =>
        run(arrivalsInputSchema, input, async (parsed): Promise<StationBoard> =>
          client.getArrivalsByCRS(parsed.crs, {
            apiKey: parsed.apiKey,
            numServices: parsed.numServices,
            timeOffset: parsed.timeOffset,
            timeWindow: parsed.timeWindow,
            serviceDetails: parsed.serviceDetails,
            filterStation: parsed.filterStation,
          })
        ),
    },
    {
      name: "get_departures_by_crs",
      description:
        "List services departing from a UK station by CRS code (GET /getDeparturesByCRS/{CRS}).",
      method: "GET",
      path: "/getDeparturesByCRS/{CRS}",
      operationId: "getDeparturesByCRS",
      inputSchema: departuresInputSchema,
      handler: (input) =>
        run(departuresInputSchema, input, async (parsed): Promise<StationBoard> =>
          client.getDeparturesByCRS(parsed.crs, {
            apiKey: parsed.apiKey,
            numServices: parsed.numServices,
            timeOffset: parsed.timeOffset,
            timeWindow: parsed.timeWindow,
            serviceDetails: parsed.serviceDetails,
            filterStation: parsed.filterStation,
          })
        ),
    },
    {
      name: "get_fastest_departures_by_crs",
      description:
        "Return the fastest departing service to each requested destination from a station (GET /getFastestDeparturesByCRS/{CRS}).",
      method: "GET",
      path: "/getFastestDeparturesByCRS/{CRS}",
      operationId: "getFastestDeparturesByCRS",
      inputSchema: filteredDeparturesInputSchema,
      handler: (input) =>
        run(filteredDeparturesInputSchema, input, async (parsed): Promise<StationBoard> =>
          client.getFastestDeparturesByCRS(parsed.crs, {
            apiKey: parsed.apiKey,
            filterList: parsed.filterList,
            timeOffset: parsed.timeOffset,
            timeWindow: parsed.timeWindow,
            serviceDetails: parsed.serviceDetails,
          })
        ),
    },
    {
      name: "get_next_departures_by_crs",
      description:
        "Return the next departing service to each requested destination from a station (GET /getNextDeparturesByCRS/{CRS}).",
      method: "GET",
      path: "/getNextDeparturesByCRS/{CRS}",
      operationId: "getNextDeparturesByCRS",
      inputSchema: filteredDeparturesInputSchema,
      handler: (input) =>
        run(filteredDeparturesInputSchema, input, async (parsed): Promise<StationBoard> =>
          client.getNextDeparturesByCRS(parsed.crs, {
            apiKey: parsed.apiKey,
            filterList: parsed.filterList,
            timeOffset: parsed.timeOffset,
            timeWindow: parsed.timeWindow,
            serviceDetails: parsed.serviceDetails,
          })
        ),
    },
    {
      name: "get_service_details_by_id",
      description:
        "Look up a service by its URL-safe Service ID, returning calling points and operator details (GET /getServiceDetailsByID/{serviceID}).",
      method: "GET",
      path: "/getServiceDetailsByID/{serviceID}",
      operationId: "getServiceDetailsByID",
      inputSchema: serviceDetailsInputSchema,
      handler: (input) =>
        run(serviceDetailsInputSchema, input, async (parsed): Promise<ServiceDetails> =>
          client.getServiceDetailsByID(parsed.serviceID, { apiKey: parsed.apiKey })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DepartureBoardClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DepartureBoardClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DepartureBoardClient());

export type { ServiceDetails, StationBoard };
