import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiContext,
  type ClientOptions,
  type RateLimitQuery,
  type RateLimitsResponse,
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

/** Semantic MCP server exposing every operation of the eBay Analytics API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ebay.com-developer-analytics-v1_beta.0.0-openapi";
const SERVER_VERSION = "v1_beta.0.0";

const apiContextSchema = z
  .enum(["buy", "sell", "commerce", "developer", "tradingapi"])
  .describe("API context to filter the response by");

const apiNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9._-]+$/)
  .describe("API name to filter the response by, for example browse, inventory or taxonomy");

const timeoutSchema = z
  .number()
  .int()
  .positive()
  .max(120_000)
  .optional()
  .describe("Per-call request timeout in milliseconds");

const rateLimitQueryShape = {
  api_context: apiContextSchema.optional(),
  api_name: apiNameSchema.optional(),
  timeoutMs: timeoutSchema,
};

const getRateLimitsSchema = z.object(rateLimitQueryShape).strict();
const getUserRateLimitsSchema = z.object(rateLimitQueryShape).strict();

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

function toQuery(parsed: { api_context?: ApiContext; api_name?: string }): RateLimitQuery {
  const query: { api_context?: ApiContext; api_name?: string } = {};
  if (parsed.api_context !== undefined) {
    query.api_context = parsed.api_context;
  }
  if (parsed.api_name !== undefined) {
    query.api_name = parsed.api_name;
  }
  return query;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_rate_limits",
      description:
        "Retrieve the call limit, remaining calls, reset time and time window for every RESTful API and the legacy Trading API as they apply to an application (GET /rate_limit/). Requires an access token from a client credentials grant. Optionally filter by api_context and api_name.",
      method: "GET",
      path: "/rate_limit/",
      operationId: "getRateLimits",
      inputSchema: getRateLimitsSchema,
      handler: (input) =>
        run(getRateLimitsSchema, input, async (parsed): Promise<RateLimitsResponse> =>
          client.getRateLimits(
            toQuery(parsed),
            parsed.timeoutMs === undefined ? {} : { timeoutMs: parsed.timeoutMs }
          )
        ),
    },
    {
      name: "get_user_rate_limits",
      description:
        "Retrieve the call limit, remaining calls, reset time and time window for the RESTful APIs and Trading API calls that are limited per user (GET /user_rate_limit/). Requires an access token from an authorization code grant. Optionally filter by api_context and api_name.",
      method: "GET",
      path: "/user_rate_limit/",
      operationId: "getUserRateLimits",
      inputSchema: getUserRateLimitsSchema,
      handler: (input) =>
        run(getUserRateLimitsSchema, input, async (parsed): Promise<RateLimitsResponse> =>
          client.getUserRateLimits(
            toQuery(parsed),
            parsed.timeoutMs === undefined ? {} : { timeoutMs: parsed.timeoutMs }
          )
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
