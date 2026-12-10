import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PredictionResponse,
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

/** Semantic MCP server exposing every operation of the WMATA rail predictions API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-wmata.com-rail-realtime-1.0-swagger";
const SERVER_VERSION = "1.0.0";

const stationCodesSchema = z
  .string()
  .min(1)
  .describe('Comma-separated list of station codes, or "All" for every station, e.g. B03 or All');

const predictionSchema = z
  .object({
    stationCodes: stationCodesSchema,
    apiKey: z.string().min(1).optional().describe("Per-call API key overriding the client key"),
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
      name: "get_prediction_xml",
      description:
        "Return next train arrival predictions for one or more stations as XML from GET /GetPrediction/{StationCodes}.",
      method: "GET",
      path: "/GetPrediction/{StationCodes}",
      operationId: "547636a6f918230da8553640",
      inputSchema: predictionSchema,
      handler: (input) =>
        run(predictionSchema, input, async (parsed): Promise<string> =>
          client.getPrediction({ stationCodes: parsed.stationCodes, apiKey: parsed.apiKey })
        ),
    },
    {
      name: "get_prediction_json",
      description:
        "Return next train arrival predictions for one or more stations as JSON from GET /json/GetPrediction/{StationCodes}.",
      method: "GET",
      path: "/json/GetPrediction/{StationCodes}",
      operationId: "547636a6f918230da855363f",
      inputSchema: predictionSchema,
      handler: (input) =>
        run(predictionSchema, input, async (parsed): Promise<PredictionResponse> =>
          client.getPredictionJson({ stationCodes: parsed.stationCodes, apiKey: parsed.apiKey })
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
