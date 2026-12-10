import { z } from "zod";
import { ApiError, WebfontsClient, type WebfontList } from "./client";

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

/** Semantic MCP server exposing every operation of the Web Fonts Developer API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-webfonts-v1-openapi";
const SERVER_VERSION = "v1";

/** Strict input schema of `GET /v1/webfonts`. */
const listWebfontsSchema = z
  .object({
    capability: z
      .array(z.enum(["CAPABILITY_UNSPECIFIED", "WOFF2", "VF"]))
      .optional()
      .describe("Controls the font urls in Webfont.files; static ttf by default."),
    family: z
      .array(z.string().min(1).max(255))
      .optional()
      .describe("Filters by Webfont.family using literal match."),
    sort: z
      .enum(["SORT_UNDEFINED", "ALPHA", "DATE", "POPULARITY", "STYLE", "TRENDING"])
      .optional()
      .describe("Enables sorting of the list."),
    subset: z.string().min(1).max(64).optional().describe("Filters by Webfont.subset."),
    xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
    accessToken: z.string().min(1).optional().describe("OAuth access token."),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
    callback: z.string().min(1).optional().describe("JSONP callback."),
    fields: z.string().min(1).optional().describe("Selector specifying which fields to include."),
    key: z.string().min(1).optional().describe("API key identifying your project."),
    oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
    prettyPrint: z.boolean().optional().describe("Returns response with indentations."),
    quotaUser: z
      .string()
      .max(40)
      .optional()
      .describe("Arbitrary string for quota purposes (max 40 characters)."),
    uploadProtocol: z.string().min(1).optional().describe("Upload protocol (raw, multipart)."),
    uploadType: z.string().min(1).optional().describe("Legacy upload protocol (media, multipart)."),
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
export function createMcpTools(client: WebfontsClient): readonly McpTool[] {
  return [
    {
      name: "webfonts_list",
      description:
        "Retrieve the list of fonts currently served by the Google Fonts Developer API, optionally filtered by capability, family, subset and sorted. Maps to GET /v1/webfonts.",
      method: "GET",
      path: "/v1/webfonts",
      operationId: "webfonts.webfonts.list",
      inputSchema: listWebfontsSchema,
      handler: (input) =>
        run(listWebfontsSchema, input, async (parsed): Promise<WebfontList> => client.listWebfonts(parsed)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: WebfontsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new WebfontsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new WebfontsClient());
