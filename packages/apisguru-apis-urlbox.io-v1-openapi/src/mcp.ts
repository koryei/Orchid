import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  RedirectError,
  type ClientOptions,
  type RenderFormat,
  type RenderRequest,
  type RenderResult,
  type WaitUntil,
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

/** Semantic MCP server exposing every operation of the Urlbox API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-urlbox.io-v1-openapi";
const SERVER_VERSION = "0.0.1";

const FORMATS = ["png", "jpg", "pdf", "svg", "mp4", "webp", "webm", "html"] as const;
const WAIT_UNTIL = ["requestsfinished", "mostrequestsfinished", "loaded", "domloaded"] as const;

const renderRequestSchema = z
  .object({
    url: z.string().min(1).optional().describe("The URL to render as an image or video"),
    html: z.string().min(1).optional().describe("The raw HTML to render as an image or video"),
    block_ads: z.boolean().optional().describe("Whether to block ads on the rendered page"),
    click_accept: z
      .boolean()
      .optional()
      .describe("Whether to automatically click accept buttons on the rendered page"),
    delay: z.string().optional().describe("Milliseconds to delay before taking a screenshot"),
    format: z.enum(FORMATS).optional().describe("The format of the rendered output"),
    full_page: z.boolean().optional().describe("Whether to capture the full page"),
    gpu: z.boolean().optional().describe("Whether to enable GPU rendering"),
    height: z.number().int().positive().optional().describe("The viewport height of the rendered output"),
    hide_cookie_banners: z.boolean().optional().describe("Whether to hide cookie banners on the rendered page"),
    metadata: z.boolean().optional().describe("Whether to return metadata about the URL"),
    retina: z.boolean().optional().describe("Whether to render the image in retina quality"),
    selector: z.string().min(1).optional().describe("CSS selector of the element to capture"),
    thumb_height: z.number().int().positive().optional().describe("The height of the thumbnail image"),
    thumb_width: z.number().int().positive().optional().describe("The width of the thumbnail image"),
    wait_for: z
      .string()
      .min(1)
      .optional()
      .describe("CSS selector of an element to wait to be present before rendering"),
    wait_to_leave: z
      .string()
      .min(1)
      .optional()
      .describe("CSS selector of an element, such as a loading spinner, to wait to leave before rendering"),
    wait_until: z.enum(WAIT_UNTIL).optional().describe("When to consider the page ready for rendering"),
    width: z.number().int().positive().optional().describe("The viewport width of the rendered output"),
  })
  .strict()
  .refine((value) => value.url !== undefined || value.html !== undefined, {
    message: "Either `url` or `html` is required",
    path: ["url"],
  });

/** Parsed input accepted by the `render_sync` MCP tool. */
export type RenderSyncInput = z.infer<typeof renderRequestSchema>;

function toRenderRequest(input: RenderSyncInput): RenderRequest {
  const request: RenderRequest = {};
  if (input.url !== undefined) request.url = input.url;
  if (input.html !== undefined) request.html = input.html;
  if (input.block_ads !== undefined) request.block_ads = input.block_ads;
  if (input.click_accept !== undefined) request.click_accept = input.click_accept;
  if (input.delay !== undefined) request.delay = input.delay;
  if (input.format !== undefined) request.format = input.format as RenderFormat;
  if (input.full_page !== undefined) request.full_page = input.full_page;
  if (input.gpu !== undefined) request.gpu = input.gpu;
  if (input.height !== undefined) request.height = input.height;
  if (input.hide_cookie_banners !== undefined) request.hide_cookie_banners = input.hide_cookie_banners;
  if (input.metadata !== undefined) request.metadata = input.metadata;
  if (input.retina !== undefined) request.retina = input.retina;
  if (input.selector !== undefined) request.selector = input.selector;
  if (input.thumb_height !== undefined) request.thumb_height = input.thumb_height;
  if (input.thumb_width !== undefined) request.thumb_width = input.thumb_width;
  if (input.wait_for !== undefined) request.wait_for = input.wait_for;
  if (input.wait_to_leave !== undefined) request.wait_to_leave = input.wait_to_leave;
  if (input.wait_until !== undefined) request.wait_until = input.wait_until as WaitUntil;
  if (input.width !== undefined) request.width = input.width;
  return request;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const suffix =
    error instanceof RedirectError && error.location.length > 0 ? ` (follow ${error.location})` : "";
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}${suffix}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "render_sync",
      description:
        "Render a URL or raw HTML as an image, PDF or video and return the stored render URL from POST /v1/render/sync.",
      method: "POST",
      path: "/v1/render/sync",
      operationId: "renderSync",
      inputSchema: renderRequestSchema,
      handler: (input) =>
        run(renderRequestSchema, input, async (parsed): Promise<RenderResult> =>
          client.renderSync(toRenderRequest(parsed))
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
