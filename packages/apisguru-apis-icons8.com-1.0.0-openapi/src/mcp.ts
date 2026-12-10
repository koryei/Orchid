import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type SearchV4Response,
  type V3Envelope,
  type WebFontArguments,
  type WebFontTaskResponse,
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

/** Semantic MCP server exposing every operation of the Icons8 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-icons8.com-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const platformV3 = z.enum(["ios7", "win8", "win10", "android", "androidL", "color", "office"]);
const languageV3 = z.enum(["en-US", "fr-FR", "de-DE", "it-IT", "pt-BR", "pl-PL", "ru-RU", "es-ES"]);
const platformV4 = z.enum([
  "all",
  "ios7",
  "ios11",
  "win8",
  "win10",
  "android",
  "androidL",
  "color",
  "office",
  "ultraviolet",
  "nolan",
  "p1em",
  "dotty",
  "dusk",
  "Dusk_Wired",
  "cotton",
  "doodle",
  "flat_round",
]);
const languageV4 = z.enum([
  "en-US",
  "fr-FR",
  "de-DE",
  "it-IT",
  "pt-BR",
  "pl-PL",
  "ru-RU",
  "es-ES",
  "zh-CN",
  "ja-JP",
]);

const categoriesSchema = z
  .object({
    platform: platformV3.describe("Icon style to search in"),
    language: languageV3.describe("Language code used to localize names"),
  })
  .strict();

const categorySchema = z
  .object({
    category: z.string().min(1).describe("Category code, e.g. free_icons"),
    subcategory: z.string().min(1).describe("Subcategory code, e.g. home_appliances"),
    amount: z.number().int().positive().describe("Maximum number of icons to return"),
    offset: z.number().int().min(0).describe("Offset from the first result"),
    platform: platformV3.describe("Icon style to search in"),
    language: languageV3.describe("Language code used to localize names"),
  })
  .strict();

const latestSchema = z
  .object({
    term: z.string().min(1).optional().describe("Optional keyword filter"),
    amount: z.number().int().positive().describe("Maximum number of icons to return"),
    offset: z.number().int().min(0).describe("Offset from the first result"),
    platform: platformV3.describe("Icon style to search in"),
    language: languageV3.describe("Language code used to localize names"),
  })
  .strict();

const searchV3Schema = z
  .object({
    term: z
      .string()
      .min(1)
      .describe('Name, tag or phrase; "@home" matches tags, "=home" matches names'),
    amount: z.number().int().positive().describe("Maximum number of icons to return"),
    offset: z.number().int().min(0).describe("Offset from the first result"),
    platform: platformV3.describe("Icon style to search in"),
    language: languageV3.describe("Language code used to localize names"),
    exact_amount: z
      .boolean()
      .describe("Return exactly `amount` icons instead of multiplying by platform count"),
  })
  .strict();

const totalsSchema = z
  .object({
    since: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .describe('Only count icons created after this date, format "YYYY-MM-DD"'),
  })
  .strict();

const searchV4Schema = z
  .object({
    term: z.string().min(1).describe("Name, tag or any other search phrase"),
    amount: z.number().int().positive().describe("Maximum number of icons to return"),
    offset: z.number().int().min(0).describe("Offset from the first result"),
    platform: platformV4.describe("Icon style to search in"),
    language: languageV4.describe("Language code used to localize names"),
    exact_amount: z
      .boolean()
      .optional()
      .describe("Return exactly `amount` icons instead of multiplying by platform count"),
  })
  .strict();

const webFontSchema = z
  .object({
    collection: z.string().min(1).describe("Collection identifier"),
    font_name: z.string().min(1).describe("Name of the iconic web font"),
    css_prefix: z.string().min(1).optional().describe("Prefix for generated CSS rules"),
    css_rules_case: z
      .enum(["lowercase", "as_is"])
      .optional()
      .describe("Glyph name conversion rule for generated CSS"),
    css_selector: z
      .string()
      .min(1)
      .optional()
      .describe("Template for glyph selectors; {{glyph}} is replaced by the glyph name"),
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

function webFontArgs(parsed: WebFontArguments): WebFontArguments {
  const args: WebFontArguments = { collection: parsed.collection, font_name: parsed.font_name };
  if (parsed.css_prefix !== undefined) args.css_prefix = parsed.css_prefix;
  if (parsed.css_rules_case !== undefined) args.css_rules_case = parsed.css_rules_case;
  if (parsed.css_selector !== undefined) args.css_selector = parsed.css_selector;
  return args;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "icons8_categories",
      description:
        "List icon categories (with their subcategories and icons) for a platform and language; categories with fewer than 10 icons are omitted.",
      method: "GET",
      path: "/api/iconsets/v3/categories?platform={platform}&language={language}",
      operationId: "Categories",
      inputSchema: categoriesSchema,
      handler: (input) =>
        run(categoriesSchema, input, async (parsed): Promise<V3Envelope> => client.categories(parsed)),
    },
    {
      name: "icons8_by_category",
      description: "List icons of one category and subcategory for a platform and language.",
      method: "GET",
      path: "/api/iconsets/v3/category?category={category}&subcategory={subcategory}&amount={amount}&offset={offset}&platform={platform}&language={language}",
      operationId: "By Category",
      inputSchema: categorySchema,
      handler: (input) =>
        run(categorySchema, input, async (parsed): Promise<V3Envelope> => client.byCategory(parsed)),
    },
    {
      name: "icons8_latest",
      description: "List the most recently published icons for a platform and language.",
      method: "GET",
      path: "/api/iconsets/v3/latest?term={term}&amount={amount}&offset={offset}&platform={platform}&language={language}",
      operationId: "Latest",
      inputSchema: latestSchema,
      handler: (input) =>
        run(latestSchema, input, async (parsed): Promise<V3Envelope> => client.latest(parsed)),
    },
    {
      name: "icons8_search_v3",
      description:
        'Search icons by keyword in the v3 icon set; "@home" matches tags and "=home" matches names.',
      method: "GET",
      path: "/api/iconsets/v3/search?term={term}&amount={amount}&offset={offset}&platform={platform}&language={language}&exact_amount={exact_amount}",
      operationId: "By Keyword v3",
      inputSchema: searchV3Schema,
      handler: (input) =>
        run(searchV3Schema, input, async (parsed): Promise<V3Envelope> => client.searchV3(parsed)),
    },
    {
      name: "icons8_totals",
      description: "Count the icons available per platform, optionally only those created after a date.",
      method: "GET",
      path: "/api/iconsets/v3/total?since={since}",
      operationId: "Totals",
      inputSchema: totalsSchema,
      handler: (input) =>
        run(totalsSchema, input, async (parsed): Promise<V3Envelope> => client.totals(parsed)),
    },
    {
      name: "icons8_search_v4",
      description: "Search icons by keyword in the v4 icon set with platform and language filters.",
      method: "GET",
      path: "/api/iconsets/v4/search?term={term}&amount={amount}&offset={offset}&platform={platform}&language={language}&exact_amount={exact_amount}",
      operationId: "By Keyword v4",
      inputSchema: searchV4Schema,
      handler: (input) =>
        run(searchV4Schema, input, async (parsed): Promise<SearchV4Response> => client.searchV4(parsed)),
    },
    {
      name: "icons8_web_font_from_collection",
      description: "Create an iconic web font task from an existing icon collection.",
      method: "POST",
      path: "/api/task/web-font/collection",
      operationId: "From a Collection",
      inputSchema: webFontSchema,
      handler: (input) =>
        run(
          webFontSchema,
          input,
          async (parsed): Promise<WebFontTaskResponse> => client.webFontFromCollection(webFontArgs(parsed))
        ),
    },
    {
      name: "icons8_web_font_from_icons",
      description: "Create an iconic web font task from a set of separately chosen icons.",
      method: "POST",
      path: "/api/task/web-font/icons",
      operationId: "From Separate Icons",
      inputSchema: webFontSchema,
      handler: (input) =>
        run(
          webFontSchema,
          input,
          async (parsed): Promise<WebFontTaskResponse> => client.webFontFromIcons(webFontArgs(parsed))
        ),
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
