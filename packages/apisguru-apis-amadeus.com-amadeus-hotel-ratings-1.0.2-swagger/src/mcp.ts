import { z } from "zod";
import {
  ApiError,
  HotelRatingsClient,
  type ClientOptions,
  type HotelSentiment,
  type SuccessSentiments,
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

/** Semantic MCP server exposing every operation of the Amadeus Hotel Ratings API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amadeus.com-amadeus-hotel-ratings-1.0.2-swagger";
const SERVER_VERSION = "1.0.2";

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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.output<Schema>) => Promise<unknown>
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

/** A single Amadeus Hotel Id, as found in the Hotel Search response. */
const hotelId = z.string().min(1).max(20).describe("Amadeus Hotel Id (parameter 'hotelId' of Hotel Search)");

/**
 * `hotelIds` accepts either a comma-separated string or a list of ids.
 * The API documents a minimum of one id and accepts at most three.
 */
const hotelIds = z
  .union([hotelId, z.array(hotelId).min(1).max(100)])
  .describe(
    "Comma-separated list of Amadeus Hotel Ids (max. 3). Amadeus Hotel Ids are found in the Hotel Search response (parameter name is 'hotelId')."
  );

const sentimentsInput = z
  .object({
    hotelIds,
  })
  .strict();

interface ToolDef {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: z.ZodTypeAny;
  readonly exec: (client: HotelRatingsClient, parsed: unknown) => Promise<unknown>;
}

const DEFS: readonly ToolDef[] = [
  {
    name: "get_sentiments_by_hotel_ids",
    description:
      "Get the sentiment scores (overall rating and per-category scores such as service, location or value for money) of up to three hotels by Amadeus Hotel Id.",
    method: "GET",
    path: "/e-reputation/hotel-sentiments",
    operationId: "getSentimentsByHotelIds",
    schema: sentimentsInput,
    exec: (client, parsed) => {
      const input = sentimentsInput.parse(parsed);
      return client.getSentimentsByHotelIds({ hotelIds: input.hotelIds });
    },
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: HotelRatingsClient): readonly McpTool[] {
  return DEFS.map((def) => ({
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.schema,
    handler: (input: unknown) => run(def.schema, input, (parsed) => def.exec(client, parsed)),
  }));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: HotelRatingsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new HotelRatingsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new HotelRatingsClient());

export type { ClientOptions, HotelSentiment, SuccessSentiments };
