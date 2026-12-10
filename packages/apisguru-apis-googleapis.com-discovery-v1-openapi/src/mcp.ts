import { z } from "zod";
import {
  ApiError,
  DiscoveryClient,
  type ClientOptions,
  type DirectoryList,
  type RestDescription,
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

/** Semantic MCP server exposing every operation of the Discovery API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-discovery-v1-openapi";
const SERVER_VERSION = "v1";

/** Common query parameters accepted by every Discovery operation. */
const commonSchema = {
  alt: z.enum(["json"]).optional().describe("Data format for the response."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z
    .string()
    .optional()
    .describe("API key. Identifies your project and provides API access, quota, and reports."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z
    .string()
    .max(40)
    .optional()
    .describe("Opaque string representing a user for quota purposes (max 40 characters)."),
  userIp: z.string().optional().describe("Deprecated. Use quotaUser instead."),
};

/** Path segments must be plain identifiers: no traversal, no separators. */
const segment = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(255)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, `${label} must be a plain identifier`)
    .describe(`${label} (example: ${example})`);

const listApisSchema = z
  .object({
    name: z.string().optional().describe("Only include APIs with the given name."),
    preferred: z.boolean().optional().describe("Return only the preferred version of an API."),
    ...commonSchema,
  })
  .strict();

const getRestSchema = z
  .object({
    api: segment("api", "discovery"),
    version: segment("version", "v1"),
    ...commonSchema,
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
export function createMcpTools(client: DiscoveryClient): readonly McpTool[] {
  return [
    {
      name: "list_apis",
      description:
        "Retrieve the list of APIs supported at this endpoint, optionally filtered by name or restricted to preferred versions (GET /apis).",
      method: "GET",
      path: "/apis",
      operationId: "discovery.apis.list",
      inputSchema: listApisSchema,
      handler: (input) =>
        run(
          listApisSchema,
          input,
          async (parsed): Promise<DirectoryList> => client.listApis(parsed)
        ),
    },
    {
      name: "get_rest_description",
      description:
        "Retrieve the discovery REST description of a particular version of an API, including resources, methods and schemas (GET /apis/{api}/{version}/rest).",
      method: "GET",
      path: "/apis/{api}/{version}/rest",
      operationId: "discovery.apis.getRest",
      inputSchema: getRestSchema,
      handler: (input) =>
        run(
          getRestSchema,
          input,
          async (parsed): Promise<RestDescription> => client.getRest(parsed)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DiscoveryClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DiscoveryClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DiscoveryClient());

export type { ClientOptions };
