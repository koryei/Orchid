import { z } from "zod";
import { ApiError, RiteKitClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the RiteKit API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ritekit.com-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

/** Free-form text parameter (post text, topic, quote). */
const freeText = (label: string): z.ZodString => z.string().min(1).max(10_000).describe(label);

/** A hashtag without the leading `#`. */
const hashtag = (): z.ZodString =>
  z
    .string()
    .min(1)
    .max(120)
    .regex(/^[A-Za-z0-9_]+$/, "hashtag must not contain # or separators")
    .describe("Hashtag without the # mark (example: job)");

/** An absolute http(s) URL. */
const httpUrl = (label: string): z.ZodString =>
  z
    .string()
    .url()
    .regex(/^https?:\/\//i, "must be an http(s) URL")
    .describe(label);

const emptySchema = z.object({}).strict();

const textSchema = z.object({ text: freeText("Text of the post") }).strict();

const animateSchema = z
  .object({
    url: httpUrl("URL of the image to animate"),
    type: z.string().min(1).max(64).describe("Animation type (example: glint)"),
  })
  .strict();

const logoSchema = z
  .object({ domain: z.string().min(1).max(255).describe("Website domain (example: google.com)") })
  .strict();

const shortLinkSchema = z
  .object({
    url: httpUrl("URL to shorten"),
    cta: z.number().int().nonnegative().describe("CTA id (example: 6530)"),
  })
  .strict();

const trendingSchema = z
  .object({
    green: z.boolean().optional().describe("Restrict to green hashtags (hides overused ones)"),
    latin: z.boolean().optional().describe("Restrict to hashtags with latin characters"),
  })
  .strict();

const autoHashtagSchema = z
  .object({
    post: freeText("Text of the post"),
    maxHashtags: z.number().int().positive().max(50).optional().describe("Max number of hashtags"),
    hashtagPosition: z
      .enum(["auto", "end"])
      .optional()
      .describe("end => at the end, auto => anywhere"),
  })
  .strict();

const historySchema = z.object({ hashtag: hashtag() }).strict();

const tagsSchema = z
  .object({
    tags: z
      .array(z.string().min(1).max(120))
      .min(1)
      .max(100)
      .describe("Hashtags without # mark (max 100)"),
  })
  .strict();

const instagramSchema = z.object({ post: freeText("Post text with hashtags") }).strict();

const quoteSchema = z
  .object({
    quote: freeText("Text of the quote"),
    author: z.string().min(1).max(255).describe("Name of the author/source"),
    fontSize: z.number().int().positive().describe("Font size for the quote"),
    quoteFont: z.string().min(1).max(120).describe("Font-family used for quote text"),
    quoteFontColor: z.string().min(1).max(40).describe("Font color of the quote text"),
    authorFont: z.string().min(1).max(120).describe("Font-family used for author name"),
    authorFontColor: z.string().min(1).max(40).describe("Font color of the author"),
    enableHighlight: z.number().int().min(0).max(1).describe("Enable highlight on quote text"),
    highlightColor: z.string().min(1).max(40).describe("Color used for highlight"),
    bgType: z.enum(["gradient", "solid"]).describe("Background type"),
    backgroundColor: z.string().min(1).max(40).describe("Background color for solid background"),
    gradientType: z.enum(["linear", "radial"]).describe("Type of gradient background"),
    gradientColor1: z.string().min(1).max(40).describe("First gradient color"),
    gradientColor2: z.string().min(1).max(40).describe("Second gradient color"),
    brandLogo: httpUrl("URL of the brand logo"),
    animation: z.enum(["none", "rays", "glint", "circle"]).describe("Animation type"),
    showQuoteMark: z.number().int().min(0).max(1).optional().describe("Show or hide quote mark"),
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
export function createMcpTools(client: RiteKitClient): readonly McpTool[] {
  return [
    {
      name: "auto_emojify",
      description: "Return the text of the post with emoji added (GET /v1/emoji/auto-emojify).",
      method: "GET",
      path: "/v1/emoji/auto-emojify",
      operationId: "Auto-Emojify",
      inputSchema: textSchema,
      handler: (input) => run(textSchema, input, async (parsed) => client.autoEmojify(parsed.text)),
    },
    {
      name: "emoji_suggestions",
      description: "List emoji suggestions for a given text (GET /v1/emoji/suggestions).",
      method: "GET",
      path: "/v1/emoji/suggestions",
      operationId: "Emoji Suggestions",
      inputSchema: textSchema,
      handler: (input) =>
        run(textSchema, input, async (parsed) => client.emojiSuggestions(parsed.text)),
    },
    {
      name: "animate_image",
      description: "Return an animated GIF for an image URL (GET /v1/images/animate).",
      method: "GET",
      path: "/v1/images/animate",
      operationId: "Animate Image",
      inputSchema: animateSchema,
      handler: (input) =>
        run(animateSchema, input, async (parsed) => {
          const result = await client.animateImage(parsed.url, parsed.type);
          return { contentType: result.contentType, byteLength: result.bytes.byteLength };
        }),
    },
    {
      name: "company_logo",
      description: "Return a company logo for a website domain (GET /v1/images/logo).",
      method: "GET",
      path: "/v1/images/logo",
      operationId: "Company Logo",
      inputSchema: logoSchema,
      handler: (input) =>
        run(logoSchema, input, async (parsed) => {
          const result = await client.companyLogo(parsed.domain);
          return { contentType: result.contentType, byteLength: result.bytes.byteLength };
        }),
    },
    {
      name: "text_to_image",
      description: "Create an image from text with style parameters (GET /v1/images/quote).",
      method: "GET",
      path: "/v1/images/quote",
      operationId: "Text to Image",
      inputSchema: quoteSchema,
      handler: (input) => run(quoteSchema, input, async (parsed) => client.textToImage(parsed)),
    },
    {
      name: "list_ctas",
      description: "List the CTAs available for the authenticated user (GET /v1/link/cta).",
      method: "GET",
      path: "/v1/link/cta",
      operationId: "List of CTAs",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listCtas()),
    },
    {
      name: "shorten_link",
      description: "Shorten a URL with a given CTA id (GET /v1/link/short-link).",
      method: "GET",
      path: "/v1/link/short-link",
      operationId: "Shorten Link",
      inputSchema: shortLinkSchema,
      handler: (input) =>
        run(shortLinkSchema, input, async (parsed) => client.shortenLink(parsed.url, parsed.cta)),
    },
    {
      name: "trending_hashtags",
      description: "List hashtags currently trending on Twitter (GET /v1/search/trending).",
      method: "GET",
      path: "/v1/search/trending",
      operationId: "Trending Hashtags",
      inputSchema: trendingSchema,
      handler: (input) =>
        run(trendingSchema, input, async (parsed) =>
          client.trendingHashtags({ green: parsed.green, latin: parsed.latin })
        ),
    },
    {
      name: "auto_hashtag",
      description: "Return auto-hashtagged text of the post (GET /v1/stats/auto-hashtag).",
      method: "GET",
      path: "/v1/stats/auto-hashtag",
      operationId: "Auto-Hashtag",
      inputSchema: autoHashtagSchema,
      handler: (input) =>
        run(autoHashtagSchema, input, async (parsed) =>
          client.autoHashtag(parsed.post, {
            maxHashtags: parsed.maxHashtags,
            hashtagPosition: parsed.hashtagPosition,
          })
        ),
    },
    {
      name: "hashtag_suggestions",
      description:
        "List hashtag suggestions for a topic up to 1000 characters (GET /v1/stats/hashtag-suggestions).",
      method: "GET",
      path: "/v1/stats/hashtag-suggestions",
      operationId: "Hashtag Suggestions",
      inputSchema: textSchema,
      handler: (input) =>
        run(textSchema, input, async (parsed) => client.hashtagSuggestions(parsed.text)),
    },
    {
      name: "hashtag_history",
      description:
        "Return historical stats for a hashtag from the last 30 days (GET /v1/stats/history/{hashtag}).",
      method: "GET",
      path: "/v1/stats/history/{hashtag}",
      operationId: "Hashtag History",
      inputSchema: historySchema,
      handler: (input) =>
        run(historySchema, input, async (parsed) => client.hashtagHistory(parsed.hashtag)),
    },
    {
      name: "hashtag_stats",
      description:
        "Return real-time stats for up to 100 hashtags (GET /v1/stats/multiple-hashtags).",
      method: "GET",
      path: "/v1/stats/multiple-hashtags",
      operationId: "Hashtag Stats",
      inputSchema: tagsSchema,
      handler: (input) => run(tagsSchema, input, async (parsed) => client.hashtagStats(parsed.tags)),
    },
    {
      name: "instagram_hashtags_cleaner",
      description:
        "Remove banned hashtags before posting to Instagram (GET /v2/instagram/hashtags-cleaner).",
      method: "GET",
      path: "/v2/instagram/hashtags-cleaner",
      operationId: "Hashtags cleaner",
      inputSchema: instagramSchema,
      handler: (input) =>
        run(instagramSchema, input, async (parsed) => client.instagramHashtagsCleaner(parsed.post)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: RiteKitClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new RiteKitClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new RiteKitClient());

export type { ClientOptions };
