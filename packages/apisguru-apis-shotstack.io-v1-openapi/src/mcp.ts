import { z } from "zod";
import {
  ApiError,
  ShotstackClient,
  type AssetRenderResponse,
  type AssetResponse,
  type Edit,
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

/** Semantic MCP server exposing every operation of the Shotstack API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-shotstack.io-v1-openapi";
const SERVER_VERSION = "v1";

/** UUID path identifier accepted by every Shotstack endpoint. */
const uuid = (label: string): z.ZodString =>
  z
    .string()
    .regex(
      /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/,
      `${label} must be a UUID`
    )
    .describe(`${label} in UUID format`);

const idSchema = z.object({ id: uuid("id") }).strict();

const positionSchema = z.enum([
  "top",
  "topRight",
  "right",
  "bottomRight",
  "bottom",
  "bottomLeft",
  "left",
  "topLeft",
  "center",
]);

const assetSchema = z
  .object({
    type: z.string().min(1).describe("Asset type: video, image, title, html, audio or luma."),
    src: z.string().url().optional().describe("Publicly accessible source URL."),
    text: z.string().optional().describe("Title text."),
    html: z.string().optional().describe("HTML markup for the html asset."),
    css: z.string().optional().describe("CSS applied to the html asset."),
    width: z.number().int().optional(),
    height: z.number().int().optional(),
    style: z.string().optional().describe("Preset title style."),
    color: z.string().optional().describe("Title text colour."),
    size: z.string().optional().describe("Relative title size."),
    background: z.string().optional().describe("Background colour."),
    effect: z.string().optional().describe("Audio fade effect."),
    position: positionSchema.optional(),
    trim: z.number().min(0).optional().describe("Start trim point in seconds."),
    volume: z.number().min(0).max(1).optional().describe("Volume between 0 and 1."),
  })
  .strict();

const clipSchema = z
  .object({
    asset: assetSchema,
    start: z.number().min(0).describe("Start position on the timeline in seconds."),
    length: z.number().positive().describe("Clip duration in seconds."),
    effect: z.string().optional(),
    filter: z.string().optional(),
    fit: z.enum(["cover", "contain", "crop", "none"]).optional(),
    position: positionSchema.optional(),
    opacity: z.number().min(0).max(1).optional(),
    scale: z.number().optional(),
    transition: z
      .object({ in: z.string().optional(), out: z.string().optional() })
      .strict()
      .optional(),
  })
  .strict();

const trackSchema = z.object({ clips: z.array(clipSchema).min(1) }).strict();

const timelineSchema = z
  .object({
    tracks: z.array(trackSchema).min(1).describe("Layers of clips, top-most last."),
    background: z.string().optional().describe("Timeline background colour."),
    cache: z.boolean().optional().describe("Cache ingested source footage."),
    soundtrack: z
      .object({ src: z.string().url(), effect: z.string().optional(), volume: z.number().optional() })
      .strict()
      .optional(),
  })
  .strict();

const outputSchema = z
  .object({
    format: z.enum(["mp4", "gif", "mp3", "jpg", "png", "bmp"]).describe("Output media format."),
    resolution: z.enum(["preview", "mobile", "sd", "hd", "1080"]).optional(),
    aspectRatio: z.enum(["16:9", "9:16", "1:1", "4:5", "4:3"]).optional(),
    fps: z
      .union([z.literal(12), z.literal(15), z.literal(24), z.literal(25), z.literal(30)])
      .optional(),
    quality: z.enum(["low", "medium", "high"]).optional(),
    scaleTo: z.enum(["preview", "mobile", "sd", "hd", "1080"]).optional(),
  })
  .strict();

const editSchema = z
  .object({
    timeline: timelineSchema,
    output: outputSchema,
    callback: z.string().url().optional().describe("Webhook URL for render notifications."),
    disk: z.enum(["local", "mount"]).optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
  }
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
export function createMcpTools(client: ShotstackClient): readonly McpTool[] {
  return [
    {
      name: "get_asset_by_render_id",
      description:
        "A render may generate more than one file (video, thumbnail, poster). Look up one or more hosted assets by the render id returned from POST /render or a webhook. Serve API: GET /assets/render/{id}.",
      method: "GET",
      path: "/assets/render/{id}",
      operationId: "getAssetByRenderId",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed): Promise<AssetRenderResponse> =>
          client.getAssetByRenderId(parsed.id)
        ),
    },
    {
      name: "delete_asset",
      description:
        "Delete a hosted asset by its asset id. When a render produces several assets each must be deleted individually. Serve API: DELETE /assets/{id}.",
      method: "DELETE",
      path: "/assets/{id}",
      operationId: "deleteAsset",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, async (parsed) => client.deleteAsset(parsed.id)),
    },
    {
      name: "get_asset",
      description:
        "Fetch a hosted asset (video, image, audio, thumbnail or poster) by its asset id. Note the asset id differs from the render id. Serve API: GET /assets/{id}.",
      method: "GET",
      path: "/assets/{id}",
      operationId: "getAsset",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed): Promise<AssetResponse> => client.getAsset(parsed.id)),
    },
    {
      name: "post_render",
      description:
        "Queue an edit for rendering: a timeline of tracks and clips plus the output format. Returns the render id used to poll GET /render/{id}. Edit API: POST /render.",
      method: "POST",
      path: "/render",
      operationId: "postRender",
      inputSchema: editSchema,
      handler: (input) => run(editSchema, input, async (parsed) => client.postRender(parsed as Edit)),
    },
    {
      name: "get_render",
      description:
        "Get the status, temporary asset url and details of a render by its render id. Edit API: GET /render/{id}.",
      method: "GET",
      path: "/render/{id}",
      operationId: "getRender",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, async (parsed) => client.getRender(parsed.id)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ShotstackClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ShotstackClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ShotstackClient());
