import { z } from "zod";
import {
  DataflowKitClient,
  type ApiResult,
  type ClientOptions,
  type FetchRequest,
  type ParseRequest,
  type SerpRequest,
  type UrlToPdfRequest,
  type UrlToScreenshotRequest,
} from "./client.js";

const PageActionInput = z
  .object({
    title: z.string().optional().describe("Action name, for example click, input, pause or scroll."),
    selector: z.string().optional().describe("CSS selector of the target element."),
    value: z.string().optional().describe("Value typed into an input or keys sent to an element."),
    script: z.string().optional().describe("JavaScript snippet executed in the page context."),
    waitDelay: z.string().optional().describe("Delay in milliseconds used by the pause action."),
    times: z.number().optional().describe("Repeat count for loop and scroll actions."),
    scrollByPixels: z.number().optional().describe("Vertical scroll distance in pixels."),
    scrollingElementSelector: z.string().optional().describe("CSS selector of the scrolling container."),
  })
  .passthrough();

const InitialCookieInput = z
  .object({
    name: z.string().optional(),
    value: z.string().optional(),
    domain: z.string().optional(),
    path: z.string().optional(),
    expirationDate: z.number().optional(),
    hostOnly: z.boolean().optional(),
    httpOnly: z.boolean().optional(),
    secure: z.boolean().optional(),
    session: z.boolean().optional(),
    sameSite: z.enum(["unspecified", "strict", "lax", "no_restriction"]).optional(),
    storeID: z.string().optional(),
    id: z.number().optional(),
  })
  .passthrough();

const OutputModeInput = z.enum(["buffer", "file"]).describe("Return the payload inline (buffer) or as a storage link (file).");
const ResultFormatInput = z.enum(["csv", "json", "jsonl", "excel", "xml"]).describe("Response serialization format.");

const RenderOptionsShape = {
  actions: z.array(PageActionInput).optional().describe("Automation steps executed before capturing the page."),
  initialCookies: z.array(InitialCookieInput).optional().describe("Cookies injected before navigation."),
  ignoreHTTPStatusErrCodes: z.boolean().optional().describe("Return page content even on non-200 responses."),
  output: OutputModeInput.optional(),
  proxy: z.string().optional().describe("Proxy geolocation, for example country-sk or country-any."),
  waitDelay: z.number().optional().describe("Extra wait in seconds after the page load."),
};

const FetchRequestInput = z
  .object({
    type: z.enum(["base", "chrome"]).describe("Fetcher type: base for static HTML, chrome for JavaScript rendering."),
    url: z.string().min(1).describe("Absolute URL of the page to download."),
    ...RenderOptionsShape,
  })
  .strict();

const ScrapeFieldInput: z.ZodType<ParseRequest["fields"][number]> = z.lazy(() =>
  z.object({
    name: z.string().min(1).describe("Field name used to aggregate results."),
    selector: z.string().min(1).describe("CSS selector used for extraction."),
    type: z.union([z.literal(0), z.literal(1), z.literal(2)]).describe("0 image, 1 text, 2 link."),
    attrs: z.array(z.string()).describe("Attributes extracted for the field, such as text, href, src, alt."),
    filters: z.array(z.record(z.unknown())).optional().describe("Post-processing filters applied to the value."),
    details: z.lazy(() => ParseRequestInput).optional().describe("Nested parse request for detail pages."),
  })
) as z.ZodType<ParseRequest["fields"][number]>;

const PaginatorInput = z.object({
  nextPageSelector: z.string().optional().describe("CSS selector of the next page link."),
  pageNum: z.number().int().optional().describe("Number of pages to crawl."),
});

const ParseRequestInput: z.ZodType<ParseRequest> = z.lazy(() =>
  z.object({
    name: z.string().min(1).describe("Collection name."),
    format: ResultFormatInput,
    fields: z.array(ScrapeFieldInput).min(1).describe("Fields extracted from every block on each page."),
    request: FetchRequestInput,
    commonParent: z.string().optional().describe("CSS selector of the common ancestor block."),
    paginator: PaginatorInput.optional(),
    path: z.boolean().optional().describe("Navigate detail pages only and return grouped results."),
  })
) as z.ZodType<ParseRequest>;

const SerpRequestInput = z
  .object({
    name: z.string().min(1).describe("Collection name."),
    format: ResultFormatInput,
    fields: z.array(ScrapeFieldInput).min(1).describe("Selectors used to gather SERP entries."),
    url: z.string().min(1).describe("Search engine URL including the encoded query."),
    type: z.string().min(1).describe("Fetcher type; SERP requests always use chrome."),
    proxy: z.string().min(1).describe("Proxy geolocation, for example country-any."),
    pageNum: z.number().int().optional().describe("Number of result pages to crawl."),
  })
  .strict();

const UrlToPdfRequestInput = z
  .object({
    url: z.string().min(1).describe("Absolute URL of the page to convert."),
    ...RenderOptionsShape,
    landscape: z.boolean().optional().describe("Landscape paper orientation."),
    marginBottom: z.number().optional().describe("Bottom margin in inches."),
    marginLeft: z.number().optional().describe("Left margin in inches."),
    marginRight: z.number().optional().describe("Right margin in inches."),
    marginTop: z.number().optional().describe("Top margin in inches."),
    pageRanges: z.string().optional().describe("Pages to convert, for example 1-4, 6."),
    paperSize: z.enum(["A3", "A4", "A5", "A6", "Letter", "Legal", "Tabloid"]).optional(),
    printBackground: z.boolean().optional().describe("Print background graphics."),
    printHeaderFooter: z.boolean().optional().describe("Print headers and footers."),
    scale: z.number().min(0.1).max(5).optional().describe("Zoom factor between 0.1 and 5."),
  })
  .strict();

const UrlToScreenshotRequestInput = z
  .object({
    url: z.string().min(1).describe("Absolute URL of the page to capture."),
    ...RenderOptionsShape,
    clipSelector: z.string().optional().describe("CSS selector of a single element to capture."),
    format: z.enum(["png", "jpeg"]).optional().describe("Output image format."),
    fullPage: z.boolean().optional().describe("Capture the whole page instead of the viewport."),
    height: z.number().int().optional().describe("Viewport height in device independent pixels."),
    width: z.number().int().optional().describe("Viewport width in device independent pixels."),
    offsetx: z.number().int().optional().describe("Horizontal offset."),
    offsety: z.number().int().optional().describe("Vertical offset."),
    printBackground: z.boolean().optional().describe("Print background graphics."),
    quality: z.number().int().min(0).max(100).optional().describe("JPEG compression quality."),
    scale: z.number().min(0.1).max(3).optional().describe("Image scale factor."),
  })
  .strict();

export type FetchPageInput = z.infer<typeof FetchRequestInput> & { apiKey?: string };
export type ParseInput = z.infer<typeof ParseRequestInput> & { apiKey?: string };
export type SerpInput = z.infer<typeof SerpRequestInput> & { apiKey?: string };
export type UrlToPdfInput = z.infer<typeof UrlToPdfRequestInput> & { apiKey?: string };
export type UrlToScreenshotInput = z.infer<typeof UrlToScreenshotRequestInput> & { apiKey?: string };

const ApiKeyInput = z.string().min(1).optional().describe("Dataflow Kit API key; falls back to the client configuration.");

const FetchPageSchema = z.object({ apiKey: ApiKeyInput, request: FetchRequestInput }).strict();
const ParseSchema = z.object({ apiKey: ApiKeyInput, request: ParseRequestInput }).strict();
const SerpSchema = z.object({ apiKey: ApiKeyInput, request: SerpRequestInput }).strict();
const UrlToPdfSchema = z.object({ apiKey: ApiKeyInput, request: UrlToPdfRequestInput }).strict();
const UrlToScreenshotSchema = z.object({ apiKey: ApiKeyInput, request: UrlToScreenshotRequestInput }).strict();

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<ApiResult<unknown>>;
}

function clientFor(options: ClientOptions): DataflowKitClient {
  return new DataflowKitClient(options);
}

export function createFetchPageTool(options: ClientOptions = {}): McpTool<z.infer<typeof FetchPageSchema>> {
  return {
    name: "fetch_page",
    description:
      "Download a web page with the base fetcher or a headless Chrome renderer and return the HTML or a storage link.",
    method: "POST",
    path: "/fetch",
    operationId: "fetch",
    inputSchema: FetchPageSchema,
    handler: async (input) => {
      const parsed = FetchPageSchema.parse(input);
      return clientFor(options).fetchPage(parsed.request as FetchRequest, parsed.apiKey);
    },
  };
}

export function createParseTool(options: ClientOptions = {}): McpTool<z.infer<typeof ParseSchema>> {
  return {
    name: "parse_page",
    description:
      "Extract structured data from web pages with CSS selectors, field filters, pagination and detail page chaining.",
    method: "POST",
    path: "/parse",
    operationId: "parse",
    inputSchema: ParseSchema,
    handler: async (input) => {
      const parsed = ParseSchema.parse(input);
      return clientFor(options).parse(parsed.request as ParseRequest, parsed.apiKey);
    },
  };
}

export function createSerpTool(options: ClientOptions = {}): McpTool<z.infer<typeof SerpSchema>> {
  return {
    name: "collect_serp",
    description:
      "Collect organic results, news, images or shopping entries from Google, Bing, DuckDuckGo, Baidu and Yandex result pages.",
    method: "POST",
    path: "/serp",
    operationId: "serp",
    inputSchema: SerpSchema,
    handler: async (input) => {
      const parsed = SerpSchema.parse(input);
      return clientFor(options).serp(parsed.request as SerpRequest, parsed.apiKey);
    },
  };
}

export function createUrlToPdfTool(options: ClientOptions = {}): McpTool<z.infer<typeof UrlToPdfSchema>> {
  return {
    name: "url_to_pdf",
    description:
      "Render a web page with headless Chrome and return the generated PDF, optionally as a storage link.",
    method: "POST",
    path: "/convert/url/pdf",
    operationId: "url-to-pdf",
    inputSchema: UrlToPdfSchema,
    handler: async (input) => {
      const parsed = UrlToPdfSchema.parse(input);
      return clientFor(options).urlToPdf(parsed.request as UrlToPdfRequest, parsed.apiKey);
    },
  };
}

export function createUrlToScreenshotTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof UrlToScreenshotSchema>> {
  return {
    name: "url_to_screenshot",
    description:
      "Capture a PNG or JPEG screenshot of a web page or of a single CSS element, with optional proxy and actions.",
    method: "POST",
    path: "/convert/url/screenshot",
    operationId: "url-to-screenshot",
    inputSchema: UrlToScreenshotSchema,
    handler: async (input) => {
      const parsed = UrlToScreenshotSchema.parse(input);
      return clientFor(options).urlToScreenshot(parsed.request as UrlToScreenshotRequest, parsed.apiKey);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<unknown>[] = [
  createUrlToPdfTool() as McpTool<unknown>,
  createUrlToScreenshotTool() as McpTool<unknown>,
  createFetchPageTool() as McpTool<unknown>,
  createParseTool() as McpTool<unknown>,
  createSerpTool() as McpTool<unknown>,
];

export function findTool(name: string): McpTool<unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export {
  FetchPageSchema,
  ParseSchema,
  SerpSchema,
  UrlToPdfSchema,
  UrlToScreenshotSchema,
  FetchRequestInput,
  ParseRequestInput,
  SerpRequestInput,
  UrlToPdfRequestInput,
  UrlToScreenshotRequestInput,
};
