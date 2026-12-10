import { z } from "zod";
import { ApiError, VectorTileClient } from "./client";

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

/** Semantic MCP server exposing every operation of the Semantic Tile API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-vectortile-v1-openapi";
const SERVER_VERSION = "v1";

/** Tile resource name such as `terraintiles/@1,2,3z`. */
const resourceName = z
  .string()
  .min(1)
  .max(512)
  .regex(/^[A-Za-z0-9][A-Za-z0-9@,._:-]*(\/[A-Za-z0-9@,._:-]+)*$/, "name must be a tile resource name")
  .describe("Tile resource name, e.g. terraintiles/@1,2,3z");

const terrainFormat = z.enum(["TERRAIN_FORMAT_UNKNOWN", "FIRST_DERIVATIVE", "SECOND_DERIVATIVE"]);

const clientInfoSchema = z
  .object({
    apiClient: z.string().max(255).optional().describe("API client name and version"),
    applicationId: z.string().max(255).optional().describe("Application ID"),
    applicationVersion: z.string().max(255).optional().describe('Application version, e.g. "1.2.3"'),
    deviceModel: z.string().max(255).optional().describe("Device model"),
    operatingSystem: z.string().max(255).optional().describe("Operating system name and version"),
    platform: z
      .enum(["PLATFORM_UNSPECIFIED", "EDITOR", "MAC_OS", "WINDOWS", "LINUX", "ANDROID", "IOS", "WEB_GL"])
      .optional()
      .describe("Platform where the application is running"),
    userId: z.string().min(1).max(255).optional().describe("Client-generated persistent user ID"),
  })
  .strict()
  .describe("Caller identity metadata");

const getTerrainTileSchema = z
  .object({
    name: resourceName,
    altitudePrecisionCentimeters: z.number().int().min(1).max(1_000_000).optional(),
    clientInfo: clientInfoSchema.optional(),
    maxElevationResolutionCells: z.number().int().min(1).max(1024).optional(),
    minElevationResolutionCells: z.number().int().min(0).max(1024).optional(),
    terrainFormats: z.array(terrainFormat).max(3).optional(),
    enableModeledVolumes: z.boolean().optional(),
    enablePoliticalFeatures: z.boolean().optional(),
    enablePrivateRoads: z.boolean().optional(),
    enableUnclippedBuildings: z.boolean().optional(),
    languageCode: z.string().max(64).optional(),
    regionCode: z.string().max(16).optional(),
    xgafv: z.enum(["1", "2"]).optional(),
    accessToken: z.string().max(4096).optional(),
    alt: z.enum(["json", "media", "proto"]).optional(),
    callback: z.string().max(255).optional(),
    fields: z.string().max(4096).optional(),
    key: z.string().max(512).optional(),
    oauthToken: z.string().max(4096).optional(),
    prettyPrint: z.boolean().optional(),
    quotaUser: z.string().max(40).optional(),
    uploadProtocol: z.string().max(64).optional(),
    uploadType: z.string().max(64).optional(),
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
export function createMcpTools(client: VectorTileClient): readonly McpTool[] {
  return [
    {
      name: "get_terrain_tile",
      description:
        "Get a terrain tile by its tile resource name from GET /v1/{name}, optionally requesting elevation resolution bounds, terrain formats, modeled volumes, political features, private roads, unclipped buildings, language and region codes.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "vectortile.terraintiles.get",
      inputSchema: getTerrainTileSchema,
      handler: (input) =>
        run(getTerrainTileSchema, input, async (parsed) => {
          const { name, ...params } = parsed;
          return client.getTerrainTile(name, params);
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: VectorTileClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new VectorTileClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new VectorTileClient());
