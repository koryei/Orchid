import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Account,
  type Batch,
  type Browser,
  type BrowserList,
  type ClientOptions,
  type Instance,
  type InstanceList,
  type Screenshot,
  type ScreenshotHost,
  type ScreenshotList,
  type ScreenshotShort,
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

/** Semantic MCP server exposing every operation of the Browshot API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-browshot.com-1.17.0-swagger";
const SERVER_VERSION = "1.17.0";

const int = (min: number, max: number): z.ZodNumber => z.number().int().min(min).max(max);
const str = z.string().min(1);
const apiKey = z.string().min(1).optional().describe("Per-call API key overriding the client key");
const id = z.number().int().describe("Screenshot, batch, browser or instance ID");
const details = int(1, 3).optional().describe("Level of detail returned (1-3)");
const statusFilter = z
  .enum(["error", "finished", "in_process"])
  .optional()
  .describe("Only return entries in this status");

const pageShape = {
  size: z.enum(["screen", "page"]).optional().describe("Screenshot size: screen (viewport) or page (full page)"),
  cache: z
    .number()
    .int()
    .optional()
    .describe("Reuse a previous screenshot done within this many seconds (0 disables)"),
  delay: int(0, 60).optional().describe("Seconds to wait after page load before the screenshot"),
  flashDelay: int(0, 30).optional().describe("Seconds to wait after page load when Flash is present"),
  screenWidth: int(1, 2000).optional().describe("Browser window width in pixels"),
  screenHeight: int(1, 2000).optional().describe("Browser window height in pixels"),
  priority: int(1, 3).optional().describe("Priority 1 (high) to 3 (low), private instances only"),
  referer: str.optional().describe("Custom referer header (paid screenshots only)"),
  postData: str.optional().describe("POST body sent to the page (paid screenshots only)"),
  cookie: str.optional().describe("Cookie header value, pairs separated by ; (paid screenshots only)"),
  script: str.optional().describe("URL of a JavaScript file executed after page load"),
  html: int(0, 1).optional().describe("1 saves the rendered HTML for /screenshot/html (costs 1 credit)"),
  maxWait: int(0, 60).optional().describe("Maximum seconds to wait for the page load event (0 disables)"),
  headers: str.optional().describe("Extra HTTP headers sent to the page"),
};

const hostingShape = {
  hosting: z.enum(["s3", "browshot"]).optional().describe("Where to host the result"),
  hostingHeight: int(1, 15000).optional().describe("Maximum hosted thumbnail height"),
  hostingWidth: int(1, 2000).optional().describe("Maximum hosted thumbnail width"),
  hostingScale: z.number().optional().describe("Scale factor of the hosted thumbnail"),
  hostingBucket: str.optional().describe("S3 bucket to upload to (S3 hosting only)"),
  hostingFile: str.optional().describe("File name to use on S3"),
  hostingHeaders: str.optional().describe("Extra headers added to the S3 object"),
};

const accountInfoSchema = z.object({ details }).strict();

const createBatchSchema = z
  .object({
    instanceId: z.number().int().describe("Instance ID used for every screenshot of the batch"),
    file: str.optional().describe("Text file content with one URL per line"),
    name: str.optional().describe("Name of the batch"),
    width: int(1, 2000).optional().describe("Thumbnail width"),
    height: int(1, 15000).optional().describe("Thumbnail height"),
    format: z.enum(["png", "jpeg"]).optional().describe("Image format"),
    ...pageShape,
    ...hostingShape,
    apiKey,
  })
  .strict();

const batchInfoSchema = z.object({ id }).strict();
const browserInfoSchema = z.object({ id }).strict();
const browserListSchema = z.object({}).strict();
const instanceInfoSchema = z.object({ id }).strict();
const instanceListSchema = z.object({}).strict();

const createScreenshotSchema = z
  .object({
    url: str.describe("URL of the page to screenshot"),
    instanceId: z.number().int().describe("Instance ID used to render the page"),
    shots: int(1, 10).optional().describe("Number of screenshots of the same page"),
    shotInterval: int(1, 10).optional().describe("Seconds between two screenshots"),
    ...pageShape,
    ...hostingShape,
    apiKey,
  })
  .strict();

const deleteScreenshotSchema = z
  .object({
    id,
    data: str.optional().describe("Comma separated data to remove: image, url, metadata or all"),
  })
  .strict();

const hostScreenshotSchema = z
  .object({
    id,
    hosting: z.enum(["s3", "browshot"]).describe("Hosting target"),
    width: int(1, 2000).optional().describe("Thumbnail width"),
    height: int(1, 15000).optional().describe("Thumbnail height"),
    scale: z.number().optional().describe("Thumbnail scale"),
    bucket: str.optional().describe("S3 bucket (required with hosting=s3)"),
    file: str.optional().describe("File name on S3"),
    headers: str.optional().describe("Extra headers added to the S3 object"),
    apiKey,
  })
  .strict();

const htmlSchema = z.object({ id }).strict();
const screenshotInfoSchema = z
  .object({ id, details: int(0, 3).optional().describe("Level of detail about the screenshot and page") })
  .strict();

const screenshotListSchema = z
  .object({ limit: int(1, 100).optional().describe("Maximum entries to return"), status: statusFilter })
  .strict();

const multipleScreenshotsSchema = createScreenshotSchema
  .extend({
    url: z.union([str, z.array(str).min(1).max(10)]).describe("One URL or up to 10 URLs"),
    instanceId: z
      .union([z.number().int(), z.array(z.number().int()).min(1).max(10)])
      .describe("One instance ID or up to 10 instance IDs"),
  })
  .strict();

const searchSchema = z
  .object({
    url: str.describe("URL fragment to search for"),
    limit: int(1, 100).optional().describe("Maximum entries to return"),
    status: statusFilter,
    apiKey,
  })
  .strict();

const shareSchema = z
  .object({ id, note: str.optional().describe("Note displayed on the sharing page") })
  .strict();

const thumbnailSchema = z
  .object({
    id,
    width: int(1, 2000).optional().describe("Thumbnail width"),
    height: int(1, 15000).optional().describe("Thumbnail height"),
    scale: z.number().optional().describe("Thumbnail scale"),
    zoom: int(1, 100).optional().describe("Zoom percentage"),
    ratio: z.enum(["fit", "fill"]).optional().describe("Keep the page ratio (fit) or crop to the exact size (fill)"),
    left: z.number().int().min(0).optional().describe("Left edge of the crop area"),
    right: z.number().int().min(0).optional().describe("Right edge of the crop area"),
    top: z.number().int().min(0).optional().describe("Top edge of the crop area"),
    bottom: z.number().int().optional().describe("Bottom edge of the crop area"),
    format: z.enum(["png", "jpeg"]).optional().describe("Image format"),
    shot: int(1, 10).optional().describe("Which screenshot to use when multiple were requested"),
    quality: int(1, 100).optional().describe("JPEG quality factor"),
    apiKey,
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
      name: "get_account_info",
      description: "Get the account balance, free screenshots and authorised features from GET /account/info.",
      method: "GET",
      path: "/account/info",
      operationId: "GetAccountInfo",
      inputSchema: accountInfoSchema,
      handler: (input) =>
        run(accountInfoSchema, input, async (parsed): Promise<Account> => client.getAccountInfo(parsed.details)),
    },
    {
      name: "create_batch",
      description:
        "Request hundreds or thousands of screenshots from a one-URL-per-line text file via POST /batch/ceate (multipart/form-data).",
      method: "POST",
      path: "/batch/ceate",
      operationId: "CreateBatch",
      inputSchema: createBatchSchema,
      handler: (input) => run(createBatchSchema, input, async (parsed): Promise<Batch[]> => client.createBatch(parsed)),
    },
    {
      name: "get_batch_info",
      description: "Get the processing status of a batch from GET /batch/info.",
      method: "GET",
      path: "/batch/info",
      operationId: "GetBatchInfo",
      inputSchema: batchInfoSchema,
      handler: (input) => run(batchInfoSchema, input, async (parsed): Promise<Batch> => client.getBatchInfo(parsed.id)),
    },
    {
      name: "get_browser_info",
      description: "Get information about a single browser from GET /browser/info.",
      method: "GET",
      path: "/browser/info",
      operationId: "GetBrowserInfo",
      inputSchema: browserInfoSchema,
      handler: (input) =>
        run(browserInfoSchema, input, async (parsed): Promise<Browser> => client.getBrowserInfo(parsed.id)),
    },
    {
      name: "list_browsers",
      description: "List every available browser from GET /browser/list.",
      method: "GET",
      path: "/browser/list",
      operationId: "GetBrowsersInfo",
      inputSchema: browserListSchema,
      handler: (input) =>
        run(browserListSchema, input, async (): Promise<BrowserList> => client.listBrowsers()),
    },
    {
      name: "get_instance_info",
      description: "Get information about a rendering instance from GET /instance/info.",
      method: "GET",
      path: "/instance/info",
      operationId: "GetInstanceInfo",
      inputSchema: instanceInfoSchema,
      handler: (input) =>
        run(instanceInfoSchema, input, async (parsed): Promise<Instance> => client.getInstanceInfo(parsed.id)),
    },
    {
      name: "list_instances",
      description: "List every available rendering instance from GET /instance/list.",
      method: "GET",
      path: "/instance/list",
      operationId: "GetInstancesInfo",
      inputSchema: instanceListSchema,
      handler: (input) =>
        run(instanceListSchema, input, async (): Promise<InstanceList> => client.listInstances()),
    },
    {
      name: "create_screenshot",
      description: "Request a screenshot of a URL on a given instance from GET /screenshot/create.",
      method: "GET",
      path: "/screenshot/create",
      operationId: "CreateScreenshot",
      inputSchema: createScreenshotSchema,
      handler: (input) =>
        run(createScreenshotSchema, input, async (parsed): Promise<Screenshot> => client.createScreenshot(parsed)),
    },
    {
      name: "delete_screenshot",
      description: "Delete image files or confidential details of a screenshot from GET /screenshot/delete.",
      method: "GET",
      path: "/screenshot/delete",
      operationId: "DeleteScreenshot",
      inputSchema: deleteScreenshotSchema,
      handler: (input) =>
        run(deleteScreenshotSchema, input, async (parsed): Promise<ScreenshotShort[]> =>
          client.deleteScreenshot(parsed.id, parsed.data)
        ),
    },
    {
      name: "host_screenshot",
      description: "Host a screenshot or thumbnail on S3 or Browshot from GET /screenshot/host.",
      method: "GET",
      path: "/screenshot/host",
      operationId: "HostScreenshot",
      inputSchema: hostScreenshotSchema,
      handler: (input) =>
        run(hostScreenshotSchema, input, async (parsed): Promise<ScreenshotHost[]> => client.hostScreenshot(parsed)),
    },
    {
      name: "get_html",
      description: "Retrieve the rendered HTML of a screenshot taken with html=1 from GET /screenshot/html.",
      method: "GET",
      path: "/screenshot/html",
      operationId: "GetHTML",
      inputSchema: htmlSchema,
      handler: (input) => run(htmlSchema, input, async (parsed): Promise<string> => client.getHtml(parsed.id)),
    },
    {
      name: "get_screenshot_info",
      description: "Query the status of a screenshot request from GET /screenshot/info.",
      method: "GET",
      path: "/screenshot/info",
      operationId: "GetScreenshotInfo",
      inputSchema: screenshotInfoSchema,
      handler: (input) =>
        run(screenshotInfoSchema, input, async (parsed): Promise<Screenshot[]> =>
          client.getScreenshotInfo(parsed.id, parsed.details)
        ),
    },
    {
      name: "list_screenshots",
      description: "Get information about the last screenshot requests from GET /screenshot/list.",
      method: "GET",
      path: "/screenshot/list",
      operationId: "GetMultipleScreenshotsInfo",
      inputSchema: screenshotListSchema,
      handler: (input) =>
        run(screenshotListSchema, input, async (parsed): Promise<ScreenshotList[]> =>
          client.listScreenshots({ limit: parsed.limit, status: parsed.status })
        ),
    },
    {
      name: "create_multiple_screenshots",
      description: "Request up to 100 screenshots in one call (10 URLs x 10 instances) from GET /screenshot/multiple.",
      method: "GET",
      path: "/screenshot/multiple",
      operationId: "CreateMultipleScreenshots",
      inputSchema: multipleScreenshotsSchema,
      handler: (input) =>
        run(multipleScreenshotsSchema, input, async (parsed): Promise<ScreenshotList> =>
          client.createMultipleScreenshots(parsed)
        ),
    },
    {
      name: "search_screenshots",
      description: "Search screenshots taken for a specific URL from GET /screenshot/search.",
      method: "GET",
      path: "/screenshot/search",
      operationId: "SearchScreenshot",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, async (parsed): Promise<ScreenshotList[]> =>
          client.searchScreenshots({
            url: parsed.url,
            limit: parsed.limit,
            status: parsed.status,
            apiKey: parsed.apiKey,
          })
        ),
    },
    {
      name: "share_screenshot",
      description: "Make a finished screenshot public with an optional note from GET /screenshot/share.",
      method: "GET",
      path: "/screenshot/share",
      operationId: "ShareScreenshot",
      inputSchema: shareSchema,
      handler: (input) =>
        run(shareSchema, input, async (parsed): Promise<ScreenshotHost[]> =>
          client.shareScreenshot(parsed.id, parsed.note)
        ),
    },
    {
      name: "get_thumbnail",
      description: "Retrieve a PNG/JPEG thumbnail of a screenshot from GET /screenshot/thumbnail.",
      method: "GET",
      path: "/screenshot/thumbnail",
      operationId: "GetThumbnail",
      inputSchema: thumbnailSchema,
      handler: (input) =>
        run(thumbnailSchema, input, async (parsed): Promise<string> => {
          const blob: Blob = await client.getThumbnail(parsed);
          const bytes = new Uint8Array(await blob.arrayBuffer());
          let binary = "";
          for (const byte of bytes) {
            binary += String.fromCharCode(byte);
          }
          return btoa(binary);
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
