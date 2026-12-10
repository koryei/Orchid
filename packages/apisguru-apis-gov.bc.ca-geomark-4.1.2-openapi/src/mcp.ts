import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type GeomarkFormat,
  type GeomarkResult,
  type Srid,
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

/** Semantic MCP server exposing every operation of the GeoMark API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-gov.bc.ca-geomark-4.1.2-openapi";
const SERVER_VERSION = "4.1.2";

const formatSchema = z.enum([
  "json",
  "xml",
  "kml",
  "kmz",
  "shp",
  "shpz",
  "geojson",
  "gml",
  "gpkg",
  "wkt",
]);

const sridSchema = z.union([
  z.literal(4326),
  z.literal(3005),
  z.literal(3857),
  z.literal(26907),
  z.literal(26908),
  z.literal(26909),
  z.literal(26910),
  z.literal(26911),
]);

const geomarkIdSchema = z
  .string()
  .min(1)
  .max(200)
  .describe("The unique identifier for the geomark, e.g. gm-abcdefghijklmnopqrstuv0bcislands");

const bufferSchema = {
  bufferMetres: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Buffer width in metres applied to input geometries"),
  bufferJoin: z.enum(["ROUND", "MITRE", "BEVEL"]).optional().describe("Buffer join style for line and polygon edges"),
  bufferCap: z.enum(["ROUND", "SQUARE", "FLAT"]).optional().describe("Buffer end-cap style for buffered lines"),
  bufferMitreLimit: z
    .number()
    .int()
    .positive()
    .optional()
    .describe("Maximum mitre ratio before falling back to a bevel join"),
  bufferSegments: z
    .number()
    .int()
    .positive()
    .optional()
    .describe("Line segments per quadrant used to approximate round curves"),
};

const redirectSchema = {
  callback: z.string().min(1).optional().describe("JSONP callback wrapping the JSON result"),
  redirectUrl: z.string().min(1).optional().describe("External URL to redirect to after creation"),
  failureRedirectUrl: z.string().min(1).optional().describe("External URL to redirect to when creation fails"),
};

const downloadSchema = z
  .object({
    geomarkId: geomarkIdSchema,
    fileFormatExtension: formatSchema.describe("The file format name extension of the download"),
    srid: sridSchema.optional().describe("Coordinate system the geometry should be converted to"),
  })
  .strict();

const copySchema = z
  .object({
    geomarkUrl: z
      .union([z.string().min(1), z.array(z.string().min(1)).min(1)])
      .describe("One or more geomark URLs or identifiers to create the new geomark from"),
    resultFormat: formatSchema.optional().describe("Format the geomark info resource is returned in"),
    allowOverlap: z.boolean().optional().describe("Allow overlapping geometries"),
    ...redirectSchema,
    ...bufferSchema,
  })
  .strict();

const newSchema = z
  .object({
    body: z.string().min(1).describe("The binary or character content representing the geometry or geometries"),
    format: formatSchema.optional().describe("File format name extension of the input geometry"),
    resultFormat: formatSchema.optional().describe("Format the geomark info resource is returned in"),
    srid: sridSchema.optional().describe("Coordinate system of the input geometries"),
    multiple: z.boolean().optional().describe("Use multiple geometries instead of only the first one"),
    allowOverlap: z.boolean().optional().describe("Allow overlapping geometries"),
    ...bufferSchema,
    ...redirectSchema,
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

function describeResult(result: GeomarkResult): unknown {
  return { status: result.status, contentType: result.contentType, data: result.data };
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

type DownloadCall = (geomarkId: string, format: GeomarkFormat, srid: Srid | undefined) => Promise<GeomarkResult>;

function downloadTool(
  name: string,
  description: string,
  path: string,
  operationId: string,
  call: DownloadCall
): McpTool {
  return {
    name,
    description,
    method: "GET",
    path,
    operationId,
    inputSchema: downloadSchema,
    handler: (input) =>
      run(downloadSchema, input, async (parsed) =>
        describeResult(await call(parsed.geomarkId, parsed.fileFormatExtension, parsed.srid))
      ),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "copy_geomark",
      description:
        "Create a new geomark by copying the geometries from one or more existing geomarks via POST /geomarks/copy.",
      method: "POST",
      path: "/geomarks/copy",
      operationId: "copyGeomark",
      inputSchema: copySchema,
      handler: (input) => run(copySchema, input, async (parsed) => describeResult(await client.copyGeomark(parsed))),
    },
    {
      name: "create_geomark",
      description: "Create a new geomark from uploaded geometry content via POST /geomarks/new.",
      method: "POST",
      path: "/geomarks/new",
      operationId: "createGeomark",
      inputSchema: newSchema,
      handler: (input) => run(newSchema, input, async (parsed) => describeResult(await client.createGeomark(parsed))),
    },
    downloadTool(
      "get_geomark",
      "Get information about a particular geomark via GET /geomarks/{geomarkId}.{fileFormatExtension}.",
      "/geomarks/{geomarkId}.{fileFormatExtension}",
      "getGeomark",
      (geomarkId, format, srid) => client.getGeomark(geomarkId, format, { srid })
    ),
    downloadTool(
      "get_bounding_box",
      "Gets the bounding box of the geomark via GET /geomarks/{geomarkId}/boundingBox.{fileFormatExtension}.",
      "/geomarks/{geomarkId}/boundingBox.{fileFormatExtension}",
      "getBoundingBox",
      (geomarkId, format, srid) => client.getBoundingBox(geomarkId, format, { srid })
    ),
    downloadTool(
      "get_feature",
      "Get the feature and attribution of the geomark via GET /geomarks/{geomarkId}/feature.{fileFormatExtension}.",
      "/geomarks/{geomarkId}/feature.{fileFormatExtension}",
      "getFeature",
      (geomarkId, format, srid) => client.getFeature(geomarkId, format, { srid })
    ),
    downloadTool(
      "get_parts",
      "Get the individual geometries within a multi-part geometry via GET /geomarks/{geomarkId}/parts.{fileFormatExtension}.",
      "/geomarks/{geomarkId}/parts.{fileFormatExtension}",
      "getParts",
      (geomarkId, format, srid) => client.getParts(geomarkId, format, { srid })
    ),
    downloadTool(
      "get_point",
      "Gets a single spatial point representative of the geomark via GET /geomarks/{geomarkId}/point.{fileFormatExtension}.",
      "/geomarks/{geomarkId}/point.{fileFormatExtension}",
      "getPoint",
      (geomarkId, format, srid) => client.getPoint(geomarkId, format, { srid })
    ),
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
