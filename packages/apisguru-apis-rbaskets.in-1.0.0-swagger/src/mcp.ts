import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BasketConfig,
  type BasketList,
  type BasketResponse,
  type BasketToken,
  type ClientOptions,
  type ConfiguredMethod,
  type RequestList,
  type ServiceStats,
  type VersionInfo,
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

/** Semantic MCP server exposing every operation of the Request Baskets API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-rbaskets.in-1.0.0-swagger";
const SERVER_VERSION = "0.0.1";

const nameSchema = z.string().min(1).describe("The basket name");
const methodEnum = z
  .enum(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "CONNECT", "OPTIONS", "TRACE"])
  .describe("The HTTP method this response is configured for");
const tokenSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Token overriding the client credentials for this call");
const pagingSchema = {
  max: z.number().int().nonnegative().optional().describe("Maximum number of entries to return"),
  skip: z.number().int().nonnegative().optional().describe("Number of entries to skip"),
  q: z.string().optional().describe("Query string filtering the result"),
};

const configSchema = z
  .object({
    capacity: z.number().int().optional().describe("Maximum number of requests to store"),
    expand_path: z.boolean().optional().describe("Expand the forward URL path on compound paths"),
    forward_url: z.string().optional().describe("URL to forward incoming requests to"),
    insecure_tls: z.boolean().optional().describe("Disable TLS verification when forwarding"),
    proxy_response: z.boolean().optional().describe("Proxy responses from the forward URL back to clients"),
  })
  .strict();

const responseSchema = z
  .object({
    body: z.string().optional().describe("Content of the response body"),
    headers: z.record(z.array(z.string())).optional().describe("Map of HTTP headers to their values"),
    is_template: z.boolean().optional().describe("Treat the body as an HTML template"),
    status: z.number().int().min(100).max(599).optional().describe("HTTP status code to reply with"),
  })
  .strict();

const listBasketsSchema = z.object({ ...pagingSchema, token: tokenSchema }).strict();
const basketNameSchema = z.object({ name: nameSchema, token: tokenSchema }).strict();
const createBasketSchema = z
  .object({ name: nameSchema, config: configSchema.optional(), token: tokenSchema })
  .strict();
const updateBasketSchema = z
  .object({ name: nameSchema, config: configSchema, token: tokenSchema })
  .strict();
const listRequestsSchema = z
  .object({
    name: nameSchema,
    ...pagingSchema,
    in: z
      .enum(["any", "body", "query", "headers"])
      .optional()
      .describe("Field the query filter searches in; default any"),
    token: tokenSchema,
  })
  .strict();
const getResponseSchema = z.object({ name: nameSchema, method: methodEnum, token: tokenSchema }).strict();
const updateResponseSchema = z
  .object({ name: nameSchema, method: methodEnum, response: responseSchema, token: tokenSchema })
  .strict();
const statsSchema = z
  .object({
    max: z.number().int().nonnegative().optional().describe("Maximum number of basket names to return; default 5"),
    token: tokenSchema,
  })
  .strict();
const versionSchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; ");
    return { content: [{ type: "text", text: `Invalid input: ${detail}` }], isError: true };
  }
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function configOf(config: BasketConfig | undefined): BasketConfig {
  return config === undefined ? {} : { ...config };
}

function responseOf(response: BasketResponse): BasketResponse {
  return {
    body: response.body,
    headers: response.headers,
    is_template: response.is_template,
    status: response.status,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_baskets",
      description: "List basket names managed by the service from GET /api/baskets. Requires the master token.",
      method: "GET",
      path: "/api/baskets",
      operationId: "getBaskets",
      inputSchema: listBasketsSchema,
      handler: (input) =>
        run(listBasketsSchema, input, async (parsed): Promise<BasketList | undefined> =>
          client.listBaskets({ max: parsed.max, skip: parsed.skip, q: parsed.q }, { token: parsed.token })
        ),
    },
    {
      name: "get_basket",
      description: "Retrieve configuration settings of a basket from GET /api/baskets/{name}.",
      method: "GET",
      path: "/api/baskets/{name}",
      operationId: "getBasketSettings",
      inputSchema: basketNameSchema,
      handler: (input) =>
        run(basketNameSchema, input, async (parsed): Promise<BasketConfig | undefined> =>
          client.getBasket(parsed.name, { token: parsed.token })
        ),
    },
    {
      name: "create_basket",
      description: "Create a new basket with the given name from POST /api/baskets/{name}.",
      method: "POST",
      path: "/api/baskets/{name}",
      operationId: "createBasket",
      inputSchema: createBasketSchema,
      handler: (input) =>
        run(createBasketSchema, input, async (parsed): Promise<BasketToken | undefined> =>
          client.createBasket(parsed.name, configOf(parsed.config), { token: parsed.token })
        ),
    },
    {
      name: "update_basket",
      description: "Update configuration settings of a basket from PUT /api/baskets/{name}.",
      method: "PUT",
      path: "/api/baskets/{name}",
      operationId: "updateBasketSettings",
      inputSchema: updateBasketSchema,
      handler: (input) =>
        run(updateBasketSchema, input, async (parsed): Promise<void> =>
          client.updateBasket(parsed.name, configOf(parsed.config), { token: parsed.token })
        ),
    },
    {
      name: "delete_basket",
      description: "Permanently delete a basket and all collected requests from DELETE /api/baskets/{name}.",
      method: "DELETE",
      path: "/api/baskets/{name}",
      operationId: "deleteBasket",
      inputSchema: basketNameSchema,
      handler: (input) =>
        run(basketNameSchema, input, async (parsed): Promise<void> =>
          client.deleteBasket(parsed.name, { token: parsed.token })
        ),
    },
    {
      name: "list_requests",
      description: "Fetch the requests collected by a basket from GET /api/baskets/{name}/requests.",
      method: "GET",
      path: "/api/baskets/{name}/requests",
      operationId: "getBasketRequests",
      inputSchema: listRequestsSchema,
      handler: (input) =>
        run(listRequestsSchema, input, async (parsed): Promise<RequestList | undefined> =>
          client.listRequests(
            parsed.name,
            { max: parsed.max, skip: parsed.skip, q: parsed.q, in: parsed.in },
            { token: parsed.token }
          )
        ),
    },
    {
      name: "clear_requests",
      description: "Delete all requests collected by a basket from DELETE /api/baskets/{name}/requests.",
      method: "DELETE",
      path: "/api/baskets/{name}/requests",
      operationId: "deleteBasketRequests",
      inputSchema: basketNameSchema,
      handler: (input) =>
        run(basketNameSchema, input, async (parsed): Promise<void> =>
          client.clearRequests(parsed.name, { token: parsed.token })
        ),
    },
    {
      name: "get_response",
      description:
        "Retrieve the configured response of a basket for an HTTP method from GET /api/baskets/{name}/responses/{method}.",
      method: "GET",
      path: "/api/baskets/{name}/responses/{method}",
      operationId: "getBasketResponse",
      inputSchema: getResponseSchema,
      handler: (input) =>
        run(getResponseSchema, input, async (parsed): Promise<BasketResponse | undefined> =>
          client.getResponse(parsed.name, parsed.method as ConfiguredMethod, { token: parsed.token })
        ),
    },
    {
      name: "update_response",
      description:
        "Configure the HTTP response of a basket for an HTTP method from PUT /api/baskets/{name}/responses/{method}.",
      method: "PUT",
      path: "/api/baskets/{name}/responses/{method}",
      operationId: "updateBasketResponse",
      inputSchema: updateResponseSchema,
      handler: (input) =>
        run(updateResponseSchema, input, async (parsed): Promise<void> =>
          client.updateResponse(parsed.name, parsed.method as ConfiguredMethod, responseOf(parsed.response), {
            token: parsed.token,
          })
        ),
    },
    {
      name: "get_stats",
      description: "Get service statistics about baskets and collected requests from GET /api/stats.",
      method: "GET",
      path: "/api/stats",
      operationId: "getStats",
      inputSchema: statsSchema,
      handler: (input) =>
        run(statsSchema, input, async (parsed): Promise<ServiceStats | undefined> =>
          client.getStats({ max: parsed.max }, { token: parsed.token })
        ),
    },
    {
      name: "get_version",
      description: "Get the service version from GET /api/version.",
      method: "GET",
      path: "/api/version",
      operationId: "getVersion",
      inputSchema: versionSchema,
      handler: (input) =>
        run(versionSchema, input, async (): Promise<VersionInfo | undefined> => client.getVersion()),
    },
    {
      name: "list_baskets_legacy",
      description: "Deprecated alias of list_baskets served from GET /baskets.",
      method: "GET",
      path: "/baskets",
      operationId: "getBasketsLegacy",
      inputSchema: listBasketsSchema,
      handler: (input) =>
        run(listBasketsSchema, input, async (parsed): Promise<BasketList | undefined> =>
          client.listBasketsLegacy({ max: parsed.max, skip: parsed.skip, q: parsed.q }, { token: parsed.token })
        ),
    },
    {
      name: "get_basket_legacy",
      description: "Deprecated alias of get_basket served from GET /baskets/{name}.",
      method: "GET",
      path: "/baskets/{name}",
      operationId: "getBasketSettingsLegacy",
      inputSchema: basketNameSchema,
      handler: (input) =>
        run(basketNameSchema, input, async (parsed): Promise<BasketConfig | undefined> =>
          client.getBasketLegacy(parsed.name, { token: parsed.token })
        ),
    },
    {
      name: "create_basket_legacy",
      description: "Deprecated alias of create_basket served from POST /baskets/{name}.",
      method: "POST",
      path: "/baskets/{name}",
      operationId: "createBasketLegacy",
      inputSchema: createBasketSchema,
      handler: (input) =>
        run(createBasketSchema, input, async (parsed): Promise<BasketToken | undefined> =>
          client.createBasketLegacy(parsed.name, configOf(parsed.config), { token: parsed.token })
        ),
    },
    {
      name: "update_basket_legacy",
      description: "Deprecated alias of update_basket served from PUT /baskets/{name}.",
      method: "PUT",
      path: "/baskets/{name}",
      operationId: "updateBasketSettingsLegacy",
      inputSchema: updateBasketSchema,
      handler: (input) =>
        run(updateBasketSchema, input, async (parsed): Promise<void> =>
          client.updateBasketLegacy(parsed.name, configOf(parsed.config), { token: parsed.token })
        ),
    },
    {
      name: "delete_basket_legacy",
      description: "Deprecated alias of delete_basket served from DELETE /baskets/{name}.",
      method: "DELETE",
      path: "/baskets/{name}",
      operationId: "deleteBasketLegacy",
      inputSchema: basketNameSchema,
      handler: (input) =>
        run(basketNameSchema, input, async (parsed): Promise<void> =>
          client.deleteBasketLegacy(parsed.name, { token: parsed.token })
        ),
    },
    {
      name: "list_requests_legacy",
      description: "Deprecated alias of list_requests served from GET /baskets/{name}/requests.",
      method: "GET",
      path: "/baskets/{name}/requests",
      operationId: "getBasketRequestsLegacy",
      inputSchema: listRequestsSchema,
      handler: (input) =>
        run(listRequestsSchema, input, async (parsed): Promise<RequestList | undefined> =>
          client.listRequestsLegacy(
            parsed.name,
            { max: parsed.max, skip: parsed.skip, q: parsed.q, in: parsed.in },
            { token: parsed.token }
          )
        ),
    },
    {
      name: "clear_requests_legacy",
      description: "Deprecated alias of clear_requests served from DELETE /baskets/{name}/requests.",
      method: "DELETE",
      path: "/baskets/{name}/requests",
      operationId: "deleteBasketRequestsLegacy",
      inputSchema: basketNameSchema,
      handler: (input) =>
        run(basketNameSchema, input, async (parsed): Promise<void> =>
          client.clearRequestsLegacy(parsed.name, { token: parsed.token })
        ),
    },
    {
      name: "get_response_legacy",
      description: "Deprecated alias of get_response served from GET /baskets/{name}/responses/{method}.",
      method: "GET",
      path: "/baskets/{name}/responses/{method}",
      operationId: "getBasketResponseLegacy",
      inputSchema: getResponseSchema,
      handler: (input) =>
        run(getResponseSchema, input, async (parsed): Promise<BasketResponse | undefined> =>
          client.getResponseLegacy(parsed.name, parsed.method as ConfiguredMethod, { token: parsed.token })
        ),
    },
    {
      name: "update_response_legacy",
      description: "Deprecated alias of update_response served from PUT /baskets/{name}/responses/{method}.",
      method: "PUT",
      path: "/baskets/{name}/responses/{method}",
      operationId: "updateBasketResponseLegacy",
      inputSchema: updateResponseSchema,
      handler: (input) =>
        run(updateResponseSchema, input, async (parsed): Promise<void> =>
          client.updateResponseLegacy(parsed.name, parsed.method as ConfiguredMethod, responseOf(parsed.response), {
            token: parsed.token,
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
