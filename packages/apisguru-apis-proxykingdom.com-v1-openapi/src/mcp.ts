import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type Proxy } from "./client";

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

/** Semantic MCP server exposing every operation of the ProxyKingdom API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-proxykingdom.com-v1-openapi";
const SERVER_VERSION = "0.0.1";

const proxySchema = z
  .object({
    token: z.string().min(1).optional().describe("Subscription token overriding the client token"),
    address: z.string().min(1).optional().describe("Proxy IP address filter"),
    port: z.string().min(1).optional().describe("Proxy port filter"),
    protocol: z.string().min(1).optional().describe("Proxy protocol filter, e.g. Socks4 or Http"),
    accessType: z.string().min(1).optional().describe("Access type filter, e.g. Elite or Anonymous"),
    responseTime: z.string().min(1).optional().describe("Maximum response time filter in seconds"),
    isSsl: z.string().min(1).optional().describe("SSL support filter (true/false)"),
    uptime: z.string().min(1).optional().describe("Minimum uptime filter in percent"),
    country: z.string().min(1).optional().describe("Country code filter, e.g. RO"),
    continent: z.string().min(1).optional().describe("Continent code filter, e.g. EU"),
    timezone: z.string().min(1).optional().describe("Timezone filter, e.g. Europe/Bucharest"),
    lastTested: z.string().min(1).optional().describe("Last-tested timestamp filter (ISO 8601)"),
    correlationId: z.string().min(1).optional().describe("Per-call correlation id header value"),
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
      name: "get_proxy",
      description:
        "Get a random proxy matching the chosen filters (country, continent, protocol, SSL, uptime, response time) from GET /proxy.",
      method: "GET",
      path: "/proxy",
      operationId: "getProxy",
      inputSchema: proxySchema,
      handler: (input) =>
        run(proxySchema, input, async (parsed): Promise<Proxy> =>
          client.getProxy(
            {
              token: parsed.token,
              address: parsed.address,
              port: parsed.port,
              protocol: parsed.protocol,
              accessType: parsed.accessType,
              responseTime: parsed.responseTime,
              isSsl: parsed.isSsl,
              uptime: parsed.uptime,
              country: parsed.country,
              continent: parsed.continent,
              timezone: parsed.timezone,
              lastTested: parsed.lastTested,
            },
            { correlationId: parsed.correlationId }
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
