import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CopyrightFormat,
  type MapLayer,
  type RasterStyle,
  type RasterTileFormat,
  type RasterView,
  type StaticImageFormat,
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

/** Semantic MCP server exposing every operation of the TomTom Maps API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-tomtom.com-maps-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const copyrightFormatSchema = z.enum(["json", "jsonp", "xml"]).describe("Format of the response");
const versionNumberSchema = z.literal(1).default(1).describe("Version of the service to call (current: 1)");
const callbackSchema = z
  .string()
  .min(1)
  .optional()
  .describe("JSONP callback method, only used when format is jsonp");
const layerSchema = z.enum(["basic", "hybrid", "labels"]).describe("Layer of tile or image to be rendered");
const rasterStyleSchema = z.enum(["main", "night"]).describe("Style of the map");
const rasterViewSchema = z.enum(["Unified", "IN"]).describe("Geopolitical view used for rendering");
const zoomSchema = z
  .number()
  .int()
  .min(0)
  .max(22)
  .describe("Zoom level, 0 (whole world) up to 22");
const tileCoordSchema = z.number().int().min(0).describe("Tile coordinate on the zoom grid");

const copyrightsSchema = z
  .object({
    versionNumber: versionNumberSchema.optional(),
    format: copyrightFormatSchema,
    callback: callbackSchema,
  })
  .strict();

const copyrightsBoundingBoxSchema = z
  .object({
    versionNumber: versionNumberSchema.optional(),
    format: copyrightFormatSchema,
    minLon: z.number().min(-180).max(180).describe("Minimum longitude of the bounding box"),
    minLat: z.number().min(-90).max(90).describe("Minimum latitude of the bounding box"),
    maxLon: z.number().min(-180).max(180).describe("Maximum longitude of the bounding box"),
    maxLat: z.number().min(-90).max(90).describe("Maximum latitude of the bounding box"),
    callback: callbackSchema,
  })
  .strict();

const copyrightsTileSchema = z
  .object({
    versionNumber: versionNumberSchema.optional(),
    format: copyrightFormatSchema,
    zoom: z.number().int().min(0).max(18).describe("Zoom level of the tile"),
    x: tileCoordSchema.describe("X coordinate of the tile on the zoom grid"),
    y: tileCoordSchema.describe("Y coordinate of the tile on the zoom grid"),
    callback: callbackSchema,
  })
  .strict();

const staticImageSchema = z
  .object({
    versionNumber: versionNumberSchema.optional(),
    layer: layerSchema.optional(),
    style: rasterStyleSchema.optional(),
    format: z.enum(["png", "jpg", "jpeg"]).optional().describe("Image format to be returned"),
    zoom: zoomSchema.optional(),
    center: z
      .string()
      .regex(/^-*\d+\.*\d*, *-*\d+\.*\d*$/)
      .optional()
      .describe('Center point of the image as "lon, lat"; use with width and height'),
    width: z.number().int().min(1).max(8192).optional().describe("Image width in pixels"),
    height: z.number().int().min(1).max(8192).optional().describe("Image height in pixels"),
    bbox: z
      .string()
      .regex(/^(-*\d+\.*\d*,){3}(-*\d+\.*\d*)$/)
      .optional()
      .describe("Bounding box minLon,minLat,maxLon,maxLat; mutually exclusive with center/width/height"),
    view: rasterViewSchema.optional(),
  })
  .strict();

const vectorTileSchema = z
  .object({
    versionNumber: versionNumberSchema.optional(),
    layer: layerSchema,
    style: z.literal("main").describe("Style of the vector tile"),
    zoom: zoomSchema,
    x: tileCoordSchema,
    y: tileCoordSchema,
    view: z.enum(["Unified", "IL", "IN"]).optional().describe("Geopolitical view used for rendering"),
    language: z.string().min(1).optional().describe("Language used for labels (default NGT)"),
  })
  .strict();

const rasterTileSchema = z
  .object({
    versionNumber: versionNumberSchema.optional(),
    layer: layerSchema,
    style: rasterStyleSchema,
    zoom: zoomSchema,
    x: tileCoordSchema,
    y: tileCoordSchema,
    format: z.enum(["jpg", "png"]).describe("Format of the response"),
    tileSize: z.union([z.literal(256), z.literal(512)]).optional().describe("Tile dimensions in pixels"),
    view: rasterViewSchema.optional(),
  })
  .strict();

const wmsMapSchema = z
  .object({
    versionNumber: versionNumberSchema.optional(),
    request: z.literal("GetMap"),
    srs: z.enum(["EPSG:3857", "EPSG:4326"]).describe("Projection used for the bbox"),
    bbox: z
      .string()
      .regex(/^(-*\d+\.*\d*, *){3}(-*\d+\.*\d*)$/)
      .describe("Bounding box minLon,minLat,maxLon,maxLat in the srs projection"),
    width: z.number().int().min(1).describe("Width of the resulting image in pixels (max 2048)"),
    height: z.number().int().min(1).describe("Height of the resulting image in pixels (max 2048)"),
    format: z.enum(["image/jpeg", "image/png"]).describe("Image format to be returned"),
    layers: z.literal("basic").describe("Map layers requested"),
    styles: z.literal("").optional().describe("Map styles; must be used and left blank"),
    service: z.literal("WMS").optional(),
    version: z.literal("1.1.1").describe("WMS service version"),
  })
  .strict();

const wmsCapabilitiesSchema = z
  .object({
    versionNumber: versionNumberSchema.optional(),
    service: z.literal("WMS"),
    request: z.literal("GetCapabilities"),
    version: z.literal("1.1.1").optional().describe("WMS service version"),
  })
  .strict();

const wmtsCapabilitiesSchema = z
  .object({
    versionNumber: versionNumberSchema.optional(),
    key: z.string().min(1).describe("Your API key for calling the WMTS service"),
    wmtsVersion: z.literal("1.0.0"),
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
      name: "get_copyrights",
      description: "Copyright information for the whole world from GET /map/{versionNumber}/copyrights.{format}.",
      method: "GET",
      path: "/map/{versionNumber}/copyrights.{format}",
      operationId: "getCopyrights",
      inputSchema: copyrightsSchema,
      handler: (input) =>
        run(copyrightsSchema, input, async (parsed): Promise<string> =>
          client.getCopyrights({
            versionNumber: parsed.versionNumber,
            format: parsed.format as CopyrightFormat,
            callback: parsed.callback,
          })
        ),
    },
    {
      name: "get_copyrights_caption",
      description: "Copyright captions for the map service from GET /map/{versionNumber}/copyrights/caption.{format}.",
      method: "GET",
      path: "/map/{versionNumber}/copyrights/caption.{format}",
      operationId: "getCopyrightsCaption",
      inputSchema: copyrightsSchema,
      handler: (input) =>
        run(copyrightsSchema, input, async (parsed): Promise<string> =>
          client.getCopyrightsCaption({
            versionNumber: parsed.versionNumber,
            format: parsed.format as CopyrightFormat,
            callback: parsed.callback,
          })
        ),
    },
    {
      name: "get_copyrights_bounding_box",
      description:
        "Copyright information for a bounding box from GET /map/{versionNumber}/copyrights/{minLon}/{minLat}/{maxLon}/{maxLat}.{format}.",
      method: "GET",
      path: "/map/{versionNumber}/copyrights/{minLon}/{minLat}/{maxLon}/{maxLat}.{format}",
      operationId: "getCopyrightsBoundingBox",
      inputSchema: copyrightsBoundingBoxSchema,
      handler: (input) =>
        run(copyrightsBoundingBoxSchema, input, async (parsed): Promise<string> =>
          client.getCopyrightsBoundingBox({
            versionNumber: parsed.versionNumber,
            format: parsed.format as CopyrightFormat,
            minLon: parsed.minLon,
            minLat: parsed.minLat,
            maxLon: parsed.maxLon,
            maxLat: parsed.maxLat,
            callback: parsed.callback,
          })
        ),
    },
    {
      name: "get_copyrights_tile",
      description:
        "Copyright information for a single map tile from GET /map/{versionNumber}/copyrights/{zoom}/{X}/{Y}.{format}.",
      method: "GET",
      path: "/map/{versionNumber}/copyrights/{zoom}/{X}/{Y}.{format}",
      operationId: "getCopyrightsTile",
      inputSchema: copyrightsTileSchema,
      handler: (input) =>
        run(copyrightsTileSchema, input, async (parsed): Promise<string> =>
          client.getCopyrightsTile({
            versionNumber: parsed.versionNumber,
            format: parsed.format as CopyrightFormat,
            zoom: parsed.zoom,
            x: parsed.x,
            y: parsed.y,
            callback: parsed.callback,
          })
        ),
    },
    {
      name: "get_static_image",
      description: "Render a rectangular raster map image from GET /map/{versionNumber}/staticimage.",
      method: "GET",
      path: "/map/{versionNumber}/staticimage",
      operationId: "getStaticImage",
      inputSchema: staticImageSchema,
      handler: (input) =>
        run(staticImageSchema, input, async (parsed) =>
          toBinarySummary(
            await client.getStaticImage({
              versionNumber: parsed.versionNumber,
              layer: parsed.layer as MapLayer | undefined,
              style: parsed.style as RasterStyle | undefined,
              format: parsed.format as StaticImageFormat | undefined,
              zoom: parsed.zoom,
              center: parsed.center,
              width: parsed.width,
              height: parsed.height,
              bbox: parsed.bbox,
              view: parsed.view as RasterView | undefined,
            })
          )
        ),
    },
    {
      name: "get_vector_tile",
      description:
        "Vector map tile from GET /map/{versionNumber}/tile/{layer}/{style}/{zoom}/{X}/{Y}.pbf.",
      method: "GET",
      path: "/map/{versionNumber}/tile/{layer}/{style}/{zoom}/{X}/{Y}.pbf",
      operationId: "getVectorTile",
      inputSchema: vectorTileSchema,
      handler: (input) =>
        run(vectorTileSchema, input, async (parsed) =>
          toBinarySummary(
            await client.getVectorTile({
              versionNumber: parsed.versionNumber,
              layer: parsed.layer as MapLayer,
              style: "main",
              zoom: parsed.zoom,
              x: parsed.x,
              y: parsed.y,
              view: parsed.view,
              language: parsed.language,
            })
          )
        ),
    },
    {
      name: "get_raster_tile",
      description:
        "Raster map tile from GET /map/{versionNumber}/tile/{layer}/{style}/{zoom}/{X}/{Y}.{format}.",
      method: "GET",
      path: "/map/{versionNumber}/tile/{layer}/{style}/{zoom}/{X}/{Y}.{format}",
      operationId: "getRasterTile",
      inputSchema: rasterTileSchema,
      handler: (input) =>
        run(rasterTileSchema, input, async (parsed) =>
          toBinarySummary(
            await client.getRasterTile({
              versionNumber: parsed.versionNumber,
              layer: parsed.layer as MapLayer,
              style: parsed.style as RasterStyle,
              zoom: parsed.zoom,
              x: parsed.x,
              y: parsed.y,
              format: parsed.format as RasterTileFormat,
              tileSize: parsed.tileSize,
              view: parsed.view as RasterView | undefined,
            })
          )
        ),
    },
    {
      name: "wms_get_map",
      description: "WMS 1.1.1 GetMap raster image from GET /map/{versionNumber}/wms/.",
      method: "GET",
      path: "/map/{versionNumber}/wms/",
      operationId: "GetMap",
      inputSchema: wmsMapSchema,
      handler: (input) =>
        run(wmsMapSchema, input, async (parsed) =>
          toBinarySummary(
            await client.getWmsMap({
              versionNumber: parsed.versionNumber,
              request: "GetMap",
              srs: parsed.srs,
              bbox: parsed.bbox,
              width: parsed.width,
              height: parsed.height,
              format: parsed.format,
              layers: "basic",
              styles: parsed.styles,
              service: parsed.service,
              version: "1.1.1",
            })
          )
        ),
    },
    {
      name: "wms_get_capabilities",
      description: "WMS 1.1.1 GetCapabilities description document from GET /map/{versionNumber}/wms//.",
      method: "GET",
      path: "/map/{versionNumber}/wms//",
      operationId: "GetCapabilities",
      inputSchema: wmsCapabilitiesSchema,
      handler: (input) =>
        run(wmsCapabilitiesSchema, input, async (parsed): Promise<string> =>
          client.getWmsCapabilities({
            versionNumber: parsed.versionNumber,
            service: "WMS",
            request: "GetCapabilities",
            version: parsed.version,
          })
        ),
    },
    {
      name: "get_wmts_capabilities",
      description:
        "WMTS 1.0.0 capabilities document from GET /map/{versionNumber}/wmts/{key}/{wmtsVersion}/WMTSCapabilities.xml.",
      method: "GET",
      path: "/map/{versionNumber}/wmts/{key}/{wmtsVersion}/WMTSCapabilities.xml",
      operationId: "getWmtsCapabilities",
      inputSchema: wmtsCapabilitiesSchema,
      handler: (input) =>
        run(wmtsCapabilitiesSchema, input, async (parsed): Promise<string> =>
          client.getWmtsCapabilities({
            versionNumber: parsed.versionNumber,
            key: parsed.key,
            wmtsVersion: "1.0.0",
          })
        ),
    },
  ];
}

function toBinarySummary(result: { contentType: string; bytes: Uint8Array }): {
  contentType: string;
  byteLength: number;
} {
  return { contentType: result.contentType, byteLength: result.bytes.length };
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
