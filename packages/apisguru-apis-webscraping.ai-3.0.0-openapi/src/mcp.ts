import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Country,
  type Device,
  type ProxyType,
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

/** Semantic MCP server exposing every operation of the WebScraping.AI API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-webscraping.ai-3.0.0-openapi";
const SERVER_VERSION = "0.0.1";

const countries = ["us", "gb", "de", "it", "fr", "ca", "es", "ru", "jp", "kr"] as const;
const devices = ["desktop", "mobile", "tablet"] as const;
const proxies = ["datacenter", "residential"] as const;

const targetUrl = z
  .string()
  .min(1)
  .describe("Absolute URL of the target page, e.g. https://example.com");

const headerMap = z
  .record(z.string(), z.string())
  .describe("HTTP headers to pass to the target page, e.g. {\"Cookie\":\"session=some_id\"}");

const scrapeFields = {
  url: targetUrl,
  headers: headerMap.optional(),
  timeout: z
    .number()
    .int()
    .min(1)
    .max(30_000)
    .optional()
    .describe("Maximum processing time in ms (default 10000, maximum 30000)"),
  js: z.boolean().optional().describe("Execute on-page JavaScript using a headless browser"),
  jsTimeout: z
    .number()
    .int()
    .min(1)
    .max(20_000)
    .optional()
    .describe("Maximum JavaScript rendering time in ms (default 2000, maximum 20000)"),
  proxy: z.enum(proxies).optional().describe("Type of proxy (datacenter by default)"),
  country: z.enum(countries).optional().describe("Country of the proxy to use (us by default)"),
  device: z.enum(devices).optional().describe("Type of device emulation"),
  errorOn404: z.boolean().optional().describe("Return an error on 404 from the target page"),
  errorOnRedirect: z.boolean().optional().describe("Return an error on redirect of the target page"),
  apiKey: z.string().min(1).optional().describe("Per-call API key overriding the client key"),
};

const accountSchema = z.object({}).strict();

const htmlSchema = z.object(scrapeFields).strict();

const selectedSchema = z
  .object({
    selector: z
      .string()
      .min(1)
      .optional()
      .describe("CSS selector (whole page HTML when omitted), e.g. h1"),
    ...scrapeFields,
  })
  .strict();

const selectedMultipleSchema = z
  .object({
    selectors: z
      .array(z.string().min(1))
      .min(1)
      .optional()
      .describe("Multiple CSS selectors (whole page HTML when omitted)"),
    ...scrapeFields,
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
      name: "get_account",
      description:
        "Information about your account calls quota: remaining API calls, remaining concurrency and the next billing cycle start time from GET /account.",
      method: "GET",
      path: "/account",
      operationId: "account",
      inputSchema: accountSchema,
      handler: (input) => run(accountSchema, input, async () => client.getAccount()),
    },
    {
      name: "get_html",
      description:
        "Get the full HTML content of a page with proxies and Chrome JS rendering from GET /html.",
      method: "GET",
      path: "/html",
      operationId: "getHTML",
      inputSchema: htmlSchema,
      handler: (input) =>
        run(htmlSchema, input, async (parsed) =>
          client.getHtml({
            url: parsed.url,
            headers: parsed.headers,
            timeout: parsed.timeout,
            js: parsed.js,
            jsTimeout: parsed.jsTimeout,
            proxy: parsed.proxy as ProxyType | undefined,
            country: parsed.country as Country | undefined,
            device: parsed.device as Device | undefined,
            errorOn404: parsed.errorOn404,
            errorOnRedirect: parsed.errorOnRedirect,
            apiKey: parsed.apiKey,
          })
        ),
    },
    {
      name: "get_selected",
      description:
        "Get the HTML of a selected page area (price, search results, page title, ...) by URL and CSS selector from GET /selected.",
      method: "GET",
      path: "/selected",
      operationId: "getSelected",
      inputSchema: selectedSchema,
      handler: (input) =>
        run(selectedSchema, input, async (parsed) =>
          client.getSelected({
            url: parsed.url,
            selector: parsed.selector,
            headers: parsed.headers,
            timeout: parsed.timeout,
            js: parsed.js,
            jsTimeout: parsed.jsTimeout,
            proxy: parsed.proxy as ProxyType | undefined,
            country: parsed.country as Country | undefined,
            device: parsed.device as Device | undefined,
            errorOn404: parsed.errorOn404,
            errorOnRedirect: parsed.errorOnRedirect,
            apiKey: parsed.apiKey,
          })
        ),
    },
    {
      name: "get_selected_multiple",
      description:
        "Get the HTML of multiple page areas by URL and a list of CSS selectors from GET /selected-multiple.",
      method: "GET",
      path: "/selected-multiple",
      operationId: "getSelectedMultiple",
      inputSchema: selectedMultipleSchema,
      handler: (input) =>
        run(selectedMultipleSchema, input, async (parsed) =>
          client.getSelectedMultiple({
            url: parsed.url,
            selectors: parsed.selectors,
            headers: parsed.headers,
            timeout: parsed.timeout,
            js: parsed.js,
            jsTimeout: parsed.jsTimeout,
            proxy: parsed.proxy as ProxyType | undefined,
            country: parsed.country as Country | undefined,
            device: parsed.device as Device | undefined,
            errorOn404: parsed.errorOn404,
            errorOnRedirect: parsed.errorOnRedirect,
            apiKey: parsed.apiKey,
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
