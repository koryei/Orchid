import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the link.fish API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-link.fish-2018-07-05-swagger";
const SERVER_VERSION = "0.0.1";

const urlField = z.string().min(1).describe("The URL of the website to query");
const browserRenderField = z
  .boolean()
  .describe("Fully render the page with a browser (costs 5 credits instead of 1)");
const itemFormatField = z.enum(["normal", "flat"]).describe("Return items nested or flattened and linked");
const simplifyField = z.boolean().describe("Convert special types into regular key -> value properties");

const appsSchema = z
  .object({
    url: urlField,
    return_urls: z.boolean().optional().describe("Return app URLs instead of the app identifiers"),
    browser_render: browserRenderField.optional(),
  })
  .strict();

const browserDataSchema = z
  .object({
    url: urlField,
    item_format: itemFormatField.optional(),
    simplify_special_types: simplifyField.optional(),
    include_raw_html: z.boolean().optional().describe("Also return the raw HTML as property rawHtml"),
    screenshot: z.enum(["none", "normal", "full"]).optional().describe("Screenshot mode to return"),
    screenshot_width: z.number().int().min(50).max(1280).optional().describe("Screenshot width in pixel"),
    screenshot_file_format: z.enum(["png", "jpg"]).optional().describe("Screenshot file format"),
  })
  .strict();

const browserScreenshotSchema = z
  .object({
    url: urlField,
    type: z.enum(["normal", "full"]).optional().describe("Regular or full page height screenshot"),
    file_format: z.enum(["png", "jpg"]).optional().describe("Screenshot file format"),
    width: z.number().int().min(50).max(1280).optional().describe("Screenshot width in pixel"),
  })
  .strict();

const dataSchema = z
  .object({
    url: urlField,
    item_format: itemFormatField.optional(),
    simplify_special_types: simplifyField.optional(),
    include_raw_html: z.boolean().optional().describe("Also return the raw HTML as property rawHtml"),
    browser_render: browserRenderField.optional(),
  })
  .strict();

const dataRawSchema = z
  .object({
    url: z.string().min(1).describe("The URL to get the data of"),
  })
  .strict();

const dataTabularSchema = z
  .object({
    url: z.string().min(1).describe("The URL to get the data of"),
    selector: z.string().optional().describe("CSS selector defining the tabular data to return"),
    browser_render: browserRenderField.optional(),
  })
  .strict();

const geoSchema = z
  .object({
    url: urlField,
    browser_render: browserRenderField.optional(),
  })
  .strict();

const socialMediaSchema = z
  .object({
    url: urlField,
    return_urls: z.boolean().optional().describe("Return profile URLs instead of the profile names/ids"),
    browser_render: browserRenderField.optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data instanceof Uint8Array) {
    return { content: [{ type: "text", text: `base64:${btoa(String.fromCharCode(...data))}` }] };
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_urls_apps",
      description: "Get the mobile apps (Android/iOS) found on a website from GET /Urls/apps.",
      method: "GET",
      path: "/Urls/apps",
      operationId: "getUrlsApps",
      inputSchema: appsSchema,
      handler: (input) =>
        run(appsSchema, input, (parsed) =>
          client.getUrlsApps({
            url: parsed.url,
            return_urls: parsed.return_urls,
            browser_render: parsed.browser_render,
          })
        ),
    },
    {
      name: "get_urls_browser_data",
      description: "Extract data from a website using a full browser from GET /Urls/browser-data.",
      method: "GET",
      path: "/Urls/browser-data",
      operationId: "getUrlsBrowserData",
      inputSchema: browserDataSchema,
      handler: (input) =>
        run(browserDataSchema, input, (parsed) =>
          client.getUrlsBrowserData({
            url: parsed.url,
            item_format: parsed.item_format,
            simplify_special_types: parsed.simplify_special_types,
            include_raw_html: parsed.include_raw_html,
            screenshot: parsed.screenshot,
            screenshot_width: parsed.screenshot_width,
            screenshot_file_format: parsed.screenshot_file_format,
          })
        ),
    },
    {
      name: "get_urls_browser_screenshot",
      description: "Create a screenshot of a website using a full browser from GET /Urls/browser-screenshot.",
      method: "GET",
      path: "/Urls/browser-screenshot",
      operationId: "getUrlsBrowserScreenshot",
      inputSchema: browserScreenshotSchema,
      handler: (input) =>
        run(browserScreenshotSchema, input, (parsed) =>
          client.getUrlsBrowserScreenshot({
            url: parsed.url,
            type: parsed.type,
            file_format: parsed.file_format,
            width: parsed.width,
          })
        ),
    },
    {
      name: "get_urls_data",
      description: "Extract structured data from a website from GET /Urls/data.",
      method: "GET",
      path: "/Urls/data",
      operationId: "getUrlsData",
      inputSchema: dataSchema,
      handler: (input) =>
        run(dataSchema, input, (parsed) =>
          client.getUrlsData({
            url: parsed.url,
            item_format: parsed.item_format,
            simplify_special_types: parsed.simplify_special_types,
            include_raw_html: parsed.include_raw_html,
            browser_render: parsed.browser_render,
          })
        ),
    },
    {
      name: "get_urls_data_raw",
      description: "Return the raw JSON/XML data of a URL from GET /Urls/data-raw.",
      method: "GET",
      path: "/Urls/data-raw",
      operationId: "getUrlsDataRaw",
      inputSchema: dataRawSchema,
      handler: (input) => run(dataRawSchema, input, (parsed) => client.getUrlsDataRaw({ url: parsed.url })),
    },
    {
      name: "get_urls_data_tabular",
      description: "Extract tabular data from a website from GET /Urls/data-tabular.",
      method: "GET",
      path: "/Urls/data-tabular",
      operationId: "getUrlsDataTabular",
      inputSchema: dataTabularSchema,
      handler: (input) =>
        run(dataTabularSchema, input, (parsed) =>
          client.getUrlsDataTabular({
            url: parsed.url,
            selector: parsed.selector,
            browser_render: parsed.browser_render,
          })
        ),
    },
    {
      name: "get_urls_geo_coordinates",
      description: "Get the geo coordinates found on a website from GET /Urls/geo-coordinates.",
      method: "GET",
      path: "/Urls/geo-coordinates",
      operationId: "getUrlsGeoCoordinates",
      inputSchema: geoSchema,
      handler: (input) =>
        run(geoSchema, input, (parsed) =>
          client.getUrlsGeoCoordinates({ url: parsed.url, browser_render: parsed.browser_render })
        ),
    },
    {
      name: "get_urls_social_media",
      description: "Get the social media accounts found on a website from GET /Urls/social-media.",
      method: "GET",
      path: "/Urls/social-media",
      operationId: "getUrlsSocialMedia",
      inputSchema: socialMediaSchema,
      handler: (input) =>
        run(socialMediaSchema, input, (parsed) =>
          client.getUrlsSocialMedia({
            url: parsed.url,
            return_urls: parsed.return_urls,
            browser_render: parsed.browser_render,
          })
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
