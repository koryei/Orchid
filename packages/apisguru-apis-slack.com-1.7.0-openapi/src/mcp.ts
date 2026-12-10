import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type ParamValue,
  type Params,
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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Slack Web API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-slack.com-1.7.0-openapi";
const SERVER_VERSION = "1.7.0";

/** Parameters whose OpenAPI schema is numeric rather than a string. */
const NUMERIC_PARAMS = new Set([
  "limit",
  "expiration_ts",
  "session_id",
  "ts",
  "latest",
  "oldest",
  "timestamp",
  "post_at",
  "duration",
  "date_start",
]);

/** Parameters whose OpenAPI schema is boolean rather than a string. */
const BOOLEAN_PARAMS = new Set([
  "as_user",
  "is_private",
  "org_wide",
  "exclude_archived",
  "inclusive",
  "include_locale",
  "include_num_members",
  "link_names",
  "mrkdwn",
  "reply_broadcast",
  "unfurl_links",
  "unfurl_media",
  "return_im",
  "mobile_only",
  "web_only",
  "is_restricted",
  "is_ultra_restricted",
  "resend",
  "auto_provision",
  "user_auth_required",
]);

const TOKEN = z.string().min(1).describe("Slack authentication token (xoxp/xoxb/xapp)");
const TEXT = z.string().min(1);
const NUM = z.number().finite();
const BOOL = z.boolean();
const FREE_FORM = z.union([z.string(), NUM, BOOL]);

function fieldSchema(name: string): z.ZodTypeAny {
  if (name === "token") {
    return TOKEN;
  }
  if (NUMERIC_PARAMS.has(name)) {
    return z.union([NUM, z.string().min(1)]);
  }
  if (BOOLEAN_PARAMS.has(name)) {
    return z.union([BOOL, z.enum(["true", "false", "0", "1"])]);
  }
  return TEXT;
}

function buildSchema(endpoint: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of endpoint.required) {
    shape[name] = fieldSchema(name).describe(`Required: ${name}`);
  }
  if (!endpoint.required.includes("token")) {
    shape.token = TOKEN.optional();
  }
  return z
    .object(shape)
    .catchall(FREE_FORM)
    .describe(
      `${endpoint.method} ${endpoint.path}${
        endpoint.required.length > 0 ? ` (required: ${endpoint.required.join(", ")})` : ""
      }`
    );
}

function toParams(input: Record<string, unknown>): Params {
  const params: Params = {};
  for (const [key, value] of Object.entries(input)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      params[key] = value as ParamValue;
    }
  }
  return params;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input ?? {});
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    return errorResult(new Error(detail));
  }
  try {
    return textResult(await execute(parsed.data as Record<string, unknown>));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint): McpTool => {
    const inputSchema = buildSchema(endpoint);
    return {
      name: endpoint.operationId,
      description: `Slack Web API ${endpoint.method} ${endpoint.path} (operationId: ${endpoint.operationId}).`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: (input) =>
        run(inputSchema, input, (parsed) => client.request(endpoint.method, endpoint.path, toParams(parsed))),
    };
  });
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

/** Build a semantic MCP server with explicit client options. */
export function createDefaultMcpServer(options: ClientOptions = {}): McpServer {
  return createMcpServer(new OrchidClient(options));
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
