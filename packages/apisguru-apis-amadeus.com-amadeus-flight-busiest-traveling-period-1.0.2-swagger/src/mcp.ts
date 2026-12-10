import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AirTrafficResponse,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Flight Busiest Traveling Period API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-amadeus.com-amadeus-flight-busiest-traveling-period-1.0.2-swagger";
const SERVER_VERSION = "0.0.1";

const busiestPeriodSchema = z
  .object({
    cityCode: z
      .string()
      .regex(/^[A-Za-z]{3}$/, "cityCode must be a three-letter IATA city code such as MAD")
      .describe("Three-letter IATA city code, e.g. MAD for Madrid or BOS for Boston"),
    period: z
      .union([z.string().regex(/^\d{4}$/, "period must be a four-digit year"), z.number().int()])
      .describe("Year of the statistics following ISO 8601, e.g. 2017"),
    direction: z
      .enum(["ARRIVING", "DEPARTING"])
      .optional()
      .describe(
        "ARRIVING (default) for travelers coming to the city, DEPARTING for travelers leaving it"
      ),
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
      name: "get_air_traffic",
      description:
        "Return monthly air-traffic reports ranking the busiest traveling periods for a city and year from GET /travel/analytics/air-traffic/busiest-period.",
      method: "GET",
      path: "/travel/analytics/air-traffic/busiest-period",
      operationId: "getAirTraffic",
      inputSchema: busiestPeriodSchema,
      handler: (input) =>
        run(busiestPeriodSchema, input, async (parsed): Promise<AirTrafficResponse> =>
          client.getAirTraffic({
            cityCode: parsed.cityCode,
            period: parsed.period,
            direction: parsed.direction,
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
