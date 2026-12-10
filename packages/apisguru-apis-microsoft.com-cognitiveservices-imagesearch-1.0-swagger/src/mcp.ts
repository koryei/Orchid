import { z } from "zod";
import {
  ApiError,
  ImagesSearchClient,
  type ClientOptions,
  type ImageInsights,
  type Images,
  type TrendingImages,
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

/** Semantic MCP server exposing every operation of the Bing Image Search API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-microsoft.com-cognitiveservices-imagesearch-1.0-swagger";
const SERVER_VERSION = "0.0.1";

const safeSearch = z.enum(["Off", "Moderate", "Strict"]);

const commonShape = {
  accept: z
    .string()
    .min(1)
    .optional()
    .describe("Response media type: application/json (default) or application/ld+json"),
  acceptLanguage: z
    .string()
    .min(1)
    .optional()
    .describe("Comma-delimited user-interface languages, most preferred first"),
  userAgent: z.string().min(1).optional().describe("Originating user agent string"),
  clientId: z
    .string()
    .min(1)
    .optional()
    .describe("Bing client id persisted per end user and device (X-MSEdge-ClientID)"),
  clientIp: z
    .string()
    .min(1)
    .optional()
    .describe("IPv4 or IPv6 address of the client device (X-MSEdge-ClientIP)"),
  location: z
    .string()
    .min(1)
    .optional()
    .describe("Semicolon-delimited key:value location pairs, e.g. lat:47.6;long:-122.3;re:22"),
  bingApisSdk: z.string().min(1).optional().describe("Value of the X-BingApis-SDK header"),
  cc: z.string().min(1).optional().describe("Two-character country code of the results market"),
  mkt: z.string().min(1).optional().describe("Market of the results as <language>-<country>, e.g. en-US"),
  safeSearch: safeSearch.optional().describe("Adult-content filter: Off, Moderate or Strict"),
  setLang: z.string().min(1).optional().describe("ISO 639-1 language code for user-interface strings"),
};

const detailsSchema = z
  .object({
    q: z.string().min(1).describe("User's search query term"),
    cab: z.number().min(0).max(1).optional().describe("Bottom crop coordinate, 0.0 through 1.0"),
    cal: z.number().min(0).max(1).optional().describe("Left crop coordinate, 0.0 through 1.0"),
    car: z.number().min(0).max(1).optional().describe("Right crop coordinate, 0.0 through 1.0"),
    cat: z.number().min(0).max(1).optional().describe("Top crop coordinate, 0.0 through 1.0"),
    ct: z.enum(["Rectangular"]).optional().describe("Crop strategy applied to the coordinates"),
    id: z.string().min(1).optional().describe("Unique image id returned first in the image list"),
    imgUrl: z.string().min(1).optional().describe("URL of the image to get insights for"),
    insightsToken: z
      .string()
      .min(1)
      .optional()
      .describe("Image insights token from a previous Image result"),
    modules: z
      .array(
        z.enum([
          "All",
          "BRQ",
          "Caption",
          "Collections",
          "Recipes",
          "PagesIncluding",
          "RecognizedEntities",
          "RelatedSearches",
          "ShoppingSources",
          "SimilarImages",
          "SimilarProducts",
          "Tags",
        ])
      )
      .optional()
      .describe("Insight modules to request; comma-joined on the wire"),
    ...commonShape,
  })
  .strict();

const searchSchema = z
  .object({
    q: z.string().min(1).describe("User's search query term"),
    aspect: z.enum(["All", "Square", "Wide", "Tall"]).optional().describe("Aspect-ratio filter"),
    color: z
      .enum([
        "ColorOnly",
        "Monochrome",
        "Black",
        "Blue",
        "Brown",
        "Gray",
        "Green",
        "Orange",
        "Pink",
        "Purple",
        "Red",
        "Teal",
        "White",
        "Yellow",
      ])
      .optional()
      .describe("Dominant-colour filter"),
    count: z.number().int().min(1).max(150).optional().describe("Images to return (default 35, max 150)"),
    freshness: z.enum(["Day", "Week", "Month"]).optional().describe("Recency filter"),
    height: z.number().int().min(1).optional().describe("Exact image height in pixels"),
    id: z.string().min(1).optional().describe("Unique image id returned first in the image list"),
    imageContent: z.enum(["Face", "Portrait"]).optional().describe("Content filter"),
    imageType: z
      .enum(["AnimatedGif", "Clipart", "Line", "Photo", "Shopping", "Transparent"])
      .optional()
      .describe("Image-kind filter"),
    license: z
      .enum(["All", "Any", "Public", "Share", "ShareCommercially", "Modify", "ModifyCommercially"])
      .optional()
      .describe("License filter"),
    maxFileSize: z.number().int().min(0).optional().describe("Upper bound on file size in bytes"),
    maxHeight: z.number().int().min(0).optional().describe("Upper bound on image height in pixels"),
    maxWidth: z.number().int().min(0).optional().describe("Upper bound on image width in pixels"),
    minFileSize: z.number().int().min(0).optional().describe("Lower bound on file size in bytes"),
    minHeight: z.number().int().min(0).optional().describe("Lower bound on image height in pixels"),
    minWidth: z.number().int().min(0).optional().describe("Lower bound on image width in pixels"),
    offset: z.number().int().min(0).optional().describe("Zero-based images to skip before paging"),
    size: z
      .enum(["All", "Small", "Medium", "Large", "Wallpaper"])
      .optional()
      .describe("Image-size filter"),
    width: z.number().int().min(1).optional().describe("Exact image width in pixels"),
    ...commonShape,
  })
  .strict();

const trendingSchema = z.object({ ...commonShape }).strict();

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
export function createMcpTools(client: ImagesSearchClient): readonly McpTool[] {
  return [
    {
      name: "images_details",
      description:
        "Get insights about an image, such as pages that include it, tags, caption and visually similar images. Calls GET /images/details.",
      method: "GET",
      path: "/images/details",
      operationId: "Images_Details",
      inputSchema: detailsSchema,
      handler: (input) =>
        run(detailsSchema, input, async (parsed): Promise<ImageInsights> => client.imagesDetails(parsed)),
    },
    {
      name: "images_search",
      description:
        "Search Bing for images matching a query with optional aspect, colour, size, license and paging filters. Calls GET /images/search.",
      method: "GET",
      path: "/images/search",
      operationId: "Images_Search",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, async (parsed): Promise<Images> => client.imagesSearch(parsed)),
    },
    {
      name: "images_trending",
      description:
        "List images that are trending based on search requests made by others, grouped into categories. Calls GET /images/trending.",
      method: "GET",
      path: "/images/trending",
      operationId: "Images_Trending",
      inputSchema: trendingSchema,
      handler: (input) =>
        run(trendingSchema, input, async (parsed): Promise<TrendingImages> => client.imagesTrending(parsed)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ImagesSearchClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ImagesSearchClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ImagesSearchClient());

export type { ClientOptions };
