import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ImageSearchParams,
  type Images,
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

/** Semantic MCP server exposing every operation of the Custom Image Search API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-microsoft.com-cognitiveservices-customimagesearch-1.0-swagger";
const SERVER_VERSION = "1.0";

const aspectSchema = z.enum(["All", "Square", "Wide", "Tall"]);
const colorSchema = z.enum([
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
]);
const freshnessSchema = z.enum(["Day", "Week", "Month"]);
const imageContentSchema = z.enum(["Face", "Portrait"]);
const imageTypeSchema = z.enum(["AnimatedGif", "Clipart", "Line", "Photo", "Shopping", "Transparent"]);
const licenseSchema = z.enum([
  "All",
  "Any",
  "Public",
  "Share",
  "ShareCommercially",
  "Modify",
  "ModifyCommercially",
]);
const safeSearchSchema = z.enum(["Off", "Moderate", "Strict"]);
const sizeSchema = z.enum(["All", "Small", "Medium", "Large", "Wallpaper"]);

const headersSchema = z
  .object({
    accept: z.string().min(1).optional().describe("Response media type, e.g. application/json"),
    acceptLanguage: z.string().min(1).optional().describe("Comma-delimited UI languages"),
    userAgent: z.string().min(1).optional().describe("User agent string forwarded to Bing"),
    clientId: z.string().min(1).optional().describe("Bing client id (X-MSEdge-ClientID)"),
    clientIp: z.string().min(1).optional().describe("Client device IPv4/IPv6 address"),
    location: z
      .string()
      .min(1)
      .optional()
      .describe("Semicolon-delimited lat:..;long:..;re:.. location"),
  })
  .strict();

const imageSearchSchema = z
  .object({
    customConfig: z.string().min(1).describe("Identifier for the custom search configuration"),
    q: z.string().min(1).describe("The user's search query term"),
    aspect: aspectSchema.optional().describe("Filter images by aspect ratio"),
    color: colorSchema.optional().describe("Filter images by dominant colour"),
    countryCode: z.string().length(2).optional().describe("Two character country code (cc)"),
    count: z.number().int().min(1).max(150).optional().describe("Number of images to return"),
    freshness: freshnessSchema.optional().describe("Discovery window filter"),
    height: z.number().int().optional().describe("Exact image height in pixels"),
    id: z.string().min(1).optional().describe("Image id to place first in the results"),
    imageContent: imageContentSchema.optional().describe("Filter by depicted content"),
    imageType: imageTypeSchema.optional().describe("Filter by image type"),
    license: licenseSchema.optional().describe("Filter by license type"),
    market: z
      .string()
      .min(2)
      .optional()
      .describe("Market in <language>-<country> form, e.g. en-US (mkt)"),
    maxFileSize: z.number().int().optional().describe("Maximum file size in bytes"),
    maxHeight: z.number().int().optional().describe("Maximum image height in pixels"),
    maxWidth: z.number().int().optional().describe("Maximum image width in pixels"),
    minFileSize: z.number().int().optional().describe("Minimum file size in bytes"),
    minHeight: z.number().int().optional().describe("Minimum image height in pixels"),
    minWidth: z.number().int().optional().describe("Minimum image width in pixels"),
    offset: z.number().int().min(0).optional().describe("Zero-based result offset for paging"),
    safeSearch: safeSearchSchema.optional().describe("Adult content filter level"),
    setLang: z.string().min(2).optional().describe("ISO 639-1 language for UI strings"),
    size: sizeSchema.optional().describe("Filter by size bucket"),
    width: z.number().int().optional().describe("Exact image width in pixels"),
    bingApisSdk: z.literal("true").optional().describe("Swagger compliance header value"),
    apiKey: z.string().min(1).optional().describe("Per-call subscription key override"),
    headers: headersSchema.optional().describe("Optional HTTP headers accepted by the operation"),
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
      name: "custom_instance_image_search",
      description:
        "Send an image search query to Bing and get image results from a custom view of the web (GET /images/search).",
      method: "GET",
      path: "/images/search",
      operationId: "CustomInstance_ImageSearch",
      inputSchema: imageSearchSchema,
      handler: (input) =>
        run(imageSearchSchema, input, async (parsed): Promise<Images> => {
          const params: ImageSearchParams = { customConfig: parsed.customConfig, q: parsed.q };
          if (parsed.aspect) params.aspect = parsed.aspect;
          if (parsed.color) params.color = parsed.color;
          if (parsed.countryCode) params.countryCode = parsed.countryCode;
          if (parsed.count !== undefined) params.count = parsed.count;
          if (parsed.freshness) params.freshness = parsed.freshness;
          if (parsed.height !== undefined) params.height = parsed.height;
          if (parsed.id) params.id = parsed.id;
          if (parsed.imageContent) params.imageContent = parsed.imageContent;
          if (parsed.imageType) params.imageType = parsed.imageType;
          if (parsed.license) params.license = parsed.license;
          if (parsed.market) params.market = parsed.market;
          if (parsed.maxFileSize !== undefined) params.maxFileSize = parsed.maxFileSize;
          if (parsed.maxHeight !== undefined) params.maxHeight = parsed.maxHeight;
          if (parsed.maxWidth !== undefined) params.maxWidth = parsed.maxWidth;
          if (parsed.minFileSize !== undefined) params.minFileSize = parsed.minFileSize;
          if (parsed.minHeight !== undefined) params.minHeight = parsed.minHeight;
          if (parsed.minWidth !== undefined) params.minWidth = parsed.minWidth;
          if (parsed.offset !== undefined) params.offset = parsed.offset;
          if (parsed.safeSearch) params.safeSearch = parsed.safeSearch;
          if (parsed.setLang) params.setLang = parsed.setLang;
          if (parsed.size) params.size = parsed.size;
          if (parsed.width !== undefined) params.width = parsed.width;
          if (parsed.bingApisSdk) params.bingApisSdk = parsed.bingApisSdk;
          if (parsed.apiKey) params.apiKey = parsed.apiKey;
          if (parsed.headers) params.headers = parsed.headers;
          return client.customInstanceImageSearch(params);
        }),
    },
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
