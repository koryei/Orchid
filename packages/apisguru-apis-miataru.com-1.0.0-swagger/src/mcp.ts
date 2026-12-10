import { z } from "zod";
import {
  ApiError,
  MiataruClient,
  type Ack,
  type GetLocationGeoJSONResponse,
  type GetLocationHistoryResponse,
  type GetLocationResponse,
  type GetVisitorHistoryResponse,
  type MiataruConfig,
  type MiataruLocation,
  type MiataruUpdateConfig,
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

/** Semantic MCP server exposing every operation of the Miataru API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-miataru.com-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const configSchema = z
  .object({
    RequestMiataruDeviceID: z
      .string()
      .min(1)
      .describe("the ID of the device the request is sent from (or an identifier like an URL)"),
  })
  .strict();

const locationSchema = z
  .object({
    Device: z.string().min(1).describe("the unique id of this device"),
    Timestamp: z.string().min(1).describe("the javascript timestamp of this location update"),
    Longitude: z.string().min(1).describe("longitude of the position that is reported"),
    Latitude: z.string().min(1).describe("latitude of the position that is reported"),
    HorizontalAccuracy: z
      .string()
      .min(1)
      .describe("the accuracy of this location update in meters"),
  })
  .strict();

const getLocationSchema = z
  .object({
    MiataruConfig: configSchema
      .optional()
      .describe("the configuration for this request, it is optional"),
    MiataruGetLocation: z
      .array(
        z
          .object({ Device: z.string().min(1).describe("the unique device id of a device") })
          .strict()
      )
      .min(1)
      .describe("one or more devices for which the location should be retrieved"),
  })
  .strict();

const geoJsonSchema = z
  .object({
    deviceID: z
      .string()
      .min(1)
      .describe("the unique device ID of the device the location is requested from"),
  })
  .strict();

const historySchema = z
  .object({
    MiataruConfig: configSchema.optional(),
    MiataruGetLocationHistory: z
      .object({
        Device: z
          .string()
          .min(1)
          .describe("the device id of which the location history is requested"),
        Amount: z
          .string()
          .min(1)
          .describe("the maximum number of location history entries requested"),
      })
      .strict(),
  })
  .strict();

const visitorHistorySchema = z
  .object({
    MiataruGetVisitorHistory: z
      .object({
        Device: z
          .string()
          .min(1)
          .describe("the device id of which the visitor history is requested"),
        Amount: z
          .string()
          .min(1)
          .describe("the maximum number of visitor history entries to retrieve"),
      })
      .strict(),
  })
  .strict();

const updateLocationSchema = z
  .object({
    MiataruConfig: z
      .object({
        EnableLocationHistory: z
          .string()
          .min(1)
          .describe("whether the server stores a location history, either True or False"),
        LocationDataRetentionTime: z
          .string()
          .min(1)
          .describe("amount of minutes the server keeps location data before removing it"),
      })
      .strict()
      .describe("the configuration for this request"),
    MiataruLocation: z
      .array(locationSchema)
      .min(1)
      .describe("the locations that shall be published for the devices"),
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

function optionalConfig(
  config: { readonly RequestMiataruDeviceID: string } | undefined
): { MiataruConfig?: MiataruConfig } {
  return config === undefined
    ? {}
    : { MiataruConfig: { RequestMiataruDeviceID: config.RequestMiataruDeviceID } };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: MiataruClient): readonly McpTool[] {
  return [
    {
      name: "get_location",
      description:
        "Retrieve the latest known location of one or more devices via POST /GetLocation. " +
        "MiataruConfig is optional and identifies the requesting device.",
      method: "POST",
      path: "/GetLocation",
      operationId: "getLocation",
      inputSchema: getLocationSchema,
      handler: (input) =>
        run(getLocationSchema, input, async (parsed): Promise<GetLocationResponse> =>
          client.getLocation({
            ...optionalConfig(parsed.MiataruConfig),
            MiataruGetLocation: parsed.MiataruGetLocation.map((entry) => ({
              Device: entry.Device,
            })),
          })
        ),
    },
    {
      name: "get_location_geojson",
      description:
        "Retrieve a device location in GeoJSON format via GET /GetLocationGeoJSON/{deviceID}.",
      method: "GET",
      path: "/GetLocationGeoJSON/{deviceID}",
      operationId: "getLocationGeoJSON",
      inputSchema: geoJsonSchema,
      handler: (input) =>
        run(geoJsonSchema, input, async (parsed): Promise<GetLocationGeoJSONResponse> =>
          client.getLocationGeoJSON(parsed.deviceID)
        ),
    },
    {
      name: "get_location_history",
      description:
        "Retrieve the stored location history of a device via POST /GetLocationHistory. " +
        "History exists only when the client enabled EnableLocationHistory on update.",
      method: "POST",
      path: "/GetLocationHistory",
      operationId: "getLocationHistory",
      inputSchema: historySchema,
      handler: (input) =>
        run(historySchema, input, async (parsed): Promise<GetLocationHistoryResponse> =>
          client.getLocationHistory({
            ...optionalConfig(parsed.MiataruConfig),
            MiataruGetLocationHistory: {
              Device: parsed.MiataruGetLocationHistory.Device,
              Amount: parsed.MiataruGetLocationHistory.Amount,
            },
          })
        ),
    },
    {
      name: "get_visitor_history",
      description:
        "Retrieve the visitor history of a device via POST /GetVisitorHistory. " +
        "Visitors are recorded on every request for a device location or history.",
      method: "POST",
      path: "/GetVisitorHistory",
      operationId: "getVisitorHistory",
      inputSchema: visitorHistorySchema,
      handler: (input) =>
        run(visitorHistorySchema, input, async (parsed): Promise<GetVisitorHistoryResponse> =>
          client.getVisitorHistory({
            MiataruGetVisitorHistory: {
              Device: parsed.MiataruGetVisitorHistory.Device,
              Amount: parsed.MiataruGetVisitorHistory.Amount,
            },
          })
        ),
    },
    {
      name: "update_location",
      description:
        "Publish new locations for devices via POST /UpdateLocation. The device does not need " +
        "to be known beforehand; the server creates a unique identifier for it.",
      method: "POST",
      path: "/UpdateLocation",
      operationId: "updateLocation",
      inputSchema: updateLocationSchema,
      handler: (input) =>
        run(updateLocationSchema, input, async (parsed): Promise<Ack> => {
          const config: MiataruUpdateConfig = {
            EnableLocationHistory: parsed.MiataruConfig.EnableLocationHistory,
            LocationDataRetentionTime: parsed.MiataruConfig.LocationDataRetentionTime,
          };
          return client.updateLocation({
            MiataruConfig: config,
            MiataruLocation: parsed.MiataruLocation.map(
              (entry): MiataruLocation => ({
                Device: entry.Device,
                Timestamp: entry.Timestamp,
                Longitude: entry.Longitude,
                Latitude: entry.Latitude,
                HorizontalAccuracy: entry.HorizontalAccuracy,
              })
            ),
          });
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MiataruClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MiataruClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MiataruClient());
