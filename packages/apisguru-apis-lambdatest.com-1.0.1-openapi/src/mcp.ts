import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type LocationsResponse,
  type MessageResponse,
  type OsBrowsersResponse,
  type OsDevicesResponse,
  type ProfilesResponse,
  type ResolutionsResponse,
  type ScreenshotDetails,
  type ScreenshotPayload,
  type StartScreenshotSuccess,
  type ZippedScreenshotsSuccess,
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

/** Semantic MCP server exposing every operation of the LambdaTest Screenshots API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-lambdatest.com-1.0.1-openapi";
const SERVER_VERSION = "1.0.1";

const browsersSchema = z
  .object({
    chrome: z.array(z.string()).optional(),
    firefox: z.array(z.string()).optional(),
    opera: z.array(z.string()).optional(),
  })
  .strict();

const deviceListSchema = z.object({ devices: z.array(z.string()).optional() }).strict();

const configsSchema = z
  .record(z.string(), z.union([browsersSchema, deviceListSchema]))
  .describe("Screenshot configuration keyed by operating system");

const startPayloadSchema = z
  .object({
    url: z.string().min(1).describe("Page URL to capture"),
    configs: configsSchema.optional(),
    defer_time: z.number().nonnegative().optional(),
    email: z.boolean().optional(),
    mac_res: z.string().optional(),
    win_res: z.string().optional(),
    layout: z.string().optional(),
    smart_scroll: z.boolean().optional(),
    tunnel: z.boolean().optional(),
    tunnel_identifier: z.string().optional(),
    callback_url: z.string().optional(),
    username: z.string().optional(),
    password: z.string().optional(),
    profile_id: z.string().optional(),
    country_code: z.string().optional(),
  })
  .strict();

const osQuerySchema = z
  .object({ os: z.string().min(1).optional().describe("Filter by operating system, e.g. ios 12.0") })
  .strict();

const emptySchema = z.object({}).strict();

const testIdSchema = z
  .object({ test_id: z.string().min(1).describe("Screenshot test identifier") })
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
      name: "start_screenshot_test",
      description:
        "Start a cross-browser screenshot test for a URL across configured operating systems, browsers and devices (POST /).",
      method: "POST",
      path: "/",
      operationId: "Start Screenshot Test",
      inputSchema: startPayloadSchema,
      handler: (input) =>
        run(
          startPayloadSchema,
          input,
          async (parsed): Promise<StartScreenshotSuccess> => client.startScreenshotTest(parsed as ScreenshotPayload)
        ),
    },
    {
      name: "get_devices",
      description: "Fetch all OS device combinations available on the LambdaTest platform (GET /devices).",
      method: "GET",
      path: "/devices",
      operationId: "devices",
      inputSchema: osQuerySchema,
      handler: (input) =>
        run(osQuerySchema, input, async (parsed): Promise<OsDevicesResponse> => client.devices({ os: parsed.os })),
    },
    {
      name: "get_locations",
      description: "Fetch the list of available geolocations (GET /locations).",
      method: "GET",
      path: "/locations",
      operationId: "Locations",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<LocationsResponse> => client.locations()),
    },
    {
      name: "get_os_browsers",
      description: "Fetch all OS/browser combinations available on the LambdaTest platform (GET /os-browsers).",
      method: "GET",
      path: "/os-browsers",
      operationId: "os-browsers",
      inputSchema: osQuerySchema,
      handler: (input) =>
        run(osQuerySchema, input, async (parsed): Promise<OsBrowsersResponse> =>
          client.osBrowsers({ os: parsed.os })
        ),
    },
    {
      name: "get_profiles",
      description: "Fetch the stored login profiles usable for authenticated screenshot runs (GET /profiles).",
      method: "GET",
      path: "/profiles",
      operationId: "Profiles",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<ProfilesResponse> => client.profiles()),
    },
    {
      name: "get_resolutions",
      description: "Fetch all available resolutions on different operating systems (GET /resolutions).",
      method: "GET",
      path: "/resolutions",
      operationId: "Resolutions",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<ResolutionsResponse> => client.resolutions()),
    },
    {
      name: "stop_screenshot_test",
      description: "Stop the specified running screenshot test (PUT /stop/{test_id}).",
      method: "PUT",
      path: "/stop/{test_id}",
      operationId: "stop screenshots test",
      inputSchema: testIdSchema,
      handler: (input) =>
        run(testIdSchema, input, async (parsed): Promise<MessageResponse> =>
          client.stopScreenshotTest(parsed.test_id)
        ),
    },
    {
      name: "get_screenshot_details",
      description: "Fetch details, status and captured screenshot URLs of one test (GET /{test_id}).",
      method: "GET",
      path: "/{test_id}",
      operationId: "screenshots",
      inputSchema: testIdSchema,
      handler: (input) =>
        run(testIdSchema, input, async (parsed): Promise<ScreenshotDetails> =>
          client.screenshotDetails(parsed.test_id)
        ),
    },
    {
      name: "get_zipped_screenshots",
      description: "Fetch the downloadable ZIP archive of all screenshots of one test (GET /{test_id}/zip).",
      method: "GET",
      path: "/{test_id}/zip",
      operationId: "ZippedScreenshots",
      inputSchema: testIdSchema,
      handler: (input) =>
        run(testIdSchema, input, async (parsed): Promise<ZippedScreenshotsSuccess> =>
          client.zippedScreenshots(parsed.test_id)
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
