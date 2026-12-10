import { z } from "zod";
import {
  ApiError,
  Json2VideoClient,
  type Movie,
  type MovieJob,
  type MovieStatus,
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

/** Semantic MCP server exposing every operation of the JSON2Video API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-json2video.com-2.0.0-openapi";
const SERVER_VERSION = "2.0.0";

const projectSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, "project must be a plain identifier")
  .describe("Project ID returned by the POST /movies request");

const getMoviesSchema = z
  .object({ project: projectSchema.optional() })
  .strict()
  .describe("Filter the movie status list by project ID");

const chromaKeySchema = z
  .object({
    color: z.string().min(1).max(64).describe("Color converted to full transparency"),
    tolerance: z.number().int().min(1).max(100).optional(),
  })
  .strict();

const cropSchema = z
  .object({
    width: z.number().int().min(1),
    height: z.number().int().min(1),
    x: z.number().int().optional(),
    y: z.number().int().optional(),
  })
  .strict();

const rotateSchema = z
  .object({ angle: z.number().min(-360).max(360), speed: z.number().min(0).optional() })
  .strict();

const scaleSchema = z
  .object({
    width: z.number().int().min(-1).optional(),
    height: z.number().int().min(-1).optional(),
  })
  .strict();

const visualShape = {
  "chroma-key": chromaKeySchema.optional(),
  crop: cropSchema.optional(),
  pan: z
    .enum(["left", "top", "right", "bottom", "top-left", "top-right", "bottom-left", "bottom-right"])
    .optional(),
  position: z
    .enum(["top-left", "top-right", "bottom-right", "bottom-left", "center-center", "custom"])
    .optional(),
  rotate: rotateSchema.optional(),
  scale: scaleSchema.optional(),
  x: z.number().optional(),
  y: z.number().optional(),
  zoom: z.number().int().min(-100).max(100).optional(),
};

const baseShape = {
  cache: z.boolean().optional(),
  comment: z.string().max(2000).optional(),
  duration: z.number().optional(),
  "extra-time": z.number().min(0).optional(),
  "fade-in": z.number().min(0).optional(),
  "fade-out": z.number().min(0).optional(),
  start: z.number().optional(),
  "z-index": z.number().optional(),
};

const audioShape = {
  muted: z.boolean().optional(),
  volume: z.number().min(0).max(10).optional(),
};

const videoElementSchema = z
  .object({
    ...baseShape,
    ...visualShape,
    ...audioShape,
    type: z.literal("video"),
    src: z.string().min(1).max(2048).optional(),
    loop: z.number().int().min(-1).optional(),
  })
  .strict();

const imageElementSchema = z
  .object({
    ...visualShape,
    type: z.literal("image"),
    src: z.string().min(1).max(2048).optional(),
  })
  .strict();

const textElementSchema = z
  .object({
    ...baseShape,
    ...visualShape,
    type: z.literal("text"),
    text: z.string().max(100_000),
    style: z.string().max(64).optional(),
    settings: z.record(z.string(), z.unknown()).optional(),
    width: z.number().int().min(-1).max(1920).optional(),
    height: z.number().int().min(-1).max(1080).optional(),
  })
  .strict();

const htmlElementSchema = z
  .object({
    ...baseShape,
    ...visualShape,
    type: z.literal("html"),
    html: z.string().min(1).max(500_000),
    tailwindcss: z.boolean().optional(),
    width: z.number().int().min(-1).max(1920).optional(),
    height: z.number().int().min(-1).max(1080).optional(),
  })
  .strict();

const componentElementSchema = z
  .object({
    ...baseShape,
    ...visualShape,
    type: z.literal("component"),
    component: z.string().min(1).max(200),
    settings: z.record(z.string(), z.unknown()).optional(),
    width: z.number().int().min(-1).max(1920).optional(),
    height: z.number().int().min(-1).max(1080).optional(),
  })
  .strict();

const templateElementSchema = z
  .object({
    ...baseShape,
    ...visualShape,
    type: z.literal("template"),
    template: z.string().min(1).max(200),
    settings: z.record(z.string(), z.unknown()).optional(),
    width: z.number().int().min(-1).max(1920).optional(),
    height: z.number().int().min(-1).max(1080).optional(),
  })
  .strict();

const audioElementSchema = z
  .object({
    ...baseShape,
    ...audioShape,
    type: z.literal("audio"),
    src: z.string().min(1).max(2048).optional(),
  })
  .strict();

const voiceElementSchema = z
  .object({
    ...baseShape,
    ...audioShape,
    type: z.literal("voice"),
    text: z.string().min(1).max(100_000),
    voice: z.string().max(128).optional(),
  })
  .strict();

const sceneElementSchema = z.union([
  videoElementSchema,
  imageElementSchema,
  textElementSchema,
  htmlElementSchema,
  componentElementSchema,
  templateElementSchema,
  audioElementSchema,
  voiceElementSchema,
]);

const movieElementSchema = z.union([sceneElementSchema, templateElementSchema]);

const transitionStyleSchema = z.enum([
  "fade",
  "wipeleft",
  "wiperight",
  "wipeup",
  "wipedown",
  "slideleft",
  "slideright",
  "slideup",
  "slidedown",
  "circlecrop",
  "rectcrop",
  "distance",
  "fadeblack",
  "fadewhite",
  "radial",
  "smoothleft",
  "smoothright",
  "smoothup",
  "smoothdown",
  "circleopen",
  "circleclose",
  "vertopen",
  "vertclose",
  "horzopen",
  "horzclose",
  "dissolve",
  "pixelize",
  "diagtl",
  "diagtr",
  "diagbl",
  "diagbr",
  "hlslice",
  "hrslice",
  "vuslice",
  "vdslice",
  "hblur",
  "fadegrays",
  "wipetl",
  "wipetr",
  "wipebl",
  "wipebr",
  "squeezeh",
  "squeezev",
  "zoomin",
]);

const transitionSchema = z
  .object({
    duration: z.number().min(0).optional(),
    style: transitionStyleSchema.optional(),
    type: z.literal("xfade").optional(),
  })
  .strict();

const sceneSchema = z
  .object({
    "background-color": z.string().max(64).optional(),
    cache: z.boolean().optional(),
    comment: z.string().max(2000).optional(),
    duration: z.number().optional(),
    elements: z.array(sceneElementSchema).max(500).optional(),
    transition: transitionSchema.optional(),
  })
  .strict();

const exportSchema = z.object({ type: z.string().max(64).optional() }).catchall(z.unknown());

const movieSchema = z
  .object({
    cache: z.boolean().optional(),
    comment: z.string().max(2000).optional(),
    draft: z.boolean().optional(),
    elements: z.array(movieElementSchema).max(500).optional(),
    exports: z.array(exportSchema).max(50).optional(),
    fps: z.number().int().min(1).max(120).optional(),
    height: z.number().int().min(50).max(1080).optional(),
    quality: z.enum(["low", "medium", "high"]).optional(),
    resolution: z
      .enum([
        "sd",
        "hd",
        "full-hd",
        "squared",
        "instagram-story",
        "instagram-feed",
        "twitter-landscape",
        "twitter-portrait",
      ])
      .optional(),
    scenes: z.array(sceneSchema).min(1).max(200).describe("Scenes of the movie, in order"),
    settings: z.record(z.string(), z.unknown()).optional(),
    width: z.number().int().min(50).max(1920).optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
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
export function createMcpTools(client: Json2VideoClient): readonly McpTool[] {
  return [
    {
      name: "get_movies",
      description:
        "Get the status of your movies by passing the project ID returned by create_movie in the project query parameter (GET /movies).",
      method: "GET",
      path: "/movies",
      operationId: "getMovies",
      inputSchema: getMoviesSchema,
      handler: (input) =>
        run(getMoviesSchema, input, async (parsed): Promise<MovieStatus> =>
          client.getMovies(parsed.project === undefined ? {} : { project: parsed.project })
        ),
    },
    {
      name: "create_movie",
      description:
        "Submit a new movie rendering job built from scenes and elements such as video, image, text, html, component, template, audio and voice (POST /movies).",
      method: "POST",
      path: "/movies",
      operationId: "newMovie",
      inputSchema: movieSchema,
      handler: (input) =>
        run(movieSchema, input, async (parsed): Promise<MovieJob> =>
          client.createMovie(parsed as Movie)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: Json2VideoClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new Json2VideoClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new Json2VideoClient());
